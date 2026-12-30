// Turns one z14 vector tile into ready to draw city geometry, in metres and off the main thread.
// Geometry is built once per tile, so nothing changes size or shape while the camera zooms.
// It also unpacks the landmark models, so neither job stops the page.
import { PMTiles, VectorTile, Pbf, earcut } from './vendor/obrero.js'

const Z = 14, EXT = 4096, TROZOS = 4, HONDO = 6, CIRC = 40075016.686
let mapa, vias, limpia, colores, jardines, puentes

// the page downloads for both, see datos.js
const esperan = new Map()
let turno = 0
const pedir = que => new Promise((si, no) => { esperan.set(++turno, [si, no]); postMessage({ rango: turno, ...que }) })
const archivo = url => new PMTiles({ getKey: () => url, getBytes: (inicio, largo) => pedir({ url, inicio, largo }) })

onmessage = async ({ data }) => {
  if (data.rango) {
    const [si, no] = esperan.get(data.rango)
    esperan.delete(data.rango)
    return data.error ? no(new Error(data.error)) : si(data.dato)
  }
  if (data.inicio) {
    mapa = archivo(data.inicio.pmtiles)
    vias = archivo(data.inicio.vias)
    ;({ limpia, colores } = data.inicio)
    // raised streets, see scripts/vias/generar.mjs: [width dm, lanes, one way, rank, footbridge, flags per piece, lng lat steps, heights dm]
    puentes = fetch(data.inicio.puentes).then(r => r.ok ? r.json() : []).catch(() => []).then(l => l.map(([w, n, o, r, pie, marcas, plano, y]) => {
      const ll = []
      for (let i = 0, x = 0, z = 0; i < plano.length; i += 2) { x += plano[i]; z += plano[i + 1]; ll.push([x / 1e6, z / 1e6]) }
      return { w: w / 10, n, o, r, pie, marcas, ll, y: y.map(v => v / 10), caja: [Math.min(...ll.map(p => p[0])), Math.min(...ll.map(p => p[1])), Math.max(...ll.map(p => p[0])), Math.max(...ll.map(p => p[1]))] }
    }))
    // the city still works without the garden detail
    jardines = fetch(data.inicio.jardines).then(r => r.ok ? r.json() : null).catch(() => null)
    return
  }
  if (data.modelo) {
    try {
      const m = await modelo(data.url)
      postMessage({ modelo: data.modelo, ...m }, [m.pos.buffer, m.nor.buffer, m.dat.buffer, m.idx.buffer])
    } catch (error) { postMessage({ modelo: data.modelo, error: String(error) }) }
    return
  }
  try {
    const r = await tesela(data.x, data.y)
    postMessage({ clave: data.clave, ...r.datos }, r.buffers)
  } catch (error) {
    postMessage({ clave: data.clave, error: String(error) })
  }
}

const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16))
const mezcla = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k)
// walls and roofs as seen in the city centre: painted plaster, red waterproofing, bare concrete
const MUROS = ['#e6dcc8', '#f0ebe0', '#d9b98c', '#e0c49a', '#cf9470', '#c9785a', '#d8cfc0', '#e8cfa6', '#b9c4bd', '#dba79a'].map(rgb)
const TECHOS = ['#ad5e47', '#a2553f', '#b86b52', '#a8a297', '#beb7aa', '#97928a', '#e4e0d7', '#cfc6b6', '#b3aa9b'].map(rgb)
const ruido = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v) }
const area2 = r => { let s = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) s += r[j].x * r[i].y - r[i].x * r[j].y; return s }
const dentro = (x, y, anillo) => {
  let si = false
  for (let i = 0, j = anillo.length - 1; i < anillo.length; j = i++) {
    const a = anillo[i], b = anillo[j]
    if ((a.y > y) !== (b.y > y) && x < (b.x - a.x) * (y - a.y) / (b.y - a.y) + a.x) si = !si
  }
  return si
}

async function relieve(x, y) {
  // four z15 terrarium tiles, the finest level the map terrain uses
  const N = 512, h = new Float32Array(N * N)
  await Promise.all([0, 1, 2, 3].map(async k => {
    const ox = k & 1, oy = k >> 1
    const img = await createImageBitmap(new Blob([await pedir({ relieve: `15/${x * 2 + ox}/${y * 2 + oy}` })]), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' })
    const g = new OffscreenCanvas(256, 256).getContext('2d', { willReadFrequently: true })
    g.drawImage(img, 0, 0)
    const d = g.getImageData(0, 0, 256, 256).data
    for (let j = 0; j < 256; j++) for (let i = 0; i < 256; i++) {
      const p = (j * 256 + i) * 4
      h[(j + oy * 256) * N + i + ox * 256] = d[p] * 256 + d[p + 1] + d[p + 2] / 256 - 32768
    }
  }))
  return h
}

// one block of the city; the arrays double when they fill up, which is several times faster than pushing
class Trozo {
  constructor() { this.n = this.ni = 0; this.pos = new Float32Array(12288); this.nor = new Int8Array(16384); this.uv = new Uint16Array(16384); this.col = new Uint8Array(16384); this.idx = new Uint32Array(8192); this.ini = []; this.info = [] }
  vert(x, y, z, nx, ny, nz, clase, u, L, v, H, c, s) {
    const n = this.n++, a = n * 3, b = n * 4
    if (a === this.pos.length) for (const k of ['pos', 'nor', 'uv', 'col']) { const viejo = this[k]; this[k] = new viejo.constructor(viejo.length * 2); this[k].set(viejo) }
    const { pos, nor, uv, col } = this
    pos[a] = x; pos[a + 1] = y; pos[a + 2] = z
    nor[b] = nx * 127; nor[b + 1] = ny * 127; nor[b + 2] = nz * 127; nor[b + 3] = clase
    uv[b] = Math.min(u * 100, 65535); uv[b + 1] = Math.min(L * 100, 65535); uv[b + 2] = Math.max(0, v * 100 + 2000); uv[b + 3] = H * 100
    col[b] = c[0]; col[b + 1] = c[1]; col[b + 2] = c[2]; col[b + 3] = s * 255
    return n
  }
  tri(a, b, c) {
    if (this.ni + 3 > this.idx.length) { const viejo = this.idx; this.idx = new Uint32Array(viejo.length * 2); this.idx.set(viejo) }
    this.idx[this.ni++] = a; this.idx[this.ni++] = b; this.idx[this.ni++] = c
  }
}

async function tesela(tx, ty) {
  const [bruto, brutoVias, h, jar, pts3] = await Promise.all([mapa.getZxy(Z, tx, ty), vias.getZxy(Z, tx, ty), relieve(tx, ty), jardines, puentes])
  const capasVias = brutoVias ? new VectorTile(new Pbf(new Uint8Array(brutoVias.data))).layers : {}
  const capas = bruto ? new VectorTile(new Pbf(new Uint8Array(bruto.data))).layers : {}
  const n = 2 ** Z, lat = Math.atan(Math.sinh(Math.PI * (1 - 2 * (ty + 0.5) / n)))
  const m = CIRC * Math.cos(lat) / n / EXT, medio = EXT / 2
  const X = x => (x - medio) * m
  const alto = (x, y) => {
    const a = Math.min(Math.max(x / EXT * 512, 0), 510.999), b = Math.min(Math.max(y / EXT * 512, 0), 510.999)
    const i = a | 0, j = b | 0, s = a - i, t = b - j, k = j * 512 + i
    return (h[k] * (1 - s) + h[k + 1] * s) * (1 - t) + (h[k + 512] * (1 - s) + h[k + 513] * s) * t
  }
  const aTesela = ([lng, la]) => ({ x: ((lng + 180) / 360 * n - tx) * EXT, y: ((0.5 - Math.asinh(Math.tan(la * Math.PI / 180)) / (2 * Math.PI)) * n - ty) * EXT })
  const zonas = lista => lista.map(p => p.map(aTesela)).filter(p => p.some(q => q.x > -400 && q.x < EXT + 400 && q.y > -400 && q.y < EXT + 400))
  const quitar = zonas(limpia).map(r => ({ r, x0: Math.min(...r.map(p => p.x)), x1: Math.max(...r.map(p => p.x)), y0: Math.min(...r.map(p => p.y)), y1: Math.max(...r.map(p => p.y)) }))
  const quitado = (x, y) => quitar.some(q => x >= q.x0 && x <= q.x1 && y >= q.y0 && y <= q.y1 && dentro(x, y, q.r))

  const trozos = Array.from({ length: TROZOS * TROZOS }, () => new Trozo())
  const poligonos = f => {
    const sal = []
    for (const r of f.loadGeometry()) {
      if (r.length > 1 && r[0].x === r.at(-1).x && r[0].y === r.at(-1).y) r.pop()
      if (r.length < 3) continue
      if (area2(r) > 0) sal.push([r])
      else if (sal.length) sal.at(-1).push(r)
    }
    return sal
  }
  const volumen = (anillos, base, H, muro, techo, clase, info, semilla) => {
    const r = anillos[0]
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, e0 = Infinity, e1 = -Infinity
    for (const p of r) {
      x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y)
      const e = alto(p.x, p.y); e0 = Math.min(e0, e); e1 = Math.max(e1, e)
    }
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2
    if (cx < 0 || cx >= EXT || cy < 0 || cy >= EXT) return
    if (quitado(cx, cy)) return
    const t = trozos[(cy * TROZOS / EXT | 0) * TROZOS + (cx * TROZOS / EXT | 0)], suelo = (e0 + e1) / 2
    const pie = base > 0 ? suelo + base : suelo - HONDO - (e1 - e0) / 2, cima = suelo + H + semilla * 0.15 // tells overlapping roofs apart
    const pretil = clase === 0 && (x1 - x0) * m > 5 ? 0.45 : 0
    t.ini.push(t.n)
    t.info.push(info)
    for (const a of anillos) for (let i = 0; i < a.length; i++) {
      const p = a[i], q = a[(i + 1) % a.length], dx = (q.x - p.x) * m, dz = (q.y - p.y) * m, L = Math.hypot(dx, dz)
      if (L < 0.05) continue
      const nx = dz / L, nz = -dx / L, v0 = pie - suelo - base
      const k = t.vert(X(q.x), pie, X(q.y), nx, 0, nz, clase, 0, L, v0, H - base, muro, semilla)
      t.vert(X(p.x), pie, X(p.y), nx, 0, nz, clase, L, L, v0, H - base, muro, semilla)
      t.vert(X(p.x), cima, X(p.y), nx, 0, nz, clase, L, L, H - base, H - base, muro, semilla)
      t.vert(X(q.x), cima, X(q.y), nx, 0, nz, clase, 0, L, H - base, H - base, muro, semilla)
      t.tri(k, k + 1, k + 2); t.tri(k, k + 2, k + 3)
    }
    const plano = [], hs = []
    anillos.forEach((a, i) => { if (i) hs.push(plano.length / 2); for (const p of a) plano.push(p.x, p.y) })
    const k = t.n
    for (let i = 0; i < plano.length; i += 2) t.vert(X(plano[i]), cima - pretil, X(plano[i + 1]), 0, 1, 0, clase ? 2 : 1, 0, 0, H, H, techo, semilla)
    const tri = earcut(plano, hs)
    for (let i = 0; i < tri.length; i += 3) {
      const [a, b, c] = [tri[i], tri[i + 1], tri[i + 2]]
      const s = (plano[b * 2] - plano[a * 2]) * (plano[c * 2 + 1] - plano[a * 2 + 1]) - (plano[c * 2] - plano[a * 2]) * (plano[b * 2 + 1] - plano[a * 2 + 1])
      if (s > 0) t.tri(k + a, k + c, k + b)
      else t.tri(k + a, k + b, k + c)
    }
    // rooftop water tank, as on most homes in Morelos
    const superficie = area2(r) / 2 * m * m
    if (clase === 0 && !info[2] && H <= 10 && superficie > 45 && superficie < 420 && semilla < 0.34 && dentro(cx, cy, r)) {
      const y = cima - pretil, c = semilla < 0.22 ? [38, 38, 40] : [196, 178, 148], R = 0.62, N = 6, b = t.n, ox = X(cx), oz = X(cy)
      for (let i = 0; i <= N; i++) {
        const a = i / N * Math.PI * 2, s = Math.sin(a), o = Math.cos(a)
        t.vert(ox + o * R, y, oz + s * R, o, 0, s, 2, 0, 0, 0, 1, c, semilla)
        t.vert(ox + o * R * 0.92, y + 1.35, oz + s * R * 0.92, o * 0.8, 0.6, s * 0.8, 2, 0, 0, 0, 1, c, semilla)
      }
      const p = t.vert(ox, y + 1.65, oz, 0, 1, 0, 2, 0, 0, 0, 1, c, semilla)
      for (let i = 0; i < N; i++) { const j = b + i * 2; t.tri(j, j + 1, j + 3); t.tri(j, j + 3, j + 2); t.tri(j + 1, p, j + 3) }
    }
  }

  // streets come on a finer grid
  const deVias = (nombre, fn) => { const l = capasVias[nombre]; if (l) for (let i = 0; i < l.length; i++) { const f = l.feature(i), k = EXT / f.extent; fn(f.properties, f.loadGeometry().map(r => r.map(p => ({ x: p.x * k, y: p.y * k })))) } }
  const capa = (nombre, fn) => { const l = capas[nombre]; if (l) for (let i = 0; i < l.length; i++) fn(l.feature(i)) }
  const huellas = [], solidos = { pts: [], ini: [], alto: [] }
  // plan of everything that stops a walker, in tile metres
  const solido = (r, H) => { solidos.ini.push(solidos.pts.length / 2); solidos.alto.push(H); for (const p of r) solidos.pts.push(X(p.x), X(p.y)) }
  // the source lists some buildings twice: the same outline is drawn only once
  const planos = new Map()
  const repetido = r => {
    const xs = r.map(p => p.x), ys = r.map(p => p.y), c = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys), Math.abs(area2(r))], i = Math.round(c[0] / 8), j = Math.round(c[1] / 8)
    for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) if (planos.get((i + u) * 1e4 + j + v)?.some(q => q.every((w, k) => Math.abs(w - c[k]) <= (k < 4 ? 2 : 0.04 * w)))) return true
    const k = i * 1e4 + j
    planos.set(k, [...planos.get(k) ?? [], c])
    return false
  }
  capa('edificios', f => {
    const p = f.properties, tinte = p.tipo !== 'culto' && colores[p.tipo] && rgb(colores[p.tipo])
    for (const a of poligonos(f)) {
      if (repetido(a[0])) continue
      huellas.push(a[0])
      if (!quitado((a[0][0].x + a[0][a[0].length >> 1].x) / 2, (a[0][0].y + a[0][a[0].length >> 1].y) / 2)) solido(a[0], p.height)
      // booths and sheds carry the generic estimate of a whole house, which made them look like towers
      const H = p.estimated && area2(a[0]) / 2 * m * m < 36 ? Math.min(p.height, 3.2) : p.height
      const s = ruido(Math.round(a[0][0].x / 4) + tx * 1024 % 977, Math.round(a[0][0].y / 4) + ty * 1024 % 983)
      const s2 = ruido(s * 91, p.height)
      let muro = MUROS[s2 * MUROS.length | 0], techo = TECHOS[s * 7919 % 1 * TECHOS.length | 0]
      if (tinte) { muro = mezcla(muro, tinte, 0.22); techo = mezcla(techo, tinte, 0.12) }
      if (p.tipo === 'culto') muro = rgb('#ddccaa')
      volumen(a, 0, H, muro, techo, 0, [H, p.estimated ? 1 : 0, p.tipo ?? ''], s)
    }
  })
  // footprints by cell, so no tree grows through a roof
  const ocupado = new Map(), LC = 64
  for (const r of huellas) {
    const xs = r.map(p => p.x), ys = r.map(p => p.y)
    for (let i = Math.floor(Math.min(...xs) / LC); i <= Math.max(...xs) / LC; i++) for (let j = Math.floor(Math.min(...ys) / LC); j <= Math.max(...ys) / LC; j++) {
      const k = i * 1000 + j
      if (!ocupado.has(k)) ocupado.set(k, [])
      ocupado.get(k).push(r)
    }
  }
  const DETALLE = { grada: '#cfc8bb', cancha: '#4f9a52', culto: '#d9cbb0', remate: '#a5553d', cruz: '#3a3632' }
  capa('detalle', f => {
    const p = f.properties, c = rgb(DETALLE[p.tipo] ?? '#999999')
    for (const a of poligonos(f)) volumen(a, p.base, p.height, c, c, 2, [p.height, 1, 'detalle'], 0.5)
  })

  // ---------- parks ----------
  // Ground drawn over the map: grass, paving, courts, water, the streets that cross and the walks, in that order.
  // Vertices follow the terrain every 9 m; x, y, z and class, tone.
  const suelo = { pos: [], dat: [], idx: [] }, U = 1 / m, CELDA = 16
  const lector = plano => { const r = []; for (let i = 0; i < plano.length; i += 2) r.push(aTesela([plano[i] / 1e6, plano[i + 1] / 1e6])); return r }
  const cerca = (r, d = 0) => { let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity; for (const p of r) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y) } return x1 >= -d && x0 <= EXT + d && y1 >= -d && y0 <= EXT + d ? [x0, y0, x1, y1] : null }
  const punto = (x, y, clase, tono) => { suelo.pos.push(X(x), alto(x, y), X(y)); suelo.dat.push(clase, tono); return suelo.pos.length / 3 - 1 }
  const recorte = (pts, eje, lim, signo) => {
    const sal = []
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length], da = (a[eje] - lim) * signo, db = (b[eje] - lim) * signo
      if (da >= 0) sal.push(a)
      if (da * db < 0) { const k = da / (da - db); sal.push([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]) }
    }
    return sal
  }
  const alfombra = (anillos, clase, tono) => {
    const plano = [], hs = []
    anillos.forEach((a, i) => { if (i) hs.push(plano.length / 2); for (const p of a) plano.push(p.x, p.y) })
    const tri = earcut(plano, hs)
    for (let t = 0; t < tri.length; t += 3) {
      const abc = [0, 1, 2].map(k => [plano[tri[t + k] * 2], plano[tri[t + k] * 2 + 1]]), ys = abc.map(p => p[1])
      const j1 = Math.min(Math.ceil(Math.max(...ys) / CELDA), EXT / CELDA)
      for (let j = Math.max(0, Math.floor(Math.min(...ys) / CELDA)); j < j1; j++) {
        const franja = recorte(recorte(abc, 1, j * CELDA, 1), 1, (j + 1) * CELDA, -1)
        if (franja.length < 3) continue
        const xs = franja.map(p => p[0]), i1 = Math.min(Math.ceil(Math.max(...xs) / CELDA), EXT / CELDA)
        for (let i = Math.max(0, Math.floor(Math.min(...xs) / CELDA)); i < i1; i++) {
          const c = recorte(recorte(franja, 0, i * CELDA, 1), 0, (i + 1) * CELDA, -1)
          if (c.length < 3) continue
          const k = suelo.pos.length / 3
          for (const p of c) punto(p[0], p[1], clase, tono)
          for (let q = 2; q < c.length; q++) suelo.idx.push(k, k + q - 1, k + q)
        }
      }
    }
  }
  // strip along a line with round joints
  const cinta = (pts, ancho, clase, tono) => {
    const w = ancho / 2 * U
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i], L = Math.hypot(b.x - a.x, b.y - a.y)
      if (L < 0.01) continue
      const n = Math.ceil(L / CELDA), nx = -(b.y - a.y) / L * w, ny = (b.x - a.x) / L * w
      for (let k = 0; k <= n; k++) {
        const x = a.x + (b.x - a.x) * k / n, y = a.y + (b.y - a.y) * k / n, v = punto(x + nx, y + ny, clase, tono)
        punto(x - nx, y - ny, clase, tono)
        if (k) suelo.idx.push(v - 2, v - 1, v, v, v - 1, v + 1)
      }
    }
    if (ancho > 1) for (const p of pts) {
      const c = punto(p.x, p.y, clase, tono)
      for (let k = 0; k <= 10; k++) { const g = k / 10 * Math.PI * 2; punto(p.x + Math.cos(g) * w, p.y + Math.sin(g) * w, clase, tono); if (k) suelo.idx.push(c, c + k, c + k + 1) }
    }
  }
  const PASTO = 0, PISO = 1, CANCHA = 2, AGUA = 3, CALLE = 4, ANDADOR = 5, ESCALON = 6, GUARNICION = 7
  const CLASE = { verde: PASTO, bosque: PASTO, panteon: PASTO, deporte: CANCHA, plaza: PISO }, TONO = { bosque: 0.8, panteon: 0.45 }
  const areas = []
  capa('areas', f => {
    const { tipo } = f.properties
    for (const a of poligonos(f)) {
      const b = cerca(a[0])
      if (b && tipo === 'agua') areas.push({ a, b, clase: AGUA, tono: 0, s: 0 })
      // the big forests stay as a plain map colour
      else if (b && tipo in CLASE && (b[2] - b[0]) * m < 900 && (b[3] - b[1]) * m < 900) areas.push({ a, b, clase: CLASE[tipo], tono: TONO[tipo] ?? 0, s: area2(a[0]) })
    }
  })
  const deJardin = (lista, clase) => { for (const p of lista ?? []) { const r = lector(p), b = cerca(r); if (!b) continue; if (area2(r) < 0) r.reverse(); areas.push({ a: [r], b, clase, tono: 0, s: area2(r) }) } }
  deJardin(jar?.pisos, PISO)
  deJardin(jar?.pastos, PASTO)
  areas.sort((p, q) => q.s - p.s) // small ones on top, water last
  const enArea = (x, y, q) => x >= q.b[0] && x <= q.b[2] && y >= q.b[1] && y <= q.b[3] && dentro(x, y, q.a[0]) && !q.a.slice(1).some(r => dentro(x, y, r))
  const cima = (x, y) => { for (let i = areas.length - 1; i >= 0; i--) if (enArea(x, y, areas[i])) return areas[i]; return null }
  const secas = areas.filter(q => q.clase !== AGUA), aguas = areas.filter(q => q.clase === AGUA && secas.some(p => p.b[0] <= q.b[2] && p.b[2] >= q.b[0] && p.b[1] <= q.b[3] && p.b[3] >= q.b[1]))
  for (const q of secas) alfombra(q.a, q.clase, q.tono)
  for (const q of aguas) alfombra(q.a, AGUA, 0)

  // walks and streets by cell: nothing is planted on them
  const pasos = new Map(), LP = 128
  const anotar = (a, b, w) => {
    for (let i = Math.floor((Math.min(a.x, b.x) - w) / LP); i <= (Math.max(a.x, b.x) + w) / LP; i++) for (let j = Math.floor((Math.min(a.y, b.y) - w) / LP); j <= (Math.max(a.y, b.y) + w) / LP; j++) {
      const k = i * 1000 + j
      if (!pasos.has(k)) pasos.set(k, [])
      pasos.get(k).push([a, b, w])
    }
  }
  // nearest walk closer than the margin (metres): how far to step aside, or null
  const estorba = (x, y, margen) => {
    let peor = null
    for (const [a, b, w] of pasos.get(Math.floor(x / LP) * 1000 + Math.floor(y / LP)) ?? []) {
      const dx = b.x - a.x, dy = b.y - a.y, k = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy || 1))), ex = x - a.x - dx * k, ey = y - a.y - dy * k, d = Math.hypot(ex, ey), falta = w + margen * U - d
      if (falta > 0 && (!peor || falta > peor[2])) peor = d > 0.01 ? [ex / d * falta, ey / d * falta, falta] : [falta, 0, falta]
    }
    return peor
  }
  // map streets that touch the painted ground are painted again on top of it
  const orilla = (a, b, w) => {
    const L = Math.hypot(b.x - a.x, b.y - a.y) || 1, nx = -(b.y - a.y) / L * w, ny = (b.x - a.x) / L * w, x = (a.x + b.x) / 2, y = (a.y + b.y) / 2
    return [[0, 0], [nx, ny], [-nx, -ny]].some(([ex, ey]) => secas.some(q => enArea(x + ex, y + ey, q)))
  }
  const repintar = [], RIO = 3
  const porTramos = (l, ancho, tono, clase) => {
    let tramo = []
    const soltar = () => { if (tramo.length > 1) repintar.push([tramo, ancho, clase, tono]); tramo = [] }
    for (let i = 1; i < l.length; i++) {
      const a = l[i - 1], b = l[i], n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 14))
      if (!cerca([a, b], 20)) { soltar(); continue }
      for (let k = 0; k < n; k++) {
        const p = { x: a.x + (b.x - a.x) * k / n, y: a.y + (b.y - a.y) * k / n }, q = { x: a.x + (b.x - a.x) * (k + 1) / n, y: a.y + (b.y - a.y) * (k + 1) / n }
        if (!orilla(p, q, ancho / 2 * U)) { soltar(); continue }
        anotar(p, q, ancho / 2 * U)
        if (!tramo.length) tramo.push(p)
        tramo.push(q)
      }
    }
    soltar()
  }
  if (secas.length) {
    capa('rios', f => { for (const l of f.loadGeometry()) porTramos(l, 5, 0, RIO) })
    const TONO = { servicio: 0, menor: 1, peatonal: 2, mayor: 3 }
    deVias('calles', (p, ls) => {
      if (p.e !== undefined) return
      for (const l of ls) {
        if (p.b) { porTramos(l, p.b / 10, -2, CALLE); porTramos(l, (p.w + 4) / 10, -1, CALLE) }
        porTramos(l, p.w / 10, TONO[p.k], CALLE)
      }
    })
    // lane marks, as on the map: 3 m painted, 5 m not
    deVias('rayas', (p, ls) => {
      for (const l of ls) {
        let van = 0
        for (let i = 1; i < l.length; i++) {
          const a = l[i - 1], b = l[i], L = Math.hypot(b.x - a.x, b.y - a.y) / U, nx = -(b.y - a.y) / L, ny = (b.x - a.x) / L, d = p.d / 10
          const en = m => ({ x: a.x + (b.x - a.x) * m / L + nx * d, y: a.y + (b.y - a.y) * m / L + ny * d })
          if (L < 0.05 || !orilla(a, b, 1)) { van += L; continue }
          if (p.t === 'cebra') for (let m = 0.25; m < L; m += 1) { const q = en(m), s = 1.5; repintar.push([[{ x: q.x - nx * s, y: q.y - ny * s }, { x: q.x + nx * s, y: q.y + ny * s }], 0.48, CALLE, 4]) }
          else if (p.t === 'carril') for (let m = -(van % 8); m < L; m += 8) { if (Math.min(L, m + 3) > Math.max(0, m)) repintar.push([[en(Math.max(0, m)), en(Math.min(L, m + 3))], 0.2, CALLE, 4]) }
          else repintar.push([[en(0), en(L)], 0.17, CALLE, p.t === 'eje' ? 5 : 4])
          van += L
        }
      }
    })
    const turno = t => t === 2 ? -0.5 : t // sidewalks, kerbs, paved walks, asphalt, marks
    repintar.sort((p, q) => p[2] - q[2] || turno(p[3]) - turno(q[3]))
    for (const [l, ancho, clase, tono] of repintar) cinta(l, ancho, clase, tono)
  }
  const andadores = []
  for (const [ancho, escalon, seto, plano] of jar?.andadores ?? []) {
    const r = lector(plano)
    if (!cerca(r, 20)) continue
    andadores.push({ r, w: ancho / 10, seto, clase: escalon ? ESCALON : ANDADOR })
    for (let i = 1; i < r.length; i++) anotar(r[i - 1], r[i], ancho / 20 * U)
  }
  // all kerbs first, so crossings stay open
  for (const { r, w, seto } of andadores) if (seto) cinta(r, w + 0.4, GUARNICION, 0)
  for (const { r, w, clase } of andadores) cinta(r, w, clase, 0)

  // fountains, benches and walls share the building mesh
  const disco = (c, r, n = 20) => Array.from({ length: n }, (_, i) => ({ x: c.x + Math.cos(i / n * Math.PI * 2) * r * U, y: c.y + Math.sin(i / n * Math.PI * 2) * r * U }))
  const pieza = (anillos, H, c) => volumen(anillos, 0, H, rgb(c), rgb(c), 2, [H, 1, 'detalle'], 0.5)
  for (const [lng, lat, r10, borda] of jar?.fuentes ?? []) {
    const c = aTesela([lng / 1e6, lat / 1e6]), r = r10 / 10, piedra = borda ? '#b4523f' : '#bfae92'
    if (!cerca([c]) || quitado(c.x, c.y)) continue
    pieza([disco(c, r), disco(c, r - 0.35).reverse()], 0.7, piedra)
    pieza([disco(c, r - 0.35)], 0.5, '#5fa79c')
    pieza([disco(c, 0.32, 8)], 1.5, '#d9cdb6')
    pieza([disco(c, 0.75, 12)], 1.05, '#d9cdb6')
    anotar(c, c, r * U)
    solido(disco(c, r, 10), 0.7)
  }
  const bancas = jar?.bancas ?? []
  for (let i = 0; i < bancas.length; i += 2) {
    const c = aTesela([bancas[i] / 1e6, bancas[i + 1] / 1e6])
    if (!cerca([c])) continue
    const e = estorba(c.x, c.y, 6), L = e ? Math.hypot(e[0], e[1]) : 1, dx = e ? e[0] / L : 0, dy = e ? e[1] / L : 1 // back to the walk's outside
    const caja = (a, b, d) => [[-0.85, a], [0.85, a], [0.85, b], [-0.85, b]].map(([s, t]) => ({ x: c.x + (-dy * s + dx * (t + d)) * U, y: c.y + (dx * s + dy * (t + d)) * U }))
    for (const [a, H] of [[caja(-0.25, 0.25, 0), 0.45], [caja(-0.04, 0.04, 0.27), 0.9]]) pieza([area2(a) < 0 ? a.reverse() : a], H, '#3f4a3c')
  }
  for (const [alto10, plano] of jar?.muros ?? []) {
    const r = lector(plano)
    if (!cerca(r)) continue
    for (let i = 1; i < r.length; i++) {
      const a = r[i - 1], b = r[i], L = Math.hypot(b.x - a.x, b.y - a.y), n = Math.ceil(L * m / 10), nx = -(b.y - a.y) / L * 0.25 * U, ny = (b.x - a.x) / L * 0.25 * U
      for (let k = 0; k < n; k++) {
        const p = [a.x + (b.x - a.x) * k / n, a.y + (b.y - a.y) * k / n], q = [a.x + (b.x - a.x) * (k + 1) / n, a.y + (b.y - a.y) * (k + 1) / n]
        const c = [{ x: p[0] - nx, y: p[1] - ny }, { x: q[0] - nx, y: q[1] - ny }, { x: q[0] + nx, y: q[1] + ny }, { x: p[0] + nx, y: p[1] + ny }]
        pieza([area2(c) < 0 ? c.reverse() : c], alto10 / 10, '#cdbfa8')
        solido(c, alto10 / 10)
      }
    }
  }

  // plants: x, y, z, scale, r, g, b, turn; grouped in a grid of cells so only the near ones are drawn
  const VERDES = ['#4c7a38', '#5f9043', '#3f6b35', '#74994c', '#557f3c'].map(rgb), FLOR = ['#9a86b4', '#9a86b4', '#c47a4c', '#b8688c'].map(rgb)
  const celdas = Array.from({ length: 64 }, () => []), matas = Array.from({ length: 32 * 32 }, () => []), paso = 9.5 / m, vistos = new Set()
  const techado = (x, y) => quitado(x, y) || ocupado.get((x / LC | 0) * 1000 + (y / LC | 0))?.some(r => dentro(x, y, r))
  const plantar = (donde, x, y, s, c, giro, n = 8) => donde[(y * n / EXT | 0) * n + (x * n / EXT | 0)].push(X(x), alto(x, y), X(y), s, c[0] / 255, c[1] / 255, c[2] / 255, giro)
  // surveyed trees first, moved aside when the point falls on a walk
  const reales = [], arb = jar?.arboles ?? []
  for (let i = 0; i < arb.length; i += 3) {
    const p = aTesela([arb[i] / 1e6, arb[i + 1] / 1e6])
    if (p.x < 0 || p.y < 0 || p.x >= EXT || p.y >= EXT) continue
    const e = estorba(p.x, p.y, 0.7)
    if (e) { p.x += e[0]; p.y += e[1] }
    if (p.x < 0 || p.y < 0 || p.x >= EXT || p.y >= EXT || techado(p.x, p.y)) continue
    const q = ruido(arb[i] % 977, arb[i + 1] % 983)
    reales.push(p)
    // old garden trees have wide crowns; those on the pavement are pruned
    plantar(celdas, p.x, p.y, cima(p.x, p.y)?.clase === PASTO ? 1.5 + q * 0.7 : 0.95 + q * 0.45, arb[i + 2] ? rgb('#3c6440') : VERDES[ruido(q * 91, 3) * 5 | 0], q * 6.28)
  }
  const campos = lector(jar?.campos ?? [])
  for (const zona of secas) {
    if (zona.clase !== PASTO || (zona.s / 2 * m * m < 60000 && campos.some(p => enArea(p.x, p.y, zona)))) continue
    // where the trees were surveyed, none is made up
    const suyos = reales.filter(p => enArea(p.x, p.y, zona))
    if (suyos.length >= 4 && suyos.length > zona.s / 2 * m * m / 350) continue
    const [x0, y0, x1, y1] = zona.b, paso = (zona.tono ? 9.5 : 7.8) / m
    for (let i = Math.max(0, Math.floor(x0 / paso)); i <= Math.min(x1, EXT) / paso; i++) for (let j = Math.max(0, Math.floor(y0 / paso)); j <= Math.min(y1, EXT) / paso; j++) {
      const x = (i + ruido(i + tx, j) * 0.9) * paso, y = (j + ruido(j + ty, i) * 0.9) * paso
      if (x < 0 || y < 0 || x >= EXT || y >= EXT || cima(x, y) !== zona || estorba(x, y, 0.9) || techado(x, y) || suyos.some(p => Math.hypot(p.x - x, p.y - y) < 6 * U)) continue
      const q = ruido(i, j + 5), c = q > 0.93 && !zona.tono ? FLOR[ruido(j, i) * 4 | 0] : VERDES[ruido(j + 3, i) * 5 | 0]
      plantar(celdas, x, y, 0.75 + ruido(i + 7, j) * 0.8, c, q * 6.28)
    }
  }
  // the large forests keep their trees too
  capa('areas', f => {
    if (!['verde', 'bosque', 'panteon'].includes(f.properties.tipo)) return
    for (const a of poligonos(f)) {
      const b = cerca(a[0])
      if (!b || ((b[2] - b[0]) * m < 900 && (b[3] - b[1]) * m < 900)) continue
      for (let i = Math.max(0, Math.floor(b[0] / paso)); i <= Math.min(b[2], EXT) / paso; i++) for (let j = Math.max(0, Math.floor(b[1] / paso)); j <= Math.min(b[3], EXT) / paso; j++) {
        const x = (i + ruido(i + tx, j) * 0.9) * paso, y = (j + ruido(j + ty, i) * 0.9) * paso, k = i * 1000 + j
        if (x >= EXT || y >= EXT || vistos.has(k) || !enArea(x, y, { a, b }) || cima(x, y) || techado(x, y)) continue
        vistos.add(k)
        plantar(celdas, x, y, 0.75 + ruido(i + 7, j) * 0.8, VERDES[ruido(j + 3, i) * 5 | 0], ruido(i, j + 5) * 6.28)
      }
    }
  })
  // hedges on both sides of the walks of tended gardens
  const MATAS = ['#4f7f36', '#5c8f3e', '#43702f', '#6a9a45'].map(rgb), PETALOS = ['#d2476b', '#e7a531', '#d9d5e6', '#b45fae'].map(rgb)
  for (const { r, w, seto } of andadores) {
    if (!seto) continue
    for (let i = 1; i < r.length; i++) {
      const a = r[i - 1], b = r[i], L = Math.hypot(b.x - a.x, b.y - a.y), n = Math.floor(L * m / 1.15), d = (w / 2 + 0.6) * U
      for (let k = 0; k < n; k++) for (const lado of [1, -1]) {
        const q = ruido(a.x + k * 3.1, a.y + lado * 7.7 + i), t = (k + 0.5) / n
        const x = a.x + (b.x - a.x) * t - (b.y - a.y) / L * d * lado, y = a.y + (b.y - a.y) * t + (b.x - a.x) / L * d * lado
        if (x < 0 || y < 0 || x >= EXT || y >= EXT || estorba(x, y, 0.4) || cima(x, y)?.clase !== PASTO || techado(x, y)) continue
        plantar(matas, x, y, 0.85 + q * 0.3, q > 0.9 ? PETALOS[q * 977 % 4 | 0] : MATAS[q * 91 % 4 | 0], q * 6.28, 32)
      }
    }
  }

  // ---------- raised streets ----------
  const obra = { pos: [], nor: [], col: [], idx: [] }, pintura = { pos: [], nor: [], col: [], idx: [] }, cubiertas = []
  const cerca3 = new Map()
  {
    const g = 0.004, [o, e] = [tx / n * 360 - 180, (tx + 1) / n * 360 - 180], laDe = y => Math.atan(Math.sinh(Math.PI * (1 - 2 * y / n))) * 180 / Math.PI, [no, su] = [laDe(ty), laDe(ty + 1)]
    const cara = (m, a, b, c, d, nx, ny, nz, color) => { // a b c d around, seen from the normal
      const k = m.pos.length / 3
      for (const p of [a, b, c, d]) { m.pos.push(p[0], p[1], p[2]); m.nor.push(nx, ny, nz); m.col.push(color[0] / 255, color[1] / 255, color[2] / 255) }
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2]
      const s = (uy * vz - uz * vy) * nx + (uz * vx - ux * vz) * ny + (ux * vy - uy * vx) * nz
      if (s > 0) m.idx.push(k, k + 1, k + 2, k, k + 2, k + 3); else m.idx.push(k, k + 2, k + 1, k, k + 3, k + 2)
    }
    // linear light, and what faces the sun a little darker so that it ends up like the flat streets of the map
    const tinta = (hex, k = 1) => rgb(hex).map(c => (c / 255) ** 2.2 * k * 255)
    const ASFALTO = [tinta('#a39e96', 0.74), tinta('#8c8882', 0.74)], CONCRETO = tinta('#cdc5b6'), MURO = tinta('#b9b0a0'), SOMBRA = tinta('#8f887c'), PASARELA = tinta('#c3bcae', 0.8), BLANCA = tinta('#f4ecd8', 0.8), AMARILLA = tinta('#dcb04a', 0.8)
    pts3.forEach((p, id) => {
      if (p.caja[2] < o - g || p.caja[0] > e + g || p.caja[3] < su - g || p.caja[1] > no + g) return
      const q = p.ll.map(aTesela), v = q.map((r, i) => [X(r.x), p.y[i], X(r.y)]), N = v.length
      cerca3.set(id, { v })
      const dir = v.slice(1).map((b, i) => { const a = v[i], L = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1; return [(b[0] - a[0]) / L, (b[2] - a[2]) / L, L] })
      // sideways at each vertex, shared by the two pieces that meet there
      const lat = v.map((_, i) => { const a = dir[Math.max(0, i - 1)], b = dir[Math.min(N - 2, i)], x = a[0] + b[0], z = a[1] + b[1], L = Math.hypot(x, z) || 1, k = 1 / Math.max(0.6, (x * b[0] + z * b[1]) / L); return [-z / L * k, x / L * k] })
      const W = p.w / 2, losa = p.pie ? 0.35 : 0.9, baranda = p.pie ? 1.1 : 0.85, asfalto = p.pie ? PASARELA : ASFALTO[p.r > 1 ? 1 : 0]
      const carriles = []
      if (!p.pie && p.r > 1) {
        const ancho = (p.w - (p.r === 5 ? 1.6 : 0.8)) / p.n
        if (!p.o && p.n > 1) carriles.push([0, 0])
        for (let c = 1; c < p.n; c++) { const d = (c - p.n / 2) * ancho; if (p.o || (p.n > 2 && Math.abs(d) > 0.5)) carriles.push([d, 1]) }
        if (p.r === 5) carriles.push([W - 0.5, 2], [0.5 - W, 2])
      }
      let van = 0
      for (let i = 0; i < N - 1; i++) {
        const a = v[i], b = v[i + 1], [ux, uz, L] = dir[i], f = p.marcas[i], medio = { x: (q[i].x + q[i + 1].x) / 2, y: (q[i].y + q[i + 1].y) / 2 }, s0 = van
        van += L
        if (medio.x < 0 || medio.x >= EXT || medio.y < 0 || medio.y >= EXT || L < 0.02) continue
        const en = (k, d, dy = 0) => { const r = k ? b : a, l = lat[i + k]; return [r[0] + l[0] * d, r[1] + dy, r[2] + l[1] * d] }
        const suelo = d => [0, 1].map(k => { const r = en(k, d); return alto(r[0] / m + EXT / 2, r[2] / m + EXT / 2) }), ny = [0, 1, 0]
        cara(obra, en(0, -W), en(1, -W), en(1, W), en(0, W), ...ny, asfalto)
        const pte = f & 1, tierra = suelo(0), libre = Math.max(a[1] - tierra[0], b[1] - tierra[1])
        cubiertas.push(a[0], a[2], b[0], b[2], a[1], b[1], W, pte ? losa : 0)
        if (pte) cara(obra, en(0, -W, -losa), en(1, -W, -losa), en(1, W, -losa), en(0, W, -losa), 0, -1, 0, SOMBRA)
        // the map draws dir with y south, so left in the generator (north up) is the negative side here
        for (const [lado, bit] of [[-1, 2], [1, 4]]) {
          if (f & bit) continue
          const g = suelo(lado * W), nx = -uz * lado, nz = ux * lado, D = lado * W, bajo = k => pte ? -losa : Math.min(-0.1, g[k] - (k ? b : a)[1] - 0.8)
          cara(obra, en(0, D), en(1, D), en(1, D, bajo(1)), en(0, D, bajo(0)), nx, 0, nz, pte ? CONCRETO : MURO)
          if (!pte && libre < 1.2) continue
          const d = D - lado * 0.22
          cara(obra, en(0, D), en(1, D), en(1, D, baranda), en(0, D, baranda), nx, 0, nz, CONCRETO)
          cara(obra, en(0, d), en(1, d), en(1, d, baranda), en(0, d, baranda), -nx, 0, -nz, CONCRETO)
          cara(obra, en(0, d, baranda), en(1, d, baranda), en(1, D, baranda), en(0, D, baranda), ...ny, CONCRETO)
        }
        if (f & 8) for (const d of p.w > 8 ? [-W * 0.55, W * 0.55] : [0]) {
          const r = p.pie ? 0.3 : 0.6, c = en(0, d), y1 = c[1] - losa, y0 = alto(c[0] / m + EXT / 2, c[2] / m + EXT / 2) - 1, e = (s, t, y) => [c[0] + ux * r * s - uz * r * t, y, c[2] + uz * r * s + ux * r * t]
          for (const [s, t] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) cara(obra, e(s || -1, t || -1, y0), e(s || 1, t || 1, y0), e(s || 1, t || 1, y1), e(s || -1, t || -1, y1), ux * s - uz * t, 0, uz * s + ux * t, CONCRETO)
        }
        if (f & 16) for (const [d, tipo] of carriles) {
          const punto = (k, o) => { const t = Math.max(0, Math.min(1, k / L)), A = en(0, d + o, 0.03), B = en(1, d + o, 0.03); return A.map((x, j) => x + (B[j] - x) * t) }
          for (let k = tipo === 1 ? -(s0 % 8) : 0; k < L; k += tipo === 1 ? 8 : L) { const k0 = Math.max(0, k), k1 = tipo === 1 ? Math.min(L, k + 3) : L; if (k1 > k0) cara(pintura, punto(k0, -0.1), punto(k1, -0.1), punto(k1, 0.1), punto(k0, 0.1), ...ny, tipo ? BLANCA : AMARILLA) }
        }
      }
      // round ends, so streets that meet up there leave no notch
      if (!p.pie) for (const i of [0, N - 1]) {
        if (q[i].x < 0 || q[i].x >= EXT || q[i].y < 0 || q[i].y >= EXT) continue
        const k = obra.pos.length / 3, c = v[i]
        for (let a = 0; a <= 12; a++) { const g = a / 12 * Math.PI * 2; obra.pos.push(...(a ? [c[0] + Math.cos(g) * W, c[1] - 0.015, c[2] + Math.sin(g) * W] : [c[0], c[1] - 0.015, c[2]])); obra.nor.push(0, 1, 0); obra.col.push(...asfalto.map(x => x / 255)) }
        for (let a = 1; a <= 12; a++) obra.idx.push(k, k + (a % 12) + 1, k + a)
      }
    })
  }

  // ---------- network for the simulated traffic ----------
  // Streets cut at every junction. Ends carry their place in the whole map, so streets of two tiles join.
  const red = { pts: [], ini: [0], dato: [], punta: [] }
  {
    const lineas = [], uso = new Map(), K = p => Math.round(p.x * 2) * 65536 + Math.round(p.y * 2)
    deVias('calles', (p, ls) => {
      if (p.k !== 'mayor' && p.k !== 'menor') return
      const alza = p.e !== undefined && cerca3.get(p.e)?.v
      for (const l of ls) {
        // only the part inside this tile
        let t = []
        const cierra = () => { if (t.length > 1) { lineas.push([p, t]); t.forEach((q, i) => uso.set(q.k, (uso.get(q.k) ?? 0) + (i && i < t.length - 1 ? 2 : 1))) } t = [] }
        const pon = q => {
          let y = alto(q.x, q.y)
          if (alza) { let d = Infinity; const x = X(q.x), z = X(q.y); for (let i = 1; i < alza.length; i++) { const a = alza[i - 1], b = alza[i], dx = b[0] - a[0], dz = b[2] - a[2], k = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[2]) * dz) / (dx * dx + dz * dz || 1))), e = Math.hypot(x - a[0] - dx * k, z - a[2] - dz * k); if (e < d) { d = e; y = a[1] + (b[1] - a[1]) * k } } }
          t.push({ x: q.x, y: q.y, h: y, k: K(q) })
        }
        for (let i = 1; i < l.length; i++) {
          const a = l[i - 1], b = l[i]
          let k0 = 0, k1 = 1
          for (const [p0, d] of [[a.x, b.x - a.x], [a.y, b.y - a.y]]) {
            if (Math.abs(d) < 1e-9) { if (p0 < 0 || p0 > EXT) k1 = -1; continue }
            const u = -p0 / d, w = (EXT - p0) / d
            k0 = Math.max(k0, Math.min(u, w)); k1 = Math.min(k1, Math.max(u, w))
          }
          if (k0 >= k1) { cierra(); continue }
          const en = k => ({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k })
          if (!t.length) pon(k0 ? en(k0) : a)
          pon(k1 < 1 ? en(k1) : b)
          if (k1 < 1) cierra()
        }
        cierra()
      }
    })
    for (const [p, l] of lineas) {
      let a = 0
      for (let i = 1; i < l.length; i++) {
        if (i < l.length - 1 && uso.get(l[i].k) < 3) continue
        for (let k = a; k <= i; k++) red.pts.push(X(l[k].x), l[k].h, X(l[k].y))
        red.ini.push(red.pts.length / 3)
        red.dato.push(p.w / 10, p.n ?? 1, p.o ?? 0, p.r)
        red.punta.push(tx + l[a].x / EXT, ty + l[a].y / EXT, tx + l[i].x / EXT, ty + l[i].y / EXT)
        a = i
      }
    }
  }
  const rutas = { pts: new Float32Array(red.pts), ini: new Uint32Array(red.ini), dato: new Float32Array(red.dato), punta: new Float64Array(red.punta) }
  const hecho = q => q.idx.length ? { pos: new Float32Array(q.pos), nor: new Float32Array(q.nor), col: new Float32Array(q.col), idx: new Uint32Array(q.idx) } : null
  const puente = { obra: hecho(obra), pintura: hecho(pintura), cubiertas: new Float32Array(cubiertas) }
  const alturas = new Float32Array(129 * 129)
  for (let j = 0; j < 129; j++) for (let i = 0; i < 129; i++) alturas[j * 129 + i] = alto(i * 32, j * 32)
  const buffers = [alturas.buffer]
  const mallas = trozos.filter(t => t.n).map(t => {
    const r = {
      pos: t.pos.slice(0, t.n * 3), nor: t.nor.slice(0, t.n * 4), uv: t.uv.slice(0, t.n * 4), col: t.col.slice(0, t.n * 4),
      idx: t.n > 65535 ? t.idx.slice(0, t.ni) : Uint16Array.from(t.idx.subarray(0, t.ni)), ini: new Uint32Array(t.ini), info: t.info,
    }
    buffers.push(r.pos.buffer, r.nor.buffer, r.uv.buffer, r.col.buffer, r.idx.buffer, r.ini.buffer)
    return r
  })
  const arboles = celdas.map(c => { const a = new Float32Array(c); buffers.push(a.buffer); return a })
  const matasListas = matas.map(c => { const a = new Float32Array(c); buffers.push(a.buffer); return a })
  const jardin = suelo.idx.length ? { pos: new Float32Array(suelo.pos), dat: new Float32Array(suelo.dat), idx: suelo.pos.length / 3 > 65535 ? new Uint32Array(suelo.idx) : new Uint16Array(suelo.idx) } : null
  if (jardin) buffers.push(jardin.pos.buffer, jardin.dat.buffer, jardin.idx.buffer)
  const plantas = { pts: new Float32Array(solidos.pts), ini: new Uint32Array([...solidos.ini, solidos.pts.length / 2]), alto: new Float32Array(solidos.alto) }
  buffers.push(plantas.pts.buffer, plantas.ini.buffer, plantas.alto.buffer)
  for (const q of [puente.obra, puente.pintura, rutas]) if (q) for (const v of Object.values(q)) buffers.push(v.buffer)
  return { datos: { puente, plantas, jardin, matas: matasListas, x: tx, y: ty, lado: EXT * m, mallas, arboles, rutas, alturas }, buffers }
}

// ---------- landmarks ----------
// the detailed level comes compressed; its decoder is only fetched when the first one is needed
let decodificador
const descomprimir = () => decodificador ??= import('./vendor/meshopt_decoder.js').then(async m => { await m.MeshoptDecoder.ready; return m.MeshoptDecoder })
async function modelo(url) {
  const buf = await fetch(url).then(r => { if (!r.ok) throw new Error(url + ' ' + r.status); return r.arrayBuffer() })
  const largo = new DataView(buf).getUint32(12, true), bin = 28 + largo
  const j = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 20, largo))), partes = j.meshes[0].primitives
  const dec = j.extensionsUsed?.includes('EXT_meshopt_compression') && await descomprimir()
  const vistas = j.bufferViews.map(v => {
    const q = v.extensions?.EXT_meshopt_compression
    if (!q) return { b: buf, o: bin + (v.byteOffset ?? 0), paso: v.byteStride }
    const sal = new Uint8Array(q.count * q.byteStride)
    dec.decodeGltfBuffer(sal, q.count, q.byteStride, new Uint8Array(buf, bin + (q.byteOffset ?? 0), q.byteLength), q.mode, q.filter)
    return { b: sal.buffer, o: 0, paso: q.mode === 'ATTRIBUTES' ? q.byteStride : 0 }
  })
  const TIPO = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }
  const acc = i => { const a = j.accessors[i], v = vistas[a.bufferView], T = TIPO[a.componentType]; return { n: a.count, o: (a.byteOffset ?? 0) / T.BYTES_PER_ELEMENT, k: v.paso ? v.paso / T.BYTES_PER_ELEMENT : 0, d: new T(v.b, v.o, Math.floor((v.paso ? v.paso * a.count : a.count * T.BYTES_PER_ELEMENT * (a.type === 'VEC3' ? 3 : 1)) / T.BYTES_PER_ELEMENT)) } }
  const { scale: e = [1, 1, 1], translation: t0 = [0, 0, 0] } = j.nodes[0]
  let nv = 0, ni = 0
  for (const p of partes) { nv += j.accessors[p.attributes.POSITION].count; ni += j.accessors[p.indices].count }
  const pos = new Float32Array(nv * 3), nor = new Int8Array(nv * 4), dat = new Uint8Array(nv * 4), idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni)
  // materials by name; the page gives each one its place in the shared palette
  const materiales = []
  let v = 0, i = 0
  for (const p of partes) {
    const A = p.attributes, a = acc(A.POSITION), b = acc(A.NORMAL), c = acc(p.indices), s = A._AO === undefined ? null : acc(A._AO), mat = j.materials[p.material]
    let m = materiales.findIndex(q => q[0] === mat.name)
    if (m < 0) m = materiales.push([mat.name, mat.pbrMetallicRoughness.baseColorFactor.slice(0, 3)]) - 1
    const ka = a.k || 3, kb = b.k || 4
    for (let k = 0; k < a.n; k++) {
      for (let q = 0; q < 3; q++) { pos[(v + k) * 3 + q] = a.d[a.o + k * ka + q] * e[q] + t0[q]; nor[(v + k) * 4 + q] = b.d[b.o + k * kb + q] }
      dat[(v + k) * 4] = m
      dat[(v + k) * 4 + 1] = s ? s.d[s.o + k * (s.k || 1)] : 235
    }
    for (let k = 0; k < c.n; k++) idx[i + k] = c.d[c.o + k] + v
    v += a.n; i += c.n
  }
  return { pos, nor, dat, idx, materiales }
}

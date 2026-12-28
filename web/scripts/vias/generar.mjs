// Streets, lane marks, crossings and bridges of Morelos, from OpenStreetMap (ODbL).
//   npm i --no-save geojson-vt vt-pbf
//   node scripts/vias/generar.mjs                   downloads from Overpass
//   node scripts/vias/generar.mjs a.json b.json     uses saved Overpass answers
// Writes public/morelos/vias.pmtiles (flat streets, z8-14) and public/morelos/puentes.json (raised streets).
//
// What is measured and what is not: axes, one way, bridges, levels and most lane counts are surveyed in OSM.
// OSM has no heights, so a bridge over a street is given 5.5 m and its ramps an 8 % slope.
import fs from 'node:fs'
import zlib from 'node:zlib'
import path from 'node:path'
import os from 'node:os'
import geojsonvt from 'geojson-vt'
import vtpbf from 'vt-pbf'

const CONSULTAS = [`[out:json][timeout:300][maxsize:900000000];area["ISO3166-2"="MX-MOR"][admin_level=4]->.m;
way(area.m)[highway~"^(motorway|trunk|primary|secondary|tertiary|unclassified|residential|living_street|service|pedestrian|road|motorway_link|trunk_link|primary_link|secondary_link|tertiary_link)$"];out body geom qt;`,
`[out:json][timeout:120];area["ISO3166-2"="MX-MOR"][admin_level=4]->.m;
(node(area.m)[highway=crossing];way(area.m)[highway~"^(footway|path|steps|cycleway)$"][bridge][bridge!=no]->.f;
node(w.f)->.n;way(bn.n)[highway~"^(footway|path|steps|cycleway)$"];);out body geom qt;`]
const bajar = async q => {
  const r = await fetch('https://overpass-api.de/api/interpreter', { method: 'POST', body: new URLSearchParams({ data: q }), headers: { 'User-Agent': 'osm-query/1.0' } })
  if (!r.ok) throw new Error('Overpass ' + r.status)
  return (await r.json()).elements
}
const archivos = process.argv.slice(2), osm = []
for (const e of archivos.length ? archivos.flatMap(f => JSON.parse(fs.readFileSync(f)).elements) : (await Promise.all(CONSULTAS.map(bajar))).flat()) osm.push(e)

const MLAT = 111132, MLNG = 111320 * Math.cos(18.8 * Math.PI / 180), HOLGURA = 5.5, RAMPA = 0.08, ESCALERA = 0.5, PASO = 6
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1])
const ll = p => [p[0] / MLNG, p[1] / MLAT]

// ---------- ways ----------
const RANGO = { motorway: 5, trunk: 5, primary: 4, secondary: 3, tertiary: 2, residential: 1, unclassified: 1, road: 1, living_street: 1, service: 0, pedestrian: 0 }
const nodos = new Map()
let nuevo = -1
const vias = []
for (const e of osm) {
  if (e.type !== 'way' || !e.geometry || e.nodes.length < 2) continue
  const t = e.tags, base = t.highway.replace('_link', ''), enlace = t.highway.endsWith('_link'), pie = !(base in RANGO)
  if (t.area === 'yes') continue
  const one = t.oneway === 'yes' || t.oneway === '-1' || /roundabout|circular/.test(t.junction) || (base === 'motorway' && t.oneway !== 'no') ? 1 : 0
  const k = pie ? 'pie' : base === 'pedestrian' ? 'peatonal' : base === 'service' ? 'servicio' : RANGO[base] > 1 ? 'mayor' : 'menor'
  const rapida = RANGO[base] === 5
  const carriles = Math.min(8, Math.max(1, parseInt(t.lanes) || (enlace ? 1 : k === 'mayor' ? 2 : one ? 1 : 2)))
  const w = k === 'pie' ? 2.2 : k === 'peatonal' ? 5 : k === 'servicio' ? (t.service === 'parking_aisle' ? 4 : 4.5) : k === 'menor' ? (base === 'living_street' ? 5 : base === 'unclassified' ? 6 : 6.5) : Math.max(4.8, carriles * 3.5 + (rapida ? 1.6 : 0.8))
  const n = e.nodes.slice(), p = e.geometry.map(q => [q.lon * MLNG, q.lat * MLAT])
  if (t.oneway === '-1') { n.reverse(); p.reverse() }
  n.forEach((id, i) => nodos.set(id, p[i]))
  const b = t.bridge && t.bridge !== 'no' ? 1 : 0, tunel = t.tunnel && t.tunnel !== 'no' ? 1 : 0, capa = b ? Math.max(1, parseInt(t.layer) || 1) : parseInt(t.layer) || 0
  vias.push({ n, seg: n.slice(1).map(() => b ? capa : 0), k, w, carriles, one, r: RANGO[base] ?? 0, rapida, enlace, tunel, nivel: tunel ? Math.min(capa, -1) : 0, firma: [k, w, carriles, one, base, enlace, tunel].join() })
}

// join ways of the same kind that follow each other, so lines have no needless ends
const puntas = new Map()
const anota = (id, v) => { if (!puntas.has(id)) puntas.set(id, new Set()); puntas.get(id).add(v) }
const usos = new Map()
for (const v of vias) { v.n.forEach((id, i) => usos.set(id, (usos.get(id) ?? 0) + (i && i < v.n.length - 1 ? 2 : 1))); anota(v.n[0], v); anota(v.n.at(-1), v) }
const voltear = v => { v.n.reverse(); v.seg.reverse() }
for (const v of vias) {
  if (v.muerta) continue
  for (let lado = 0; lado < 2; lado++) for (;;) {
    const id = lado ? v.n[0] : v.n.at(-1)
    if (usos.get(id) !== 2 || v.n[0] === v.n.at(-1) || v.n.length > 400) break
    const o = [...puntas.get(id)].find(q => q !== v && !q.muerta)
    if (!o || o.firma !== v.firma) break
    if ((lado ? o.n.at(-1) : o.n[0]) !== id) { if (v.one) break; voltear(o) }
    puntas.get(id).clear()
    if (lado) { v.n = [...o.n.slice(0, -1), ...v.n]; v.seg = [...o.seg, ...v.seg] } else { v.n.push(...o.n.slice(1)); v.seg.push(...o.seg) }
    o.muerta = true
    const otra = lado ? v.n[0] : v.n.at(-1)
    puntas.get(otra)?.delete(o); anota(otra, v)
  }
}
const cadenas = vias.filter(v => !v.muerta)

// ---------- spatial index ----------
const LG = 60, clave = (i, j) => i * 100003 + j
class Indice {
  constructor() { this.m = new Map() }
  pon(a, b, dato) {
    const n = Math.max(1, Math.ceil(dist(a, b) / LG * 2)), ya = new Set()
    for (let k = 0; k <= n; k++) { const q = clave(Math.floor((a[0] + (b[0] - a[0]) * k / n) / LG), Math.floor((a[1] + (b[1] - a[1]) * k / n) / LG)); if (ya.has(q)) continue; ya.add(q); if (!this.m.has(q)) this.m.set(q, []); this.m.get(q).push(dato) }
  }
  *cerca(p) { const i = Math.floor(p[0] / LG), j = Math.floor(p[1] / LG); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) yield* this.m.get(clave(i + a, j + b)) ?? [] }
}
const P = id => nodos.get(id)

// ---------- close to bridges, a vertex every few metres ----------
const zona = new Set()
for (const v of cadenas) v.seg.forEach((b, i) => { if (b) for (const id of [v.n[i], v.n[i + 1]]) { const [x, y] = P(id); for (let a = -3; a <= 3; a++) for (let c = -3; c <= 3; c++) zona.add(clave(Math.floor(x / LG) + a, Math.floor(y / LG) + c)) } })
const enZona = p => zona.has(clave(Math.floor(p[0] / LG), Math.floor(p[1] / LG)))
for (const v of cadenas) {
  if (!v.n.some(id => enZona(P(id)))) continue
  const n = [v.n[0]], seg = []
  for (let i = 1; i < v.n.length; i++) {
    const a = P(v.n[i - 1]), b = P(v.n[i]), m = enZona(a) || enZona(b) ? Math.max(1, Math.ceil(dist(a, b) / PASO)) : 1
    for (let k = 1; k <= m; k++) {
      let id = v.n[i]
      if (k < m) { id = nuevo--; nodos.set(id, [a[0] + (b[0] - a[0]) * k / m, a[1] + (b[1] - a[1]) * k / m]) }
      n.push(id); seg.push(v.seg[i - 1])
    }
  }
  v.n = n; v.seg = seg; v.densa = true
}

// ---------- terrain, the same tiles and sampling the viewer uses ----------
const Z = 15, N15 = 2 ** Z, cache = process.env.CACHE_DEM ?? path.join(os.tmpdir(), 'morelos-dem'), dem = new Map()
fs.mkdirSync(cache, { recursive: true })
const pix = p => { const [lng, lat] = ll(p); return [(lng + 180) / 360 * N15 * 256, (0.5 - Math.asinh(Math.tan(lat * Math.PI / 180)) / (2 * Math.PI)) * N15 * 256] }
function png(buf) {
  let o = 8, ancho, alto, canales; const partes = []
  while (o < buf.length) { const L = buf.readUInt32BE(o), t = buf.toString('latin1', o + 4, o + 8), d = buf.subarray(o + 8, o + 8 + L); if (t === 'IHDR') { ancho = d.readUInt32BE(0); alto = d.readUInt32BE(4); canales = { 2: 3, 6: 4 }[d[9]]; if (d[8] !== 8 || !canales) throw new Error('unexpected PNG') } if (t === 'IDAT') partes.push(d); o += 12 + L }
  const raw = zlib.inflateSync(Buffer.concat(partes)), fila = ancho * canales, sal = new Uint8Array(alto * fila)
  for (let y = 0; y < alto; y++) {
    const f = raw[y * (fila + 1)]
    for (let x = 0; x < fila; x++) {
      const v = raw[y * (fila + 1) + 1 + x], a = x >= canales ? sal[y * fila + x - canales] : 0, b = y ? sal[(y - 1) * fila + x] : 0, c = x >= canales && y ? sal[(y - 1) * fila + x - canales] : 0
      const q = a + b - c, pa = Math.abs(q - a), pb = Math.abs(q - b), pc = Math.abs(q - c)
      sal[y * fila + x] = v + (f === 1 ? a : f === 2 ? b : f === 3 ? (a + b) >> 1 : f === 4 ? (pa <= pb && pa <= pc ? a : pb <= pc ? b : c) : 0)
    }
  }
  const h = new Float32Array(ancho * alto)
  for (let i = 0; i < h.length; i++) h[i] = sal[i * canales] * 256 + sal[i * canales + 1] + sal[i * canales + 2] / 256 - 32768
  return h
}
const faltan = new Set()
for (const v of cadenas) if (v.densa) for (const id of v.n) if (enZona(P(id))) { const [x, y] = pix(P(id)); for (const a of [0, 1]) for (const b of [0, 1]) faltan.add(Math.floor((x + a) / 256) + '/' + Math.floor((y + b) / 256)) }
const cola = [...faltan]
console.log('elevation tiles', cola.length)
await Promise.all(Array.from({ length: 16 }, async () => {
  for (let k; (k = cola.pop());) {
    const f = path.join(cache, k.replace('/', '-') + '.png')
    if (!fs.existsSync(f)) { const r = await fetch(`https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${Z}/${k}.png`); if (!r.ok) throw new Error('DEM ' + r.status); fs.writeFileSync(f, Buffer.from(await r.arrayBuffer())) }
    dem.set(k, png(fs.readFileSync(f)))
  }
}))
const terreno = p => {
  const [x, y] = pix(p), i = Math.floor(x), j = Math.floor(y), s = x - i, t = y - j, en = (a, b) => dem.get((a >> 8) + '/' + (b >> 8))?.[(b & 255) * 256 + (a & 255)]
  return (en(i, j) * (1 - s) + en(i + 1, j) * s) * (1 - t) + (en(i, j + 1) * (1 - s) + en(i + 1, j + 1) * s) * t
}

// ---------- heights ----------
const T = new Map(), B = new Map(), H = new Map() // terrain, deck without raising, metres raised
const vecinos = new Map(), une = (a, b, d, s, pte) => { if (!vecinos.has(a)) vecinos.set(a, []); vecinos.get(a).push([b, d, s, pte]) }
const ind = new Indice(), tramos = []
cadenas.forEach(v => { if (!v.densa) return; for (let i = 0; i < v.seg.length; i++) {
  const a = P(v.n[i]), b = P(v.n[i + 1])
  if (!enZona(a) || !enZona(b)) continue
  for (const id of [v.n[i], v.n[i + 1]]) if (!T.has(id)) { const h = terreno(P(id)); T.set(id, h); B.set(id, h) }
  const s = v.k === 'pie' ? ESCALERA : RAMPA, d = dist(a, b)
  une(v.n[i], v.n[i + 1], d, s, v.seg[i]); une(v.n[i + 1], v.n[i], d, s, v.seg[i])
  const t = { v, i, a, b, na: v.n[i], nb: v.n[i + 1], capa: v.seg[i] || v.nivel, pte: v.seg[i] }
  tramos.push(t); ind.pon(a, b, t)
} })
// connected bridge pieces of one level
const grupo = new Map(), grupos = []
for (const t of tramos) {
  if (!t.pte || grupo.has(t.na + ':' + t.pte)) continue
  const g = { capa: t.pte, ids: [] }, pila = [t.na]
  grupos.push(g); grupo.set(t.na + ':' + t.pte, g)
  while (pila.length) { const id = pila.pop(); g.ids.push(id); for (const [o, , , p] of vecinos.get(id)) if (p === t.pte && !grupo.has(o + ':' + p)) { grupo.set(o + ':' + p, g); pila.push(o) } }
}
// between its ends a deck runs straight, whatever the ravine does below
for (const g of grupos) {
  const libres = g.ids.filter(id => !vecinos.get(id).some(v => !v[3]) && vecinos.get(id).length > 1)
  if (libres.length < g.ids.length) for (let k = 0; k < 40 * libres.length + 60; k++) {
    let cambio = 0
    for (const id of libres) { let s = 0, q = 0; for (const [o, d] of vecinos.get(id)) { s += B.get(o) / Math.max(d, 0.1); q += 1 / Math.max(d, 0.1) } const y = s / q; cambio = Math.max(cambio, Math.abs(y - B.get(id))); B.set(id, y) }
    if (cambio < 1e-3) break
  }
  for (const id of libres) B.set(id, Math.max(B.get(id), T.get(id)))
}
const Y = id => B.get(id) + (H.get(id) ?? 0)
const cruce = (a, b, c, d) => {
  const rx = b[0] - a[0], ry = b[1] - a[1], sx = d[0] - c[0], sy = d[1] - c[1], q = rx * sy - ry * sx
  if (Math.abs(q) < 1e-6) return null
  const t = ((c[0] - a[0]) * sy - (c[1] - a[1]) * sx) / q, u = ((c[0] - a[0]) * ry - (c[1] - a[1]) * rx) / q
  return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? [t, u] : null
}
const dijkstra = (origen, limite, paso) => {
  // origen: Map id -> cost; small graphs, so buckets are enough
  const mejor = new Map(origen), cubos = [], R = 0.05
  const mete = (id, c) => { const k = c / R | 0; (cubos[k] ??= []).push([id, c]) }
  for (const [id, c] of origen) mete(id, c)
  for (let k = 0; k < cubos.length; k++) for (let q = 0; q < (cubos[k]?.length ?? 0); q++) {
    const [id, c] = cubos[k][q]
    if (c > mejor.get(id)) continue
    for (const [o, d, s, p] of vecinos.get(id) ?? []) { const n = c + paso(d, s, p); if (n < limite && n < (mejor.get(o) ?? Infinity)) { mejor.set(o, n); mete(o, n) } }
  }
  return mejor
}
const bajo = new Set(), TOPE = 40
let elevados = 0
for (const capa of [...new Set(grupos.map(g => g.capa))].sort()) {
  const altos = new Map()
  for (const t of tramos) {
    if (t.pte !== capa) continue
    const g = grupo.get(t.na + ':' + capa)
    for (const o of ind.cerca([(t.a[0] + t.b[0]) / 2, (t.a[1] + t.b[1]) / 2])) {
      if (o.capa >= capa || o.v.tunel || o.v.k === 'pie' || [o.na, o.nb].some(id => id === t.na || id === t.nb)) continue
      const c = cruce(t.a, t.b, o.a, o.b)
      if (!c) continue
      const abajo = Y(o.na) + (Y(o.nb) - Y(o.na)) * c[1], arriba = B.get(t.na) + (B.get(t.nb) - B.get(t.na)) * c[0]
      g.sube = Math.min(16, Math.max(g.sube ?? 0, abajo + HOLGURA - arriba))
      g.cruza = true
      if (!o.pte && (H.get(o.na) ?? 0) < 0.5) { bajo.add(o.na); bajo.add(o.nb) }
    }
    if (g.sube > 0) for (const id of g.ids) altos.set(id, Math.max(altos.get(id) ?? 0, g.sube))
  }
  elevados += grupos.filter(g => g.capa === capa && g.sube > 0).length
  if (!altos.size) continue
  // ramps go down from the bridges along every connected street; what passes below stays on the ground
  const caida = dijkstra(new Map([...altos].map(([id, h]) => [id, TOPE - h])), TOPE, (d, s) => d * s)
  const piso = dijkstra(new Map([...bajo].map(id => [id, 0])), TOPE, (d, s) => d * s * 1.6)
  for (const [id, c] of caida) {
    const h = TOPE - c
    if (h > (H.get(id) ?? 0)) H.set(id, altos.has(id) ? h : Math.max(H.get(id) ?? 0, Math.min(h, piso.get(id) ?? Infinity)))
  }
}
const libreDe = id => T.has(id) ? Y(id) - T.get(id) : 0 // metres over the ground

// ---------- junctions ----------
const cuenta = new Map()
for (const v of cadenas) if (v.k === 'mayor' || v.k === 'menor') v.n.forEach((id, i) => { const q = cuenta.get(id) ?? cuenta.set(id, []).get(id); q.push(v); if (i && i < v.n.length - 1) q.push(v) })
const hueco = (id, v) => { const q = cuenta.get(id); return q?.length > 2 ? Math.max(...q.map(o => o === v ? 0 : o.w)) / 2 + 1.5 : 0 }

// ---------- raised streets ----------
const puentes = [], alzados = new Indice()
for (const v of cadenas) {
  if (!v.densa) continue
  let ini = -1
  const s = v.seg.map((b, i) => T.has(v.n[i]) && T.has(v.n[i + 1]) && (b || libreDe(v.n[i]) > 0.08 || libreDe(v.n[i + 1]) > 0.08))
  if (v.k === 'pie' && !s.some(Boolean)) continue
  for (let i = 0; i <= s.length; i++) {
    if (s[i] && ini < 0) ini = i
    if (!s[i] && ini >= 0) {
      const t = { v, ini, fin: i, id: puentes.length }
      puentes.push(t)
      for (let k = ini; k < i; k++) { const d = { t, a: P(v.n[k]), b: P(v.n[k + 1]), ya: Y(v.n[k]), yb: Y(v.n[k + 1]), w: v.w }; alzados.pon(d.a, d.b, d) }
      ini = -1
    }
  }
}
const cercaDe = (p, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], k = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1))); return [Math.hypot(p[0] - a[0] - dx * k, p[1] - a[1] - dy * k), k] }
const sal = []
for (const t of puentes) {
  const { v, ini, fin } = t, ids = v.n.slice(ini, fin + 1), pts = ids.map(P), marcas = []
  let desde = 1e9
  const cortes = v.k === 'mayor' ? ids.map(id => hueco(id, v)) : []
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1], L = dist(a, b) || 1, nx = -(b[1] - a[1]) / L, ny = (b[0] - a[0]) / L, m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], y = (Y(ids[i]) + Y(ids[i + 1])) / 2, pte = v.seg[ini + i]
    let f = pte ? 1 : 0
    // no wall where another raised street joins at the same height
    for (const [lado, bit] of [[1, 2], [-1, 4]]) {
      const q = [m[0] + nx * lado * (v.w / 2 + 0.3), m[1] + ny * lado * (v.w / 2 + 0.3)]
      for (const o of alzados.cerca(q)) { if (o.t === t) continue; const [d, k] = cercaDe(q, o.a, o.b); if (d < o.w / 2 + 0.2 && Math.abs(o.ya + (o.yb - o.ya) * k - y) < 1.8) { f |= bit; break } }
    }
    desde += L
    if (pte && desde > 22 && libreDe(ids[i]) > 3) {
      let estorba = false
      for (const o of ind.cerca(a)) if (o.capa < pte && o.v !== v && cercaDe(a, o.a, o.b)[0] < o.v.w / 2 + 1.4) { estorba = true; break }
      if (!estorba) { f |= 8; desde = 0 }
    }
    if (v.k === 'mayor' && !cortes.some((c, j) => c && cercaDe(pts[j], a, b)[0] < c)) f |= 16
    marcas.push(f)
  }
  let px = 0, py = 0
  const plano = pts.flatMap(p => { const [x, y] = ll(p).map(q => Math.round(q * 1e6)), r = [x - px, y - py]; px = x; py = y; return r })
  sal.push([Math.round(v.w * 10), v.carriles, v.one, v.rapida ? 5 : v.r, v.k === 'pie' ? 1 : 0, marcas, plano, ids.map(id => Math.round(Y(id) * 10))])
}

// ---------- flat streets ----------
const quedan = new Set()
for (const v of cadenas) v.n.forEach((id, i) => { if (!i || i === v.n.length - 1 || usos.get(id) > 2 || (usos.get(id) ?? 0) === 0 && libreDe(id) > 0.05) quedan.add(id) })
const simplifica = (ids, tol) => {
  const usa = new Uint8Array(ids.length); usa[0] = usa[ids.length - 1] = 1
  const pila = []
  let a = 0
  for (let i = 1; i < ids.length; i++) if (quedan.has(ids[i]) || i === ids.length - 1) { usa[i] = 1; pila.push([a, i]); a = i }
  while (pila.length) { const [i, j] = pila.pop(); let m = 0, q = -1; for (let k = i + 1; k < j; k++) { const d = cercaDe(P(ids[k]), P(ids[i]), P(ids[j]))[0]; if (d > m) { m = d; q = k } } if (m > tol) { usa[q] = 1; pila.push([i, q], [q, j]) } }
  return ids.filter((_, i) => usa[i])
}
const rasgo = (props, lineas) => ({ type: 'Feature', properties: props, geometry: { type: 'MultiLineString', coordinates: lineas } })
const calles = [], rayas = []
for (const v of cadenas) {
  if (v.k === 'pie') continue
  const w = Math.round(v.w * 10), props = { k: v.k, w, r: v.r }
  if (v.k === 'mayor' || v.k === 'menor') { props.b = w + (v.rapida || v.enlace ? 12 : 32); props.n = v.carriles; if (v.one) props.o = 1 }
  if (v.enlace) props.l = 1
  const suelta = (ids, e) => { if (ids.length > 1) calles.push({ type: 'Feature', properties: e === undefined ? props : { ...props, e }, geometry: { type: 'LineString', coordinates: (e === undefined ? simplifica(ids, 0.35) : ids).map(id => ll(P(id))) } }) }
  const alto = v.seg.map((_, i) => v.densa && libreDe(v.n[i]) > 0.5 && libreDe(v.n[i + 1]) > 0.5)
  const deCual = i => puentes.findIndex(t => t.v === v && i >= t.ini && i < t.fin)
  let a = 0
  for (let i = 1; i <= alto.length; i++) if (i === alto.length || alto[i] !== alto[a]) { suelta(v.n.slice(a, i + 1), alto[a] ? deCual(a) : undefined); a = i }
  if (v.k !== 'mayor' || v.tunel) continue
  // marks stop before each junction and where the street leaves the ground
  const tramosMarca = []
  let linea = [], van = 0
  const largo = [0]
  for (let i = 1; i < v.n.length; i++) largo.push(van += dist(P(v.n[i - 1]), P(v.n[i])))
  const cortes = v.n.flatMap((id, i) => { const h = hueco(id, v); return h ? [[largo[i] - h, largo[i] + h]] : [] })
  alto.forEach((q, i) => { if (q) cortes.push([largo[i], largo[i + 1]]) })
  cortes.sort((p, q) => p[0] - q[0])
  let x = 0
  const limpio = simplifica(v.n, 0.35), en = new Map(v.n.map((id, i) => [id, largo[i]]))
  const parte = (d0, d1) => {
    if (d1 - d0 < 7) return
    const pt = d => { let i = 1; while (i < largo.length - 1 && largo[i] < d) i++; const p = P(v.n[i - 1]), q = P(v.n[i]), k = (d - largo[i - 1]) / (largo[i] - largo[i - 1] || 1); return ll([p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k]) }
    tramosMarca.push([pt(d0), ...limpio.filter((id, i) => (i || v.n[0] !== v.n.at(-1)) && en.get(id) > d0 + 0.5 && en.get(id) < d1 - 0.5).map(id => ll(P(id))), pt(d1)])
  }
  for (const [d0, d1] of cortes) { parte(x, d0); x = Math.max(x, d1) }
  parte(x, van)
  if (!tramosMarca.length) continue
  const C = v.carriles, ancho = (v.w - (v.rapida ? 1.6 : 0.8)) / C
  if (!v.one && C > 1) rayas.push(rasgo({ t: 'eje', d: 0 }, tramosMarca))
  if (C > (v.one ? 1 : 2)) for (let c = 1; c < C; c++) { const d = (c - C / 2) * ancho; if (v.one || Math.abs(d) > 0.5) rayas.push(rasgo({ t: 'carril', d: Math.round(d * 10) }, tramosMarca)) }
  if (v.rapida && !v.enlace) for (const lado of [-1, 1]) rayas.push(rasgo({ t: 'orilla', d: Math.round(lado * (v.w / 2 - 0.5) * 10) }, tramosMarca))
}
// crossings surveyed on the spot
const enVia = new Map()
for (const v of cadenas) if (v.k === 'mayor' || v.k === 'menor') v.n.forEach((id, i) => { if (id > 0) enVia.set(id, [v, i]) })
let cebras = 0
for (const e of osm) {
  if (e.type !== 'node' || !enVia.has(e.id) || /unmarked|informal|^no$/.test([e.tags?.crossing, e.tags?.['crossing:markings']].join(' '))) continue
  const [v, i] = enVia.get(e.id), a = P(v.n[Math.max(0, i - 1)]), b = P(v.n[Math.min(v.n.length - 1, i + 1)]), L = dist(a, b), p = P(e.id), s = v.w / 2 - 0.4
  if (libreDe(e.id) > 0.1 || L < 0.5) continue
  const nx = -(b[1] - a[1]) / L * s, ny = (b[0] - a[0]) / L * s
  rayas.push(rasgo({ t: 'cebra', d: 0 }, [[ll([p[0] - nx, p[1] - ny]), ll([p[0] + nx, p[1] + ny])]]))
  cebras++
}

// ---------- tiles ----------
const teselas = new Map(), EXT = 8192
const cajas = z => { const n = 2 ** z, x = l => Math.floor((l + 180) / 360 * n), y = l => Math.floor((0.5 - Math.asinh(Math.tan(l * Math.PI / 180)) / (2 * Math.PI)) * n); return [x(-99.52), y(19.16), x(-98.61), y(18.31)] }
const teselar = (capas, z0, z1, tolerancia) => {
  const ix = Object.fromEntries(Object.entries(capas).map(([n, f]) => [n, geojsonvt({ type: 'FeatureCollection', features: f }, { maxZoom: z1, indexMaxZoom: 5, indexMaxPoints: 0, extent: EXT, buffer: 128, tolerance: tolerancia })]))
  for (let z = z0; z <= z1; z++) {
    const [x0, y0, x1, y1] = cajas(z)
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) {
      const t = Object.fromEntries(Object.entries(ix).map(([n, i]) => [n, i.getTile(z, x, y)]).filter(([, q]) => q?.features.length))
      if (Object.keys(t).length) teselas.set([z, x, y].join(), zlib.gzipSync(vtpbf.fromGeojsonVt(t, { version: 2, extent: EXT }), { level: 9 }))
    }
  }
}
const sencilla = q => calles.filter(q).map(f => ({ ...f, properties: { k: f.properties.k, w: f.properties.w, r: f.properties.r } }))
teselar({ calles: sencilla(f => f.properties.r > 2) }, 8, 9, 6)
teselar({ calles: sencilla(f => f.properties.r > 1) }, 10, 11, 6)
teselar({ calles: sencilla(f => f.properties.r > 0 || f.properties.k === 'peatonal') }, 12, 12, 6)
teselar({ calles: calles.map(f => ({ ...f, properties: { k: f.properties.k, w: f.properties.w, r: f.properties.r, ...(f.properties.b && { b: f.properties.b }) } })) }, 13, 13, 5)
teselar({ calles, rayas }, 14, 14, 0)

// PMTiles v3, one root directory
const hilbert = (z, x, y) => {
  let id = 0
  for (let q = 0; q < z; q++) id += 4 ** q
  for (let s = 2 ** (z - 1); s >= 1; s /= 2) { const rx = x & s ? 1 : 0, ry = y & s ? 1 : 0; id += s * s * ((3 * rx) ^ ry); if (!ry) { if (rx) { x = s - 1 - (x & (s - 1)); y = s - 1 - (y & (s - 1)) } [x, y] = [y, x] } }
  return id
}
const lista = [...teselas].map(([k, b]) => [hilbert(...k.split(',').map(Number)), b]).sort((a, b) => a[0] - b[0])
const bytes = [], varint = v => { while (v > 127) { bytes.push(v % 128 | 128); v = Math.floor(v / 128) } bytes.push(v) }
varint(lista.length)
lista.forEach(([id], i) => varint(id - (i ? lista[i - 1][0] : 0)))
lista.forEach(() => varint(1))
lista.forEach(([, b]) => varint(b.length))
lista.forEach((_, i) => varint(i ? 0 : 1)) // each tile right after the one before
const raiz = zlib.gzipSync(Buffer.from(bytes), { level: 9 })
const meta = zlib.gzipSync(JSON.stringify({ name: 'Vialidades de Morelos', attribution: '© OpenStreetMap contributors (ODbL)', vector_layers: [{ id: 'calles', fields: { k: 'String', w: 'Number', b: 'Number', n: 'Number', o: 'Number', r: 'Number', e: 'Number' } }, { id: 'rayas', fields: { t: 'String', d: 'Number' } }] }))
if (127 + raiz.length > 16384) throw new Error('root directory too large: ' + raiz.length)
const cab = Buffer.alloc(127), total = lista.reduce((s, [, b]) => s + b.length, 0), en8 = (v, o) => cab.writeBigUInt64LE(BigInt(v), o)
cab.write('PMTiles', 0, 'latin1'); cab[7] = 3
en8(127, 8); en8(raiz.length, 16); en8(127 + raiz.length, 24); en8(meta.length, 32); en8(127 + raiz.length + meta.length, 40); en8(0, 48); en8(127 + raiz.length + meta.length, 56); en8(total, 64)
en8(lista.length, 72); en8(lista.length, 80); en8(lista.length, 88)
cab[96] = 1; cab[97] = 2; cab[98] = 2; cab[99] = 1; cab[100] = 8; cab[101] = 14
;[-99.52, 18.31, -98.61, 19.16].forEach((v, i) => cab.writeInt32LE(Math.round(v * 1e7), 102 + i * 4))
cab[118] = 12; cab.writeInt32LE(-990500000, 119); cab.writeInt32LE(187800000, 123)
const destino = new URL('../../public/morelos/', import.meta.url)
fs.writeFileSync(new URL('vias.pmtiles', destino), Buffer.concat([cab, raiz, meta, ...lista.map(q => q[1])]))
fs.writeFileSync(new URL('puentes.json', destino), JSON.stringify(sal))
console.log({ cadenas: cadenas.length, calles: calles.length, rayas: rayas.length, cebras, grupos: grupos.length, elevados, puentes: sal.length, vertices: sal.reduce((s, p) => s + p[7].length, 0), teselas: lista.length, raiz: raiz.length, MB: (total / 1e6).toFixed(2), puentesKB: fs.statSync(new URL('puentes.json', destino)).size >> 10 })

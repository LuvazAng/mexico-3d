// First thing the page runs: what several parts need, asked for once and as early as possible.
// The city workers start here, so buildings are made while the map library is still arriving.
/* global pmtiles, visita */
const CENTRO = visita.vista ?? { center: innerWidth <= 700 ? [-99.2355, 18.9209] : [-99.2359, 18.9211], zoom: innerWidth <= 700 ? 16.2 : 16.9, pitch: 58, bearing: 32 }
const TIPOS = {
  escuela: ['Escuelas', '#4a78b5'], salud: ['Salud', '#c2474f'], culto: ['Templos', '#8b5a9f'],
  gobierno: ['Gobierno', '#8b2243'], cultura: ['Cultura e historia', '#c98a1b'], mercado: ['Mercados', '#d9702e'],
  comercio: ['Comercio', '#b98563'], transporte: ['Transporte', '#4f6d7a'], industria: ['Industria', '#6d6a75'],
  verde: ['Parques y áreas verdes', '#8fb062'], bosque: ['Bosque', '#7f9f5c'], deporte: ['Canchas', '#7fae7a'],
  panteon: ['Panteones', '#a9b59a'], plaza: ['Plazas', '#d8c9a8'], agua: ['Agua', '#7fb4cf'], montana: ['Cerros y cuevas', '#7a6a52'],
}
const indiceMonumentos = fetch('./monumentos/indice.json').then(r => r.json())

// ---------- what was downloaded on an earlier visit ----------
// Only relief and pieces of .pmtiles. The first piece of each file always comes from the network and brings its
// ETag, which is part of the name of the others: a new version of the map never mixes with an old one.
const guardado = globalThis.caches ? caches.open('morelos-datos-1').catch(() => null) : Promise.resolve(null)
const llave = nombre => new URL('./guardado/' + encodeURIComponent(nombre), location.href).href
async function conMemoria(nombre, traer) {
  const c = await guardado, hay = await c?.match(llave(nombre)).catch(() => null)
  if (hay) return hay.arrayBuffer()
  const dato = await traer()
  // written when the page is quiet
  if (c) setTimeout(() => c.put(llave(nombre), new Response(dato)).catch(() => {}), 4000)
  return dato
}
setTimeout(async () => {
  const c = await guardado, k = await c?.keys() ?? []
  for (const q of k.slice(0, Math.max(0, k.length - 900))) c.delete(q) // oldest first, about 60 MB stay
}, 20000)

// ---------- files that the map and the workers share ----------
// a connection that drops for a moment must not leave a hole in the city
const bajar = async (url, opciones, veces = 3) => {
  for (let i = 1; ; i++) {
    try { return await fetch(url, opciones) } catch (error) { if (i === veces) throw error }
    await new Promise(r => setTimeout(r, 250 * i))
  }
}
const recordar = (mapa, clave, max, traer) => {
  let p = mapa.get(clave)
  if (p) { mapa.delete(clave); mapa.set(clave, p); return p }
  p = traer()
  mapa.set(clave, p)
  p.catch(() => mapa.delete(clave))
  if (mapa.size > max) mapa.delete(mapa.keys().next().value)
  return p
}
// The map and the city read the same .pmtiles, often the same tile at the same moment.
const pedidos = new Map(), versiones = new Map()
window.leerRango = (url, inicio, largo) => recordar(pedidos, url + '|' + inicio + '|' + largo, 160, async () => {
  let etag
  const traer = async () => {
    // the browser's own cache fails at times with many pieces of one file at once; conMemoria does its work
    const r = await bajar(url, { cache: 'no-store', headers: { Range: `bytes=${inicio}-${inicio + largo - 1}` } })
    if (r.status !== 206 && !r.ok) throw new Error('tiles ' + r.status)
    const data = await r.arrayBuffer()
    etag = r.headers.get('ETag') || undefined
    // a server without ranges sends the whole file
    return r.status === 206 ? data : data.slice(inicio, inicio + largo)
  }
  if (inicio === 0) { const data = await traer(); versiones.set(url, etag); return { data, etag } }
  const v = versiones.get(url)
  return v ? { data: await conMemoria([url, v, inicio, largo].join('|'), traer), etag: v } : { data: await traer(), etag }
})
window.archivoTeselas = url => new pmtiles.PMTiles({ getKey: () => url, getBytes: (inicio, largo) => window.leerRango(url, inicio, largo) })
// Elevation, by z/x/y. The opening view and the archaeological zones come from this site.
const alturas = new Map(), dondeRelieve = Promise.all([import('./relieve/teselas.js'), import('./relieve/ligeras.js')])
window.leerRelieve = clave => recordar(alturas, clave, 120, async () => {
  const [{ relieve }, { ligeras }] = await dondeRelieve, url = ligeras.has(clave) ? new URL(`./relieve/${clave}.webp`, location.href).href : relieve(clave)
  const traer = async () => { const r = await bajar(url); if (!r.ok) throw new Error('DEM ' + r.status); return r.arrayBuffer() }
  return url.startsWith(location.origin) ? traer() : conMemoria(url, traer)
})

// ---------- city workers ----------
// tiles of level 14 around the camera, the most useful first; the centre is given in tiles
const teselasCerca = (x, y, zoom, pitch, bearing) => {
  // look a little ahead of the centre, where a tilted camera sees farther
  const adelante = Math.tan(pitch * Math.PI / 180) * 0.32 / 2 ** (zoom - 14) * 0.8, b = bearing * Math.PI / 180, fx = x + Math.sin(b) * adelante, fy = y - Math.cos(b) * adelante, lista = []
  for (let j = Math.floor(fy) - 2; j <= fy + 2; j++) for (let i = Math.floor(fx) - 2; i <= fx + 2; i++) lista.push([Math.min(Math.hypot(i + 0.5 - fx, j + 0.5 - fy), Math.hypot(i + 0.5 - x, j + 0.5 - y)), i + '/' + j])
  return lista.sort((a, z) => a[0] - z[0]).map(q => q[1])
}
const ciudadObrero = (() => {
  // two when the processor has cores to spare
  const obreros = Array.from({ length: (navigator.hardwareConcurrency ?? 4) >= 6 ? 2 : 1 }, () => ({ w: new Worker('./ciudad-worker.js', { type: 'module' }), carga: 0 }))
  const listas = [], modelos = new Map(), pedidas = new Set()
  let llega = null, serie = 0
  const menos = () => obreros.reduce((a, b) => b.carga < a.carga ? b : a)
  for (const o of obreros) o.w.onmessage = ({ data }) => {
    if (data.rango) {
      const p = data.relieve ? window.leerRelieve(data.relieve) : window.leerRango(data.url, data.inicio, data.largo)
      p.then(dato => o.w.postMessage({ rango: data.rango, dato }), e => o.w.postMessage({ rango: data.rango, error: String(e) }))
      return
    }
    o.carga--
    if (data.modelo) { const [si, no] = modelos.get(data.modelo); modelos.delete(data.modelo); data.error ? no(new Error(data.error)) : si(data); return }
    pedidas.delete(data.clave)
    if (llega) llega(data); else listas.push(data)
  }
  const tesela = clave => {
    const o = menos(), [x, y] = clave.split('/').map(Number)
    pedidas.add(clave)
    o.carga++
    o.w.postMessage({ clave, x, y })
  }
  indiceMonumentos.then(indice => {
    const url = f => new URL(f, location.href).href
    for (const o of obreros) o.w.postMessage({ inicio: {
      pmtiles: url('./morelos.pmtiles'), vias: url('./vias.pmtiles'), puentes: url('./puentes.json'), jardines: url('./jardines.json'),
      limpia: indice.flatMap(m => m.limpia), colores: Object.fromEntries(Object.entries(TIPOS).map(([k, v]) => [k, v[1]])),
    } })
    // the first blocks, before there is a map to put them on
    const [lng, lat] = CENTRO.center, N = 2 ** 14, x = (lng + 180) / 360 * N, y = (0.5 - Math.asinh(Math.tan(lat * Math.PI / 180)) / (2 * Math.PI)) * N
    for (const k of teselasCerca(x, y, CENTRO.zoom, CENTRO.pitch, CENTRO.bearing).slice(0, 3)) if (!pedidas.has(k)) tesela(k)
  })
  return {
    pedidas, tesela, max: obreros.length + 2,
    modelo: url => new Promise((si, no) => { const o = menos(); modelos.set(++serie, [si, no]); o.carga++; o.w.postMessage({ modelo: serie, url }) }),
    alLlegar: f => { llega = f; for (const d of listas.splice(0)) f(d) },
  }
})()

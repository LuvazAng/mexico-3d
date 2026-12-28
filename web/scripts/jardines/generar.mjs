// Paths, trees, fountains, benches and walls of the parks of Morelos, from OpenStreetMap (ODbL).
//   node web/scripts/jardines/generar.mjs            downloads from Overpass
//   node web/scripts/jardines/generar.mjs a.json b.json   uses saved Overpass answers
// Writes web/public/morelos/jardines.json. Coordinates are integers in millionths of a degree.
import fs from 'node:fs'

const CONSULTA = `[out:json][timeout:120];
area["ISO3166-2"="MX-MOR"][admin_level=4]->.m;
(
 way["leisure"~"^(park|garden)$"](area.m);
 way["landuse"~"^(grass|village_green|recreation_ground|flowerbed)$"](area.m);
 way["place"="square"](area.m);
 way["highway"~"^(pedestrian|footway|path|steps)$"](area.m);
 way["amenity"="fountain"](area.m);
 way["barrier"="wall"](area.m);
 way(29369795); // atrium of the cathedral
 node["natural"="tree"](area.m);
 node["amenity"~"^(bench|fountain)$"](area.m);
);
out tags geom;`
const bajar = async () => {
  const r = await fetch('https://overpass-api.de/api/interpreter', { method: 'POST', body: new URLSearchParams({ data: CONSULTA }), headers: { 'User-Agent': 'osm-query/1.0' } })
  if (!r.ok) throw new Error('Overpass ' + r.status)
  return (await r.json()).elements
}
const archivos = process.argv.slice(2)
const osm = archivos.length ? archivos.flatMap(f => JSON.parse(fs.readFileSync(f)).elements) : await bajar()

const ATRIO = 29369795, JARDIN_CATEDRAL = 501048057, BORDA = 29369796
// OSM has the walks of the cathedral garden a few metres off. These axes were read by eye from an aerial view.
const PASEOS_CATEDRAL = [
  [5, [[-99.237131, 18.920839], [-99.237140, 18.920422]]],
  [5, [[-99.236949, 18.920882], [-99.236879, 18.920765], [-99.236863, 18.920585], [-99.236842, 18.920450]]],
  [4, [[-99.237138, 18.920582], [-99.236707, 18.920578]]],
]

const MLAT = 111132, MLNG = 111320 * Math.cos(18.8 * Math.PI / 180)
const xy = p => [p.lon * MLNG, p.lat * MLAT], ent = ([x, y]) => [Math.round(x / MLNG * 1e6), Math.round(y / MLAT * 1e6)]
const cerrado = e => e.geometry?.length > 3 && e.geometry[0].lat === e.geometry.at(-1).lat && e.geometry[0].lon === e.geometry.at(-1).lon
const caja = r => [Math.min(...r.map(p => p[0])), Math.min(...r.map(p => p[1])), Math.max(...r.map(p => p[0])), Math.max(...r.map(p => p[1]))]
const area = r => Math.abs(r.reduce((s, p, i) => { const q = r[(i + 1) % r.length]; return s + p[0] * q[1] - q[0] * p[1] }, 0)) / 2
const dentro = ([x, y], r) => { let si = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const a = r[i], b = r[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) si = !si } return si }

const poli = e => { const r = e.geometry.map(xy); return { id: e.id, t: e.tags, r, b: caja(r), a: area(r) } }
const verdes = osm.filter(e => cerrado(e) && !e.tags.barrier && (/^(park|garden)$/.test(e.tags.leisure) || /^(grass|village_green|recreation_ground|flowerbed)$/.test(e.tags.landuse) || e.tags.place === 'square')).map(poli)
const buscar = p => { let m = null; for (const v of verdes) if (p[0] >= v.b[0] && p[0] <= v.b[2] && p[1] >= v.b[1] && p[1] <= v.b[3] && (!m || v.a < m.a) && dentro(p, v.r)) m = v; return m }
const cuidado = v => v.t.leisure === 'garden' || v.id === BORDA || (v.t.leisure === 'park' && v.a < 30000) || v.t.place === 'square'
const plano = pts => pts.flatMap(ent)

const sal = { andadores: [], pisos: [], pastos: [], arboles: [], bancas: [], fuentes: [], muros: [] }
const ANCHO = { pedestrian: 5, footway: 2.6, steps: 2.6, path: 1.5 }
for (const e of osm) {
  const via = e.tags?.highway
  if (!via || !e.geometry) continue
  if (cerrado(e) && (e.tags.area === 'yes' || (via === 'pedestrian' && poli(e).a > 400 && e.tags.area !== 'no'))) {
    const p = poli(e)
    if (buscar(p.r.reduce((s, q) => [s[0] + q[0] / p.r.length, s[1] + q[1] / p.r.length], [0, 0]))) sal.pisos.push(plano(p.r.slice(0, -1)))
    continue
  }
  // keep only the stretches that run inside a park
  const ancho = Math.min(8, Math.max(1, parseFloat(e.tags.width) || ANCHO[via])), pts = e.geometry.map(xy)
  let tramo = [], seto = 0
  const cerrar = () => { if (tramo.length > 1) sal.andadores.push([Math.round(ancho * 10), via === 'steps' ? 1 : 0, seto, plano(tramo)]); tramo = [] }
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 3)), en = k => [a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]
    let antes = false
    for (let k = 0; k < n; k++) {
      const v = buscar(en(k + 0.5)), si = v && v.id !== JARDIN_CATEDRAL
      if (!si) { cerrar(); antes = false; continue }
      if (!tramo.length) { tramo.push(en(k)); seto = cuidado(v) ? 1 : 0 }
      if (antes) tramo.pop() // same straight line
      tramo.push(en(k + 1)); antes = true
    }
  }
  cerrar()
}
for (const [ancho, pts] of PASEOS_CATEDRAL) sal.andadores.push([ancho * 10, 0, 1, pts.flatMap(p => p.map(v => Math.round(v * 1e6)))])
// the atrium is paved; its garden goes on top
const atrio = osm.find(e => e.id === ATRIO), jardin = verdes.find(v => v.id === JARDIN_CATEDRAL)
if (atrio) sal.pisos.unshift(plano(poli(atrio).r.slice(0, -1)))
if (jardin) sal.pastos.push(plano(jardin.r.slice(0, -1)))

for (const e of osm) {
  if (e.type === 'node' && e.tags.natural === 'tree') {
    sal.arboles.push(...ent(xy(e)), e.tags.leaf_type === 'needleleaved' ? 1 : 0)
  } else if (e.type === 'node' && e.tags.amenity === 'bench') sal.bancas.push(...ent(xy(e)))
  else if (e.tags.amenity === 'fountain') {
    let c, r = 1.5
    if (e.type === 'node') c = xy(e)
    else { const p = poli(e); c = [(p.b[0] + p.b[2]) / 2, (p.b[1] + p.b[3]) / 2]; r = Math.sqrt(p.a / Math.PI) }
    if (r > 12 || e.tags.name === 'Fuente Magna') continue // already a landmark
    sal.fuentes.push([...ent(c), Math.round(r * 10), buscar(c)?.id === BORDA ? 1 : 0])
  } else if (e.tags.barrier === 'wall' && e.geometry) {
    const r = e.geometry.map(xy), junto = r.some(p => buscar(p) || [[5, 0], [-5, 0], [0, 5], [0, -5]].some(d => buscar([p[0] + d[0], p[1] + d[1]])))
    if (junto || (atrio && r.some(p => dentro(p, poli(atrio).r)))) sal.muros.push([Math.round((parseFloat(e.tags.height) || 2.4) * 10), plano(r)])
  }
}
// open sports grounds that the map lists as parks: no made-up trees there
const lugares = JSON.parse(fs.readFileSync(new URL('../../public/morelos/lugares.json', import.meta.url)))
sal.campos = lugares.filter(l => l[1] === 'verde' && /b[eé]isbol|baseball|cancha|^campo |f[uú]tbol/i.test(l[0])).flatMap(l => [Math.round(l[2] * 1e6), Math.round(l[3] * 1e6)])
const destino = new URL('../../public/morelos/jardines.json', import.meta.url)
fs.writeFileSync(destino, JSON.stringify(sal))
console.log(Object.entries(sal).map(([k, v]) => k + ' ' + (k === 'arboles' ? v.length / 3 : k === 'bancas' || k === 'campos' ? v.length / 2 : v.length)).join(', '), Math.round(fs.statSync(destino).size / 1024) + ' KB')

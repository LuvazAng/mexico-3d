// node web/scripts/monumentos/generar.mjs   writes web/public/morelos/monumentos/<id>/ and indice.json
import { mkdirSync, writeFileSync } from 'node:fs'
import { Modelo } from './kit.mjs'
import { glb, PANELES } from './glb.mjs'
import { MODELOS } from './modelos.mjs'

const destino = new URL('../../public/morelos/monumentos/', import.meta.url), indice = []
const mLat = 110650, mLng = lat => 111320 * Math.cos(lat * Math.PI / 180)
const commons = f => 'https://commons.wikimedia.org/wiki/File:' + encodeURIComponent(f.replaceAll(' ', '_'))

for (const d of MODELOS) {
  const [lods, tris] = [[], []]
  let centro, alto, usados, radio
  for (const fino of [true, false]) {
    const m = new Modelo(fino)
    d.hacer(m)
    const v = [...m.tris.values()].flat(2)
    if (fino) {
      const ext = k => v.reduce(([a, b], p) => [Math.min(a, p[k]), Math.max(b, p[k])], [Infinity, -Infinity])
      const [x, y, z] = [ext(0), ext(1), ext(2)]
      if (y[0] < -1e-6) throw new Error(d.id + ' goes below the base')
      centro = [(x[0] + x[1]) / 2, (z[0] + z[1]) / 2]
      alto = Math.round(y[1] * 10) / 10
      radio = Math.hypot(x[1] - x[0], z[1] - z[0]) / 2
      usados = [...m.tris.keys()]
    }
    lods.push(glb(m.tris, centro))
    tris.push(v.length / 3)
  }
  if (lods[1].length > 300000) throw new Error(`${d.id}: lod0 is ${lods[1].length} bytes`)
  const lat = d.ref[1] - centro[1] / mLat, lng = d.ref[0] + centro[0] / mLng(d.ref[1]), r = x => Math.round(x * 1e6) / 1e6
  const dir = new URL(d.id + '/', destino)
  mkdirSync(dir, { recursive: true })
  writeFileSync(new URL('lod1.glb', dir), lods[0])
  writeFileSync(new URL('lod0.glb', dir), lods[1])
  writeFileSync(new URL('manifest.json', dir), JSON.stringify({
    version: 1, id: d.id, name: d.name, city_id: 'morelos', center: [r(lng), r(lat)], height_m: alto,
    height_source: d.fuente ?? commons(d.fotos[0]), author: 'Luis Vazquez', license: 'MIT', units: 'm', up: 'Y', base_y: 0,
    lod0: 'lod0.glb', lod1: 'lod1.glb', attributes: ['NORMAL', '_PANEL'],
    panels: Object.fromEntries(PANELES.map((p, i) => [i, p[0]]).filter(p => usados.includes(p[1]))),
  }, null, 2) + '\n')
  writeFileSync(new URL('CREDITOS.md', dir), `# ${d.name}

Modelo original generado con \`web/scripts/monumentos\`, licencia MIT. No contiene texturas ni geometría de terceros.

- Planta y ubicación: colaboradores de OpenStreetMap (ODbL), cotejadas a la vista con imagen aérea.
- Altura: ${d.alturaPublicada ? 'publicada en la fuente de `height_source`.' : `**estimada** (${alto} m) por proporción en fotografía. No es una medición.`}
- ${d.nota}
- Fotografías consultadas como referencia visual (Wikimedia Commons):
${d.fotos.map(f => `  - ${f}`).join('\n')}
`)
  indice.push({
    id: d.id, nombre: d.name, centro: [r(lng), r(lat)], alto, estimada: !d.alturaPublicada, nota: d.nota, rumbo: (d.mira + 180) % 360, radio: d.cerca ?? Math.round(radio),
    limpia: d.limpia.map(p => p.map(([x, z]) => [r(d.ref[0] + x / mLng(d.ref[1])), r(d.ref[1] - z / mLat)])),
  })
  console.log(d.id.padEnd(30), String(alto).padStart(5) + ' m', `lod1 ${tris[0]} tris ${lods[0].length >> 10} KB`, `lod0 ${tris[1]} tris ${lods[1].length >> 10} KB`)
}
writeFileSync(new URL('indice.json', destino), JSON.stringify(indice) + '\n')

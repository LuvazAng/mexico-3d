// Compresses the detailed level (EXT_meshopt_compression), in place. Run after detallar.py:
//   npm i --no-save meshoptimizer && node web/scripts/monumentos/empacar.mjs [id ...]
import { readdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { MeshoptEncoder } from 'meshoptimizer'

await MeshoptEncoder.ready
const carpeta = fileURLToPath(new URL('../../public/morelos/monumentos/', import.meta.url))
const ids = process.argv.slice(2).length ? process.argv.slice(2) : readdirSync(carpeta).filter(d => existsSync(`${carpeta}${d}/lod1.glb`))
let total = 0
// the archaeological zones are large: their light level is compressed too
for (const [id, nivel] of ids.flatMap(id => existsSync(`${carpeta}${id}/zona.json`) ? [[id, 0], [id, 1]] : [[id, 1]])) {
  const ruta = `${carpeta}${id}/lod${nivel}.glb`, f = readFileSync(ruta), nj = f.readUInt32LE(12)
  const j = JSON.parse(f.subarray(20, 20 + nj)), bin = f.subarray(28 + nj)
  if (j.extensionsRequired?.includes('EXT_meshopt_compression')) { console.log(id, 'ya estaba'); continue }
  const vista = i => { const v = j.bufferViews[i]; return bin.subarray(v.byteOffset, v.byteOffset + v.byteLength) }
  const nuevas = [], trozos = []
  let largo = 0, crudo = 0
  const meter = (datos, paso, n, mode, target) => {
    const c = mode === 'ATTRIBUTES' ? MeshoptEncoder.encodeVertexBufferLevel(datos, n, paso, 2, 0) : MeshoptEncoder.encodeIndexBuffer(datos, n, paso)
    nuevas.push({ buffer: 1, byteOffset: crudo, byteLength: datos.length, ...(mode === 'ATTRIBUTES' && { byteStride: paso }), target, extensions: { EXT_meshopt_compression: { buffer: 0, byteOffset: largo, byteLength: c.length, byteStride: paso, count: n, mode } } })
    const p = Buffer.alloc(c.length + (-c.length & 3)); p.set(c); trozos.push(p); largo += p.length; crudo += datos.length + (-datos.length & 3)
    return nuevas.length - 1
  }
  for (const p of j.meshes[0].primitives) {
    const A = p.attributes, idx = j.accessors[p.indices], n = j.accessors[A.POSITION].count
    const v = vista(idx.bufferView), ind = new Uint32Array(idx.count)
    for (let i = 0; i < idx.count; i++) ind[i] = idx.componentType === 5125 ? v.readUInt32LE(i * 4) : v.readUInt16LE(i * 2)
    const [mapa, unicos] = MeshoptEncoder.reorderMesh(ind, true, true)
    const hechas = new Map()
    for (const k of ['POSITION', 'NORMAL', '_PANEL', '_AO']) {
      const a = j.accessors[A[k]]
      if (!hechas.has(a.bufferView)) {
        const paso = j.bufferViews[a.bufferView].byteStride, de = vista(a.bufferView), r = new Uint8Array(unicos * paso)
        for (let i = 0; i < n; i++) if (mapa[i] !== 0xffffffff) r.set(de.subarray(i * paso, (i + 1) * paso), mapa[i] * paso)
        hechas.set(a.bufferView, meter(r, paso, unicos, 'ATTRIBUTES', 34962))
      }
      a.nueva = hechas.get(a.bufferView); a.count = unicos
    }
    const corto = unicos < 65536, sal = corto ? new Uint16Array(ind) : ind
    idx.componentType = corto ? 5123 : 5125
    idx.nueva = meter(new Uint8Array(sal.buffer), corto ? 2 : 4, ind.length, 'TRIANGLES', 34963)
  }
  for (const a of j.accessors) { a.bufferView = a.nueva; delete a.nueva }
  j.bufferViews = nuevas
  j.buffers = [{ byteLength: largo }, { byteLength: crudo, extensions: { EXT_meshopt_compression: { fallback: true } } }]
  j.extensionsUsed = j.extensionsRequired = ['KHR_mesh_quantization', 'EXT_meshopt_compression']
  let t = Buffer.from(JSON.stringify(j)); t = Buffer.concat([t, Buffer.alloc(-t.length & 3, 32)])
  const cab = Buffer.alloc(20), cb = Buffer.alloc(8)
  cab.write('glTF', 0); cab.writeUInt32LE(2, 4); cab.writeUInt32LE(28 + t.length + largo, 8); cab.writeUInt32LE(t.length, 12); cab.write('JSON', 16)
  cb.writeUInt32LE(largo, 0); cb.write('BIN\0', 4)
  writeFileSync(ruta, Buffer.concat([cab, t, cb, ...trozos]))
  total += 28 + t.length + largo
  console.log(id, (f.length / 1024) | 0, '->', ((28 + t.length + largo) / 1024) | 0, 'KB')
}
console.log('total', (total / 1024) | 0, 'KB')

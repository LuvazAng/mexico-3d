// Minimal GLB writer: one primitive per panel with POSITION, NORMAL (int8) and _PANEL (uint8)
export const PANELES = [
  // name, sRGB color, roughness, metalness
  ['mamposteria', '#877668', 1, 0], ['cantera', '#cdbb9b', 0.95, 0], ['cantera-gris', '#a09a8e', 0.95, 0],
  ['tezontle', '#7c4238', 1, 0], ['aplanado', '#d8cbb2', 0.9, 0], ['ocre', '#d3a564', 0.9, 0],
  ['rosa', '#cf6f69', 0.9, 0], ['crema', '#ead9a8', 0.9, 0], ['blanco', '#f1ede4', 0.85, 0],
  ['azul', '#7fa3d1', 0.9, 0], ['rojo', '#b04c41', 0.9, 0], ['amarillo', '#e9bd3f', 0.9, 0],
  ['teja', '#b8633f', 0.95, 0], ['azotea', '#b4583f', 0.95, 0], ['azotea-gris', '#c2bcb0', 0.95, 0],
  ['vano', '#2b2826', 0.9, 0], ['vidrio', '#4f6f7d', 0.25, 0.1], ['madera', '#7d5433', 0.85, 0],
  ['herreria', '#2f3b3b', 0.6, 0.4], ['bronce', '#4a4338', 0.5, 0.6], ['agua', '#4f9aa8', 0.15, 0],
  ['concreto', '#c5b79a', 0.95, 0], ['piedra-oscura', '#6f6962', 1, 0], ['dorado', '#c9a24a', 0.4, 0.6], ['verde', '#4e7a3a', 1, 0],
  ['basalto-labrado', '#4c4b4c', 1, 0], ['bronce-pardo', '#5a4336', 0.45, 0.6], ['bronce-verde', '#596259', 0.55, 0.5], ['cantera-verde', '#979d86', 0.95, 0], ['azul-escudo', '#3f7f96', 0.8, 0], ['tezontle-oscuro', '#6c4339', 1, 0],
]
const indice = new Map(PANELES.map((p, i) => [p[0], i]))
const lineal = hex => [1, 3, 5].map(i => { const c = parseInt(hex.slice(i, i + 2), 16) / 255; return +(c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4).toFixed(4) })

export function glb(tris, [cx, cz]) {
  const partes = [], vistas = [], accesores = [], materiales = [], primitivas = []
  let largo = 0
  const vista = (buf, target, stride) => {
    vistas.push({ buffer: 0, byteOffset: largo, byteLength: buf.length, target, ...(stride && { byteStride: stride }) })
    const resto = (4 - buf.length % 4) % 4
    partes.push(buf, Buffer.alloc(resto))
    largo += buf.length + resto
    return vistas.length - 1
  }
  for (const [nombre, lista] of tris) {
    const k = indice.get(nombre)
    if (k === undefined) throw new Error('unknown panel ' + nombre)
    const vistos = new Map(), v = [], idx = []
    for (const t of lista) for (const p of t) {
      const q = [Math.round((p[0] - cx) * 1000), Math.round(p[1] * 1000), Math.round((p[2] - cz) * 1000), ...p.slice(3).map(n => Math.round(n * 127))]
      const clave = q.join()
      if (!vistos.has(clave)) { vistos.set(clave, v.length); v.push(q) }
      idx.push(vistos.get(clave))
    }
    const pos = Buffer.alloc(v.length * 12), nor = Buffer.alloc(v.length * 4), pan = Buffer.alloc(v.length * 4)
    const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity]
    v.forEach((q, i) => {
      for (let a = 0; a < 3; a++) {
        const f = Math.fround(q[a] / 1000)
        pos.writeFloatLE(f, i * 12 + a * 4)
        nor.writeInt8(q[a + 3], i * 4 + a)
        min[a] = Math.min(min[a], f); max[a] = Math.max(max[a], f)
      }
      pan.writeUInt8(k, i * 4)
    })
    const ancho = v.length > 65535 ? Uint32Array : Uint16Array
    const ind = Buffer.from(ancho.from(idx).buffer), n = accesores.length
    accesores.push(
      { bufferView: vista(pos, 34962), componentType: 5126, count: v.length, type: 'VEC3', min, max },
      { bufferView: vista(nor, 34962, 4), componentType: 5120, normalized: true, count: v.length, type: 'VEC3' },
      { bufferView: vista(pan, 34962, 4), componentType: 5121, count: v.length, type: 'SCALAR' },
      { bufferView: vista(ind, 34963), componentType: ancho === Uint32Array ? 5125 : 5123, count: idx.length, type: 'SCALAR' },
    )
    const [, hex, roughnessFactor, metallicFactor] = PANELES[k]
    materiales.push({ name: nombre, pbrMetallicRoughness: { baseColorFactor: [...lineal(hex), 1], roughnessFactor, metallicFactor } })
    primitivas.push({ attributes: { POSITION: n, NORMAL: n + 1, _PANEL: n + 2 }, indices: n + 3, material: materiales.length - 1 })
  }
  const json = { asset: { version: '2.0', generator: 'mexico-3d monumentos' }, extensionsUsed: ['KHR_mesh_quantization'], extensionsRequired: ['KHR_mesh_quantization'], scene: 0, scenes: [{ nodes: [0] }], nodes: [{ mesh: 0 }], meshes: [{ primitives: primitivas }], materials: materiales, accessors: accesores, bufferViews: vistas, buffers: [{ byteLength: largo }] }
  let texto = Buffer.from(JSON.stringify(json))
  texto = Buffer.concat([texto, Buffer.alloc((4 - texto.length % 4) % 4, 32)])
  const cab = Buffer.alloc(20), cb = Buffer.alloc(8)
  cab.write('glTF'); cab.writeUInt32LE(2, 4); cab.writeUInt32LE(28 + texto.length + largo, 8); cab.writeUInt32LE(texto.length, 12); cab.write('JSON', 16)
  cb.writeUInt32LE(largo, 0); cb.write('BIN\0', 4, 'latin1')
  return Buffer.concat([cab, texto, cb, ...partes])
}

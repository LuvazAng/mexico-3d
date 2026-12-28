// City layer: buildings, landmarks, trees and traffic drawn with a single three.js renderer.
// Everything lives in metres and is built once, so zooming only moves the camera.
// Cars, windows, roof colours, water tanks, hedges and most trees are illustrative; jardines.json holds the surveyed ones.
/* global map, maplibregl, TIPOS, ligero */
import * as THREE from 'three'

export const ZOOM_CIUDAD = 15
const Z = 14, N = 2 ** Z, CIRC = 40075016.686
const MAX_TESELAS = ligero ? 5 : 9, MAX_AUTOS = ligero ? 60 : 180
const CERCA = ligero ? 450 : 1400, LEJOS = ligero ? 1600 : 5000, MATAS = ligero ? 900 : 2400 // trees with full and simple shape, hedge plants
const merc = ll => maplibregl.MercatorCoordinate.fromLngLat(ll)

const indice = await fetch('./monumentos/indice.json').then(r => r.json())

// ---------- scene ----------
const escena = new THREE.Scene(), camara = new THREE.Camera()
const sol = new THREE.DirectionalLight('#fff1da', 2.9), DIR_SOL = new THREE.Vector3(-0.62, 0.95, 0.5).normalize()
escena.add(sol, sol.target, new THREE.HemisphereLight('#dbe9fb', '#c2ae90', 2.1))
sol.castShadow = true
sol.shadow.mapSize.setScalar(2048)
sol.shadow.bias = -0.0006
sol.shadow.normalBias = 0.12
sol.shadow.autoUpdate = false

// scene origin; tiles and landmarks hang from it, and it follows the camera on long trips
let ancla, unidad
const anclar = ll => { ancla = merc(ll); unidad = ancla.meterInMercatorCoordinateUnits() }
anclar([-99.2342, 18.9215])
const aEscena = m => [(m.x - ancla.x) / unidad, (m.y - ancla.y) / unidad]
const unidadDe = () => ({ ancla, unidad })
const metros = lat => 1 / (CIRC * Math.cos(lat * Math.PI / 180))

const comun = { uLejos: { value: new THREE.Vector2(3.2, 8) }, uFoco: { value: 1000 }, uBruma: { value: new THREE.Color('#e9dfcc') }, uPaseo: { value: 0 } }
const conBruma = shader => {
  Object.assign(shader.uniforms, comun)
  shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying float vLejos;\nuniform float uFoco;')
    .replace('#include <project_vertex>', '#include <project_vertex>\nvLejos = gl_Position.w / uFoco;')
  shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vLejos;\nuniform vec2 uLejos;\nuniform vec3 uBruma;')
    .replace('#include <opaque_fragment>', 'outgoingLight = mix(outgoingLight, uBruma, 0.8 * smoothstep(uLejos.x, uLejos.y, vLejos));\n#include <opaque_fragment>')
}
const RUIDO = `
  float azar(vec2 p) { p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
  float nube(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(azar(i), azar(i + vec2(1, 0)), f.x), mix(azar(i + vec2(0, 1)), azar(i + vec2(1, 1)), f.x), f.y); }`

// Facades are computed per pixel in wall metres: a window is always about 1.2 m wide
const matEdificio = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide })
matEdificio.shadowSide = THREE.DoubleSide
matEdificio.onBeforeCompile = shader => {
  conBruma(shader)
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nattribute vec4 aNor;\nattribute vec4 aMuro;\nattribute vec4 aColor;\nvarying vec4 vMuro;\nflat varying vec4 vColorE;\nflat varying float vClase;\nvarying vec2 vPlano;')
    .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = normalize(aNor.xyz);')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvMuro = aMuro * 0.01 - vec4(0.0, 0.0, 20.0, 0.0);\nvColorE = aColor;\nvClase = aNor.w * 127.0;\nvPlano = position.xz;')
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>\nvarying vec4 vMuro;\nflat varying vec4 vColorE;\nflat varying float vClase;\nvarying vec2 vPlano;' + RUIDO + `
  float banda(float x, float a, float b, float w) { return smoothstep(a - w, a + w, x) - smoothstep(b - w, b + w, x); }`)
    .replace('#include <color_fragment>', `
  vec3 base = pow(vColorE.rgb, vec3(2.2));
  float semilla = vColorE.a;
  if (vClase < 0.5 && gl_FrontFacing) {
    float u = vMuro.x, L = vMuro.y, v = vMuro.z, H = vMuro.w;
    float pisos = max(1.0, floor(H / 3.0 + 0.25)), hp = H / pisos;
    float vanos = floor(L / (2.7 + semilla * 1.1)), piso = floor(v / hp);
    float px = max(fwidth(u), fwidth(v)), lejos = smoothstep(0.35, 1.5, px), w = clamp(px * 0.7, 0.015, 0.5);
    base *= 0.93 + 0.1 * nube(vec2(u * 0.35 + semilla * 91.0, v * 0.5));
    base *= mix(0.82, 1.0, smoothstep(0.0, 1.1, v));
    if (vanos > 0.5 && v > 0.0) {
      float an = L / vanos, k = floor(u / an), fu = u - (k + 0.5) * an, fv = v - piso * hp;
      float r = azar(vec2(k + semilla * 57.0, piso + semilla * 13.0));
      bool puerta = piso < 0.5 && r > 0.62;
      float mw = puerta ? (r > 0.82 ? 1.15 : 0.5) : 0.55 + 0.15 * semilla;
      mw = min(mw, an * 0.36);
      float lo = puerta ? -0.2 : 0.95, hi = puerta ? 2.2 : 2.15;
      hi = min(hi, hp - 0.45);
      float hueco = banda(fu, -mw, mw, w) * banda(fv, lo, hi, w);
      float marco = banda(fu, -mw - 0.12, mw + 0.12, w) * banda(fv, lo - 0.14, hi + 0.14, w) - hueco;
      vec3 vidrio = mix(vec3(0.05, 0.075, 0.095), vec3(0.17, 0.23, 0.27), clamp((fv - lo) / 1.3, 0.0, 1.0) * (0.4 + r));
      vidrio = mix(vidrio, vec3(0.5, 0.47, 0.4), step(0.72, fract(r * 7.0)) * 0.55);
      if (puerta) vidrio = r > 0.82 ? mix(vec3(0.33, 0.32, 0.3), vec3(0.42, 0.41, 0.38), step(0.5, fract(fv * 5.0))) : vec3(0.15, 0.08, 0.045);
      else vidrio = mix(vidrio, vec3(0.6), banda(abs(fu), -1.0, 0.03, w) * 0.7);
      float ciego = step(0.1, r);
      vec3 cerca = mix(mix(base, base * 1.18 + 0.03, marco * ciego), vidrio, hueco * ciego);
      base = mix(cerca, mix(base, vec3(0.1, 0.12, 0.13), 0.24), lejos);
      base *= 1.0 - 0.18 * banda(fv, -0.02, 0.1, w) * step(0.5, piso) * (1.0 - lejos);
    }
  } else if (vClase < 0.5) {
    base *= 0.85;
  } else if (vClase < 1.5) {
    base *= 0.86 + 0.2 * nube(vPlano * 0.32 + semilla * 40.0);
  }
  diffuseColor.rgb = base;`)
}
// attributes used by the shadow pass are only positions, so the default depth material is enough

// Landmarks: stone joints, tiles and weathering follow the _PANEL tag of each surface
const PATRON = { mamposteria: 1, 'piedra-oscura': 1, tezontle: 2, cantera: 2, 'cantera-gris': 2, teja: 3, agua: 5, vidrio: 6, concreto: 7 }
const matMonumento = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })
matMonumento.onBeforeCompile = shader => {
  conBruma(shader)
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nattribute float aPatron;\nvarying float vPatron;\nvarying vec3 vLocal;\nvarying vec3 vNorL;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPatron = aPatron; vLocal = position; vNorL = normal;\nif (position.y < 0.003) transformed.y -= 9.0;')
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>\nvarying float vPatron;\nvarying vec3 vLocal;\nvarying vec3 vNorL;' + RUIDO)
    .replace('#include <color_fragment>', `#include <color_fragment>
  vec3 nl = normalize(vNorL);
  bool plano = abs(nl.y) > 0.75;
  vec2 q = plano ? vLocal.xz : vec2(dot(vLocal.xz, normalize(vec2(-nl.z, nl.x) + 1e-5)), vLocal.y);
  float px = max(fwidth(q.x), fwidth(q.y));
  float tono = 1.0;
  if (vPatron < 1.5 && vPatron > 0.5) {
    // rubble masonry: cell noise with lime joints
    vec2 p = q / 0.42, i = floor(p), f = fract(p);
    float d1 = 9.0, d2 = 9.0, id = 0.0;
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
      vec2 g = vec2(x, y), o = vec2(azar(i + g), azar(i + g + 17.3)), r = g + 0.15 + 0.7 * o - f;
      float d = dot(r, r);
      if (d < d1) { d2 = d1; d1 = d; id = o.x; } else if (d < d2) d2 = d;
    }
    float junta = smoothstep(0.03, 0.16, sqrt(d2) - sqrt(d1));
    tono = mix(mix(1.32, 0.72 + 0.55 * id, junta), 1.0, smoothstep(0.12, 0.6, px));
  } else if (vPatron < 2.5 && vPatron > 1.5) {
    vec2 p = q / vec2(0.62, 0.34); p.x += 0.5 * mod(floor(p.y), 2.0);
    vec2 f = abs(fract(p) - 0.5); float a = azar(floor(p));
    float junta = max(smoothstep(0.46, 0.49, f.x), smoothstep(0.43, 0.48, f.y));
    tono = mix((0.9 + 0.2 * a) * (1.0 - 0.28 * junta), 1.0, smoothstep(0.06, 0.3, px));
  } else if (vPatron < 3.5 && vPatron > 2.5) {
    vec2 h = normalize(vec2(-nl.z, nl.x) + 1e-5);
    float s = dot(vLocal.xz, h), t = dot(vLocal.xz, vec2(h.y, -h.x));
    float ancho = max(fwidth(s), fwidth(t));
    tono = mix(0.72 + 0.4 * abs(sin(s * 14.0)) - 0.14 * step(0.86, fract(t * 2.6)) + 0.16 * (azar(floor(vec2(s * 4.456, t * 2.6))) - 0.5), 0.97, smoothstep(0.05, 0.25, ancho));
  } else if (vPatron < 6.5 && vPatron > 5.5) {
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.5, 0.64, 0.75), 0.35 * nube(q * 0.4));
  } else if (vPatron > 6.5) {
    tono = 1.0 - 0.16 * (1.0 - smoothstep(0.0, 0.03 + px, abs(fract(q.y / 0.6) - 0.5) * 0.6)) * (1.0 - smoothstep(0.1, 0.5, px));
  }
  if (vPatron < 4.5) {
    tono *= 0.9 + 0.18 * nube(q * 0.3 + 7.0);
    if (!plano) tono *= mix(0.8, 1.0, smoothstep(0.0, 1.6, vLocal.y)) * (1.0 - 0.14 * nube(vec2(q.x * 1.4, q.y * 0.14)));
  }
  diffuseColor.rgb *= tono;`)
}

// Park ground: drawn over the map before anything else, and it fades into the map colour far away.
// It needs no light of its own: the shadow layer goes on top of it, as on the rest of the ground.
const matJardin = new THREE.ShaderMaterial({
  uniforms: comun, side: THREE.DoubleSide, depthWrite: false, transparent: false,
  blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
  vertexShader: `
  attribute vec2 aDato;
  uniform float uFoco;
  uniform float uPaseo;
  varying vec3 vP;
  varying float vLejos;
  flat varying vec2 vTipo;
  void main() {
    vP = position; vTipo = aDato;
    mat4 m = projectionMatrix * modelViewMatrix;
    gl_Position = m * vec4(position, 1.0);
    // same place on screen, depth of a point a little higher: the map terrain is a slightly different mesh
    vec4 arriba = m * vec4(position.x, position.y + 2.5, position.z, 1.0);
    vLejos = gl_Position.w / uFoco;
    if (uPaseo > 0.5) {
      // on foot the view is nearly level and height hardly changes the depth: bring the ground closer
      // along the line of sight instead. The same factor for every corner keeps large triangles right.
      vec3 f2 = vec3(m[0][2], m[1][2], m[2][2]), f3 = vec3(m[0][3], m[1][3], m[2][3]);
      gl_Position.z += (m[3][2] - dot(f2, f3) / dot(f3, f3) * m[3][3]) * 0.28;
    } else gl_Position.z = arriba.z / arriba.w * gl_Position.w;
  }`,
  fragmentShader: `
  uniform vec2 uLejos;
  varying vec3 vP;
  varying float vLejos;
  flat varying vec2 vTipo;
  ${RUIDO}
  // irregular stone slabs with mortar joints
  float laja(vec2 p, float px, float talla) {
    p /= talla; px /= talla;
    vec2 i = floor(p), f = fract(p);
    float d1 = 9.0, d2 = 9.0, id = 0.0;
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
      vec2 g = vec2(x, y), o = vec2(azar(i + g), azar(i + g + 17.3)), r = g + 0.15 + 0.7 * o - f;
      float d = dot(r, r);
      if (d < d1) { d2 = d1; d1 = d; id = o.x; } else if (d < d2) d2 = d;
    }
    return mix(mix(0.8, 0.93 + 0.14 * id, smoothstep(0.03, 0.12, sqrt(d2) - sqrt(d1))), 0.985, smoothstep(0.12, 0.6, px));
  }
  void main() {
    vec2 q = vP.xz;
    float px = max(fwidth(q.x), fwidth(q.y)), clase = vTipo.x, tono = vTipo.y;
    vec3 c;
    if (clase < 0.5) {
      float grande = nube(q * 0.045 + 3.0), medio = nube(q * 0.33), fino = nube(q * 3.1), brizna = azar(floor(q * 16.0));
      c = mix(vec3(0.43, 0.59, 0.27), vec3(0.58, 0.70, 0.36), 0.55 * grande + 0.45 * medio);
      c *= 1.0 + 0.16 * (fino - 0.5) * (1.0 - smoothstep(0.1, 0.4, px)) + 0.2 * (brizna - 0.5) * (1.0 - smoothstep(0.02, 0.07, px));
      // trodden earth in places
      c = mix(c, vec3(0.70, 0.62, 0.45), 0.4 * smoothstep(0.62, 0.86, nube(q * 0.12 + 40.0)));
      c = mix(c, vec3(0.47, 0.55, 0.33), tono * 0.6);
    } else if (clase < 1.5) {
      vec2 p = q / 1.2, f = abs(fract(p) - 0.5);
      float junta = smoothstep(0.5 - 0.02 - px, 0.5, max(f.x, f.y)) * (1.0 - smoothstep(0.1, 0.45, px));
      c = vec3(0.83, 0.775, 0.68) * (0.95 + 0.09 * nube(q * 0.2) + 0.06 * (azar(floor(p)) - 0.5) * (1.0 - smoothstep(0.3, 1.2, px))) * (1.0 - 0.17 * junta);
    } else if (clase < 2.5) {
      c = vec3(0.47, 0.65, 0.44) * (0.97 + 0.06 * nube(q * 0.5));
    } else if (clase < 3.5) {
      c = mix(vec3(0.40, 0.60, 0.63), vec3(0.50, 0.70, 0.72), nube(q * vec2(0.25, 0.6)));
    } else if (clase < 4.5) {
      // the map's own street colours, see the street layers in index.html
      float grano = 1.0 + 0.07 * (nube(q * 0.6) - 0.5) + 0.1 * (azar(floor(q * 22.0)) - 0.5) * (1.0 - smoothstep(0.015, 0.05, px));
      c = tono < -1.5 ? vec3(0.867, 0.824, 0.749) : tono < -0.5 ? vec3(0.722, 0.678, 0.608)
        : tono < 0.5 ? vec3(0.702, 0.678, 0.639) * grano : tono < 1.5 ? vec3(0.639, 0.620, 0.588) * grano
        : tono < 2.5 ? vec3(0.827, 0.718, 0.549) : tono < 3.5 ? vec3(0.549, 0.533, 0.510) * grano : vec3(0.957, 0.925, 0.847);
      if (tono < -1.5) { vec2 f = abs(fract(q / 1.5) - 0.5); c *= 1.0 - 0.12 * smoothstep(0.48 - px, 0.5, max(f.x, f.y)) * (1.0 - smoothstep(0.1, 0.4, px)); }
    } else if (clase > 6.5) {
      c = vec3(0.67, 0.62, 0.54) * (0.95 + 0.1 * nube(q * 1.3)); // stone kerb
    } else {
      c = vec3(0.80, 0.735, 0.625) * laja(q, px, 0.7) * (0.96 + 0.08 * nube(q * 0.3));
      if (clase > 5.5) c *= 1.0 - 0.22 * step(0.72, fract(vP.y / 0.17)) * (1.0 - smoothstep(0.05, 0.3, px));
    }
    gl_FragColor = vec4(c, 1.0 - smoothstep(uLejos.x * 0.8, uLejos.y * 0.8, vLejos));
  }`,
})

// ---------- buildings ----------
const obrero = new Worker(new URL('./ciudad-worker.js', import.meta.url), { type: 'module' })
obrero.postMessage({ inicio: {
  pmtiles: new URL('./morelos.pmtiles', import.meta.url).href,
  jardines: new URL('./jardines.json', import.meta.url).href,
  limpia: indice.flatMap(m => m.limpia),
  colores: Object.fromEntries(Object.entries(TIPOS).map(([k, v]) => [k, v[1]])),
} })
const teselas = new Map(), pedidas = new Set(), falladas = new Map()

obrero.onmessage = ({ data }) => {
  pedidas.delete(data.clave)
  if (data.error) { console.warn('city tile', data.clave, data.error); falladas.set(data.clave, performance.now()); return }
  const grupo = new THREE.Group()
  for (const m of data.mallas) {
    const g = new THREE.BufferGeometry(), nor = new THREE.BufferAttribute(m.nor, 4, true)
    g.setAttribute('position', new THREE.BufferAttribute(m.pos, 3))
    g.setAttribute('aNor', nor)
    g.setAttribute('aMuro', new THREE.BufferAttribute(m.uv, 4))
    g.setAttribute('aColor', new THREE.BufferAttribute(m.col, 4, true))
    g.setIndex(new THREE.BufferAttribute(m.idx, 1))
    g.computeBoundingSphere()
    const malla = new THREE.Mesh(g, matEdificio)
    malla.castShadow = malla.receiveShadow = true
    malla.userData = { ini: m.ini, info: m.info }
    grupo.add(malla)
  }
  let jardin = null
  if (data.jardin) {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(data.jardin.pos, 3))
    g.setAttribute('aDato', new THREE.BufferAttribute(data.jardin.dat, 2))
    g.setIndex(new THREE.BufferAttribute(data.jardin.idx, 1))
    g.computeBoundingSphere()
    jardin = new THREE.Mesh(g, matJardin)
    jardin.renderOrder = -20
    escena.add(jardin)
  }
  const centro = new maplibregl.MercatorCoordinate((data.x + 0.5) / N, (data.y + 0.5) / N)
  teselas.set(data.clave, { grupo, jardin, plantas: data.plantas, centro, lado: data.lado, arboles: data.arboles, matas: data.matas, rutas: data.rutas, alturas: data.alturas, x: data.x, y: data.y })
  colocar(teselas.get(data.clave))
  escena.add(grupo)
  elegir()
  map.triggerRepaint()
}
function colocar(t) {
  const [x, z] = aEscena(t.centro), s = 1 / N / unidad / t.lado
  t.grupo.position.set(x, 0, z)
  t.grupo.scale.set(s, 1, s)
  t.escala = s
  t.grupo.updateMatrixWorld(true)
  if (t.jardin) { t.jardin.position.copy(t.grupo.position); t.jardin.scale.copy(t.grupo.scale); t.jardin.updateMatrixWorld(true) }
}

// ground height in the scene, from the same elevation data as the map terrain
function suelo(x, z) {
  const mx = (ancla.x + x * unidad) * N, my = (ancla.y + z * unidad) * N
  const t = teselas.get(Math.floor(mx) + '/' + Math.floor(my))
  if (!t) return null
  const a = Math.min((mx - Math.floor(mx)) * 128, 127.999), b = Math.min((my - Math.floor(my)) * 128, 127.999)
  const i = a | 0, j = b | 0, s = a - i, r = b - j, k = j * 129 + i, h = t.alturas
  return (h[k] * (1 - s) + h[k + 1] * s) * (1 - r) + (h[k + 129] * (1 - s) + h[k + 130] * s) * r
}

// ---------- landmarks ----------
const monumentos = indice.map(info => ({ info, nivel: -1, pidiendo: false }))
async function modelo(url) {
  const buf = await fetch(url).then(r => { if (!r.ok) throw new Error(url + ' ' + r.status); return r.arrayBuffer() })
  const vista = new DataView(buf), largo = vista.getUint32(12, true), bin = 28 + largo
  const j = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 20, largo))), partes = j.meshes[0].primitives
  const acc = i => { const a = j.accessors[i]; return { n: a.count, tipo: a.componentType, off: bin + j.bufferViews[a.bufferView].byteOffset } }
  let nv = 0, ni = 0
  for (const p of partes) { nv += acc(p.attributes.POSITION).n; ni += acc(p.indices).n }
  const pos = new Float32Array(nv * 3), nor = new Int8Array(nv * 4), col = new Float32Array(nv * 3), pat = new Uint8Array(nv), idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni)
  let v = 0, i = 0
  for (const p of partes) {
    const a = acc(p.attributes.POSITION), b = acc(p.attributes.NORMAL), c = acc(p.indices), mat = j.materials[p.material]
    pos.set(new Float32Array(buf, a.off, a.n * 3), v * 3)
    nor.set(new Int8Array(buf, b.off, a.n * 4), v * 4)
    const t = c.tipo === 5125 ? new Uint32Array(buf, c.off, c.n) : new Uint16Array(buf, c.off, c.n)
    for (let k = 0; k < c.n; k++) idx[i + k] = t[k] + v
    const f = mat.pbrMetallicRoughness.baseColorFactor
    for (let k = 0; k < a.n; k++) col.set([f[0], f[1], f[2]], (v + k) * 3)
    pat.fill(PATRON[mat.name] ?? 0, v, v + a.n)
    v += a.n; i += c.n
  }
  const g = new THREE.BufferGeometry(), entre = new THREE.InterleavedBuffer(nor, 4)
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  g.setAttribute('normal', new THREE.InterleavedBufferAttribute(entre, 3, 0, true))
  g.setAttribute('color', new THREE.BufferAttribute(col, 3))
  g.setAttribute('aPatron', new THREE.BufferAttribute(pat, 1))
  g.setIndex(new THREE.BufferAttribute(idx, 1))
  g.computeBoundingSphere()
  return g
}
function asentar(m) {
  const [x, z] = aEscena(merc(m.info.centro)), zona = m.info.limpia[0]
  const puntos = [[x, z], ...(zona ?? []).map(p => aEscena(merc(p)))].map(p => suelo(...p)).filter(h => h !== null)
  if (!puntos.length) return false
  // keep the base close to the upper side of a slope; walls continue below ground
  const media = puntos.reduce((a, b) => a + b) / puntos.length, y = media + 0.35 * (Math.max(...puntos) - media)
  const s = metros(m.info.centro[1]) / unidad
  m.malla.position.set(x, y, z)
  m.malla.scale.set(s, 1, s)
  m.malla.updateMatrixWorld(true)
  m.puesto = true
  return true
}
async function cargarMonumento(m, nivel) {
  if (m.pidiendo || m.nivel >= nivel) return
  m.pidiendo = true
  try {
    const g = await modelo(`./monumentos/${m.info.id}/lod${nivel}.glb`)
    if (!m.malla) {
      m.malla = new THREE.Mesh(g, matMonumento)
      m.malla.castShadow = m.malla.receiveShadow = true
      m.malla.visible = false
      m.malla.userData.monumento = m.info
      escena.add(m.malla)
    } else { m.malla.geometry.dispose(); m.malla.geometry = g }
    m.nivel = nivel
    asentar(m)
    sombraSucia = true
    map.triggerRepaint()
  } catch (error) {
    console.warn('landmark', m.info.id, error)
    m.nivel = Math.max(m.nivel, nivel)
  }
  m.pidiendo = false
}

// ---------- trees ----------
const especie = (partes, trozos, max) => {
  const pos = [], nor = [], tronco = []
  partes.forEach((g, i) => { pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); tronco.push(...Array(g.attributes.position.count).fill(i >= trozos ? 1 : 0)) })
  const g = new THREE.InstancedBufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
  g.setAttribute('aTronco', new THREE.Float32BufferAttribute(tronco, 1))
  const datos = new THREE.InstancedInterleavedBuffer(new Float32Array(max * 8), 8)
  datos.setUsage(THREE.DynamicDrawUsage)
  g.setAttribute('aLugar', new THREE.InterleavedBufferAttribute(datos, 4, 0))
  g.setAttribute('aTinte', new THREE.InterleavedBufferAttribute(datos, 4, 4))
  g.instanceCount = 0
  return g
}
const bola = (x, y, z, r, detalle = 0) => {
  // uneven crown: each corner moves in or out, the same for all the faces that share it
  const g = new THREE.IcosahedronGeometry(r, detalle), p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    const k = 0.9 + 0.2 * Math.abs(Math.sin(p.getX(i) * 7.3 / r + p.getY(i) * 11.1 / r + p.getZ(i) * 5.7 / r + x * 3))
    p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * 0.85, p.getZ(i) * k)
  }
  g.computeVertexNormals()
  return g.translate(x, y, z)
}
const palo = lados => new THREE.CylinderGeometry(0.16, 0.26, 3.4, lados, 1, true).translate(0, 1.4, 0).toNonIndexed()
const copas = [
  especie([bola(0, 4.7, 0, 2.05, ligero ? 0 : 1), bola(1.3, 3.8, 0.6, 1.5), bola(-1.1, 3.9, -0.8, 1.6), bola(-0.3, 3.6, 1.2, 1.3), palo(5)], 4, CERCA),
  especie([new THREE.OctahedronGeometry(2.4, 0).scale(1, 0.85, 1).translate(0, 4.2, 0), palo(3)], 1, LEJOS),
  especie([new THREE.IcosahedronGeometry(0.68, 0).scale(1, 0.72, 1).translate(0, 0.36, 0)], 1, MATAS),
]
const plantar = shader => {
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nattribute vec4 aLugar;\nattribute vec4 aTinte;\nattribute float aTronco;\nuniform float uPaseo;\nvarying vec3 vTinte;\nvarying vec4 vHoja;')
    .replace('#include <begin_vertex>', `float cg = cos(aTinte.w), sg = sin(aTinte.w), pasa = 1.0;
  #ifdef PASEO
  // walking: what stands between the camera and the walker shrinks away
  if (uPaseo > 0.5) pasa = smoothstep(0.6, 0.95, (projectionMatrix * modelViewMatrix * vec4(aLugar.xyz, 1.0)).w / uFoco);
  #endif
  vec3 transformed = vec3(position.x * cg - position.z * sg, position.y, position.x * sg + position.z * cg) * aLugar.w * pasa + aLugar.xyz;
  vTinte = mix(aTinte.rgb * (0.72 + 0.09 * position.y), vec3(0.36, 0.26, 0.18), aTronco);
  vHoja = vec4(position * aLugar.w, 1.0 - aTronco);`)
}
const matArbol = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide })
matArbol.onBeforeCompile = shader => {
  conBruma(shader)
  plantar(shader)
  shader.vertexShader = '#define PASEO\n' + shader.vertexShader
  shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vTinte;\nvarying vec4 vHoja;' + RUIDO)
    .replace('#include <color_fragment>', `diffuseColor.rgb = pow(vTinte, vec3(2.2));
  // clumps of leaves, only as long as they are larger than a pixel
  vec3 h = vHoja.xyz;
  float ph = max(fwidth(h.x), max(fwidth(h.y), fwidth(h.z)));
  if (ph < 0.5) diffuseColor.rgb *= 1.0 + vHoja.w * ((nube(h.xy * 2.3) + nube(h.zy * 2.3 + 9.0) - 1.0) * 0.45 * (1.0 - smoothstep(0.1, 0.5, ph)) + (nube(h.xy * 7.0) + nube(h.zy * 7.0 + 5.0) - 1.0) * 0.5 * (1.0 - smoothstep(0.03, 0.14, ph)));`)
}
const sombraArbol = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide })
sombraArbol.onBeforeCompile = plantar
const arboles = copas.map((g, i) => {
  const a = new THREE.Mesh(g, matArbol)
  a.frustumCulled = false
  a.customDepthMaterial = sombraArbol
  a.castShadow = i === 0
  a.receiveShadow = i === 0 && !ligero
  escena.add(a)
  return a
})

function sembrar(cx, cz) {
  const grupos = (campo, radio) => {
    const cerca = []
    for (const t of teselas.values()) {
      const n = Math.sqrt(t[campo].length), celda = t.lado * t.escala / n, [ox, oz] = [t.grupo.position.x - t.lado * t.escala / 2, t.grupo.position.z - t.lado * t.escala / 2]
      t[campo].forEach((a, i) => { if (a.length) { const d = Math.hypot(ox + (i % n + 0.5) * celda - cx, oz + (Math.floor(i / n) + 0.5) * celda - cz); if (d < radio) cerca.push([d, a, t]) } })
    }
    return cerca.sort((a, b) => a[0] - b[0])
  }
  const llenar = (cerca, k, g, max) => {
    const datos = g.attributes.aLugar.data, v = datos.array
    let n = 0
    for (; k < cerca.length; k++) {
      const [, a, t] = cerca[k], m = a.length / 8
      if (n + m > max) break
      v.set(a, n * 8)
      for (let i = n; i < n + m; i++) { v[i * 8] = v[i * 8] * t.escala + t.grupo.position.x; v[i * 8 + 2] = v[i * 8 + 2] * t.escala + t.grupo.position.z }
      n += m
    }
    g.instanceCount = n
    datos.clearUpdateRanges()
    datos.addUpdateRange(0, n * 8)
    datos.needsUpdate = true
    return k
  }
  // the simple shape takes over at the first group of trees that does not fit
  const cerca = grupos('arboles', 1100)
  llenar(cerca, llenar(cerca, 0, copas[0], CERCA), copas[1], LEJOS)
  llenar(grupos('matas', 420), 0, copas[2], MATAS)
}

// ---------- traffic ----------
const autoGeo = (cajas => {
  const g = new THREE.BufferGeometry(), pos = [], nor = [], tono = []
  for (const [w, h, d, x, y, k] of cajas) {
    const c = new THREE.BoxGeometry(w, h, d).translate(x, y, 0).toNonIndexed()
    pos.push(...c.attributes.position.array); nor.push(...c.attributes.normal.array)
    for (let i = 0; i < c.attributes.position.count; i++) tono.push(k, k, k)
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
  g.setAttribute('color', new THREE.Float32BufferAttribute(tono, 3))
  return g
})([[4.1, 0.7, 1.75, 0, 0.75, 1], [2.2, 0.6, 1.55, -0.2, 1.4, 0.12], [0.62, 0.6, 1.8, 1.25, 0.32, 0.05], [0.62, 0.6, 1.8, -1.25, 0.32, 0.05]])
const autosMalla = new THREE.InstancedMesh(autoGeo, new THREE.MeshLambertMaterial({ vertexColors: true }), MAX_AUTOS)
autosMalla.material.onBeforeCompile = conBruma
autosMalla.frustumCulled = false
autosMalla.count = 0
escena.add(autosMalla)
const PINTURA = ['#b8303a', '#f2f2f0', '#f2f2f0', '#2f4f7f', '#3a3d40', '#d9dcdf', '#8a8f94'].map(c => new THREE.Color(c)), aux = new THREE.Object3D()
let autos = []
function trafico(cx, cz) {
  const cerca = []
  for (const t of teselas.values()) for (const r of t.rutas) {
    const x = r.pts[0][0] * t.escala + t.grupo.position.x, z = r.pts[0][2] * t.escala + t.grupo.position.z, d = Math.hypot(x - cx, z - cz)
    if (d < 650) cerca.push([d - (r.via ? 250 : 0), r, t])
  }
  cerca.sort((a, b) => a[0] - b[0])
  autos = cerca.slice(0, MAX_AUTOS).map(([, r, t], i) => ({ r, t, en: (i * 0.618 % 1) * r.total, v: (r.via ? 9 : 5) * (0.8 + (i * 0.37 % 1) * 0.4), sentido: i % 2 ? 1 : -1 }))
  autos.forEach((_, i) => autosMalla.setColorAt(i, PINTURA[i * 5 % PINTURA.length]))
  if (autosMalla.instanceColor) autosMalla.instanceColor.needsUpdate = true
  autosMalla.count = autos.length
}
function circular(dt) {
  autos.forEach((a, n) => {
    const { pts, total } = a.r
    a.en = (a.en + a.v * dt * a.sentido + total) % total
    let d = a.en, i = 1, L = 0
    for (; i < pts.length; i++) { L = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][2] - pts[i - 1][2]); if (d <= L || i === pts.length - 1) break; d -= L }
    const p = pts[i - 1], q = pts[i], k = Math.min(1, L ? d / L : 0), dx = (q[0] - p[0]) / (L || 1) * a.sentido, dz = (q[2] - p[2]) / (L || 1) * a.sentido
    aux.position.set((p[0] + (q[0] - p[0]) * k - dz * 1.7) * a.t.escala + a.t.grupo.position.x, p[1] + (q[1] - p[1]) * k + 0.05, (p[2] + (q[2] - p[2]) * k + dx * 1.7) * a.t.escala + a.t.grupo.position.z)
    aux.rotation.set(0, Math.atan2(-dz, dx), 0)
    aux.updateMatrix()
    autosMalla.setMatrixAt(n, aux.matrix)
  })
  autosMalla.instanceMatrix.needsUpdate = true
}

// ---------- shadows on the map ground ----------
const LADO = 72
const pisoGeo = new THREE.PlaneGeometry(1, 1, LADO, LADO).rotateX(-Math.PI / 2)
const piso = new THREE.Mesh(pisoGeo, new THREE.ShadowMaterial({ opacity: 0.34, color: '#2a2016', transparent: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, depthTest: false, depthWrite: false }))
piso.receiveShadow = true
piso.frustumCulled = false
piso.renderOrder = -10
piso.visible = false
escena.add(piso)
let sombraSucia = true, sombraEn = null
function sombrear(cx, cz) {
  const zoom = map.getZoom(), R = zoom >= 21 ? 85 : zoom >= 17.2 ? 190 : zoom >= 16.2 ? 340 : 620
  if (!sombraSucia && sombraEn && sombraEn.R === R && Math.hypot(sombraEn.x - cx, sombraEn.z - cz) < R * 0.3) return
  const y = suelo(cx, cz)
  if (y === null) return
  sombraSucia = false
  sombraEn = { x: cx, z: cz, R }
  sol.target.position.set(cx, y, cz)
  sol.position.copy(DIR_SOL).multiplyScalar(R * 2).add(sol.target.position)
  Object.assign(sol.shadow.camera, { left: -R, right: R, top: R, bottom: -R, near: 1, far: R * 4 + 100 })
  sol.shadow.camera.updateProjectionMatrix()
  sol.updateMatrixWorld(); sol.target.updateMatrixWorld()
  sol.shadow.needsUpdate = true
  const p = pisoGeo.attributes.position, S = R * 1.7
  for (let j = 0, i = 0; j <= LADO; j++) for (let k = 0; k <= LADO; k++, i++) {
    const x = cx + (k / LADO - 0.5) * S, z = cz + (j / LADO - 0.5) * S
    p.setXYZ(i, x, suelo(x, z) ?? y, z)
  }
  p.needsUpdate = true
  piso.visible = true
}

// ---------- what to load around the camera ----------
function elegir() {
  const zoom = map.getZoom()
  if (zoom < ZOOM_CIUDAD - 0.7) return
  const c = map.getCenter(), m = merc(c)
  if (Math.hypot(...aEscena(m)) > 9000) {
    anclar(c)
    for (const t of teselas.values()) colocar(t)
    for (const q of monumentos) if (q.malla) asentar(q)
    sembrado = {}
    sombraSucia = true
  }
  // look a little ahead of the centre, where a tilted camera sees farther
  const adelante = Math.tan(map.getPitch() * Math.PI / 180) * 0.32 / 2 ** (zoom - 14) * 0.8, b = map.getBearing() * Math.PI / 180
  const fx = m.x * N + Math.sin(b) * adelante, fy = m.y * N - Math.cos(b) * adelante, lista = []
  for (let y = Math.floor(fy) - 2; y <= fy + 2; y++) for (let x = Math.floor(fx) - 2; x <= fx + 2; x++) {
    const d = Math.min(Math.hypot(x + 0.5 - fx, y + 0.5 - fy), Math.hypot(x + 0.5 - m.x * N, y + 0.5 - m.y * N))
    lista.push([d, x, y])
  }
  lista.sort((a, z) => a[0] - z[0])
  const quiero = lista.slice(0, zoom > 16.5 ? Math.min(6, MAX_TESELAS) : MAX_TESELAS).map(([, x, y]) => x + '/' + y)
  for (const k of quiero) {
    if (teselas.has(k)) { const t = teselas.get(k); teselas.delete(k); teselas.set(k, t); continue } // most recent last
    if (pedidas.size >= 3 || pedidas.has(k) || performance.now() - (falladas.get(k) ?? -1e9) < 15000) continue
    pedidas.add(k)
    const [x, y] = k.split('/').map(Number)
    obrero.postMessage({ clave: k, x, y })
  }
  for (const [k, t] of teselas) {
    if (teselas.size <= MAX_TESELAS + 5) break
    if (quiero.includes(k)) continue
    escena.remove(t.grupo)
    if (t.jardin) { escena.remove(t.jardin); t.jardin.geometry.dispose() }
    t.grupo.children.forEach(q => q.geometry.dispose())
    teselas.delete(k)
  }
  const [cx, cz] = aEscena(m)
  for (const q of monumentos) {
    const [x, z] = aEscena(merc(q.info.centro)), d = Math.hypot(x - cx, z - cz)
    if (d < 4000) cargarMonumento(q, d < 420 + q.info.radio && zoom >= 16 ? 1 : 0)
    if (q.malla && !q.puesto) asentar(q)
  }
  // replant only after moving a block or when tiles changed: rotating and zooming in place are free
  const firma = [...teselas.keys()].join()
  if (firma === sembrado.firma && Math.hypot(sembrado.x - cx, sembrado.z - cz) < 90) return
  sembrado = { firma, x: cx, z: cz }
  sembrar(cx, cz)
  trafico(cx, cz)
  sombraSucia = true
  map.triggerRepaint()
}
let sembrado = {}

// ---------- map layer ----------
const mueve = document.querySelector('#movimiento'), giro = new THREE.Matrix4().makeRotationX(Math.PI / 2), base = new THREE.Matrix4()
const visible = id => map.getLayoutProperty(id, 'visibility') !== 'none'
let pintor, antes = 0, reloj = 0, antesEdificios = true, antesVerde = true
const capa = {
  id: 'volumen-ciudad', type: 'custom', renderingMode: '3d',
  onAdd(m, gl) {
    pintor = new THREE.WebGLRenderer({ canvas: m.getCanvas(), context: gl })
    pintor.autoClear = false
    pintor.shadowMap.enabled = true
    pintor.shadowMap.type = ligero ? THREE.BasicShadowMap : THREE.PCFSoftShadowMap
  },
  render(gl, args) {
    if (map.getZoom() < ZOOM_CIUDAD) return
    // the panel switches the plain map layers; the city follows them
    const edificios = visible('volumen'), verde = visible('verde')
    if (edificios !== antesEdificios || verde !== antesVerde) { antesEdificios = edificios; antesVerde = verde; sombraSucia = true }
    for (const t of teselas.values()) t.grupo.visible = edificios
    for (const q of monumentos) if (q.malla) q.malla.visible = edificios && q.puesto
    for (const a of arboles) a.visible = verde
    arboles[2].visible = verde && map.getZoom() >= 16.3 // hedges are too small to see before
    for (const t of teselas.values()) if (t.jardin) t.jardin.visible = verde
    const ahora = performance.now(), activo = mueve.checked && map.getZoom() >= 16 && autos.length
    autosMalla.visible = map.getZoom() >= 16
    if (autosMalla.visible) circular(activo ? Math.min((ahora - antes) / 1000, 0.1) : 0)
    for (const f of cadaCuadro) f(ahora)
    antes = ahora
    const c = map.getCanvas(), [cx, cz] = aEscena(merc(map.getCenter()))
    sombrear(cx, cz)
    base.makeTranslation(ancla.x, ancla.y, 0).scale(new THREE.Vector3(unidad, -unidad, unidad)).multiply(giro)
    camara.projectionMatrix.fromArray(args.defaultProjectionData.mainMatrix).multiply(base)
    camara.projectionMatrixInverse.copy(camara.projectionMatrix).invert()
    comun.uFoco.value = 0.5 / Math.tan(map.getVerticalFieldOfView() * Math.PI / 360) * map.getContainer().clientHeight
    pintor.resetState()
    pintor.setViewport(0, 0, c.width, c.height)
    pintor.render(escena, camara)
    pintor.resetState()
    // traffic runs at about 30 fps and stops with the tab, so a still map costs little
    medir(ahora)
    if (activo && !reloj && !document.hidden) reloj = setTimeout(() => { reloj = 0; map.triggerRepaint() }, 30)
  },
}
// if moving stays slow, draw at a lower resolution; applied once the camera stops
let previo = 0, cuadros = 0, suma = 0
function medir(t) {
  if (map.isMoving() && t - previo < 200) { cuadros++; suma += t - previo }
  previo = t
}
const ajustar = () => {
  if (cuadros < 40) return
  if (suma / cuadros > 32 && map.getPixelRatio() > 0.75) map.setPixelRatio(Math.max(0.75, map.getPixelRatio() * 0.8))
  cuadros = suma = 0
}
mueve.addEventListener('change', () => map.triggerRepaint())
document.addEventListener('visibilitychange', () => { if (!document.hidden) map.triggerRepaint() })

// ray through a screen point: which building or landmark is under it
export function tocar({ x, y }) {
  if (!pintor || map.getZoom() < ZOOM_CIUDAD || !visible('volumen')) return null
  const c = map.getContainer(), nx = x / c.clientWidth * 2 - 1, ny = 1 - y / c.clientHeight * 2
  const a = new THREE.Vector3(nx, ny, -1).applyMatrix4(camara.projectionMatrixInverse), b = new THREE.Vector3(nx, ny, 1).applyMatrix4(camara.projectionMatrixInverse)
  const rayo = new THREE.Raycaster(a, b.sub(a).normalize())
  const golpe = rayo.intersectObjects([...monumentos.map(m => m.malla).filter(m => m?.visible), ...[...teselas.values()].flatMap(t => t.grupo.children)], false)[0]
  const gente = rayo.intersectObjects([...tocables].filter(g => g.visible), true)[0]
  if (gente && !(golpe?.distance < gente.distance)) {
    let g = gente.object
    while (!g.userData.personaje) g = g.parent
    return { personaje: g.userData.personaje }
  }
  if (!golpe) return null
  if (golpe.object.userData.monumento) return { monumento: golpe.object.userData.monumento }
  const { ini, info } = golpe.object.userData
  let lo = 0, hi = ini.length - 1
  while (lo < hi) { const k = (lo + hi + 1) >> 1; if (ini[k] <= golpe.face.a) lo = k; else hi = k - 1 }
  return { edificio: info[lo] }
}
// for the free mode (libre.js): people in the scene, something to do on each frame, and what can be touched
export const cadaCuadro = new Set(), tocables = new Set()
export { THREE, indice, teselas, monumentos, escena, conBruma, aEscena, suelo, comun, unidadDe }

let espera = 0
const montar = () => {
  map.addLayer(capa, 'lugar-punto')
  map.on('move', () => { if (!espera) espera = setTimeout(() => { espera = 0; elegir() }, 300) })
  map.on('moveend', elegir)
  map.on('moveend', ajustar)
  elegir()
}
// isStyleLoaded() is false while tiles load, so look for a base layer instead
if (map.getLayer('lugar-punto')) montar()
else map.once('style.load', montar)

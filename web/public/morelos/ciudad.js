// City layer: buildings, landmarks, trees and traffic drawn with a single three.js renderer.
// Everything lives in metres and is built once, so zooming only moves the camera.
// Cars, windows, roof colours, water tanks, hedges and most trees are illustrative; jardines.json holds the surveyed ones.
/* global map, maplibregl, ligero, ciudadObrero, indiceMonumentos, teselasCerca */
import * as THREE from 'three'
import { crearTrafico, rasante } from './trafico.js'
import { alCambiar, cieloDe } from './hora.js'

export const ZOOM_CIUDAD = 15
const Z = 14, N = 2 ** Z, CIRC = 40075016.686
const MAX_TESELAS = ligero ? 5 : 9, MAX_AUTOS = ligero ? 60 : 180
const CERCA = ligero ? 450 : 1400, LEJOS = ligero ? 1600 : 5000, MATAS = ligero ? 900 : 2400 // trees with full and simple shape, hedge plants
const merc = ll => maplibregl.MercatorCoordinate.fromLngLat(ll)

const indice = await indiceMonumentos

// ---------- scene ----------
const escena = new THREE.Scene(), camara = new THREE.Camera()
const sol = new THREE.DirectionalLight('#fff1da', 2.9), DIR_SOL = new THREE.Vector3(-0.62, 0.95, 0.5).normalize()
const cielo = new THREE.HemisphereLight('#dbe9fb', '#c2ae90', 2.1)
escena.add(sol, sol.target, cielo)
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

const comun = { uLejos: { value: new THREE.Vector2(3.2, 8) }, uFoco: { value: 1000 }, uBruma: { value: new THREE.Color('#e9dfcc') }, uPaseo: { value: 0 }, uSuelo: { value: new THREE.Vector3(1, 1, 1) }, uLuces: { value: 0 }, uSombra: { value: 0.34 } }
const conBruma = shader => {
  Object.assign(shader.uniforms, comun)
  shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying float vLejos;\nuniform float uFoco;')
    .replace('#include <project_vertex>', '#include <project_vertex>\nvLejos = gl_Position.w / uFoco;')
  shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vLejos;\nuniform vec2 uLejos;\nuniform vec3 uBruma;\nuniform float uLuces;\nvec3 luzPropia = vec3(0.0);')
    .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += luzPropia;')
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
      // after dark some rooms have the light on, each with its own tone
      float cuarto = azar(vec2(k * 1.7 + semilla * 31.0, piso * 2.3 + 5.0)), prende = step(0.62, cuarto) * uLuces;
      vec3 foco = mix(vec3(1.0, 0.56, 0.22), vec3(0.85, 0.82, 0.7), step(0.9, cuarto)) * (0.45 + 0.55 * fract(cuarto * 17.0));
      luzPropia = mix(foco * hueco * ciego * prende * (puerta ? 0.25 : 1.0), vec3(1.0, 0.6, 0.28) * (0.04 + 0.3 * step(0.7, azar(vec2(k * 1.7 + semilla * 31.0, piso * 2.3 + 5.0))) * (1.0 - smoothstep(1.2, 4.0, px))) * uLuces, lejos);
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
const PATRON = { mamposteria: 1, 'piedra-oscura': 1, tezontle: 2, 'tezontle-oscuro': 2, cantera: 2, 'cantera-gris': 2, teja: 3, agua: 5, vidrio: 6, concreto: 7, vano: 8, dorado: 9, bronce: 9, 'bronce-pardo': 9, 'bronce-verde': 9, 'basalto-labrado': 13, 'cantera-verde': 4, herreria: 9, verde: 10, mampuesto: 1, 'mampuesto-ruina': 1, 'mampuesto-encalado': 1, empedrado: 1, sillar: 2, escalon: 2, basalto: 1, 'empedrado-basalto': 1, 'escalon-basalto': 2, estela: 4, relieve: 4, encalado: 4, 'piso-antiguo': 4, hierba: 11, sendero: 12 }
const MATERIALES = 48, paleta = Array.from({ length: MATERIALES }, () => new THREE.Vector4(1, 1, 1, 0)), indicePaleta = new Map()
const matMonumento = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide })
matMonumento.onBeforeCompile = shader => {
  conBruma(shader)
  shader.uniforms.uPaleta = { value: paleta }
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', `#include <common>\nattribute vec4 aDato;\nuniform vec4 uPaleta[${MATERIALES}];\nvarying float vPatron;\nvarying vec3 vTinta;\nvarying float vAire;\nvarying vec3 vLocal;\nvarying vec3 vNorL;`)
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvec4 tinta = uPaleta[int(aDato.x + 0.5)];\nvPatron = tinta.w; vTinta = tinta.rgb; vAire = aDato.y / 255.0; vLocal = position; vNorL = normal;\nif (position.y < 0.003) { transformed.y -= 9.0; vLocal.y -= 9.0; }')
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>\nvarying float vPatron;\nvarying vec3 vTinta;\nvarying float vAire;\nvarying vec3 vLocal;\nvarying vec3 vNorL;\nfloat relieve = 0.0;' + RUIDO)
    .replace('#include <color_fragment>', `diffuseColor.rgb = vTinta;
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
    relieve = junta * 0.03 * (1.0 - smoothstep(0.015, 0.06, px));
    tono = mix(mix(1.24, 0.72 + 0.55 * id, junta), 1.0, smoothstep(0.12, 0.6, px));
  } else if (vPatron < 2.5 && vPatron > 1.5) {
    vec2 p = q / vec2(0.62, 0.34); p.x += 0.5 * mod(floor(p.y), 2.0);
    vec2 f = abs(fract(p) - 0.5); float a = azar(floor(p));
    float junta = max(smoothstep(0.46, 0.49, f.x), smoothstep(0.43, 0.48, f.y));
    relieve = -junta * 0.008 * (1.0 - smoothstep(0.008, 0.03, px));
    tono = mix((0.9 + 0.2 * a) * (1.0 - 0.22 * junta), 1.0, smoothstep(0.06, 0.3, px));
  } else if (vPatron < 3.5 && vPatron > 2.5) {
    vec2 h = normalize(vec2(-nl.z, nl.x) + 1e-5);
    float s = dot(vLocal.xz, h), t = dot(vLocal.xz, vec2(h.y, -h.x));
    float ancho = max(fwidth(s), fwidth(t));
    tono = mix(0.72 + 0.4 * abs(sin(s * 14.0)) - 0.14 * step(0.86, fract(t * 2.6)) + 0.16 * (azar(floor(vec2(s * 4.456, t * 2.6))) - 0.5), 0.97, smoothstep(0.05, 0.25, ancho));
  } else if (vPatron < 6.5 && vPatron > 5.5) {
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.5, 0.64, 0.75), 0.35 * nube(q * 0.4));
  } else if (vPatron < 7.5 && vPatron > 6.5) {
    tono = 1.0 - 0.16 * (1.0 - smoothstep(0.0, 0.03 + px, abs(fract(q.y / 0.6) - 0.5) * 0.6)) * (1.0 - smoothstep(0.1, 0.5, px));
  }
  if (vPatron > 12.5) {
    // carved out of large blocks: level courses, joints around the axis of the figure
    float hilada = vLocal.y / 0.46, g = floor(hilada), giro = atan(vLocal.x, vLocal.z) * 1.6 + 0.5 * mod(g, 2.0) + 0.27;
    float j = min(abs(fract(hilada) - 0.5) * 0.46, plano ? 9.0 : abs(fract(giro) - 0.5) * max(length(vLocal.xz), 0.2) / 1.6);
    float junta = 1.0 - smoothstep(0.003, 0.009 + px, j);
    tono = (1.0 + (vLocal.y > 6.9 ? 0.12 : 0.34) * junta * (1.0 - smoothstep(0.02, 0.1, px))) * (0.86 + 0.16 * azar(vec2(floor(giro), g)) + 0.3 * nube(vLocal.xy * 3.1 + vLocal.z * 2.3)) + 0.2 * (azar(floor(vLocal.xy * 90.0) + floor(vLocal.z * 90.0)) - 0.5) * (1.0 - smoothstep(0.004, 0.02, px));
  } else if (vPatron > 11.5) tono = 0.9 + 0.16 * nube(q * 0.7) + 0.12 * (azar(floor(q * 9.0)) - 0.5) * (1.0 - smoothstep(0.03, 0.12, px));
  else if (vPatron > 10.5) {
    // meadow: green and dry patches, blades close by, bare earth on the steep cuts
    float seco = smoothstep(0.35, 0.8, 0.6 * nube(vLocal.xz * 0.05 + 3.0) + 0.4 * nube(vLocal.xz * 0.31));
    diffuseColor.rgb *= mix(vec3(0.78, 1.0, 0.7), vec3(1.22, 1.04, 0.92), seco);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.36, 0.28, 0.18), 0.55 * smoothstep(0.86, 0.6, nl.y));
    tono = 0.88 + 0.22 * nube(q * 2.7) + 0.34 * (nube(q * vec2(17.0, 11.0)) * 0.6 + nube(q * 41.0) * 0.4 - 0.5) * (1.0 - smoothstep(0.02, 0.08, px));
  } else if (vPatron > 9.5) tono = 0.75 + 0.5 * nube(vec2(q.x * 9.0 + vLocal.z * 7.0, q.y * 9.0));
  // bronze and iron: worn and paler where the rain falls, dark in the folds
  if (abs(vPatron - 9.0) < 0.5) tono = (0.74 + 0.42 * max(nl.y, 0.0) + 0.3 * (nube(vLocal.xz * 5.0 + vLocal.y * 3.0) - 0.4)) * mix(0.8, 1.15, vAire);
  if (vPatron < 4.5) {
    tono *= 0.9 + 0.18 * nube(q * 0.3 + 7.0);
    if (!plano) tono *= mix(0.8, 1.0, smoothstep(0.0, 1.6, vLocal.y)) * (1.0 - 0.14 * nube(vec2(q.x * 1.4, q.y * 0.14)));
  }
  // corners, reveals and eaves see less sky (worked out in Blender)
  diffuseColor.rgb *= tono * mix(vec3(0.5, 0.46, 0.44), vec3(1.0), vAire);
  if (uLuces > 0.0) {
    // lit rooms, and floodlights at the foot of the walls
    if (abs(vPatron - 6.0) < 0.5) luzPropia = vec3(1.0, 0.62, 0.3) * 0.75 * uLuces;
    else if (abs(vPatron - 8.0) < 0.5) luzPropia = vec3(1.0, 0.5, 0.2) * 0.1 * uLuces;
    else if (!plano) luzPropia = diffuseColor.rgb * vec3(1.0, 0.72, 0.42) * uLuces * (0.12 + 0.75 * exp(-max(vLocal.y - 0.6, 0.0) / 6.5)) * mix(0.35, 1.0, vAire);
  }`)
    .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
  {
    // the joints are sunk: tilt the normal with the slope of the relief
    vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition), r1 = cross(dy, normal), r2 = cross(normal, dx);
    float det = dot(dx, r1);
    vec3 grad = sign(det) * (dFdx(relieve) * r1 + dFdy(relieve) * r2);
    normal = normalize(abs(det) * normal - grad);
    // polished edges catch the sky
    float roce = 1.0 - abs(dot(normal, normalize(vViewPosition)));
    if (abs(vPatron - 9.0) < 0.5) luzPropia += (diffuseColor.rgb + 0.04) * (0.06 + 1.3 * roce * roce * roce) * vAire * (1.0 - 0.75 * uLuces);
    else if (vPatron > 12.5) luzPropia += diffuseColor.rgb * (0.06 + 0.7 * roce * roce) * vAire * (1.0 - 0.75 * uLuces);
  }`)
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
  uniform vec3 uSuelo;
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
        : tono < 2.5 ? vec3(0.827, 0.718, 0.549) : tono < 3.5 ? vec3(0.549, 0.533, 0.510) * grano : tono < 4.5 ? vec3(0.957, 0.925, 0.847) : vec3(0.863, 0.690, 0.290);
      if (tono < -1.5) { vec2 f = abs(fract(q / 1.5) - 0.5); c *= 1.0 - 0.12 * smoothstep(0.48 - px, 0.5, max(f.x, f.y)) * (1.0 - smoothstep(0.1, 0.4, px)); }
    } else if (clase > 6.5) {
      c = vec3(0.67, 0.62, 0.54) * (0.95 + 0.1 * nube(q * 1.3)); // stone kerb
    } else {
      c = vec3(0.80, 0.735, 0.625) * laja(q, px, 0.7) * (0.96 + 0.08 * nube(q * 0.3));
      if (clase > 5.5) c *= 1.0 - 0.22 * step(0.72, fract(vP.y / 0.17)) * (1.0 - smoothstep(0.05, 0.3, px));
    }
    gl_FragColor = vec4(c * uSuelo, 1.0 - smoothstep(uLejos.x * 0.8, uLejos.y * 0.8, vLejos));
  }`,
})

// Bridges, ramps and cars sit right on the ground, so they take the depth of a point a little higher,
// as the park ground does (see matJardin)
const alzar = m => shader => {
  conBruma(shader)
  shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nuniform float uPaseo;')
    .replace('#include <fog_vertex>', `#include <fog_vertex>
  mat4 mA = projectionMatrix * modelViewMatrix;
  #ifdef USE_INSTANCING
  vec4 pA = instanceMatrix * vec4(transformed, 1.0);
  #else
  vec4 pA = vec4(transformed, 1.0);
  #endif
  vec4 arriba = mA * vec4(pA.x, pA.y + ${m.toFixed(2)}, pA.z, 1.0);
  if (uPaseo > 0.5) {
    vec3 f2 = vec3(mA[0][2], mA[1][2], mA[2][2]), f3 = vec3(mA[0][3], mA[1][3], mA[2][3]);
    gl_Position.z += (mA[3][2] - dot(f2, f3) / dot(f3, f3) * mA[3][3]) * ${(m * 0.02).toFixed(3)};
  } else gl_Position.z = arriba.z / arriba.w * gl_Position.w;`)
}
const matPuente = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), matPintura = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })
// the decks take the same light as the streets drawn on the ground, so both look like one road at any hour
const calzada = m => shader => {
  alzar(m)(shader)
  shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying float vArriba;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvArriba = normal.y;')
  shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vArriba;\nuniform vec3 uSuelo;\nuniform float uSombra;')
    .replace('outgoingLight = mix(', `float sol = directLight.color.r / max(directionalLight.color.r, 0.0001);
  outgoingLight = mix(outgoingLight, diffuseColor.rgb * 1.35 * pow(uSuelo * (1.0 - uSombra * (1.0 - sol)), vec3(2.2)), smoothstep(0.6, 0.9, vArriba));
  outgoingLight = mix(`)
}
matPuente.onBeforeCompile = calzada(1.2)
matPintura.onBeforeCompile = calzada(1.3)
matPintura.customProgramCacheKey = () => 'pintura'

// ---------- buildings ----------
const teselas = new Map(), { pedidas } = ciudadObrero, falladas = new Map()

// A tile is made of blocks. Sending them all to the graphics card at once stops the page, so they wait here and
// each frame takes a few, the nearest to the camera first: the city grows from where one is looking.
const porSubir = [], recientes = [], CUPO = ligero ? 45000 : 110000 // vertices per frame
function subir() {
  for (const m of recientes.splice(0)) m.frustumCulled = true
  if (!porSubir.length) return
  camaraEn.set(0, 0, -1).applyMatrix4(camara.projectionMatrixInverse)
  const [cx, cz] = aEscena(merc(map.getCenter())), x = (camaraEn.x + cx) / 2, z = (camaraEn.z + cz) / 2
  for (const q of porSubir) { const { center } = q.malla.geometry.boundingSphere, g = q.t.grupo.position; q.d = Math.hypot(g.x + center.x * q.t.escala - x, g.z + center.z * q.t.escala - z) }
  porSubir.sort((a, b) => a.d - b.d)
  let n = 0
  while (porSubir.length && n < CUPO) {
    const { t, malla, padre } = porSubir.shift()
    if (teselas.get(t.clave) !== t) { malla.geometry.dispose(); continue }
    n += malla.geometry.attributes.position.count
    // drawn once even if it is out of sight, so turning around later finds it ready
    malla.frustumCulled = false
    recientes.push(malla)
    padre.add(malla)
  }
  sombraSucia = true
  map.triggerRepaint()
}
const camaraEn = new THREE.Vector3()

function recibir(data) {
  if (data.error) { console.warn('city tile', data.clave, data.error); falladas.set(data.clave, performance.now()); setTimeout(elegir, 15100); return }
  const grupo = new THREE.Group(), nuevas = []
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
    nuevas.push([malla, grupo])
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
  }
  const puente = new THREE.Group()
  for (const [q, mat] of [[data.puente.obra, matPuente], [data.puente.pintura, matPintura]]) if (q) {
    const g = new THREE.BufferGeometry()
    for (const [n, v] of [['position', q.pos], ['normal', q.nor], ['color', q.col]]) g.setAttribute(n, new THREE.BufferAttribute(v, 3))
    g.setIndex(new THREE.BufferAttribute(q.idx, 1))
    g.computeBoundingSphere()
    const malla = new THREE.Mesh(g, mat)
    malla.receiveShadow = true
    malla.castShadow = mat === matPuente
    nuevas.push([malla, puente])
  }
  escena.add(puente)
  const centro = new maplibregl.MercatorCoordinate((data.x + 0.5) / N, (data.y + 0.5) / N)
  teselas.set(data.clave, { clave: data.clave, puente, cubiertas: data.puente.cubiertas, grupo, jardin, plantas: data.plantas, centro, lado: data.lado, arboles: data.arboles, matas: data.matas, rutas: data.rutas, alturas: data.alturas, x: data.x, y: data.y })
  const t = teselas.get(data.clave)
  colocar(t)
  escena.add(grupo)
  if (jardin) nuevas.push([jardin, escena])
  for (const [malla, padre] of nuevas) porSubir.push({ t, malla, padre })
  if (llegada === Infinity) llegada = performance.now()
  elegir()
  map.triggerRepaint()
}
function colocar(t) {
  const [x, z] = aEscena(t.centro), s = 1 / N / unidad / t.lado
  t.grupo.position.set(x, 0, z)
  t.grupo.scale.set(s, 1, s)
  t.escala = s
  t.grupo.updateMatrixWorld(true)
  t.puente.position.copy(t.grupo.position); t.puente.scale.copy(t.grupo.scale); t.puente.updateMatrixWorld(true)
  if (t.jardin) { t.jardin.position.copy(t.grupo.position); t.jardin.scale.copy(t.grupo.scale); t.jardin.updateMatrixWorld(true) }
}

// Archaeological zones bring their own ground, finer than the elevation model: base height, height of every metre and trees.
// `zona` in the index is the height of its main ground inside the model. Written by scripts/zonas/exportar.py
const zonas = indice.filter(m => m.zona).map(info => ({ info, datos: null, bosque: null, pidiendo: false }))
async function cargarZona(q) {
  if (q.pidiendo || q.datos) return
  q.pidiendo = true
  try {
    const d = await fetch(`./monumentos/${q.info.id}/zona.json`).then(r => r.json()), { nx, ny } = d.campo
    const img = await createImageBitmap(await fetch(`./monumentos/${q.info.id}/campo.png`).then(r => r.blob()), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' })
    const lienzo = document.createElement('canvas')
    lienzo.width = nx; lienzo.height = ny
    const g = lienzo.getContext('2d', { willReadFrequently: true })
    g.drawImage(img, 0, 0)
    const px = g.getImageData(0, 0, nx, ny).data
    d.h = new Float32Array(nx * ny)
    for (let i = 0; i < nx * ny; i++) { const v = px[i * 4] * 256 + px[i * 4 + 1]; d.h[i] = v ? d.base + (v - 1) / 20 : NaN }
    q.datos = d
    sembrado = {}
    sombraSucia = true
    elegir()
    map.triggerRepaint()
  } catch (error) { console.warn('zone', q.info.id, error) }
  q.pidiendo = false
}
// east and north metres inside a zone, for a point of the scene
const enZona = (q, x, z) => { const [cx, cz] = aEscena(merc(q.info.centro)), s = metros(q.info.centro[1]) / unidad; return [(x - cx) / s, (cz - z) / s] }
function sueloZona(x, z) {
  for (const q of zonas) {
    if (!q.datos) continue
    const { x0, y0, nx, ny } = q.datos.campo, h = q.datos.h, [e, n] = enZona(q, x, z), a = e - x0, b = y0 + ny - 1 - n
    if (!(a >= 0 && b >= 0 && a < nx - 1 && b < ny - 1)) continue
    const i = a | 0, j = b | 0, s = a - i, r = b - j, k = j * nx + i
    const y = (h[k] * (1 - s) + h[k + 1] * s) * (1 - r) + (h[k + nx] * (1 - s) + h[k + nx + 1] * s) * r
    if (y === y) return y
  }
  return null
}
// height of what one stands on
const suelo = (x, z) => sueloZona(x, z) ?? sueloMapa(x, z)
// ground height in the scene, from the same elevation data as the map terrain
function sueloMapa(x, z) {
  const mx = (ancla.x + x * unidad) * N, my = (ancla.y + z * unidad) * N
  const t = teselas.get(Math.floor(mx) + '/' + Math.floor(my))
  if (!t) return null
  const a = Math.min((mx - Math.floor(mx)) * 128, 127.999), b = Math.min((my - Math.floor(my)) * 128, 127.999)
  const i = a | 0, j = b | 0, s = a - i, r = b - j, k = j * 129 + i, h = t.alturas
  return (h[k] * (1 - s) + h[k + 1] * s) * (1 - r) + (h[k + 129] * (1 - s) + h[k + 130] * s) * r
}

// raised streets over or under a point: [height, thickness], thickness 0 for a ramp built on the ground
function cubiertas(x, z) {
  const sal = []
  for (const t of teselas.values()) {
    const a = (x - t.grupo.position.x) / t.escala, b = (z - t.grupo.position.z) / t.escala, c = t.cubiertas
    if (Math.abs(a) > t.lado / 2 + 15 || Math.abs(b) > t.lado / 2 + 15) continue
    for (let i = 0; i < c.length; i += 8) {
      const dx = c[i + 2] - c[i], dz = c[i + 3] - c[i + 1], W = c[i + 6], px = a - c[i], pz = b - c[i + 1]
      if (Math.abs(px) > 20 || Math.abs(pz) > 20) continue
      const k = Math.max(0, Math.min(1, (px * dx + pz * dz) / (dx * dx + dz * dz || 1)))
      if (Math.hypot(px - dx * k, pz - dz * k) <= W) sal.push([c[i + 4] + (c[i + 5] - c[i + 4]) * k, c[i + 7]])
    }
  }
  return sal
}

// ---------- landmarks ----------
const monumentos = indice.map(info => ({ info, nivel: -1, pidiendo: false }))
// read and unpacked by the worker
async function modelo(url) {
  const { pos, nor, dat, idx, materiales } = await ciudadObrero.modelo(new URL(url, import.meta.url).href)
  const lugar = materiales.map(([nombre, color]) => {
    if (!indicePaleta.has(nombre)) {
      indicePaleta.set(nombre, indicePaleta.size)
      paleta[indicePaleta.get(nombre)].set(...color, PATRON[nombre] ?? 0)
    }
    return indicePaleta.get(nombre)
  })
  for (let k = 0; k < dat.length; k += 4) dat[k] = lugar[dat[k]]
  const g = new THREE.BufferGeometry(), entre = new THREE.InterleavedBuffer(nor, 4)
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  g.setAttribute('normal', new THREE.InterleavedBufferAttribute(entre, 3, 0, true))
  g.setAttribute('aDato', new THREE.BufferAttribute(dat, 4))
  g.setIndex(new THREE.BufferAttribute(idx, 1))
  g.computeBoundingSphere()
  return g
}
function asentar(m) {
  const [x, z] = aEscena(merc(m.info.centro)), zona = m.info.limpia[0]
  const puntos = [[x, z], ...(zona ?? []).map(p => aEscena(merc(p)))].map(p => suelo(...p)).filter(h => h !== null)
  if (!puntos.length) return m.puesto = false // its ground is not here yet, and an old place would be wrong
  const propia = zonas.find(q => q.info === m.info)
  if (propia && !propia.datos) return m.puesto = false
  // keep the base close to the upper side of a slope; walls continue below ground
  const media = puntos.reduce((a, b) => a + b) / puntos.length, y = propia ? propia.datos.base : media + 0.35 * (Math.max(...puntos) - media)
  const s = metros(m.info.centro[1]) / unidad
  m.malla.position.set(x, y, z)
  m.malla.scale.set(s, 1, s)
  m.malla.updateMatrixWorld(true)
  m.puesto = true
  return true
}
// 0: light model, 1: detailed one. Both stay in memory, so going back and forth does not download again
async function cargarMonumento(m, nivel) {
  if (m.pidiendo || m.nivel === nivel) return
  m.pidiendo = true
  try {
    m.niveles ??= []
    const g = m.niveles[nivel] ??= await modelo(`./monumentos/${m.info.id}/lod${nivel}.glb`)
    if (!m.malla) {
      m.malla = new THREE.Mesh(g, matMonumento)
      m.malla.castShadow = m.malla.receiveShadow = true
      m.malla.visible = false
      m.malla.userData.monumento = m.info
      escena.add(m.malla)
    } else {
      m.malla.geometry = g
      // small devices keep only the light one of what is left behind
      if (ligero && nivel === 0 && m.niveles[1]) { m.niveles[1].dispose(); m.niveles[1] = undefined }
    }
    m.nivel = nivel
    asentar(m)
    sombraSucia = true
    map.triggerRepaint()
  } catch (error) {
    console.warn('landmark', m.info.id, error)
    m.nivel = nivel
  }
  m.pidiendo = false
  // the camera may have gone elsewhere while it was arriving
  repaso ||= setTimeout(() => { repaso = 0; elegir() }, 120)
}
let repaso = 0
// How much a landmark deserves its detailed model: from 1 on it does, and the largest on screen go first.
// Pixels per metre decide, and it is worth it from about 2 on. What is behind the camera can wait.
const lugar = new THREE.Vector4(), DETALLADOS = ligero ? 4 : 9
function interes(m, d) {
  if (!m.puesto || map.getZoom() < 16) return 0
  // before the first frame, or after moving the origin, the last camera says nothing about distances
  if (!mirado) return m.nivel === 1 ? 1 : 0
  const estatua = m.info.vista < 20 // folds and faces only show from nearby
  if (comun.uPaseo.value > 0.5 && d < (estatua ? 35 : 60 / PASOS[calidad][2] + m.info.radio)) return 1 + 100 / (d + 1)
  const { x, y, z } = m.malla.position
  lugar.set(x, y + (m.info.zona ?? 0) + m.info.alto / 2, z, 1).applyMatrix4(camara.projectionMatrix)
  const lejos = lugar.w / metro, margen = Math.abs(lugar.w) * 1.2 + m.info.radio * metro * 2
  if (lejos < -m.info.radio || Math.abs(lugar.x) > margen) return 0
  const px = comun.uFoco.value / Math.max(4, Math.abs(lejos) - m.info.radio)
  return px / ((ligero ? 3.2 : 2.3) * PASOS[calidad][2] * (estatua ? 3.5 : 1) * (m.nivel === 1 ? 0.75 : 1))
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

// the trees of a zone, laid out like those of a tile
const VERDES = [[0.36, 0.5, 0.2], [0.44, 0.56, 0.25], [0.3, 0.44, 0.19], [0.5, 0.56, 0.28]]
function bosqueDe(q) {
  const [x, z] = aEscena(merc(q.info.centro)), s = metros(q.info.centro[1]) / unidad
  if (!q.bosque) {
    const a = q.datos.arboles, lado = 1000, n = 16, celdas = Array.from({ length: n * n }, () => [])
    for (let i = 0; i < a.length; i += 4) {
      const e = a[i], o = -a[i + 1], c = VERDES[i / 4 * 7 % 4 | 0]
      celdas[Math.floor((o / lado + 0.5) * n) * n + Math.floor((e / lado + 0.5) * n)].push(e, a[i + 2], o, a[i + 3] / 6.4, ...c, i % 6.28)
    }
    q.bosque = { arboles: celdas.map(c => new Float32Array(c)), matas: [], lado, grupo: new THREE.Object3D() }
  }
  q.bosque.escala = s
  q.bosque.grupo.position.set(x, 0, z)
}
function sembrar(cx, cz) {
  const grupos = (campo, radio) => {
    const cerca = []
    for (const t of [...teselas.values(), ...zonas.map(q => q.bosque).filter(Boolean)]) {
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
  for (const q of zonas) if (q.datos) bosqueDe(q)
  // the simple shape takes over at the first group of trees that does not fit
  const cerca = grupos('arboles', 1100)
  llenar(cerca, llenar(cerca, 0, copas[0], CERCA * PASOS[calidad][1]), copas[1], LEJOS)
  llenar(grupos('matas', 420), 0, copas[2], MATAS)
}

// ---------- traffic ----------
const autoGeo = (cajas => {
  const g = new THREE.BufferGeometry(), pos = [], nor = [], tono = []
  for (const [w, h, d, x, y, k, otro] of cajas) {
    const c = new THREE.BoxGeometry(w, h, d).translate(x, y, k < 2 ? 0 : otro ? -0.6 : 0.6).toNonIndexed()
    pos.push(...c.attributes.position.array); nor.push(...c.attributes.normal.array)
    for (let i = 0; i < c.attributes.position.count; i++) tono.push(k, k, k)
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
  g.setAttribute('color', new THREE.Float32BufferAttribute(tono, 3))
  // tones over 1 mark the lamps: 2 front, 3 back
  return g
})([[4.1, 0.7, 1.75, 0, 0.75, 1], [2.2, 0.6, 1.55, -0.2, 1.4, 0.12], [0.62, 0.6, 1.8, 1.25, 0.32, 0.05], [0.62, 0.6, 1.8, -1.25, 0.32, 0.05], [0.06, 0.16, 0.34, 2.06, 0.82, 2], [0.06, 0.16, 0.34, 2.06, 0.82, 2, 1], [0.06, 0.16, 0.3, -2.06, 0.86, 3], [0.06, 0.16, 0.3, -2.06, 0.86, 3, 1]])
const matAuto = new THREE.MeshLambertMaterial({ vertexColors: true })
matAuto.onBeforeCompile = shader => {
  alzar(1.6)(shader)
  shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying float vFaro;').replace('#include <color_vertex>', '#include <color_vertex>\nvFaro = color.r;\nif (color.r > 2.5) vColor = vec3(0.35, 0.02, 0.02); else if (color.r > 1.5) vColor = vec3(0.8);')
  shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vFaro;')
    .replace('#include <color_fragment>', '#include <color_fragment>\nif (vFaro > 2.5) luzPropia = vec3(1.0, 0.05, 0.03) * uLuces; else if (vFaro > 1.5) luzPropia = vec3(1.0, 0.93, 0.78) * 1.4 * uLuces;')
}
// true when a car at that point would be noticed: inside the view and longer than a few pixels
const vista = new THREE.Vector4()
// the map measures depth in screen pixels: this many make a metre (set on each frame)
let metro = 1
const mirar = (x, y, z) => {
  vista.set(x, y, z, 1).applyMatrix4(camara.projectionMatrix)
  return vista.w > 0 && Math.abs(vista.x) < vista.w * 1.08 && Math.abs(vista.y) < vista.w * 1.08 && 4.1 * metro * comun.uFoco.value / vista.w > 4 && vista.w / comun.uFoco.value < comun.uLejos.value.y
}
// Light on the ground: in front of the cars and under the street lamps. Added over what is already drawn.
const matHaz = new THREE.ShaderMaterial({
  uniforms: comun, transparent: false, depthWrite: false, side: THREE.DoubleSide,
  blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
  vertexShader: `
  uniform float uFoco; uniform float uPaseo;
  varying vec2 vUv; varying float vLejos; flat varying float vAuto;
  void main() {
    vUv = uv; vAuto = position.x > 1.9 ? 1.0 : 0.0;
    vec4 p = instanceMatrix * vec4(position, 1.0);
    mat4 m = projectionMatrix * modelViewMatrix;
    gl_Position = m * p;
    vLejos = gl_Position.w / uFoco;
    vec4 arriba = m * vec4(p.x, p.y + 1.4, p.z, 1.0);
    if (uPaseo > 0.5) {
      vec3 f2 = vec3(m[0][2], m[1][2], m[2][2]), f3 = vec3(m[0][3], m[1][3], m[2][3]);
      gl_Position.z += (m[3][2] - dot(f2, f3) / dot(f3, f3) * m[3][3]) * 0.028;
    } else gl_Position.z = arriba.z / arriba.w * gl_Position.w;
  }`,
  fragmentShader: `
  uniform float uLuces; uniform vec2 uLejos;
  varying vec2 vUv; varying float vLejos; flat varying float vAuto;
  void main() {
    vec2 q = vUv * 2.0 - 1.0;
    float a = vAuto > 0.5 ? (1.0 - vUv.x) * smoothstep(0.0, 0.12, vUv.x) * smoothstep(0.3 + vUv.x * 0.7, 0.0, abs(q.y)) * 0.6 : pow(max(0.0, 1.0 - dot(q, q)), 1.6) * 0.62;
    gl_FragColor = vec4(vAuto > 0.5 ? vec3(1.0, 0.9, 0.7) : vec3(1.0, 0.7, 0.36), a * uLuces * (1.0 - smoothstep(uLejos.x, uLejos.y, vLejos)));
  }`,
})
const haces = new THREE.InstancedMesh(new THREE.PlaneGeometry(11, 5.6).rotateX(-Math.PI / 2).translate(7.6, 0.12, 0), matHaz, 1)
haces.frustumCulled = false
haces.renderOrder = 6 // after the bridge decks they fall on
escena.add(haces)
const altura = rasante({ suelo, cubiertas })
const trafico = crearTrafico({ THREE, teselas, altura, suelo, mirar, max: MAX_AUTOS, escena, material: matAuto, geometria: autoGeo })
haces.instanceMatrix = trafico.malla.instanceMatrix

// ---------- street lamps ----------
// OpenStreetMap does not have them here, so they are set dressing: one every 34 m, on alternate sides of the street
const MAX_FAROLES = ligero ? 200 : 700
const farolGeo = (piezas => {
  const g = new THREE.BufferGeometry(), pos = [], nor = [], tono = []
  for (const [p, k] of piezas) { const c = p.index ? p.toNonIndexed() : p; pos.push(...c.attributes.position.array); nor.push(...c.attributes.normal.array); for (let i = 0; i < c.attributes.position.count; i++) tono.push(k, k, k) }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(tono, 3))
  return g
})([[new THREE.CylinderGeometry(0.055, 0.1, 6.4, 6, 1, true).translate(0, 3.2, 0), 0.16], [new THREE.CylinderGeometry(0.035, 0.045, 1.5, 5, 1, true).rotateX(Math.PI / 2 - 0.12).translate(0, 6.42, 0.7), 0.16], [new THREE.BoxGeometry(0.26, 0.1, 0.55).translate(0, 6.5, 1.5), 0.2], [new THREE.BoxGeometry(0.2, 0.05, 0.42).translate(0, 6.43, 1.5), 2]])
const matFarol = new THREE.MeshLambertMaterial({ vertexColors: true })
matFarol.onBeforeCompile = matAuto.onBeforeCompile
matFarol.customProgramCacheKey = () => 'farol'
const faroles = new THREE.InstancedMesh(farolGeo, matFarol, MAX_FAROLES), charcos = new THREE.InstancedMesh(new THREE.PlaneGeometry(17, 17).rotateX(-Math.PI / 2).scale(0.1, 1, 0.1), matHaz, MAX_FAROLES)
for (const m of [faroles, charcos]) { m.frustumCulled = false; m.count = 0; escena.add(m) }
charcos.renderOrder = 5
function alumbrar(cx, cz) {
  const sitios = [], ocupado = new Set()
  for (const t of teselas.values()) {
    const { pts, ini, dato } = t.rutas
    for (let i = 0; i < ini.length - 1; i++) {
      if (dato[i * 4 + 3] < 1) continue
      const lado = dato[i * 4] / 2 + 0.7
      let resto = 14, par = i % 2 ? 1 : -1
      for (let k = ini[i]; k < ini[i + 1] - 1; k++) {
        const x0 = pts[k * 3] * t.escala + t.grupo.position.x, z0 = pts[k * 3 + 2] * t.escala + t.grupo.position.z, dx = pts[k * 3 + 3] * t.escala + t.grupo.position.x - x0, dz = pts[k * 3 + 5] * t.escala + t.grupo.position.z - z0, L = Math.hypot(dx, dz)
        if (Math.hypot(x0 - cx, z0 - cz) > 900 + L) { resto = 14; continue }
        for (; resto < L; resto += 34) {
          const f = resto / L, x = x0 + dx * f - dz / L * lado * par, z = z0 + dz * f + dx / L * lado * par, d = Math.hypot(x - cx, z - cz)
          par = -par
          // one lamp per corner, even where several streets end
          const c = Math.round(x / 13) + ',' + Math.round(z / 13)
          if (d > 850 || ocupado.has(c)) continue
          ocupado.add(c)
          const y = altura(t, k, [x0, pts[k * 3 + 1], z0], [x0 + dx, pts[k * 3 + 4], z0 + dz], x, z, pts[k * 3 + 1] + (pts[k * 3 + 4] - pts[k * 3 + 1]) * f)
          sitios.push([d, x, y, z, Math.atan2(dz * par, -dx * par) + Math.PI / 2])
        }
        resto -= L
      }
    }
  }
  sitios.sort((a, b) => a[0] - b[0])
  const o = new THREE.Object3D(), n = Math.min(sitios.length, MAX_FAROLES)
  for (let i = 0; i < n; i++) {
    const [, x, y, z, giro] = sitios[i]
    o.position.set(x, y - 0.15, z); o.rotation.set(0, giro, 0); o.scale.setScalar(1); o.updateMatrix()
    faroles.setMatrixAt(i, o.matrix)
    o.translateZ(1.5); o.position.y = y + 0.1; o.scale.set(10, 1, 10); o.updateMatrix()
    charcos.setMatrixAt(i, o.matrix)
  }
  for (const m of [faroles, charcos]) { m.count = n; m.instanceMatrix.needsUpdate = true }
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
let sombraSucia = true, sombraEn = null, sombraDe = 0, sombraLuego = 0
function sombrear(cx, cz) {
  const zoom = map.getZoom(), R = zoom >= 22.3 ? 32 : zoom >= 21 ? 85 : zoom >= 17.2 ? 190 : zoom >= 16.2 ? 340 : 620
  if (sombraEn && sombraEn.R === R && Math.hypot(sombraEn.x - cx, sombraEn.z - cz) < R * 0.3) {
    if (!sombraSucia) return
    // while things keep arriving, a few times per second is enough
    const falta = (porSubir.length ? 600 : 200) - (performance.now() - sombraDe)
    if (falta > 0) { sombraLuego ||= setTimeout(() => { sombraLuego = 0; map.triggerRepaint() }, falta); return }
  }
  const y = suelo(cx, cz)
  if (y === null) return
  sombraSucia = false
  sombraDe = performance.now()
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
    p.setXYZ(i, x, sueloMapa(x, z) ?? y, z)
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
    mirado = false
    repaso ||= setTimeout(() => { repaso = 0; elegir() }, 120)
    trafico.vaciar()
    for (const t of teselas.values()) colocar(t)
    for (const q of monumentos) if (q.malla) asentar(q)
    sembrado = {}
    sombraSucia = true
  }
  const quiero = teselasCerca(m.x * N, m.y * N, zoom, map.getPitch(), map.getBearing()).slice(0, zoom > 16.5 ? Math.min(6, MAX_TESELAS) : MAX_TESELAS)
  for (const k of quiero) {
    if (teselas.has(k)) { const t = teselas.get(k); teselas.delete(k); teselas.set(k, t); continue } // most recent last
    if (pedidas.size >= ciudadObrero.max || pedidas.has(k) || performance.now() - (falladas.get(k) ?? -1e9) < 15000) continue
    ciudadObrero.tesela(k)
  }
  for (const [k, t] of teselas) {
    if (teselas.size <= MAX_TESELAS + 5) break
    if (quiero.includes(k)) continue
    escena.remove(t.grupo, t.puente)
    t.puente.children.forEach(q => q.geometry.dispose())
    if (t.jardin) { escena.remove(t.jardin); t.jardin.geometry.dispose() }
    t.grupo.children.forEach(q => q.geometry.dispose())
    teselas.delete(k)
  }
  // landmarks arrive nearest first; the far ones wait until the first blocks are in place
  const [cx, cz] = aEscena(m), alcance = !teselas.size ? 0 : performance.now() - llegada < 1200 ? 600 : ligero ? 2200 : 4000
  if (alcance === 600 && !luego) luego = setTimeout(elegir, 1300)
  const cerca = monumentos.map(q => { const [x, z] = aEscena(merc(q.info.centro)); return [q, Math.hypot(x - cx, z - cz)] }).sort((a, b) => a[1] - b[1])
  const ganas = []
  for (const [q, d] of cerca) {
    if (d < alcance + q.info.radio) {
      if (q.info.zona) cargarZona(zonas.find(k => k.info === q.info))
      if (q.malla && !q.puesto) asentar(q) // before choosing: only what is in place gets the detailed model
      ganas.push([q, interes(q, d)])
    }
  }
  ganas.sort((a, b) => b[1] - a[1]).forEach(([q, k], i) => cargarMonumento(q, k >= 1 && i < DETALLADOS ? 1 : 0))
  // replant only after moving a block or when tiles changed: rotating and zooming in place are free
  const firma = [...teselas.keys()].join()
  if (firma === sembrado.firma && Math.hypot(sembrado.x - cx, sembrado.z - cz) < 90) return
  sembrado = { firma, x: cx, z: cz }
  sembrar(cx, cz)
  alumbrar(cx, cz)
  sombraSucia = true
  map.triggerRepaint()
}
let sembrado = {}, llegada = Infinity, luego = 0
// see PASOS
let calidad = Math.min(3, Math.max(0, (() => { try { return +localStorage.getItem('morelos-calidad') || 0 } catch { return 0 } })()))

// ---------- map layer ----------
const mueve = document.querySelector('#movimiento'), giro = new THREE.Matrix4().makeRotationX(Math.PI / 2), base = new THREE.Matrix4()
const visible = id => map.getLayoutProperty(id, 'visibility') !== 'none'
let pintor, listo = false, mirado = false, censo = 0, antes = 0, reloj = 0, antesEdificios = true, antesVerde = true
// Time of day on the flat map: the ground is tinted and, where nothing is drawn, the sky gets stars and the sun or the moon.
// Two full screen triangles at the far end of the depth range: one passes only over the ground, the other only over the sky.
const lienzo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 1, 3, -1, 1, -1, 3, 1], 3))
const plena = (fragmentShader, extra) => { const m = new THREE.Mesh(lienzo, new THREE.ShaderMaterial({ depthWrite: false, transparent: false, vertexShader: 'varying vec2 vQ; void main() { vQ = position.xy; gl_Position = vec4(position.xy, 1.0, 1.0); }', fragmentShader, ...extra })); m.frustumCulled = false; return m }
const matriz = new THREE.Matrix4() // the whole view, kept on every frame and at every zoom
const uCielo = { uInv: { value: new THREE.Matrix4() }, uAstro: { value: new THREE.Vector3() }, uLuna: { value: 0 }, uEstrellas: { value: 0 }, uColor: { value: new THREE.Color() } }
const tinte = plena('uniform vec3 uSuelo; void main() { gl_FragColor = vec4(uSuelo, 1.0); }', { uniforms: comun, depthFunc: THREE.GreaterDepth, blending: THREE.CustomBlending, blendSrc: THREE.DstColorFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor })
const boveda = plena(`
  uniform mat4 uInv; uniform vec3 uAstro; uniform float uLuna; uniform float uEstrellas; uniform vec3 uColor;
  varying vec2 vQ;
  float azar(vec3 p) { p = fract(p * vec3(123.34, 345.45, 271.97)); p += dot(p, p.yzx + 34.345); return fract((p.x + p.y) * p.z); }
  void main() {
    vec4 a = uInv * vec4(vQ, -1.0, 1.0), b = uInv * vec4(vQ, 0.9, 1.0);
    vec3 d = normalize(b.xyz / b.w - a.xyz / a.w), p = d * 90.0, i = floor(p);
    float r = azar(i), px = length(fwidth(p)), lejos = length(fract(p) - 0.5);
    float estrella = step(0.985, r) * smoothstep(0.1 + px, 0.0, lejos) * (0.35 + 0.65 * fract(r * 977.0)) * smoothstep(0.0, 0.25, d.y);
    float c = dot(d, uAstro), disco = smoothstep(cos(0.021), cos(0.018), c), halo = pow(max(c, 0.0), 350.0) * 0.35 + pow(max(c, 0.0), 24.0) * 0.16 * (1.0 - uLuna);
    gl_FragColor = vec4(vec3(0.85, 0.9, 1.0) * estrella * uEstrellas + uColor * (disco + halo), 1.0);
  }`, { uniforms: uCielo, depthFunc: THREE.LessEqualDepth, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor })
const firmamento = new THREE.Scene(), camaraPlana = new THREE.Camera()
firmamento.add(tinte, boveda)
const capaCielo = {
  id: 'hora-del-dia', type: 'custom', renderingMode: '3d',
  onAdd: preparar,
  render(gl, args) {
    base.makeTranslation(ancla.x, ancla.y, 0).scale(new THREE.Vector3(unidad, -unidad, unidad)).multiply(giro)
    uCielo.uInv.value.fromArray(args.defaultProjectionData.mainMatrix).multiply(base).invert()
    matriz.fromArray(args.defaultProjectionData.mainMatrix).multiply(base)
    metro = unidad * 512 * 2 ** map.getZoom()
    if (!listo) return
    const c = map.getCanvas()
    pintor.resetState()
    gl.depthRange(0, 1)
    pintor.setViewport(0, 0, c.width, c.height)
    pintor.render(firmamento, camaraPlana)
    pintor.resetState()
  },
}
function preparar(m, gl) {
  if (pintor) return
  pintor = new THREE.WebGLRenderer({ canvas: m.getCanvas(), context: gl })
  pintor.autoClear = false
  pintor.debug.checkShaderErrors = false // reading the log back stops the page while it compiles
  pintor.shadowMap.enabled = true
  pintor.shadowMap.type = ligero ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap
  // The graphics driver takes most of a second to translate these shaders. Asked for now and in the background,
  // they are ready by the time the first blocks arrive; until then nothing of the city is drawn.
  const muestras = [matEdificio, matMonumento, matJardin, matPuente, matPintura].map(mat => {
    const g = new THREE.BufferGeometry()
    for (const [n, k] of [['position', 3], ['normal', 3], ['color', 3]]) g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(9), k))
    const q = new THREE.Mesh(g, mat)
    q.receiveShadow = true
    q.visible = false
    escena.add(q)
    return q
  })
  const lista = () => { if (listo) return; listo = true; for (const q of muestras) { escena.remove(q); q.geometry.dispose() } map.triggerRepaint() }
  Promise.all([pintor.compileAsync(escena, camara), pintor.compileAsync(firmamento, camaraPlana)]).then(lista, lista)
  setTimeout(lista, 6000)
  pintor.resetState()
}
// for whoever adds things to the scene later: resolves when their shaders are ready
export const compilar = () => pintor ? pintor.compileAsync(escena, camara).catch(() => {}) : Promise.resolve()
const lin = ([r, g, b]) => new THREE.Color().setRGB(r, g, b, THREE.SRGBColorSpace)
const antesSol = new THREE.Vector3()
function iluminar(a) {
  sol.color.copy(lin(a.luz)); sol.intensity = a.sol
  cielo.color.copy(lin(a.arriba)); cielo.groundColor.copy(lin(a.abajo)); cielo.intensity = a.cielo
  comun.uBruma.value.copy(lin(a.bruma))
  comun.uSuelo.value.set(...a.suelo)
  comun.uLuces.value = a.luces
  piso.material.opacity = comun.uSombra.value = a.sombra
  DIR_SOL.set(...a.direccion)
  if (antesSol.distanceTo(DIR_SOL) > 0.012) { antesSol.copy(DIR_SOL); sombraSucia = true }
  uCielo.uAstro.value.copy(DIR_SOL); uCielo.uLuna.value = a.astro; uCielo.uEstrellas.value = a.estrellas
  uCielo.uColor.value.setRGB(...(a.astro ? [0.75, 0.78, 0.85] : [1, 0.9, 0.7]))
  const de = a.luces > 0.01
  haces.visible = charcos.visible = de
  map.setSky(cieloDe(a))
  map.triggerRepaint()
}

// With the camera low, a phone does not draw what the haze already covers: whole blocks, their bridges and gardens
const esquina = new THREE.Vector3()
function recortar(edificios) {
  const p = map.getPitch(), k = Math.min(1, Math.max(0, (p - 45) / 25))
  if (comun.uPaseo.value < 0.5) comun.uLejos.value.set(3.2 - (ligero ? 1.3 : 0.5) * k, 8 - (ligero ? 3.6 : 1.5) * k)
  // very close up the haze would start a few metres away: it never comes nearer than a couple of blocks
  if (comun.uPaseo.value < 0.5) {
    const m = metro / comun.uFoco.value
    comun.uLejos.value.set(Math.max(comun.uLejos.value.x, (ligero ? 90 : 130) * m), Math.max(comun.uLejos.value.y, (ligero ? 220 : 340) * m))
  }
  const ver = comun.uPaseo.value > 0.5 ? Infinity : comun.uLejos.value.y * comun.uFoco.value / metro
  esquina.set(0, 0, -1).applyMatrix4(camara.projectionMatrixInverse)
  for (const t of teselas.values()) {
    const m = t.lado * t.escala / 2, dx = Math.max(0, Math.abs(t.grupo.position.x - esquina.x) - m), dz = Math.max(0, Math.abs(t.grupo.position.z - esquina.z) - m)
    t.lejos = Math.hypot(dx, dz) > ver * 1.1
    t.grupo.visible = edificios && !t.lejos
    t.puente.visible = !t.lejos
  }
}

const capa = {
  id: 'volumen-ciudad', type: 'custom', renderingMode: '3d',
  onAdd: preparar,
  render(gl, args) {
    if (map.getZoom() < ZOOM_CIUDAD || !listo) return
    // the panel switches the plain map layers; the city follows them
    const edificios = visible('volumen'), verde = visible('verde')
    if (edificios !== antesEdificios || verde !== antesVerde) { antesEdificios = edificios; antesVerde = verde; sombraSucia = true }
    recortar(edificios)
    for (const q of monumentos) if (q.malla) q.malla.visible = edificios && q.puesto
    for (const a of arboles) a.visible = verde
    arboles[2].visible = verde && map.getZoom() >= 16.3 // hedges are too small to see before
    for (const t of teselas.values()) if (t.jardin) t.jardin.visible = verde && !t.lejos
    const ahora = performance.now(), activo = mueve.checked && map.getZoom() >= 16 && teselas.size
    trafico.malla.visible = map.getZoom() >= 16
    haces.visible = trafico.malla.visible && comun.uLuces.value > 0.01
    haces.count = trafico.malla.count
    faroles.visible = edificios && map.getZoom() >= 16
    charcos.visible = map.getZoom() >= 15 && comun.uLuces.value > 0.01
    for (const f of cadaCuadro) f(ahora)
    const paso = Math.min((ahora - antes) / 1000, 0.1)
    antes = ahora
    const c = map.getCanvas(), [cx, cz] = aEscena(merc(map.getCenter()))
    subir()
    sombrear(cx, cz)
    base.makeTranslation(ancla.x, ancla.y, 0).scale(new THREE.Vector3(unidad, -unidad, unidad)).multiply(giro)
    camara.projectionMatrix.fromArray(args.defaultProjectionData.mainMatrix).multiply(base)
    camara.projectionMatrixInverse.copy(camara.projectionMatrix).invert()
    mirado = true
    metro = unidad * 512 * 2 ** map.getZoom()
    comun.uFoco.value = 0.5 / Math.tan(map.getVerticalFieldOfView() * Math.PI / 360) * map.getContainer().clientHeight
    // after the camera is known: cars are added and removed where it does not look
    if (trafico.malla.visible) {
      if (ahora - censo > 500) { censo = ahora; trafico.poblar(cx, cz) }
      trafico.circular(activo ? paso : 0)
    }
    pintor.resetState()
    pintor.setViewport(0, 0, c.width, c.height)
    pintor.render(escena, camara)
    pintor.resetState()
    // traffic runs at about 30 fps and stops with the tab, so a still map costs little
    medir(ahora)
    if (activo && !reloj && !document.hidden) reloj = setTimeout(() => { reloj = 0; map.triggerRepaint() }, 30)
  },
}
// ---------- quality that follows the computer ----------
// Frames are timed while the view changes, walking included. When they stay slow the drawing gets simpler one step at
// a time, and a step back is tried after a good while of easy frames. The step is remembered for the next visit.
// [resolution, share of trees with full shape, how much closer a landmark must be for its detailed model]
const PASOS = [[1, 1, 1], [0.85, 0.7, 1.2], [0.72, 0.4, 1.5], [0.6, 0.2, 2]], NITIDEZ = map.getPixelRatio()
let previo = 0, lapsos = [], holgura = 0, vistaDe = '', tregua = performance.now() + 4000, subidas = 0
function medir(t) {
  const v = matriz.elements.join(), lapso = t - previo, cambia = v !== vistaDe
  previo = t
  vistaDe = v
  // the pauses of a still view, and those of a hidden tab, are not slowness
  if (!cambia || lapso > 700 || t < tregua || porSubir.length) return
  lapsos.push(lapso)
  if (lapsos.length < 45 && (lapsos.length < 8 || lapsos.reduce((a, b) => a + b) < 2000)) return
  const media = lapsos.sort((a, b) => a - b)[lapsos.length * 0.6 | 0]
  lapsos = []
  holgura = media < 14 ? holgura + 1 : 0
  if (media > 25 && calidad < PASOS.length - 1) ponerCalidad(calidad + 1)
  else if (holgura > 12 && calidad && subidas < 2) { subidas++; ponerCalidad(calidad - 1) }
}
function ponerCalidad(n) {
  calidad = n
  holgura = 0
  lapsos = []
  tregua = performance.now() + 1500
  try { localStorage.setItem('morelos-calidad', n) } catch { /* private window */ }
  sembrado = {}
  // outside the frame being drawn, and drawn again at once so the change of size does not blink
  setTimeout(() => { map.setPixelRatio(NITIDEZ * PASOS[n][0]); elegir(); map.redraw() })
}
mueve.addEventListener('change', () => map.triggerRepaint())
document.addEventListener('visibilitychange', () => { if (!document.hidden) map.triggerRepaint() })

function apuntar({ x, y }) {
  const c = map.getContainer(), nx = x / c.clientWidth * 2 - 1, ny = 1 - y / c.clientHeight * 2
  const a = new THREE.Vector3(nx, ny, -1).applyMatrix4(camara.projectionMatrixInverse), b = new THREE.Vector3(nx, ny, 1).applyMatrix4(camara.projectionMatrixInverse)
  const rayo = new THREE.Raycaster(a, b.sub(a).normalize())
  const golpe = rayo.intersectObjects([...monumentos.map(m => m.malla).filter(m => m?.visible), ...[...teselas.values()].flatMap(t => t.grupo.children)], false)[0]
  return { golpe, rayo }
}
// the place on a building or landmark under a screen point, to move closer to it
export function sitioDe(punto) {
  const golpe = pintor && map.getZoom() >= ZOOM_CIUDAD && visible('volumen') && apuntar(punto).golpe
  if (!golpe) return null
  const { x, y, z } = golpe.point, m = new maplibregl.MercatorCoordinate(ancla.x + x * unidad, ancla.y + z * unidad)
  return { centro: m.toLngLat(), alto: y }
}
// ray through a screen point: which building or landmark is under it
export function tocar(punto) {
  if (!pintor || map.getZoom() < ZOOM_CIUDAD || !visible('volumen')) return null
  const { golpe, rayo } = apuntar(punto)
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
// top of a landmark on the screen, for its floating label
const punta = new THREE.Vector4()
let sueloPedido = 0
export function enPantalla(q) {
  const { info } = q, c = map.getContainer()
  if (map.getZoom() < ZOOM_CIUDAD || !q.puesto) {
    // asking the map for the ground under a point is slow: once in a while and one place at a time
    const ahora = performance.now(), [x, z] = aEscena(merc(info.centro))
    if (ahora - (q.sueloDe ?? -1e9) > (q.sueloEn === undefined ? 300 : 3000) && ahora - sueloPedido > 40) {
      q.sueloDe = sueloPedido = ahora
      q.sueloEn = map.queryTerrainElevation(info.centro) ?? q.sueloEn
    }
    if (q.sueloEn === undefined) return null
    punta.set(x, q.sueloEn, z, 1).applyMatrix4(matriz)
    if (punta.w <= 0) return null
    return { x: (punta.x / punta.w + 1) / 2 * c.clientWidth, y: (1 - punta.y / punta.w) / 2 * c.clientHeight - 6, lejos: punta.w / metro, bruma: false }
  }
  const { x, y, z } = q.malla.position
  punta.set(x, y + (info.zona ?? 0) + info.alto + 1.5, z, 1).applyMatrix4(matriz)
  if (punta.w <= 0) return null
  return { x: (punta.x / punta.w + 1) / 2 * c.clientWidth, y: (1 - punta.y / punta.w) / 2 * c.clientHeight, lejos: punta.w / metro, bruma: punta.w / comun.uFoco.value > comun.uLejos.value.y * 0.8 }
}
// changes whenever a label may have to move
export const firmaVista = () => matriz.elements.join() + monumentos.reduce((n, q) => n + (q.puesto ? 1 : 0), 0)
export const peaton = trafico.peaton
export { trafico, mirar, cubiertas, sueloZona, THREE, indice, teselas, monumentos, escena, conBruma, aEscena, suelo, comun, unidadDe }

let espera = 0
const montar = () => {
  // bridges and ramps are drawn here, so the flat streets leave them out up close
  for (const id of ['banquetas', 'guarnicion', 'calles-servicio', 'calles-menores', 'calles-mayores']) map.setFilter(id, ['all', map.getFilter(id), ['any', ['!', ['has', 'e']], ['<', ['zoom'], ZOOM_CIUDAD]]])
  map.addLayer(capaCielo, 'lugar-punto')
  map.addLayer(capa, 'lugar-punto')
  alCambiar(iluminar)
  ciudadObrero.alLlegar(recibir)
  map.on('move', () => { if (!espera) espera = setTimeout(() => { espera = 0; elegir() }, 300) })
  map.on('moveend', elegir)
  if (calidad) ponerCalidad(calidad)
  elegir()
}
// isStyleLoaded() is false while tiles load, so look for a base layer instead
if (map.getLayer('lugar-punto')) montar()
else map.once('style.load', montar)

// Free mode: walk around Morelos with a character and talk to people who tell checked facts.
// The people are made up; what they tell comes from personajes.json, with its source.
/* global MAX_INCLINA, MAX_ZOOM, map, maplibregl, caminando, libre, detener, popup, visita */
import { THREE, teselas, indice, escena, conBruma, aEscena, suelo, sueloZona, comun, unidadDe, cadaCuadro, tocables, cubiertas, peaton, compilar } from './ciudad.js'

export const personajes = await fetch('./personajes.json').then(r => { if (!r.ok) throw new Error('personajes ' + r.status); return r.json() })
const $ = s => document.querySelector(s), RAD = Math.PI / 180
const { t, onChange } = window.morelosI18n
const frase = (clave, datos) => t(clave).replace(/\{(\w+)\}/g, (_, k) => datos[k])
const merc = ll => maplibregl.MercatorCoordinate.fromLngLat(ll)

// ---------- people ----------
const mat = new THREE.MeshLambertMaterial({ vertexColors: true })
mat.onBeforeCompile = shader => {
  conBruma(shader)
  // people carry a little light of their own after dark, so their faces can be seen
  shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\nluzPropia = diffuseColor.rgb * vec3(1.0, 0.86, 0.68) * 0.34 * uLuces;')
}
const pintar = (g, c) => {
  g = g.index ? g.toNonIndexed() : g
  const k = new THREE.Color(c), v = new Float32Array(g.attributes.position.count * 3)
  for (let i = 0; i < v.length; i += 3) k.toArray(v, i)
  g.setAttribute('color', new THREE.BufferAttribute(v, 3))
  return g
}
const juntar = partes => {
  const g = new THREE.BufferGeometry()
  for (const [n, t] of [['position', 3], ['normal', 3], ['color', 3]]) g.setAttribute(n, new THREE.Float32BufferAttribute(partes.flatMap(p => [...p.attributes[n].array]), t))
  return g
}
const cubo = (w, h, d, x, y, z, c) => pintar(new THREE.BoxGeometry(w, h, d).translate(x, y, z), c)
const tubo = (a, b, h, x, y, z, c, n = 10) => pintar(new THREE.CylinderGeometry(a, b, h, n).translate(x, y, z), c)
const esfera = (r, x, y, z, c, sy = 1) => pintar(new THREE.SphereGeometry(r, 10, 8).scale(1, sy, 1).translate(x, y, z), c)
// about 1.7 m tall, looking to +z
function persona(ropa) {
  const { camisa = '#dddddd', pantalon = '#444444', falda, mandil, rebozo, sombrero, gorra, mochila, bigote, chinelo } = ropa, pelo = ropa.pelo ?? '#2a1d16', piel = '#a8714b'
  const g = new THREE.Group(), cuerpo = [], pierna = [], brazo = []
  cuerpo.push(esfera(0.135, 0, 1.56, 0, piel, 1.15), tubo(0.05, 0.06, 0.1, 0, 1.41, 0, piel))
  cuerpo.push(cubo(0.025, 0.025, 0.02, 0.05, 1.58, 0.128, '#1b1512'), cubo(0.025, 0.025, 0.02, -0.05, 1.58, 0.128, '#1b1512'))
  if (chinelo) {
    // velvet robe, bearded mask and tall hat with feathers
    cuerpo.push(tubo(0.2, 0.44, 1.25, 0, 0.78, 0, chinelo, 14), tubo(0.45, 0.45, 0.07, 0, 0.17, 0, '#e8c14a', 14), tubo(0.3, 0.32, 0.05, 0, 0.8, 0, '#e8c14a', 14), cubo(0.34, 0.4, 0.03, 0, 1.14, 0.2, '#e8c14a'), cubo(0.24, 0.3, 0.04, 0, 1.14, 0.21, '#d9477c'))
    cuerpo.push(esfera(0.125, 0, 1.55, 0.03, '#f0c9a8', 1.1), pintar(new THREE.ConeGeometry(0.075, 0.26, 6).rotateX(Math.PI * 0.87).translate(0, 1.42, 0.17), '#3a241a'))
    cuerpo.push(tubo(0.25, 0.15, 0.34, 0, 1.85, 0, '#7b2d8e', 12), tubo(0.255, 0.255, 0.04, 0, 2.01, 0, '#e8c14a', 12), ...['#f2f2f0', '#d9477c', '#f2f2f0'].map((c, i) => pintar(new THREE.ConeGeometry(0.05, 0.42, 5).rotateZ((i - 1) * -0.35).translate((i - 1) * 0.12, 2.2, -0.04), c)))
  } else {
    cuerpo.push(tubo(0.17, 0.155, 0.52, 0, 1.12, 0, camisa, 12).scale(1.12, 1, 0.78))
    cuerpo.push(falda ? tubo(0.16, 0.33, 0.68, 0, 0.56, 0, falda, 14) : cubo(0.3, 0.16, 0.21, 0, 0.82, 0, pantalon))
    if (mandil) cuerpo.push(cubo(0.26, 0.5, 0.03, 0, 0.72, 0.24, mandil))
    if (rebozo) cuerpo.push(tubo(0.2, 0.25, 0.24, 0, 1.27, 0, rebozo, 12))
    if (bigote) cuerpo.push(cubo(0.13, 0.03, 0.03, 0, 1.51, 0.135, '#1b1512'))
    if (mochila) cuerpo.push(cubo(0.28, 0.38, 0.15, 0, 1.16, -0.21, mochila), cubo(0.2, 0.14, 0.05, 0, 1.08, -0.3, '#e8c14a'))
    cuerpo.push(gorra ? esfera(0.138, 0, 1.555, -0.025, pelo) : esfera(0.145, 0, 1.59, -0.025, pelo, 1.02))
    if (falda) cuerpo.push(tubo(0.05, 0.03, 0.42, 0, 1.34, -0.15, pelo, 6))
    if (sombrero) cuerpo.push(tubo(0.36, 0.38, 0.03, 0, 1.67, 0, sombrero, 16), tubo(0.1, 0.15, 0.17, 0, 1.76, 0, sombrero, 12), tubo(0.153, 0.155, 0.035, 0, 1.7, 0, '#7a4a2a', 12))
    if (gorra) cuerpo.push(pintar(new THREE.SphereGeometry(0.162, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, 1.6, -0.005), gorra), cubo(0.2, 0.025, 0.15, 0, 1.615, 0.2, gorra))
  }
  pierna.push(cubo(0.13, 0.72, 0.15, 0, -0.38, 0, falda || chinelo ? piel : pantalon), cubo(0.13, 0.08, 0.26, 0, -0.77, 0.05, '#3a2a20'))
  brazo.push(tubo(0.055, 0.05, 0.34, 0, -0.17, 0, chinelo ?? camisa, 8), tubo(0.042, 0.038, 0.26, 0, -0.45, 0, piel, 8))
  const tronco = new THREE.Mesh(juntar(cuerpo), mat), gp = juntar(pierna), gb = juntar(brazo)
  const miembro = (geo, x, y) => { const q = new THREE.Mesh(geo, mat); q.position.set(x, y, 0); g.add(q); return q }
  g.add(tronco)
  const p = [miembro(gp, 0.085, 0.81), miembro(gp, -0.085, 0.81)], b = [miembro(gb, 0.225, 1.34), miembro(gb, -0.225, 1.34)]
  // the shadows of the city are still, so people carry a simple round one
  const s = new THREE.Mesh(new THREE.CircleGeometry(0.42, 18).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#2a2016', opacity: 0.32, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }))
  s.position.y = 0.06
  g.add(s)
  g.userData.mover = (fase, fuerza, saludo = 0) => {
    const k = Math.sin(fase) * 0.7 * fuerza
    p[0].rotation.x = k; p[1].rotation.x = -k
    b[0].rotation.x = -k * 0.8; b[1].rotation.x = k * 0.8
    b[0].rotation.z = 0.1; b[1].rotation.z = -0.1
    if (saludo) { b[1].rotation.x = 0; b[1].rotation.z = -2.6 + Math.sin(saludo * 9) * 0.3 }
    tronco.position.y = Math.abs(Math.cos(fase)) * 0.035 * fuerza
  }
  g.userData.mover(0, 0)
  return g
}
// floor under someone whose feet are at `y`: the ground, or the deck of a bridge when already up there
const altura = (ll, x, z, y) => {
  const a = suelo(x, z), b = map.queryTerrainElevation(ll)
  let h = a === null ? b : Math.max(a, b ?? a)
  for (const [d, losa] of cubiertas(x, z)) if (d > h && (y === undefined ? !losa : d <= y + 1.2)) h = d
  return h
}
// the side of a ramp, or a deck too low to go under; from a bridge nobody jumps down
const muro = (x, z, y) => {
  // inside an archaeological zone stairs and slopes can be climbed, walls can not
  if (sueloZona(x, z) !== null) {
    const L = Math.hypot(x - pos.x, z - pos.z) || 1, h = sueloZona(pos.x + (x - pos.x) / L * 0.8, pos.z + (z - pos.z) / L * 0.8)
    return h !== null && h - (suelo(pos.x, pos.z) ?? y) > 1.15
  }
  const c = cubiertas(x, z)
  if (c.some(([d, losa]) => d > y + 1.2 && (!losa || d - losa < y + 1.9))) return true
  const s = suelo(x, z)
  return y - Math.max(s ?? y, ...c.filter(([d]) => d <= y + 1.2).map(q => q[0])) > 2.2 && cubiertas(pos.x, pos.z).length > 0
}

// ---------- who has been met ----------
const conocidos = new Set((() => { try { return JSON.parse(localStorage.getItem('morelos-personajes')) ?? [] } catch { return [] } })())
const gente = personajes.map(info => {
  const g = persona(info.ropa), marca = new THREE.Mesh(new THREE.OctahedronGeometry(0.16), new THREE.MeshLambertMaterial({ color: '#e8b52a', emissive: '#8a5a00' }))
  marca.position.y = info.ropa.chinelo ? 2.75 : 2.25
  marca.scale.y = 1.5
  g.add(marca)
  g.visible = false
  g.userData.personaje = info
  escena.add(g)
  tocables.add(g)
  return { info, g, marca, puesto: '', lista: false, fase: Math.random() * 6 }
})

let vestidos = false
compilar().then(() => { vestidos = true; map.triggerRepaint() })

// ---------- what stops a walker ----------
const CELDA = 16
function rejilla(t) {
  if (t.rejilla) return t.rejilla
  const m = t.rejilla = new Map(), { pts, ini } = t.plantas
  for (let i = 0; i < ini.length - 1; i++) {
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity
    for (let k = ini[i]; k < ini[i + 1]; k++) { x0 = Math.min(x0, pts[k * 2]); x1 = Math.max(x1, pts[k * 2]); z0 = Math.min(z0, pts[k * 2 + 1]); z1 = Math.max(z1, pts[k * 2 + 1]) }
    for (let a = Math.floor(x0 / CELDA); a <= x1 / CELDA; a++) for (let b = Math.floor(z0 / CELDA); b <= z1 / CELDA; b++) { const k = a * 1000 + b; if (!m.has(k)) m.set(k, []); m.get(k).push(i) }
  }
  return m
}
const cruza = (x, z, n, px, pz) => { let si = false; for (let i = 0, j = n - 1; i < n; j = i++) if ((pz(i) > z) !== (pz(j) > z) && x < (px(j) - px(i)) * (z - pz(i)) / (pz(j) - pz(i)) + px(i)) si = !si; return si }
// height of what stands on a point of the scene, 0 when it is free
export function obstaculo(x, z) {
  let H = 0
  for (const t of teselas.values()) {
    const a = (x - t.grupo.position.x) / t.escala, b = (z - t.grupo.position.z) / t.escala
    if (Math.abs(a) > t.lado / 2 || Math.abs(b) > t.lado / 2) continue
    const { pts, ini, alto } = t.plantas
    for (const i of rejilla(t).get(Math.floor(a / CELDA) * 1000 + Math.floor(b / CELDA)) ?? []) if (alto[i] > H && cruza(a, b, ini[i + 1] - ini[i], k => pts[(ini[i] + k) * 2], k => pts[(ini[i] + k) * 2 + 1])) H = alto[i]
  }
  for (const m of indice) if (!m.zona) for (const r of m.limpia) {
    const p = r.enEscena?.de === unidadDe().ancla ? r.enEscena.pts : (r.enEscena = { de: unidadDe().ancla, pts: r.map(q => aEscena(merc(q))) }).pts
    if (Math.abs(p[0][0] - x) < 200 && Math.abs(p[0][1] - z) < 200 && cruza(x, z, p.length, k => p[k][0], k => p[k][1])) H = Math.max(H, m.alto)
  }
  return H
}
const libreEn = (x, z) => [[0, 0], [0.45, 0], [-0.45, 0], [0, 0.45], [0, -0.45]].every(([a, b]) => !obstaculo(x + a, z + b))
function hueco(x, z) {
  for (let r = 0; r < 60; r += 1.2) for (let k = 0, n = Math.max(1, Math.round(r * 3)); k < n; k++) { const a = k / n * Math.PI * 2, p = [x + Math.cos(a) * r, z + Math.sin(a) * r]; if (libreEn(...p)) return p }
  return [x, z]
}
const aMapa = (x, z) => { const { ancla, unidad } = unidadDe(); return new maplibregl.MercatorCoordinate(ancla.x + x * unidad, ancla.y + z * unidad) }

// ---------- people of the place ----------
function acomodar() {
  const clave = [...teselas.keys()].join() + unidadDe().ancla.x
  for (const q of gente) {
    // too small to be seen from higher up
    q.g.visible = vestidos && q.lista && map.getZoom() >= 17
    if (q.puesto === clave) continue
    q.puesto = clave
    const [x, z] = aEscena(merc(q.info.centro))
    if (Math.abs(x) > 12000 || Math.abs(z) > 12000 || suelo(x, z) === null) { q.lista = q.g.visible = false; continue }
    const p = hueco(x, z)
    q.g.position.set(p[0], altura(aMapa(...p).toLngLat(), ...p), p[1])
    q.lista = true
    q.g.visible = vestidos && map.getZoom() >= 17
  }
}
let yo = null, pos = null, estado = null, cerca = null, hablando = null
cadaCuadro.add(ahora => {
  acomodar()
  const t = ahora / 1000
  for (const q of gente) {
    if (!q.g.visible) continue
    const d = pos ? Math.hypot(q.g.position.x - pos.x, q.g.position.z - pos.z) : Infinity
    q.marca.visible = hablando !== q.info
    q.marca.rotation.y = t * 1.6
    q.marca.position.y += ((q.info.ropa.chinelo ? 2.75 : 2.25) + Math.sin(t * 2 + q.fase) * 0.06 - q.marca.position.y) * 0.5
    q.marca.material.color.set(conocidos.has(q.info.id) ? '#c9c2b4' : '#e8b52a')
    q.marca.material.emissive.set(conocidos.has(q.info.id) ? '#55524a' : '#8a5a00')
    if (d < 14) q.g.rotation.y = Math.atan2(pos.x - q.g.position.x, pos.z - q.g.position.z)
    // Nando never stops jumping
    if (q.info.ropa.chinelo) { q.g.userData.mover(t * 7, 0.7); q.g.children[0].position.y = Math.abs(Math.sin(t * 5)) * 0.12 } else q.g.userData.mover(t * 1.5 + q.fase, 0.04, d < 14 && hablando !== q.info ? t : 0)
  }
})

// ---------- walking ----------
const TECLAS = { arrowleft: 'i', a: 'i', arrowright: 'd', d: 'd', arrowup: 'a', w: 'a', arrowdown: 'r', s: 'r' }
const teclas = new Set(), palanca = { x: 0, y: 0 }
let corre = false, antes = 0, bucle = 0
const FOCO = () => 0.5 / Math.tan(map.getVerticalFieldOfView() * Math.PI / 360) * map.getContainer().clientHeight
const zoomDe = (metros, lat) => Math.min(26, Math.log2(78271.517 * Math.cos(lat * RAD) * FOCO() / metros))
function paso(ahora) {
  bucle = requestAnimationFrame(paso)
  const dt = Math.min((ahora - antes) / 1000, 0.1)
  antes = ahora
  let x = palanca.x + (teclas.has('d') ? 1 : 0) - (teclas.has('i') ? 1 : 0), y = palanca.y + (teclas.has('a') ? 1 : 0) - (teclas.has('r') ? 1 : 0)
  const L = Math.hypot(x, y), anda = L > 0.15 && !hablando
  if (anda) {
    const b = estado.rumbo * RAD, v = (corre ? 7.5 : 3.6) * Math.min(1, L) * dt
    x /= L; y /= L
    const dx = (Math.sin(b) * y + Math.cos(b) * x) * v, dz = (-Math.cos(b) * y + Math.sin(b) * x) * v
    // against a wall, slide along it
    for (const [a, c] of [[dx, dz], [dx, 0], [0, dz]]) if ((a || c) && suelo(pos.x + a, pos.z + c) !== null && libreEn(pos.x + a, pos.z + c) && !(pos.y !== undefined && muro(pos.x + a, pos.z + c, pos.y))) { pos.x += a; pos.z += c; break }
    const quiere = Math.atan2(dx, dz), falta = ((quiere - yo.rotation.y + Math.PI * 3) % (Math.PI * 2)) - Math.PI
    yo.rotation.y += falta * Math.min(1, dt * 12)
    // the camera drifts behind when turning, so one hand is enough to walk
    if (!estado.arrastra) estado.rumbo += x * 55 * dt * Math.min(1, L)
    estado.fase += dt * (corre ? 13 : 8.5)
  }
  estado.fuerza += ((anda ? 1 : 0) - estado.fuerza) * Math.min(1, dt * 10)
  yo.userData.mover(estado.fase, estado.fuerza)
  const m = aMapa(pos.x, pos.z), ll = m.toLngLat(), piso = altura(ll, pos.x, pos.z, pos.y)
  pos.y = pos.y === undefined || Math.abs(piso - pos.y) > 6 ? piso : pos.y + (piso - pos.y) * Math.min(1, dt * 10)
  yo.position.set(pos.x, pos.y, pos.z)
  // bring the camera closer when a building is behind
  const b = estado.rumbo * RAD, inc = estado.inclina * RAD
  let largo = estado.lejos
  for (let d = 0.8; d < estado.lejos + 0.6; d += 0.5) {
    const qx = pos.x - Math.sin(b) * Math.sin(inc) * d, qz = pos.z + Math.cos(b) * Math.sin(inc) * d
    const H = Math.max(obstaculo(qx, qz), (sueloZona(qx, qz) ?? -1e9) - pos.y + 0.3)
    if (H > 1.1 + Math.cos(inc) * d) { largo = Math.max(0.2, d - 0.7); break }
  }
  estado.largo += (largo - estado.largo) * Math.min(1, dt * (largo < estado.largo ? 14 : 3))
  const firma = [pos.x, pos.y, pos.z, estado.rumbo, estado.inclina, estado.largo].map(v => v.toFixed(3)).join()
  if (firma !== estado.firma) {
    estado.firma = firma
    // haze in metres, not relative to how close the camera is
    comun.uLejos.value.set(130 / estado.largo, 420 / estado.largo)
    // the map cannot come closer than CERCA: with a wall right behind, the point looked at moves ahead
    // instead, and one's own body, which would cover everything, is not drawn
    const CERCA = 1.3, falta = Math.max(0, CERCA - estado.largo) * Math.sin(inc)
    yo.visible = estado.largo > CERCA
    map.jumpTo({ center: falta ? aMapa(pos.x + Math.sin(b) * falta, pos.z - Math.cos(b) * falta).toLngLat() : ll, elevation: pos.y + 1.15, zoom: zoomDe(Math.max(CERCA, estado.largo), ll.lat), bearing: estado.rumbo, pitch: estado.inclina })
  } else if (estado.fuerza > 0.01) map.triggerRepaint()
  // who is within reach
  let mejor = null, dm = 4.2
  for (const q of gente) if (q.g.visible) { const d = Math.hypot(q.g.position.x - pos.x, q.g.position.z - pos.z); if (d < dm) { dm = d; mejor = q } }
  if (mejor !== cerca) {
    cerca = mejor
    if (hablando && hablando !== cerca?.info) callar()
    avisar()
  }
}
const avisar = () => {
  const b = $('#platicar')
  b.hidden = !cerca || !!hablando
  if (cerca) b.textContent = frase('talkWith', { name: cerca.info.nombre }) + (matchMedia('(pointer: coarse)').matches ? '' : ' (E)')
}

// ---------- talk ----------
const charlaAtras = visita.atras(callar)
let hoja = 0
const contar = () => { for (const q of document.querySelectorAll('.cuenta')) q.textContent = frase('countOf', { n: conocidos.size, total: personajes.length }) }
export function hablar(info) {
  hablando = info
  hoja = -1
  conocidos.add(info.id)
  try { localStorage.setItem('morelos-personajes', JSON.stringify([...conocidos])) } catch { /* private window */ }
  contar()
  listar()
  popup.remove()
  $('#charla .nombre').textContent = info.nombre
  $('#charla .oficio').textContent = info.oficio + ' · ' + info.lugar
  siguiente()
  $('#charla').hidden = false
  charlaAtras(true)
  $('#charla .sigue').focus({ preventScroll: true })
  avisar()
  map.triggerRepaint()
}
function siguiente() {
  if (++hoja > hablando.datos.length) return callar()
  decir()
}
function decir() {
  const { datos, saludo } = hablando
  const d = datos[hoja - 1]
  $('#charla .dicho').textContent = d ? d[0] : saludo
  $('#charla .fuente').hidden = !d
  if (d) { $('#charla .fuente a').textContent = d[1]; $('#charla .fuente a').href = d[2] }
  $('#charla .hoja').textContent = d ? frase('factOf', { n: hoja, total: datos.length }) : ''
  $('#charla .sigue').textContent = t(!d ? 'talkFirst' : hoja < datos.length ? 'talkNext' : 'talkBye')
}
function callar() {
  hablando = null
  $('#charla').hidden = true
  charlaAtras(false)
  avisar()
}
$('#charla .sigue').onclick = siguiente
$('#charla .cerrar').onclick = callar
$('#platicar').onclick = () => cerca && hablar(cerca.info)

function listar() {
  for (const ul of document.querySelectorAll('.lista-personajes')) ul.replaceChildren(...personajes.map(p => {
    const li = document.createElement('li'), b = document.createElement('button'), s = document.createElement('small')
    b.type = 'button'
    b.textContent = (conocidos.has(p.id) ? '✓ ' : '') + p.nombre + ', ' + p.oficio.toLowerCase()
    s.textContent = p.lugar
    b.append(s)
    b.onclick = () => { $('#gente').open = false; entrar(p.centro) }
    li.append(b)
    return li
  }))
}
listar()
contar()
onChange(() => { contar(); avisar(); if (hablando) decir() })

// ---------- going in and out ----------
const MANIJAS = ['dragPan', 'dragRotate', 'touchZoomRotate', 'touchPitch', 'scrollZoom', 'keyboard', 'doubleClickZoom', 'boxZoom']
const LETREROS = ['lugar-punto', 'lugar-nombre']
const lejania = comun.uLejos.value.clone(), vistos = new Map()
const caminoAtras = visita.atras(salir)
let turno = 0
export async function entrar(centro) {
  const mio = ++turno
  detener()
  map.stop()
  cancelAnimationFrame(bucle)
  callar()
  const c = map.getCenter()
  // from the wide view, start where there are people to talk to
  if (!centro) {
    const cerca = personajes.map(q => [c.distanceTo(new maplibregl.LngLat(...q.centro)), q.centro]).sort((a, b) => a[0] - b[0])[0]
    centro = map.getZoom() < 15 ? [-99.23436, 18.92172] : map.getZoom() < 18 && cerca[0] < 400 ? cerca[1] : [c.lng, c.lat]
  }
  document.body.classList.add('caminando')
  caminoAtras(true)
  popup.remove()
  for (const m of MANIJAS) map[m].disable()
  map.setMaxPitch(85)
  map.setMaxZoom(26)
  $('#viaje').hidden = false
  teclas.clear()
  if (yo) yo.visible = false
  map.setCenterClampedToGround(true)
  map.jumpTo({ center: centro, zoom: 17.5, pitch: 40, elevation: map.queryTerrainElevation(centro) ?? map.getCenterElevation() })
  // wait for the ground and the houses of the place
  const limite = performance.now() + 12000
  while (performance.now() < limite && (suelo(...aEscena(merc(centro))) === null || map.queryTerrainElevation(centro) === null)) {
    map.triggerRepaint()
    await new Promise(r => setTimeout(r, 120))
    if (mio !== turno) return
  }
  $('#viaje').hidden = true
  const inicio = aEscena(merc(centro))
  if (suelo(...inicio) === null) { salir(); return }
  acomodar()
  const amigo = gente.find(q => q.g.visible && Math.hypot(q.g.position.x - inicio[0], q.g.position.z - inicio[1]) < 25)
  // start a few steps from whoever is there, looking at them, on the most open side
  let mejor = null
  if (amigo) {
    const a = amigo.g.position
    for (let k = 0; k < 16; k++) {
      const g = k / 16 * Math.PI * 2, sx = Math.sin(g), cz = Math.cos(g)
      let d = 0
      while (d < 16 && libreEn(a.x + sx * d, a.z + cz * d)) d += 0.8
      if (!mejor || d > mejor.d + 0.5) mejor = { d, x: a.x + sx * Math.min(3.4, d * 0.6), z: a.z + cz * Math.min(3.4, d * 0.6), rumbo: Math.atan2(-sx, cz) / RAD }
    }
  }
  const [x, z] = mejor ? [mejor.x, mejor.z] : hueco(...inicio)
  if (!yo) { yo = persona({ camisa: '#8b2243', pantalon: '#34465c', gorra: '#e8dcc0', mochila: '#3f6a4c' }); escena.add(yo) }
  yo.visible = true
  pos = { x, z }
  peaton.pos = pos
  estado = { rumbo: mejor ? mejor.rumbo + (innerWidth < innerHeight ? 11 : 24) : map.getBearing(), inclina: 79, lejos: 6.5, largo: 6.5, fase: 0, fuerza: 0, arrastra: false }
  yo.rotation.y = Math.PI - (mejor?.rumbo ?? estado.rumbo) * RAD
  comun.uPaseo.value = 1
  // map labels would be drawn over the people
  for (const id of LETREROS) if (map.getLayer(id)) { if (!vistos.has(id)) vistos.set(id, map.getLayoutProperty(id, 'visibility') ?? 'visible'); map.setLayoutProperty(id, 'visibility', 'none') }
  map.setCenterClampedToGround(false)
  antes = performance.now()
  bucle = requestAnimationFrame(paso)
}
export function salir() {
  turno++
  if (!document.body.classList.contains('caminando')) return
  cancelAnimationFrame(bucle)
  callar()
  cerca = null
  avisar()
  $('#viaje').hidden = true
  document.body.classList.remove('caminando')
  caminoAtras(false)
  comun.uPaseo.value = 0
  comun.uLejos.value.copy(lejania)
  for (const [id, v] of vistos) map.setLayoutProperty(id, 'visibility', v)
  vistos.clear()
  if (yo) yo.visible = false
  const c = map.getCenter()
  pos = peaton.pos = null
  for (const m of MANIJAS) map[m].enable()
  map.setCenterClampedToGround(true)
  map.jumpTo({ center: c, zoom: 17.5, pitch: 55, elevation: map.queryTerrainElevation(c) ?? 0 })
  map.setMaxPitch(MAX_INCLINA)
  map.setMaxZoom(MAX_ZOOM)
}

const enModo = () => !!pos
addEventListener('keydown', e => {
  if (!enModo() || e.ctrlKey || e.metaKey || e.altKey) return
  const k = e.key.toLowerCase()
  if (k === 'escape') { hablando ? callar() : salir(); return }
  if (e.target.tagName === 'INPUT') return
  if (k === 'e') { if (hablando) siguiente(); else if (cerca) hablar(cerca.info); return }
  corre = e.shiftKey
  if (TECLAS[k]) { e.preventDefault(); teclas.add(TECLAS[k]) }
})
addEventListener('keyup', e => { corre = e.shiftKey; teclas.delete(TECLAS[e.key.toLowerCase()]) })
addEventListener('blur', () => { teclas.clear(); corre = false })

// look around by dragging, one finger or the mouse; wheel or two fingers to move the camera away
const lienzo = map.getCanvasContainer(), dedos = new Map()
lienzo.addEventListener('pointerdown', e => { if (!enModo()) return; dedos.set(e.pointerId, [e.clientX, e.clientY]); estado.arrastra = true })
addEventListener('pointermove', e => {
  const d = dedos.get(e.pointerId)
  if (!d || !enModo()) return
  const dx = e.clientX - d[0], dy = e.clientY - d[1]
  if (dedos.size === 2) {
    const otro = [...dedos].find(([k]) => k !== e.pointerId)[1], a = Math.hypot(d[0] - otro[0], d[1] - otro[1]), b = Math.hypot(e.clientX - otro[0], e.clientY - otro[1])
    if (a && b) estado.lejos = Math.min(24, Math.max(3, estado.lejos * a / b))
  } else {
    estado.rumbo += dx * 0.28
    estado.inclina = Math.min(84, Math.max(35, estado.inclina - dy * 0.18))
  }
  d[0] = e.clientX; d[1] = e.clientY
})
for (const t of ['pointerup', 'pointercancel']) addEventListener(t, e => { dedos.delete(e.pointerId); if (estado && !dedos.size) estado.arrastra = false })
lienzo.addEventListener('wheel', e => { if (!enModo()) return; e.preventDefault(); estado.lejos = Math.min(24, Math.max(3, estado.lejos * Math.exp(e.deltaY * 0.0012))) }, { passive: false })

// on screen stick for phones
const base = $('#palanca'), perilla = base.firstElementChild
let dedo = null
const mover = e => {
  const r = base.getBoundingClientRect(), R = r.width / 2
  let x = (e.clientX - r.left - R) / R, y = (e.clientY - r.top - R) / R
  const L = Math.hypot(x, y)
  if (L > 1) { x /= L; y /= L }
  palanca.x = x; palanca.y = -y
  corre = L > 1.35
  perilla.style.transform = `translate(${x * R * 0.6}px, ${y * R * 0.6}px)`
}
base.onpointerdown = e => { dedo = e.pointerId; base.setPointerCapture(dedo); mover(e) }
base.onpointermove = e => { if (e.pointerId === dedo) mover(e) }
base.onpointerup = base.onpointercancel = base.onlostpointercapture = () => { dedo = null; palanca.x = palanca.y = 0; corre = false; perilla.style.transform = '' }
$('#salir').onclick = salir
map.triggerRepaint()

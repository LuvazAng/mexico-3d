// Floating labels of the places that have their own 3D model. The rest of the places stay in the search box.
/* global map, maplibregl, ligero, irA, fichaMonumento */
import { monumentos, enPantalla, firmaVista } from './ciudad.js'

const caja = document.createElement('div')
caja.id = 'flotantes'
// under the map controls and the cards
map.getCanvasContainer().append(caja) // inside it, a drag that starts on a label still moves the map
const lista = monumentos.map(q => {
  const b = document.createElement('button'), s = document.createElement('span')
  b.type = 'button'
  b.className = 'flotante'
  s.textContent = q.info.nombre
  b.append(s)
  b.onclick = e => {
    e.stopPropagation()
    const cerca = map.getZoom() >= 16.5
    if (!cerca) irA(q.info)
    fichaMonumento(q.info)
  }
  b.style.display = 'none'
  caja.append(b)
  return { q, b, ancho: 0, alto: 0, visto: false }
})
document.fonts?.ready.then(() => { for (const l of lista) l.ancho = 0; map.triggerRepaint() })

const casilla = document.querySelector('#letreros')
const esconder = l => { if (l.visto) { l.visto = false; l.b.style.display = 'none' } }
let firma = ''
function pintar() {
  // a still view with moving cars draws many frames in which no label changes
  const f = [firmaVista(), casilla.checked, document.body.className, innerWidth, innerHeight, lista[0].ancho, performance.now() / 1000 | 0].join()
  if (f === firma) return
  firma = f
  const zoom = map.getZoom(), W = map.getContainer().clientWidth, H = map.getContainer().clientHeight, andando = document.body.classList.contains('caminando')
  if (zoom < 13 || !casilla.checked) { lista.forEach(esconder); return }
  const listos = []
  for (const l of lista) {
    const p = enPantalla(l.q)
    // on foot only what is a short walk away, and not when already in front of it
    if (!p || p.x < -40 || p.x > W + 40 || p.y < 50 || p.y > H || (andando ? p.lejos < l.q.info.radio + 12 || p.lejos > 320 : p.bruma)) { esconder(l); continue }
    listos.push([l, p])
  }
  // nearest first; a label that would cover another one waits
  listos.sort((a, b) => a[1].lejos - a[0].q.info.radio * 3 - (b[1].lejos - b[0].q.info.radio * 3))
  // what the panel and the top bar cover does not need a label
  const caja = document.body.classList.contains('libre') || andando ? null : document.querySelector('#legend').getBoundingClientRect(), techo = caja ? 58 : 0
  const mandos = document.querySelector('.maplibregl-ctrl-top-right').getBoundingClientRect()
  const max = andando ? 2 : W < 700 ? 4 : 8, puestos = []
  for (const [l, p] of listos) {
    if (!l.ancho) { l.b.style.display = ''; l.visto = true; l.ancho = l.b.offsetWidth; l.alto = l.b.offsetHeight }
    const x0 = p.x - l.ancho / 2 - 6, x1 = p.x + l.ancho / 2 + 6, y0 = p.y - l.alto - 4, y1 = p.y
    if (puestos.length >= max || y0 < techo || (x1 > mandos.left && y0 < mandos.bottom) || (caja && x0 < caja.right && x1 > caja.left && y0 < caja.bottom && y1 > caja.top) || puestos.some(q => x0 < q[1] && x1 > q[0] && y0 < q[3] && y1 > q[2])) { esconder(l); continue }
    puestos.push([x0, x1, y0, y1])
    if (!l.visto) { l.visto = true; l.b.style.display = '' }
    l.b.style.transform = `translate(${(p.x - l.ancho / 2).toFixed(1)}px, ${(p.y - l.alto).toFixed(1)}px)`
  }
}
map.on('render', pintar)
casilla.onchange = pintar
pintar()

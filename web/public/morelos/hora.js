// Time of day: where the sun is over Cuernavaca and what light, sky and lamps go with it.
// It follows the real clock of Morelos unless the visitor picks another time.
/* global i18n */
const LAT = 18.9213, LNG = -99.2342, RAD = Math.PI / 180, DIA = 86400000

// ---------- the sun ----------
export function solEn(fecha) {
  const d = (fecha - Date.UTC(2000, 0, 1, 12)) / DIA, g = (357.529 + 0.98560028 * d) * RAD
  const L = (280.459 + 0.98564736 * d + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * RAD, e = (23.439 - 3.6e-7 * d) * RAD
  const asc = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L)), dec = Math.asin(Math.sin(e) * Math.sin(L))
  const H = ((280.46061837 + 360.98564736629 * d + LNG) % 360) * RAD - asc, f = LAT * RAD
  const alto = Math.asin(Math.sin(f) * Math.sin(dec) + Math.cos(f) * Math.cos(dec) * Math.cos(H))
  const rumbo = Math.atan2(-Math.sin(H), Math.tan(dec) * Math.cos(f) - Math.sin(f) * Math.cos(H)) // from north, clockwise
  return { alto: alto / RAD, rumbo }
}
// minutes since midnight in Morelos
const reloj = new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Mexico_City', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
const minutosAhora = () => { const [h, m] = reloj.format(new Date()).split(':'); return h * 60 + +m }
const fechaDe = min => new Date(Date.now() + (min - minutosAhora()) * 60000)

// ---------- light for each height of the sun, in degrees ----------
// suelo: tint of the flat map; sol and cielo: strength of the direct and ambient light; the rest are colours
const CLAVES = [
  [-16, { suelo: '#56628f', luz: '#a9bfff', sol: .42, arriba: '#8fa3e0', abajo: '#4b4a63', cielo: .72, cenit: '#0a1030', horizonte: '#2b3664', bruma: '#232d54', sombra: .16 }],
  [-8, { suelo: '#626a98', luz: '#a9bfff', sol: .36, arriba: '#96a4dc', abajo: '#5a4f63', cielo: .78, cenit: '#141d48', horizonte: '#5d476c', bruma: '#3a3f68', sombra: .14 }],
  [-3, { suelo: '#a294ae', luz: '#ff9d72', sol: .35, arriba: '#a9aede', abajo: '#87707a', cielo: 1.05, cenit: '#38497f', horizonte: '#dd8a68', bruma: '#94798a', sombra: .1 }],
  [1, { suelo: '#e2c3b4', luz: '#ff9d5c', sol: 2, arriba: '#ccc8e6', abajo: '#c4a288', cielo: 1.6, cenit: '#6483b8', horizonte: '#f6ad6c', bruma: '#d8b098', sombra: .26 }],
  [7, { suelo: '#f8e2c8', luz: '#ffc386', sol: 2.8, arriba: '#d3daf0', abajo: '#c2a68a', cielo: 1.8, cenit: '#83acd8', horizonte: '#f8d6a4', bruma: '#e8d0b2', sombra: .32 }],
  [22, { suelo: '#ffffff', luz: '#fff1da', sol: 2.9, arriba: '#dbe9fb', abajo: '#c2ae90', cielo: 2.1, cenit: '#8ec3ee', horizonte: '#f3e3c8', bruma: '#e9dfcc', sombra: .34 }],
]
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255)
const mezcla = (a, b, k) => typeof a === 'number' ? a + (b - a) * k : rgb(a).map((v, i) => v + (rgb(b)[i] - v) * k)
const suave = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k) }
function ambienteDe(min) {
  const { alto, rumbo } = solEn(fechaDe(min))
  let i = 0
  while (i < CLAVES.length - 2 && CLAVES[i + 1][0] < alto) i++
  const [h0, a] = CLAVES[i], [h1, b] = CLAVES[i + 1], k = Math.min(1, Math.max(0, (alto - h0) / (h1 - h0))), s = { min, alto }
  for (const c in a) s[c] = mezcla(a[c], b[c], k)
  // after sunset the shadows come from a moon placed at the other side; its phase is not computed
  const noche = alto < -3.5, r = noche ? rumbo + Math.PI * .8 : rumbo, h = (noche ? 48 : Math.max(7, alto)) * RAD
  s.direccion = [Math.sin(r) * Math.cos(h), Math.sin(h), -Math.cos(r) * Math.cos(h)]
  s.astro = noche ? 1 : 0
  s.luces = 1 - suave(-5, 1.5, alto)
  s.estrellas = 1 - suave(-14, -5, alto)
  return s
}

// ---------- state ----------
let elegido = null // minutes, or null to follow the clock
export let ambiente = ambienteDe(minutosAhora())
const oyentes = new Set()
export const alCambiar = f => { oyentes.add(f); f(ambiente) }
const cruce = tarde => {
  // when the sun crosses 2 degrees above the horizon today
  let min = tarde ? 720 : 240
  while (min < 1440 && (solEn(fechaDe(min)).alto > 2) === tarde) min += 5
  return min
}
const MOMENTOS = { amanecer: () => cruce(false), mediodia: () => 750, atardecer: () => cruce(true), noche: () => 1290 }

const barra = document.querySelector('#minutos'), salida = document.querySelector('#reloj'), botones = [...document.querySelectorAll('#momentos button')]
const letra = min => String(min / 60 | 0).padStart(2, '0') + ':' + String(min % 60).padStart(2, '0')
let momento = 'ahora', pedido = 0
function poner(min, cual) {
  elegido = min
  momento = cual
  pedido ||= requestAnimationFrame(() => {
    pedido = 0
    ambiente = ambienteDe(elegido ?? minutosAhora())
    barra.value = ambiente.min
    salida.textContent = letra(ambiente.min)
    barra.setAttribute('aria-valuetext', salida.textContent)
    for (const b of botones) b.setAttribute('aria-pressed', b.dataset.momento === momento)
    for (const f of oyentes) f(ambiente)
  })
}
const irAl = cual => poner(cual === 'ahora' ? null : MOMENTOS[cual](), cual)
barra.oninput = () => poner(+barra.value, '')
for (const b of botones) b.onclick = () => irAl(b.dataset.momento)
poner(null, 'ahora')
setInterval(() => { if (elegido === null && !document.hidden) poner(null, 'ahora') }, 60000)
document.addEventListener('visibilitychange', () => { if (elegido === null && !document.hidden) poner(null, 'ahora') })

// the button on the map goes to the next moment, for when the panel is hidden
export const siguienteMomento = () => {
  const orden = ['ahora', ...Object.keys(MOMENTOS)]
  irAl(orden[(orden.indexOf(momento) + 1) % orden.length])
  return i18n.t('time_' + momento)
}

// ---------- sky of the map ----------
const hex = c => '#' + c.map(v => Math.round(Math.min(1, Math.max(0, v)) * 255).toString(16).padStart(2, '0')).join('')
export const cieloDe = a => ({
  'sky-color': hex(a.cenit), 'horizon-color': hex(a.horizonte),
  // the haze lies on the ground, which is tinted afterwards
  'fog-color': hex(a.bruma.map((v, i) => v / a.suelo[i])),
  'sky-horizon-blend': .6, 'horizon-fog-blend': .6, 'fog-ground-blend': .85,
})

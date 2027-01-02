// What a visit on a phone needs: the city comes back when the phone takes its graphics away, Back closes what is open,
// and a still view draws half as much. This city's version of a file proposed for México 3D: https://github.com/CoyStan/mexico-3d/pull/50
const visita = (() => {
  const CLAVE = 'morelos-visita', PAUSA = 5 * 60e3
  const leer = () => { try { return JSON.parse(sessionStorage.getItem(CLAVE)) ?? {} } catch { return {} } }
  const anotar = nota => { try { sessionStorage.setItem(CLAVE, JSON.stringify(nota)); return leer().cuando === nota.cuando } catch { return false } }

  // ---------- graphics ----------
  // A phone short on memory takes them away, mostly when someone changes apps. The map comes back by itself, but the
  // city doesn't, so the page opens again where it was. `vista` is that place, for one time only.
  const { cuando, vista } = leer()
  if (vista) anotar({ cuando })
  const vigilar = (lienzo, guardar) => {
    let perdido = false
    const abrir = () => {
      // nobody is looking: the phone could take them away again
      if (!perdido || document.hidden) return
      perdido = false
      // twice in five minutes means there is no memory for it, and opening it without asking would never end
      const otra = Date.now() - leer().cuando < PAUSA, guardada = anotar({ cuando: Date.now(), vista: guardar() })
      if (!otra && guardada) return location.reload()
      const pausa = document.querySelector('#pausa')
      pausa.hidden = false
      pausa.querySelector('button').onclick = () => location.reload()
      pausa.querySelector('button').focus()
    }
    lienzo.addEventListener('webglcontextlost', e => { e.preventDefault(); perdido = true; abrir() })
    document.addEventListener('visibilitychange', abrir)
  }

  // ---------- Back ----------
  // What is open, from the first thing to the last, and how many steps it has in the history.
  const abiertos = []
  let pasos = 0, llegada = null, pendiente = false
  const acomodar = () => {
    pendiente = false
    if (llegada !== null) return
    // each step remembers how many things stay open when coming back to it
    for (; pasos < abiertos.length; pasos++) { history.replaceState({ ...history.state, abiertos: pasos }, ''); history.pushState(null, '') }
    if (pasos > abiertos.length) { llegada = abiertos.length; history.go(llegada - pasos) }
  }
  addEventListener('popstate', ({ state }) => {
    // steps taken from here. Something else may have opened meanwhile
    if (llegada !== null) { pasos = llegada; llegada = null; return acomodar() }
    // a step that remembers nothing is a link of the page
    const quedan = state?.abiertos ?? abiertos.length
    if (abiertos.length <= quedan) return
    pasos = quedan
    for (const cerrar of abiertos.splice(quedan).reverse()) cerrar()
  })
  // `cerrar` hides something. Call what this gives back with true when it shows and with false when it hides, however
  // that happened. Repeating it does nothing, and what changes at the same moment counts together.
  const atras = cerrar => si => {
    const lugar = abiertos.indexOf(cerrar)
    if (si === lugar >= 0) return
    if (si) abiertos.push(cerrar)
    else abiertos.splice(lugar, 1)
    if (!pendiente) queueMicrotask(acomodar)
    pendiente = true
  }

  // ---------- a still view ----------
  // maplibre asks for one more frame after each one while its labels wait for their place, so the traffic, at 30 frames
  // per second, was drawn at almost 60. While the view moves nothing changes.
  const calmar = map => {
    const pintar = map.triggerRepaint.bind(map)
    let pintado = -Infinity, movido = -Infinity, espera = 0
    map.on('render', () => { pintado = document.timeline?.currentTime ?? performance.now() })
    map.on('move', () => { movido = performance.now() })
    map.triggerRepaint = () => {
      const ahora = performance.now(), falta = pintado + 28 - ahora
      if (falta <= 0 || map.isMoving() || ahora - movido < 200) return pintar()
      espera ||= setTimeout(() => { espera = 0; pintar() }, falta)
    }
  }
  return { vista, vigilar, atras, calmar }
})()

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
  // Each open thing has a step in the history, from the first one to the last.
  const abiertos = []
  let pasos = 0, saliendo = 0
  // the page was loaded again and nothing is open, but the history remembers
  if (history.state?.abiertos) history.replaceState({ ...history.state, abiertos: 0 }, '')
  addEventListener('popstate', ({ state }) => {
    if (saliendo) { saliendo = 0; return }
    // more steps than there were: someone followed a link
    if (!abiertos.length || history.length > pasos) return
    while (abiertos.length > (state?.abiertos ?? 0)) abiertos.pop()()
  })
  // `cerrar` hides something. Call what this gives back with true when it shows and with false when it hides, however
  // that happened. Repeating it does nothing.
  const atras = cerrar => si => {
    const lugar = abiertos.indexOf(cerrar)
    if (si && lugar < 0) {
      abiertos.push(cerrar)
      history.pushState({ ...history.state, abiertos: abiertos.length }, '')
      pasos = history.length
    }
    if (si || lugar < 0) return
    abiertos.splice(lugar, 1)
    // several things can close at once: their steps go together
    if (!saliendo++) queueMicrotask(() => history.go(-saliendo))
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

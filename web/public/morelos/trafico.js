// Simulated traffic: each car drives along the real street network, chooses a street at every junction,
// respects one-way streets and goes over the bridges. Cars come and go only where nobody is looking.
const VEL = [4, 6, 9, 10.5, 12.5, 16] // metres per second by rank of street
const CERCA = 650, LEJOS = 950, LARGO = 4.6

// height of a point of a street: on the ground, unless that stretch goes over a bridge or a ramp
export function rasante({ suelo, cubiertas }) {
  return (t, k, a, b, x, z, y) => {
    // k: number of the stretch inside its tile, from a to b; y: height along the straight line between them
    t.altos ??= new Int8Array(t.rutas.pts.length / 3)
    if (!t.altos[k]) {
      t.altos[k] = 1
      const n = Math.ceil(Math.hypot(b[0] - a[0], b[2] - a[2]) / 12) + 1
      for (let i = 0; i < n; i++) {
        const f = (i + 0.5) / n, h = a[1] + (b[1] - a[1]) * f
        if (cubiertas(a[0] + (b[0] - a[0]) * f, a[2] + (b[2] - a[2]) * f).some(q => Math.abs(q[0] - h) < 1.5)) { t.altos[k] = 2; break }
      }
    }
    return t.altos[k] === 2 ? y : suelo(x, z) ?? y
  }
}

export function crearTrafico({ THREE, teselas, altura, suelo, mirar, max, escena, material, geometria }) {
  const malla = new THREE.InstancedMesh(geometria, material, max)
  malla.frustumCulled = false
  malla.count = 0
  escena.add(malla)
  const PINTURA = ['#b8303a', '#f2f2f0', '#f2f2f0', '#2f4f7f', '#3a3d40', '#d9dcdf', '#8a8f94'].map(c => new THREE.Color(c)), aux = new THREE.Object3D()
  aux.rotation.order = 'YZX'
  malla.setColorAt(0, PINTURA[0]) // the shader depends on having colours: from the start, so it is ready before the first car
  let autos = [], serie = 0, nodos = new Map(), bordes = [], firma = '', ultimo = null, nuevas = new Map()

  // ---------- network: ends that share a place are one junction ----------
  const U = 2 ** 13, clave = (x, y) => Math.round(x * U) + ',' + Math.round(y * U)
  const entero = v => Math.abs(v - Math.round(v)) < 1e-7
  function enlazar() {
    const f = [...teselas.keys()].sort().join()
    if (f === firma) return false
    firma = f
    nodos = new Map(); bordes = []
    const ahora = performance.now()
    for (const k of nuevas.keys()) if (!teselas.has(k)) nuevas.delete(k)
    for (const [k, t] of teselas) {
      if (!nuevas.has(k)) nuevas.set(k, ahora)
      const { punta, ini } = t.rutas
      for (let i = 0; i < ini.length - 1; i++) for (const fin of [0, 1]) {
        const x = punta[i * 4 + fin * 2], y = punta[i * 4 + fin * 2 + 1], e = { t, i, fin }
        if (entero(x) || entero(y)) { bordes.push({ x, y, e }); continue }
        const c = clave(x, y)
        nodos.get(c)?.push(e) ?? nodos.set(c, [e])
      }
    }
    return true
  }
  // where a street crosses the edge of a tile, its other half is in the next one
  const salidas = ({ t, i }, fin) => {
    const { punta } = t.rutas, x = punta[i * 4 + fin * 2], y = punta[i * 4 + fin * 2 + 1]
    if (entero(x) || entero(y)) return bordes.filter(b => b.e.t !== t && Math.abs(b.x - x) + Math.abs(b.y - y) < 4 / U).map(b => b.e)
    return nodos.get(clave(x, y)) ?? []
  }

  // ---------- one street, walked in one direction ----------
  function tramo(t, i, sentido) {
    const { pts, ini, dato } = t.rutas, n = ini[i + 1] - ini[i], w = dato[i * 4], carriles = dato[i * 4 + 1], uno = dato[i * 4 + 2], r = dato[i * 4 + 3]
    const v = [], largo = [0]
    for (let k = 0; k < n; k++) {
      const j = (ini[i] + (sentido > 0 ? k : n - 1 - k)) * 3, p = [pts[j] * t.escala + t.grupo.position.x, pts[j + 1], pts[j + 2] * t.escala + t.grupo.position.z]
      if (k) largo.push(largo[k - 1] + Math.hypot(p[0] - v[k - 1][0], p[2] - v[k - 1][2]))
      v.push(p)
    }
    const rumbo = (a, b) => Math.atan2(b[2] - a[2], b[0] - a[0])
    return { t, i, sentido, w, carriles, uno, r, v, largo, total: largo[n - 1], entra: rumbo(v[0], v[1]), sale: rumbo(v[n - 2], v[n - 1]) }
  }
  const carrilDe = (q, azar) => {
    const L = q.uno ? q.carriles : Math.max(1, q.carriles >> 1), c = Math.floor(azar * L) + 0.5
    return q.uno ? (c - L / 2) * (q.w - 0.8) / L : c * (q.w / 2 - 0.3) / L
  }
  const gira = (a, b) => Math.abs(((b - a + Math.PI * 3) % (Math.PI * 2)) - Math.PI)
  function siguiente(a) {
    const q = a.q, op = []
    for (const e of salidas(q, q.sentido > 0 ? 1 : 0)) {
      if (e.t === q.t && e.i === q.i) continue
      const uno = e.t.rutas.dato[e.i * 4 + 2]
      if (uno && e.fin === 1) continue
      const s = tramo(e.t, e.i, e.fin ? -1 : 1), g = gira(q.sale, s.entra)
      if (g > 2.5 || s.total < 0.5) continue
      // mostly straight ahead, and rarely into a street without exit
      op.push([Math.exp(-g * 1.6) * (1 + s.r * 0.7) * (salidas(s, s.sentido > 0 ? 1 : 0).length > 1 || s.total > 150 ? 1 : 0.15), s, g])
    }
    if (op.length) {
      let r = Math.random() * op.reduce((s, o) => s + o[0], 0)
      const [, s, g] = op.find(o => (r -= o[0]) <= 0) ?? op[0]
      return { q: s, giro: g }
    }
    return q.uno ? null : { q: tramo(q.t, q.i, -q.sentido), giro: Math.PI }
  }

  // ---------- where a car is ----------
  const blanco = (q, s, carril) => {
    let i = 1
    while (i < q.v.length - 1 && q.largo[i] < s) i++
    const a = q.v[i - 1], b = q.v[i], L = q.largo[i] - q.largo[i - 1] || 1, k = Math.min(1, Math.max(0, (s - q.largo[i - 1]) / L)), dx = (b[0] - a[0]) / L, dz = (b[2] - a[2]) / L
    const x = a[0] + (b[0] - a[0]) * k - dz * carril, z = a[2] + (b[2] - a[2]) * k + dx * carril, recta = a[1] + (b[1] - a[1]) * k
    // stretches are numbered in the direction the street is stored
    const { ini } = q.t.rutas, tr = q.sentido > 0 ? ini[q.i] + i - 1 : ini[q.i + 1] - 1 - i, y = altura(q.t, tr, a, b, x, z, recta)
    const sube = q.t.altos[tr] === 2 ? (b[1] - a[1]) / L : ((suelo(x + dx * 2, z + dz * 2) ?? y) - (suelo(x - dx * 2, z - dz * 2) ?? y)) / 4
    return [x, y, z, dx, dz, sube]
  }
  const nacer = (q, s) => {
    const azar = Math.random(), carril = carrilDe(q, azar), [x, y, z, dx, dz, sube] = blanco(q, s, carril)
    return { id: serie++, q, s, azar, carril, sig: undefined, v: VEL[q.r] * 0.8, genio: 0.85 + Math.random() * 0.3, x, y, z, ax: x - dx * LARGO, az: z - dz * LARGO, sube, crece: 0, espera: 0, va: null }
  }

  // ---------- who is on the road ----------
  let sorteo = [], suma = 0
  function poblar(cx, cz) {
    const cambio = enlazar()
    const ahora = performance.now(), salto = !ultimo || Math.hypot(ultimo[0] - cx, ultimo[1] - cz) > 400
    ultimo = [cx, cz]
    autos = autos.filter(a => a.va === null || a.crece > 0).filter(a => {
      const viva = teselas.get(a.q.t.clave) === a.q.t, d = Math.hypot(a.x - cx, a.z - cz)
      return viva && (d < LEJOS || (mirar(a.x, a.y, a.z) && d < LEJOS * 3))
    })
    // with new streets around, the cars nobody sees are dealt out again over all of them
    if (cambio || salto) autos = autos.filter(a => mirar(a.x, a.y, a.z))
    if (autos.length >= max) return
    sorteo = []; suma = 0
    let metros = 0
    for (const [k, t] of teselas) {
      const { ini, pts, dato } = t.rutas
      for (let i = 0; i < ini.length - 1; i++) {
        const a = ini[i] * 3, b = (ini[i + 1] - 1) * 3, x = (pts[a] + pts[b]) / 2 * t.escala + t.grupo.position.x, z = (pts[a + 2] + pts[b + 2]) / 2 * t.escala + t.grupo.position.z
        const d = Math.hypot(x - cx, z - cz), L = Math.hypot(pts[a] - pts[b], pts[a + 2] - pts[b + 2])
        if (d > CERCA || L < 12) continue
        metros += L
        sorteo.push([suma += L * [0.2, 1, 3, 4, 5, 5][dato[i * 4 + 3]], t, i, k])
      }
    }
    const falta = Math.min(max, metros / 40 | 0) - autos.length
    if (falta <= 0) return
    for (let n = 0, puestos = 0; n < falta * 3 && puestos < falta; n++) {
      const r = Math.random() * suma
      let lo = 0, hi = sorteo.length - 1
      while (lo < hi) { const m = (lo + hi) >> 1; if (sorteo[m][0] < r) lo = m + 1; else hi = m }
      const [, t, i, k] = sorteo[lo], q = tramo(t, i, t.rutas.dato[i * 4 + 2] || Math.random() < 0.5 ? 1 : -1), a = nacer(q, Math.random() * q.total)
      // in sight, only together with the streets themselves: a tile that just arrived or a jump of the camera
      if (!(salto || ahora - nuevas.get(k) < 1500) && mirar(a.x, a.y, a.z)) continue
      if (autos.some(o => Math.abs(o.x - a.x) + Math.abs(o.z - a.z) < 10)) continue
      autos.push(a); puestos++
    }
  }

  // ---------- driving ----------
  const peaton = { pos: null }
  function circular(dt) {
    if (dt) for (const a of autos) {
      const q = a.q, resta = q.total - a.s
      if (a.sig === undefined) a.sig = siguiente(a)
      let meta = VEL[q.r] * a.genio
      const giro = a.sig ? a.sig.giro : 0
      if (giro > 0.5) meta = Math.min(meta, (giro > 2.5 ? 2 : 3.6) + Math.max(0, resta - 5) * 0.45)
      // keep the distance with whoever is ahead
      const hx = a.x - a.ax, hz = a.z - a.az, h = Math.hypot(hx, hz) || 1, ux = hx / h, uz = hz / h
      let libre = Infinity
      for (const o of autos) {
        if (o === a) continue
        const dx = o.x - a.x, dz = o.z - a.z
        if (Math.abs(dx) > 16 || Math.abs(dz) > 16 || Math.abs(o.y - a.y) > 3) continue
        const f = dx * ux + dz * uz
        if (f < 0.3 || Math.abs(dz * ux - dx * uz) > 1.5) continue
        const mismo = (o.x - o.ax) * ux + (o.z - o.az) * uz > 1.5
        if (mismo || o.id < a.id) libre = Math.min(libre, f - LARGO - 1.5)
      }
      if (peaton.pos) { const dx = peaton.pos.x - a.x, dz = peaton.pos.z - a.z, f = dx * ux + dz * uz; if (f > -1 && f < 14 && Math.abs(dz * ux - dx * uz) < 1.8 && Math.abs((peaton.pos.y ?? a.y) - a.y) < 3) libre = Math.min(libre, f - 3) }
      if (libre < 12) meta = Math.min(meta, Math.max(0, libre) * 0.8)
      // nobody waits forever at a junction
      a.espera = a.v < 0.3 ? a.espera + dt : 0
      if (a.espera > 4 && !(peaton.pos && libre < 8 && Math.hypot(peaton.pos.x - a.x, peaton.pos.z - a.z) < 14)) meta = Math.max(meta, 2.5)
      if (a.espera > 6) a.espera = 0
      a.v += Math.max(-9 * dt, Math.min(3 * dt, meta - a.v))
      a.s += Math.max(0, a.v) * dt
      while (a.va === null && a.s >= a.q.total) {
        if (!a.sig) { a.va = 1; a.s = a.q.total; break } // the known network ends here
        a.s -= a.q.total
        a.q = a.sig.q
        a.carril = carrilDe(a.q, a.azar)
        a.sig = siguiente(a)
      }
      a.crece = a.va === null ? Math.min(1, a.crece + dt * 2.5) : Math.max(0, a.crece - dt * 2.5)
      // the nose follows the lane and the rest of the car is towed, so turns come out round
      const [bx, by, bz, , , sube] = blanco(a.q, a.s, a.carril), k = Math.min(1, dt * (2 + a.v * 0.5)), paso = a.v * dt
      const dx = bx - a.x, dz = bz - a.z, d = Math.hypot(dx, dz), avanza = Math.min(1, Math.max(k, d ? paso / d : 1), d ? (a.v * 1.5 + 0.5) * dt / d : 1)
      a.x += dx * avanza; a.z += dz * avanza
      a.y += (by - a.y) * Math.min(1, Math.max(k * 2, avanza))
      a.sube += (sube - a.sube) * k
      const tx = a.ax - a.x, tz = a.az - a.z, L = Math.hypot(tx, tz) || 1
      a.ax = a.x + tx / L * LARGO; a.az = a.z + tz / L * LARGO
    }
    autos.forEach((a, n) => {
      const dx = (a.x - a.ax) / LARGO, dz = (a.z - a.az) / LARGO
      aux.position.set(a.x - dx * LARGO * 0.45, a.y - a.sube * LARGO * 0.45 + 0.05, a.z - dz * LARGO * 0.45)
      aux.rotation.set(0, Math.atan2(-dz, dx), Math.atan(a.sube))
      aux.scale.setScalar(Math.max(0.001, a.crece))
      aux.updateMatrix()
      malla.setMatrixAt(n, aux.matrix)
      malla.setColorAt(n, PINTURA[a.id * 5 % PINTURA.length])
    })
    malla.count = autos.length
    malla.instanceMatrix.needsUpdate = true
    if (malla.instanceColor) malla.instanceColor.needsUpdate = true
  }
  return { malla, poblar, circular, peaton, vaciar: () => { autos = []; ultimo = null }, get autos() { return autos } }
}

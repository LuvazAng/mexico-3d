// Small architecture kit: every solid is made of triangles tagged with a material panel.
// Local frame: metres, +X east, +Y up, +Z south. Vertices at y = 0 are the ground line.
import earcut from 'earcut'
import { readFileSync } from 'node:fs'

const lejos = id => JSON.parse(readFileSync(new URL(`../estatuas/lejos/${id}.json`, import.meta.url)))

const area2 = p => p.reduce((s, [x, z], i) => { const [a, b] = p[(i + 1) % p.length]; return s + x * b - a * z }, 0)

export class Modelo {
  constructor(fino, base = false) {
    this.fino = fino // true: lod1, false: lod0
    // base: masses only. Columns, openings, statues, cornices... are listed in `partes` and Blender
    // builds them in detail (see detallar.py)
    this.base = base
    this.partes = []
    this.tris = new Map()
    this.pila = [p => p]
  }

  // run fn with everything rotated (radians, seen from above, x towards z) and moved
  en(x, y, z, giro, fn) {
    const c = Math.cos(giro), s = Math.sin(giro), antes = this.pila.at(-1)
    this.pila.push(([a, b, d]) => antes([x + a * c - d * s, y + b, z + a * s + d * c]))
    fn()
    this.pila.pop()
  }

  // list a part with the place and the directions of its own axes; true when Blender will draw it
  parte(t, datos) {
    if (!this.base) return false
    const f = this.pila.at(-1), o = f([0, 0, 0]), eje = p => f(p).map((v, i) => v - o[i])
    this.partes.push({ t, o, x: eje([1, 0, 0]), z: eje([0, 0, 1]), ...datos })
    return true
  }

  // the same, for something that lies along a wall: x along it, z out of it
  parteMuro(t, [ax, az], [bx, bz], datos) {
    if (!this.base) return false
    this.en(ax, 0, az, Math.atan2(bz - az, bx - ax), () => this.parte(t, datos))
    return true
  }

  tri(panel, a, b, c, normales) {
    const f = this.pila.at(-1), p = [a, b, c].map(f)
    let ns
    if (normales) {
      const o = f([0, 0, 0])
      ns = normales.map(n => { const q = f(n); return q.map((v, i) => v - o[i]) })
    } else {
      const u = p[1].map((v, i) => v - p[0][i]), w = p[2].map((v, i) => v - p[0][i])
      const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]
      const l = Math.hypot(...n)
      if (l < 1e-7) return
      ns = Array(3).fill(n.map(v => v / l))
    }
    if (!this.tris.has(panel)) this.tris.set(panel, [])
    this.tris.get(panel).push(p.map((v, i) => [...v, ...ns[i]]))
  }

  quad(panel, a, b, c, d) {
    if (panel === 'teja') this.parte('teja', { p: [a, b, c, d] })
    this.tri(panel, a, b, c); this.tri(panel, a, c, d)
  }

  // flat polygon at height y, facing up (or down)
  losa(panel, puntos, y, huecos = [], abajo = false) {
    const anillos = [puntos, ...huecos], plano = anillos.flat()
    let n = 0
    const idx = earcut(plano.flat(), huecos.map((_, i) => (n += anillos[i].length)))
    for (let i = 0; i < idx.length; i += 3) {
      let t = [idx[i], idx[i + 1], idx[i + 2]].map(k => plano[k])
      if ((area2(t) > 0) !== abajo) t = [t[0], t[2], t[1]]
      this.tri(panel, ...t.map(([x, z]) => [x, y, z]))
    }
  }

  caja(panel, x0, y0, z0, x1, y1, z1, techo = panel) {
    this.prisma(panel, [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], y0, y1, { techo, base: y0 > 0 })
  }

  prisma(panel, puntos, y0, y1, { techo = panel, base = false, talud = 0, huecos = [] } = {}) {
    const p = area2(puntos) > 0 ? puntos : [...puntos].reverse()
    const arriba = talud ? encoger(p, talud) : p
    for (let i = 0; i < p.length; i++) {
      const j = (i + 1) % p.length
      this.quad(panel, [p[j][0], y0, p[j][1]], [p[i][0], y0, p[i][1]], [arriba[i][0], y1, arriba[i][1]], [arriba[j][0], y1, arriba[j][1]])
    }
    if (techo !== null) this.losa(techo, arriba, y1, huecos)
    if (base) this.losa(panel, p, y0, [], true)
  }

  // surface of revolution; profile is [[radius, y], ...] from bottom to top
  torno(panel, cx, cz, perfil, lados = 16, { facetado = false, fase = 0 } = {}) {
    if (panel === 'bronce' && this.campanas !== false && this.parte('campana', { x0: cx, z0: cz, y0: perfil[0][1], y1: perfil.at(-1)[1], r: Math.max(...perfil.map(p => p[0])) })) return
    if (this.base && !facetado && lados >= 10) lados = Math.max(lados, Math.min(48, Math.round(Math.max(...perfil.map(p => p[0])) * 14 + 12)))
    const paso = Math.PI * 2 / lados
    const normal = perfil.map((_, i) => {
      const a = perfil[Math.max(i - 1, 0)], b = perfil[Math.min(i + 1, perfil.length - 1)]
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
      return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l]
    })
    for (let i = 0; i < lados; i++) {
      const a0 = i * paso + fase, a1 = a0 + paso
      for (let k = 0; k < perfil.length - 1; k++) {
        const P = (q, a) => [cx + Math.cos(a) * perfil[q][0], perfil[q][1], cz + Math.sin(a) * perfil[q][0]]
        const N = (q, a) => [Math.cos(a) * normal[q][0], normal[q][1], Math.sin(a) * normal[q][0]]
        const v = [[k, a0], [k + 1, a0], [k + 1, a1], [k, a1]]
        const t = (x, y, z) => this.tri(panel, P(...v[x]), P(...v[y]), P(...v[z]), facetado ? null : [N(...v[x]), N(...v[y]), N(...v[z])])
        if (perfil[k + 1][0] > 1e-6) t(0, 1, 2)
        if (perfil[k][0] > 1e-6) t(0, 2, 3)
      }
    }
  }

  cupula(panel, cx, cz, y, r, alto, lados = 24, op) {
    const n = this.base ? 14 : this.fino ? 8 : 5
    this.parte('cupula', { panel, x0: cx, z0: cz, y, r, alto, facetado: !!op?.facetado })
    this.torno(panel, cx, cz, Array.from({ length: n + 1 }, (_, i) => {
      const a = i / n * Math.PI / 2
      return [i === n ? 0 : r * Math.cos(a), y + alto * Math.sin(a)]
    }), this.fino ? lados : Math.min(lados, 12), op)
  }

  columna(panel, cx, cz, y0, y1, r) {
    if (this.parte('columna', { panel, x0: cx, z0: cz, y0, y1, r })) return
    const b = Math.min((y1 - y0) * 0.08, r * 1.2), e = r * 1.35
    this.torno(panel, cx, cz, [[e, y0], [e, y0 + b], [r, y0 + b * 1.3], [r * 0.9, y1 - b * 1.3], [e, y1 - b], [e, y1]], this.fino ? 12 : 6)
  }

  // Vertical wall: seen from outside, A is on the left and B on the right.
  // ops: openings { u, v, w, h, t, d, f, m }: centre along the wall, sill, size, shape
  // (r rect, a round arch, g pointed arch, o circle), depth, fill panel (null = open), frame panel
  muro(panel, [ax, az], [bx, bz], y0, y1, ops = [], { perfil, grueso = 0, reverso = panel } = {}) {
    const L = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / L, dz = (bz - az) / L
    const P = (u, v, d = 0) => [ax + dx * u + dz * d, v, az + dz * u - dx * d] // d > 0 goes inside
    const contorno = perfil ?? [[0, y0], [L, y0], [L, y1], [0, y1]]
    const huecos = ops.map(o => forma({ ...o, v: Math.max(o.v, 0.02) + y0 }, this.fino))
    const cara = (d, invertir, pan) => {
      const anillos = [contorno, ...huecos], plano = anillos.flat()
      let n = 0
      const idx = earcut(plano.flat(), huecos.map((_, i) => (n += anillos[i].length)))
      for (let i = 0; i < idx.length; i += 3) {
        let t = [idx[i], idx[i + 1], idx[i + 2]].map(k => plano[k])
        if ((area2(t) > 0) === invertir) t = [t[0], t[2], t[1]]
        this.tri(pan, ...t.map(([u, v]) => P(u, v, d)))
      }
    }
    cara(0, false, panel)
    if (grueso) {
      cara(grueso, true, reverso)
      contorno.forEach((a, i) => {
        const b = contorno[(i + 1) % contorno.length]
        if (a[1] <= y0 && b[1] <= y0) return
        this.quad(panel, P(...b), P(...a), P(...a, grueso), P(...b, grueso))
      })
    }
    ops.forEach((o, k) => {
      if (this.base) this.parteMuro('vano', [ax, az], [bx, bz], { panel, u: o.u, v: Math.max(o.v, 0.02) + y0, w: o.w, h: o.h, forma: o.t ?? 'r', d: grueso || (o.d ?? 0.35), f: o.f === undefined ? 'vano' : o.f, m: o.m ?? null, g: o.g ?? 0.22, s: o.s ?? 0.09, reja: o.reja ?? null, piso: o.v <= 0.05, contorno: huecos[k], grueso })
      const h = huecos[k], d = grueso || (o.d ?? 0.35)
      h.forEach((a, i) => {
        const b = h[(i + 1) % h.length]
        this.quad(o.m ?? panel, P(...a), P(...b), P(...b, d), P(...a, d))
      })
      if (o.f !== null && !grueso) {
        const idx = earcut(h.flat())
        for (let i = 0; i < idx.length; i += 3) {
          let t = [h[idx[i]], h[idx[i + 1]], h[idx[i + 2]]]
          if (area2(t) < 0) t = [t[0], t[2], t[1]]
          this.tri(o.f ?? 'vano', ...t.map(([u, v]) => P(u, v, d)))
        }
      }
      if (o.m && !this.base) {
        const g = o.g ?? 0.22, s = o.s ?? 0.09
        const ext = forma({ ...o, w: o.w + g * 2, h: o.h + (o.v > 0.05 ? 2 * g : g), v: Math.max(o.v - (o.v > 0.05 ? g : 0), 0.02) + y0 }, this.fino)
        ext.forEach((a, i) => {
          const j = (i + 1) % ext.length, b = ext[j]
          this.quad(o.m, P(...a, -s), P(...b, -s), P(...h[j], -s), P(...h[i], -s))
          if (this.fino) this.quad(o.m, P(...a), P(...b), P(...b, -s), P(...a, -s))
          if (this.fino) this.quad(o.m, P(...h[j]), P(...h[i]), P(...h[i], -s), P(...h[j], -s))
        })
      }
      if (o.reja && this.fino && !this.base) {
        const n = Math.max(2, Math.round(o.w / 0.45)), t = 0.035, alto = o.t === 'a' ? o.h - o.w * 0.25 : o.h
        const barra = (u0, v0, u1, v1) => {
          const c = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]].map(([u, v]) => P(u, v + y0, d * 0.45))
          this.quad(o.reja, ...c)
        }
        for (let i = 1; i < n; i++) barra(o.u - o.w / 2 + o.w * i / n - t, o.v, o.u - o.w / 2 + o.w * i / n + t, o.v + alto)
        for (let v = 0.9; v < alto; v += 0.9) barra(o.u - o.w / 2, o.v + v - t, o.u + o.w / 2, o.v + v + t)
      }
    })
    return { L, P }
  }

  // solid box laid along a wall: u range, height range, and how far it sticks out
  tira(panel, [ax, az], [bx, bz], u0, u1, y0, y1, fuera, dentro = 0) {
    if (this.base && y1 - y0 < 0.75 && u1 - u0 > 2 && fuera >= 0.1 && fuera <= 1 && y1 - y0 > 0.12 && y0 > 0.5 && this.parteMuro('cornisa', [ax, az], [bx, bz], { panel, u0, u1, y0, y1, fuera, dentro })) return
    if (this.base && panel !== 'madera' && y1 - y0 > 2.4 && u1 - u0 < 1 && fuera >= 0.1 && fuera <= 0.5 && dentro === 0 && this.parteMuro('pilastra', [ax, az], [bx, bz], { panel, u0, u1, y0, y1, fuera })) return
    const L = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / L, dz = (bz - az) / L
    const q = (u, d) => [ax + dx * u - dz * d, az + dz * u + dx * d]
    this.prisma(panel, [q(u0, fuera), q(u1, fuera), q(u1, -dentro), q(u0, -dentro)], y0, y1, { base: y0 > 0 })
  }

  // coping that follows a curve given in wall coordinates (right to left)
  arquivolta(panel, [ax, az], [bx, bz], curva, alto, fuera, dentro) {
    const L = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / L, dz = (bz - az) / L
    const P = ([u, v], d, y = 0) => [ax + dx * u - dz * d, v + y, az + dz * u + dx * d]
    for (let i = 0; i < curva.length - 1; i++) {
      const [a, b] = [curva[i], curva[i + 1]]
      this.quad(panel, P(b, fuera), P(a, fuera), P(a, fuera, alto), P(b, fuera, alto))
      this.quad(panel, P(b, fuera, alto), P(a, fuera, alto), P(a, -dentro, alto), P(b, -dentro, alto))
      this.quad(panel, P(a, -dentro), P(b, -dentro), P(b, -dentro, alto), P(a, -dentro, alto))
      this.quad(panel, P(a, fuera), P(b, fuera), P(b, -dentro), P(a, -dentro))
    }
  }

  // pointed battlements on top of a wall
  almenas(panel, a, b, y, { paso = 1.6, w = 0.7, h = 0.9, g = 0.45, punta = 0.4 } = {}) {
    if (this.parteMuro('almenas', a, b, { panel, L: Math.hypot(b[0] - a[0], b[1] - a[1]), y, paso, w, h, g, punta })) return
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / paso))
    const dx = (b[0] - a[0]) / L, dz = (b[1] - a[1]) / L
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) * L / n
      this.en(a[0] + dx * u, y, a[1] + dz * u, Math.atan2(dz, dx), () => {
        const c = [[-w / 2, 0], [w / 2, 0], [w / 2, g], [-w / 2, g]]
        this.prisma(panel, c, 0, h - punta, { techo: null })
        this.piramide(panel, c, h - punta, h)
      })
    }
  }

  piramide(panel, puntos, y0, y1, cima) {
    const p = area2(puntos) > 0 ? puntos : [...puntos].reverse()
    const c = cima ?? [p.reduce((s, q) => s + q[0], 0) / p.length, p.reduce((s, q) => s + q[1], 0) / p.length]
    p.forEach((a, i) => { const b = p[(i + 1) % p.length]; this.tri(panel, [b[0], y0, b[1]], [a[0], y0, a[1]], [c[0], y1, c[1]]) })
  }

  // Building on a footprint listed clockwise (north up). Openings use the edge index and run
  // left to right as seen from the street. walls with openings per edge, parapet, roof and courtyards
  edificio(panel, puntos, alto, { techo = 'azotea', pretil = 0.7, patios = [], vanos = {}, y0 = 0 } = {}) {
    if (area2(puntos) < 0) throw new Error('footprint must be clockwise')
    const p = puntos, yt = alto - pretil
    p.forEach((a, i) => this.muro(panel, p[(i + 1) % p.length], a, y0, alto, vanos[i] ?? []))
    const dentro = encoger(p, 0.35)
    p.forEach((a, i) => {
      const j = (i + 1) % p.length
      this.quad(panel, [p[j][0], alto, p[j][1]], [a[0], alto, a[1]], [dentro[i][0], alto, dentro[i][1]], [dentro[j][0], alto, dentro[j][1]])
      this.quad(panel, [dentro[i][0], yt, dentro[i][1]], [dentro[j][0], yt, dentro[j][1]], [dentro[j][0], alto, dentro[j][1]], [dentro[i][0], alto, dentro[i][1]])
    })
    const hs = patios.map(h => (area2(h) > 0 ? h : [...h].reverse()))
    this.losa(techo, dentro, yt, hs)
    for (const h of hs) h.forEach((a, i) => this.muro(panel, a, h[(i + 1) % h.length], y0, yt, vanosPatio(a, h[(i + 1) % h.length], yt)))
    for (const h of hs) this.losa('cantera-gris', h, y0 + 0.1)
    return p
  }

  // horizontal bar set: railing between two points
  baranda(panel, a, b, y, alto = 1, paso = 0.35) {
    if (this.parteMuro('baranda', a, b, { panel, L: Math.hypot(b[0] - a[0], b[1] - a[1]), y, alto, paso })) return
    const L = Math.hypot(b[0] - a[0], b[1] - a[1])
    this.tira(panel, a, b, 0, L, y + alto - 0.07, y + alto, 0.03, 0.03)
    if (!this.fino) { this.tira(panel, a, b, 0, L, y + 0.4, y + 0.5, 0.02, 0.02); return }
    this.tira(panel, a, b, 0, L, y + 0.08, y + 0.13, 0.02, 0.02)
    for (let u = paso / 2; u < L; u += paso) this.tira(panel, a, b, u - 0.02, u + 0.02, y, y + alto, 0.02, 0.02)
  }

  cruz(panel, x, y, z, h, giro = 0) {
    if (this.base) { this.en(x, y, z, giro, () => this.parte('cruz', { panel, h })); return }
    const t = h * 0.05
    this.en(x, y, z, giro, () => {
      this.caja(panel, -t, 0.001, -t, t, h, t)
      this.caja(panel, -h * 0.3, h * 0.6, -t, h * 0.3, h * 0.7, t)
    })
  }

  // standing figure, facing +Z before the turn
  figura(panel, x, y, z, h, giro = 0, cabeza = panel) {
    if (this.base) { this.en(x, y, z, giro, () => this.parte('figura', { panel, cabeza, h })); return }
    const l = this.fino ? 10 : 6
    this.en(x, y, z, giro, () => {
      this.torno(panel, 0, 0, [[h * 0.15, 0.001], [h * 0.13, h * 0.3], [h * 0.1, h * 0.55], [h * 0.14, h * 0.78], [h * 0.11, h * 0.83], [h * 0.035, h * 0.86], [0, h * 0.87]], l)
      this.torno(cabeza, 0, h * 0.01, [[0, h * 0.85], [h * 0.055, h * 0.88], [h * 0.065, h * 0.93], [h * 0.04, h * 0.985], [0, h]], l)
      this.en(-h * 0.13, 0, 0, 0, () => this.torno(panel, 0, 0, [[0, h * 0.42], [h * 0.035, h * 0.45], [h * 0.05, h * 0.79], [0, h * 0.82]], 6))
      this.en(h * 0.13, 0, h * 0.05, 0, () => this.torno(panel, 0, 0, [[0, h * 0.5], [h * 0.035, h * 0.52], [h * 0.05, h * 0.79], [0, h * 0.82]], 6))
    })
  }

  // a sculpt of scripts/estatuas: the light version here, the detailed one in Blender
  escultura(id, panel, x, y, z, escala, giro = 0) {
    this.en(x, y, z, giro, () => {
      if (this.parte('escultura', { id, panel, escala })) return
      const { v, t } = lejos(id), P = i => [v[i * 3], v[i * 3 + 1], v[i * 3 + 2]].map(q => q / 1000 * escala), N = new Map()
      const cara = i => { const [a, b, c] = [0, 1, 2].map(k => P(t[i + k])), u = b.map((q, k) => q - a[k]), w = c.map((q, k) => q - a[k]); return [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]] }
      for (let i = 0; i < t.length; i += 3) { const n = cara(i); for (let k = 0; k < 3; k++) { const s = N.get(t[i + k]) ?? [0, 0, 0]; N.set(t[i + k], s.map((q, j) => q + n[j])) } }
      for (let i = 0; i < t.length; i += 3) this.tri(panel, ...[0, 1, 2].map(k => P(t[i + k])), [0, 1, 2].map(k => { const n = N.get(t[i + k]), l = Math.hypot(...n) || 1; return n.map(q => q / l) }))
    })
  }

  // flight of steps climbing towards -d from the front edge a-b
  escalera(panel, a, b, y0, y1, fondo) {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(2, Math.round((y1 - y0) / (this.base ? 0.17 : this.fino ? 0.28 : 0.6)))
    for (let i = 0; i < n; i++) this.tira(panel, a, b, 0, L, y0, y0 + (y1 - y0) * (i + 1) / n, -fondo * i / n, fondo)
  }
}

const vanosPatio = (a, b, alto) => {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.floor(L / 3.4), ops = []
  for (let piso = 0; piso * 4.2 + 3.4 < alto; piso++) {
    for (let i = 0; i < n; i++) ops.push({ u: (i + 0.5) * L / n, v: piso * 4.2 + 0.05, w: 2.3, h: 3, t: 'a', d: 1.2 })
  }
  return ops
}

function forma({ u, v, w, h, t = 'r' }, fino) {
  const a = w / 2, n = fino ? 14 : 6
  if (t === 'o') return Array.from({ length: n * 2 }, (_, i) => { const q = i / n * Math.PI; return [u + a * Math.cos(q), v + h / 2 + h / 2 * Math.sin(q)] })
  if (t === 'a') return [[u - a, v], [u + a, v], ...Array.from({ length: n + 1 }, (_, i) => { const q = i / n * Math.PI; return [u + a * Math.cos(q), v + h - a + a * Math.sin(q)] })]
  if (t === 'g') {
    // pointed arch: two arcs of radius w
    const y = v + h - w * 0.866, m = n / 2
    const der = Array.from({ length: m + 1 }, (_, i) => { const q = i / m * Math.PI / 3; return [u - a + w * Math.cos(q), y + w * Math.sin(q)] })
    return [[u - a, v], [u + a, v], ...der, ...der.slice(0, -1).reverse().map(([x, q]) => [2 * u - x, q])]
  }
  return [[u - a, v], [u + a, v], [u + a, v + h], [u - a, v + h]]
}

export function encoger(p, d) {
  const s = area2(p) > 0 ? 1 : -1
  return p.map((q, i) => {
    const a = p[(i + p.length - 1) % p.length], b = p[(i + 1) % p.length]
    const u = [q[0] - a[0], q[1] - a[1]], w = [b[0] - q[0], b[1] - q[1]]
    const lu = Math.hypot(...u), lw = Math.hypot(...w)
    const n1 = [-u[1] / lu * s, u[0] / lu * s], n2 = [-w[1] / lw * s, w[0] / lw * s]
    const k = d / Math.max(0.3, 1 + n1[0] * n2[0] + n1[1] * n2[1])
    return [q[0] + (n1[0] + n2[0]) * k, q[1] + (n1[1] + n2[1]) * k]
  })
}

export const serie = (n, L, f) => Array.from({ length: n }, (_, i) => f((i + 0.5) * L / n, i)).flat()

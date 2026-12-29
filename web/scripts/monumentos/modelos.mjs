// Landmarks of the Cuernavaca city centre. Footprints: OpenStreetMap. Proportions, openings and
// colours were read from the Wikimedia Commons photographs listed in `fotos`; heights are estimates
// unless `alturaPublicada` is true.
import { serie } from './kit.mjs'

const rect = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]
const octagono = r => Array.from({ length: 8 }, (_, i) => { const q = (i + 0.5) * Math.PI / 4; return [r / Math.cos(Math.PI / 8) * Math.cos(q), r / Math.cos(Math.PI / 8) * Math.sin(q)] })
// rectangle with round ends: half length, half width
const estadio = (a, b, n) => [1, -1].flatMap(s => Array.from({ length: n + 1 }, (_, i) => { const q = -Math.PI / 2 + i / n * Math.PI; return [s * (a - b + b * Math.cos(q)), s * b * Math.sin(q)] }))
const largo = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1])

export const MODELOS = [
  {
    id: 'palacio-de-cortes', mira: 300, name: 'Palacio de Cortés', ref: [-99.233335, 18.921251],
    alturaPublicada: true, fuente: 'https://en.wikipedia.org/wiki/Palace_of_Cort%C3%A9s,_Cuernavaca',
    fotos: ['Cuernavaca Palacio Cortes.JPG', 'Palacio de Cortés Cuernavaca - 1.jpg', 'Palacio de Cortés Cuernavaca.jpg'],
    nota: 'Los 15 m corresponden a la torre cilíndrica; el cuerpo de 9.5 m sale de la proporción en fotografía.',
    limpia: [[[-20, -37], [20, -36], [20, -25], [18, -24], [18, 36], [-20, 36]]],
    hacer(m) {
      const S = 'mamposteria', C = 'cantera', H = 9.5
      const P = [[-17.5, -34], [19.2, -33.8], [19.4, -25.3], [9.8, -25.7], [9, -6], [5.8, -6], [5.8, 9], [8.4, 9], [7.3, 35.8], [-19.4, 34.8], [-18.5, 7.2], [-10.4, 7.3], [-10.4, -6.9], [-18, -6.9]]
      const puerta = u => ({ u, v: 0, w: 1.6, h: 2.9, f: 'madera', m: C }), ventana = (u, v = 5.7) => ({ u, v, w: 1.1, h: 1.5, m: C, reja: 'herreria' })
      const interior = L => [...serie(3, L, u => ({ u, v: 0, w: 1.3, h: 2.6, f: 'madera', m: C })), ...serie(3, L, u => ({ u, v: 4.9, w: 1.3, h: 2.5, f: 'madera', m: C }))]
      m.edificio(S, P, H, {
        pretil: 0.8, patios: [rect(-11, 16.7, 0.4, 27.9)],
        vanos: {
          0: serie(6, 36.7, u => ventana(u)), 2: [ventana(5)], 3: serie(3, 19.7, u => ventana(u)),
          5: interior(15), 7: serie(4, 26.8, u => ventana(u)), 8: serie(4, 26.7, u => ventana(u)),
          9: [puerta(5), puerta(13), ventana(5), ventana(13), ventana(21)], 11: interior(14.2),
          13: [puerta(4.5), puerta(12), puerta(20.5), ventana(12), ventana(21.5)],
        },
      })
      // two storey loggias: west (main front) and east (gallery with the Rivera murals)
      const logia = (a, b, fondo, n) => {
        const L = largo(a, b), paso = L / n, w = paso - 0.62
        for (const [v0, alto, v1] of [[0, 3.6, 4.7], [4.7, 3.7, H]]) {
          m.muro(S, a, b, v0, v1, serie(n, L, u => ({ u, v: v0 ? 0.9 : 0, w, h: alto - (v0 ? 0.9 : 0), t: 'a', f: null, m: C, g: 0.18 })), { grueso: 0.55 })
          for (let i = 0; i <= n; i++) {
            const t = i / n
            m.columna(C, a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, v0 + 0.001, v0 + alto - w / 2, 0.27)
          }
        }
        m.tira(C, a, b, 0, L, 4.55, 4.85, 0.14, 0)
        m.tira(C, a, b, 0, L, 8.75, 8.95, 0.14, 0)
        m.tira('aplanado', a, b, 0, L, 4.5, 4.7, -0.55, fondo)
        m.tira('azotea', a, b, 0, L, 8.5, 8.7, -0.55, fondo)
        m.almenas(S, a, b, H)
      }
      logia([-13.9, -6.9], [-13.9, 7.25], 3.5, 4)
      logia([8.4, 9], [9, -6], 3, 4)
      P.forEach((a, i) => {
        const b = P[(i + 1) % P.length]
        if (![4, 5, 6, 10, 11, 12].includes(i)) m.almenas(S, a, b, H, { paso: 1.75, w: 0.75, h: 0.95 })
      })
      // corner tower with its clock drum
      const [x, z] = [-16.2, -34.6], n = m.fino ? 24 : 12
      m.torno(S, x, z, [[2.3, 0], [2.25, 10]], n)
      m.torno(C, x, z, [[2.3, 10], [2.55, 10.15], [2.55, 10.4], [1.9, 10.55]], n)
      m.torno('rojo', x, z, [[1.85, 10.5], [1.8, 13.6], [2.05, 13.7], [2.15, 14], [2.15, 14.3], [1.7, 14.3]], n)
      m.torno('rojo', x, z, [[1.72, 14.1], [0, 14.2]], n)
      for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; m.en(x + 1.95 * Math.cos(a), 14.3, z + 1.95 * Math.sin(a), a, () => { m.prisma('rojo', rect(-0.16, -0.25, 0.16, 0.25), 0, 0.4); m.piramide('rojo', rect(-0.16, -0.25, 0.16, 0.25), 0.4, 0.7) }) }
      for (let i = 0; i < 4; i++) m.en(x, 0, z, i * Math.PI / 2, () => {
        m.muro('blanco', [-0.75, 1.93], [0.75, 1.93], 11.3, 12.8, [], { perfil: circulo(0.75, 12.05, 0.72, 16) })
        m.caja('vano', -0.03, 12, 1.94, 0.03, 12.6, 1.96)
        m.caja('vano', -0.03, 12, 1.94, 0.4, 12.07, 1.96)
      })
      // east terrace
      m.prisma('mamposteria', rect(10, -25, 18, 34), 0, 1.4, { techo: 'cantera-gris' })
    },
  },
  {
    id: 'catedral-de-cuernavaca', mira: 305, name: 'Catedral de Cuernavaca', ref: [-99.2368, 18.9203],
    fotos: ['02564 COPIA CATEDRAL CUERNAVACA.jpg', 'Campanario de la catedral de Cuernavaca - panoramio.jpg', 'Catedral de Cuernavaca - panoramio.jpg', 'Impresionante arco de la Catedral de Cuernavaca - panoramio.jpg'],
    nota: 'Incluye la nave almenada, la torre del lado norte y la capilla abierta.',
    limpia: [[[-33, -3], [46.5, 0.5], [46, 20], [-26, 19], [-26, 26], [-56, 26], [-56, 13], [-33, 13]]],
    hacer(m) {
      const S = 'piedra-oscura', C = 'cantera', H = 15
      const P = [[-26.2, -0.7], [40, 1.1], [45.6, 6], [45.4, 14.5], [40, 19], [-26.9, 17]]
      m.edificio(S, P, H, { techo: 'azotea-gris', pretil: 0.9, vanos: {
        0: [{ u: 44, v: 0, w: 2.2, h: 4.6, t: 'a', f: 'madera', m: C, g: 0.5 }, ...serie(6, 66, u => ({ u, v: 8.6, w: 1.1, h: 2.6, t: 'a', f: 'vidrio', d: 0.7 }))],
        4: serie(6, 66, u => ({ u, v: 8.6, w: 1.1, h: 2.6, t: 'a', f: 'vidrio', d: 0.7 })),
      } })
      P.forEach((a, i) => { if (i < 5) m.almenas(S, a, P[i + 1], H, { paso: 1.5, w: 0.8, h: 1.25, g: 0.6, punta: 0.6 }) })
      // low barrel vault showing above the roof
      for (let i = 0, n = m.fino ? 10 : 6; i < n; i++) {
        const y = t => 14.1 + 1.5 * Math.sin(t / n * Math.PI), z = t => 2.6 + 12.6 * t / n
        m.quad('azotea-gris', [-24, y(i), z(i)], [-24, y(i + 1), z(i + 1)], [38, y(i + 1), z(i + 1) + 1.6], [38, y(i), z(i) + 1.6])
      }
      // buttresses on both sides
      for (let x = -17; x < 40; x += 9.3) {
        const zn = -0.45 + (x + 17) * 0.027, zs = 17.3 + (x + 17) * 0.03
        for (const [z0, z1] of [[zn - 2, zn + 0.2], [zs - 0.2, zs + 2]]) {
          m.prisma(S, rect(x - 0.8, z0, x + 0.8, z1), 0, 10.5, { techo: null })
          m.piramide(S, rect(x - 0.8, z0, x + 0.8, z1), 10.5, 12.6, [x, z0 < 5 ? z1 - 0.2 : z0 + 0.2])
        }
      }
      // west front with its curved gable
      const F = [[-27.4, 4.2], [-27.4, 17.1]], w = 12.9
      const perfil = [[0, 0], [w, 0], [w, 15.4], [w - 1.6, 15.6], [w - 2.6, 16.8], [w - 4.2, 17.3], [w - 5, 18.4], [w / 2 + 0.6, 18.8], [w / 2 + 0.6, 19.6], [w / 2 - 0.6, 19.6], [w / 2 - 0.6, 18.8], [5, 18.4], [4.2, 17.3], [2.6, 16.8], [1.6, 15.6], [0, 15.4]]
      m.muro('aplanado', ...F, 0, H, [
        { u: w / 2, v: 0, w: 2.8, h: 5, t: 'a', f: 'madera', m: C, g: 0.7, s: 0.18, d: 0.4 },
        { u: w / 2, v: 9.6, w: 1.9, h: 2.9, f: 'vidrio', m: C, g: 0.35, d: 0.4 },
      ], { perfil })
      m.muro(S, [-26, 17.1], [-26, 4.2], 0, H, [], { perfil })
      m.tira(C, ...F, w / 2 - 2.6, w / 2 + 2.6, 6.2, 6.6, 0.3)
      m.prisma(C, [[-27.8, 8], [-27.2, 8], [-27.2, 8.7], [-27.8, 8.7]], 0, 6.2)
      m.prisma(C, [[-27.8, 12.6], [-27.2, 12.6], [-27.2, 13.3], [-27.8, 13.3]], 0, 6.2)
      m.cruz('herreria', -26.7, 19.6, 10.65, 1.4, Math.PI / 2)
      // bell tower
      m.en(-29.3, 0, 1.3, 0, () => {
        const s = 3.1
        m.edificio('ocre', rect(-s, -s, s, s), 7.4, { pretil: 0.1, vanos: Object.fromEntries([0, 1, 2, 3].map(i => [i, [{ u: s, v: 4, w: 0.45, h: 1.1 }]])) })
        m.prisma(C, rect(-s - 0.15, -s - 0.15, s + 0.15, s + 0.15), 7.3, 7.6, { base: true })
        m.edificio('cantera-gris', rect(-s, -s, s, s), 18.6, { y0: 7.6, pretil: 0.1, vanos: Object.fromEntries([0, 1, 2, 3].map(i => [i, [{ u: s, v: 2.5, w: 0.45, h: 1.1 }, { u: s, v: 7.4, w: 0.45, h: 1.1 }]])) })
        const cuerpo = (y0, r, alto, arcoW, arcoH, dobles) => {
          m.prisma('tezontle', rect(-r - 0.45, -r - 0.45, r + 0.45, r + 0.45), y0, y0 + 0.35, { base: true })
          for (let i = 0; i < 4; i++) m.en(0, y0 + 0.35, 0, i * Math.PI / 2, () => {
            m.muro('tezontle', [-r, r], [r, r], 0, alto, [{ u: r, v: 0.5, w: arcoW, h: arcoH, t: 'a', f: null, m: C, g: 0.16 }], { grueso: 0.7 })
            const xs = dobles ? [-r + 0.3, -r + 0.95, r - 0.95, r - 0.3] : [-r + 0.3, r - 0.3]
            for (const x of xs) m.columna('rosa', x, r + 0.16, 0.001, alto - 0.2, 0.17)
            m.caja('cantera', -r, alto * 0.86, r, r, alto * 0.9, r + 0.36)
          })
          m.torno('bronce', 0, 0, [[0.75, y0 + 1.5], [0.5, y0 + 2.1], [0.35, y0 + 2.7], [0, y0 + 2.8]], 12)
          const t = y0 + 0.35 + alto
          m.prisma('tezontle', rect(-r - 0.5, -r - 0.5, r + 0.5, r + 0.5), t, t + 0.4, { base: true })
          for (const x of [-1, 1]) for (const z of [-1, 1]) m.torno('tezontle', x * (r + 0.2), z * (r + 0.2), [[0.2, t + 0.4], [0.3, t + 0.75], [0.1, t + 1.05], [0.16, t + 1.25], [0, t + 1.5]], 6)
          return t + 0.4
        }
        let y = cuerpo(18.6, 2.75, 5.2, 1.5, 3.6, true)
        y = cuerpo(y, 2.05, 3.9, 1.15, 2.7, false)
        m.torno('tezontle', 0, 0, [[1.9, y], [1.9, y + 0.5], [1.65, y + 0.6]], 8, { facetado: true })
        m.cupula('rojo', 0, 0, y + 0.55, 1.65, 1.5, 16)
        m.torno('tezontle', 0, 0, [[0.55, y + 1.9], [0.5, y + 2.9], [0.65, y + 3], [0, y + 3.7]], 8)
        m.cruz('herreria', 0, y + 3.65, 0, 1.5, Math.PI / 2)
      })
      // small red dome over the chancel
      m.torno('blanco', 28, 11.3, [[2.7, 14], [2.7, 16]], 8, { facetado: true })
      m.cupula('rojo', 28, 11.3, 16, 2.75, 2.1, 16)
      m.torno('blanco', 28, 11.3, [[0.55, 17.95], [0.5, 19], [0.65, 19.1], [0, 19.8]], 8)
      // open chapel: three arches to the north, battlements and two leaning buttresses
      const a = [-27.4, 14.2], b = [-55.3, 13.9], c = [-55.5, 24.9], d = [-27.3, 25.7], hc = 10.5
      const vanos = [{ u: 4.9, v: 0, w: 5.6, h: 7.4, t: 'a', f: null, m: C, g: 0.4 }, { u: 14, v: 0, w: 7, h: 8.4, t: 'a', f: null, m: C, g: 0.45 }, { u: 23.1, v: 0, w: 5.6, h: 7.4, t: 'a', f: null, m: C, g: 0.4 }]
      m.muro(S, a, b, 0, hc, vanos, { grueso: 1.2, reverso: 'aplanado' })
      m.muro(S, b, c, 0, hc, [{ u: 5.5, v: 0, w: 4, h: 6.5, t: 'a', f: null, m: C }], { grueso: 1, reverso: 'aplanado' })
      m.muro(S, c, d, 0, hc, [{ u: 14, v: 0, w: 2, h: 3.4, f: 'madera', m: C, g: 0.5 }], { reverso: 'aplanado' })
      m.muro('aplanado', d, c, 0, hc, [{ u: 14.1, v: 0.1, w: 2.2, h: 3.6, f: 'madera', m: C, g: 0.5 }])
      m.muro('aplanado', [-27.35, 25.6], [-27.35, 14.2], 0, hc)
      m.losa('azotea-gris', [[-55.3, 13.9], [-27.4, 14.2], [-27.3, 25.7], [-55.5, 24.9]], hc - 0.3)
      m.losa('aplanado', [[-55.3, 13.9], [-27.4, 14.2], [-27.3, 25.7], [-55.5, 24.9]], hc - 0.5, [], true)
      m.losa('cantera-gris', [[-55.3, 13.9], [-27.4, 14.2], [-27.3, 25.7], [-55.5, 24.9]], 0.15)
      for (const x of [-37, -46]) { m.prisma(S, rect(x - 0.9, 10.9, x + 0.9, 14.2), 0, 5.5, { techo: null }); m.piramide(S, rect(x - 0.9, 10.9, x + 0.9, 14.2), 5.5, 9.3, [x, 14]) }
      for (const [p, q] of [[a, b], [b, c], [c, d]]) m.almenas(S, p, q, hc, { paso: 1.45, w: 0.8, h: 1.2, g: 0.6, punta: 0.6 })
      // atrium cross on the west side
      m.prisma('cantera-gris', rect(-46.5, 2.5, -44.5, 4.5), 0, 1.5)
      m.cruz(C, -45.5, 1.5, 3.5, 4)
    },
  },
  {
    id: 'templo-tercera-orden', mira: 118, name: 'Templo de la Tercera Orden', ref: [-99.2368, 18.9203],
    fotos: ['Iglesia de la Tercera Orden en Cuernavaca.jpg', 'Capilla de la Tercera Orden.jpg', 'SideTerceraOrdenCathCV.JPG'],
    nota: 'Fachada principal hacia el atrio y portada lateral con concha.',
    limpia: [[[-70, -89], [-24, -89], [-24, -64], [-70, -64]]],
    hacer(m) {
      const S = 'cantera-gris', R = 'rosa', K = 'crema', H = 11
      m.edificio(S, [[-65.5, -81.6], [-26.6, -81.9], [-26.6, -68.8], [-65.5, -68.6]], H, { techo: 'azotea-gris', pretil: 0.8, vanos: {
        0: serie(4, 38.9, u => ({ u, v: 7, w: 1.4, h: 1.9, f: 'vidrio', m: S })), 2: [8, 31].map(u => ({ u, v: 7, w: 1.4, h: 1.9, f: 'vidrio', m: S })),
      } })
      m.edificio('aplanado', rect(-68.8, -87, -45.4, -65.6), 7.4, { techo: 'azotea', vanos: { 2: serie(5, 23.4, u => ({ u, v: 1.2, w: 1.2, h: 2, m: S })), 3: serie(4, 21.4, u => ({ u, v: 1.2, w: 1.2, h: 2, m: S })), 0: serie(5, 23.4, u => ({ u, v: 1.2, w: 1.2, h: 2, m: S })) } })
      for (const x of [-60, -36]) for (const [z0, z1] of [[-83.6, -81.8], [-68.7, -66.9]]) m.prisma(S, rect(x - 0.7, z0, x + 0.7, z1), 0, 9.5)
      m.torno('aplanado', -51.3, -75.3, [[5.2, 10], [5.2, 13.2], [5.5, 13.3], [5.5, 13.6]], 8, { facetado: true, fase: Math.PI / 8 })
      m.cupula('tezontle', -51.3, -75.3, 13.5, 5.1, 4, 24)
      m.torno('blanco', -51.3, -75.3, [[0.9, 17.3], [0.85, 19], [1.05, 19.1], [0.7, 19.6], [0, 20.1]], 8)
      m.cruz('herreria', -51.3, 20.1, -75.3, 1.1, Math.PI / 2)
      // east front: 9.6 m of painted stucco next to the tower
      const A = [-26, -72.4], B = [-26, -82], w = 9.6
      const arco = Array.from({ length: 13 }, (_, i) => { const t = i / 12; return [w - 1.6 - (w - 3.2) * t, 12.4 + 1.5 * Math.sin(t * Math.PI)] })
      m.muro(K, A, B, 0, 12, [
        { u: w / 2, v: 0.6, w: 3.1, h: 5, t: 'a', f: 'madera', m: R, g: 0.55, s: 0.3, d: 0.4 },
        { u: w / 2, v: 8.2, w: 1.7, h: 2.7, t: 'a', f: 'crema', m: R, g: 0.25, s: 0.2, d: 0.4 },
        { u: w / 2, v: 11.3, w: 0.9, h: 0.6, f: 'vano', m: R, g: 0.15 },
        ...[1.3, 8.3].flatMap(u => [{ u, v: 2.3, w: 0.8, h: 2.2, t: 'a', f: K, m: R, g: 0.12, d: 0.35 }, { u, v: 8.6, w: 0.8, h: 2, t: 'a', f: K, m: R, g: 0.12, d: 0.35 }]),
      ], { perfil: [[0, 0], [w, 0], [w, 12.4], ...arco, [0, 12.4]] })
      m.muro(S, [-26.7, -82], [-26.7, -72.4], 0, 12, [], { perfil: [[0, 0], [w, 0], [w, 12.4], ...arco, [0, 12.4]] })
      for (const [y0, y1] of [[0.6, 6.6], [7.3, 11.7]]) for (const u of [0.35, 2.3, 7.3, 9.25]) {
        m.tira(R, A, B, u - 0.25, u + 0.25, y0, y1, 0.28)
        m.tira(R, A, B, u - 0.34, u + 0.34, y0, y0 + 0.45, 0.38)
        m.tira(R, A, B, u - 0.34, u + 0.34, y1 - 0.35, y1, 0.38)
      }
      for (const y of [6.6, 11.7]) { m.tira(R, A, B, -0.1, w + 0.1, y, y + 0.3, 0.45); m.tira('tezontle', A, B, -0.2, w + 0.2, y + 0.45, y + 0.65, 0.6); m.tira(R, A, B, 0, w, y + 0.3, y + 0.45, 0.3) }
      m.arquivolta(R, A, B, arco, 0.35, 0.3, 0.75)
      m.figura(K, -26.4, 8.7, -77.2, 1.7, -Math.PI / 2)
      for (const z of [-73.7, -80.7]) { m.figura(K, -26.2, 2.4, z, 1.6, -Math.PI / 2); m.figura(K, -26.2, 8.7, z, 1.5, -Math.PI / 2) }
      m.escalera('piedra-oscura', [-22.6, -72], [-22.6, -82.4], 0, 0.6, 3.6)
      // bell tower on the south corner
      m.edificio(S, rect(-29.8, -72.4, -26, -68.6), 12.6, { pretil: 0.1, vanos: { 1: [{ u: 1.9, v: 4, w: 0.4, h: 0.8 }, { u: 1.9, v: 8, w: 0.4, h: 0.8 }], 2: [{ u: 1.9, v: 6, w: 0.4, h: 0.8 }] } })
      m.en(-27.9, 12.6, -70.5, 0, () => {
        m.prisma(R, rect(-2.15, -2.15, 2.15, 2.15), 0, 0.35, { base: true })
        for (let i = 0; i < 4; i++) m.en(0, 0.35, 0, i * Math.PI / 2, () => {
          m.muro(K, [-1.75, 1.75], [1.75, 1.75], 0, 3.2, [{ u: 0.95, v: 0.4, w: 1, h: 2.1, t: 'a', f: null, m: R, g: 0.12 }, { u: 2.55, v: 0.4, w: 1, h: 2.1, t: 'a', f: null, m: R, g: 0.12 }], { grueso: 0.4 })
          for (const x of [-1.65, 0, 1.65]) m.caja(R, x - 0.15, 0.001, 1.75, x + 0.15, 3.1, 1.93)
        })
        for (const [x, z] of [[-0.8, 1], [0.8, 1], [0.8, -0.8]]) m.torno('bronce', x, z, [[0.4, 1.3], [0.28, 1.8], [0, 2.1]], 8)
        m.prisma(R, rect(-2.1, -2.1, 2.1, 2.1), 3.55, 3.9, { base: true })
        for (let i = 0; i < 4; i++) m.en(0, 3.9, 0, i * Math.PI / 2, () => m.muro(K, [-1, 1], [1, 1], 0, 1.9, [{ u: 1, v: 0.2, w: 0.8, h: 1.4, t: 'a', f: null, m: R, g: 0.12 }], { grueso: 0.3 }))
        m.prisma(R, rect(-1.25, -1.25, 1.25, 1.25), 5.8, 6, { base: true })
        m.cupula('tezontle', 0, 0, 6, 1, 0.8, 12)
        m.cruz('herreria', 0, 6.75, 0, 1, Math.PI / 2)
      })
      // side portal with its shell
      const C = [-43.6, -67.5], D = [-37.2, -67.5]
      const concha = Array.from({ length: 11 }, (_, i) => { const q = i / 10 * Math.PI; return [3.2 + 3.2 * Math.cos(q), 6.6 + 3 * Math.sin(q)] })
      m.muro(R, C, D, 0, 9, [{ u: 3.2, v: 0.3, w: 2.4, h: 4, t: 'a', f: 'madera', m: R, g: 0.3, s: 0.2, d: 0.8 }, { u: 3.2, v: 6.7, w: 4.6, h: 2.5, t: 'a', f: 'crema', d: 0.8, m: R, g: 0.2 }], { perfil: [[0, 0], [6.4, 0], ...concha] })
      m.prisma(R, rect(-43.6, -68.7, -37.2, -68.4), 0, 8.8)
      for (const u of [0.4, 1.4, 5, 6]) m.tira(K, C, D, u - 0.2, u + 0.2, 0.3, 5.9, 0.2)
      m.tira(R, C, D, -0.2, 6.6, 5.9, 6.4, 0.4)
    },
  },
  {
    id: 'capilla-del-carmen', mira: 285, name: 'Capilla de Nuestra Señora del Carmen', ref: [-99.2368, 18.9203],
    fotos: ['Capilla Nuestra Señora del Carmen, Cuernavaca-Morelos.jpg'],
    nota: 'La orientación y el largo de la nave se tomaron de la vista aérea; son los datos menos seguros del conjunto.',
    limpia: [],
    hacer(m) {
      const O = 'ocre', C = 'crema', z0 = -83.6, z1 = -74.6, w = z1 - z0, x0 = 14, x1 = 38
      const A = [x0, z0], B = [x0, z1], gab = [[0, 0], [w, 0], [w, 7.4], [w / 2, 10.6], [0, 7.4]]
      m.muro(O, A, B, 0, 7.4, [
        { u: w / 2, v: 0, w: 2.1, h: 4, t: 'g', f: 'madera', m: C, g: 0.3, d: 0.5 },
        ...[-1.35, -0.45, 0.45, 1.35].map(k => ({ u: w / 2 + k, v: 5, w: 0.6, h: 1.8, t: 'g', f: 'vidrio', m: C, g: 0.08 })),
        { u: w / 2, v: 7.7, w: 1, h: 1, t: 'o', f: 'vidrio', m: C, g: 0.15 },
        { u: 1.4, v: 1.4, w: 0.8, h: 2.4, t: 'g', f: C, m: C, g: 0.1, d: 0.2 }, { u: w - 1.4, v: 1.4, w: 0.8, h: 2.4, t: 'g', f: C, m: C, g: 0.1, d: 0.2 },
      ], { perfil: gab })
      const lados = serie(4, x1 - x0, u => ({ u, v: 2.4, w: 1, h: 3.4, t: 'g', f: 'vidrio', m: C, g: 0.12 }))
      m.muro(O, [x1, z0], [x0, z0], 0, 7.4, lados); m.muro(O, [x0, z1], [x1, z1], 0, 7.4, lados)
      m.muro(O, [x1, z1], [x1, z0], 0, 7.4, [], { perfil: gab })
      const zm = (z0 + z1) / 2
      m.quad('azotea', [x0 - 0.3, 10.65, zm], [x1, 10.65, zm], [x1, 7.3, z0 - 0.4], [x0 - 0.3, 7.3, z0 - 0.4])
      m.quad('azotea', [x1, 10.65, zm], [x0 - 0.3, 10.65, zm], [x0 - 0.3, 7.3, z1 + 0.4], [x1, 7.3, z1 + 0.4])
      m.tira(C, A, B, 0, w, 4.5, 4.7, 0.12)
      m.cruz('herreria', x0 + 0.1, 10.6, zm, 1.6, Math.PI / 2)
      m.en(x0 + 1.8, 0, z1 + 1.5, 0, () => {
        const s = 1.75, v = [{ u: s, v: 1.4, w: 0.8, h: 2.4, t: 'g', f: C, m: C, g: 0.1, d: 0.2 }, { u: s, v: 5.6, w: 0.8, h: 2.8, t: 'g', f: C, m: C, g: 0.1, d: 0.2 }]
        m.edificio(O, rect(-s, -s, s, s), 10.4, { pretil: 0.1, vanos: { 0: v, 1: v, 2: v, 3: v } })
        m.prisma(C, rect(-s - 0.25, -s - 0.25, s + 0.25, s + 0.25), 10.4, 10.75, { base: true })
        for (let i = 0; i < 4; i++) m.en(0, 10.75, 0, i * Math.PI / 2, () => { m.muro(O, [-s, s], [s, s], 0, 3.4, [{ u: s - 0.55, v: 0.5, w: 0.75, h: 2.2, t: 'g', f: null, m: C, g: 0.1 }, { u: s + 0.55, v: 0.5, w: 0.75, h: 2.2, t: 'g', f: null, m: C, g: 0.1 }], { grueso: 0.35 }) })
        m.prisma(C, rect(-s - 0.35, -s - 0.35, s + 0.35, s + 0.35), 14.15, 14.6, { base: true })
        for (const x of [-1, 1]) for (const z of [-1, 1]) m.piramide(C, rect(x * s - 0.25, z * s - 0.25, x * s + 0.25, z * s + 0.25), 14.6, 16)
        m.piramide('cantera-gris', rect(-s, -s, s, s), 14.6, 20.6)
        m.cruz('herreria', 0, 20.4, 0, 1.2, Math.PI / 2)
      })
    },
  },
  {
    id: 'parroquia-de-guadalupe', mira: 108, name: 'Parroquia de Nuestra Señora de Guadalupe (El Sagrario)', ref: [-99.237874, 18.92145],
    fotos: ['Parroquia Nuestra Señora de Guadalupe.jpg', 'Parroquia de nuestra señora de Guadalupe Chapelle.jpg', 'Centro Cultural Jardín Borda JB.jpg'],
    nota: 'Templo contiguo al Jardín Borda.',
    limpia: [[[-20, -6], [-15, -11], [-3, -12], [18, -10.5], [20, 3.5], [0, 10.5], [-12, 12], [-19, 8]]],
    hacer(m) {
      m.en(0, 0, 0, -0.131, () => {
        const S = 'mamposteria', C = 'cantera', H = 12.5
        const cruz = [[-19, -6.4], [-14, -6.4], [-14, -10.6], [-2.6, -10.6], [-2.6, -6.4], [18.4, -6.4], [18.4, 6.3], [-2.6, 6.3], [-2.6, 10.6], [-14, 10.6], [-14, 6.3], [-19, 6.3]]
        const v = L => serie(Math.max(1, Math.round(L / 7)), L, u => ({ u, v: 7.4, w: 1.4, h: 2.4, f: 'vidrio', m: C, d: 0.6 }))
        m.edificio(S, cruz, H, { techo: 'azotea-gris', pretil: 0.8, vanos: { 2: v(11.4), 4: v(21), 6: v(21), 8: v(11.4), 11: v(12.7) } })
        // drum, dome and lantern over the crossing
        const x = -8.3, n = 8
        m.torno('blanco', x, 0, [[5.9, 11.6], [5.9, 15.6], [6.3, 15.7], [6.3, 16.1], [5.6, 16.1]], n, { facetado: true, fase: Math.PI / 8 })
        for (let i = 0; i < 8; i++) m.en(x, 0, 0, i * Math.PI / 4, () => {
          m.muro('blanco', [-1.3, 5.52], [1.3, 5.52], 12, 15.4, [{ u: 1.3, v: 0.9, w: 1, h: 1.7, f: 'vidrio', d: 0.04, m: 'blanco', g: 0.2, reja: 'rojo' }])
          m.torno('blanco', 2.3, 5.55, [[0.2, 16.1], [0.3, 16.5], [0.1, 16.9], [0, 17.3]], 6)
        })
        m.cupula('rojo', x, 0, 16, 5.6, 4.6, 32)
        m.torno('blanco', x, 0, [[1.2, 20.3], [1.1, 20.8], [0.85, 20.9], [0.85, 22.7], [1.1, 22.8], [0.8, 23.3], [0, 24]], 8)
        for (let i = 0; i < 8; i++) m.en(x, 0, 0, i * Math.PI / 4, () => m.caja('vidrio', -0.18, 21.1, 0.76, 0.18, 22.5, 0.88))
        m.cruz('herreria', x, 23.9, 0, 1.3, Math.PI / 2)
        // street front: red wall with a carved stone screen
        const A = [19.5, 6.5], B = [19.5, -6.6], w = 13.1
        m.prisma('rojo', [[18.2, -6.6], [18.95, -6.6], [18.95, 6.5], [18.2, 6.5]], 0, 13.6)
        m.tira(C, [19.5, w / 2 - 6.6 + 4.7], [19.5, w / 2 - 6.6 - 4.7], 0, 9.4, 0, 9.3, -0.46, 0.5)
        const r = 4.7, arco = Array.from({ length: 13 }, (_, i) => { const q = i / 12 * Math.PI; return [w / 2 + r * Math.cos(q), 9.3 + r * Math.sin(q)] })
        m.muro(C, A, B, 0, 13, [
          { u: w / 2, v: 0.4, w: 2.8, h: 5.1, t: 'a', f: 'madera', m: C, g: 0.5, s: 0.35, d: 0.45 },
          { u: w / 2, v: 7.3, w: 1.6, h: 2.3, t: 'o', f: 'crema', m: C, g: 0.35, s: 0.3, d: 0.4 },
          { u: w / 2, v: 10.9, w: 1.3, h: 2, f: 'vidrio', m: C, g: 0.25, s: 0.2, reja: 'herreria' },
          ...[-3.35, 3.35].flatMap(k => [{ u: w / 2 + k, v: 2.2, w: 0.9, h: 2.1, t: 'a', f: C, m: C, g: 0.18, s: 0.2 }, { u: w / 2 + k, v: 7.9, w: 0.8, h: 1.7, t: 'a', f: C, m: C, g: 0.18, s: 0.2 }]),
        ], { perfil: [[w / 2 - r, 0], [w / 2 + r, 0], ...arco] })
        m.arquivolta(C, A, B, arco, 0.4, 0.35, 0.5)
        for (const k of [-4.35, -2.35, 2.35, 4.35]) {
          const z = 6.5 - (w / 2 + k)
          m.caja(C, 19.4, 0.001, z - 0.38, 20.25, 1.5, z + 0.38)
          m.columna('cantera-gris', 19.88, z, 1.5, 5.9, 0.25)
          m.columna('cantera-gris', 19.85, z, 7.1, 9.6, 0.19)
          m.torno(C, 19.85, z, [[0.2, 10.2], [0.3, 10.6], [0.1, 11], [0, 11.5]], 6)
        }
        for (const [y, s] of [[5.9, 0.75], [6.6, 0.55], [9.6, 0.6]]) m.tira(C, A, B, w / 2 - r - 0.1, w / 2 + r + 0.1, y, y + 0.4, s)
        for (const k of [-3.35, 3.35]) for (const [y, h] of [[2.3, 1.6], [8, 1.3]]) m.figura(C, 19.3, y, 6.5 - (w / 2 + k), h, -Math.PI / 2)
        // clock block and yellow bell gable
        m.prisma('rojo', rect(16.6, 3.4, 19.2, 6.6), 13.2, 16.6)
        m.prisma(C, rect(16.4, 3.2, 19.4, 6.8), 16.6, 16.9, { base: true })
        m.muro('blanco', [19.22, 5.9], [19.22, 4.1], 14, 15.8, [], { perfil: circulo(0.9, 14.9, 0.85, 18) })
        m.caja('vano', 19.23, 14.85, 4.96, 19.26, 15.5, 5.04)
        m.muro('amarillo', [18.8, 2.7], [18.8, -2.7], 13.4, 17, [0.95, 2.7, 4.45].map((u, i) => ({ u, v: i === 1 ? 1.2 : 0.8, w: 1.05, h: 2, t: 'a', f: null, m: 'rojo', g: 0.1 })), { grueso: 0.8, perfil: [[0, 13.4], [5.4, 13.4], [5.4, 16.6], [4.2, 17.2], [3.4, 18], [2.7, 18.5], [2, 18], [1.2, 17.2], [0, 16.6]] })
        for (const z of [1.75, 0, -1.75]) m.torno('bronce', 18.4, z, [[0.36, 14.8], [0.25, 15.3], [0, 15.6]], 8)
        m.cruz('herreria', 18.4, 18.45, 0, 1.2, Math.PI / 2)
      })
    },
  },
  {
    id: 'palacio-de-gobierno', mira: 95, name: 'Palacio de Gobierno de Morelos', ref: [-99.234925, 18.921776],
    fotos: ['Palacio de gobierno de Cuernavaca.jpg', 'Palacio de gobierno en Cuernavaca.jpg', 'Palacio de Armas.jpg'],
    nota: 'Tres niveles de cantera y tezontle con portal, escudo del estado y campana en el remate escalonado. Fachada a la plaza corregida sobre fotografías; los balcones de los otros lados son una aproximación.',
    limpia: [[[-24, -34], [14.5, -38.5], [24, 34], [-16, 38.5]]],
    hacer(m) {
      const T = 'tezontle-oscuro', C = 'cantera', H = 14
      const P = [[-23.2, -33.1], [13.8, -37.5], [23.2, 33], [-15, 37.5]]
      const patio = [[[-8.8, -22.9], [2.4, -24.2], [3.7, -12.8], [-7.6, -11.6]], [[-4.8, 9.8], [6.4, 8.6], [7.7, 20], [-3.6, 21.2]]]
      const vanos = {}
      P.forEach((a, i) => {
        const b = P[(i + 1) % 4], L = largo(a, b), n = Math.round(L / 4.7)
        vanos[i] = serie(n, L, (u, k) => [
          { u, v: 0, w: 3.5, h: 4.5, t: 'a', f: 'vano', m: m.fino ? C : undefined, g: 0.32, s: 0.14, d: 2.6 },
          { u, v: 5.75, w: i === 1 && Math.abs(k - (n - 1) / 2) < 2 ? 2.2 : 1.6, h: 2.75, f: 'vidrio', m: m.fino ? C : undefined, g: 0.35, s: 0.14, reja: 'herreria' },
          ...([-0.85, 0.85].map(q => ({ u: u + q, v: 10.1, w: 1.25, h: 2.3, t: m.fino ? 'a' : 'r', f: 'vidrio', m: m.fino ? C : undefined, g: 0.2, s: 0.12, reja: 'herreria' }))),
        ])
      })
      m.edificio(T, P, H, { pretil: 0.9, patios: patio, vanos })
      P.forEach((a, i) => {
        const b = P[(i + 1) % 4], L = largo(a, b), n = Math.round(L / 4.7)
        for (const [y0, y1, s] of [[5, 5.45, 0.3], [9.35, 9.7, 0.25], [13.1, 13.5, 0.4], [13.9, 14.1, 0.2]]) m.tira(C, b, a, -0.1, L + 0.1, y0, y1, s, y0 > 13.8 ? 0.4 : 0)
        for (let k = 0; k <= n; k++) {
          const u = Math.min(Math.max(k * L / n, 0.35), L - 0.35)
          if (m.fino) m.tira(C, b, a, u - 0.36, u + 0.36, 0, 5, 0.22)
          m.tira(C, b, a, u - 0.24, u + 0.24, 5.45, 13.1, 0.16)
          const p = [b[0] + (a[0] - b[0]) * u / L, b[1] + (a[1] - b[1]) * u / L]
          if (m.fino) m.torno(C, ...p, [[0.28, 14.1], [0.28, 14.5], [0.16, 14.6], [0.26, 14.95], [0.05, 15.4], [0, 15.5]], 6)
        }
        for (let k = 0; k < n; k++) {
          const u = (k + 0.5) * L / n
          // balconies: one long over the three middle bays of the plaza front, single ones beside it and at the corners
          const medio = i === 1 ? Math.abs(k - (n - 1) / 2) : 9
          if (medio > 2 && k > 0 && k < n - 1) continue
          if (medio === 1) continue
          const r = medio === 0 ? 1.5 * L / n - 0.35 : 1.35
          if (m.fino) m.tira(C, b, a, u - r, u + r, 5.55, 5.72, 0.75)
          const q = d => [b[0] + (a[0] - b[0]) / L * (u + d) - (a[1] - b[1]) / L * 0.7, b[1] + (a[1] - b[1]) / L * (u + d) + (a[0] - b[0]) / L * 0.7]
          if (m.fino) m.baranda('herreria', q(-r + 0.05), q(r - 0.05), 5.72, 0.95, 0.16)
        }
      })
      // bell gable and coat of arms over the main door, facing the plaza
      const [a, b] = [P[2], P[1]], L = largo(a, b), c = L / 2
      m.muro(T, a, b, 14, 15, [{ u: c, v: 1.1, w: 1.9, h: 2.4, t: 'a', f: null, m: C, g: 0.3, s: 0.15 }], { grueso: 1, perfil: [[c - 4.4, 14], [c + 4.4, 14], [c + 4.4, 14.6], [c + 3.9, 15.1], [c + 3.6, 16.3], [c + 2.9, 16.7], [c + 2.5, 17.3], [c + 1.9, 17.8], [c + 1.35, 18.2], [c + 1.2, 18.7], [c + 0.6, 19.1], [c, 19.2], [c - 0.6, 19.1], [c - 1.2, 18.7], [c - 1.35, 18.2], [c - 1.9, 17.8], [c - 2.5, 17.3], [c - 2.9, 16.7], [c - 3.6, 16.3], [c - 3.9, 15.1], [c - 4.4, 14.6]] })
      const q = (u, d) => [a[0] + (b[0] - a[0]) / L * u + (b[1] - a[1]) / L * d, a[1] + (b[1] - a[1]) / L * u - (b[0] - a[0]) / L * d]
      m.torno('bronce', ...q(c, 0.5), [[0.62, 15.3], [0.44, 15.8], [0.32, 16.3], [0, 16.5]], 12)
      m.torno(C, ...q(c, 0.5), [[0.16, 19.1], [0.22, 19.45], [0, 19.9]], 6)
      if (!m.base) { m.tira('rosa', a, b, c - 1.25, c + 1.25, 9.6, 13, 0.35); m.tira('azul', a, b, c - 0.9, c + 0.9, 10.1, 12.6, 0.4); m.tira('verde', a, b, c - 0.3, c + 0.3, 10.7, 12.1, 0.44) }
      // white canopies over the courtyards
      for (const h of patio) {
        m.piramide('blanco', h, 13.3, 15.6)
      }
    },
  },
  {
    id: 'kiosco-jardin-juarez', mira: 200, name: 'Kiosco del Jardín Juárez', ref: [-99.234977, 18.922412],
    fotos: ['Kiosco del Jardín Juárez.jpg', 'KioskJuarezCV.JPG', 'Jardín Juárez Cuernavaca, Morelos.jpg'],
    nota: 'Basamento de tezontle con puestos, barandal de hierro y cupulín bulboso.',
    limpia: [rect(-7, -7, 7, 7)],
    hacer(m) {
      const N = 8, oct = (r, f = Math.PI / 8) => Array.from({ length: N }, (_, i) => { const q = i * Math.PI / 4 + f; return [r * Math.cos(q), r * Math.sin(q)] })
      const B = oct(5), c = m.fino ? 16 : 8
      B.forEach((a, i) => {
        const b = B[(i + 1) % N], L = largo(a, b)
        m.muro('tezontle', b, a, 0, 2.9, [i % 4 === 0 ? { u: L / 2, v: 0, w: 1.1, h: 2.2, f: 'herreria', m: 'cantera' } : { u: L / 2, v: 0.95, w: 2.4, h: 1.35, f: 'vano', m: 'cantera', g: 0.15, d: 0.7 }])
        m.tira('cantera', b, a, 0, L, 0, 0.35, 0.12)
        if (i % 4) {
          // awning of the juice stands
          m.en(0, 0, 0, i * Math.PI / 4 + Math.PI / 4 - Math.PI / 2, () => {
            m.quad('blanco', [-1.7, 2.75, 4.65], [-1.7, 2.3, 6.1], [1.7, 2.3, 6.1], [1.7, 2.75, 4.65])
            m.quad('blanco', [1.7, 2.75, 4.65], [1.7, 2.3, 6.1], [-1.7, 2.3, 6.1], [-1.7, 2.75, 4.65])
            m.quad('blanco', [-1.7, 2.1, 6.1], [1.7, 2.1, 6.1], [1.7, 2.3, 6.1], [-1.7, 2.3, 6.1])
          })
        }
      })
      m.prisma('cantera-gris', oct(5.25), 2.9, 3.15, { base: true })
      const D = oct(4.85), alto = 7.3
      D.forEach((a, i) => {
        const b = D[(i + 1) % N]
        m.baranda('herreria', a, b, 3.15, 0.95, 0.2)
        m.torno('herreria', ...a, [[0.2, 3.15], [0.2, 4.15], [0.12, 4.3]], c / 2)
        m.torno('blanco', ...a, [[0.11, 4.25], [0.09, alto - 0.6], [0.17, alto - 0.35]], c / 2)
        if (m.fino) {
          // cast iron brackets
          const g = Math.atan2(b[1] - a[1], b[0] - a[0]), L = largo(a, b)
          for (const [p, s] of [[a, 1], [b, -1]]) m.en(p[0], alto, p[1], g, () => { for (const k of [1, -1]) { const t = [[0, 0, 0], [s * L * 0.3, 0, 0], [0, -0.95, 0]]; m.tri('herreria', ...(k > 0 ? t : t.reverse())) } })
        }
      })
      m.prisma('herreria', oct(6), alto - 0.12, alto + 0.12, { base: true, techo: null })
      const R0 = oct(6), R1 = oct(1.35)
      R0.forEach((a, i) => {
        const j = (i + 1) % N, b = R0[j]
        m.quad('azotea-gris', [b[0], alto + 0.12, b[1]], [a[0], alto + 0.12, a[1]], [R1[i][0], 8.5, R1[i][1]], [R1[j][0], 8.5, R1[j][1]])
        m.quad('blanco', [a[0], alto - 0.1, a[1]], [b[0], alto - 0.1, b[1]], [R1[j][0], 8.4, R1[j][1]], [R1[i][0], 8.4, R1[i][1]])
        m.baranda('herreria', a, b, alto + 0.12, 0.22, 0.25)
      })
      m.torno('herreria', 0, 0, [[1.35, 8.4], [1.3, 8.6], [1.05, 8.7], [1.05, 9.2], [1.25, 9.3]], N, { facetado: true, fase: Math.PI / 8 })
      m.torno('blanco', 0, 0, [[1.1, 9.3], [1.28, 9.65], [1.22, 10.1], [0.85, 10.6], [0.35, 10.9], [0.12, 11.1]], c)
      m.torno('herreria', 0, 0, [[0.14, 11.05], [0.2, 11.3], [0.05, 11.5], [0.04, 12.6], [0, 12.9]], 6)
      m.torno('herreria', 0, 0, [[0, 5.9], [0.5, 6], [0.1, 6.3], [0.02, 6.4], [0.02, 8.4]], c / 2)
    },
  },
  {
    id: 'teatro-ocampo', mira: 85, name: 'Teatro Ocampo', ref: [-99.23558, 18.922419],
    fotos: ['Teatro Ocampo.jpg', 'Teatro Ocampo Cuernavaca.jpg'],
    nota: 'Fachada de cantera hacia el Jardín Juárez.',
    limpia: [[[-31.5, -6], [-13, -10], [29.5, -14], [31.5, 8.5], [25, 12.5], [-22, 14]]],
    hacer(m) {
      const C = 'cantera', P = [[-30.8, -5], [-23.4, -8.4], [2.1, -9.2], [23.7, -13.5], [29.1, -9.5], [30.9, 8], [25.5, 11.5], [-21.7, 13.5], [-30.5, 8.8]], H = 11.2
      const L = largo(P[4], P[5])
      m.edificio('aplanado', P, H, { techo: 'azotea', vanos: {
        3: [{ u: 3.3, v: 0, w: 2.6, h: 4.2, t: 'a', m: C, d: 1.5 }], 5: [{ u: 3.2, v: 0, w: 2.6, h: 4.2, t: 'a', m: C, d: 1.5 }],
        6: serie(8, 47, u => ({ u, v: 5.6, w: 1.2, h: 1.8, f: 'vidrio', m: C })), 2: serie(4, 22, u => ({ u, v: 5.6, w: 1.2, h: 1.8, f: 'vidrio', m: C })),
      } })
      const a = [P[5][0] + 0.5, P[5][1]], b = [P[4][0] + 0.5, P[4][1]]
      m.muro(C, a, b, 0, H, serie(4, L, u => [
        { u, v: 0.3, w: 3, h: 4.5, t: 'a', f: 'vano', m: C, g: 0.3, s: 0.12, d: 0.45 },
        { u, v: 6.6, w: 2.4, h: 3.8, t: 'a', f: 'vidrio', m: C, g: 0.25, s: 0.12, d: 0.4, reja: 'herreria' },
      ]))
      m.muro(C, b, [b[0] - 0.6, b[1]], 0, H); m.muro(C, [a[0] - 0.6, a[1]], a, 0, H)
      for (const [y, s] of [[5.3, 0.22], [6.3, 0.3], [10.8, 0.4]]) m.tira(C, a, b, 0, L, y, y + 0.28, s)
      for (let k = 0; k <= 4; k++) { const u = Math.min(Math.max(k * L / 4, 0.4), L - 0.4); m.tira(C, a, b, u - 0.4, u + 0.4, 0, 5.3, 0.16); m.tira(C, a, b, u - 0.35, u + 0.35, 6.58, 10.8, 0.14) }
      const q = (u, d) => [a[0] + (b[0] - a[0]) / L * u - (b[1] - a[1]) / L * d, a[1] + (b[1] - a[1]) / L * u + (b[0] - a[0]) / L * d]
      for (let k = 0; k < 4; k++) m.baranda('herreria', q((k + 0.5) * L / 4 - 1.4, 0.25), q((k + 0.5) * L / 4 + 1.4, 0.25), 6.58, 0.95, 0.2)
      // golden lettering band
      for (let i = 0, u = L / 2 - 4.1; i < 13; i++, u += 0.64) if (i !== 6) m.tira('dorado', a, b, u, u + 0.4, 5.72, 6.15, 0.08)
      // white stage roof
      const R = [[-26, -4], [-4, -6], [-3, 9], [-24, 9.6]]
      m.prisma('blanco', R, 10.4, 12.2, { techo: null }); m.piramide('blanco', R, 12.2, 13.4)
    },
  },
  {
    id: 'jardin-borda-casa', mira: 120, name: 'Casa del Jardín Borda', ref: [-99.2383, 18.9213],
    fotos: ['Jardín Borda, fachada interior.jpg', 'Mansión en Jardín Borda, Cuernavaca Morelos.jpg', 'Main entrance Jardin Borda, Cuernavaca, Morelos.jpg'],
    nota: 'Casa de patio con teja y muros azules; planta tomada de la vista aérea.',
    limpia: [[[40, 2], [70, -1.5], [73, 28], [43, 32]]],
    hacer(m) {
      m.en(56.8, 0, 15.2, -0.1, () => {
        const X = 14, Z = 14.4, h = 5.4, x = 5, z = 5
        const v = L => serie(5, L, (u, i) => (i === 2 ? { u, v: 0, w: 2.2, h: 3.6, t: 'a', f: 'madera', m: 'blanco', g: 0.3 } : { u, v: 1.1, w: 1.2, h: 2.2, f: 'vano', m: 'blanco', reja: 'herreria' }))
        const E = rect(-X, -Z, X, Z), I = rect(-x, -z, x, z)
        E.forEach((a, i) => m.muro('azul', E[(i + 1) % 4], a, 0, h, v(largo(a, E[(i + 1) % 4]))))
        E.forEach((a, i) => m.tira('blanco', E[(i + 1) % 4], a, 0, largo(a, E[(i + 1) % 4]), 0, 0.8, 0.04))
        // tiled roof: ridge ring between street and courtyard
        const A = rect(-X - 0.6, -Z - 0.6, X + 0.6, Z + 0.6), K = rect(-9.5, -9.7, 9.5, 9.7), J = rect(-x + 0.6, -z + 0.6, x - 0.6, z - 0.6)
        for (let i = 0; i < 4; i++) {
          const j = (i + 1) % 4, P = (p, y) => [p[0], y, p[1]]
          m.quad('teja', P(A[j], h), P(A[i], h), P(K[i], 7.6), P(K[j], 7.6))
          m.quad('teja', P(K[j], 7.6), P(K[i], 7.6), P(J[i], 4.6), P(J[j], 4.6))
          m.quad('madera', P(A[i], h - 0.05), P(A[j], h - 0.05), P(E[j], h - 0.05), P(E[i], h - 0.05))
          m.quad('madera', P(K[i], 7.4), P(K[j], 7.4), P(J[j], 4.5), P(J[i], 4.5))
          const a = I[i], b = I[j], n = 4
          for (let k = 0; k < n; k++) {
            const t = k / n, cx = a[0] + (b[0] - a[0]) * t, cz = a[1] + (b[1] - a[1]) * t
            m.caja('blanco', cx - 0.3, 0.001, cz - 0.3, cx + 0.3, 4.7, cz + 0.3)
          }
          m.muro('azul', rect(-8.4, -8.6, 8.4, 8.6)[i], rect(-8.4, -8.6, 8.4, 8.6)[j], 0, 6.2, serie(4, 16.8, u => ({ u, v: 0, w: 1.3, h: 2.7, f: 'madera', m: 'blanco' })))
        }
        m.losa('cantera-gris', rect(-8.4, -8.6, 8.4, 8.6), 0.12)
        m.torno('azul', 0, 0, [[2.2, 0], [2.2, 0.8], [1.9, 0.8], [1.9, 0.5], [0, 0.5]], 16)
        m.torno('cantera', 0, 0, [[0.35, 0.5], [0.2, 1.5], [0.8, 1.8], [0, 1.9]], 10)
      })
    },
  },
  {
    id: 'jardin-borda-fuente-magna', mira: 140, name: 'Fuente Magna del Jardín Borda', ref: [-99.238989, 18.920847],
    fotos: ['Fuente Magna. Jardín Borda, Cuernavaca, Morelos.jpg'],
    nota: 'Estanque ovalado con templete central.',
    limpia: [rect(-14, -21, 14, 21)],
    hacer(m) {
      m.en(0, 0, 0, 1.34, () => {
        const pista = r => { const n = m.fino ? 12 : 6, l = 7.5; return [...Array.from({ length: n + 1 }, (_, i) => { const q = -Math.PI / 2 + i / n * Math.PI; return [l + r * Math.cos(q), r * Math.sin(q)] }), ...Array.from({ length: n + 1 }, (_, i) => { const q = Math.PI / 2 + i / n * Math.PI; return [-l + r * Math.cos(q), r * Math.sin(q)] })] }
        const E = pista(9.6), I = pista(9)
        m.prisma('rojo', E, 0, 0.95, { techo: null })
        E.forEach((a, i) => { const j = (i + 1) % E.length; m.quad('cantera', [E[j][0], 0.95, E[j][1]], [a[0], 0.95, a[1]], [I[i][0], 0.95, I[i][1]], [I[j][0], 0.95, I[j][1]]); m.quad('azul', [I[i][0], 0.5, I[i][1]], [I[j][0], 0.5, I[j][1]], [I[j][0], 0.95, I[j][1]], [I[i][0], 0.95, I[i][1]]) })
        m.losa('agua', I, 0.7)
        if (m.fino) E.forEach((a, i) => { if (i % 2 === 0) m.torno('blanco', a[0], a[1], [[0.14, 0.001], [0.2, 0.35], [0.12, 0.7], [0.16, 0.9]], 6) })
      })
      m.caja('blanco', -1.2, 0.001, -1.2, 1.2, 1.1, 1.2)
      for (const x of [-0.85, 0.85]) for (const z of [-0.85, 0.85]) m.columna('blanco', x, z, 1.1, 2.9, 0.16)
      m.prisma('blanco', rect(-1.15, -1.15, 1.15, 1.15), 2.9, 3.2, { base: true })
      m.cupula('blanco', 0, 0, 3.2, 0.95, 0.8, 16)
      m.torno('blanco', 0, 0, [[0.12, 3.95], [0.2, 4.15], [0, 4.4]], 6)
    },
  },
  {
    id: 'jardin-borda-pabellon', mira: 200, name: 'Pabellón del Lago del Jardín Borda', ref: [-99.2383, 18.9213],
    fotos: ['Lago artificial, Centro Cultural Jardín Borda. (Cuernavaca).jpg', 'Jardín Borda JB.jpg'],
    nota: 'Arcada con techo de teja en la orilla sur del lago.',
    limpia: [rect(-52, -53, -35, -37)],
    hacer(m) {
      m.en(-43.5, 0, -45, 1.05, () => {
        const X = 5.6, Z = 2.6, h = 3.7, L = X * 2
        const arcos = serie(3, L, u => ({ u, v: 0, w: 2.7, h: 3.1, t: 'a', f: null, m: 'blanco', g: 0.12 })), lado = [{ u: Z, v: 0, w: 2.7, h: 3.1, t: 'a', f: null }]
        m.muro('blanco', [-X, Z], [X, Z], 0, h, arcos, { grueso: 0.6 }); m.muro('blanco', [X, -Z], [-X, -Z], 0, h, arcos, { grueso: 0.6 })
        m.muro('blanco', [X, Z], [X, -Z], 0, h, lado, { grueso: 0.6 }); m.muro('blanco', [-X, -Z], [-X, Z], 0, h, lado, { grueso: 0.6 })
        const A = rect(-X - 0.5, -Z - 0.5, X + 0.5, Z + 0.5), y = 5.2
        const a = [-X + 2, y, 0], b = [X - 2, y, 0], P = p => [p[0], h, p[1]]
        m.quad('teja', P(A[1]), P(A[0]), a, b); m.quad('teja', P(A[3]), P(A[2]), b, a)
        m.tri('teja', P(A[2]), P(A[1]), b); m.tri('teja', P(A[0]), P(A[3]), a)
        m.losa('madera', A, h - 0.02, [], true)
        m.losa('cantera-gris', rect(-X, -Z, X, Z), 0.25)
      })
    },
  },
  // statues: Blender builds pedestal and figure (detallar.py, scripts/estatuas); here only their light version
  {
    id: 'monumento-a-zapata', mira: 270, vista: 8, name: 'Monumento a Emiliano Zapata', ref: [-99.23396, 18.9218166],
    fotos: ['Zapata en Cuernavaca.jpg', 'Cuernavaca115.jpg'],
    nota: 'Escultura ecuestre en bronce de Carlos Kunte y Estela Ubando (1979, según OpenStreetMap), en la Plaza de Armas. Pedestal medido sobre una fotografía y rumbo deducido de otra a contraluz. La figura es una interpretación hecha con un generador 3D de IA: va a galope y con machete, mientras que el bronce real tiene el caballo parado de manos y al jinete con un rifle.',
    origen: 'Pedestal original generado con `web/scripts/monumentos`, licencia MIT. La figura parte de una malla que el autor creó con un generador 3D de IA, aligerada en Blender (`web/scripts/estatuas/figuras.py`). No contiene texturas.',
    limpia: [rect(-2, -3, 2, 3)],
    hacer(m) {
      m.en(0, 0, 0, Math.PI / 2, () => {
        if (!m.base) for (const [d, y0, y1] of [[0, 0, 1.68], [0.12, 1.68, 1.95]]) m.prisma('cantera-verde', estadio(1.99 + d, 0.86 + d, 5), y0, y1, { base: y0 > 0 })
        m.escultura('zapata', 'bronce-pardo', 0, 1.95, 0, 1.15)
      })
    },
  },
  {
    id: 'monumento-carlos-pacheco', mira: 270, vista: 10, name: 'Monumento a Carlos Pacheco', ref: [-99.23383, 18.92124],
    fotos: ['Monument General Carlos Pacheco Villalobos in front of the Palace of Cortés in Cuernavaca, Morelos, Mexico.jpg', 'Palacio de Cortés Cuernavaca - 5.jpg'],
    nota: 'Bronce sobre pedestal de mármol frente al Palacio de Cortés. De pie con muletas y sin la pierna izquierda, bajo la capa. Pedestal e inscripción leídos en fotografía; la figura es una interpretación hecha con láminas y un generador 3D de IA, corregida en Blender.',
    origen: 'Pedestal, reja y ornamentos originales, generados con `web/scripts/monumentos`, licencia MIT. La figura parte de una malla que el autor creó con un generador 3D de IA, corregida y aligerada en Blender (`web/scripts/estatuas/figuras.py`). No contiene texturas.',
    limpia: [rect(-3, -3, 3, 3)],
    hacer(m) {
      m.en(0, 0, 0, Math.PI / 2, () => {
        if (!m.base) {
          for (const [r, y0, y1] of [[1.62, 0, 0.3], [1.52, 0.3, 1.1], [1.75, 1.1, 1.42], [1.17, 1.42, 2.05], [1.0, 2.05, 2.4], [0.8, 2.4, 4.3], [1.0, 4.3, 4.75]]) m.prisma('blanco', rect(-r, -r, r, r), y0, y1, { base: true })
          m.prisma('bronce-verde', rect(-0.66, -0.66, 0.66, 0.66), 4.75, 4.87)
          const R = rect(-2.6, -2.6, 2.6, 2.6)
          R.forEach((a, i) => m.baranda('herreria', a, R[(i + 1) % 4], 0, 1, 0.3))
        }
        m.escultura('pacheco', 'bronce-verde', 0, 4.87, 0, 1.56)
      })
    },
  },
  {
    id: 'monumento-a-morelos', mira: 270, vista: 11, name: 'Monumento a José María Morelos', ref: [-99.2336, 18.920863],
    fotos: ['StatueMorelosParkCV.JPG', 'Estatua de Morelos.jpg', 'Estatua del General Morelos - panoramio.jpg'],
    nota: 'El "Morelotes", labrado en bloques de basalto por Juan Olaguíbel. Basamento medido sobre una foto de su sitio anterior. La figura es una interpretación hecha con un generador 3D de IA, con la altura tomada de fotografías.',
    origen: 'Basamento original generado con `web/scripts/monumentos`, licencia MIT. La figura parte de una malla que el autor creó con un generador 3D de IA, aligerada en Blender (`web/scripts/estatuas/figuras.py`). No contiene texturas.',
    limpia: [rect(-2.6, -2.6, 2.6, 2.6)],
    hacer(m) {
      m.en(0, 0, 0, Math.PI / 2, () => {
        const B = 'basalto-labrado'
        if (!m.base) {
          for (const [r, y0, y1] of [[2.6, 0, 0.2], [2.2, 0.2, 0.42], [1.42, 0.42, 1.38]]) m.prisma(B, octagono(r), y0, y1)
          m.torno(B, 0, 0, [[1.3, 1.38], [0.95, 1.7], [0.86, 1.95], [1.05, 2.1], [1.02, 2.25], [0.86, 2.4], [0, 2.4]], 12)
        }
        m.escultura('morelos', B, 0, 2.4, 0, 3.25)
      })
    },
  },
  {
    id: 'monumento-a-humboldt', mira: 180, vista: 5, name: 'Monumento a Alexander von Humboldt', ref: [-99.2367881, 18.9211708],
    fotos: ['Alexander Von Humboldt Statue.jpg'],
    nota: 'Bronce de tamaño natural con la rodilla sobre una roca. Pedestal y placa leídos en fotografía. La figura es una interpretación hecha con un generador 3D de IA.',
    origen: 'Pedestal y placa originales, generados con `web/scripts/monumentos`, licencia MIT. La figura parte de una malla que el autor creó con un generador 3D de IA, aligerada en Blender (`web/scripts/estatuas/figuras.py`). No contiene texturas.',
    limpia: [rect(-0.8, -0.8, 0.8, 0.8)],
    hacer(m) {
      if (!m.base) m.prisma('blanco', rect(-0.6, -0.55, 0.6, 0.55), 0, 1.2, { talud: 0.04 })
      m.escultura('humboldt', 'bronce', 0, 1.2, 0, 1.12)
    },
  },
  {
    id: 'parroquia-el-calvario', mira: 250, name: 'Parroquia de San José El Calvario', ref: [-99.23814, 18.929004],
    fotos: ['Calvario de Cuernavaca - panoramio.jpg', 'Iglesia del Calvario 3.JPG', 'Calvario de Cuernavaca.jpg'],
    nota: 'Nave de piedra con bóvedas transversales y dos torres con chapitel.',
    limpia: [[[-26, -9], [22, -15], [26, 8], [-23, 15]]],
    hacer(m) {
      m.en(0, 0, 0, -0.136, () => {
        const S = 'mamposteria', C = 'cantera-gris', X = 23.3, Z = 10.2, H = 11.5, n = 8, paso = 2 * X / n
        const lado = serie(n, 2 * X, u => ({ u, v: 4.2, w: 1.5, h: 4.6, t: 'g', f: 'vidrio', m: C, d: 0.5 }))
        m.edificio(S, rect(-X, -Z, X, Z), H, { pretil: 0.3, techo: 'azotea', vanos: { 0: lado, 2: lado } })
        for (let i = 0; i < n; i++) {
          const x = -X + (i + 0.5) * paso, r = paso / 2 - 0.05, k = m.fino ? 12 : 7
          const arco = Array.from({ length: k + 1 }, (_, j) => { const q = j / k * Math.PI; return [r + r * Math.cos(q), H + 2.6 * Math.sin(q)] })
          const v = [{ u: r, v: 0.25, w: 2.2, h: 1.5, t: 'a', f: 'vidrio', d: 0.3 }]
          m.muro('blanco', [x - r, Z], [x + r, Z], H, H + 1, v, { perfil: arco }); m.muro('blanco', [x + r, -Z], [x - r, -Z], H, H + 1, v, { perfil: arco })
          for (let j = 0; j < k; j++) { const [u0, v0] = arco[j], [u1, v1] = arco[j + 1]; m.quad('azotea', [x - r + u0, v0, Z], [x - r + u0, v0, -Z], [x - r + u1, v1, -Z], [x - r + u1, v1, Z]) }
          for (const z of [-Z - 0.9, Z - 0.1]) { m.prisma(S, rect(x - paso / 2 - 0.45, z, x - paso / 2 + 0.45, z + 1), 0, 9.5, { techo: null }); m.piramide(S, rect(x - paso / 2 - 0.45, z, x - paso / 2 + 0.45, z + 1), 9.5, 11.2, [x - paso / 2, z < 0 ? z + 1 : z]) }
        }
        // west front: curved gable, rose window, pointed door
        const A = [-X - 0.6, -Z + 1.6], B = [-X - 0.6, Z - 1.6], w = 2 * Z - 3.2, q = 13
        const perfil = [[0, 0], [w, 0], ...Array.from({ length: q }, (_, i) => { const t = i / (q - 1); return [w * (1 - t), 13 + 3.2 * Math.sin(t * Math.PI)] })]
        m.muro(S, A, B, 0, 12, [
          { u: w / 2, v: 0, w: 4, h: 6.4, t: 'g', f: 'madera', m: C, g: 0.6, s: 0.25, d: 0.5 },
          { u: w / 2, v: 9.4, w: 3.4, h: 3.4, t: 'o', f: 'vidrio', m: 'cantera', g: 0.5, s: 0.2, reja: 'cantera-gris' },
        ], { perfil })
        m.muro(S, [-X + 0.2, Z - 1.6], [-X + 0.2, -Z + 1.6], 0, 12, [], { perfil })
        m.arquivolta(C, A, B, perfil.slice(2), 0.35, 0.2, 0.9)
        m.tira(C, A, B, 0, w, 8, 8.35, 0.25)
        const torre = (z, r, h1, h2, h3) => m.en(-X - 0.1, 0, z, 0, () => {
          const v = [{ u: r, v: 9.5, w: 0.6, h: 1.8, t: 'g' }]
          m.edificio(S, rect(-r, -r, r, r), h1, { pretil: 0.1, vanos: { 0: v, 2: v, 3: v } })
          m.prisma(C, rect(-r - 0.2, -r - 0.2, r + 0.2, r + 0.2), 8, 8.35, { base: true })
          m.prisma(C, rect(-r - 0.2, -r - 0.2, r + 0.2, r + 0.2), h1, h1 + 0.3, { base: true })
          const s = r - 0.25, g = h2 - h1
          for (let i = 0; i < 4; i++) m.en(0, h1 + 0.3, 0, i * Math.PI / 2, () => {
            m.muro(C, [-s, s], [s, s], 0, g, [{ u: s, v: 0.6, w: s * 0.8, h: g * 0.72, t: 'g', f: null, m: C, g: 0.12 }], { grueso: 0.35, perfil: [[0, 0], [2 * s, 0], [2 * s, g], [s, g + 1.5], [0, g]] })
            m.torno(C, s, s, [[0.28, 0.001], [0.24, g + 0.2], [0.3, g + 0.3], [0, g + 1.7]], 6)
          })
          m.torno(C, 0, 0, [[s * 0.98, h2 + 0.2], [s * 0.5, h2 + (h3 - h2) * 0.5], [0.05, h3]], 8, { facetado: true, fase: Math.PI / 8 })
          m.cruz('herreria', 0, h3 - 0.1, 0, 1.7, Math.PI / 2)
        })
        torre(Z - 1.4, 1.95, 14.2, 18, 27)
        torre(-Z + 1.4, 1.55, 13.8, 16.8, 24.5)
      })
    },
  },
  {
    id: 'chapitel-del-calvario', mira: 215, name: 'Chapitel del Calvario', ref: [-99.238549, 18.928968],
    fotos: ['Virgen del Calvario 2.JPG', 'Virgen del Calvario 3.JPG', 'Virgen de Guadalupe del Chapitel del Calvario, Cuernavaca.jpg'],
    nota: 'Humilladero de cuatro arcos con cúpula roja y la Virgen de Guadalupe al centro.',
    limpia: [rect(-5, -5, 5, 5)],
    hacer(m) {
      m.en(0, 0, 0, -0.136, () => {
        const S = 'cantera-gris', r = 3.3, H = 8.6
        for (let i = 0; i < 4; i++) m.en(0, 0, 0, i * Math.PI / 2, () => {
          m.muro(S, [-r, r], [r, r], 0, H, [{ u: r, v: 0, w: 3.7, h: 6.3, t: 'a', f: null, m: S, g: 0.35, s: 0.12 }], { grueso: 1.15 })
          for (const [x0, x1] of [[-r - 0.12, -1.8], [1.8, r + 0.12]]) { m.caja(S, x0, 0.001, r - 0.5, x1, 0.7, r + 0.16); m.caja(S, x0, 4.2, r - 0.5, x1, 4.5, r + 0.18) }
          m.caja(S, -r - 0.15, 7, r - 0.2, r + 0.15, 7.25, r + 0.15)
          m.caja(S, -r - 0.25, H - 0.25, r - 0.2, r + 0.25, H, r + 0.25)
          m.caja('rosa', -0.8, 7.35, r, 0.8, 8.25, r + 0.1)
          m.torno('rojo', r - 0.1, r - 0.1, [[0.3, H], [0.22, H + 0.3], [0.36, H + 0.6], [0.14, H + 0.9], [0.2, H + 1.05], [0, H + 1.25]], 8)
          m.baranda('herreria', [-1.85, r - 0.6], [1.85, r - 0.6], 0.05, 1.5, 0.25)
        })
        m.losa(S, rect(-r, -r, r, r), H)
        m.losa('vano', rect(-r, -r, r, r), 7.2, [], true)
        m.cupula('rojo', 0, 0, H, 2.9, 1.5, 24)
        m.prisma('rojo', rect(-0.75, -0.75, 0.75, 0.75), H + 1.2, H + 2.1)
        m.prisma('blanco', rect(-0.95, -0.95, 0.95, 0.95), H + 2.1, H + 2.3, { base: true })
        m.torno('rojo', 0, 0, [[0.3, H + 2.3], [0.2, H + 2.5], [0.45, H + 2.9], [0.3, H + 3.25], [0, H + 3.4]], 10)
        m.cruz('herreria', 0, H + 3.35, 0, 1.3, Math.PI / 2)
        m.torno('cantera', 0, 0, [[1.1, 0], [1.1, 0.4], [0.7, 0.6], [0.6, 1.6], [0.85, 1.8], [0, 1.8]], 8)
        m.figura('azul', 0, 1.8, 0, 2.3, 0, 'crema')
      })
    },
  },
  {
    id: 'centro-cultural-teopanzolco', mira: 70, name: 'Centro Cultural Teopanzolco', ref: [-99.223406, 18.930521],
    fotos: ['Teopanzolco cultural centre.jpg'],
    nota: 'Triángulo inclinado con graderío en cubierta y vestíbulo acristalado hacia la pirámide.',
    limpia: [[[-46, -12], [40, -45], [46, 44], [6, 43], [-37, 41]]],
    hacer(m) {
      const K = 'concreto', NE = [39.8, -43.6], SE = [39.2, 36], W = [-44.9, -11.5], hN = 13, hS = 4.2, hW = 3.6
      // lower plaza and the opposite triangle, both terraced
      m.prisma(K, [W, [-36, -6.4], [39.2, 36], [44.7, 41], [44.5, 43.6], [21, 42.4], [21, 31.6], [6.8, 31], [7, 41.6], [-35.9, 39.9], [-36, -6.4]].slice(1, 10), 0, 1.6)
      const n = m.fino ? 14 : 6
      for (let i = 0; i < n; i++) {
        const t = i / n, q = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]
        m.prisma(K, [q([38.6, 6], [2, 14.5], t), [38.6, 35.2], q([2, 14.5], [38.6, 35.2], 0)].slice(0, 3), 1.6 + 2.2 * t, 1.6 + 2.2 * (i + 1) / n)
      }
      m.prisma('azotea', rect(-22, 13, -8, 24), 1.6, 1.9)
      // tilted roof: seats run parallel to the west side
      const P = (p, y) => [p[0], y, p[1]], g = 0.9
      const alto = ([x, z]) => {
        const d = (SE[1] - W[1]) * (NE[0] - W[0]) - (SE[0] - W[0]) * (NE[1] - W[1])
        const a = ((x - W[0]) * (SE[1] - W[1]) - (z - W[1]) * (SE[0] - W[0])) / d, b = ((z - W[1]) * (NE[0] - W[0]) - (x - W[0]) * (NE[1] - W[1])) / d
        return hW + a * (hN - hW) + b * (hS - hW)
      }
      m.muro(K, NE, W, 0, 5, serie(9, largo(NE, W), u => ({ u, v: 1.2 + (1 - u / 91) * 3, w: 0.5, h: 0.9 })).slice(0, 5), { perfil: [[0, 0], [largo(NE, W), 0], [largo(NE, W), hW + 0.6], [0, hN + 0.6]] })
      m.muro(K, W, SE, 0, 3, [], { perfil: [[0, 0], [largo(W, SE), 0], [largo(W, SE), hS + 0.6], [0, hW + 0.6]] })
      // entrance front: sandstone frame, timber soffit and glass set back 6 m
      const L = largo(SE, NE), F = [SE, NE]
      m.muro(K, ...F, 0, 5, [], { perfil: [[0, 0], [1.4, 0], [1.4, hS - 0.8 + 0.15], [L - 1.4, hN - 1.1], [L - 1.4, 0], [L, 0], [L, hN + 0.6], [0, hS + 0.6]] })
      const G = [[SE[0] - 6, SE[1] - 3.6], [NE[0] - 6, NE[1] + 3]], LG = largo(...G)
      m.muro('vidrio', ...G, 0, 5, [], { perfil: [[0, 0], [LG, 0], [LG, hN - 1.4], [0, hS - 0.9]] })
      for (let i = 0; i <= (m.fino ? 40 : 16); i++) { const u = i / (m.fino ? 40 : 16) * LG; m.tira('madera', ...G, u - 0.08, u + 0.08, 0, hS - 0.9 + (hN - hS - 0.5) * u / LG, 0.35) }
      m.quad('madera', P([SE[0], SE[1] - 1.4], hS - 0.7), P(G[0], hS - 0.9), P(G[1], hN - 1.4), P([NE[0], NE[1] + 1.4], hN - 1.1))
      m.muro(K, [NE[0] - 7, NE[1] + 3.8], [NE[0], NE[1] + 1.4], 0, 4, [], { perfil: [[0, 0], [7.4, 0], [7.4, hN - 1], [0, hN - 1.3]] })
      m.losa('cantera', [[SE[0] - 6, SE[1] - 3], [SE[0], SE[1]], [NE[0], NE[1]], [NE[0] - 6, NE[1] + 2.4]].reverse(), 0.2)
      const filas = m.fino ? 36 : 10
      const en = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]
      for (let i = 0; i < filas; i++) {
        const t0 = i / filas, t1 = (i + 1) / filas
        const a = en(W, NE, t0), b = en(W, SE, t0), c = en(W, SE, t1), d = en(W, NE, t1)
        const ya = alto(a), yb = alto(b)
        m.quad(K, P(b, yb), P(c, yb), P(d, ya), P(a, ya))
        m.quad(K, P(d, ya), P(c, yb), P(c, alto(c)), P(d, alto(d)))
      }
      // solid parapets
      for (const [p, q] of [[W, NE], [SE, W], [NE, SE]]) {
        const c = [(W[0] + NE[0] + SE[0]) / 3, (W[1] + NE[1] + SE[1]) / 3], s = x => en(x, c, 0.018), yp = alto(p) + 0.6, yq = alto(q) + 0.6
        m.quad(K, P(q, yq), P(p, yp), P(s(p), yp), P(s(q), yq)); m.quad(K, P(s(q), yq), P(s(p), yp), P(s(p), yp - g), P(s(q), yq - g))
      }
      m.escalera(K, [48, 34], [48, -42], 0, 0.2, 7)
    },
  },
  {
    id: 'mmac-juan-soriano', campanas: false, mira: 235, name: 'Museo Morelense de Arte Contemporáneo Juan Soriano', ref: [-99.230481, 18.923093],
    fotos: ['Museo Morelense de Arte Contemporáneo Juan Soriano.jpg', 'Ave en la entrada del Museo Morelense de Arte Contemporáneo Juan Soriano.jpg'],
    nota: 'Volúmenes de concreto blanco con el ave de Juan Soriano en el acceso.',
    limpia: [[[-33, -20], [33, -17], [33, 8], [-9, 8], [-9, 16], [-29, 16], [-33, 6]]],
    hacer(m) {
      m.en(0, 0, -2, 0.034, () => {
        const B = 'blanco'
        m.edificio(B, rect(-31.6, -16.5, 31.6, 7.6), 4.6, { techo: 'azotea-gris', vanos: { 3: [{ u: 9, v: 0.4, w: 7, h: 3, f: 'vidrio', d: 1.5, reja: 'blanco' }], 2: serie(6, 63.2, u => ({ u, v: 0.8, w: 5, h: 2.2, f: 'vidrio', d: 0.8 })) } })
        // raised box with a dark recess below
        m.edificio('vidrio', rect(-29.5, -14.8, -13, 5.8), 6.6, { y0: 4, pretil: 0.1 })
        const c = rect(-32, -17, -11.6, 7.8)
        m.losa(B, c, 6.6, [], true)
        m.edificio(B, c, 17, { y0: 6.6, techo: 'azotea-gris', patios: [], vanos: { 3: [{ u: 7, v: 0.9, w: 2.9, h: 3.1, f: 'vano', d: 1.6 }], 2: [{ u: 9, v: 2, w: 7, h: 1.4, f: 'vidrio', d: 0.6 }] } })
        m.prisma('azotea-gris', rect(-26, -11, -17, 1), 16.3, 17.6)
        m.edificio(B, rect(-11.6, -14.5, 9.5, 5.6), 11, { techo: 'azotea-gris', vanos: { 2: serie(3, 21, u => ({ u, v: 5, w: 5.4, h: 3.8, f: 'vidrio', d: 0.6, reja: 'blanco' })) } })
        for (let i = 0; i < 6; i++) { const x = -10.6 + i * 3.35; m.quad('vidrio', [x, 10.4, 4.6], [x + 2.7, 12, 4.6], [x + 2.7, 12, -13.6], [x, 10.4, -13.6]); m.quad(B, [x + 2.7, 10.3, 4.6], [x + 2.7, 10.3, -13.6], [x + 2.7, 12, -13.6], [x + 2.7, 12, 4.6]) }
        m.edificio(B, rect(9.5, -16, 31.6, 7.4), 13.5, { techo: 'azotea-gris', vanos: { 1: [{ u: 12, v: 3, w: 8, h: 6, f: 'vidrio', d: 1, reja: 'blanco' }] } })
        m.prisma('vidrio', rect(12, -13, 29, 4.5), 12.8, 14.2)
        m.prisma(B, rect(-27.8, 7.6, -9.9, 16.5), 0, 2.2)
        m.escalera('piedra-oscura', [-46, -13], [-46, 5], 0, 2.4, 13.5)
        // the bird
        m.en(-34.5, 2.4, 3.4, 0, () => {
          m.torno('bronce', -0.35, 0, [[0.12, 0.001], [0.14, 1.2]], 6); m.torno('bronce', 0.35, 0, [[0.12, 0.001], [0.14, 1.2]], 6)
          m.torno('bronce', 0, 0, [[0, 1], [0.6, 1.35], [0.75, 1.8], [0.45, 2.3], [0.22, 2.8], [0.2, 3.3], [0.28, 3.55], [0, 3.85]], 12)
          m.piramide('bronce', rect(-0.12, -0.12, 0.12, 0.12), 3.5, 3.6, [-0.9, 0])
          m.prisma('bronce', [[0.4, -0.25], [1.7, -0.4], [1.7, 0.4], [0.4, 0.25]], 1.7, 2.1, { base: true })
        })
      })
    },
  },
  {
    id: 'acueducto-de-amanalco', mira: 170, name: 'Acueducto de Amanalco', ref: [-99.236419, 18.928252],
    fotos: ['Montaje de Cuernavaca.jpg'],
    nota: 'Trazo de OpenStreetMap; el número y la altura de los arcos son aproximados.',
    limpia: [[[-24, 6], [20, -12], [25, -6], [-20, 13]]],
    hacer(m) {
      m.en(0, 0, 0, Math.atan2(-17.6, 43.6), () => {
        const L = 47
        m.muro('mamposteria', [-L / 2, 0.8], [L / 2, 0.8], 0, 8, serie(8, L, u => ({ u, v: 0, w: 4.3, h: 6.4, t: 'a', f: null, m: 'tezontle', g: 0.25, s: 0.05 })), { grueso: 1.6 })
        m.caja('cantera-gris', -L / 2, 8, -0.95, L / 2, 8.2, 0.95)
        for (const z of [-0.95, 0.65]) m.caja('mamposteria', -L / 2, 8.2, z, L / 2, 8.6, z + 0.3)
      })
    },
  },
]

function circulo(u, v, r, n) { return Array.from({ length: n }, (_, i) => { const q = i / n * Math.PI * 2; return [u + r * Math.cos(q), v + r * Math.sin(q)] }) }

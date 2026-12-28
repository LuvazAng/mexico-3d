"""Architecture of Teopanzolco, structure by structure.

Plan: drawn over an aerial photograph, checked against OpenStreetMap.
Published sizes (B. Konieczna, INAH Morelos, El Tlacuache 1092): the inner base stands 9.30 m over the floor of the
moat, on a 0.50 m bench; first body 4 m; the upper 2 m of each body stand out as a band that ends in a ledge 0.30 m
wide; double stairs of 32 steps at 45 degrees; temple walls 2 m high. A cannon ball broke the front of the Temple of
Tezcatlipoca during the Revolution (El Tlacuache 1010). Every other height comes from photographs and is approximate.
"""
import math
from mathutils import Vector
from mathutils.geometry import tessellate_polygon
from obra import area, ccw, meter
from teopanzolco_terreno import FOSO, LEVEL

EP, ES, PL, MU, ESC = 'Estructuras principales', 'Estructuras secundarias', 'Plataformas', 'Muros', 'Escalinatas'
ZC = 6.0            # top of the outer base
ZT = FOSO + 9.3     # floor of the temples
ZE = LEVEL['Pie del Templo de Tezcatlipoca']


def rect(x0, y0, x1, y1):
    return [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]


def hueco(p, mat, fuera, dentro, z):
    """flat floor with a hole"""
    pts = fuera + dentro
    for t in tessellate_polygon([[Vector((*q, 0)) for q in L] for L in (fuera, dentro)]):
        q = [pts[i] for i in t]
        p.cara(mat, *[(*c, z) for c in (q if area(q) > 0 else q[::-1])])


def alfarda(p, x0, x1, y0, y1, z0, z1, lado='piedra', q=0.45):
    """balustrade that climbs from x0 to x1 between y0 and y1 (x1 > x0: towards the east)"""
    A = [(x0 - 0.2, z0 - 0.5), (x0 - 0.1, z0 + q), (x1, z1 + q * 0.35), (x1, z0 - 0.5)]
    P = lambda y, a: (a[0], y, a[1])
    p.quad(lado, P(y1, A[0]), P(y0, A[0]), P(y0, A[1]), P(y1, A[1]))
    p.quad(lado, P(y1, A[1]), P(y0, A[1]), P(y0, A[2]), P(y1, A[2]))
    p.cara(lado, *[P(y0, a) for a in A[::-1]])
    p.cara(lado, *[P(y1, a) for a in A])


def basamento_exterior(O):
    B = [(-3.5, -40.6), (29.6, -42.0), (29.2, 7.6), (-3.3, 9.6)]
    A = meter(B, [3.5, 3.9, 3.7, 3.4])
    n, s = -0.1, -30.9        # the double stairs stand between these two
    at = lambda P, Q, y: (P[0] + (Q[0] - P[0]) * (y - P[1]) / (Q[1] - P[1]), y)
    with O.parte('Gran Basamento, etapa exterior', EP) as p:
        def cara(a, b, c, d):
            k = 0.8 / ZC
            a, b = [tuple(q[i] + (q[i] - r[i]) * k for i in (0, 1)) for q, r in ((a, d), (b, c))]
            p.quad('piedra', (*a, -0.8), (*b, -0.8), (*c, ZC), (*d, ZC))
        for i in range(3):
            cara(B[i], B[i + 1], A[i + 1], A[i])
        # the west side is only seen beside the stairs
        cara(B[3], at(B[3], B[0], n - 0.4), at(A[3], A[0], n - 0.4), A[3])
        cara(at(B[3], B[0], s + 0.4), B[0], A[0], at(A[3], A[0], s + 0.4))
        x = -4.6
        aN, aS = at(A[3], A[0], n), at(A[3], A[0], s)
        p.quad('piedra', (aN[0], n, -0.8), (x, n, -0.8), (x, n, ZC), (aN[0], n, ZC))
        p.quad('piedra', (x, s, -0.8), (aS[0], s, -0.8), (aS[0], s, ZC), (x, s, ZC))
        H = [(-3.5, -28.6), (10.4, -28.6), (10.4, -34.6), (23.2, -34.6), (23.2, 2.9), (10.6, 2.9), (10.6, -2.9), (-3.5, -2.9)]
        hueco(p, 'empedrado', [A[0], A[1], A[2], A[3], aN, (x, n), (x, s), aS], H, ZC)
        for a, b in zip(H, H[1:] + H[:1]):
            p.quad('piedra', (*b, FOSO - 0.4), (*a, FOSO - 0.4), (*a, ZC), (*b, ZC))
        p.tapa('piso', H, FOSO)
        # low bench at the foot of both wings
        p.cuerpo([(-4.6, n - 0.2), (-3.0, n - 0.2), (-2.8, 10.2), (-4.4, 10.3)], 0, 0.5, 0.1, tapa='empedrado')
        p.cuerpo([(-4.8, -41.3), (-3.2, -41.3), (-3.0, s + 0.2), (-4.6, s + 0.2)], 0, 0.5, 0.1, tapa='empedrado')
    with O.parte('Gran Basamento, escalinatas exteriores', ESC) as p:
        for a, b in ((n, -14.1), (-16.9, s)):
            p.escalera((-9.7, a), (-9.7, b), 5.1, 0, ZC, 3.0, 0.3)
        # sunken wall between both
        p.quad('piedra', (-7.0, -14.1, -0.6), (-7.0, -16.9, -0.6), (-4.6, -16.9, ZC), (-4.6, -14.1, ZC))
    with O.parte('Altar frente a la escalinata', 'Elementos decorativos', 0.6) as p:
        p.cuerpo(rect(-18.9, -16.5, -16.7, -14.3), 0, 0.32, 0.06, tapa='empedrado')


def con_banda(p, P, z0, z1, tapa):
    """sloping body whose upper 2 m stand out; gives back the outline of the next one"""
    A = p.cuerpo(P, z0, z1 - 2, 0.5, piso=False)
    A = p.cuerpo(meter(A, -0.13), z1 - 2, z1, 0.3, tapa=tapa, hundir=0.01)
    return meter(A, 0.3)


def subestructura(O):
    P = rect(4.4, -31.2, 20.7, -0.8)
    with O.parte('Subestructura con los templos dobles', EP) as p:
        p.cuerpo(meter(P, -0.45), FOSO, FOSO + 0.5, 0.05, tapa='empedrado')
        Q = con_banda(p, P, FOSO + 0.5, FOSO + 4.5, 'empedrado')
        con_banda(p, Q, FOSO + 4.5, ZT, 'losa')
    with O.parte('Adosamiento norte', ES) as p:
        p.cuerpo(rect(12, -3.4, 20.3, 1.5), FOSO, FOSO + 5.9, 0.5, 'ruina', 'pasto')
    with O.parte('Escalinatas de los templos', ESC) as p:
        for a, b in ((-5.0, -15.0), (-17.0, -27.0)):
            p.escalera((-2.8, a), (-2.8, b), 9.3, FOSO, ZT, 1.5, 9.3 / 32)
            for y in (a - 0.75, b + 0.75):
                # blocks that end each stretch of the balustrades
                p.pilar(2.0, y, FOSO + 4.8, 1.5, 1.5, 1.35, mat='piedra')
                p.pilar(5.9, y, ZT - 0.8, 1.3, 1.5, 2.2, mat='piedra')
    for nombre, y0, y1, xf in (('Templo de Tláloc', -14.1, -6.9, 14.1), ('Templo de Huitzilopochtli', -26.4, -18.0, 14.6)):
        with O.parte(nombre, EP, 0.8) as p:
            xa, k = 10.0, 1.7
            p.muro([(xa, y1 - k), (xa, y1), (xf, y1), (xf, y0), (xa, y0), (xa, y0 + k)], ZT, 2.0, 0.85, 0.08)
            # bench against the three walls
            p.cuerpo(rect(xf - 1.15, y0 + 0.4, xf - 0.4, y1 - 0.4), ZT, ZT + 0.5, 0.03, tapa='losa', hundir=0.1)
            # pillars of the lost roof, wider at the foot
            for y in (y1 + 0.3, y0 - 0.3):
                p.cuerpo(rect(7.6, y - 0.7, 9.0, y + 0.7), ZT, ZT + 0.65, 0.16, tapa='piedra', hundir=0.1)
                p.pilar(8.3, y, ZT + 0.6, 0.95, 0.95, 1.3, mat='piedra')


def poniente(O):
    def disco(x, y, r, n=30):
        return [(x + r * math.cos(6.28318 * i / n), y + r * math.sin(6.28318 * i / n)) for i in range(n)]
    with O.parte('Basamento de Ehécatl', EP, 1.3) as p:
        p.cuerpo(disco(-64.7, 52.6, 7.8), 0, 1.6, 0.35, tapa='empedrado')
        p.cuerpo(rect(-59, 48.6, -56.6, 57.2), 0, 1.6, 0.1, tapa='empedrado')
        p.escalera((-54.4, 48.6), (-54.4, 57.2), 2.3, 0, 1.6, 1.4, 0.3)
    with O.parte('Plataforma pequeña del norte', PL) as p:
        p.cuerpo(rect(-59.8, 38, -54, 43.6), 0, 0.9, 0.3, tapa='empedrado')
    with O.parte('Plataforma circular', PL, 1.2) as p:
        p.cuerpo(disco(-61.5, 23.2, 4.5, 24), 0, 1.2, 0.25, tapa='empedrado')
        p.escalera((-55.0, 20), (-55.0, 25.6), 2.6, 0, 1.2, 1.0, 0.3)
        p.cuerpo(rect(-59, 20, -57.4, 25.6), 0, 1.2, 0.05, tapa='empedrado')
    with O.parte('Plataforma 1 del poniente', PL) as p:
        p.cuerpo(rect(-65, 6.2, -59.4, 14.7), 0, 1.35, 0.3, tapa='empedrado')
        p.escalera((-55.8, 7.2), (-55.8, 13.5), 3.7, 0, 1.35, 1.2, 0.27)
    with O.parte('Plataforma 2 del poniente', PL) as p:
        p.cuerpo([(-65, -6.8), (-58.6, -6.8), (-57.4, -5.2), (-57.4, 2.4), (-59.4, 3.3), (-65, 3.3)], 0, 1.35, 0.3, tapa='empedrado')
    with O.parte('Plataforma 3 del poniente', PL) as p:
        p.cuerpo(rect(-63.7, -19.7, -58.7, -9.2), 0, 1.35, 0.35, tapa='empedrado')
    with O.parte('Plataforma 4 del poniente', PL) as p:
        A = p.cuerpo(rect(-64.2, -31, -56.8, -22.4), 0, 1.35, 0.3, tapa='empedrado', piso=False)
        hueco(p, 'empedrado', A, rect(-61.6, -28.2, -59.6, -25.2), 1.35)
        B = rect(-61.6, -28.2, -59.6, -25.2)
        for a, b in zip(B, B[1:] + B[:1]):
            p.quad('piedra', (*b, 0.7), (*a, 0.7), (*a, 1.35), (*b, 1.35))
        p.tapa('pasto', B, 0.8)
    with O.parte('Plataforma larga del poniente', PL) as p:
        p.cuerpo([(-73.2, -27), (-67.4, -27), (-67.6, -18), (-66.3, -17.5), (-66.5, -12.4), (-68.6, -9), (-68.8, -2), (-67.7, -1), (-67.7, 3), (-69, 6.2), (-73.2, 6)], 0, 0.75, 0.15, 'ruina', 'empedrado')
        p.muro([(-70.4, -26), (-70.4, -12)], 0.75, 0.35, 0.6, 0.5)
        p.muro([(-72.6, -21), (-68, -21)], 0.75, 0.35, 0.6, 0.5)
    with O.parte('Cimientos del poniente', MU) as p:
        p.muro([(-69, 23), (-67.6, 23), (-67.6, 11.6), (-69, 11.6)], 0, 0.45, 0.6, 0.5, 'ruina', 'ruina')


def sur(O):
    with O.parte('Edificio 2 (Palacio)', EP) as p:
        p.cuerpo([(-34.7, -57.3), (-24.7, -57.3), (-24.7, -53), (-15.3, -53), (-15.3, -44.6), (-13.9, -44.6), (-13.9, -41.4), (-21, -41.4), (-37, -41.4), (-45, -41.4), (-45, -44.4), (-43.8, -44.4), (-43.8, -52.4), (-34.7, -52.4)], 0, 1.4, 0.18, tapa='empedrado')
        # wide stairs to the plaza: from the north, climbing south
        p.escalera((-21.2, -39.9), (-36.8, -39.9), 1.6, 0, 1.4, 1.0, 0.28)
    with O.parte('Cimientos del sur', MU) as p:
        for w in ([(-62.5, -56), (-62.5, -51.2), (-55, -51.2), (-55, -54.8), (-46.4, -54.8), (-46.4, -60)], [(-18.2, -61), (-16.8, -66.4), (-3, -66.2)]):
            p.muro(w, 0 if w[0][1] > -60 else -0.9, 0.4, 0.55, 0.5, 'ruina', 'ruina')


def norte(O):
    with O.parte('Plataforma 12', PL) as p:
        p.cuerpo([(10.4, 24), (18.6, 23.4), (18.8, 47.6), (10.2, 47.8)], 0, 0.45, 0.06, tapa='pasto')
        p.muro([(8.8, 25.6), (8.8, 31.6)], 0, 0.5, 0.9, 0.35)
        p.muro([(8.8, 33.4), (8.8, 40)], 0, 0.5, 0.9, 0.35)


def tezcatlipoca(O):
    z = ZE
    z1, z2 = z + 3.2, z + 4.7
    with O.parte('Templo de Tezcatlipoca', EP) as p:
        # core, open where the shot tore the front apart
        p.cuerpo([(58.6, -20.8), (74, -20.8), (74, -3), (58.6, -3), (58.6, -13.0), (65.4, -13.9), (66, -16.6), (59.6, -18.4)], z, z1, [0.4, 0.4, 0.4, 0.3, 0.5, 0.9, 0.9, 0.4], tapa='pasto')
        p.cuerpo([(67.6, -19.6), (73.2, -19.6), (73.2, -4), (62.6, -4), (62.6, -12.6), (67.4, -13.6)], z1, z2, [0.3, 0.3, 0.3, 0.2, 0.5, 0.6], tapa='pasto')
        p.cuerpo([(57.4, -18.6), (60, -18.8), (66.6, -17.4), (66.2, -13.4), (58, -12.8)], z, z + 1.1, [0.5] * 5, 'ruina', 'pasto')
        p.cuerpo([(60, -17.6), (66.4, -17.2), (66.2, -13.6), (61, -13.6)], z + 0.9, z + 2.2, [0.9, 0.5, 0.9, 1.6], 'ruina', 'pasto')
    with O.parte('Templo de Tezcatlipoca, alas', EP) as p:
        p.cuerpo(rect(58.6, -4.6, 67.7, 3.7), z, z + 2.9, 0.4, tapa='empedrado')
        p.cuerpo(rect(58.2, -29.2, 67.8, -20.2), z, z + 1.5, 0.3, tapa='pasto')
        p.cuerpo(rect(62.4, -28.9, 67.5, -20.2), z + 1.4, z + 2.8, 0.3, tapa='empedrado', hundir=0.2)
        p.cuerpo(rect(67, -23.4, 79.6, -2.8), z, z + 1.0, 0.12, 'ruina', 'pasto')
    with O.parte('Templo de Tezcatlipoca, escalinata', ESC) as p:
        alfarda(p, 55.2, 58.9, -5.2, -2.8, z, z1)
        p.escalera((55.2, -5.2), (55.2, -13.1), 3.7, z, z1, 0, 0.29)
        p.escalera((60.8, -5.4), (60.8, -12.0), 1.9, z1, z2, 0, 0.3)
        # what is left of the south half
        p.escalera((55.2, -13.1), (55.2, -18.5), 1.3, z, z + 1.0, 0, 0.29)
        p.cuerpo(rect(56.4, -18.6, 58.6, -13.1), z, z + 1.0, 0.05, 'ruina', 'ruina')
        p.cuerpo(rect(55.1, -20.9, 58.4, -18.5), z, z + 1.7, [0.1, 0.1, 0.1, 0.5], tapa='empedrado')


def todo(O):
    for f in (basamento_exterior, subestructura, poniente, sur, norte, tezcatlipoca):
        f(O)

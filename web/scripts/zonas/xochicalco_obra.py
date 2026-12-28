"""Architecture of Xochicalco, structure by structure.

Plan: measured over aerial photographs, checked against the plan INAH shows at the entrance and OpenStreetMap.
Known sizes: South ball court 70 x 35 m, East 51 x 27 m, North 67 x 23 m (INAH Morelos, El Tlacuache 1236);
Temple of the Feathered Serpents 21 x 19.6 m. Heights come from photographs and are approximate. Inner walls of
the rooms of the east wing, the north terrace and the Palace are simplified.
"""
import math
from obra import ccw, meter
from xochicalco_terreno import LEVEL, NIVELES, suelo

EP, ES, PL, MU = 'Estructuras principales', 'Estructuras secundarias', 'Plataformas', 'Muros'
POLI = {n: P for n, _, P in NIVELES}
Z0 = LEVEL['Plaza de la Estela de los Dos Glifos']
Z1 = LEVEL['Terraza de la Gran Pirámide']
Z2 = LEVEL['Plaza Principal']
ZP = LEVEL['Patio de los pórticos']
ZE = LEVEL['Patio de las escalinatas']
ZN = LEVEL['Terraza norte']
ZJN = LEVEL['Juego de Pelota Norte']
ZJE = LEVEL['Juego de Pelota Este']
ZJS = LEVEL['Juego de Pelota Sur']
ZW = LEVEL['Ala poniente de la Acrópolis']
ZX = LEVEL['Extremo norte de la Acrópolis']


def pie(x, y):
    return float(suelo([x], [y])[0])


def marco(o, a, b):
    """local frame: s along a -> b, t to its left; gives back a function to the plan"""
    d = math.dist(a, b)
    ux, uy = (b[0] - a[0]) / d, (b[1] - a[1]) / d
    return lambda s, t: (o[0] + ux * s - uy * t, o[1] + uy * s + ux * t)


def plaza_estela(O):
    with O.parte('Altar de la Estela de los Dos Glifos', EP, 0.8) as p:
        A = p.cuerpo([(46, -38.3), (57, -38.3), (57, -27.8), (46, -27.8)], Z0, Z0 + 1.35, 0.35, piso=False)
        B = meter(A, 0.75)
        for i in range(4):
            j = (i + 1) % 4
            p.quad('piedra', (*A[i], Z0 + 1.35), (*A[j], Z0 + 1.35), (*B[j], Z0 + 1.35), (*B[i], Z0 + 1.35))
            p.quad('piedra', (*B[i], Z0 + 1.35), (*B[j], Z0 + 1.35), (*B[j], Z0 + 0.85), (*B[i], Z0 + 0.85))
        p.tapa('pasto', B, Z0 + 0.85)
        p.escalera((58.7, -36.2), (58.7, -30), 2.0, Z0, Z0 + 1.35, 0.8, 0.27)
    with O.parte('Estela de los Dos Glifos', 'Elementos decorativos', 0.4) as p:
        p.cuerpo([(49.4, -33.1), (50.1, -33.1), (50.1, -32.7), (49.4, -32.7)], Z0 + 0.85, Z0 + 3.75, 0.03, 'estela', 'estela', 0.1)
        O.estela = ((49.4, -33.1), (50.1, -33.1), Z0 + 0.95, Z0 + 3.65)

    with O.parte('Templo poniente (Estructura D)', EP) as p:
        A = p.cuerpo([(3.6, -42), (24.4, -42), (24.4, -20.8), (3.6, -20.8)], Z0, Z0 + 3.9, 0.9, 'piedra', 'pasto')
        p.escalera((28.2, -38.4), (28.2, -26), 4.6, Z0, Z0 + 3.9, 2.4, 0.3)
        z = Z0 + 3.9
        T = p.cuerpo([(6.2, -39.2), (20.4, -39.2), (20.4, -23.2), (6.2, -23.2)], z, z + 0.35, 0.05, 'piedra', 'estuco')
        w = [(18.9, -24.2), (7.2, -24.2), (7.2, -38.2), (18.9, -38.2)]
        p.muro(w, z + 0.3, 1.9, 1.5, 0.1, talud=0.25)
        p.muro([(11, -24.6), (11, -29)], z + 0.3, 1.5, 0.8, 0.2)
        p.muro([(11, -33.5), (11, -37.8)], z + 0.3, 1.5, 0.8, 0.2)
        for y in (-28.4, -33.6):
            p.pilar(18.6, y, z + 0.3, 1.3, 1.4, 1.75)
    with O.parte('Templo oriente (Estructura C)', EP) as p:
        p.cuerpo([(79, -46.3), (90, -46.3), (90, -43), (101.6, -43), (101.6, -20.4), (90, -20.4), (90, -18.4), (79, -18.4)], Z0, Z0 + 4.1, 0.9, 'piedra', 'pasto')
        p.escalera((75.2, -25.6), (75.2, -40), 4.7, Z0, Z0 + 4.1, 2.4, 0.3)
        z = Z0 + 4.1
        p.cuerpo([(84.2, -40.4), (99.6, -40.4), (99.6, -23), (84.2, -23)], z, z + 0.35, 0.05, 'piedra', 'estuco')
        p.muro([(85.2, -24), (98.6, -24), (98.6, -39.4), (85.2, -39.4)], z + 0.3, 1.9, 1.4, 0.1, talud=0.25)
        p.muro([(93, -24.5), (93, -28.4)], z + 0.3, 1.5, 0.8, 0.2)
        p.muro([(93, -34.8), (93, -39)], z + 0.3, 1.5, 0.8, 0.2)
        for x in (85.6, 89.8):
            for y in (-29.4, -34):
                p.pilar(x, y, z + 0.3, 1.3, 1.3, 1.75)

    def portico(p, x0, x1, y0, y1, cruces):
        p.cuerpo([(x0, y0), (x1, y0), (x1, y1), (x0, y1)], Z0, Z0 + 0.45, 0.08, 'piedra', 'piso')
        ym = (y0 + y1) / 2 + 0.2
        p.muro([(x0 + 0.6, ym), (x1 - 0.6, ym)], Z0 + 0.45, 1.3, 1.0, 0.35)
        p.muro([(x0 + 0.6, ym), (x0 + 0.6, y1 - 0.6), (x1 - 0.6, y1 - 0.6), (x1 - 0.6, ym)], Z0 + 0.45, 1.0, 0.8, 0.5)
        for x in cruces:
            p.muro([(x, ym), (x, y1 - 0.8)], Z0 + 0.45, 0.9, 0.7, 0.4)
        n = round((x1 - x0) / 4)
        p.fila((x0 + 2.5, y0 + 1.1), (x1 - 2.5, y0 + 1.1), n, Z0 + 0.45, alto=0.7)
    with O.parte('Pórtico surponiente', ES) as p:
        portico(p, 10, 33.6, -66.4, -57, (17, 26.6))
        p.cuerpo([(7, -67), (10, -67), (10, -56), (7, -56)], Z0, Z0 + 0.8, 0.1, 'piedra', 'piso')
    with O.parte('Pórtico suroriente', ES) as p:
        portico(p, 64, 87.6, -67.4, -58, (70.2, 81))
    with O.parte('Conjunto suroriente', ES) as p:
        p.cuerpo([(89, -66.4), (103.4, -67.6), (104, -46), (97, -45), (96, -52), (89, -53)], Z0, Z0 + 0.6, 0.1, 'piedra', 'piso')
        for w in ([(89.6, -53.6), (95.6, -53), (95.6, -66)], [(89.6, -53.6), (89.6, -66), (103, -67)], [(97.6, -46), (103.2, -47), (102.8, -67)], [(97.6, -46), (98.4, -60), (98, -66.6)], [(89.8, -58.5), (95.4, -58.5)], [(98.4, -53), (102.6, -53)], [(98.4, -60), (102.6, -60)]):
            p.muro(w, Z0 + 0.6, 1.3, 0.8, 0.45)
    with O.parte('Conjunto nororiente', ES) as p:
        p.cuerpo([(89.8, -20), (106.8, -20.6), (106, -5), (101, -1.4), (90.6, -6)], Z0, Z0 + 0.7, 0.15, 'piedra', 'piso')
        for w in ([(90.4, -17), (91.2, -6.8), (101, -2.4), (105.4, -5.6), (106, -19)], [(90.4, -17), (106, -17.4)], [(97, -4.6), (97, -16.8)], [(91, -11), (97, -11)], [(97, -9), (105.4, -9)], [(102.4, -9), (102.6, -17)]):
            p.muro(w, Z0 + 0.7, 1.3, 0.8, 0.45)
    with O.parte('Escalinata sur de acceso', 'Escalinatas') as p:
        za = LEVEL['Acceso sur']
        p.escalera((44, -86), (66.5, -86), 7, za, Z0, 1.4, 0.3)
        p.contencion([(66.5, -79), (98, -79)], Z0, lambda x, y: za)
        p.contencion([(28, -79), (44, -79)], Z0, lambda x, y: za)


def gran_piramide(O):
    # stepped front of the terrace, in two wings beside the stairs
    with O.parte('Gran Pirámide, cuerpo bajo', EP) as p:
        p.gradas([(5.4, 1.2), (34, 1.2)], Z0, Z1, 5, 2.75, tapa=('pasto',))
        p.gradas([(70, 1.2), (99.4, 1.2)], Z0, Z1, 5, 2.75, tapa=('pasto',))
        p.contencion([(98.6, 14.6), (100.4, 31)], Z1 + 0.05, pie, 1.2, 0.3)
        p.escalera((33.2, 0), (71, 0), 15.6, Z0, Z1, 4.0, 0.31, roto=(0.52, 1.01, 'pasto'))
    with O.parte('Gran Pirámide', EP) as p:
        zc = 19.6
        # back and sides: tall battered walls; front half: stepped bodies
        P = [(36.4, 36), (69.2, 36), (69.2, 53), (36.4, 53)]
        p.cuerpo(P, Z1, Z1 + 5.2, [0, 1.5, 1.6, 1.5], 'piedra', 'piedra')
        Q = [(38.4, 34), (67.4, 34), (67.4, 50.6), (38.4, 50.6)]
        p.cuerpo(Q, Z1 + 5.2, zc, [0, 3.4, 3.2, 3.4], 'piedra', 'pasto', 0.3)
        n, h = 6, (zc - Z1) / 6
        for i in range(n):
            z, a, b, y = Z1 + h * i, 33 + 1.72 * i, 71.6 - 1.72 * i, 17.8 + 2.66 * i
            p.cuerpo([(a, y), (b, y), (b, 39.2), (a, 39.2)], z, z + h, [0.55, 0.5, 0, 0.5], 'piedra', 'pasto' if i < n - 1 else 'pasto', 0.4)
        # first stage: ruined core of the front stairs
        p.escalera((45.6, 15.3), (59.4, 15.3), 15.8, Z1, zc, 1.5, 0.33, 'piedra', roto=(0.13, 1.01, 'ruina'))
        z = zc
        p.muro([(43.8, 36.5), (43.8, 48), (62, 48), (62, 36.5)], z, 0.35, 1.2, 0.6)
    with O.parte('Escalones poniente de la Gran Pirámide', EP) as p:
        p.gradas([(-5, 57), (-5, 15)], ZP, Z1, 5, 2.7, tapa=('piedra', 'pasto'))
        p.cuerpo([(-4.4, 9), (11, 7), (11, 20.5), (-4.4, 20.5)], ZP, ZP + 3.4, 1.2, 'piedra', 'pasto')


def patio_porticos(O):
    with O.parte('Pórticos del poniente', ES) as p:
        for x0, x1 in ((-40, -23.6), (-20.4, -4.4)):
            p.cuerpo([(x0, 11.4), (x1, 11), (x1, 20), (x0, 20.6)], ZP, ZP + 0.5, 0.1, 'piedra', 'piso')
            p.muro([(x0 + 0.6, 19.8), (x0 + 0.6, 12.2), (x1 - 0.6, 11.8), (x1 - 0.6, 19.2)], ZP + 0.5, 1.4, 0.9, 0.4)
            p.muro([(x0 + 0.6, 16), (x0 + 6, 16)], ZP + 0.5, 1.1, 0.8, 0.4)
            p.muro([(x1 - 6, 15.6), (x1 - 0.6, 15.5)], ZP + 0.5, 1.1, 0.8, 0.4)
            p.fila((x0 + 2.6, 19.6), (x1 - 2.6, 19.2), 4, ZP + 0.5, alto=0.7)
    # stairs and porticoes that climb from the patio to the main plaza
    with O.parte('Escalera y pórticos', EP) as p:
        zm = ZP + 4.4
        p.cuerpo([(-36, 58), (-3, 54), (-3, 67), (-34, 71)], ZP, zm, [0.8, 0.2, 0.1, 0.8], 'piedra', 'piso')
        p.escalera((-27, 53.2), (-15.6, 51.8), 6, ZP, zm, 2.4, 0.3)
        p.cuerpo([(-31, 70), (-5, 66.5), (-3.4, 79), (-28.6, 82)], zm, ZE, [0.6, 0.2, 0.1, 0.6], 'piedra', 'piso')
        p.escalera((-26, 65), (-16, 63.7), 5.4, zm, ZE, 1.6, 0.3)
        p.cuerpo([(-28.6, 79.4), (-4.6, 76.2), (-3.4, 85), (-27, 88.2)], ZE, ZE + 0.6, 0.1, 'piedra', 'piso')
        p.muro([(-28, 80.2), (-26.8, 87.4), (-4.2, 84.4), (-5.4, 77.2)], ZE + 0.6, 1.7, 1.0, 0.35)
        p.fila((-25.4, 79.9), (-8, 77.6), 5, ZE + 0.6, alto=0.9)
        p.cuerpo([(-12, 60), (6, 57.6), (7, 66), (-10.6, 68)], zm, zm + 1.2, 0.2, 'piedra', 'piso')
        p.muro([(-11.4, 61), (5.4, 58.6), (6.2, 65), (-10.2, 67.2)], zm + 1.2, 1.5, 0.9, 0.4, cerrado=True)
        p.muro([(-3.4, 60), (-2.6, 66)], zm + 1.2, 1.2, 0.8, 0.4)
    with O.parte('Terrazas entre el patio y la Plaza Principal', PL) as p:
        # stepped wall that turns around the southwest corner of the main plaza
        p.gradas([(2.6, 124), (0.4, 101), (2.4, 78), (3.4, 57)], ZE, Z2, 4, 2.5, tapa=('piso', 'pasto'), fondo=2.6)
        p.gradas([(-3.2, 57), (4, 57)], ZP, ZE, 4, 0.6)
        p.gradas([(-4.4, 88), (-4.4, 56)], ZP + 4.4, ZE, 2, 1.2, fondo=6)
    with O.parte('Escalinata poniente de la Plaza Principal', 'Escalinatas') as p:
        p.escalera((-18.6, 111.6), (1.2, 107), 14.6, ZE, Z2, 5.2, 0.3)
        p.contencion([(-20.5, 127), (-17, 125.6)], Z2, lambda x, y: ZE)
    with O.parte('Estructura poniente de la Plaza Principal', ES) as p:
        P = [(-22, 130.4), (10.2, 123), (13, 134.4), (-19.4, 142)]
        p.cuerpo(P, Z2, Z2 + 0.7, 0.15, 'piedra', 'piso')
        Q = meter(ccw(P), 0.8)
        p.muro(Q, Z2 + 0.7, 1.1, 1.0, 0.45, cerrado=True)
        p.fila((-15.6, 131.8), (7, 126.6), 6, Z2 + 0.7, alto=0.7)


def serpientes(O):
    """Temple of the Feathered Serpents: tall talud, frieze, flying cornice, and the walls of the roofless room"""
    P = ccw([(30.9, 163.6), (52.0, 158.6), (47.2, 139.4), (26.2, 144.4)])
    with O.parte('Templo de las Serpientes Emplumadas', EP, 0.9) as p:
        zt, zf, zc = Z2 + 2.75, Z2 + 3.95, Z2 + 4.45
        Z = p.cuerpo(P, Z2, Z2 + 0.35, 0.02, 'sillar', 'sillar', piso=False)
        A = p.cuerpo(meter(Z, 0.12), Z2 + 0.35, zt, 0.95, 'sillar', 'sillar', 0.02)
        B = p.cuerpo(meter(A, -0.12), zt, zf, 0.0, 'sillar', 'sillar', 0.02)
        k = p.cuerpo(meter(B, 0.02), zf, zc, -0.5, 'sillar', 'sillar', 0.02)
        S = meter(k, 0.5)
        # second body: walls of the temple
        w = meter(S, 1.25)
        i = [q for q in range(4)]
        # order of the corners: the west side holds the stairs
        O.serp_pie = meter(Z, 0.12)
        O.serp = (P, A, B, w, (Z2, zt, zf, zc))
        oeste = min(i, key=lambda q: (w[q][0] + w[(q + 1) % 4][0]))
        a, b = w[oeste], w[(oeste + 1) % 4]
        c, d = w[(oeste + 2) % 4], w[(oeste + 3) % 4]
        m = lambda t: (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)
        p.muro([m(0.33), a, d, c, b, m(0.67)], zc, 1.75, 1.7, 0.16, 'sillar', 'piedra', talud=0.28)
        I = meter(w, 0.9)
        p.tapa('piso', I, zc + 0.05)
        F = marco(a, a, b)
        L = math.dist(a, b)
        for s in (0.42, 0.58):
            x, y = F(L * s, 0.2)
            p.pilar(x, y, zc, 1.1, 1.0, 1.7, math.atan2(b[1] - a[1], b[0] - a[0]))
        for s in (0.36, 0.64):
            p.muro([F(L * s, 4.4), F(L * s, 9.6)], zc, 1.0, 0.8, 0.4)
        # stairs on the west side
        a, b = P[oeste], P[(oeste + 1) % 4]
        F = marco(a, a, b)
        L = math.dist(a, b)
    with O.parte('Escalinata del Templo de las Serpientes Emplumadas', 'Escalinatas') as p:
        p.escalera(F(L / 2 - 5.4, -4.0), F(L / 2 + 5.4, -4.0), 5.6, Z2, zc, 1.5, 0.3, 'peldano', 'sillar')


def plaza_principal(O):
    serpientes(O)
    with O.parte('Pirámide Gemela', EP) as p:
        P = [(34.2, 171.8), (55, 166.6), (60, 184.6), (39, 189.8)]
        A = p.cuerpo(P, Z2, Z2 + 2.1, 1.5, 'pasto', 'pasto')
        p.escalera((32.2, 184.6), (30.2, 176.6), 4, Z2, Z2 + 1.7, 1.2, 0.3, 'piedra')
    with O.parte('Basamento bajo al sur del templo', ES) as p:
        P = [(21.4, 131), (32.4, 126), (35, 134.4), (23.6, 139)]
        p.cuerpo(P, Z2, Z2 + 0.5, 0.2, 'piedra', 'pasto')
        p.muro(meter(ccw(P), 0.5), Z2 + 0.4, 0.5, 0.8, 0.6, cerrado=True)
    with O.parte('Altar de la Plaza Principal', ES, 0.8) as p:
        p.cuerpo([(14.4, 178.4), (17.8, 178), (18, 181.2), (14.6, 181.6)], Z2, Z2 + 0.5, 0.08, 'piedra', 'piedra')

    with O.parte('Templo de las Estelas (Estructura A)', EP) as p:
        z = Z2 + 1.3
        P = ccw([(32.2, 74), (39.4, 108.6), (69.4, 101), (66.4, 70), (63, 66.4)])
        p.cuerpo(P, Z2, z, 0.35, 'piedra', 'piso')
        p.escalera((37, 107), (30, 75.6), 3.4, Z2, z, 1.4, 0.3)
        for w in ([(40.6, 107), (68.2, 100), (65.4, 71), (37, 76)],):
            p.muro(w, z, 2.0, 1.2, 0.3)
        # portico to the plaza
        p.fila((39.4, 102), (34.8, 80.6), 6, z, alto=1.3)
        for w in ([(43.6, 97.4), (56, 94.6), (53.4, 82), (41, 84.4), (43.6, 97.4)], [(56, 94.6), (68, 91.6)], [(56.6, 102.8), (56, 94.6)], [(61.6, 101.4), (61, 93.4)], [(54, 84), (66.8, 82)], [(59.6, 82.6), (59, 72.4)], [(44, 83.8), (43, 75.2)], [(51.6, 82.2), (50.8, 74)]):
            p.muro(w, z, 1.5, 0.9, 0.4)
    with O.parte('Galería sur de la Plaza Principal', ES) as p:
        z = Z2 + 0.5
        p.cuerpo([(14, 60.4), (71.6, 59.8), (66, 65), (33, 73), (16, 74.6)], Z2, z, 0.1, 'piedra', 'piso')
        p.muro([(17, 74), (17.6, 68.2), (30, 66.6), (62, 63)], z, 1.1, 0.9, 0.45)
        p.muro([(14.8, 61.2), (70.6, 60.6)], z, 0.9, 1.3, 0.4)
        p.fila((20, 73), (30, 71.6), 4, z, alto=0.7)
        p.fila((38, 67.4), (47, 66), 4, z, alto=0.9)

    # east wing: rows of rooms along the edge of the platform (inner layout simplified)
    with O.parte('Ala oriente de la Plaza Principal', ES) as p:
        z = Z2 + 0.6
        a, b = (61.6, 104.4), (75.4, 193.4)
        F = marco(a, a, b)
        L = math.dist(a, b)
        W = lambda s: 17.4 + 3.2 * s / L
        p.cuerpo([F(0, 0), F(0, -W(0)), F(L, -W(L)), F(L, 0)], Z2, z, 0.15, 'piedra', 'piso')
        p.muro([F(0.6, -0.7), F(L - 0.6, -0.7)], z, 1.4, 1.0, 0.45)
        p.muro([F(0.6, -W(0) + 0.8), F(L - 0.6, -W(L) + 0.8)], z, 1.7, 1.2, 0.4)
        cortes = (0.6, 9, 16.4, 25, 33.6, 42, 50.4, 58.6, 63.4, 72, 80.6, L - 0.6)
        for k, s in enumerate(cortes):
            p.muro([F(s, -0.7), F(s, -W(s) + 0.8)], z, 1.5, 0.9, 0.45)
            if k < len(cortes) - 1:
                q = (s + cortes[k + 1]) / 2
                e = (cortes[k + 1] - s) / 2
                m = W(s) * (0.42 if k % 3 else 0.58)
                p.muro([F(s, -m), F(s + e * 0.75, -m)], z, 1.2, 0.8, 0.45)
                p.muro([F(q + e * 0.3, -m), F(cortes[k + 1], -m)], z, 1.2, 0.8, 0.45)
                if k % 2:
                    p.fila(F(s + 2.2, -m / 2), F(cortes[k + 1] - 2.2, -m / 2), 2, z, alto=0.8)


def acropolis(O):
    z1, z2, z3 = Z2 + 2.7, Z2 + 5.4, Z2 + 3.4
    with O.parte('Acrópolis, basamento', EP) as p:
        P = ccw([(-76.6, 258.4), (-4, 239.6), (-20.4, 177), (-26.6, 163), (-39, 163.6), (-41, 135.6), (-76, 143), (-72.6, 161.4), (-98.6, 168.4)])
        # two bodies: a low step in front, then the main wall
        p.cuerpo(meter(P, -1.5), Z2, Z2 + 1.2, 0.35, 'encalada', 'piso')
        p.cuerpo(P, Z2, z1, 0.5, 'encalada', 'piso')
        p.cuerpo([(-39.6, 163), (-23, 159.6), (-29.4, 141), (-41, 144)], Z2, Z2 + 1.6, 0.5, 'piedra', 'pasto')
        # upper level, in two blocks around the sunken court
        p.cuerpo([(-75, 256.4), (-36, 246.2), (-45.6, 203.4), (-85, 212.6)], z1, z2, 0.35, 'encalada', 'estuco')
        p.cuerpo([(-85, 212.4), (-46, 203.2), (-25, 201.6), (-30, 186.4), (-49, 189), (-58, 189.4), (-66, 164.4), (-97, 170.6)], z1, z2 - 0.4, 0.35, 'encalada', 'piso')
        p.cuerpo([(-34.6, 245.6), (-5.6, 238.2), (-16.4, 203.6), (-43.4, 208)], z1, z3, 0.2, 'encalada', 'piso')
        p.escalera((-19.6, 162.6), (-15, 179.4), 5.4, Z2, z1, 2.2, 0.3)
    with O.parte('Acrópolis, casas del norte', EP) as p:
        z, k = z2, dict(alto=2.1, ancho=0.95, ruina=0.16, mat='aplanado', canto='piedra')
        for w in ([(-74, 254.6), (-65.6, 252.6)], [(-63.8, 252), (-50, 248.6)], [(-48.4, 248.2), (-37.2, 245.2), (-40.4, 231.6)],
                  [(-74, 254.6), (-79, 230), (-83.4, 213.6), (-67, 210), (-47, 204.8)], [(-55.4, 249.6), (-58, 236.4), (-62, 219.4), (-54.4, 217.4)],
                  [(-77.4, 239), (-69, 236.8)], [(-67, 236.4), (-58.4, 234.2)], [(-74, 238), (-76, 233), (-75, 228)], [(-79.6, 228), (-70, 225.6), (-61, 223)],
                  [(-64, 235), (-66, 226)], [(-57.4, 236.8), (-51.4, 235.2), (-53, 228)], [(-53.4, 225.6), (-55.4, 218)], [(-46.6, 234), (-40.4, 232)],
                  [(-46.6, 234), (-48, 226)], [(-48, 223.4), (-50, 217.4), (-43, 215), (-46, 204.8)], [(-62.4, 217), (-64.6, 210.6)]):
            p.muro(w, z, **k)
        p.pilar(-60, 243.6, z, alto=0.9); p.pilar(-66, 245.4, z, alto=0.9); p.pilar(-70, 218, z, alto=0.8); p.pilar(-75, 220, z, alto=0.8)
    with O.parte('Acrópolis, casas del sur', EP) as p:
        z, k = z2 - 0.4, dict(alto=2.0, ancho=0.95, ruina=0.3, mat='aplanado', canto='piedra')
        for w in ([(-84, 208.6), (-68, 205), (-48, 200.6)], [(-84, 208.6), (-88, 193.4), (-95.4, 171.6), (-79, 168.6), (-67, 165.6)],
                  [(-68, 204.6), (-71, 191.4), (-74, 180), (-78.6, 169.2)], [(-88, 194.4), (-79, 192.4), (-71, 190.6)], [(-85, 201.6), (-77, 200)], [(-74.6, 199.4), (-69, 198.4)],
                  [(-90, 185), (-83, 183.4)], [(-80.4, 183), (-73, 181.6)], [(-86.6, 193.6), (-88, 186)], [(-82, 192.6), (-84, 184.4)], [(-77, 191.6), (-78.4, 183)],
                  [(-68, 204.6), (-56, 201.6), (-59, 191.4), (-65, 175.6), (-67.4, 166)], [(-69, 191.4), (-59.4, 190.4)], [(-73, 178), (-65, 175.6)], [(-66, 190), (-68.4, 180)],
                  [(-54, 203.4), (-57, 191)], [(-47, 202.4), (-48.6, 190.4), (-31.4, 187.6), (-26, 200.6), (-45, 203.6)], [(-45.4, 197.6), (-37, 196.2)], [(-34.6, 195.8), (-28, 194.4)], [(-46, 191.6), (-31.8, 189)]):
            p.muro(w, z, **k)
        p.fila((-89.6, 177.6), (-80.6, 175.4), 4, z, alto=0.8)
        p.fila((-93, 173.6), (-82, 171), 4, z, alto=0.8)
        p.fila((-73, 172.6), (-68, 171.2), 2, z, alto=0.8)
    with O.parte('Acrópolis, casas del oriente', EP) as p:
        z, k = z3, dict(alto=1.6, ancho=0.9, ruina=0.35, mat='aplanado', canto='piedra')
        for w in ([(-33.6, 244.6), (-6.4, 237.4), (-16.6, 204.6), (-42, 209)], [(-14.6, 240), (-17, 231), (-25, 233.2)], [(-36.4, 221.4), (-21, 219.6)], [(-18, 219.4), (-11.4, 219.8)],
                  [(-20.4, 220), (-23, 210), (-29.4, 211.6)], [(-37, 213.6), (-38.6, 208.8)], [(-33.6, 244.6), (-39, 222)]):
            p.muro(w, z, **k)
        p.fila((-27, 216.4), (-14, 214.2), 4, z, alto=0.8)
    with O.parte('Acrópolis, conjunto sur', EP) as p:
        z, k = z1, dict(alto=1.8, ancho=0.95, ruina=0.35, mat='aplanado', canto='piedra')
        for w in ([(-57.8, 166.8), (-39.6, 163), (-43, 149), (-61, 153.4), (-57.8, 166.8)], [(-73.6, 161), (-76, 151), (-74.6, 143.6), (-42.4, 136.8), (-40.6, 146.6)], [(-75.4, 155), (-66, 153)], [(-73.6, 161), (-59, 158.6)], [(-65.4, 160), (-67, 153.4)],
                  [(-73.4, 150.4), (-61, 153)], [(-58, 151.6), (-60.4, 141)], [(-51, 149.8), (-53, 139.6)]):
            p.muro(w, z, **k)
        p.fila((-52.4, 158.2), (-46.4, 156.8), 3, z, alto=0.9)
        p.fila((-70, 146.4), (-46, 141.4), 6, z, alto=0.8)
        # hall at the entrance, with its pillars
        p.muro([(-28, 181.6), (-21.6, 181.8), (-22.4, 177)], z1, 1.4, 0.9, 0.35)
        p.muro([(-33, 166.4), (-32, 163.6), (-26.6, 162.8)], z1, 1.4, 0.9, 0.35)
        for q in ((-28.4, 178), (-24.6, 177), (-29.6, 174), (-25.8, 173), (-30.8, 170), (-27, 169)):
            p.pilar(*q, z1, alto=0.8)
    with O.parte('Acrópolis, ala poniente', ES) as p:
        z = ZW + 0.5
        p.cuerpo([(-98.6, 216.4), (-87.4, 212.6), (-105, 153), (-123, 157), (-113, 184)], ZW, z, 0.1, 'piedra', 'piso')
        k = dict(alto=1.6, ancho=0.9, ruina=0.35, mat='aplanado', canto='piedra')
        p.muro([(-98, 215.4), (-102.4, 200), (-112, 181), (-119, 166.4), (-121.6, 157.6), (-105.6, 154)], z, **k)
        for a in range(6):
            t = a / 5
            p.muro([(-98 + 10.2 * t, 215.2 - 3.2 * t), (-99.4 + 10.4 * t, 208.6 - 3.2 * t)], z, **k)
        for w in ([(-99.4, 208.6), (-89, 205.4)], [(-105, 181.6), (-96.6, 180)], [(-108, 171.6), (-99.6, 170.4)], [(-117.4, 166), (-104, 162.6)], [(-114, 172), (-109, 171)], [(-110.6, 165), (-109, 171.6)], [(-101, 196), (-103.4, 186), (-97.6, 184.8)]):
            p.muro(w, z, **k)
    with O.parte('Muro poniente de la Acrópolis', MU) as p:
        p.contencion([(-76.6, 258.6), (-86, 214), (-98.6, 168.4), (-104.4, 153)], Z2 + 0.05, lambda x, y: ZW, 0.9, 0.18)
    # north end: great stepped wall to the west, rooms, and the room of the polychrome altar
    with O.parte('Acrópolis, extremo norte', EP) as p:
        z = ZX + 1.0
        p.cuerpo([(-66, 311), (-20, 301), (-24, 284.6), (-52, 291), (-60, 262.4), (-76, 262)], ZX, z, 0.3, 'piedra', 'pasto')
        k = dict(alto=1.7, ancho=0.9, ruina=0.3, mat='aplanado', canto='piedra')
        for w in ([(-58, 260), (-51.6, 281), (-41, 278.4), (-45.6, 254.6)], [(-39, 278), (-24, 270.6), (-30.6, 249.6)], [(-39, 278), (-44, 253)], [(-32, 274), (-35, 262)], [(-41.6, 261), (-36, 260), (-38, 251.6)]):
            p.muro(w, ZX, **k)
        p.tapa('piso', [(-58, 259.6), (-51.6, 281), (-24, 270.6), (-30.6, 249.6)], ZX + 0.06)
        p.muro([(-51, 297), (-53.4, 285), (-41, 282.4), (-38.4, 294), (-51, 297)], z, 1.0, 0.9, 0.4)
        p.tapa('piso', [(-51, 297), (-53.4, 285), (-41, 282.4), (-38.4, 294)], z + 0.06)
        p.muro([(-13.6, 272), (-10.4, 281.6)], ZX, 1.8, 2.2, 0.4)
        n, h = 3, 6.4 / 3
        for i in range(n):
            q, zz = 3.0 * (n - 1 - i), z - 6.4 + h * i
            a, b = (-78 - q, 262), (-66.4 - q, 311)
            p.quad('piedra', (b[0] - 0.5, b[1], zz - 1.4), (a[0] - 0.5, a[1], zz - 1.4), (a[0], a[1], zz + h), (b[0], b[1], zz + h))
            p.quad('piedra', (*b, zz + h), (*a, zz + h), (a[0] + 3.2, a[1], zz + h), (b[0] + 3.2, b[1], zz + h), 1.6)
    with O.parte('Rampa norte de la Acrópolis', 'Escalinatas') as p:
        # paved ramp that comes up from the west
        L = [(-135, 268, 1.0), (-112, 270, 5.0), (-96, 267, 9.6), (-80, 262, 13.6), (-40, 251.6, Z2), (-6, 243, Z2)]
        for (x0, y0, a), (x1, y1, b) in zip(L, L[1:]):
            p.quad('empedrado', (x0, y0 - 2.6, a + 0.12), (x1, y1 - 2.6, b + 0.12), (x1, y1 + 2.6, b + 0.12), (x0, y0 + 2.6, a + 0.12))
            p.quad('piedra', (x0, y0 - 2.8, a - 4), (x1, y1 - 2.8, b - 4), (x1, y1 - 2.6, b + 0.12), (x0, y0 - 2.6, a + 0.12))
            p.quad('piedra', (x1, y1 + 2.8, b - 4), (x0, y0 + 2.8, a - 4), (x0, y0 + 2.6, a + 0.12), (x1, y1 + 2.6, b + 0.12))


def norte(O):
    with O.parte('Salón del altar policromado', ES) as p:
        P = [(1, 241), (13, 239), (20.6, 266), (10.4, 270.6)]
        p.cuerpo(P, ZN, ZN + 0.6, 0.1, 'piedra', 'piso')
        Q = ccw(P)
        p.muro(meter(Q, 0.6), ZN + 0.6, 1.8, 1.0, 0.3, 'aplanado', cerrado=True)
        p.muro([(4, 249.6), (14.6, 247)], ZN + 0.6, 1.4, 0.8, 0.35, 'aplanado')
        p.cuerpo([(8, 253), (11, 252.2), (11.8, 255), (8.8, 255.8)], ZN + 0.6, ZN + 1.3, 0.05, 'aplanado', 'aplanado', 0.1)
        p.fila((8, 260), (15.6, 258), 2, ZN + 0.6, alto=1.2)
    with O.parte('Temazcal', ES, 0.8) as p:
        p.cuerpo([(29, 262), (41, 260.4), (43, 270), (31.6, 274)], ZN, ZN + 0.4, 0.08, 'aplanado', 'estuco')
        for w in ([(30, 270.6), (32.4, 273), (42, 269.8), (41, 263.6)], [(30, 270.6), (30.6, 265.4), (33.4, 264.6)], [(33, 270.4), (33.6, 266.4), (38, 265.2), (38.8, 268.8), (33, 270.4)]):
            p.muro(w, ZN + 0.4, 1.0, 0.8, 0.15, 'aplanado', 'aplanado')
    with O.parte('Cisterna', ES) as p:
        P = [(38, 235.6), (44.6, 233), (50, 251), (43.4, 253)]
        p.muro(P, ZN, 0.8, 1.1, 0.35, cerrado=True)
        p.tapa('agua', P, ZN + 0.08)
    with O.parte('Observatorio, patio y chimenea', ES) as p:
        P = [(59.6, 233), (71.6, 230), (74, 240), (61.8, 245.4)]
        p.cuerpo(P, ZN, ZN + 0.5, 0.1, 'piedra', 'piedra')
        p.muro([(61.8, 244.8), (73.4, 239.8), (71, 230.6)], ZN + 0.5, 0.9, 0.9, 0.4)
        p.cuerpo([(65.4, 236), (67.4, 235.6), (67.8, 237.6), (65.8, 238)], ZN + 0.5, ZN + 1.0, 0.05, 'piedra', 'negro', 0.1)
    with O.parte('Juego de Pelota Norte', EP) as p:
        # 67 x 23 m: two steep walls that end in a low bench
        F = marco((20, 288.6), (20, 288.6), (68, 272.2))
        L = 50.6
        for lado in (1, -1):
            G = lambda s, t: F(s, t * lado)
            q = (lambda m, a, b, c, d, **k: p.quad(m, a, b, c, d, **k)) if lado > 0 else (lambda m, a, b, c, d, **k: p.quad(m, b, a, d, c, **k))
            z = ZJN
            T = [(4.2, z - 0.4), (4.2, z + 0.9), (5.6, z + 1.1), (7.6, z + 4.2), (10.2, z + 4.3)]
            for (t0, a), (t1, b) in zip(T, T[1:]):
                q('sillar' if t0 == t1 else 'pasto' if t1 > 10 else 'piedra', (*G(0, t0), a), (*G(L, t0), a), (*G(L, t1), b), (*G(0, t1), b))
            for s in (0, L):
                k = [(*G(s, t), h) for t, h in T] + [(*G(s, 10.2), z - 0.4)]
                p.cara('piedra', *(k if (s > 0) == (lado < 0) else k[::-1]))
            q('piedra', (*G(L, 10.2), z - 2), (*G(0, 10.2), z - 2), (*G(0, 10.2), z + 4.3), (*G(L, 10.2), z + 4.3))
            p.muro([G(-8.2, 11.4), G(-8.2, 4.4)], z, 1.2, 1.0, 0.4)
            p.muro([G(L + 8.2, 11.4), G(L + 8.2, 4.4)], z, 1.2, 1.0, 0.4)
        # remains of the ring, on the ground
        x, y = F(L / 2, 0)
        p.cuerpo([(x - 0.6, y - 0.3), (x + 0.6, y - 0.3), (x + 0.6, y + 0.3), (x - 0.6, y + 0.3)], ZJN, ZJN + 0.5, 0.05, 'sillar', 'sillar', 0.1)


def oriente(O):
    with O.parte('Juego de Pelota Este', EP) as p:
        # 51 x 27 m
        z = ZJE
        F = marco((134.4, 98.6), (134.4, 98.6), (142.8, 137.6))
        L = 39.9
        # east side: bench with a low front, sloping back to the wall (t < 0 is east)
        p.quad('piedra', (*F(L, -12.6), z - 0.4), (*F(0, -12.6), z - 0.4), (*F(0, -12.8), z + 0.9), (*F(L, -12.8), z + 0.9))
        p.quad('pasto', (*F(L, -12.8), z + 0.9), (*F(0, -12.8), z + 0.9), (*F(0, -20), z + 1.7), (*F(L, -20), z + 1.7))
        p.quad('piedra', (*F(L, -20), z + 1.7), (*F(0, -20), z + 1.7), (*F(0, -20.3), z + 3), (*F(L, -20.3), z + 3))
        p.quad('pasto', (*F(L, -20.3), z + 3), (*F(0, -20.3), z + 3), (*F(0, -26), z + 3), (*F(L, -26), z + 3))
        p.quad('piedra', (*F(0, -26.6), z - 5), (*F(L, -26.6), z - 5), (*F(L, -26), z + 3), (*F(0, -26), z + 3))
        for s, r in ((0, 1), (L, 0)):
            k = [(*F(s, -12.6), z - 0.4), (*F(s, -12.8), z + 0.9), (*F(s, -20), z + 1.7), (*F(s, -20.3), z + 3), (*F(s, -26), z + 3), (*F(s, -26.6), z - 5)]
            p.cara('piedra', *(k[::-1] if r else k))
        # west side
        p.quad('piedra', (*F(0, -0.8), z - 0.4), (*F(L, -0.8), z - 0.4), (*F(L, -0.6), z + 0.9), (*F(0, -0.6), z + 0.9))
        p.quad('pasto', (*F(0, -0.6), z + 0.9), (*F(L, -0.6), z + 0.9), (*F(L, 2.6), z + 1.4), (*F(0, 2.6), z + 1.4))
        p.quad('piedra', (*F(0, 2.6), z + 1.4), (*F(L, 2.6), z + 1.4), (*F(L, 2.8), z + 2.4), (*F(0, 2.8), z + 2.4))
        p.quad('pasto', (*F(0, 2.8), z + 2.4), (*F(L, 2.8), z + 2.4), (*F(L, 4.6), z + 2.4), (*F(0, 4.6), z + 2.4))
        p.quad('piedra', (*F(0, 4.6), z + 2.4), (*F(L, 4.6), z + 2.4), (*F(L, 5), Z1), (*F(0, 5), Z1))
        k = [(-0.8, z - 0.4), (-0.6, z + 0.9), (2.6, z + 1.4), (2.8, z + 2.4), (4.6, z + 2.4), (5, Z1), (5, z - 0.4)]
        p.cara('piedra', *[(*F(0, t), h) for t, h in k]); p.cara('piedra', *[(*F(L, t), h) for t, h in k[::-1]])
        p.quad('pasto', (*F(0, 5), Z1), (*F(L, 5), Z1), (*F(L, 12), Z1 + .02), (*F(0, 12), Z1 + .02))
        p.quad('piedra', (*F(0, 12), z - .5), (*F(0, 5), z - .5), (*F(0, 5), Z1), (*F(0, 12), Z1)); p.quad('piedra', (*F(L, 5), z - .5), (*F(L, 12), z - .5), (*F(L, 12), Z1), (*F(L, 5), Z1))
        for a, b in (((130, 98.2), (140, 95.4)), ((147, 94), (157, 92)), ((157, 92), (156, 87)), ((139.4, 145.4), (166.6, 141.6))):
            p.muro([a, b], z, 1.0, 0.8, 0.3)
    with O.parte('Conjunto al norte del Juego de Pelota Este', ES) as p:
        p.cuerpo([(140.6, 146), (166, 142.6), (166.6, 160), (143, 163)], ZJE, ZJE + 1.0, 0.2, 'piedra', 'piso')
        for w in ([(141.4, 147), (143.6, 162.2), (166, 159), (165.2, 143.6)], [(142.4, 151.4), (165.6, 148.6)], [(143, 157.6), (166, 154.6)], [(149, 161.4), (147.6, 150.8)], [(156, 160.4), (154.4, 149.8)], [(161, 159.6), (159.6, 149.2)]):
            p.muro(w, ZJE + 1.0, 1.5, 0.9, 0.4)
        p.fila((144.6, 147.4), (163, 145), 6, ZJE + 1.0, alto=0.9)
    with O.parte('Pirámide del andador oriente', ES) as p:
        P = p.cuerpo([(112, 92.4), (110, 78.6), (128.4, 76.4), (130.4, 90.4)], Z1, Z1 + 1.7, 0.5, 'piedra', 'piedra')
        P = p.cuerpo(meter(P, [0.8, 1.2, 0.8, 0.2]), Z1 + 1.7, Z1 + 3.4, 0.5, 'piedra', 'piso', 0.2)
        p.escalera((108.2, 90.6), (107, 80.8), 4.6, Z1, Z1 + 3.4, 1.2, 0.3)
        p.muro(meter(P, [0.6, 0.6, 0.6, 0.6]), Z1 + 3.4, 0.8, 0.9, 0.5, cerrado=True)
    with O.parte('Rampa de los Animales', EP) as p:
        # wide sloping passage paved with carved slabs, between two walls
        p.quad('losa', (106.4, 64, Z1 + 0.1), (126, 60.6, Z1 - 1.5), (128, 71, Z1 - 1.5), (108.2, 74.4, Z1 + 0.1), 0.9)
        p.muro([(106.4, 63.4), (126, 60)], Z1 - 0.4, 1.9, 1.0, 0.3)
        p.muro([(108.4, 75), (128.2, 71.6)], Z1 - 0.4, 2.1, 1.0, 0.3)
        p.contencion([(100, 30.4), (121.6, 31), (127.4, 59), (131, 78)], Z1, lambda x, y: pie(x + 1, y), 1.0, 0.3)
    with O.parte('Conjunto de la Rampa de los Animales', ES) as p:
        P = ccw([(102.4, 36.4), (107, 60), (126, 57), (121, 32.6)])
        p.cuerpo(P, Z1, Z1 + 0.6, 0.1, 'piedra', 'piso')
        Q = meter(P, 0.6)
        p.muro(Q, Z1 + 0.6, 1.4, 0.9, 0.4, cerrado=True)
        R = meter(P, 4.4)
        p.tapa('pasto', R, Z1 + 0.66)
        p.muro(R, Z1 + 0.6, 0.7, 0.8, 0.5, cerrado=True)
    with O.parte('Plaza oriente, pórticos', ES) as p:
        z = Z1 + 0.35
        for a, b, d, n in (((87.4, 109.6), (118.4, 102.4), -3.8, 8), ((98.4, 147.6), (90.4, 109), -5.4, 9), ((113.4, 144.6), (98, 147.8), -4.4, 4)):
            F = marco(a, a, b)
            L = math.dist(a, b)
            p.cuerpo([F(0, 0), F(0, d), F(L, d), F(L, 0)], Z1, z, 0.06, 'piedra', 'piso')
            p.muro([F(0.4, -0.5), F(L - 0.4, -0.5)], z, 1.4, 0.9, 0.4)
            p.fila(F(2, d + 0.7), F(L - 2, d + 0.7), n, z, alto=0.7)
        P = [(107, 151.6), (113.4, 150.4), (115, 162), (108.8, 163.4)]
        p.cuerpo(P, Z1, z, 0.06, 'piedra', 'piso')
        p.muro(meter(ccw(P), 0.5), z, 1.4, 0.9, 0.4, cerrado=True)
        p.muro([(110.6, 151.4), (112, 162.4)], z, 1.2, 0.8, 0.4)
        p.cuerpo([(119, 101.6), (124, 100.6), (125, 108), (120.4, 109)], Z1, z, 0.06, 'piedra', 'piso')
        p.muro([(119.6, 102.4), (123.4, 101.6), (124.4, 107.4), (120.8, 108.2)], z, 1.3, 0.8, 0.4, cerrado=True)
    with O.parte('Basamentos del Juego de Pelota Este', ES) as p:
        A = p.cuerpo([(123, 113), (132.4, 110.4), (136.8, 132), (127, 134.6)], Z1, Z1 + 2.2, 0.5, 'piedra', 'piso')
        p.muro(meter(ccw(A), 0.6), Z1 + 2.2, 0.8, 0.9, 0.5, cerrado=True)
        p.escalera((123.4, 134.4), (119.4, 114.6), 3.6, Z1, Z1 + 2.2, 1.4, 0.3)
        p.cuerpo([(128, 135), (135.6, 133.4), (137, 140.4), (129.4, 142)], Z1, Z1 + 0.8, 0.2, 'piedra', 'piso')
        p.muro([(129, 135.6), (130, 141.2), (136.2, 139.8), (135, 134.2)], Z1 + 0.8, 1.3, 0.8, 0.4)
        P = p.cuerpo([(126, 152), (137, 150.6), (139, 165.4), (128.4, 167)], Z1, Z1 + 1.6, 0.6, 'piedra', 'pasto')
        P = p.cuerpo(meter(P, 0.9), Z1 + 1.6, Z1 + 3.0, 0.4, 'piedra', 'piso', 0.2)
        p.muro(meter(P, 0.5), Z1 + 3.0, 0.7, 0.8, 0.5, cerrado=True)
    with O.parte('Plataforma de la terraza de acceso', ES) as p:
        z = LEVEL['Terraza de acceso']
        for w in ([(212, 137), (212, 144), (221, 144), (221, 137)], [(236, 133), (262, 131), (259, 110), (257, 87), (254, 86)]):
            p.muro(w, z, 1.2, 1.2, 0.4)


def sur(O):
    with O.parte('Juego de Pelota Sur', EP) as p:
        # 70 x 35 m with its two end zones
        z = ZJS
        q = p.quad
        x0, x1 = -117, -66.4
        for lado, y0, y1, y2, xa, xb in ((1, -69.4, -59, -52.6, -115.6, -68), (-1, -77.6, -86, -94, -115.6, -68.6)):
            Q = (lambda m, a, b, c, d: q(m, a, b, c, d)) if lado > 0 else (lambda m, a, b, c, d: q(m, b, a, d, c))
            Q('piedra', (x0, y0, z - 0.4), (x1, y0, z - 0.4), (x1, y0 + 0.12 * lado, z + 0.95), (x0, y0 + 0.12 * lado, z + 0.95))
            Q('pasto', (x0, y0 + 0.12 * lado, z + 0.95), (x1, y0 + 0.12 * lado, z + 0.95), (x1, y1, z + 2.3), (x0, y1, z + 2.3))
            Q('piedra', (xa, y1, z + 2.3), (xb, y1, z + 2.3), (xb, y1 + 0.2 * lado, z + 5.0), (xa, y1 + 0.2 * lado, z + 5.0))
            Q('pasto', (xa, y1 + 0.2 * lado, z + 5.0), (xb, y1 + 0.2 * lado, z + 5.0), (xb, y2, z + 5.0), (xa, y2, z + 5.0))
            Q('piedra', (xb, y2 + 0.8 * lado, z - 0.5), (xa, y2 + 0.8 * lado, z - 0.5), (xa, y2, z + 5.0), (xb, y2, z + 5.0))
            for x, s, xc in ((x0, 1, xa), (x1, -1, xb)):
                A = [(x, y0, z - 0.4), (x, y0 + 0.12 * lado, z + 0.95), (x, y1, z + 2.3), (x, y1, z - 0.4)]
                B = [(xc, y1, z - 0.5), (xc, y1, z + 5.0), (xc, y2, z + 5.0), (xc, y2 + 0.8 * lado, z - 0.5)]
                for c in (A, B):
                    p.cara('piedra', *(c if s * lado > 0 else c[::-1]))
            y = y1 - 0.25 * lado
            for a in range(14):
                t0, t1 = 2 * math.pi * a / 14, 2 * math.pi * (a + 1) / 14
                c = lambda t, r, d: (-91.8 + r * math.cos(t), y1 - d * lado, z + 4.0 + r * math.sin(t))
                p.cara('sillar', c(t0, 0.32, 0.45), c(t1, 0.32, 0.45), c(t1, 0.75, 0.45), c(t0, 0.75, 0.45))
                p.cara('sillar', c(t0, 0.75, 0.45), c(t1, 0.75, 0.45), c(t1, 0.75, -0.15), c(t0, 0.75, -0.15))
                p.cara('sillar', c(t1, 0.32, 0.45), c(t0, 0.32, 0.45), c(t0, 0.32, 0.05), c(t1, 0.32, 0.05))
                p.cara('negro', c(t0, 0, 0.03), c(t1, 0, 0.03), c(t1, 0.33, 0.03), c(t0, 0.33, 0.03))
        p.muro([(-66.4, -57.4), (-56.8, -57.4), (-56.8, -92)], z, 1.7, 0.9, 0.12)
        p.muro([(-117, -55), (-128, -55), (-128, -91)], z, 0.9, 0.9, 0.2)
        p.muro([(-109, -98), (-60, -98.6)], z, 1.0, 0.9, 0.5)
        p.muro([(-108, -112), (-54, -112)], z, 0.7, 0.9, 0.6)
    with O.parte('Escalones de la Calzada', PL) as p:
        a, b = LEVEL['Acceso sur'], ZJS
        for i in range(6):
            x, z = 34 - 14 * i, a + (b - a) * (i + 0.6) / 7
            p.muro([(x, -121), (x - 1, -107)], z - 0.8, 1.2, 1.0, 0.25)
    with O.parte('Palacio', EP) as p:
        z = LEVEL['Terraza del Palacio']
        p.cuerpo([(-236, -151.6), (-233, -152), (-231.6, -166.4), (-219.6, -166.4), (-219.6, -150), (-207, -146), (-206, -132), (-235.6, -132)], z, z + 0.5, 0.1, 'piedra', 'estuco')
        for w in ([(-235, -133), (-207, -133), (-207.4, -145.6), (-219.4, -147.6)], [(-235, -133), (-233, -151.4), (-221, -152)], [(-231, -135), (-230.6, -144)], [(-230.6, -136), (-223, -136)], [(-223, -133.4), (-223, -146)], [(-219, -133.4), (-219, -144)],
                  [(-214, -133.4), (-214.4, -144.6)], [(-210, -138), (-210, -145)], [(-219, -137), (-207.6, -137)], [(-230, -146.6), (-216.6, -146.6)], [(-228, -148.6), (-223, -148.6)], [(-232.4, -153), (-231.4, -165.6), (-220.4, -165.6), (-220, -152)], [(-225.4, -153), (-225.4, -161)], [(-231.6, -161.6), (-222.4, -161.6)]):
            p.muro(w, z + 0.5, 1.0, 0.75, 0.4)
        p.fila((-199, -131), (-198.6, -140), 4, z, alto=0.8)
        for w in ([(-206, -150), (-205.6, -157), (-202, -157), (-202.4, -150)], [(-207, -164.6), (-202, -164)], [(-264, -157), (-264, -161)], [(-263, -156.6), (-258, -156.6), (-258, -160)]):
            p.muro(w, z, 0.7, 0.8, 0.5)
    with O.parte('Basamento de La Malinche', EP) as p:
        # not excavated: a mound under the woods
        z = pie(-308, -141) - 1
        P = [(-332, -166), (-286, -166), (-286, -116), (-332, -116)]
        for h, t, m in ((2.6, 4, 1.4), (3, 4, 1.2), (3, 4, 0)):
            P = p.cuerpo(P, z, z + h, t, 'pasto', 'pasto', 2.5)
            P, z = meter(P, m), z + h


def muros(O):
    """retaining walls of the edges of the terraces"""
    sin = {'Acceso sur', 'Terraza de acceso', 'Terraza del Palacio', 'Patio de las escalinatas', 'Plataforma oriente', 'Ala poniente de la Acrópolis', 'Pie de la Gran Pirámide', 'Pie del muro poniente'}
    with O.parte('Muro oriente de la Plaza Principal', MU) as p:
        h = (Z2 - Z1) / 2
        A = [(74.4, 57.6), (105, 197)]
        p.contencion([(73.2, 57.4), (103.4, 196.6)], Z2 + 0.05, lambda x, y: Z1 + h, 1.2, 0.35, canto='piedra')
        p.contencion([(75.8, 57), (106, 196.4)], Z1 + h, lambda x, y: Z1, 3.0, 0.35)
    with O.parte('Muro sur de la Plaza Principal', MU) as p:
        h = (Z2 - Z1) / 2
        p.contencion([(11.4, 58), (73.4, 57.4)], Z2 + 0.05, lambda x, y: Z1 + h, 1.6, 0.25, canto='piedra')
        p.contencion([(9, 56), (75.8, 55.4)], Z1 + h, lambda x, y: Z1, 2.4, 0.25)
    with O.parte('Muro norte de la Plaza Principal', MU) as p:
        p.contencion([(103.8, 197), (62, 204), (22, 213), (11, 239)], Z2 + 0.05, lambda x, y: ZN, 1.0, 0.2, canto='piedra')
    with O.parte('Muro del andador norte', MU) as p:
        p.contencion([(66.6, 203), (66.6, 256)], ZN, lambda x, y: LEVEL['Andador norte'], 1.0, 0.2, canto='piedra')
        p.contencion([(66.6, 256.6), (40, 268.6), (22, 278.6), (8, 283.6)], ZN, lambda x, y: ZJN, 1.0, 0.2, canto='piedra')
    with O.parte('Muros exteriores de las terrazas', MU, 1.4) as p:
        for n, z, P in NIVELES:
            if n in sin:
                continue
            P = ccw(P)
            for i in range(len(P)):
                a, b = P[i], P[(i + 1) % len(P)]
                d = math.dist(a, b)
                k = max(1, round(d / 5))
                Q = [(a[0] + (b[0] - a[0]) * j / k, a[1] + (b[1] - a[1]) * j / k) for j in range(k + 1)]
                nx, ny = (b[1] - a[1]) / d, -(b[0] - a[0]) / d
                for c, e in zip(Q, Q[1:]):
                    m = ((c[0] + e[0]) / 2 + nx * 1.6, (c[1] + e[1]) / 2 + ny * 1.6)
                    if any(dentro(m, R) for o, _, R in NIVELES if o != n):
                        continue
                    if z - pie(*m) > 0.9:
                        p.contencion([c, e], z + 0.03, pie, 0.9, 0.3)


def dentro(p, P):
    r = False
    for (ax, ay), (bx, by) in zip(P, P[1:] + P[:1]):
        if (ay > p[1]) != (by > p[1]) and p[0] < (bx - ax) * (p[1] - ay) / (by - ay) + ax:
            r = not r
    return r


def todo(O):
    for f in (plaza_estela, gran_piramide, patio_porticos, plaza_principal, acropolis, norte, oriente, sur, muros):
        f(O)

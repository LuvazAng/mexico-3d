"""Standing figures: Morelos (the 'Morelotes'), Carlos Pacheco and Alexander von Humboldt.
Each one is measured on its own photograph; x is the right of who looks at it, so the left of the person."""
import math
import numpy as np
from barro import Barro, giro
from cuerpo import cara, mano, mechones


def arrugas(b, L, k=.028):
    """folds of the cloth: shallow, uneven grooves"""
    for i, P in enumerate(L):
        b.linea([(x, y + .012 * math.sin(i * 2.4 + j), z, r * (.55 + .25 * math.sin(i * 1.7 + 1))) for j, (x, y, z, r) in enumerate(P)], k=k * .8, modo='quita')


def bota(b, tobillo, punta, r=.05, k=.012):
    """shoe from the ankle to the toe, with sole and heel"""
    a, p = np.array(tobillo, float), np.array(punta, float)
    d = p - a
    d[1] = 0
    d /= np.linalg.norm(d)
    s = p[1]
    b.linea([(a[0] - d[0] * .02, a[1], a[2] - d[2] * .02, r), (a[0] + d[0] * .05, s + .062, a[2] + d[2] * .05, r * .95), (p[0] - d[0] * .06, s + .042, p[2] - d[2] * .06, .04), (p[0], s + .03, p[2], .026)], k=k)
    b.linea([(a[0] - d[0] * .05, s + .03, a[2] - d[2] * .05, .036), (p[0] - d[0] * .02, s + .022, p[2] - d[2] * .02, .03)], k=.01, plano=((0, 1, 0), .6))


# ---------------------------------------------------------------- Morelos
def M(px, py, z=0.0, r=None):
    q = ((px - 1000) * .00271, (680 - py) * .00271, z)
    return q if r is None else (*q, r)


def morelos():
    b = Barro(((-.42, -.03, -.32), (.42, 1.62, .34)), .0058)
    # legs in breeches and high boots; his left one is ahead
    for s, x, z in ((-1, 955, -.02), (1, 1022, .055)):
        b.linea([M(1000 + s * 32, 330, 0, .118), M(1000 + s * 33, 400, z * .6, .108), (*M(x, 480, z), .084), (*M(x - 2, 515, z), .076), (*M(x, 560, z - .012), .073), (*M(x + s * 2, 640, z - .02), .052)], k=.02)
        b.tela([(M(0, 598)[1], M(x, 0)[0], z - .016, .078, .08), (M(0, 575)[1], M(x, 0)[0], z - .012, .088, .09), (M(0, 548)[1], M(x, 0)[0], z - .008, .09, .092)], k=.006)
        b.tela([(M(0, 668)[1], M(x, 0)[0], z - .02, .058, .062), (M(0, 630)[1], M(x, 0)[0], z - .02, .061, .064), (M(0, 590)[1], M(x, 0)[0], z - .016, .076, .078)], k=.006, pliegues=lambda a, h: .05 * np.sin(h * 26 + np.sin(a) * 1.6))
        bota(b, (M(x, 0)[0], .08, z - .02), (M(x, 0)[0] + s * .045, 0, z + .16), .056)
        c = M(x, 498, z)
        b.bola((c[0], c[1], c[2] + .045), (.052, .06, .045), k=.03)
        arrugas(b, [[(c[0] - .06, c[1] + .06 + i * .05, c[2] + .06, .003), (c[0], c[1] + .045 + i * .055, c[2] + .088, .006), (c[0] + .06, c[1] + .075 + i * .05, c[2] + .06, .003)] for i in range(4)])
        # embroidery down the seam of the breeches
        for i in range(14):
            y = 395 + i * 10
            b.bola((M(x + s * 30 - s * i * .5, 0)[0], M(0, y)[1], z * (.6 + i * .03) + .035), (.007, .008, .008), k=.003)
    b.bola(M(1000, 395, .02), (.1, .08, .1), k=.04)
    # trunk: broad chest, high waist with sash
    b.linea([M(1000, 345, 0, .15), M(1000, 290, 0, .15), M(999, 225, .0, .178), M(998, 188, -.005, .18), M(998, 174, -.01, .14)], k=.03, plano=((0, 0, 1), .74))
    for s in (-1, 1):
        b.bola(M(1000 + s * 34, 195, .1), (.085, .07, .045), k=.05)
        b.linea([M(1000 + s * 14, 156, -.02, .042), M(1000 + s * 60, 172, -.02, .06), M(1000 + s * 92, 184, -.015, .072)], k=.025)
    b.tela([(M(0, 290)[1], 0, 0, .152, .122), (M(0, 262)[1], 0, 0, .156, .126)], k=.008, pliegues=lambda a, h: .02 * np.sin(h * 14 + a * 1.2))
    b.linea([M(1058, 262, .1, .02), M(985, 262, .145, .024), M(930, 285, .15, .02)], k=.006, plano=((0, 0, 1), .5))
    # waistcoat buttons, two rows
    for i in range(5):
        for s in (-1, 1):
            b.bola(M(1000 + s * (15 + i * 2.2), 252 - i * 19, .139 + (.012 if i > 1 else 0) + .004 * i - (.012 if i > 3 else 0)), (.0125, .0125, .009), k=.003)
    # coat: hollow, open in front, down to the calves, with braided edges; collar and lapels
    b.tela([(M(0, 632)[1], 0, -.075, .235, .15), (M(0, 520)[1], 0, -.06, .23, .155), (M(0, 400)[1], 0, -.04, .216, .16), (M(0, 290)[1], 0, -.02, .19, .15), (M(0, 215)[1], 0, -.01, .215, .165), (M(0, 178)[1], 0, -.015, .2, .15)],
           k=.012, grueso=.026, arco=(128, 412), pliegues=lambda a, h: .045 * (1 - h) ** .7 * np.sin(a * 9 + h * 1.5))
    for s in (-1, 1):
        borde = [M(1000 + s * 74, 625, .035, .0125), M(1000 + s * 66, 470, .075, .0125), M(1000 + s * 56, 320, .1, .0125), M(1000 + s * 58, 230, .135, .014), M(1000 + s * 46, 172, .125, .014), M(1000 + s * 24, 134, .068, .012)]
        b.linea(borde, k=.008)
        for t in range(46):
            q = np.array(borde[int(t / 46 * 5)]) * (1 - (t / 46 * 5) % 1) + np.array(borde[int(t / 46 * 5) + 1]) * ((t / 46 * 5) % 1)
            b.bola((q[0] + s * .017, q[1], q[2] + .004), (.0065, .0075, .008), k=.002)
        b.linea([M(1000 + s * 22, 142, .045, .02), M(1000 + s * 37, 128, -.01, .026), M(1000 + s * 25, 122, -.075, .024)], k=.01, plano=((1, 0, 0), .5))
    # epaulette with fringe on his right shoulder; the other one is under the cloak
    c = M(901, 166, -.015)
    b.bola((c[0], c[1] + .022, c[2]), (.094, .03, .096), giro(0, 0, 14), k=.004)
    for i in range(15):
        q = math.radians(60 + i * 17)
        x, z = c[0] + .086 * math.cos(q), c[2] + .09 * math.sin(q)
        b.linea([(x, c[1] + .012, z, .0125), (x - .006, c[1] - .085, z * 1.03, .011)], k=.002)
    # cloak over his left shoulder and behind, to the ankles
    b.tela([(M(0, 645)[1], .055, -.1, .235, .13), (M(0, 480)[1], .055, -.09, .232, .14), (M(0, 320)[1], .06, -.07, .222, .145), (M(0, 220)[1], .062, -.045, .226, .15), (M(0, 180)[1], .055, -.03, .205, .13), (M(0, 164)[1], .03, -.03, .13, .09)],
           k=.012, grueso=.03, arco=(170, 398), pliegues=lambda a, h: .06 * (1 - h) ** .5 * np.sin(a * 7 + 1))
    b.linea([M(1083, 172, .09, .022), M(1100, 205, .11, .024), M(1100, 270, .1, .02)], k=.02)
    # his right arm: hand flat on the belly
    A = [M(908, 185, -.01, .076), M(886, 235, -.02, .074), M(884, 283, .0, .07), M(903, 296, .085, .062), M(922, 292, .125, .053)]
    b.linea(A, k=.015)
    b.linea([M(906, 297, .095, .069), M(918, 294, .122, .068)], k=.004)
    for i in range(9):
        q = i / 9 * 6.283
        b.bola(M(912 + 1 * math.cos(q), 295 - 24 * math.sin(q), .108 + .064 * math.cos(q)), (.012, .012, .012), k=.003)
    # his left arm: down along the body, half closed hand
    I = [M(1092, 185, -.02, .076), M(1106, 240, -.03, .074), M(1104, 300, -.015, .067), M(1092, 345, .03, .057), M(1086, 358, .045, .05)]
    b.linea(I, k=.015)
    b.linea([M(1100, 322, .008, .073), M(1093, 342, .03, .072)], k=.004)
    for i in range(9):
        q = i / 9 * 6.283
        b.bola(M(1097 + 26 * math.cos(q), 331, .02 + .068 * math.sin(q)), (.012, .012, .012), k=.003)
    arrugas(b, [[M(893, 212 + i * 22, .045, .003), M(872, 220 + i * 22, .03, .007), M(862, 212 + i * 22, -.02, .003)] for i in range(4)] + [[M(1090, 215 + i * 24, .05, .003), M(1118, 224 + i * 24, .035, .007), M(1133, 214 + i * 24, -.02, .003)] for i in range(4)])
    # rock behind the heels, as in the original
    b.linea([M(1000, 676, -.12, .1), M(1010, 600, -.14, .07)], k=.03)
    b.d[:, b.ejes[1] < 0, :] = 9
    cuerpo = b.malla('Morelos', 21000, 1)
    b = Barro(((-.42, .72, -.05), (.42, 1.2, .3)), .0042)
    mano(b, M(921, 291, .13), (.86, -.18, .16), (.1, .1, -1), s=-1, cierra=.14, abre=.05, pulgar=.15, grande=1.36)
    mano(b, M(1086, 352, .045), (-.1, -1, .12), (-1, .1, -.1), s=-1, cierra=.5, abre=.05, pulgar=.5, grande=1.34)
    manos = b.malla('manos de Morelos', 4200, 1)
    b = Barro(((-.13, -.2, -.17), (.13, .16, .15)), .0025)
    cara(b, ceno=1.0, boca=-.005, ancho=1.09, nariz=1.16, mejilla=1.2, cuello=.066)
    b.bola((0, .042, -.014), (.0835, .087, .0955), k=.004)
    # tight headscarf: band over the brow, smooth crown, knot and tails at the nape
    b.tela([(.04, 0, -.008, .084, .096), (.07, 0, -.012, .084, .095), (.09, 0, -.014, .074, .084)], k=.02)
    b.linea([(.0855 * math.cos(q), .049 + .008 * math.sin(q), -.008 + .0975 * math.sin(q), .0095) for q in np.linspace(0, 6.2832, 30)], k=.004, n=1)
    b.linea([(.0865 * math.cos(q), .062 + .008 * math.sin(q), -.009 + .097 * math.sin(q), .0045) for q in np.linspace(0, 6.2832, 30)], k=.003, n=1)
    b.bola((-.02, .03, -.112), (.022, .018, .016), k=.006)
    for x in (-.03, .0):
        b.linea([(-.02, .028, -.115, .012), (x - .012, -.02, -.13, .014), (x - .02, -.075, -.125, .005)], k=.004, plano=((0, 0, 1), .5))
    for s in (-1, 1):                       # curls over the ears and long sideburns
        for y, z, r in ((.022, .012, .016), (-.002, .004, .017), (-.026, -.004, .016), (.01, -.024, .018), (-.018, -.032, .018), (-.045, -.02, .015), (-.045, -.045, .016)):
            b.bola((s * (.081 - abs(y) * .1), y, z), (.012, r, r), k=.004)
            b.linea([(s * .094, y + r * .5 * math.sin(q), z + r * .5 * math.cos(q), .0022) for q in np.linspace(0, 5, 8)], k=.0015, modo='quita', n=2)
        b.linea([(s * .07, .01, .026, .009), (s * .068, -.03, .024, .009), (s * .06, -.052, .028, .005)], k=.004)
    for i, r in enumerate((.074, .076)):    # stiff collar with braid
        b.linea([(r * math.cos(q), -.128 - i * .026, -.026 + r * math.sin(q), .012) for q in np.linspace(0, 6.2832, 26)], k=.012, n=1)
    b.tela([(-.19, 0, -.028, .084, .08), (-.118, 0, -.024, .072, .072)], k=.006, grueso=.014)
    cab = b.malla('cabeza de Morelos', 12500, 1)
    poner(cab, M(992, 84, .012), 8, 4, 1.0)
    return [cuerpo, manos, cab]


def poner(ob, o, vuelta=0, inclina=0, e=1.0, lado=0):
    """puts a head on its neck: vuelta to the right of who looks, inclina down"""
    from mathutils import Matrix
    r = math.radians
    ob.data.transform(Matrix.Translation((o[0], -o[2], o[1])) @ Matrix.Rotation(r(vuelta), 4, 'Z') @ Matrix.Rotation(r(lado), 4, 'Y') @ Matrix.Rotation(r(inclina), 4, 'X') @ Matrix.Scale(e, 4))


# ---------------------------------------------------------------- Pacheco
def C(px, py, z=0.0, r=None):
    q = ((px - 1582) * .00246, (912 - py) * .00246, z)
    return q if r is None else (*q, r)


def pacheco():
    b = Barro(((-.48, -.03, -.3), (.44, 1.6, .3)), .0056)
    for s, x, z in ((-1, 1578, .03), (1, 1640, -.03)):
        x0 = 1582 + s * 34
        b.linea([C(x0, 560, 0, .108), C(x0, 640, 0, .1), (*C((x0 + x) / 2, 740, z), .078), (*C(x, 840, z), .066), (*C(x, 885, z), .066)], k=.02)
        b.tela([(C(0, 900)[1], C(x, 0)[0], z, .072, .076), (C(0, 850)[1], C(x, 0)[0], z, .066, .069)], k=.01, pliegues=lambda a, h: .05 * np.sin(h * 9 + a * 2))
        bota(b, (C(x, 0)[0], .07, z), (C(x, 0)[0] + s * .05, 0, z + .155), .052)
        arrugas(b, [[C(x - 28, 735 + i * 32, z + .04, .003), C(x, 745 + i * 32, z + .078, .007), C(x + 28, 728 + i * 32, z + .04, .003)] for i in range(5)])
    # double breasted tunic to the middle of the thigh
    b.linea([C(1580, 560, 0, .14), C(1578, 480, 0, .138), C(1578, 400, 0, .162), C(1580, 356, -.005, .16), C(1580, 344, -.01, .125)], k=.03, plano=((0, 0, 1), .76))
    b.tela([(C(0, 684)[1], 0, -.005, .185, .15), (C(0, 600)[1], 0, 0, .172, .14), (C(0, 510)[1], 0, 0, .15, .125), (C(0, 470)[1], 0, 0, .146, .12)], k=.012, pliegues=lambda a, h: .05 * (1 - h) * np.sin(a * 8 + h * 2 + .6))
    b.linea([C(1572, 680, .15, .006), C(1574, 600, .148, .006), C(1576, 520, .13, .005)], k=.004)
    for s in (-1, 1):
        b.linea([C(1580 + s * 16, 326, -.02, .04), C(1580 + s * 58, 340, -.02, .055), C(1580 + s * 84, 352, -.02, .063)], k=.022)
        for i in range(6):
            b.bola(C(1580 + s * (22 + i * 3.4), 462 - i * 23, .117 + .003 * i - (.01 if i > 4 else 0)), (.0105, .0105, .008), k=.002)
        b.linea([C(1580, 330, .108, .008), C(1580 + s * 22, 306, .066, .01)], k=.006)
    b.linea([C(1540, 322, .102, .005), C(1572, 362, .13, .005), C(1590, 395, .137, .005)], k=.002)            # order on its ribbon
    b.bola(C(1590, 402, .138), (.013, .013, .007), k=.002)
    # sash with its knot
    b.tela([(C(0, 512)[1], 0, 0, .156, .13), (C(0, 478)[1], 0, 0, .153, .128)], k=.006, pliegues=lambda a, h: .022 * np.sin(h * 15 + a))
    b.linea([C(1636, 500, .1, .022), C(1650, 560, .1, .026), C(1652, 640, .098, .02)], k=.006, plano=((0, 0, 1), .5))
    b.linea([C(1636, 500, .1, .018), C(1636, 560, .115, .022), C(1632, 612, .115, .018)], k=.006, plano=((0, 0, 1), .5))
    # epaulettes
    for s in ((1,)):
        c = C(1580 + s * 86, 329, -.02)
        b.bola((c[0], c[1] + .008, c[2]), (.078, .024, .08), giro(0, 0, -s * 14), k=.004)
        for i in range(13):
            q = math.radians(-90 + i * 15) if s > 0 else math.radians(90 + i * 15)
            x, z = c[0] + .071 * math.cos(q), c[2] + .074 * math.sin(q)
            b.linea([(x, c[1] - .004, z, .0085), (x + s * .005, c[1] - .058, z * 1.03, .0075)], k=.002)
    # his left arm falls to the hilt of the sabre
    I = [C(1664, 352, -.02, .064), C(1684, 420, -.035, .062), C(1690, 480, -.02, .056), C(1684, 545, .035, .047), C(1680, 566, .055, .042)]
    b.linea(I, k=.014)
    b.linea([C(1688, 520, .012, .058), C(1683, 552, .042, .056)], k=.004)
    arrugas(b, [[C(1660, 385 + i * 26, .035, .003), C(1690, 394 + i * 26, .028, .007), C(1712, 382 + i * 26, -.02, .003)] for i in range(5)])
    b.linea([C(1672, 575, .085, .013), C(1680, 612, .09, .011)], k=.003)
    b.linea([C(1660, 606, .11, .008), C(1682, 612, .09, .01), C(1696, 622, .075, .008)], k=.003)
    b.linea([C(1680, 612, .09, .0125), C(1706, 760, .085, .0115), C(1733, 908, .08, .0085)], k=.002, plano=((0, 0, 1), .6))
    # great cape: over the right shoulder, falling to the ground and round the back
    b.tela([(C(0, 896)[1], -.13, -.07, .2, .15), (C(0, 760)[1], -.135, -.065, .19, .15), (C(0, 600)[1], -.125, -.05, .185, .155), (C(0, 460)[1], -.115, -.035, .2, .165), (C(0, 380)[1], -.1, -.025, .205, .16), (C(0, 344)[1], -.09, -.02, .165, .13), (C(0, 322)[1], -.075, -.02, .1, .085)],
           k=.01, grueso=.024, arco=(98, 318), pliegues=lambda a, h: .085 * (1 - h) ** .5 * np.sin(a * 8.5 + h * 1.2))
    for i in range(4):                                              # hanging folds in front
        x = 1500 - i * 13
        b.linea([C(x + 24 - i * 3, 335 + i * 6, .105 - i * .016, .012), C(x + 6, 480, .125 - i * .024, .02), C(x + 2 - i * 2, 680, .105 - i * .03, .023), C(x + 8 - i * 3, 880, .075 - i * .032, .018)], k=.016)
    b.tela([(C(0, 896)[1], .09, -.13, .17, .07), (C(0, 700)[1], .08, -.1, .16, .07), (C(0, 500)[1], .06, -.085, .15, .06), (C(0, 360)[1], .03, -.07, .15, .07)], k=.02, pliegues=lambda a, h: .1 * (1 - h) * np.sin(a * 6))
    b.d[:, b.ejes[1] < 0, :] = 9
    cuerpo = b.malla('Carlos Pacheco', 21000, 1)
    b = Barro(((.1, .72, -.05), (.34, 1.0, .2)), .0036)
    mano(b, C(1680, 562, .055), (-.06, -.92, .42), (-1, .1, .15), s=-1, cierra=.75, abre=.05, pulgar=.6, grande=1.06)
    manos = b.malla('mano de Pacheco', 2200, 1)
    b = Barro(((-.13, -.21, -.15), (.13, .16, .15)), .0025)
    cara(b, ceno=.35, boca=-.002, ancho=1.0, nariz=1.1, cuello=.06)
    az = np.random.default_rng(7)
    for i in range(150):                                            # full, curly beard and moustache
        q, y = az.uniform(-1.75, 1.75), az.uniform(-.142, -.035)
        if y > -.062 and abs(q) < .62:
            continue
        r = .064 - .02 * max(0, (-y - .1) / .04)
        c = (r * math.sin(q) * 1.02, y, .008 + (r + .016) * math.cos(q) * (1 if y > -.12 else .92))
        b.bola(c, (.0105, .0125, .0095), giro(az.uniform(-40, 40), 0, az.uniform(-40, 40)), k=.0035)
    for s in (-1, 1):
        for i in range(3):
            b.linea([(s * .002, -.041 - i * .003, .092, .005), (s * .018, -.046 - i * .003, .089, .0065), (s * .036, -.06 - i * .002, .074, .0055), (s * .046, -.078, .06, .003)], k=.002)
    pelo(b, 170, 11, .0105, .013)
    b.tela([(-.2, 0, -.032, .078, .074), (-.125, 0, -.026, .068, .068)], k=.006, grueso=.012)
    cab = b.malla('cabeza de Pacheco', 13500, 1)
    poner(cab, C(1556, 258, .0), 24, 0, 1.0)
    return [cuerpo, manos, cab]


def pelo(b, n, semilla, r0, r1, frente=.052):
    """short wavy hair all over the skull, from the brow to the nape"""
    az = np.random.default_rng(semilla)
    b.bola((0, .045, -.022), (.077, .085, .094), k=.01) if False else None
    for i in range(n):
        q, h = az.uniform(-math.pi, math.pi), az.uniform(-.04, 1.0)
        y = -.045 + .17 * h
        delante = math.cos(q)
        if y < frente + .02 * abs(math.sin(q)) and delante > .28:
            continue
        s = math.sqrt(max(0, 1 - ((y - .036) / .089) ** 2)) if y > .036 else 1
        c = np.array([.078 * s * math.sin(q), y, -.014 + .098 * s * delante])
        t = np.array([math.cos(q) * .5, -.7, -math.sin(q) * .5]) * r1 * 1.3
        w = np.array([math.cos(q), 0, -math.sin(q)]) * az.normal(0, .008)
        b.linea([(*(c - t + w), .003), (*(c + (c - [0, .03, -.014]) * .05), r0 * az.uniform(.7, 1.1)), (*(c + t - w), .003)], k=.003, n=3)


# ---------------------------------------------------------------- Humboldt
def U(px, py, z=0.0, r=None):
    q = ((px - 350) * .003, (632 - py) * .003, z)
    return q if r is None else (*q, r)


def humboldt():
    b = Barro(((-.42, -.05, -.32), (.4, 1.62, .4)), .0056)
    # his right leg straight, his left one bent over the rock
    b.linea([U(328, 385, -.01, .108), U(318, 430, 0, .095), U(306, 475, .01, .072), U(298, 520, .0, .064), U(285, 585, -.01, .05)], k=.02)
    b.linea([U(372, 380, .0, .112), U(398, 384, .11, .1), U(418, 384, .215, .078)], k=.03)
    b.linea([U(418, 384, .215, .074), U(412, 430, .215, .066), U(405, 480, .2, .063), U(402, 535, .185, .05)], k=.015)
    for (x, y0, y1, z, rr) in ((300, 478, 596, 0, .068), (408, 422, 552, .2, .066)):
        dx = -16 if x == 300 else -7
        b.tela([(U(0, y1)[1], U(x + dx, 0)[0], z - .012, rr * .84, rr * .9), (U(0, (y0 + y1) / 2 + 10)[1], U(x + dx * .4, 0)[0], z - .004, rr * .98, rr * 1.05), (U(0, y0)[1], U(x, 0)[0], z + .004, rr * 1.13, rr * 1.16)], k=.005,
               pliegues=lambda a, h: .04 * np.clip(1 - h * 1.4, 0, 1) * np.sin(h * 40 + np.sin(a) * 1.5))
        b.tela([(U(0, y0 + 12)[1], U(x, 0)[0], z + .004, rr * 1.2, rr * 1.24), (U(0, y0 - 3)[1], U(x, 0)[0], z + .005, rr * 1.24, rr * 1.27)], k=.004)
    bota(b, U(281, 604, -.012), (U(262, 0)[0], .012, .135), .05)
    bota(b, U(401, 548, .185), (U(418, 0)[0], U(0, 588)[1], .33), .05)
    # torso leaning towards the raised knee
    b.linea([U(350, 378, 0, .125), U(353, 325, .01, .118), U(362, 260, .02, .142), U(366, 205, .015, .15), U(366, 172, .005, .118)], k=.03, plano=((0, 0, 1), .76))
    for s in (-1, 1):
        b.linea([U(366 + s * 14, 148, -.005, .052), U(366 + s * 46, 164, -.005, .058), U(366 + s * 62, 180, 0, .06)], k=.035)
    # waistcoat, buttons, cravat
    b.linea([U(352, 310, .108, .005), U(364, 245, .132, .005), U(372, 180, .118, .005)], k=.003, modo='quita')
    for i in range(6):
        b.bola(U(357 + i * 2.8, 302 - i * 19, .116 + .006 * min(i, 3)), (.0085, .0085, .007), k=.002)
    for i, (x, w) in enumerate(((-.02, .02), (.022, .021), (0, .018))):
        b.linea([U(370, 146, .062, .017), (U(370, 0)[0] + x, U(0, 163)[1], .108, w), (U(372, 0)[0] + x * 1.3, U(0, 184)[1], .13, .01)], k=.004, plano=((0, 0, 1), .5))
    # tail coat: open in front, tails to the knees behind; wide lapels
    b.tela([(U(0, 480)[1], -.09, -.09, .15, .085), (U(0, 400)[1], -.045, -.07, .165, .11), (U(0, 330)[1], .005, -.02, .15, .125), (U(0, 260)[1], .035, .0, .162, .135), (U(0, 195)[1], .045, 0, .168, .13), (U(0, 160)[1], .045, -.005, .13, .1)],
           k=.012, grueso=.022, arco=(118, 418), pliegues=lambda a, h: .05 * (1 - h) * np.sin(a * 7 + h * 3))
    b.tela([(U(0, 465)[1], .16, -.05, .13, .08), (U(0, 380)[1], .12, -.05, .13, .1), (U(0, 310)[1], .07, -.02, .13, .11)], k=.015, grueso=.022, arco=(200, 385), pliegues=lambda a, h: .05 * (1 - h) * np.sin(a * 7))
    for s in (-1, 1):
        x = lambda d: 366 + s * d
        b.linea([U(x(18), 142, .02, .02), U(x(30), 175, .1, .026), U(x(30), 215, .135, .026), U(x(17), 270, .14, .012)], k=.005, plano=((0, 0, 1), .45))
        b.linea([U(x(20), 146, -.02, .026), U(x(24), 136, -.05, .022), U(x(8), 132, -.085, .022)], k=.01)
        b.linea([U(x(28), 182, .125, .004), U(x(46), 192, .112, .004)], k=.004, modo='quita')
    # arms: both come down to rest on the knee
    A = [U(306, 184, .0, .06), U(306, 230, .02, .058), U(318, 276, .07, .054), U(352, 302, .17, .046), U(374, 314, .235, .038)]
    I = [U(428, 184, .0, .06), U(436, 232, .0, .057), U(437, 272, .04, .053), U(428, 300, .16, .045), U(420, 312, .235, .038)]
    for L, s in ((A, -1), (I, 1)):
        b.linea(L, k=.014)
        p, q = np.array(L[3]), np.array(L[4])
        b.linea([(*(p + (q - p) * .4)[:3], .05), (*(p + (q - p) * .8)[:3], .047)], k=.004)
        arrugas(b, [[(L[1][0] - .05, L[1][1] + .06 - i * .045, L[1][2] + .05, .003), (L[1][0] + s * .01, L[1][1] + .045 - i * .045, L[1][2] + .066, .006), (L[1][0] + .05, L[1][1] + .066 - i * .045, L[1][2] + .045, .003)] for i in range(4)], .01)
    # the map he holds on the knee, curled at the end
    b.linea([U(398, 338, .3, .045), U(388, 372, .315, .05), U(374, 412, .3, .052), U(364, 440, .28, .046), U(366, 452, .262, .03)], k=.004, plano=((-.25, .1, 1), .13))
    arrugas(b, [[U(408 - i * 5, 362 + i * 13, .325 - i * .003, .0022), U(368 - i * 5, 356 + i * 13, .322 - i * .003, .0022)] for i in range(6)], .002)
    cuerpo = b.malla('Humboldt', 21000, 1)
    b = Barro(((-.02, .82, .12), (.32, 1.08, .42)), .0036)
    mano(b, U(414, 318, .245), (-.62, -.4, .55), (-.1, -.85, -.5), s=1, cierra=.28, abre=.14, pulgar=.2, grande=1.02)
    mano(b, U(376, 309, .262), (.86, -.22, .32), (.05, -.8, -.6), s=-1, cierra=.3, abre=.14, pulgar=.2, grande=1.02)
    manos = b.malla('manos de Humboldt', 4000, 1)
    b = Barro(((-.42, -.05, -.34), (.4, .52, .4)), .007)
    # rock, plant and book at his feet; octagonal base
    b.linea([U(395, 640, .1, .16), U(398, 605, .14, .11), U(402, 592, .2, .07)], k=.03)
    b.linea([U(372, 640, .02, .15), U(368, 540, .0, .1), U(366, 480, .02, .06)], k=.03)
    for i in range(16):
        az = np.random.default_rng(i)
        c = U(az.uniform(335, 425), az.uniform(520, 630), az.uniform(-.08, .22))
        b.bloque(c, az.uniform(.03, .075, 3), giro(*az.uniform(-40, 40, 3)), r=.012, k=.015)
    for i in range(9):
        q = i * .8
        b.linea([U(350, 556, .1, .012), (U(350, 0)[0] + .05 * math.cos(q), U(0, 540 - i * 7)[1], .13 + .05 * math.sin(q), .02), (U(350, 0)[0] + .1 * math.cos(q), U(0, 545 - i * 8)[1], .14 + .09 * math.sin(q), .003)], k=.004, plano=((0, .5, 1), .35))
    b.bloque(U(330, 596, .14), (.062, .085, .016), giro(-28, 0, -14), r=.004, k=.003)
    for i in range(8):
        q = math.radians(22.5 + i * 45)
    b.d[:, b.ejes[1] < -.01, :] = 9
    roca = b.malla('roca de Humboldt', 5000, 0)
    b = Barro(((-.13, -.21, -.15), (.13, .16, .15)), .0025)
    cara(b, ceno=0, boca=.001, ancho=.95, nariz=1.0, mejilla=.9, cuello=.055)
    pelo(b, 230, 3, .0125, .02, .06)
    for i in range(16):                                             # tousled fringe
        az = np.random.default_rng(40 + i)
        x = az.uniform(-.055, .055)
        b.linea([(x * .8, .105, .045, .008), (x, .092 + az.normal(0, .006), .074, .01), (x * 1.1 + az.normal(0, .012), .062 + az.normal(0, .006), .081, .003)], k=.003)
    for s in (-1, 1):
        b.linea([(s * .068, .03, .022, .009), (s * .068, -.01, .02, .009), (s * .062, -.036, .022, .004)], k=.004)
    b.tela([(-.19, 0, -.03, .074, .072), (-.1, 0, -.024, .064, .066)], k=.006, pliegues=lambda a, h: .04 * np.sin(h * 18 + a * 1.5))
    cab = b.malla('cabeza de Humboldt', 13000, 1)
    poner(cab, U(360, 88, .015), -14, 3, 1.03, 2)
    return [cuerpo, manos, roca, cab]

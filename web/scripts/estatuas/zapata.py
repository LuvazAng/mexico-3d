"""Emiliano Zapata on a rearing horse, Plaza de Armas of Cuernavaca.

The pose is measured on 'Zapata en Cuernavaca.jpg' (Wikimedia Commons), seen from the horse's left:
P(px, py) turns a pixel of that photograph into metres. x is where the horse looks at, z its right side.
"""
import math
import numpy as np
from barro import Barro, giro, curva
from cuerpo import cara, mano, mechones


def P(px, py, z=0.0, r=None):
    q = ((500 - px) / 222, (712 - py) / 222, z)
    return q if r is None else (*q, r)


def caballo():
    b = Barro(((-1.15, -.02, -.5), (1.9, 2.95, .5)), .0105)
    # barrel, rump, chest and neck
    b.linea([P(338, 312, 0, .27), P(385, 338, 0, .3), P(445, 365, 0, .315), P(505, 398, 0, .29), P(552, 424, 0, .27)], k=0, plano=((0, 0, 1), .9))
    for s in (-1, 1):
        b.bola(P(556, 418, s * .13), (.27, .31, .17), giro(0, 0, -25), k=.08)
        b.bola(P(325, 318, s * .13), (.2, .27, .13), giro(0, 0, 15), k=.07)
        b.bola(P(303, 302, s * .1), (.12, .15, .11), k=.05)
        b.bola(P(505, 446, s * .15), (.19, .17, .12), giro(0, 0, -35), k=.06)
        b.bola(P(588, 440, s * .11), (.12, .19, .12), giro(0, 0, -14), k=.09)
    b.linea([P(352, 285, 0, .25), P(346, 235, 0, .205), P(350, 185, 0, .16), P(337, 146, 0, .125), P(318, 128, 0, .1)], k=.08, plano=((0, 0, 1), .66))
    b.linea([P(292, 292, 0, .1), P(303, 238, 0, .1), P(312, 200, 0, .085), P(309, 172, 0, .07)], k=.06, plano=((0, 0, 1), .8))
    # muscles of neck and shoulder
    for s in (-1, 1):
        b.linea([P(330, 160, s * .055, .03), P(318, 215, s * .105, .035), P(300, 280, s * .13, .03)], k=.03)
        b.linea([P(352, 275, s * .2, .02), P(322, 330, s * .245, .035), P(300, 350, s * .2, .03)], k=.04)
        for i in range(5):
            b.linea([P(438 + i * 15, 402 + i * 7, s * .285, .006), P(446 + i * 15, 432 + i * 6, s * .24, .004)], k=.02)
        b.linea([P(520, 395, s * .24, .012), P(565, 440, s * .25, .016), P(560, 480, s * .2, .012)], k=.03, modo='quita')
        b.linea([P(585, 395, s * .2, .01), P(600, 440, s * .2, .012), P(585, 490, s * .17, .01)], k=.03, modo='quita')
    for s in (-1, 1):
        b.linea([P(385, 300, s * .1, .05), P(352, 262, s * .12, .055), P(338, 215, s * .1, .04)], k=.05)
        b.linea([P(478, 330, s * .06, .05), P(530, 352, s * .1, .06), P(575, 385, s * .1, .05)], k=.05)
    # hind legs: thigh, gaskin, hock, cannon, fetlock, hoof
    for s, dx, dy in ((-1, 0, 0), (1, -34, 4)):
        z = s * .16
        b.linea([P(552, 455, z, .215), P(533 + dx * .3, 502, z, .165), P(530 + dx * .6, 545, z, .098), P(549 + dx, 592 + dy, z, .062)], k=.05, plano=((0, 0, 1), .74))
        b.linea([P(563 + dx, 575 + dy, z, .022), P(566 + dx, 600 + dy, z, .035), P(552 + dx, 612 + dy, z, .05)], k=.02)
        b.linea([P(553 + dx, 604 + dy, z, .06), P(537 + dx, 634 + dy, z, .044), P(521 + dx, 660 + dy, z, .046), P(515 + dx, 670 + dy, z, .056)], k=.02, plano=((0, 0, 1), .85))
        b.linea([P(562 + dx, 615 + dy, z, .016), P(546 + dx, 640 + dy, z, .015), P(528 + dx, 668 + dy, z, .02)], k=.008)
        for w in (-.035, .035):
            b.linea([P(541 + dx * .6, 520, z + w, .012), P(556 + dx, 585 + dy, z + w * .6, .012)], k=.02)
        b.linea([P(517 + dx, 672 + dy, z, .05), P(505 + dx, 688 + dy, z, .052)], k=.02)
        b.linea([P(503 + dx, 686 + dy, z, .058), P(497 + dx, 709, z, .078)], k=.008)
        b.linea([P(527 + dx, 664 + dy, z, .022), P(531 + dx, 678 + dy, z, .016), P(529 + dx, 690 + dy, z, .005)], k=.012)
    # fore legs, folded in the air
    for s, K in ((-1, ((312, 345), (255, 343), (205, 334), (184, 372), (176, 418), (172, 442), (174, 462), (176, 476))), (1, ((315, 338), (252, 340), (198, 336), (166, 372), (148, 402), (140, 420), (138, 434), (137, 447)))):
        z = s * .155
        b.linea([P(*K[0], z, .135), P(*K[1], z, .092), P((K[1][0] + K[2][0]) / 2, (K[1][1] + K[2][1]) / 2, z, .066), P(*K[2], z, .058)], k=.05, plano=((0, 0, 1), .85))
        b.bola(P(K[2][0] - 2, K[2][1] - 2, z), (.062, .06, .055), k=.025)
        b.linea([P(*K[2], z, .052), P(*K[3], z, .036), P(*K[4], z, .038)], k=.02, plano=((0, 0, 1), .85))
        b.linea([P(K[2][0] + 9, K[2][1] + 9, z, .014), P(K[3][0] + 7, K[3][1] + 2, z, .013), P(K[4][0] + 6, K[4][1], z, .018)], k=.008)
        b.bola(P(*K[4], z), (.047, .045, .043), k=.015)
        b.linea([P(*K[4], z, .036), P(*K[5], z, .037)], k=.012)
        b.linea([P(*K[5], z, .046), P(*K[7], z, .068)], k=.006)
        b.bloque(P(K[7][0] + 1, K[7][1] + 27, z), (.12, .095, .12), giro(0, 0, -6), k=.004, modo='quita')
        b.linea([P(K[0][0] - 5, K[0][1] - 14, z + s * .05, .03), P(K[1][0] + 5, K[1][1] - 9, z + s * .03, .022), P(K[2][0] + 14, K[2][1] - 4, z + s * .02, .012)], k=.03)
        for w in (-.03, .025):
            b.linea([P(K[1][0], K[1][1] + 6, z + w, .012), P(K[2][0] + 8, K[2][1] + 8, z + w * .7, .01)], k=.016)
    # sheath
    b.linea([P(470, 462, 0, .06), P(448, 462, 0, .035)], k=.05)
    # tail in locks
    base = [P(606, 430, 0, .05), P(642, 428, 0, .075), P(668, 452, 0, .1), P(670, 500, 0, .108), P(680, 546, 0, .092), P(696, 582, 0, .055), P(700, 612, 0, .012)]
    b.linea([(*q[:3], q[3] * (1 if i < 1 else .74)) for i, q in enumerate(base)], k=.02, plano=((0, 0, 1), .8))
    for i in range(17):
        a = i / 17 * 6.283
        q = [(p[0] + .8 * p[3] * math.cos(a + j * .16), p[1] + .5 * p[3] * math.cos(a + j * .16) * .5, .8 * p[3] * math.sin(a + j * .16), max(.006, p[3] * .25)) for j, p in enumerate(base)]
        q[-1] = (q[-1][0] + .03 * math.cos(a * 2), q[-1][1] + .05 * math.sin(a * 3), q[-1][2] * 2.2, .004)
        b.linea(q, k=.004)
    # the ground it stands on
    b.bola(P(492, 716), (.36, .045, .3), k=.02)
    b.d[:, b.ejes[1] < .0, :] = 9
    return b.malla('caballo', 15000, 2)


def cabeza_caballo():
    b = Barro(((.22, 1.95, -.24), (1.28, 2.95, .24)), .0056)
    A, B = np.array(P(313, 124)), np.array(P(249, 221))
    d = (B - A) / np.linalg.norm(B - A)
    up = np.array([d[1], -d[0], 0]) * (-1 if d[0] > 0 else 1)
    if up[1] < 0:
        up = -up
    R = np.stack([d, up, np.cross(d, up)], 1)  # along the head, out of the forehead, side
    with b.en(A, R, .97):
        b.linea([(-.03, -.03, 0, .1), (.08, -.035, 0, .1), (.17, -.03, 0, .088), (.3, -.022, 0, .066), (.42, -.028, 0, .056), (.49, -.035, 0, .054)], k=0, plano=((0, 0, 1), .82))
        for s in (-1, 1):
            b.bola((.09, -.085, s * .045), (.1, .08, .04), k=.03)          # cheek
            b.linea([(.1, .036, s * .052, .02), (.16, .03, s * .064, .018), (.21, .008, s * .055, .012)], k=.015)
            b.bola((.155, .006, s * .07), (.022, .016, .014), k=.004)      # eye
            b.linea([(.13, .012, s * .077, .005), (.155, .026, s * .078, .006), (.18, .01, s * .074, .004)], k=.004)
            b.linea([(.135, -.004, s * .078, .004), (.158, -.013, s * .078, .004), (.178, .002, s * .073, .003)], k=.004)
            b.linea([(.2, -.04, s * .072, .008), (.3, -.04, s * .056, .008), (.36, -.045, s * .048, .005)], k=.012)
            b.bola((.476, -.012, s * .035), (.026, .02, .02), k=.012)
            b.bola((.482, -.008, s * .05), (.015, .009, .012), giro(0, 0, 30), k=.004, modo='quita')
            # ears: turned forward
            b.linea([(-.03, .04, s * .05, .03), (-.062, .085, s * .064, .031), (-.072, .125, s * .066, .02), (-.066, .165, s * .058, .003)], k=.012)
            b.linea([(-.03, .08, s * .088, .009), (-.045, .1, s * .094, .014), (-.055, .135, s * .084, .007)], k=.005, modo='quita')
        # jaw and open mouth
        b.linea([(.08, -.12, 0, .055), (.2, -.105, 0, .042), (.33, -.1, 0, .034), (.42, -.1, 0, .032), (.455, -.098, 0, .03)], k=.02)
        b.linea([(.33, -.072, 0, .007), (.42, -.07, 0, .011), (.52, -.075, 0, .014)], k=.004, modo='quita', plano=((0, 0, 1), 6))
        b.bola((.5, -.045, 0), (.03, .026, .04), k=.015)
        # bridle: noseband, cheek straps, brow band, bit
        t = .0065
        for x, ry, rz, cy in ((.335, .062, .062, -.045), (.02, .1, .094, -.04), (.07, .1, .096, -.04)):
            b.linea([(x + .012 * math.sin(q), cy + ry * 1.08 * math.cos(q), rz * 1.03 * math.sin(q), t) for q in np.linspace(0, 6.283, 18)], k=.002, n=2)
        for s in (-1, 1):
            b.linea([(.03, .0, s * .09, t), (.16, -.035, s * .088, t), (.33, -.05, s * .063, t), (.435, -.075, s * .047, t)], k=.002)
            b.bola((.44, -.078, s * .05), (.022, .022, .007), k=.003)
            b.bola((.16, -.036, s * .092), (.012, .012, .006), k=.002)
    # mane blown back
    M = [((318, 110), (345, 104), (372, 108), (398, 112)), ((325, 116), (355, 112), (380, 122), (396, 116)), ((335, 128), (365, 126), (392, 142), (430, 147)), ((345, 140), (372, 142), (400, 156), (428, 156)),
         ((350, 155), (378, 162), (398, 178), (412, 190)), ((355, 172), (380, 182), (402, 200), (420, 214)), ((358, 190), (384, 204), (404, 222), (418, 238)), ((310, 112), (303, 108), (292, 118), (287, 132)), ((312, 116), (300, 116), (291, 128), (290, 142))]
    az = np.random.default_rng(4)
    for i, L in enumerate(M):
        for j in range(7):
            z, e = az.uniform(-.055, .055), az.normal(0, 5, 2)
            b.linea([P(x + e[0] * k, y + e[1] * k, z * (1 + k * .4), (.02, .017, .012, .003)[k]) for k, (x, y) in enumerate(L)], k=.006)
    return b.malla('cabeza del caballo', 7000, 1)


def montura():
    b = Barro(((-.75, 1.0, -.62), (.85, 2.3, .62)), .008)
    # blanket over the back, saddle with horn and cantle
    eje = [P(372, 332), P(420, 356), P(470, 380), P(520, 405)]
    R = giro(0, 0, -27)
    with b.en(P(446, 366), R):
        b.tela([(-.36, 0, 0, .3, .34), (0, 0, 0, .3, .34), (.36, 0, 0, .3, .33)], k=0, grueso=.03) if False else None
        for x0, x1, a, g in ((-.34, .3, 118, .345), (-.25, .2, 80, .362)):
            for x in np.arange(x0, x1, .02):
                b.linea([(x, g * .97 * math.cos(q), g * .94 * math.sin(q), .014) for q in np.radians(np.linspace(-a, a, 13))], k=.012, n=2)
        for q in np.radians([-118, 118]):                                     # fringe
            for x in np.arange(-.34, .3, .026):
                b.linea([(x, .345 * math.cos(q), .325 * math.sin(q), .009), (x - .004, .345 * math.cos(q) - .055, .325 * math.sin(q) * .99, .006)], k=.002)
            b.linea([(x, .36 * math.cos(q * .93), .345 * math.sin(q * .93), .007) for x in (-.34, -.02, .3)], k=.002)
        b.linea([(.19, .37, -.15, .03), (.215, .42, -.06, .035), (.22, .45, 0, .04), (.215, .42, .06, .035), (.19, .37, .15, .03)], k=.02)
        b.linea([(.22, .45, 0, .024), (.245, .53, 0, .02)], k=.01)
        b.bola((.25, .545, 0), (.04, .016, .04), k=.008)
        b.linea([(-.24, .37, -.19, .025), (-.27, .43, -.1, .03), (-.285, .455, 0, .032), (-.27, .43, .1, .03), (-.24, .37, .19, .025)], k=.02)
        # rolled blanket behind
        b.linea([(-.37, .3, -.27, .055), (-.38, .4, -.12, .06), (-.38, .42, 0, .06), (-.38, .4, .12, .06), (-.37, .3, .27, .055)], k=.006)
        for w in (-.2, -.02, .16):
            b.linea([(-.38 + .066 * math.cos(q), .4 - abs(w) * .25 + .066 * math.sin(q), w, .007) for q in np.linspace(0, 6.283, 12)], k=.002)
        for s in (-1, 1):
            # saddle bags with tooled border and flap
            b.bloque((-.27, .02, s * .385), (.115, .185, .036), giro(0, 0, 4), r=.022, k=.01)
            for q in (.095, .06):
                b.linea([(-.27 + x * q / .095, .02 + y * (q + .075) / .17, s * .424, .006) for x, y in ((-.095, -.16), (.095, -.16), (.095, .16), (-.095, .16), (-.095, -.16))], k=.002, n=1)
            b.linea([(-.33, .06, s * .425, .008), (-.27, -.01, s * .43, .01), (-.21, .07, s * .425, .008)], k=.003)
            b.bola((-.27, -.03, s * .428), (.018, .018, .008), k=.003)
            # stirrup leather and hooded stirrup
        for s in (-1, 1):
            b.linea([(.12, .25, s * .3, .02), (.12, .05, s * .375, .02)], k=.01, plano=((0, 0, 1), .4))
    # breast collar and girth
    for s in (-1, 1):
        b.linea([P(395, 300, s * .28, .013), P(340, 330, s * .275, .013), P(290, 322, s * .15, .013), P(276, 318, 0, .013)], k=.004)
        b.linea([P(400, 380, s * .3, .016), P(402, 420, s * .2, .016), P(402, 436, 0, .016)], k=.004)
    return b.malla('montura', 9500, 1)


def jinete():
    b = Barro(((-.32, 1.15, -.62), (.95, 2.62, .62)), .0068)
    H = lambda x, y, z=0., r=None: P(x, y, z, r)
    # torso, a little turned back, short jacket open over the shirt
    with b.en(P(494, 288), giro(0, 0, 3)):
        b.linea([(0, -.02, 0, .15), (0, .1, 0, .135), (.0, .27, 0, .15), (-.005, .4, 0, .158), (-.01, .47, 0, .12)], k=0, plano=((1, 0, 0), .76))
        for s in (-1, 1):
            b.linea([(-.01, .49, s * .06, .062), (-.01, .47, s * .15, .066), (-.01, .435, s * .195, .068)], k=.03)
        b.linea([(-.01, .5, 0, .062), (0, .58, 0, .056)], k=.02)
        # jacket: hem, lapels, buttons, soutache on the back
        b.tela([(.075, 0, 0, .122, .16), (.2, .002, 0, .126, .166), (.38, 0, 0, .128, .178), (.47, 0, 0, .1, .15)], k=.008, arco=(24, 336), pliegues=lambda a, h: .02 * np.sin(a * 5 + h * 9) * (1 - h))
        for s in (-1, 1):
            b.linea([(.03, .53, s * .05, .012), (.108, .43, s * .055, .014), (.128, .28, s * .06, .012), (.122, .08, s * .072, .012)], k=.004)
            b.linea([(.045, .535, s * .055, .012), (.095, .45, s * .1, .014), (.118, .38, s * .075, .008)], k=.006, plano=((1, 0, 0), .5))
            for i in range(5):
                b.bola((.127 - .001 * i, .12 + i * .055, s * .088), (.007, .009, .009), k=.002)
        for y in (.47, .41, .35, .29, .23, .17):
            b.bola((.119, y, 0), (.006, .007, .007), k=.002)
        b.linea([(.055, .555, 0, .016), (.1, .5, 0, .02), (.122, .43, .004, .024), (.122, .37, .0, .01)], k=.004, plano=((1, 0, 0), .5))   # tie
        # cartridge belt
        for q in np.linspace(0, 6.283, 34)[:-1]:
            b.linea([(.128 * math.cos(q), .015, .165 * math.sin(q), .0085), (.128 * math.cos(q), .068, .165 * math.sin(q), .0065)], k=.002)
        b.tela([(.02, 0, 0, .124, .16), (.062, 0, 0, .124, .16)], k=.003)
        b.linea([(.0, .08, .16, .022), (-.02, -.04, .2, .02), (-.03, -.12, .215, .016)], k=.006, plano=((0, 0, 1), .6))   # holster
    # legs, on both sides of the horse
    for s in (-1, 1):
        b.linea([H(492, 294, s * .1, .115), H(455, 284, s * .235, .102), H(418, 280, s * .335, .086), H(398, 286, s * .375, .073)], k=.03)
        b.linea([H(398, 284, s * .376, .07), H(392, 325, s * .392, .069), H(386, 362, s * .4, .062), H(381, 392, s * .4, .058)], k=.02)
        # flared trouser with buttons down the side, spur and boot
        b.linea([H(385, 374, s * .4, .066), H(380, 400, s * .4, .078)], k=.012, plano=((0, 0, 1), .8))
        for i in range(8):
            b.bola(H(404 - i * 2.3, 300 + i * 13, s * (.448 + .008 * math.sin(i))), (.009, .009, .005), k=.002)
        b.linea([H(382, 398, s * .4, .045), H(372, 409, s * .4, .044), H(350, 403, s * .405, .038), H(333, 397, s * .41, .024)], k=.012, plano=((0, 1, 0), .9))
        b.bloque(H(388, 416, s * .4), (.03, .016, .028), giro(0, 0, 14), r=.006, k=.006)
        b.linea([H(391, 404, s * .37, .006), H(402, 410, s * .4, .007), H(391, 404, s * .43, .006)], k=.002)
        for q in np.linspace(0, 6.283, 9)[:-1]:
            c = np.array(H(405, 412, s * .4))
            b.linea([(*c, .005), (c[0] + .034 * math.cos(q), c[1] + .034 * math.sin(q), c[2], .0035)], k=.001)
        # stirrup
        b.linea([H(367 + 15 * math.cos(q), 398 + 23 * math.sin(q), s * .403, .011) for q in np.linspace(0, 6.283, 14)], k=.003, plano=((0, 0, 1), 2.6))
        # folds of the trousers
        for i, (x, y) in enumerate(((470, 262), (452, 262), (433, 262), (414, 266))):
            b.linea([H(x, y, s * (.17 + i * .06), .005), H(x - 6, y + 20, s * (.25 + i * .052), .008), H(x - 10, y + 36, s * (.27 + i * .045), .004)], k=.022, modo='quita')
        for y in (300, 322, 345):
            b.linea([H(410, y, s * .43, .004), H(395, y + 8, s * .462, .006), H(380, y + 4, s * .44, .003)], k=.022, modo='quita')
    # left arm (near side): elbow back, hand with the reins
    I = [H(505, 186, -.2, .07), H(513, 208, -.235, .064), H(506, 228, -.245, .06), H(478, 224, -.215, .053), H(452, 216, -.16, .044)]
    b.linea(I, k=.02)
    b.linea([H(456, 217, -.168, .05), H(448, 215, -.152, .049)], k=.004)
    # right arm: holds the rifle up
    D = [H(500, 186, .2, .07), H(492, 212, .255, .064), H(480, 230, .275, .059), H(452, 218, .265, .051), H(434, 204, .25, .043)]
    b.linea(D, k=.02)
    b.linea([H(438, 206, .255, .049), H(431, 202, .247, .048)], k=.004)
    for A, z in ((I, -1), (D, 1)):
        for t in range(4):
            p, q = np.array(A[1 + t // 2]), np.array(A[2 + t // 2])
            c = p + (q - p) * (.3 + .4 * (t % 2))
            b.linea([(c[0] - .03, c[1] + .055, c[2] + z * .03, .004), (c[0] + .01, c[1] + .01, c[2] + z * .066, .007), (c[0] + .03, c[1] - .05, c[2] + z * .03, .004)], k=.024, modo='quita')
    # face looks slightly to the left
    return b.malla('jinete', 14000, 1)


def manos_jinete():
    b = Barro(((.1, 2.05, -.3), (.5, 2.55, .42)), .0036)
    mano(b, P(449, 215, -.153), (.75, .1, .5), (.1, -.25, .95), s=-1, cierra=.92, pulgar=.7, grande=1.08)
    mano(b, P(432, 203, .248), (.55, .55, -.55), (.6, -.1, -.75), s=1, cierra=.8, pulgar=.8, grande=1.08)
    return b.malla('manos del jinete', 2600, 1)


def cabeza_jinete():
    b = Barro(((-.15, -.24, -.15), (.15, .17, .16)), .0027)
    cara(b, ceno=.55, boca=-.002, ancho=.95, nariz=1.05)
    for s in (-1, 1):
        # the moustache everybody knows
        for i in range(5):
            e = (i - 2) * .0026
            b.linea([(s * .002, -.0405 + e * .6, .0905, .0052), (s * .017, -.0455 + e, .0895, .0072), (s * .034, -.0545 + e * 1.2, .0775, .0066), (s * .05, -.0585 + e, .063, .0045), (s * .0615, -.052 + e * .5, .053, .0018)], k=.0018)
        for i in range(6):                                                    # hair at the temples
            b.linea([(s * .066, .045 - i * .004, .028 - i * .012, .009), (s * .073, .012 - i * .003, .02 - i * .013, .007), (s * .071, -.02, .008 - i * .013, .003)], k=.003)
    for i in range(9):
        q = -math.pi * i / 8
        b.linea([(.07 * math.cos(q), .03, -.03 + .075 * math.sin(q), .012), (.066 * math.cos(q), -.03, -.035 + .07 * math.sin(q), .01), (.056 * math.cos(q), -.07, -.03 + .058 * math.sin(q), .004)], k=.004)
    b.tela([(-.2, 0, -.03, .085, .08), (-.15, 0, -.026, .069, .067)], k=.004, grueso=.012)
    ob = b.malla('cabeza de Zapata', 9500, 1)
    return ob


def sombrero():
    b = Barro(((-.36, -.16, -.36), (.36, .3, .36)), .0052)
    n = 40
    # wide brim that rises towards the edge, and a tall crown with dents
    for r, y in zip(np.arange(.075, .325, .0085), 9 * [0] + [0] * 60):
        h = .022 * (r / .3) ** 2 + .05 * max(0, (r - .19) / .12) ** 2
        b.linea([(r * math.cos(q), h + .012 * math.cos(2 * q), r * math.sin(q), .0085) for q in np.linspace(0, 6.2832, n)], k=.004, n=1)
    b.linea([(.318 * math.cos(q), .083 + .012 * math.cos(2 * q), .318 * math.sin(q), .021) for q in np.linspace(0, 6.2832, n)], k=.004, n=1)
    b.tela([(0, 0, 0, .1, .112), (.05, 0, 0, .096, .108), (.11, 0, 0, .08, .088), (.155, 0, 0, .06, .066), (.175, 0, 0, .03, .034)], k=.02)
    b.bola((0, .155, 0), (.056, .035, .06), k=.02)
    for s in (-1, 1):
        b.bola((s * .075, .15, .035), (.03, .06, .035), k=.02, modo='quita')
    for y, r in ((.03, 0), (.045, 0)):
        b.linea([(.1 * math.cos(q), y, .112 * math.sin(q), .0065) for q in np.linspace(0, 6.2832, 30)], k=.002, n=1)
    return b.malla('sombrero', 5200, 1)


def rifle():
    b = Barro(((.2, 1.95, .1), (.55, 3.25, .42)), .0042)
    A, B = np.array(P(436, 232, .24)), np.array(P(424, 6, .2))
    f = lambda t, r: (*(A + (B - A) * t), r)
    b.linea([f(-.02, .03), f(.1, .026), f(.2, .021)], k=.004, plano=((0, 0, 1), .6))
    b.linea([f(.2, .023), f(.36, .024), f(.62, .019), f(.8, .015)], k=.006)
    b.linea([f(.36, .0125), f(1, .01)], k=.002)
    b.linea([f(.33, .0095), f(.93, .008)], k=.002) if False else None
    for t in (.62, .8, .9):
        b.linea([f(t, .021 if t < .85 else .014), f(t + .01, .021 if t < .85 else .014)], k=.002)
    c = A + (B - A) * .97
    b.linea([(*c, .004), (c[0] + .025, c[1], c[2], .004)], k=.001)
    c = A + (B - A) * .27
    b.linea([(c[0] + .015, c[1] - .04, c[2], .005), (c[0] + .055, c[1] - .02, c[2], .005), (c[0] + .05, c[1] + .04, c[2], .005), (c[0] + .015, c[1] + .06, c[2], .005)], k=.002)
    c = A + (B - A) * .31
    b.linea([(*c, .008), (c[0], c[1], c[2] + .045, .007)], k=.002)
    b.bola((c[0], c[1], c[2] + .05), .011, k=.002)
    return b.malla('rifle', 1500, 1)


def riendas():
    b = Barro(((.2, 1.85, -.3), (1.2, 2.45, .3)), .0055)
    for s in (-1, 1):
        boca = np.array(P(263, 206, s * .055))
        m = P(330, 214, s * .175)
        b.linea([(*boca, .007), (*m, .007), (*P(392, 211, s * .15 - .02), .007), (*P(441, 210, -.13), .007)], k=.002)
    b.linea([P(441, 214, -.13, .007), P(436, 240, -.2, .007), P(446, 262, -.27, .007), P(462, 268, -.29, .007)], k=.002)
    return b.malla('riendas', 1200, 1)


def hacer():
    import bpy
    from mathutils import Matrix
    O = [caballo(), cabeza_caballo(), montura(), jinete(), manos_jinete(), rifle(), riendas()]
    c, h = cabeza_jinete(), sombrero()
    # heads are modelled looking at +z: turned to look where the horse goes, a little to the left
    q = np.array(P(489, 137))
    lugar = lambda o, g, e=1.0, inc=0.0: Matrix.Translation((q[0] + o[0], -(q[2] + o[2]), q[1] + o[1])) @ Matrix.Rotation(math.radians(90 + g), 4, 'Z') @ Matrix.Rotation(math.radians(inc), 4, 'X') @ Matrix.Scale(e, 4)
    c.matrix_world = lugar((0, 0, 0), 46, 1.04)
    h.matrix_world = lugar((-.012, .066, 0), 46, 1.06, -13)
    for ob in (c, h):
        ob.data.transform(ob.matrix_world)
        ob.matrix_world = Matrix.Identity(4)
    return O + [c, h]

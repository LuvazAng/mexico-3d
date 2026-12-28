"""Low relief of the Temple of the Feathered Serpents, as a height map (0..1).

An own drawing that follows the arrangement of the real one: a feathered serpent that undulates along the talud,
with seated figures and calendar glyphs in its coils, and a row of seated figures in the frieze above. It is an
interpretation, not a survey of the carved stones.
"""
import math
import numpy as np


class Lienzo:
    def __init__(self, ancho, alto, ppm):
        self.p = ppm
        self.h = np.zeros((round(alto * ppm), round(ancho * ppm)), np.float32)
        self.Y, self.X = np.mgrid[0:self.h.shape[0], 0:self.h.shape[1]].astype(np.float32) / ppm
        self.Y = alto - self.Y

    def zona(self, x0, y0, x1, y1):
        H, W = self.h.shape
        a, b = max(0, int(x0 * self.p)), min(W, int(x1 * self.p) + 1)
        c, d = max(0, H - int(y1 * self.p) - 1), min(H, H - int(y0 * self.p))
        return np.s_[c:d, a:b]

    def linea(self, P, g, alto, surco=False, borde=0.02):
        """thick stroke; surco cuts instead of adding"""
        x = [p[0] for p in P]; y = [p[1] for p in P]
        z = self.zona(min(x) - g - .05, min(y) - g - .05, max(x) + g + .05, max(y) + g + .05)
        X, Y = self.X[z], self.Y[z]
        if not X.size:
            return
        d = np.full(X.shape, 9.0, np.float32)
        for (ax, ay), (bx, by) in zip(P, P[1:]):
            ex, ey = bx - ax, by - ay
            t = np.clip(((X - ax) * ex + (Y - ay) * ey) / (ex * ex + ey * ey + 1e-9), 0, 1)
            d = np.minimum(d, np.hypot(X - ax - ex * t, Y - ay - ey * t))
        k = np.clip((g - d) / borde, 0, 1)
        k = k * k * (3 - 2 * k)
        self.h[z] = self.h[z] * (1 - k) + alto * k if surco else np.maximum(self.h[z], alto * k)

    def ovalo(self, x, y, a, b, alto, surco=False):
        z = self.zona(x - a, y - b, x + a, y + b)
        X, Y = self.X[z], self.Y[z]
        k = np.clip((1 - np.hypot((X - x) / a, (Y - y) / b)) * 5, 0, 1)
        self.h[z] = self.h[z] * (1 - k) + alto * k if surco else np.maximum(self.h[z], alto * k)

    def marco(self, x0, y0, x1, y1, r, alto):
        self.linea([(x0, y0), (x1, y0), (x1, y1), (x0, y1), (x0, y0)], r, alto)

    def voluta(self, x, y, r, vuelta, alto, g=0.035, lado=1):
        P = [(x + lado * r * (1 - t) * math.cos(6.28 * vuelta * t), y + r * (1 - t) * math.sin(6.28 * vuelta * t)) for t in np.linspace(0, 0.86, 26)]
        self.linea(P, g, alto)


def figura(c, x, y, e, lado):
    """seated person in profile with a great headdress"""
    q = lambda P: [(x + lado * a * e, y + b * e) for a, b in P]
    c.linea(q([(-.3, .1), (.0, .08), (.36, .1)]), .1 * e, .75)
    c.linea(q([(.3, .12), (.08, .24), (-.2, .2)]), .09 * e, .85)
    c.linea(q([(-.12, .24), (-.1, .5)]), .19 * e, .85)
    c.linea(q([(-.06, .5), (.17, .33), (.36, .42)]), .075 * e, 1)
    c.ovalo(x + lado * .02 * e, y + .72 * e, .19 * e, .17 * e, .95)
    c.linea(q([(.14, .7), (.23, .67)]), .045 * e, .95)
    c.ovalo(x + lado * .07 * e, y + .74 * e, .035 * e, .03 * e, .3, True)
    c.ovalo(x - lado * .13 * e, y + .66 * e, .075 * e, .075 * e, 1)
    # headdress: band, and plumes that fall backwards
    c.linea(q([(-.16, .87), (.2, .87)]), .06 * e, 1)
    for i in range(6):
        c.linea(q([(.14 - .055 * i, .9), (.1 - .1 * i, 1.04 - .02 * i), (-.16 - .1 * i, 1.0 - .085 * i), (-.3 - .055 * i, .8 - .1 * i)]), .034 * e, .8)
    for t in (.3, .4, .5):
        c.linea(q([(-.24, t), (.02, t + .03)]), .014 * e, .4, True)
    c.linea(q([(-.24, .14), (.3, .16)]), .012 * e, .35, True)


def glifo(c, x, y, e):
    c.marco(x - .33 * e, y + .18 * e, x + .33 * e, y + .74 * e, .06 * e, .95)
    c.marco(x - .19 * e, y + .3 * e, x + .19 * e, y + .62 * e, .04 * e, .85)
    c.ovalo(x, y + .46 * e, .1 * e, .09 * e, 1)
    for i in range(6):
        c.linea([(x + (-.27 + .108 * i) * e, y + .82 * e), (x + (-.32 + .128 * i) * e, y + 1.0 * e)], .045 * e, .85)
    for i in range(4):
        c.ovalo(x + (-.27 + .18 * i) * e, y + .06 * e, .075 * e, .07 * e, .9)


def greca(c, x, y, e, lado, arriba=1):
    """squared scroll"""
    c.linea([(x + lado * a * e, y + arriba * b * e) for a, b in ((-.5, -.5), (.5, -.5), (.5, .45), (-.28, .45), (-.28, -.1), (.12, -.1))], .1 * e, .7)


def serpiente(largo, alto, sentido=1, ppm=70):
    c = Lienzo(largo, alto, ppm)
    n = max(2, round(largo / 6.2))
    ini, fin = largo * .13, largo * .85
    A, m = alto * .25, alto * .5
    # squarish wave: long flat runs joined by steep ones
    f = lambda x: m + A * math.tanh(3.2 * math.sin((x - ini) / (fin - ini) * 2 * math.pi * n)) / math.tanh(3.2)
    P = [(x, f(x)) for x in np.linspace(ini, fin, 90 * n)]

    def corrida(d):
        R = []
        for i, p in enumerate(P):
            a, b = P[max(0, i - 1)], P[min(len(P) - 1, i + 1)]
            L = math.dist(a, b)
            R.append((p[0] - (b[1] - a[1]) / L * d, p[1] + (b[0] - a[0]) / L * d))
        return R
    r = alto * .155
    # background: squared scrolls
    paso = (fin - ini) / n
    for i in range(n * 2 + 1):
        x = ini + paso * (i / 2)
        for y, s in ((alto * .12, 1), (alto * .88, -1)):
            greca(c, x - .32, y, alto * .17, 1, s)
            greca(c, x + .32, y, alto * .17, -1, s)
    # figures over the low coils, glyphs under the high ones
    for i in range(n):
        x = ini + paso * (i + .75)
        figura(c, x, m - A + r * .9, alto * .6, 1 if i % 2 else -1)
        x = ini + paso * (i + .25)
        if i % 2:
            figura(c, x, alto * .02, alto * .5, -1)
        else:
            glifo(c, x, alto * .03, alto * .54)
    # bundles of long feathers, lying back along the body
    ac, k = 0, 0
    for i in range(1, len(P)):
        a, b = P[i - 1], P[i]
        d = math.dist(a, b)
        ac += d
        if ac > .13:
            ac, k = 0, k + 1
            if k % 9 > 5:
                continue
            ux, uy = (b[0] - a[0]) / d, (b[1] - a[1]) / d
            for s in (1, -1):
                nx, ny = -uy * s, ux * s
                g = r * (.95 + .1 * (k % 9))
                Q = [(a[0] + nx * r * .7, a[1] + ny * r * .7), (a[0] + nx * g * 1.25 - ux * .12, a[1] + ny * g * 1.25 - uy * .12), (a[0] + nx * g * 1.5 - ux * .42, a[1] + ny * g * 1.5 - uy * .42)]
                Q = [(px, min(alto - .06, max(.06, py))) for px, py in Q]
                c.linea(Q, .058, .68, borde=.03)
    c.linea(P, r, .3, True, .02)
    c.linea(P, r * .92, .9, borde=.05)
    for d in (-.62, -.28, .28, .62):
        c.linea(corrida(r * d), .02, .4, True)
    # cut shells along the spine
    ac = 0
    for i in range(1, len(P)):
        ac += math.dist(P[i - 1], P[i])
        if ac > .62:
            ac = 0
            x, y = P[i]
            c.ovalo(x, y, r * .5, r * .5, .35, True)
            c.ovalo(x, y, r * .42, r * .42, 1)
            c.ovalo(x, y, r * .16, r * .16, .4, True)
    # head: open jaws, eye with its brow, fangs, forked tongue, crest
    x, y, e = fin, f(fin), alto * .42
    for i in range(7):
        a = 1.7 + i * .24
        c.linea([(x + e * .25 + e * t * math.cos(a + .5 * t), min(alto - .06, max(.06, y + e * .3 + e * t * math.sin(a + .5 * t)))) for t in np.linspace(.3, 1.6, 9)], e * .075, .72)
    c.linea([(x, y), (x + e * .55, y + e * .34), (x + e * 1.25, y + e * .3), (x + e * 1.4, y + e * .55)], e * .27, 1)
    c.linea([(x, y - e * .1), (x + e * .55, y - e * .5), (x + e * 1.3, y - e * .52)], e * .2, .95)
    c.voluta(x + e * 1.34, y + e * .72, e * .32, 1.2, 1, e * .09)
    c.linea([(x + e * .2, y + e * .66), (x + e * .5, y + e * .78), (x + e * .85, y + e * .6)], e * .07, 1)
    c.ovalo(x + e * .5, y + e * .42, e * .19, e * .17, .35, True)
    c.ovalo(x + e * .5, y + e * .42, e * .12, e * .11, 1)
    c.linea([(x + e * .1, y - e * .02), (x + e * 1.4, y + e * .0)], e * .03, .3, True)
    for i in range(4):
        c.linea([(x + e * (.6 + .22 * i), y + e * .1), (x + e * (.55 + .22 * i), y - e * .14)], e * .07, .95)
    c.linea([(x + e * .5, y - e * .2), (x + e * 1.5, y - e * .18), (x + e * 1.8, y + e * .02)], e * .06, .9)
    c.linea([(x + e * 1.45, y - e * .18), (x + e * 1.8, y - e * .4)], e * .06, .9)
    # tail: fan of plumes
    x, y = ini, f(ini)
    for i in range(9):
        a = math.pi + (i - 4) * .27
        c.linea([(max(.05, x + alto * .82 * t * math.cos(a)), min(alto - .05, max(.05, y + alto * .7 * t * math.sin(a)))) for t in np.linspace(.1, 1, 8)], alto * .036, .78)
    c.ovalo(x, y, r * 1.05, r * 1.05, .95)
    c.ovalo(x, y, r * .5, r * .5, .4, True)
    c.linea([(0, .03), (largo, .03)], .03, .8)
    return c.h[:, ::sentido]


def friso(largo, alto, ppm=70):
    c = Lienzo(largo, alto, ppm)
    c.linea([(0, .05), (largo, .05)], .05, .8)
    c.linea([(0, alto - .05), (largo, alto - .05)], .05, .8)
    n = round(largo / 1.75)
    for i in range(n):
        x = largo * (i + .5) / n
        figura(c, x - .32, .1, alto * .74, 1)
        greca(c, x + .36, alto * .66, alto * .3, -1)
        c.marco(x + .2, alto * .14, x + .54, alto * .42, .045, .85)
        c.ovalo(x + .37, alto * .28, .07, .07, 1)
        c.linea([(x + .8, .1), (x + .8, alto - .1)], .035, .8)
    return c.h

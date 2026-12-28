"""Ground of Xochicalco: Joerd elevation plus the levels of its terraces.

Metres from the origin (x east, y north). Heights from DATUM, the ground of the Plaza de la Estela de los Dos
Glifos. The outline of the terraces was measured over aerial photographs and the OpenStreetMap plan; their
heights were estimated from photographs and are approximate.
"""
import json
import math
import os
import numpy as np

ORIGEN = (-99.2968, 18.8030)
DATUM = 1333.0
MLAT, MLNG = 110650.0, 111320 * math.cos(math.radians(ORIGEN[1]))

# name, level, polygon
NIVELES = [
    ('Plaza Principal', 15.5, [(12, 59), (73, 58), (104, 196), (62, 203), (22, 212), (10, 238), (-4, 242), (-77, 259), (-99, 168), (-74, 143), (-40, 134), (-20, 126), (12, 122), (11, 108), (14, 80)]),
    ('Pie de la Gran Pirámide', 0.0, [(6, 0), (100, 0), (100, 15.2), (6, 15.2)]),
    ('Pie del muro poniente', 0.5, [(-6, 14), (7, 14), (7, 57), (-6, 57)]),
    ('Plaza de la Estela de los Dos Glifos', 0.0, [(-6, 2), (100, 2), (108, -4), (108, -68), (98, -78.5), (28, -78.5), (7, -69), (6, -44), (3, -12)]),
    ('Acceso sur', -3.2, [(37, -85), (72, -85), (73, -128), (37, -126)]),
    ('Terraza de la Gran Pirámide', 8.4, [(8, 15), (98, 14), (101, 30), (121.6, 31), (127.4, 59), (131, 78), (131.6, 92), (126, 99), (124, 142), (128, 172), (112, 190), (106, 200), (76, 200), (60, 58), (8, 58)]),
    ('Andador norte', 10.0, [(76, 199), (107, 199), (92, 232), (77, 262), (66, 256), (66, 203)]),
    ('Ala poniente de la Acrópolis', 12.5, [(-99, 217), (-86, 213), (-97, 168), (-104, 152), (-124, 156), (-112, 185)]),
    ('Terraza norte', 12.5, [(9, 239), (22, 212), (66, 203), (66, 256), (40, 268), (22, 278), (8, 283), (2, 262)]),
    ('Juego de Pelota Norte', 10.0, [(8, 284), (22, 280), (70, 262), (79, 288), (30, 308), (14, 312)]),
    ('Extremo norte de la Acrópolis', 15.5, [(-77, 260), (-4, 243), (4, 262), (6, 280), (-18, 303), (-61, 314)]),
    ('Descanso de la escalera', 4.6, [(-34, 62.5), (-4, 59), (-3, 66), (-33, 70)]),
    ('Pórtico de la escalera', 9.3, [(-31, 71), (-4, 67.6), (-3, 86.5), (-27.6, 88)]),
    ('Patio de las escalinatas', 9.5, [(-27, 87), (0, 86), (7, 108), (3, 112), (-20, 113)]),
    ('Patio de los pórticos', 0.5, [(-42, 10), (-3, 10), (-3, 55), (-41, 55)]),
    ('Juego de Pelota Este', 4.5, [(127, 88), (158, 87), (166, 134), (169, 164), (139, 168), (134, 140), (128, 100)]),
    ('Plataforma oriente', 3.0, [(128, 62), (157, 66), (158, 87), (129, 88)]),
    ('Terraza de acceso', -1.0, [(172, 62), (200, 68), (252, 70), (262, 88), (262, 132), (215, 142), (172, 140)]),
    ('Juego de Pelota Sur', -24.0, [(-128, -53), (-52, -54), (-52, -119), (-108, -119), (-128, -91)]),
    ('Terraza del Palacio', -35.5, [(-268, -113), (-182, -107), (-196, -132), (-200, -168), (-238, -175), (-268, -142)]),
]
LEVEL = {n: z for n, z, _ in NIVELES}


def _dem():
    d = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'xochicalco-relieve.json')))
    return d, np.array(d['z'], float) / 10


_D, _H = _dem()


def natural(x, y):
    """elevation model, metres over the datum"""
    u = np.clip((np.asarray(x, float) - _D['x0']) / _D['paso'], 0, _H.shape[1] - 1.001)
    v = np.clip((np.asarray(y, float) - _D['y0']) / _D['paso'], 0, _H.shape[0] - 1.001)
    i, j = u.astype(int), v.astype(int)
    a, b = u - i, v - j
    return (_H[j, i] * (1 - a) + _H[j, i + 1] * a) * (1 - b) + (_H[j + 1, i] * (1 - a) + _H[j + 1, i + 1] * a) * b - DATUM


def distancia(P, x, y):
    """signed distance to a polygon, negative inside"""
    x, y = np.asarray(x, float), np.asarray(y, float)
    d, dentro = np.full(x.shape, 1e9), np.zeros(x.shape, bool)
    for (ax, ay), (bx, by) in zip(P, P[1:] + P[:1]):
        ex, ey = bx - ax, by - ay
        t = np.clip(((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey), 0, 1)
        d = np.minimum(d, np.hypot(x - ax - ex * t, y - ay - ey * t))
        c = (ay > y) != (by > y)
        dentro ^= c & (x < ex * (y - ay) / (ey if ey else 1e-9) + ax)
    return np.where(dentro, -d, d)


def suelo(x, y, caida=26.0):
    """ground: level inside every terrace; outside, a slope from its foot down to the natural hill"""
    x, y = np.asarray(x, float), np.asarray(y, float)
    n = natural(x, y)
    peso, suma = np.zeros(x.shape), np.zeros(x.shape)
    cerca = np.full(x.shape, 1e9)
    fijo, z = np.zeros(x.shape, bool), n.copy()
    for _, h, P in NIVELES:
        d = distancia(P, x, y)
        m = (d <= 0) & ~fijo
        z[m] = h
        fijo |= m
        cerca = np.minimum(cerca, np.maximum(d, 0))
        w = 1 / (np.maximum(d, 0.3) ** 3)
        # the foot of a retaining wall is halfway to the hill, never above the terrace
        pie = np.minimum(h, h * 0.45 + n * 0.55)
        peso += w
        suma += w * pie
    s = np.clip(cerca / caida, 0, 1)
    s = s * s * (3 - 2 * s)
    fuera = suma / peso * (1 - s) + n * s
    return np.where(fijo, z, fuera)

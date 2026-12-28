"""Ground of Teopanzolco: Joerd elevation outside, and the levelled plaza inside.

Metres from the origin (x east, y north), heights from DATUM, the lawn of the plaza. The elevation model has the
pyramid smeared into it, so inside the fence only its border is used: the plaza is flat (it was levelled in 1963,
El Tlacuache 1010) and the ground goes from there to the streets. The level of the east side is approximate.
"""
import json
import math
import os
import numpy as np
from xochicalco_terreno import distancia  # noqa: F401
from teopanzolco_datos import CLARO

MLAT, MLNG = 110650.0, 111320 * math.cos(math.radians(18.930536))
# the plan was drawn over an aerial photograph that lies 3.2 m east and 2.6 m south of OpenStreetMap
ORIGEN = (-99.222113 - 3.2 / MLNG, 18.930536 + 2.6 / MLAT)
DATUM = 1557.8
FOSO = -1.4
NIVELES = [
    ('Foso', FOSO - 0.5, [(-4.4, -29.6), (9.4, -29.6), (9.4, -35.8), (24.6, -35.8), (24.6, 4.2), (9.4, 4.2), (9.4, -1.9), (-4.4, -1.9)]),
    ('Plaza', 0.0, [(-73.6, -57.6), (-46, -58.4), (-12, -58.4), (34, -44), (34, 48), (-20, 52), (-73.6, 60.6)]),
    ('Pie del Templo de Tezcatlipoca', -1.2, [(51, -31), (80.2, -31), (80.2, 6), (51, 6)]),
]
LEVEL = {n: z for n, z, _ in NIVELES}
_D = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'teopanzolco-relieve.json')))
_H = np.array(_D['z'], float) / 10


def natural(x, y):
    """elevation model, metres over the datum"""
    u = np.clip((np.asarray(x, float) - _D['x0']) / _D['paso'], 0, _H.shape[1] - 1.001)
    v = np.clip((np.asarray(y, float) - _D['y0']) / _D['paso'], 0, _H.shape[0] - 1.001)
    i, j = u.astype(int), v.astype(int)
    a, b = u - i, v - j
    return (_H[j, i] * (1 - a) + _H[j, i + 1] * a) * (1 - b) + (_H[j + 1, i] * (1 - a) + _H[j + 1, i + 1] * a) * b - DATUM


def suelo(x, y):
    """level inside every terrace; from there, a slope that meets the streets at the fence"""
    x, y = np.asarray(x, float), np.asarray(y, float)
    n = natural(x, y)
    z, fijo = n.copy(), np.zeros(x.shape, bool)
    peso, suma, cerca = np.zeros(x.shape), np.zeros(x.shape), np.full(x.shape, 1e9)
    for nombre, h, P in NIVELES:
        d = distancia(P, x, y)
        m = (d <= 0) & ~fijo
        z[m] = h
        fijo |= m
        if nombre == 'Foso':
            continue
        cerca = np.minimum(cerca, np.maximum(d, 0))
        w = 1 / np.maximum(d, 0.3) ** 2
        peso += w
        suma += w * h
    orilla = np.maximum(-distancia(CLARO, x, y), 0)
    s = cerca / np.maximum(cerca + orilla, 1e-6)
    s = s * s * (3 - 2 * s)
    return np.where(fijo, z, suma / peso * (1 - s) + n * s)

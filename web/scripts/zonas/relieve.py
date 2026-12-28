"""Terrain tiles with the ground lowered under a zone that brings its own (python relieve.py).

The elevation model has one height every 4.5 m or more: it can not hold the terraces, and it would come out through
them. Under the zone the tiles keep the lowest height nearby, and at its border they go back to the original value.
Writes public/morelos/relieve/{z}/{x}/{y}.png and relieve/teselas.js, the list of what is served from here.
"""
import io
import json
import math
import os
import urllib.request
import numpy as np
from PIL import Image
import zona

AQUI = os.path.dirname(os.path.abspath(__file__))
SALIDA = os.path.normpath(os.path.join(AQUI, '../../public/morelos/relieve'))
FUENTE = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{}/{}/{}.png'
ZONAS = ('xochicalco', 'teopanzolco')
hechas = []
for nombre in ZONAS:
    _, T, D = zona.cargar(nombre)
    CLARO, ORLA = D.CLARO, D.ORLA
    a, b, c, d = D.CAJA
    CAJA = (a - 10, c - 10, b + 10, d + 5)
    X0, X1, Y0, Y1 = a - 120, b + 120, c - 125, d + 120
    gx, gy = np.meshgrid(np.arange(X0, X1 + 1, 3.0), np.arange(Y0, Y1 + 1, 3.0))
    MODELO = np.minimum(T.suelo(gx, gy), T.natural(gx, gy)) + T.DATUM

    def minimo(r):
        """lowest ground within r metres"""
        M, k = MODELO.copy(), int(math.ceil(r / 3))
        for eje in (0, 1):
            p = np.pad(M, [(k, k) if e == eje else (0, 0) for e in (0, 1)], mode='edge')
            n = M.shape[eje]
            M = np.min([np.take(p, np.arange(i, i + n), eje) for i in range(2 * k + 1)], axis=0)
        return M

    for z, radio in ((13, 40), (14, 22), (15, 13)):
        n = 2 ** z
        bajo = minimo(radio)
        X = lambda lng: (lng + 180) / 360 * n
        Y = lambda lat: (.5 - math.asinh(math.tan(math.radians(lat))) / (2 * math.pi)) * n
        lng = lambda x: T.ORIGEN[0] + x / T.MLNG
        lat = lambda y: T.ORIGEN[1] + y / T.MLAT
        for ty in range(int(Y(lat(CAJA[3]))), int(Y(lat(CAJA[1]))) + 1):
            for tx in range(int(X(lng(CAJA[0]))), int(X(lng(CAJA[2]))) + 1):
                q = urllib.request.Request(FUENTE.format(z, tx, ty), headers={'User-Agent': 'mexico-3d-research/1.0'})
                a = np.array(Image.open(io.BytesIO(urllib.request.urlopen(q, timeout=20).read())).convert('RGB')).astype(float)
                h = a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768
                i = (np.arange(256) + .5) / 256
                lo = (tx + i) / n * 360 - 180
                la = np.degrees(np.arctan(np.sinh(np.pi * (1 - 2 * (ty + i) / n))))
                x, y = np.meshgrid((lo - T.ORIGEN[0]) * T.MLNG, (la - T.ORIGEN[1]) * T.MLAT)
                d = T.distancia(CLARO, x, y)
                w = np.clip((ORLA[0] - d) / ORLA[1], 0, 1)
                # around the zone the ground follows the foot of its terraces, as the model does
                h2 = h + (T.suelo(x, y) - T.natural(x, y)) * (d < ORLA[4])
                if not ((d < ORLA[2]).any() or np.abs(h2 - h).max() > .05):
                    continue
                w = w * w * (3 - 2 * w)
                c, f = np.clip(((x - X0) / 3).round().astype(int), 0, gx.shape[1] - 1), np.clip(((y - Y0) / 3).round().astype(int), 0, gx.shape[0] - 1)
                nuevo = h2 * (1 - w) + np.minimum(h2, bajo[f, c] - 1.2) * w - np.clip((ORLA[2] - d) / ORLA[3], 0, .7) * (1 - w) + 32768
                b = np.stack([nuevo // 256, nuevo % 256 // 1, nuevo % 1 * 256 // 1], -1)
                igual = (d > ORLA[2]) & (np.abs(h2 - h) < .02)
                b[igual] = a[igual]
                os.makedirs(f'{SALIDA}/{z}/{tx}', exist_ok=True)
                Image.fromarray(b.astype(np.uint8)).save(f'{SALIDA}/{z}/{tx}/{ty}.png', optimize=True)
                hechas.append(f'{z}/{tx}/{ty}')
                print(hechas[-1], round(float((nuevo - 32768 - h).min()), 1), flush=True)
open(f'{SALIDA}/teselas.js', 'w', newline='\n').write('// Written by scripts/zonas/relieve.py: terrain tiles changed under the archaeological zones\nexport const propias = new Set(' + json.dumps(hechas) + ")\nexport const FUENTE = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/'\nexport const relieve = clave => propias.has(clave) ? new URL(`./${clave}.png`, import.meta.url).href : `${FUENTE}${clave}.png`\n")

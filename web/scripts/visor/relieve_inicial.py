"""Light copies of the elevation tiles that the opening view of Morelos needs.

The originals (Tilezen Joerd, public bucket) store height in steps of 1/256 m, which is mostly noise and does not
compress. Here heights are rounded to 1/8 m and written as lossless WebP: about a third of the size. Tiles changed under
the archaeological zones (relieve.py) are read from this folder, so run this again after changing one of them:

    python web/scripts/visor/relieve_inicial.py
"""
import io
import math
import re
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
from PIL import Image

SAL = Path(__file__).resolve().parents[2] / 'public/morelos/relieve'
FUENTE = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/'
LNG, LAT = -99.2342, 18.9215  # historic centre of Cuernavaca


def lugar(z):
    n = 2 ** z
    return (LNG + 180) / 360 * n, (0.5 - math.asinh(math.tan(math.radians(LAT))) / (2 * math.pi)) * n


def lista():
    x, y = (int(v) for v in lugar(14))
    # level 15 under the first blocks of the city, then coarser and coarser around them
    claves = [f'15/{i}/{j}' for i in range(2 * x - 2, 2 * x + 4) for j in range(2 * y - 2, 2 * y + 4)]
    for z, r in ((14, 1), (13, 1), (12, 1), (10, 0), (9, 0), (5, 0)):
        x, y = (int(v) for v in lugar(z))
        claves += [f'{z}/{i}/{j}' for i in range(x - r, x + r + 1) for j in range(y - r, y + r + 1)]
    return claves


def hacer(clave):
    propia = SAL / f'{clave}.png'
    if propia.exists():
        bruto = propia.read_bytes()
    else:
        with urllib.request.urlopen(FUENTE + clave + '.png', timeout=30) as r:
            bruto = r.read()
    a = np.asarray(Image.open(io.BytesIO(bruto)).convert('RGB')).astype(np.int64)
    v = (a[..., 0] * 65536 + a[..., 1] * 256 + a[..., 2] + 16) // 32 * 32
    img = Image.fromarray(np.stack([v >> 16, v >> 8 & 255, v & 255], -1).astype(np.uint8))
    destino = SAL / f'{clave}.webp'
    destino.parent.mkdir(parents=True, exist_ok=True)
    img.save(destino, lossless=True, quality=100, method=6)
    vuelta = np.asarray(Image.open(destino).convert('RGB')).astype(np.int64)
    error = np.abs((vuelta - a) @ [256, 1, 1 / 256]).max()
    assert error <= 0.0626, (clave, error)
    return len(bruto), destino.stat().st_size


if __name__ == '__main__':
    claves = lista()
    with ThreadPoolExecutor(8) as p:
        pesos = list(p.map(hacer, claves))
    texto = '// Written by scripts/visor/relieve_inicial.py: light copies of the elevation around the opening view\nexport const ligeras = new Set(' + re.sub("'", '"', str(claves)) + ')\n'
    (SAL / 'ligeras.js').write_text(texto, encoding='utf8', newline='\n')
    print(len(claves), 'tiles,', sum(a for a, _ in pesos) // 1024, 'KB ->', sum(b for _, b in pesos) // 1024, 'KB')

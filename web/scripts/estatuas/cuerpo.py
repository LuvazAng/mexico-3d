"""Heads and hands shared by the statues. Head frame: origin between the ears, chin at -0.118, top at 0.12."""
import math
import numpy as np
from barro import Barro, giro


def cara(b, ceno=0.0, boca=0.0, ancho=1.0, nariz=1.0, mejilla=1.0, cuello=.056, anteojos=False):
    """bare face and neck. ceno: how much it frowns; boca: corners of the mouth, down when negative"""
    A = ancho
    b.bola((0, .036, -.014), (.073 * A, .084, .094), k=0)
    b.bola((0, -.018, .022), (.061 * A, .088, .062), k=.03)
    for s in (-1, 1):
        b.linea([(s * .057 * A, -.03, -.008, .02), (s * .05 * A, -.068, .012, .019), (s * .022, -.096, .05, .016)], k=.03)
        b.bola((s * .046 * A, -.014, .046), (.021 * mejilla, .017, .022), k=.022)
        b.bola((s * .05 * A, .035, .035), (.02, .03, .03), k=.03)
        b.linea([(s * .05 * A, .02, .056, .007), (s * .034, .0285, .071, .0085), (s * .016, .03 - .011 * ceno, .0785, .009), (0, .026 - .0065 * ceno, .0785, .008)], k=.012)
    b.bola((0, -.101, .062), (.021, .0155, .017), k=.02)
    b.bola((0, -.058, .062), (.03, .022, .02), k=.02)
    N = nariz
    for s in (-1, 1):
        b.bola((s * .0315, .006, .083), (.0195, .0135, .0135), k=.012, modo='quita')
    b.linea([(0, .022, .076, .0075), (0, .002, .088 + .002 * N, .0075), (0, -.02, .098 + .004 * N, .0095)], k=.01)
    b.bola((0, -.0245, .0985 + .004 * N), (.0105, .0095, .011), k=.006)
    for s in (-1, 1):
        b.bola((s * .0125 * N, -.028, .0885), (.0062, .0066, .0105), k=.009)
        b.bola((s * .006, -.0355, .095), (.0032, .003, .006), k=.002, modo='quita')
        b.bola((s * .0305, .0038, .0602), .0152, k=.001)
        # lids, iris and the fold under the eye
        b.linea([(s * .0145, .002, .0725, .0022), (s * .023, .0128, .0758, .0024), (s * .034, .0132, .0744, .0026), (s * .047, .003, .065, .0024)], k=.003)
        b.linea([(s * .0145, .002, .0725, .0018), (s * .024, -.0068, .0738, .002), (s * .036, -.006, .0718, .002), (s * .047, .003, .065, .002)], k=.003)
        b.linea([(s * .018, -.013, .0725, .002), (s * .032, -.0155, .071, .0025), (s * .045, -.011, .064, .002)], k=.008)
        b.bola((s * .0298, .0042, .0762), (.0046, .005, .0028), k=.0008, modo='quita')
        # brows
        b.linea([(s * .012, .031 - .0135 * ceno, .0845, .0042), (s * .028, .0315 - .001 * ceno, .0815, .0052), (s * .043, .0325, .071, .0042), (s * .054, .024, .058, .002)], k=.004)
        b.linea([(s * .0185, -.031, .0815, .0012), (s * .0285, -.046, .0735, .002), (s * .032, -.06, .0675, .0008)], k=.009, modo='quita')
        # ears
        b.linea([(s * .072 * A, .022, -.006, .005), (s * .081 * A, .029, -.016, .006), (s * .083 * A, .014, -.026, .0055), (s * .079 * A, -.008, -.019, .0055), (s * .073 * A, -.028, -.006, .0062)], k=.004)
        b.bola((s * .073 * A, .002, -.012), (.006, .022, .014), k=.004)
    if ceno:
        for s in (-1, 1):
            b.linea([(s * .005, .021, .088, .0012), (s * .006, .037, .0845, .0016)], k=.003, modo='quita')
        b.linea([(-.03, .056, .073, .001), (0, .0535, .0815, .0014), (.03, .056, .073, .001)], k=.003, modo='quita')
    y = -.0565
    b.linea([(-.0245, y + boca, .0705, .0028), (-.009, y + .0062, .0835, .0048), (0, y + .0045, .0848, .0044), (.009, y + .0062, .0835, .0048), (.0245, y + boca, .0705, .0028)], k=.004)
    b.linea([(-.021, y - .003 + boca, .071, .003), (0, y - .0085, .0825, .0064), (.021, y - .003 + boca, .071, .003)], k=.004)
    b.linea([(-.027, y + boca - .0005, .0735, .0013), (0, y - .0012, .0895, .0016), (.027, y + boca - .0005, .0735, .0013)], k=.0015, modo='quita')
    b.bola((0, y - .0225, .082), (.017, .006, .007), k=.008, modo='quita')
    b.linea([(0, -.05, -.022, cuello + .003), (0, -.13, -.026, cuello), (0, -.21, -.034, cuello + .008)], k=.02)
    for s in (-1, 1):
        b.linea([(s * .058, -.045, -.022, .012), (s * .04, -.12, .012, .012), (s * .012, -.185, .034, .011)], k=.015)
    b.bola((0, -.125, .032), (.011, .015, .012), k=.012)


def mechones(b, filas, k=.004, semilla=1, onda=.0):
    """hair in locks: (points with radius, how many, spread)"""
    az = np.random.default_rng(semilla)
    for P, n, ancho in filas:
        for i in range(n):
            d = az.normal(0, ancho, 3)
            f = az.uniform(0, 6.28)
            Q = []
            for j, p in enumerate(P):
                t = j / max(1, len(P) - 1)
                o = onda * math.sin(f + t * 7)
                Q.append((p[0] + d[0] + o, p[1] + d[1] * .6 + o * .5, p[2] + d[2], p[3] * az.uniform(.8, 1.15)))
            b.linea(Q, k=k)


def mano(b, muneca, direccion, palma, s=1, cierra=.3, abre=.12, pulgar=.5, grande=1.0, por_dedo=None):
    """hand from the wrist. direccion: where the fingers point; palma: normal out of the palm; s: 1 when the thumb
    is on the side direccion x palma, -1 on the other; cierra: 0 flat, 1 fist"""
    D, N = (np.array(q, float) / np.linalg.norm(q) for q in (direccion, palma))
    N = N - D * (N @ D)
    N /= np.linalg.norm(N)
    L = np.cross(D, N) * s
    R, W = np.stack([L, D, N], 1), np.array(muneca, float)
    with b.en(W, R, grande):
        # palm: thumb side +x, fingers +y, palm +z
        b.linea([(0, -.03, 0, .026), (0, .012, 0, .027)], k=.012, plano=((0, 0, 1), .72))
        b.bloque((-.002, .05, 0), (.038, .042, .0135), r=.013, k=.014)
        b.bola((.026, .036, .009), (.017, .03, .014), giro(0, 0, -20), k=.012)
        b.bola((-.028, .036, .007), (.013, .032, .012), k=.012)
        for i, (x, y, l, r) in enumerate(((.029, .088, .078, .0106), (.0095, .092, .086, .011), (-.0105, .089, .08, .0105), (-.029, .081, .063, .0093))):
            c = (por_dedo[i] if por_dedo else cierra) * 1.0
            a, p, u = (1.5 - i) * abre * .5, np.array([x, y, 0]), 0.0
            Q = [(*p, r * 1.12)]
            for j, f in enumerate((.46, .31, .23)):
                u += c * (1.35, 1.6, 1.0)[j]
                p = p + l * f * np.array([math.sin(a) * math.cos(u), math.cos(a) * math.cos(u), math.sin(u)])
                Q.append((*p, r * (1, .93, .8)[j]))
            b.linea(Q, k=.0035, n=3)
            b.bola((x, y - .003, -.005), (.0085, .009, .0085), k=.006)
        t = pulgar
        b.linea([(.03, .018, .006, .0125), (.047, .045, .012 + .012 * t, .0112), (.053 - .012 * t, .073, .018 + .024 * t, .0102), (.05 - .03 * t, .096 - .008 * t, .02 + .032 * t, .0082)], k=.006, n=3)

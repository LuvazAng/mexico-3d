"""Builder of prehispanic architecture for Blender: stepped bodies, stairs with balustrades, walls, pillars.

Frame: x east, y north, z up, in metres from the origin of the zone. Every part ends as its own object
inside a named collection, so the .blend stays editable.
"""
import math
import random
import bpy
from mathutils import Vector, noise
from mathutils.geometry import tessellate_polygon


def area(P):
    return sum(P[i - 1][0] * P[i][1] - P[i][0] * P[i - 1][1] for i in range(len(P))) / 2


def ccw(P):
    return list(P) if area(P) > 0 else list(P)[::-1]


def meter(P, t):
    """polygon (counterclockwise) with every edge moved inwards; t is one number or one per edge"""
    n = len(P)
    T = t if isinstance(t, (list, tuple)) else [t] * n
    L = []
    for i in range(n):
        a, b = P[i], P[(i + 1) % n]
        dx, dy = b[0] - a[0], b[1] - a[1]
        d = math.hypot(dx, dy)
        L.append((a[0] - dy / d * T[i], a[1] + dx / d * T[i], dx / d, dy / d))
    R = []
    for i in range(n):
        (px, py, ux, uy), (qx, qy, vx, vy) = L[i - 1], L[i]
        k = ux * vy - uy * vx
        if abs(k) < 0.02:
            R.append((qx, qy))
            continue
        s = ((qx - px) * vy - (qy - py) * vx) / k
        R.append((px + ux * s, py + uy * s))
    return R


class Parte:
    def __init__(self, obra, nombre, coleccion, celda):
        self.o, self.nombre, self.col, self.celda = obra, nombre, coleccion, celda
        self.v, self.f, self.m, self.mats, self.idx = [], [], [], [], {}

    def __enter__(self):
        return self

    def __exit__(self, *a):
        if not a[0]:
            self.cerrar()

    def vert(self, p):
        k = (round(p[0], 3), round(p[1], 3), round(p[2], 3))
        if k not in self.idx:
            self.idx[k] = len(self.v)
            self.v.append(k)
        return self.idx[k]

    def cara(self, mat, *pts):
        i = []
        for p in pts:
            k = self.vert(p)
            if k not in i:
                i.append(k)
        if len(i) < 3:
            return
        if mat not in self.mats:
            self.mats.append(mat)
        self.f.append(i)
        self.m.append(self.mats.index(mat))

    def quad(self, mat, a, b, c, d, celda=None):
        """quad split in cells, so that it can be worn down"""
        q = celda or self.celda
        L = lambda p, r: math.dist(p, r)
        nu = max(1, round(max(L(a, b), L(d, c)) / q))
        nv = max(1, round(max(L(a, d), L(b, c)) / q))
        mix = lambda p, r, t: tuple(p[k] + (r[k] - p[k]) * t for k in range(3))
        P = [[mix(mix(a, b, u / nu), mix(d, c, u / nu), v / nv) for u in range(nu + 1)] for v in range(nv + 1)]
        for v in range(nv):
            for u in range(nu):
                self.cara(mat, P[v][u], P[v][u + 1], P[v + 1][u + 1], P[v + 1][u])

    def tapa(self, mat, P, z):
        """flat cap of a polygon; z is a height or a function of x, y"""
        h = z if callable(z) else (lambda x, y: z)
        P = ccw(P)
        if len(P) == 4:
            a, b, c, d = [(x, y, h(x, y)) for x, y in P]
            return self.quad(mat, a, b, c, d, max(self.celda, 1.6))
        for t in tessellate_polygon([[Vector((x, y, 0)) for x, y in P]]):
            q = [P[i] for i in t]
            if area(q) < 0:
                q = q[::-1]
            self.cara(mat, *[(x, y, h(x, y)) for x, y in q])

    # ---------- architecture ----------
    def cuerpo(self, P, z0, z1, talud=0.5, muro='piedra', tapa='pasto', hundir=0.8, piso=True):
        """one body with sloping sides; gives back the polygon of its top"""
        P = ccw(P)
        k = hundir / max(z1 - z0, 0.1)
        T = talud if isinstance(talud, (list, tuple)) else [talud] * len(P)
        B, A = meter(P, [-t * k for t in T]), meter(P, T)
        for i in range(len(P)):
            j = (i + 1) % len(P)
            self.quad(muro, (*B[i], z0 - hundir), (*B[j], z0 - hundir), (*A[j], z1), (*A[i], z1))
        if piso:
            self.tapa(tapa, A, z1)
        return A

    def escalonado(self, P, z0, z1, n, talud=0.35, paso=1.0, muro='piedra', tapa='pasto', cima='pasto'):
        """stepped base of n bodies"""
        h = (z1 - z0) / n
        for i in range(n):
            P = self.cuerpo(P, z0 + h * i, z0 + h * (i + 1), talud, muro, cima if i == n - 1 else tapa, 0.8 if i == 0 else 0.25)
            if i < n - 1:
                P = meter(P, paso)
        return P

    def escalera(self, a, b, fondo, z0, z1, alfarda=0.0, alto=0.32, mat='peldano', lado='piedra', roto=None):
        """stairs that climb to the left of a -> b (the foot), with balustrades inside that width.
        roto=(from, to, material): part of the height that lost its steps"""
        dx, dy = b[0] - a[0], b[1] - a[1]
        d = math.hypot(dx, dy)
        ux, uy = dx / d, dy / d
        nx, ny = -uy, ux
        P = lambda s, t, z: (a[0] + ux * s + nx * t, a[1] + uy * s + ny * t, z)
        n = max(2, round((z1 - z0) / alto))
        h, r = (z1 - z0) / n, fondo / n
        s0, s1 = alfarda, d - alfarda
        for i in range(n):
            z, t = z0 + h * i, r * i
            if roto and roto[0] <= i / n < roto[1]:
                if i / n < roto[0] + 1 / n:
                    k = min(n, math.ceil(roto[1] * n))
                    self.quad(roto[2], P(s0, t, z), P(s1, t, z), P(s1, r * k, z0 + h * k), P(s0, r * k, z0 + h * k))
                continue
            self.quad(mat, P(s0, t, z - (0.5 if i == 0 else 0)), P(s1, t, z - (0.5 if i == 0 else 0)), P(s1, t, z + h), P(s0, t, z + h), 1.2)
            self.quad(mat, P(s0, t, z + h), P(s1, t, z + h), P(s1, t + r, z + h), P(s0, t + r, z + h), 1.2)
        for s, e in ((0, alfarda), (d - alfarda, d)) if alfarda else ():
            q = 0.45
            A = [(-0.25, z0 - 0.5), (-0.1, z0 + q), (fondo, z1 + q * 0.35), (fondo, z0 - 0.5)]
            self.quad(lado, P(s, *A[0]), P(e, *A[0]), P(e, *A[1]), P(s, *A[1]))
            self.quad(lado, P(s, *A[1]), P(e, *A[1]), P(e, *A[2]), P(s, *A[2]))
            for x, inv in ((s, False), (e, True)):
                L = [P(x, *p) for p in A]
                self.cara(lado, *(L if inv else L[::-1]))
        if not alfarda:
            for x, inv in ((0, False), (d, True)):
                L = [P(x, 0, z0 - 0.5), P(x, 0, z0 + h), P(x, fondo, z1), P(x, fondo, z0 - 0.5)]
                self.cara(lado, *(L if inv else L[::-1]))

    def muro(self, pts, z, alto=1.8, ancho=0.75, ruina=0.3, mat='piedra', canto='piedra', cerrado=False, talud=0.0):
        """wall along a line; ruina is how uneven the top got"""
        g = self.o.azar
        pts = list(pts) + ([pts[0]] if cerrado else [])
        for a, b in zip(pts, pts[1:]):
            d = math.dist(a, b)
            if d < 0.1:
                continue
            ux, uy = (b[0] - a[0]) / d, (b[1] - a[1]) / d
            w = ancho / 2
            e = w * 0.98
            n = max(1, round((d + 2 * e) / 1.3))
            S = [-e + (d + 2 * e) * i / n for i in range(n + 1)]
            H = []
            for s in S:
                x, y = a[0] + ux * s, a[1] + uy * s
                k = 0.5 + 0.5 * noise.noise((x * 0.23, y * 0.23, 3.1)) + 0.35 * noise.noise((x * 0.9, y * 0.9, 7.7))
                H.append(z + alto * (1 - ruina * min(1, max(0, k))))
            P = lambda s, t, q: (a[0] + ux * s - uy * t, a[1] + uy * s + ux * t, q)
            v = w + talud
            for i in range(n):
                s, t, p, q = S[i], S[i + 1], H[i], H[i + 1]
                self.cara(mat, P(s, -v, z - 0.4), P(t, -v, z - 0.4), P(t, -w, q), P(s, -w, p))
                self.cara(mat, P(t, v, z - 0.4), P(s, v, z - 0.4), P(s, w, p), P(t, w, q))
                self.cara(canto, P(s, -w, p), P(t, -w, q), P(t, w, q), P(s, w, p))
            self.cara(mat, P(S[0], v, z - 0.4), P(S[0], -v, z - 0.4), P(S[0], -w, H[0]), P(S[0], w, H[0]))
            self.cara(mat, P(S[-1], -v, z - 0.4), P(S[-1], v, z - 0.4), P(S[-1], w, H[-1]), P(S[-1], -w, H[-1]))

    def gradas(self, L, z0, z1, n, ancho, muro='piedra', tapa=('piedra',), talud=0.5, fondo=None):
        """stepped wall along the line L (ground behind it to the left of a -> b), closed at both ends"""
        h = (z1 - z0) / n
        N = []
        for i, p in enumerate(L):
            a, b = L[max(0, i - 1)], L[min(len(L) - 1, i + 1)]
            d = math.dist(a, b)
            N.append((-(b[1] - a[1]) / d, (b[0] - a[0]) / d))
        P = lambda i, t, z: (L[i][0] + N[i][0] * t, L[i][1] + N[i][1] * t, z)
        for i in range(len(L) - 1):
            for k in range(n):
                t, z = ancho * k, z0 + h * k
                self.quad(muro, P(i, t - 0.1, z - 0.4), P(i + 1, t - 0.1, z - 0.4), P(i + 1, t + talud, z + h), P(i, t + talud, z + h))
                e = ancho * (k + 1) if k < n - 1 else ancho * (k + 1) + (fondo or 0)
                self.quad(tapa[k % len(tapa)], P(i, t + talud, z + h), P(i + 1, t + talud, z + h), P(i + 1, e, z + h + 0.02), P(i, e, z + h + 0.02), 1.6)
        for i, inv in ((0, False), (len(L) - 1, True)):
            for k in range(n):
                t, z = ancho * k, z0 + h * k
                q = [P(i, ancho * n, z - 0.5), P(i, t - 0.1, z - 0.4), P(i, t + talud, z + h), P(i, ancho * n, z + h)]
                self.quad(muro, *(q[::-1] if inv else q))

    def pilar(self, x, y, z, ancho=0.9, fondo=0.8, alto=1.6, giro=0.0, mat='sillar'):
        c, s = math.cos(giro), math.sin(giro)
        alto *= self.o.azar.uniform(0.75, 1.1)
        P = [(x + c * u - s * v, y + s * u + c * v) for u, v in ((-ancho / 2, -fondo / 2), (ancho / 2, -fondo / 2), (ancho / 2, fondo / 2), (-ancho / 2, fondo / 2))]
        for i in range(4):
            j = (i + 1) % 4
            self.quad(mat, (*P[i], z - 0.3), (*P[j], z - 0.3), (*P[j], z + alto), (*P[i], z + alto), 0.8)
        self.cara(mat, *[(*p, z + alto) for p in P])

    def fila(self, a, b, n, z, **k):
        """row of pillars"""
        g = math.atan2(b[1] - a[1], b[0] - a[0])
        for i in range(n):
            t = i / max(1, n - 1)
            self.pilar(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, z, giro=g, **k)

    def contencion(self, pts, alto, pie, grueso=1.0, talud=0.25, mat='piedra', canto='pasto'):
        """retaining wall along pts, ground to its left: from the foot (a function of x, y) to the level alto"""
        for a, b in zip(pts, pts[1:]):
            d = math.dist(a, b)
            ux, uy = (b[0] - a[0]) / d, (b[1] - a[1]) / d
            n = max(1, round(d / 3))
            F = []
            for i in range(n + 1):
                x, y = a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n
                q = min(alto - 0.2, pie(x + uy * 2.5, y - ux * 2.5) - 0.6)
                t = talud * (alto - q)
                F.append(((x, y, alto), (x + uy * t, y - ux * t, q), (x - uy * grueso, y + ux * grueso, alto)))
            for p, q in zip(F, F[1:]):
                self.quad(mat, p[1], q[1], q[0], p[0])
                self.cara(canto, p[0], q[0], q[2], p[2])

    def cerrar(self):
        if not self.f:
            return
        me = bpy.data.meshes.new(self.nombre)
        me.from_pydata(self.v, [], self.f)
        for m in self.mats:
            me.materials.append(self.o.material(m))
        me.polygons.foreach_set('material_index', self.m)
        me.validate()
        me.update()
        ob = bpy.data.objects.new(self.nombre, me)
        self.o.coleccion(self.col).objects.link(ob)
        self.o.partes.append(ob)
        return ob


class Obra:
    def __init__(self, nombre, material):
        self.nombre, self._mat, self.azar, self.partes = nombre, material, random.Random(nombre), []

    def material(self, m):
        return bpy.data.materials.get(m) or self._mat(m)

    def coleccion(self, n):
        c = bpy.data.collections.get(n)
        if not c:
            c = bpy.data.collections.new(n)
            bpy.context.scene.collection.children.link(c)
        return c

    def parte(self, nombre, coleccion='Estructuras principales', celda=1.1):
        return Parte(self, nombre, coleccion, celda)

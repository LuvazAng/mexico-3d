"""Workshop for the landmarks, on top of Blender: mouldings, columns, joinery, ironwork, statues, reliefs.

Local frame of every part: x to the right, y up, z out of the wall, in metres. The monument frame is the one
of kit.mjs (x east, y up, z south); Blender receives it as (x, -z, y).
"""
import math
import random
import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree

PI = math.pi


def cortar(P, eje, v, s):
    """part of a polygon at one side of a line"""
    R = []
    for i, p in enumerate(P):
        q = P[i - 1]
        a, b = (q[eje] - v) * s, (p[eje] - v) * s
        if (a > 1e-9 and b < -1e-9) or (a < -1e-9 and b > 1e-9):
            k = a / (a - b)
            R.append(tuple(q[j] + (p[j] - q[j]) * k for j in range(len(p))))
        if b >= -1e-9:
            R.append(p)
    return R


class Taller:
    def __init__(self, datos, **op):
        self.datos = datos
        self.id = datos['id']
        self.tris = []  # (panel, a, b, c, na, nb, nc) in the monument frame
        self.pila = [((0, 0, 0), (1, 0, 0), (0, 0, 1))]
        self.azar = random.Random(self.id)
        self.op = dict(marco_vidrio='herreria', dovelas=False, denticulos=False, estrias=0, capitel='toscano', nervios=None, celda=1.5, relieve=None, clavos=True, sencillo=False)
        self.op.update(op)
        for panel, v in datos['tris'].items():
            for i in range(0, len(v), 18):
                t = v[i:i + 18]
                self.tris.append((panel, t[0:3], t[6:9], t[12:15], t[3:6], t[9:12], t[15:18]))
        self.nbase = len(self.tris)

    # ---------- frames ----------
    def m(self, p):
        o, x, z = self.pila[-1]
        return (o[0] + p[0] * x[0] + p[2] * z[0], o[1] + p[1], o[2] + p[0] * x[2] + p[2] * z[2])

    def en(self, x, y, z, giro=0.0):
        """with t.en(...): everything inside is moved and turned"""
        o, X, Z = self.pila[-1]
        c, s = math.cos(giro), math.sin(giro)
        nx = tuple(X[i] * c + Z[i] * s for i in range(3))
        nz = tuple(-X[i] * s + Z[i] * c for i in range(3))
        return self._marco(self.m((x, y, z)), nx, nz)

    def parte(self, p):
        return self._marco(p['o'], p['x'], p['z'])

    def muro(self, a, b):
        """along a wall from a (left, seen from outside) to b"""
        d = (b[0] - a[0], b[1] - a[1])
        return self.en(a[0], 0, a[1], math.atan2(d[1], d[0]))

    def _marco(self, o, x, z):
        t = self

        class M:
            def __enter__(self_):
                t.pila.append((o, x, z))

            def __exit__(self_, *a):
                t.pila.pop()
        return M()

    # ---------- faces ----------
    def tri(self, panel, a, b, c, n=None):
        A, B, C = self.m(a), self.m(b), self.m(c)
        if n:
            o, x, z = self.pila[-1]
            ns = []
            for q in n:
                v = (q[0] * x[0] + q[2] * z[0], q[1], q[0] * x[2] + q[2] * z[2])
                L = math.sqrt(v[0] ** 2 + v[1] ** 2 + v[2] ** 2) or 1
                ns.append((v[0] / L, v[1] / L, v[2] / L))
            # the order of the corners follows the normals
            g = (Vector(B) - Vector(A)).cross(Vector(C) - Vector(A))
            if sum(g[i] * (ns[0][i] + ns[1][i] + ns[2][i]) for i in range(3)) < 0:
                B, C, ns = C, B, [ns[0], ns[2], ns[1]]
        else:
            u = [B[i] - A[i] for i in range(3)]
            w = [C[i] - A[i] for i in range(3)]
            v = (u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0])
            L = math.sqrt(v[0] ** 2 + v[1] ** 2 + v[2] ** 2)
            if L < 1e-8:
                return
            ns = [(v[0] / L, v[1] / L, v[2] / L)] * 3
        self.tris.append((panel, A, B, C, *ns))

    def quad(self, panel, a, b, c, d, n=None):
        self.tri(panel, a, b, c, n and (n[0], n[1], n[2]))
        self.tri(panel, a, c, d, n and (n[0], n[2], n[3]))

    def caja(self, panel, x0, y0, z0, x1, y1, z1, bisel=0.0, atras=False, abajo=True):
        """box; the back (z0) is left out unless asked for. bisel cuts the front edges"""
        b = bisel
        q = self.quad
        if b:
            X0, X1, Y0, Y1 = x0 + b, x1 - b, y0 + b, y1 - b
            zf = z1 - b
            q(panel, (X0, Y0, z1), (X1, Y0, z1), (X1, Y1, z1), (X0, Y1, z1))
            q(panel, (x1, y0, zf), (x1, y1, zf), (X1, Y1, z1), (X1, Y0, z1))
            q(panel, (x0, y1, zf), (x0, y0, zf), (X0, Y0, z1), (X0, Y1, z1))
            q(panel, (x1, y1, zf), (x0, y1, zf), (X0, Y1, z1), (X1, Y1, z1))
            q(panel, (x0, y0, zf), (x1, y0, zf), (X1, Y0, z1), (X0, Y0, z1))
        else:
            zf = z1
            q(panel, (x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1))
        q(panel, (x1, y0, zf), (x1, y0, z0), (x1, y1, z0), (x1, y1, zf))
        q(panel, (x0, y0, z0), (x0, y0, zf), (x0, y1, zf), (x0, y1, z0))
        q(panel, (x0, y1, zf), (x1, y1, zf), (x1, y1, z0), (x0, y1, z0))
        if abajo:
            q(panel, (x0, y0, z0), (x1, y0, z0), (x1, y0, zf), (x0, y0, zf))
        if atras:
            q(panel, (x1, y0, z0), (x0, y0, z0), (x0, y1, z0), (x1, y1, z0))

    def torno(self, panel, x, z, perfil, lados=16, suave=True, estrias=0, hondo=0.07, arco=(0, 2 * PI), escala=(1, 1)):
        """surface of revolution; perfil from bottom to top [(radius, y)]. estrias cuts flutes in it"""
        n = lados
        a0, a1 = arco
        N = []
        for i in range(len(perfil)):
            p, q = perfil[max(i - 1, 0)], perfil[min(i + 1, len(perfil) - 1)]
            d = math.hypot(q[0] - p[0], q[1] - p[1]) or 1
            N.append(((q[1] - p[1]) / d, -(q[0] - p[0]) / d))

        def P(k, a):
            r = perfil[k][0]
            if estrias:
                r *= 1 - hondo * abs(math.sin(a * estrias / 2)) ** 0.7
            return (x + math.cos(a) * r * escala[0], perfil[k][1], z + math.sin(a) * r * escala[1])

        def V(k, a):
            return (math.cos(a) * N[k][0] / escala[0], N[k][1], math.sin(a) * N[k][0] / escala[1])
        for i in range(n):
            t0, t1 = a0 + (a1 - a0) * i / n, a0 + (a1 - a0) * (i + 1) / n
            for k in range(len(perfil) - 1):
                if abs(perfil[k][0]) < 1e-6 and abs(perfil[k + 1][0]) < 1e-6:
                    continue
                pts = (P(k, t0), P(k + 1, t0), P(k + 1, t1), P(k, t1))
                ns = (V(k, t0), V(k + 1, t0), V(k + 1, t1), V(k, t1)) if suave and not estrias else None
                if perfil[k + 1][0] > 1e-6:
                    self.tri(panel, pts[0], pts[1], pts[2], ns and ns[:3])
                if perfil[k][0] > 1e-6:
                    self.tri(panel, pts[0], pts[2], pts[3], ns and (ns[0], ns[2], ns[3]))

    def tubo(self, panel, pts, r, lados=5, r1=None, cerrado=False, tapas=False):
        """round bar along a line of points"""
        V = [Vector(p) for p in pts]
        n = len(V)
        aros = []
        arriba = None
        for i in range(n):
            if cerrado:
                d = (V[(i + 1) % n] - V[i - 1])
            else:
                d = V[min(i + 1, n - 1)] - V[max(i - 1, 0)]
            d.normalize()
            if arriba is None:
                arriba = Vector((0, 0, 1)) if abs(d.z) < 0.9 else Vector((0, 1, 0))
            u = d.cross(arriba)
            if u.length < 1e-4:
                u = d.cross(Vector((1, 0, 0)))
            u.normalize()
            arriba = u.cross(d)
            w = arriba
            k = r if r1 is None else r + (r1 - r) * i / (n - 1)
            aros.append([(V[i] + (u * math.cos(a) + w * math.sin(a)) * k, u * math.cos(a) + w * math.sin(a)) for a in (2 * PI * j / lados for j in range(lados))])
        for i in range(n if cerrado else n - 1):
            A, B = aros[i], aros[(i + 1) % n]
            for j in range(lados):
                k = (j + 1) % lados
                self.quad(panel, A[j][0], A[k][0], B[k][0], B[j][0], (A[j][1], A[k][1], B[k][1], B[j][1]))
        if tapas:
            for aro, s in ((aros[0], -1), (aros[-1], 1)):
                for j in range(1, lados - 1):
                    p = (aro[0][0], aro[j][0], aro[j + 1][0])
                    self.tri(panel, *(p if s > 0 else (p[0], p[2], p[1])))

    def bulto(self, panel, x, y, z, rx, ry, rz, n=6, m=4):
        """ellipsoid"""
        P = lambda i, j: (math.cos(2 * PI * i / n) * math.sin(PI * j / m), -math.cos(PI * j / m), math.sin(2 * PI * i / n) * math.sin(PI * j / m))
        e = lambda p: (x + p[0] * rx, y + p[1] * ry, z + p[2] * rz)
        k = lambda p: (p[0] / rx, p[1] / ry, p[2] / rz)
        for i in range(n):
            for j in range(m):
                a, b, c, d = P(i, j), P(i, j + 1), P(i + 1, j + 1), P(i + 1, j)
                if j < m - 1:
                    self.tri(panel, e(a), e(b), e(c), (k(a), k(b), k(c)))
                if j > 0:
                    self.tri(panel, e(a), e(c), e(d), (k(a), k(c), k(d)))

    # ---------- mouldings ----------
    def moldura(self, panel, x0, x1, perfil, dentro=0.0, retorno=True):
        """horizontal moulding, perfil [(out, y)] from bottom to top, returned on both ends"""
        k = 1 if retorno else 0
        for (s0, y0), (s1, y1) in zip(perfil, perfil[1:]):
            self.quad(panel, (x0 - s0 * k, y0, s0), (x1 + s0 * k, y0, s0), (x1 + s1 * k, y1, s1), (x0 - s1 * k, y1, s1))
            if retorno:
                self.quad(panel, (x1 + s0, y0, s0), (x1 + s0, y0, -dentro), (x1 + s1, y1, -dentro), (x1 + s1, y1, s1))
                self.quad(panel, (x0 - s0, y0, -dentro), (x0 - s0, y0, s0), (x0 - s1, y1, s1), (x0 - s1, y1, -dentro))
        s, y = perfil[-1]
        self.quad(panel, (x0 - s * k, y, s), (x1 + s * k, y, s), (x1 + s * k, y, -dentro), (x0 - s * k, y, -dentro))

    @staticmethod
    def cima(f, y0, y1):
        h = y1 - y0
        return [(0, y0), (f * .22, y0), (f * .22, y0 + h * .16), (f * .38, y0 + h * .24), (f * .55, y0 + h * .42), (f * .62, y0 + h * .46), (f * .62, y0 + h * .56), (f * .82, y0 + h * .64), (f * .97, y0 + h * .78), (f, y0 + h * .8), (f, y1)]

    def cornisa(self, panel, x0, x1, y0, y1, f, dentro=0.0, denticulos=False, retorno=True):
        self.moldura(panel, x0, x1, self.cima(f, y0, y1), dentro, retorno)
        if denticulos:
            h, n = (y1 - y0) * .3, max(1, round((x1 - x0) / .26))
            for i in range(n):
                u = x0 + (i + .5) * (x1 - x0) / n
                self.caja(panel, u - .065, y0 - h * .55, 0, u + .065, y0 + h * .5, f * .42, abajo=True)

    def barrido(self, panel, camino, perfil, cerrado=False):
        """profile [(away from the opening, out of the wall)] carried along a line in the plane of the wall"""
        n = len(camino)
        N = []
        for i in range(n):
            a = camino[i - 1] if (i or cerrado) else camino[i]
            b = camino[i]
            c = camino[(i + 1) % n] if (i < n - 1 or cerrado) else camino[i]
            u, w = (b[0] - a[0], b[1] - a[1]), (c[0] - b[0], c[1] - b[1])
            lu, lw = math.hypot(*u), math.hypot(*w)
            n1 = (u[1] / lu, -u[0] / lu) if lu > 1e-9 else None
            n2 = (w[1] / lw, -w[0] / lw) if lw > 1e-9 else None
            n1, n2 = n1 or n2, n2 or n1
            k = 1 / max(.35, 1 + n1[0] * n2[0] + n1[1] * n2[1])
            N.append(((n1[0] + n2[0]) * k, (n1[1] + n2[1]) * k))
        P = lambda i, q: (camino[i][0] + N[i][0] * q[0], camino[i][1] + N[i][1] * q[0], q[1])
        for i in range(n if cerrado else n - 1):
            j = (i + 1) % n
            for p, q in zip(perfil, perfil[1:]):
                self.quad(panel, P(j, p), P(i, p), P(i, q), P(j, q))
        if not cerrado:
            for i, s in ((0, 1), (n - 1, -1)):
                for k in range(1, len(perfil) - 1):
                    t = (P(i, perfil[0]), P(i, perfil[k]), P(i, perfil[k + 1]))
                    self.tri(panel, *(t if s > 0 else (t[0], t[2], t[1])))

    # ---------- openings ----------
    def vano(self, p):
        C = [tuple(q) for q in p['contorno']]
        w, h, u, v, d, g, s = p['w'], p['h'], p['u'], p['v'], p['d'], p['g'], p['s']
        a, forma, f = w / 2, p['forma'], p['f']
        if forma == 'o':
            camino, cerrado = C, True
        elif p['piso'] or forma != 'r':
            camino, cerrado = C[1:] + C[:1], False
        else:
            camino, cerrado = C, True

        def tope(x):
            """height of the opening at x"""
            y = v
            for i in range(len(C)):
                q, r = C[i], C[(i + 1) % len(C)]
                if (q[0] - x) * (r[0] - x) <= 0 and abs(q[0] - r[0]) > 1e-9:
                    y = max(y, q[1] + (r[1] - q[1]) * (x - q[0]) / (r[0] - q[0]))
            return y

        def fondo(x):
            if forma != 'o':
                return v
            return 2 * (v + h / 2) - tope(x)
        if p['m']:
            m = p['m']
            if self.op['dovelas'] and forma == 'a' and g >= .15:
                self.dovelas(m, u, v + h - a, a, a + g, s, v)
            else:
                k = [(0, 0), (0, s), (g * .3, s), (g * .36, s * .6), (g * .7, s * .6), (g * .76, s * 1.15), (g, s * 1.15), (g, 0)]
                self.barrido(m, camino, k if g > .13 and not self.op['sencillo'] else [(0, 0), (0, s), (g * .4, s), (g * .5, s * .6), (g, s * .6), (g, 0)] if g > .13 else [(0, 0), (0, s), (g, s), (g, 0)], cerrado)
                if forma == 'a' and g >= .24 and w > 1.5:
                    y = v + h
                    self.caja(m, u - g * .42, y - .04, 0, u + g * .42, y + g * 1.18, s * 1.7, .02)
                    for k in (-1, 1):
                        x = u + k * (a + g / 2)
                        self.moldura(m, x - g / 2, x + g / 2, [(0, v + h - a - .2), (min(s * 1.1, .1), v + h - a - .17), (min(s * 1.5, .15), v + h - a - .05), (min(s * 1.5, .15), v + h - a)])
            if not p['piso'] and forma != 'o' and h > .8:
                self.moldura(m, u - a - g, u + a + g, [(0, v - .16), (s * .7, v - .16), (s * 1.4, v - .07), (s * 1.4, v)])
        if f == 'madera':
            self.puerta(u - a, u + a, tope, fondo, -d, 'madera')
        elif f == 'vidrio':
            self.vidriera(u, w, h, v, tope, fondo, -d, camino, cerrado)
        elif f in ('crema', 'cantera', 'rosa', 'blanco') and forma in ('a', 'g') and w < 1.4 and d >= .3:
            self.concha(f, u, v + h - a, -d + .02, a * .97, d * .85, 9)
            self.moldura(p['m'] or f, u - a * .8, u + a * .8, [(0, v - .3), (.12, v - .2), (.2, v - .06), (.2, v)], 0)
        if p['reja'] and not (self.op['sencillo'] and forma == 'a'):
            self.reja(p['reja'], u - a, u + a, tope, fondo, -d * .45)

    def dovelas(self, panel, u, y, r0, r1, s, piso):
        """arch and jambs of separate stones"""
        n = max(7, round(PI * (r0 + r1) / 2 / .34) | 1)
        for i in range(n):
            q0, q1 = PI * i / n + .006 / r0, PI * (i + 1) / n - .006 / r0
            e = s * self.azar.uniform(.8, 1.2) + (s * .5 if i == n // 2 else 0)
            R = r1 * self.azar.uniform(.99, 1.03) + (.08 if i == n // 2 else 0)
            P = lambda q, r, z: (u + math.cos(q) * r, y + math.sin(q) * r, z)
            self.quad(panel, P(q0, r0, e), P(q0, R, e), P(q1, R, e), P(q1, r0, e))
            self.quad(panel, P(q0, R, 0), P(q1, R, 0), P(q1, R, e), P(q0, R, e))
            self.quad(panel, P(q1, r0, 0), P(q0, r0, 0), P(q0, r0, e), P(q1, r0, e))
            self.quad(panel, P(q0, r0, 0), P(q0, R, 0), P(q0, R, e), P(q0, r0, e))
            self.quad(panel, P(q1, R, 0), P(q1, r0, 0), P(q1, r0, e), P(q1, R, e))
        if y - piso > .5 and s < .25:
            n = max(1, round((y - piso) / .45))
            for k in (-1, 1):
                for i in range(n):
                    a, b = sorted((u + k * r0, u + k * (r1 + self.azar.choice((-.03, .05)))))
                    self.caja(panel, a, piso + (y - piso) * i / n + .006, 0, b, piso + (y - piso) * (i + 1) / n - .006, s * self.azar.uniform(.8, 1.15))

    def puerta(self, x0, x1, tope, fondo, z, panel='madera', clavos=None):
        """two leaves of boards with rails and iron studs"""
        w = x1 - x0
        n = max(4, round(w / .19))
        n += n % 2
        for i in range(n):
            a, b = x0 + w * i / n + .006, x0 + w * (i + 1) / n - .006
            y = fondo((a + b) / 2)
            e = z + .05
            ya, yb = tope(a) - .01, tope(b) - .01
            if min(ya, yb) - y < .2:
                continue
            self.quad(panel, (a, y, e), (b, y, e), (b, yb, e), (a, ya, e))
            self.quad(panel, (b, y, e), (b, y, z), (b, yb, z), (b, yb, e))
            self.quad(panel, (a, y, z), (a, y, e), (a, ya, e), (a, ya, z))
        y0, H = fondo((x0 + x1) / 2), tope((x0 + x1) / 2) - fondo((x0 + x1) / 2)
        recto = min(tope(x0 + .03), tope(x1 - .03)) - y0
        filas = [k for k in (.12, .5, .98) if k * recto < H]
        for lado in (0, 1):
            a, b = (x0 + .03, x0 + w / 2 - .015) if not lado else (x0 + w / 2 + .015, x1 - .03)
            for k in filas:
                y = y0 + recto * k - (.14 if k > .9 else 0)
                self.caja(panel, a, y, z, b, y + .14, z + .085, .012)
                if self.op['clavos'] and w > 1.2:
                    m = max(2, round((b - a) / .24))
                    for i in range(m):
                        self.clavo(a + (i + .5) * (b - a) / m, y + .07, z + .085)
        if self.op['clavos'] and w > 1.8:
            for i in range(n):
                x = x0 + w * (i + .5) / n
                for j in range(1, int(H / .42)):
                    y = y0 + j * .42
                    if y < tope(x) - .12:
                        self.clavo(x, y, z + .05, .022)

    def clavo(self, x, y, z, r=.03):
        p = [(x - r, y - r, z), (x + r, y - r, z), (x + r, y + r, z), (x - r, y + r, z)]
        for i in range(4):
            self.tri('herreria', p[i], p[(i + 1) % 4], (x, y, z + r))

    def vidriera(self, u, w, h, v, tope, fondo, z, camino, cerrado):
        m, t = self.op['marco_vidrio'], .035
        k = .95 if self.op['sencillo'] else .66
        nx, ny = max(1, round(w / k)), max(1, round(h / k / 1.15))
        for i in range(1, nx):
            x = u - w / 2 + w * i / nx
            k = t * (1.5 if nx % 2 == 0 and i == nx // 2 else .8)
            self.caja(m, x - k, fondo(x), z, x + k, tope(x), z + .06, abajo=False)
        for x in (u - w / 2, u + w / 2 - .06):
            self.caja(m, x, fondo(x + .03), z, x + .06, max(fondo(x + .03) + .05, min(tope(x + .005), tope(x + .055))), z + .07, abajo=False)
        for j in range(ny + 1):
            y = v + (h - .07) * j / ny
            # how far the opening reaches at this height
            a = w / 2
            while a > .05 and (tope(u + a - .01) < y + .03 or fondo(u + a - .01) > y + .03):
                a -= w / 40
            self.caja(m, u - a, y, z, u + a, y + (.07 if j in (0, ny) else .05), z + .055, abajo=False)

    def reja(self, panel, x0, x1, tope, fondo, z):
        w = x1 - x0
        n = max(3, round(w / .15))
        for i in range(1, n):
            x = x0 + w * i / n
            self.barra(panel, x, fondo(x), tope(x), z)
        y0, H = fondo((x0 + x1) / 2), min(tope(x0 + .05), tope(x1 - .05)) - fondo((x0 + x1) / 2)
        m = max(1, round(H / .85))
        for j in range(m + 1):
            y = y0 + .06 + (H - .12) * j / m
            self.caja(panel, x0, y - .018, z - .012, x1, y + .018, z + .02, abajo=False)

    def barra(self, panel, x, y0, y1, z, t=.012):
        self.quad(panel, (x - t, y0, z - t), (x, y0, z + t), (x, y1, z + t), (x - t, y1, z - t))
        self.quad(panel, (x, y0, z + t), (x + t, y0, z - t), (x + t, y1, z - t), (x, y1, z + t))

    def baranda(self, panel, L, y, alto, paso):
        """wrought iron: bars with a knot, two rails and a row of rings"""
        self.caja(panel, 0, y + alto - .05, -.03, L, y + alto, .03, .012, atras=True)
        for k in (.1, alto - .24):
            self.caja(panel, 0, y + k - .012, -.012, L, y + k + .012, .012, atras=True)
        simple = self.op['sencillo']
        n = max(2, round(L / max(.14, paso * (1 if simple else .7))))
        for i in range(n + 1):
            x = L * i / n
            t = .022 if i in (0, n) else .011
            if simple and 0 < i < n:
                self.barra(panel, x, y, y + alto - .04, 0, .013)
                continue
            self.caja(panel, x - t, y, -t, x + t, y + alto - .04, t, atras=True, abajo=False)
            if 0 < i < n and i % 2:
                self.bulto(panel, x, y + alto * .45, 0, .028, .045, .028, 4, 2)
        r = min(.062, L / n * .45)
        for i in range(0 if simple else n):
            x, c = L * (i + .5) / n, y + alto - .15
            for k in range(8):
                p = lambda q, R: (x + math.cos(q) * R, c + math.sin(q) * R, 0)
                q0, q1 = k * PI / 4, (k + 1) * PI / 4
                self.quad(panel, p(q0, r - .014), p(q0, r), p(q1, r), p(q1, r - .014))

    # ---------- supports ----------
    def pilastra(self, panel, x0, x1, y0, y1, f, relieve=None):
        H, w = y1 - y0, x1 - x0
        if self.op['sencillo']:
            b, c = min(.5, H * .11), min(.42, H * .1)
            self.caja(panel, x0 - .06, y0, 0, x1 + .06, y0 + b, f + .06, abajo=False)
            self.caja(panel, x0, y0 + b, 0, x1, y1 - c, f, abajo=False)
            self.caja(panel, x0 - .05, y1 - c, 0, x1 + .05, y1 - c * .5, f + .05)
            self.caja(panel, x0 - .1, y1 - c * .5, 0, x1 + .1, y1, f + .1)
            return
        b, c = min(.5, H * .11), min(.42, H * .1)
        self.caja(panel, x0 - .07, y0, 0, x1 + .07, y0 + b * .55, f + .08, .015)
        self.caja(panel, x0 - .04, y0 + b * .55, 0, x1 + .04, y0 + b, f + .045, .02)
        self.caja(panel, x0, y0 + b, 0, x1, y1 - c, f)
        # sunk panel
        t = min(.09, w * .2)
        a0, a1, h0, h1 = x0 + t, x1 - t, y0 + b + t, y1 - c - t
        if w > .3 and h1 - h0 > .6:
            e = f + .025
            for q in ((x0, h0 - t, a0, h1 + t), (a1, h0 - t, x1, h1 + t), (a0, h0 - t, a1, h0), (a0, h1, a1, h1 + t)):
                self.caja(panel, q[0], q[1], f, q[2], q[3], e, abajo=False)
            if relieve:
                self.follaje(relieve, a0 + .02, h0 + .05, a1 - .02, h1 - .05, f, .05)
        self._capitel(panel, x0, x1, y1 - c, y1, f)

    def _capitel(self, panel, x0, x1, y0, y1, f):
        h = y1 - y0
        for a, b, s in ((0, .16, .035), (.16, .52, .015), (.52, .74, .055), (.74, 1, .1)):
            self.caja(panel, x0 - s, y0 + h * a, 0, x1 + s, y0 + h * b, f + s, .01 if s > .03 else 0)

    def columna(self, panel, x, z, y0, y1, r, estrias=None, capitel=None, lados=None):
        H = y1 - y0
        estrias = self.op['estrias'] if estrias is None else estrias
        capitel = capitel or self.op['capitel']
        n = lados or (estrias * 4 if estrias else max(12, min(24, round(r * 60))))
        p = min(H * .05, r * .5)
        self.caja(panel, x - r * 1.45, y0, z - r * 1.45, x + r * 1.45, y0 + p, z + r * 1.45, atras=True)
        y = y0 + p
        self.torno(panel, x, z, [(r * 1.4, y), (r * 1.45, y + r * .16), (r * 1.36, y + r * .32), (r * 1.12, y + r * .38), (r * 1.1, y + r * .5), (r * 1.24, y + r * .58), (r * 1.2, y + r * .74), (r * 1.02, y + r * .82)], min(n, 20))
        b0, k = y + r * .82, r * (2.3 if capitel == 'corintio' else 1.15)
        t = y1 - k - p * .8
        self.torno(panel, x, z, [(r, b0), (r, b0 + (t - b0) * .35), (r * .95, b0 + (t - b0) * .7), (r * .86, t)], n, estrias=estrias)
        if capitel == 'corintio':
            self.torno(panel, x, z, [(r * .95, t), (r * .95, t + r * .12), (r * .86, t + r * .14), (r * .88, t + k * .6), (r * 1.15, t + k * .92), (r * 1.2, t + k)], 12)
            for fila, (h, s) in enumerate(((.45, 1.12), (.8, 1.24))):
                for i in range(8):
                    q = (i + fila * .5) * PI / 4
                    self._hoja3(panel, x, z, q, t + k * .1, t + k * h, r * .92, r * s)
        else:
            self.torno(panel, x, z, [(r * .95, t), (r * .97, t + r * .1), (r * .87, t + r * .16), (r * .87, t + r * .42), (r * 1.0, t + r * .5), (r * 1.22, t + r * .8), (r * 1.3, t + r * 1.05), (r * 1.3, t + k)], min(n, 20))
        self.caja(panel, x - r * 1.42, y1 - p * .8, z - r * 1.42, x + r * 1.42, y1, z + r * 1.42, atras=True)

    def _hoja3(self, panel, x, z, q, y0, y1, r0, r1):
        c, s = math.cos(q), math.sin(q)
        P = lambda r, l, y: (x + c * r - s * l, y, z + s * r + c * l)
        w = r0 * .34
        a, b, d = P(r0, -w, y0), P(r0, w, y0), P(r0 * 1.08, 0, y0)
        ym = y0 + (y1 - y0) * .72
        e, f, g = P(r0 * 1.03, -w, ym), P(r0 * 1.03, w, ym), P(r0 * 1.16, 0, ym)
        h = P(r1 * 1.06, 0, y1)
        for t in ((a, d, g, e), (d, b, f, g)):
            self.quad(panel, *reversed(t))
        self.tri(panel, g, h, e)
        self.tri(panel, f, h, g)

    def almenas(self, panel, L, y, paso, w, h, g, punta):
        n = max(1, round(L / paso))
        for i in range(n):
            u = (i + .5) * L / n + self.azar.uniform(-.03, .03)
            a, b = w * self.azar.uniform(.94, 1.04) / 2, g * .75
            t = y + (h - punta) * self.azar.uniform(.94, 1.03)
            self.caja(panel, u - a, y, -b, u + a, t, b * .33, .03, atras=True, abajo=False)
            # overhanging cap and its point
            c = .05
            x0, x1, z0, z1 = u - a - c, u + a + c, -b - c, b * .33 + c
            self.caja(panel, x0, t, z0, x1, t + .1, z1, .015, atras=True)
            q = [(x0 + .02, t + .1, z1 - .02), (x1 - .02, t + .1, z1 - .02), (x1 - .02, t + .1, z0 + .02), (x0 + .02, t + .1, z0 + .02)]
            m = [(u - a * .34, t + punta * .8, z1 * .2 + z0 * .3), (u + a * .34, t + punta * .8, z1 * .2 + z0 * .3), (u + a * .34, t + punta * .8, z0 * .55), (u - a * .34, t + punta * .8, z0 * .55)]
            for j in range(4):
                self.quad(panel, q[j], q[(j + 1) % 4], m[(j + 1) % 4], m[j])
                self.tri(panel, m[j], m[(j + 1) % 4], (u, t + punta + .1, (z0 + z1) / 2))

    # ---------- ornaments ----------
    def concha(self, panel, x, y, z, r, hondo, gajos=11, invertida=False):
        """scallop: a quarter of sphere with ribs, open to the front"""
        nr, na = 5, gajos * 4

        def P(i, j):
            q, k = PI * j / na, i / nr
            onda = .5 + .5 * math.cos(q * gajos * 2)
            f = math.sqrt(max(0, 1 - k * k))
            return (x + math.cos(q) * r * k, y + math.sin(q) * r * k, z + hondo * (1 - f) * .9 + onda * r * .06 * k)
        for i in range(nr):
            for j in range(na):
                a, b, c, d = P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)
                self.tri(panel, a, b, c)
                if i:
                    self.tri(panel, a, c, d)

    def follaje(self, panel, x0, y0, x1, y1, z, alto=.05, paso=None):
        """relief of scrolls and leaves filling a rectangle"""
        w, h = x1 - x0, y1 - y0
        girar = w > h
        if girar:
            w, h = h, w
        if w < .12 or h < .2:
            return
        P = (lambda a, b, c: (x0 + b, y0 + a, z + c)) if girar else (lambda a, b, c: (x0 + a, y0 + b, z + c))
        lado = max(1, round(w / .62))
        ancho = w / lado
        n = max(1, round(h / (paso or ancho * .95)))
        paso = h / n
        R = min(ancho, paso) * .46
        g = R * .17
        for col in range(lado):
            for i in range(n):
                s = 1 if (i + col) % 2 else -1
                cx, cy = ancho * (col + .5) + s * ancho * .02, paso * (i + .5)
                pts = []
                m = 13
                for k in range(m):
                    q = s * (PI * .5 + 3.3 * PI * k / (m - 1)) + (PI if s < 0 else 0)
                    r = R * (1 - .8 * k / (m - 1))
                    pts.append((cx + math.cos(q) * r, cy + math.sin(q) * r, g * (1 - .45 * k / (m - 1)), math.cos(q), math.sin(q)))
                for a, b in zip(pts, pts[1:]):
                    A = [P(a[0] + a[3] * a[2], a[1] + a[4] * a[2], 0), P(a[0], a[1], alto), P(a[0] - a[3] * a[2], a[1] - a[4] * a[2], 0)]
                    B = [P(b[0] + b[3] * b[2], b[1] + b[4] * b[2], 0), P(b[0], b[1], alto), P(b[0] - b[3] * b[2], b[1] - b[4] * b[2], 0)]
                    d = (s > 0) != girar
                    for j in (0, 1):
                        t = (A[j], B[j], B[j + 1], A[j + 1])
                        self.quad(panel, *(t if d else reversed(t)))
                self._flor(panel, P, cx, cy, R * .26, alto * 1.15)
                for k in range(3):
                    q = s * (PI * (.62 + .5 * k)) + (PI if s < 0 else 0)
                    self._hoja(panel, P, cx + math.cos(q) * R * .98, cy + math.sin(q) * R * .98, q + s * .9, R * .52, alto * .9, girar)

    def _hoja(self, panel, P, x, y, q, L, alto, esp=False):
        c, s = math.cos(q), math.sin(q)
        f = lambda a, b, z: P(x + c * a - s * b, y + s * a + c * b, z)
        p, t, a, b, m = f(0, 0, 0), f(L, 0, 0), f(L * .4, L * .3, 0), f(L * .4, -L * .3, 0), f(L * .45, 0, alto)
        for q in ((p, b, m), (b, t, m), (t, a, m), (a, p, m)):
            self.tri(panel, *(reversed(q) if esp else q))

    def _flor(self, panel, P, x, y, r, alto):
        c = P(x, y, alto)
        n = 6
        k = [P(x + math.cos(2 * PI * i / n) * r, y + math.sin(2 * PI * i / n) * r, 0) for i in range(n)]
        esp = Vector(k[1]) - Vector(k[0])
        esp = esp.cross(Vector(c) - Vector(k[0])).z < 0
        for i in range(n):
            t = (k[i], k[(i + 1) % n], c)
            self.tri(panel, *(reversed(t) if esp else t))

    def roseton(self, panel, x, y, z, r, alto=.06, petalos=8):
        P = lambda a, b, c: (x + a, y + b, z + c)
        for i in range(petalos):
            self._hoja(panel, P, 0, 0, 2 * PI * i / petalos, r, alto)
        self._flor(panel, P, 0, 0, r * .3, alto * 1.4)

    def aro(self, panel, x, y, z, r, g, s, n=24, ry=None):
        ry = ry or r
        self.barrido(panel, [(x + math.cos(2 * PI * i / n) * r, y + math.sin(2 * PI * i / n) * ry) for i in range(n)], [(0, z), (0, z + s), (g * .4, z + s), (g * .6, z + s * .7), (g, z + s * .7), (g, z)], True)

    def reloj(self, x, y, z, r, aro='cantera', fondo='blanco'):
        n = 28
        for i in range(n):
            q0, q1 = 2 * PI * i / n, 2 * PI * (i + 1) / n
            self.tri(fondo, (x, y, z + .02), (x + math.cos(q0) * r, y + math.sin(q0) * r, z + .02), (x + math.cos(q1) * r, y + math.sin(q1) * r, z + .02))
        self.aro(aro, x, y, z, r, r * .18, .09, n)
        for i in range(12):
            q = i * PI / 6
            c, s = math.cos(q), math.sin(q)
            t, a, b = r * (.035 if i % 3 else .055), r * .72, r * .93
            f = lambda u, v: (x + c * u - s * v, y + s * u + c * v, z + .035)
            self.quad('vano', f(a, -t), f(b, -t), f(b, t), f(a, t))
        for q, L, t in ((2.2, .5, .05), (.35, .75, .035)):
            c, s = math.cos(q), math.sin(q)
            f = lambda u, v: (x + c * u - s * v, y + s * u + c * v, z + .045)
            self.quad('vano', f(-r * .12, -r * t), f(r * L, -r * t * .4), f(r * L, r * t * .4), f(-r * .12, r * t))

    def cruz(self, panel, h):
        if panel == 'herreria':
            t = h * .022
            self.tubo(panel, [(0, 0, 0), (0, h, 0)], t, 6, tapas=True)
            self.tubo(panel, [(-h * .3, h * .66, 0), (h * .3, h * .66, 0)], t, 6, tapas=True)
            for x, y in ((0, h), (-h * .3, h * .66), (h * .3, h * .66)):
                self.bulto(panel, x, y, 0, t * 2.2, t * 2.2, t * 1.6, 6, 4)
            for a in (1, 3, 5, 7):
                q = a * PI / 4
                self.tubo(panel, [(math.cos(q) * h * .03, h * .66 + math.sin(q) * h * .03, 0), (math.cos(q) * h * .15, h * .66 + math.sin(q) * h * .15, 0)], t * .5, 4)
            self.torno(panel, 0, 0, [(t * 3.4, 0), (t * 2, h * .04), (t * 2.6, h * .08), (t, h * .12)], 8)
        else:
            t = h * .055
            self.caja(panel, -t, 0, -t, t, h, t, t * .3, atras=True)
            self.caja(panel, -h * .3, h * .6, -t, h * .3, h * .7, t, t * .3, atras=True)
            for x0, y0, x1, y1 in ((-t * 1.4, h * .95, t * 1.4, h * 1.0), (-h * .32, h * .585, -h * .28, h * .715), (h * .28, h * .585, h * .32, h * .715)):
                self.caja(panel, x0, y0, -t * 1.3, x1, y1, t * 1.3, atras=True)

    def campana(self, x, z, y0, y1, r):
        h = y1 - y0
        p = [(1, 0), (1.02, .04), (.93, .1), (.78, .22), (.66, .4), (.6, .6), (.55, .76), (.42, .87), (.16, .92), (0, .93)]
        self.torno('bronce', x, z, [(r * a, y0 + h * b) for a, b in p], 20)
        self.torno('bronce', x, z, [(r * .9, y0 + h * .02), (r * .55, y0 + h * .5), (0, y0 + h * .8)][::-1], 12)
        self.torno('bronce', x, z, [(0, y0 - h * .1), (r * .14, y0 - h * .03), (r * .1, y0 + h * .06), (r * .03, y0 + h * .5)], 8)
        self.caja('madera', x - r * 1.25, y0 + h * .93, z - r * .22, x + r * 1.25, y0 + h * 1.2, z + r * .22, .03, atras=True)
        self.caja('madera', x - r * .6, y0 + h * 1.2, z - r * .2, x + r * .6, y0 + h * 1.42, z + r * .2, .03, atras=True)

    def nervios(self, panel, x, z, y, r, alto, n=8, t=None):
        t = t or r * .03
        for i in range(n):
            q = 2 * PI * (i + .5) / n
            pts = [(x + math.cos(q) * r * 1.005 * math.cos(a), y + alto * 1.005 * math.sin(a), z + math.sin(q) * r * 1.005 * math.cos(a)) for a in (PI / 2 * k / 9 * .97 for k in range(10))]
            self.tubo(panel, pts, t, 5, t * .6)

    def tejas(self, p):
        """barrel tiles on a sloping rectangle (or a hip that closes to a point)"""
        a, b, c, d = [Vector(q) for q in p]
        # eave first
        if a.y + b.y > c.y + d.y:
            a, b, c, d = c, d, a, b
        L = max((b - a).length, (c - d).length)
        n = max(2, round(L / .27))
        largo = ((d + c) / 2 - (a + b) / 2).length
        m = max(2, round(largo / .9))
        nor = (b - a).cross(d - a)
        if nor.length < 1e-6:
            nor = (b - a).cross(c - a)
        nor.normalize()
        if nor.y < 0:
            nor = -nor
        for i in range(n):
            t = (i + .5) / n
            e, r = a.lerp(b, t), d.lerp(c, t)
            u = (r - e)
            if u.length < .3:
                continue
            u.normalize()
            w = u.cross(nor)
            sal = e - u * .12
            for j in range(m):
                p0, p1 = sal.lerp(r, j / m), sal.lerp(r, (j + 1) / m)
                r0, r1 = .115, .09
                aro = lambda c, k, h: [c + (w * math.cos(q) + nor * math.sin(q)) * k + nor * h for q in (0, PI / 3, 2 * PI / 3, PI)]
                A, B = aro(p0, r0, .035), aro(p1, r1, .02)
                for k in range(3):
                    v = (A[k], A[k + 1], B[k + 1], B[k])
                    if (v[1] - v[0]).cross(v[3] - v[0]).dot(nor) < 0 and k == 1 or (v[1] - v[0]).cross(v[3] - v[0]).dot((A[k] + A[k + 1]) / 2 - p0) < 0:
                        v = v[::-1]
                    self.quad('teja', *v)
                if j == 0:
                    self.tri('teja', A[0], A[1], A[2])
                    self.tri('teja', A[0], A[2], A[3])

    # ---------- pieces modelled by Blender itself ----------
    def objeto(self, panel, ob, escala=1.0, suave=True, panel2=None, corte=None, borrar=True):
        """add an evaluated Blender object whose axes are already x right, y up, z out"""
        dg = bpy.context.evaluated_depsgraph_get()
        ev = ob.evaluated_get(dg)
        me = ev.to_mesh()
        me.calc_loop_triangles()
        M = ob.matrix_world
        R = M.to_3x3()
        V = [M @ v.co * escala for v in me.vertices]
        N = [(R @ v.normal).normalized() for v in me.vertices]
        propias = [(R @ n.vector).normalized() for n in me.corner_normals] if me.has_custom_normals else None
        for t in me.loop_triangles:
            i, j, k = t.vertices
            p = panel2 if corte is not None and (V[i].y + V[j].y + V[k].y) / 3 > corte else panel
            self.tri(p, V[i], V[j], V[k], (tuple(propias[q] for q in t.loops) if propias else (N[i], N[j], N[k])) if suave else None)
        ev.to_mesh_clear()
        if borrar:
            bpy.data.objects.remove(ob, do_unlink=True)

    def texto(self, panel, texto, x, y, z, alto, grueso=.05, centro=True, letra=None):
        cu = bpy.data.curves.new('rotulo', 'FONT')
        cu.body = texto
        cu.size = alto
        cu.extrude = grueso / 2
        cu.resolution_u = 2
        cu.align_x = 'CENTER' if centro else 'LEFT'
        if letra:
            cu.font = letra
        ob = bpy.data.objects.new('rotulo', cu)
        bpy.context.scene.collection.objects.link(ob)
        ob.location = (x, y, z + grueso / 2)
        bpy.context.view_layer.update()
        self.objeto(panel, ob, suave=False)

    def rejilla(self, panel, P, cerrado=True):
        """smooth surface through rows of points; rows go upwards, points turn from x to z"""
        F, n = [[Vector(p) for p in f] for f in P], len(P[0])
        N = []
        for i, f in enumerate(F):
            g = []
            for j in range(n):
                q0, q1 = (f[j - 1], f[(j + 1) % n]) if cerrado else (f[max(j - 1, 0)], f[min(j + 1, n - 1)])
                v = (F[min(i + 1, len(F) - 1)][j] - F[max(i - 1, 0)][j]).cross(q1 - q0)
                g.append(tuple(v.normalized()) if v.length > 1e-9 else (0, 1, 0))
            N.append(g)
        for i in range(len(F) - 1):
            for j in range(n if cerrado else n - 1):
                k = (j + 1) % n
                self.quad(panel, F[i][j], F[i + 1][j], F[i + 1][k], F[i][k], (N[i][j], N[i + 1][j], N[i + 1][k], N[i][k]))

    def tela(self, panel, h, secciones, lados, pliegues, arco=(0, 2 * PI), giro=0.0):
        """cloth: rings [(y, cx, cz, rx, rz, depth of the folds)] in fractions of the height"""
        a0, a1 = arco
        todo = a1 - a0 > 6.28
        n = lados if todo else lados + 1
        P = []
        for y, cx, cz, rx, rz, f in secciones:
            fila = []
            for j in range(n):
                q = a0 + (a1 - a0) * j / lados
                k = 1 + f * (abs(math.sin(q * pliegues / 2 + giro + y * 2)) - .5)
                fila.append(((cx + math.cos(q) * rx * k) * h, y * h, (cz + math.sin(q) * rz * k) * h))
            P.append(fila)
        self.rejilla(panel, P, todo)

    def figura(self, panel, h, cabeza=None, tipo='SANTO', fino=False, espejo=False):
        """standing figure facing z, made of cloth, limbs and head"""
        cabeza = cabeza or panel
        s, L = (-1 if espejo else 1), (30 if fino else 12)
        T = lambda pts, r0, r1, p=panel: self.tubo(p, [(x * s * h, y * h, z * h) for x, y, z in pts], r0 * h, 8 if fino else 5, r1 * h)
        B = lambda x, y, z, rx, ry, rz, p=panel, n=None: self.bulto(p, x * s * h, y * h, z * h, rx * h, ry * h, rz * h, n or (14 if fino else 6), 8 if fino else 4)
        if tipo == 'PROCER':
            for x in (-1, 1):
                T([(x * .045, .5, 0), (x * .056, .28, .012), (x * .062, .16, 0), (x * .062, .03, -.012)], .052, .03)
                B(x * .067, .022, .03, .032, .026, .068)
                T([(x * .06, .23, .005), (x * .062, .2, 0)], .046, .042)
            self.tela(panel, h, [(.29, 0, -.005, .128, .1, .16), (.36, 0, -.004, .121, .094, .12), (.46, 0, 0, .108, .083, .05), (.535, 0, 0, .094, .072, 0), (.6, 0, .004, .1, .078, 0), (.69, 0, .006, .12, .085, 0), (.765, 0, 0, .132, .078, 0), (.8, 0, -.004, .112, .064, 0), (.822, 0, -.004, .066, .052, 0), (.85, 0, 0, .044, .046, 0)], L, 14)
            self.tela(panel, h, [(.525, 0, 0, .098, .076, 0), (.53, 0, 0, .103, .081, 0), (.555, 0, 0, .103, .081, 0), (.56, 0, 0, .097, .075, 0)], L, 0)
            for k in range(6):
                for x in (-.026, .026):
                    B(x, .58 + k * .034, .086 + .003 * min(k, 3), .006, .006, .005, None or panel, 6)
            # lapels, collar and epaulettes
            for x in (-1, 1):
                T([(x * .012, .6, .087), (x * .05, .72, .088), (x * .04, .815, .052)], .011, .009)
                B(x * .13, .797, 0, .036, .014, .034)
                for k in range(7 if fino else 0):
                    q = x * (k - 3) * .38
                    B(x * .135 + x * math.cos(q) * .03, .782, math.sin(q) * .032, .006, .014, .006, panel, 5)
            T([(-.142, .77, 0), (-.178, .665, -.012), (-.19, .6, .0)], .042, .036)
            T([(-.19, .6, 0), (-.162, .54, .055), (-.118, .5, .082)], .036, .026)
            B(-.108, .492, .088, .022, .02, .026)
            T([(.142, .77, 0), (.172, .67, .004), (.18, .59, .022)], .042, .036)
            T([(.18, .59, .022), (.165, .56, .085), (.14, .555, .135)], .036, .026)
            B(.133, .553, .145, .021, .024, .024)
            T([(.13, .545, .12), (.134, .56, .19)], .014, .014)
            # head: skull, jaw, nose, brow, ears and hair
            T([(0, .83, 0), (0, .88, .004)], .036, .032, cabeza)
            B(0, .928, .002, .047, .056, .056, cabeza)
            B(0, .895, .02, .036, .04, .04, cabeza)
            B(0, .912, .06, .009, .017, .012, cabeza, 6)
            for x in (-1, 1):
                B(x * .018, .932, .049, .015, .006, .01, cabeza, 6)
                B(x * .048, .914, .0, .007, .015, .01, cabeza, 6)
            B(0, .945, -.012, .05, .048, .056, panel)
            return
        if tipo == 'VIRGEN':
            self.tela(panel, h, [(.05, 0, 0, .13, .1, .3), (.12, 0, 0, .118, .092, .26), (.35, 0, .006, .105, .084, .2), (.52, 0, .008, .092, .074, .12), (.62, 0, .008, .095, .072, .05), (.72, 0, 0, .105, .066, 0), (.79, 0, 0, .08, .054, 0), (.83, 0, 0, .036, .036, 0)], L, 11)
            self.tela(panel, h, [(.06, 0, -.01, .165, .115, .2), (.2, 0, -.008, .16, .11, .18), (.4, 0, -.004, .152, .1, .14), (.6, 0, 0, .142, .09, .08), (.73, 0, 0, .13, .078, .03), (.8, 0, 0, .1, .07, 0), (.86, 0, .0, .068, .064, 0), (.93, 0, 0, .06, .066, 0), (.975, 0, -.004, .036, .042, 0), (.985, 0, -.006, .004, .004, 0)], L, 13, (PI * .5 + .62, PI * 2.5 - .62))
            for x in (-1, 1):
                T([(x * .1, .73, .01), (x * .112, .62, .045), (x * .02, .665, .105)], .036, .02)
            B(0, .69, .112, .014, .034, .016, cabeza)
            B(0, .9, .014, .042, .056, .046, cabeza)
            B(0, .897, .058, .007, .013, .009, cabeza, 6)
            # crescent and angel at her feet
            T([(-.17, .1, .05), (-.1, .045, .085), (0, .025, .1), (.1, .045, .085), (.17, .1, .05)], .02, .02)
            B(0, .02, .085, .05, .035, .04)
            return
        self.tela(panel, h, [(0, 0, 0, .128, .1, .34), (.06, 0, 0, .118, .094, .32), (.3, 0, .004, .106, .086, .26), (.5, 0, .004, .1, .078, .14), (.62, 0, .004, .106, .078, .05), (.73, 0, 0, .125, .076, 0), (.79, 0, 0, .108, .062, 0), (.825, 0, 0, .05, .046, 0), (.86, 0, 0, .036, .036, 0)], L, 9)
        self.tela(panel, h, [(.24, -.01 * s, 0, .13, .103, .24), (.42, 0, 0, .125, .098, .18), (.6, 0, 0, .127, .094, .1), (.74, 0, 0, .14, .086, .04), (.81, 0, 0, .1, .066, 0)], max(8, L * 2 // 3), 9, (PI * .8, PI * 2.25) if s > 0 else (PI * .75, PI * 2.2), .7)
        T([(-.125, .765, 0), (-.162, .63, .02), (-.05, .655, .115)], .037, .021)
        T([(.125, .765, 0), (.16, .62, .03), (.06, .6, .12)], .037, .021)
        B(-.04, .66, .12, .018, .02, .02, cabeza)
        B(.05, .6, .125, .018, .02, .02, cabeza)
        B(0, .92, .006, .046, .06, .052, cabeza)
        B(0, .935, -.012, .053, .056, .055)
        if tipo == 'APOSTOL':
            B(0, .872, .036, .03, .042, .026)
            T([(-.06, .0, .15), (-.05, .78, .12)], .008, .008)
        else:
            self.caja(panel, *sorted((.01 * s * h, .1 * s * h))[:1], .6 * h, .1 * h, max(.01 * s * h, .1 * s * h), .7 * h, .13 * h)

    # ---------- street furniture ----------
    def farol(self, x, z, h=3.6, brazos=2):
        with self.en(x, 0, z):
            self.torno('herreria', 0, 0, [(.2, 0), (.2, .12), (.12, .2), (.1, .7), (.13, .76), (.055, .85), (.045, h - .5), (.08, h - .42), (.04, h - .3), (.03, h)], 8)
            for i in range(brazos):
                q = PI * i
                c = math.cos(q)
                self.tubo('herreria', [(0, h - .6, 0), (c * .25, h - .45, 0), (c * .42, h - .2, 0)], .02, 5)
                self.torno('blanco', c * .42, 0, [(.06, h - .18), (.13, h - .08), (.14, h + .1), (.05, h + .2), (0, h + .22)], 8)
                self.torno('herreria', c * .42, 0, [(.15, h + .1), (.06, h + .24), (0, h + .32)], 6)

    def banca(self, x, z, giro=0):
        with self.en(x, 0, z, giro):
            for k in (-.7, .7):
                self.caja('herreria', k - .03, 0, -.22, k + .03, .42, .22, atras=True)
                self.caja('herreria', k - .03, .42, -.26, k + .03, .9, -.2, atras=True)
            for j in range(4):
                self.caja('madera', -.85, .42, -.2 + j * .11, .85, .455, -.11 + j * .11, atras=True)
            for j in range(3):
                self.caja('madera', -.85, .52 + j * .13, -.2, .85, .62 + j * .13, -.17, atras=True)

    def maceta(self, x, z, r=.28, panel='teja'):
        self.torno(panel, x, z, [(r * .65, 0), (r * .95, r * 1.4), (r * 1.1, r * 1.5), (r * 1.1, r * 1.7), (r * .9, r * 1.7), (r * .85, r * 1.55), (0, r * 1.55)], 12)

    def cambiar(self, de, a=None, si=lambda t: True):
        """repaints (or removes) faces of the base volume"""
        n = [(a, *t[1:]) if t[0] == de and si(t) else t for t in self.tris[:self.nbase] if a or t[0] != de or not si(t)]
        self.tris[:self.nbase] = n
        self.nbase = len(n)

    # ---------- everything the generator listed ----------
    def automatico(self, saltar=()):
        o = self.op
        for i, p in enumerate(self.datos['partes']):
            t = p['t']
            if t in saltar:
                continue
            with self.parte(p):
                if t == 'vano':
                    self.vano(p)
                elif t == 'columna':
                    self.columna(p['panel'], p['x0'], p['z0'], p['y0'], p['y1'], p['r'])
                elif t == 'cornisa':
                    self.cornisa(p['panel'], p['u0'], p['u1'], p['y0'], p['y1'], p['fuera'], p['dentro'], o['denticulos'] and p['fuera'] >= .25)
                elif t == 'pilastra':
                    self.pilastra(p['panel'], p['u0'], p['u1'], p['y0'], p['y1'], p['fuera'], o['relieve'])
                elif t == 'almenas':
                    self.almenas(p['panel'], p['L'], p['y'], p['paso'], p['w'], p['h'], p['g'], p['punta'])
                elif t == 'baranda':
                    self.baranda(p['panel'], p['L'], p['y'], p['alto'], p['paso'])
                elif t == 'cruz':
                    self.cruz(p['panel'], p['h'])
                elif t == 'campana':
                    self.campana(p['x0'], p['z0'], p['y0'], p['y1'], p['r'])
                elif t == 'cupula' and o['nervios'] and p['r'] > 1.2 and not p['facetado']:
                    self.nervios(o['nervios'], p['x0'], p['z0'], p['y'], p['r'], p['alto'])
                elif t == 'teja':
                    self.tejas(p['p'])
                elif t == 'figura':
                    self.figura(p['panel'], p['h'], p['cabeza'], 'SANTO' if i % 2 else 'APOSTOL', espejo=i % 3 == 0)

    # ---------- contact shadow and output ----------
    def partir(self):
        """cuts the large flat faces with a regular grid, so that the contact shadow has where to live; whole cells become one quad"""
        c = self.op['celda']
        sal, celdas = [], {}
        for it, t in enumerate(self.tris):
            _, A, B, C, na, nb, nc = t
            u, w = [B[i] - A[i] for i in range(3)], [C[i] - A[i] for i in range(3)]
            n = (u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0])
            L = math.sqrt(n[0] ** 2 + n[1] ** 2 + n[2] ** 2)
            if L < 1e-9:
                continue
            # flat faces carry the exact normal of their wall; that of a thin triangle is not to be trusted
            n = tuple(na) if na == nb == nc else (n[0] / L, n[1] / L, n[2] / L)
            lado = max(math.dist(A, B), math.dist(B, C), math.dist(C, A))
            if lado <= c or (L / lado < .3 and it >= self.nbase) or L / lado < 1e-5:
                sal.append(t)
                continue
            plana = min(sum(n[i] * m[i] for i in range(3)) for m in (na, nb, nc)) > .995
            # axes of the plane: U horizontal, V up the slope
            h = math.hypot(n[0], n[2])
            U = (n[2] / h, 0.0, -n[0] / h) if h > .02 else (1.0, 0.0, 0.0)
            V = (n[1] * U[2] - n[2] * U[1], n[2] * U[0] - n[0] * U[2], n[0] * U[1] - n[1] * U[0])
            d = sum(n[i] * A[i] for i in range(3))
            P = [(sum(p[i] * U[i] for i in range(3)), sum(p[i] * V[i] for i in range(3)), *m, *p) for p, m in ((A, na), (B, nb), (C, nc))]
            llave = (t[0], round(n[0] * 50), round(n[1] * 50), round(n[2] * 50), round(d * 50))
            i0, i1 = math.floor(min(p[0] for p in P) / c + 1e-6), math.ceil(max(p[0] for p in P) / c - 1e-6)
            for i in range(i0, i1):
                T = cortar(cortar(P, 0, i * c, 1), 0, (i + 1) * c, -1)
                if len(T) < 3:
                    continue
                j0, j1 = math.floor(min(p[1] for p in T) / c + 1e-6), math.ceil(max(p[1] for p in T) / c - 1e-6)
                for j in range(j0, j1):
                    Q = cortar(cortar(T, 1, j * c, 1), 1, (j + 1) * c, -1)
                    if len(Q) < 3:
                        continue
                    g = celdas.setdefault((llave, i, j) if plana else (llave, i, j, len(sal)), [0, U, V, n, d, []])
                    g[0] += abs(sum(Q[k][0] * Q[(k + 1) % len(Q)][1] - Q[(k + 1) % len(Q)][0] * Q[k][1] for k in range(len(Q)))) / 2
                    g[5].append(Q)
        for k, (area, U, V, n, d, piezas) in celdas.items():
            i, j = k[1], k[2]
            if len(k) == 3 and abs(area / (c * c) - 1) < 1e-4:
                piezas = [[(x * c, y * c, *n, *(x * c * U[a] + y * c * V[a] + d * n[a] for a in range(3))) for x, y in ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1))]]
            for Q in piezas:
                q = [(tuple(p[5:8]), tuple(p[2:5])) for p in Q]
                for a in range(1, len(q) - 1):
                    sal.append((k[0][0], q[0][0], q[a][0], q[a + 1][0], q[0][1], q[a][1], q[a + 1][1]))
        self.tris = sal

    def libres(self, x0, x1, z, y):
        """stretches of a wall (in the current frame) that no opening takes at height y"""
        o, X, Z = self.pila[-1]
        ocupado = []
        for p in self.datos['partes']:
            if p['t'] != 'vano' or not p['o'][1] + p['v'] - .1 < y < p['o'][1] + p['v'] + p['h']:
                continue
            q = [p['o'][i] + p['x'][i] * p['u'] - o[i] for i in range(3)]
            u, w = sum(q[i] * X[i] for i in range(3)), sum(q[i] * Z[i] for i in range(3))
            if abs(w - z) < .5:
                a = p['w'] / 2 + p['g'] + .02
                ocupado.append((u - a, u + a))
        sal = []
        for a, b in sorted(ocupado):
            if a - x0 > .1:
                sal.append((x0, a))
            x0 = max(x0, b)
        return sal + ([(x0, x1)] if x1 - x0 > .1 else [])

    def malla(self, rayos=28, lejos=5.0):
        """welds the vertices and computes how much sky each one sees"""
        self.partir()
        pos, caras = [], []
        for t in self.tris:
            k = len(pos)
            pos += [t[1], t[2], t[3]]
            caras.append((k, k + 1, k + 2))
        bvh = BVHTree.FromPolygons([Vector(p) for p in pos], caras)
        # directions spread evenly over a half sphere, denser near the normal
        D = []
        for i in range(rayos):
            r, q = math.sqrt((i + .5) / rayos), i * 2.399963
            D.append((r * math.cos(q), r * math.sin(q), math.sqrt(1 - r * r)))
        sombra, partes = {}, {}
        for panel, a, b, c, na, nb, nc in self.tris:
            V, I = partes.setdefault(panel, ({}, []))
            for p, n in ((a, na), (b, nb), (c, nc)):
                k = (round(p[0] * 2000), round(p[1] * 2000), round(p[2] * 2000), round(n[0] * 127), round(n[1] * 127), round(n[2] * 127))
                i = V.get(k)
                if i is None:
                    i = V[k] = len(V)
                    if k not in sombra:
                        N = Vector(n)
                        if N.length < .5:
                            N = Vector((0, 1, 0))
                        N.normalize()
                        T = N.orthogonal().normalized()
                        B = N.cross(T)
                        P = Vector(p) + N * .03
                        s = 0
                        for x, y, z in D:
                            d = T * x + B * y + N * z
                            h = bvh.ray_cast(P, d, lejos)[3]
                            if d.y < 0 and P.y > 0:
                                g = P.y / -d.y
                                h = min(h, g) if h is not None else (g if g < lejos else None)
                            if h is not None:
                                s += (1 - h / lejos) ** 1.4
                        sombra[k] = max(0, 1 - s / rayos)
                I.append(i)
        return partes, sombra

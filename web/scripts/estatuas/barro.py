"""Clay for the statues: solids that melt into each other on a grid of distances, then turned into a mesh by Blender.

Frame: x to the right of who looks at the figure, y up, z towards them. Metres at human scale.
"""
import math
import numpy as np
import bpy
import openvdb

LEJOS = 9.0


def v3(p):
    return np.array(p, dtype=np.float32)


def curva(P, n=6):
    """points of a smooth line through P; P may carry more columns, such as the radius"""
    P = [np.array(p, dtype=float) for p in P]
    if len(P) < 3:
        return P
    Q = [2 * P[0] - P[1], *P, 2 * P[-1] - P[-2]]
    R = []
    for i in range(1, len(Q) - 2):
        a, b, c, d = Q[i - 1:i + 3]
        for k in range(n):
            t = k / n
            R.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return [*R, P[-1]]


def giro(ax=0, ay=0, az=0):
    """rotation matrix, degrees, applied x then y then z"""
    a, b, c = (math.radians(q) for q in (ax, ay, az))
    X = np.array([[1, 0, 0], [0, math.cos(a), -math.sin(a)], [0, math.sin(a), math.cos(a)]])
    Y = np.array([[math.cos(b), 0, math.sin(b)], [0, 1, 0], [-math.sin(b), 0, math.cos(b)]])
    Z = np.array([[math.cos(c), -math.sin(c), 0], [math.sin(c), math.cos(c), 0], [0, 0, 1]])
    return Z @ Y @ X


class Barro:
    def __init__(self, caja, paso):
        (x0, y0, z0), (x1, y1, z1) = caja
        self.paso = paso
        self.ejes = [np.arange(a, b + paso, paso, dtype=np.float32) for a, b in ((x0, x1), (y0, y1), (z0, z1))]
        self.d = np.full([len(e) for e in self.ejes], LEJOS, dtype=np.float32)
        self.marco = [(np.eye(3), np.zeros(3), 1.0)]

    # a local frame: everything inside is moved, turned and scaled
    def en(self, o, R=None, s=1.0):
        yo = self

        class M:
            def __enter__(_):
                R0, o0, s0 = yo.marco[-1]
                yo.marco.append((R0 @ (np.eye(3) if R is None else R), o0 + s0 * R0 @ np.array(o, float), s0 * s))
                return yo

            def __exit__(_, *a):
                yo.marco.pop()
        return M()

    def _zona(self, lo, hi, margen):
        """slice of the grid around a local box, and its points in the local frame"""
        R, o, s = self.marco[-1]
        E = np.array([[(lo, hi)[(i >> k) & 1][k] for k in range(3)] for i in range(8)]) @ R.T * s + o
        a, b = E.min(0) - margen, E.max(0) + margen
        c = []
        for e, p, q in zip(self.ejes, a, b):
            i, j = np.searchsorted(e, p), np.searchsorted(e, q)
            if i >= j:
                return None
            c.append(slice(i, j))
        g = np.meshgrid(*(e[k] for e, k in zip(self.ejes, c)), indexing='ij')
        P = np.stack([q - w for q, w in zip(g, o)], -1).astype(np.float32) @ (R / s).astype(np.float32)
        return tuple(c), P, s

    def _pon(self, z, d, k, modo):
        c, _, s = z
        d, v = d * s, self.d[c]
        if modo == 'quita':
            d = -d
        if k <= 0:
            self.d[c] = np.maximum(v, d) if modo == 'quita' else np.minimum(v, d)
        elif modo == 'quita':
            h = np.clip(.5 - .5 * (v - d) / k, 0, 1)
            self.d[c] = v * (1 - h) + d * h + k * h * (1 - h)
        else:
            h = np.clip(.5 + .5 * (d - v) / k, 0, 1)
            self.d[c] = d * (1 - h) + v * h - k * h * (1 - h)

    def bola(self, c, r, R=None, k=.02, modo='pon'):
        """ellipsoid"""
        r = v3([r] * 3 if np.isscalar(r) else r)
        M = float(r.max())
        c = np.array(c, float)
        z = self._zona(c - M, c + M, k * 2 + self.paso * 3)
        if z is None:
            return
        q = z[1] - c.astype(np.float32)
        if R is not None:
            q = q @ R.astype(np.float32)
        a, b = np.linalg.norm(q / r, axis=-1), np.linalg.norm(q / (r * r), axis=-1)
        self._pon(z, a * (a - 1) / np.maximum(b, 1e-6), k, modo)

    def linea(self, P, k=.015, modo='pon', n=5, plano=None):
        """tapering rod through points (x, y, z, radius); plano=(axis, factor) flattens its section"""
        Q = curva(P, n)
        if plano is not None:
            eje, f = np.array(plano[0], float), plano[1]
            eje /= np.linalg.norm(eje)
        A = np.array(Q)
        M = np.maximum(A[:, 3], 1e-4)[:, None]
        z = self._zona((A[:, :3] - M).min(0), (A[:, :3] + M).max(0), k * 2 + self.paso * 3)
        if z is None:
            return
        # the whole line first, then it melts once with the rest
        T = np.full(z[1].shape[:3], LEJOS, dtype=np.float32)
        libre = (k * 2 + self.paso * 4) / z[2]
        Z = z[1]
        X = [Z[:, 0, 0], Z[0, :, 0], Z[0, 0, :]]
        for a, b in zip(Q[:-1], Q[1:]):
            ra, rb = max(a[3], 1e-4), max(b[3], 1e-4)
            m, c = max(ra, rb) + libre, []
            lo, hi = np.minimum(a[:3], b[:3]) - m, np.maximum(a[:3], b[:3]) + m
            if abs(np.abs(self.marco[-1][0]).max() - 1) < 1e-6 and np.allclose(self.marco[-1][0], np.eye(3)):
                c = tuple(slice(*np.searchsorted(X[q][:, q], (lo[q], hi[q]))) for q in range(3))
            else:
                c = (slice(None),) * 3
            p, ab = Z[c] - v3(a[:3]), v3(b[:3] - a[:3])
            t = np.clip(p @ ab / max(float(ab @ ab), 1e-9), 0, 1)
            q = p - t[..., None] * ab
            if plano is not None:
                h = q @ eje.astype(np.float32)
                q = q + (h * (1 / f - 1))[..., None] * eje.astype(np.float32)
            T[c] = np.minimum(T[c], (np.linalg.norm(q, axis=-1) - (ra + (rb - ra) * t)) * (1 if plano is None else (1 + f) / 2))
        self._pon(z, T, k, modo)

    def bloque(self, c, m, R=None, r=.005, k=.004, modo='pon'):
        """box of half sizes m with rounded edges"""
        m, c = np.array(m, float), np.array(c, float)
        M = float(np.linalg.norm(m))
        z = self._zona(c - M, c + M, k * 2 + self.paso * 3)
        if z is None:
            return
        q = z[1] - c.astype(np.float32)
        if R is not None:
            q = q @ R.astype(np.float32)
        q = np.abs(q) - v3(m - r)
        self._pon(z, np.linalg.norm(np.maximum(q, 0), axis=-1) + np.minimum(q.max(-1), 0) - r, k, modo)

    def tela(self, S, k=.015, grueso=None, arco=None, pliegues=None, modo='pon'):
        """cloth around an axis. S: sections (y, cx, cz, rx, rz), from bottom to top; grueso: hollow, that thick;
        arco: (from, to) degrees that it covers, 90 is the front; pliegues(angle, height 0..1) -> relative bump"""
        S = np.array(sorted(S), float)
        M = float(S[:, 3:5].max()) * 1.25
        lo = np.array([S[:, 1].min() - M, S[0, 0], S[:, 2].min() - M])
        hi = np.array([S[:, 1].max() + M, S[-1, 0], S[:, 2].max() + M])
        z = self._zona(lo, hi, k * 2 + self.paso * 3)
        if z is None:
            return
        P = z[1]
        y = P[..., 1]
        F = np.array(curva([tuple(s) for s in S], 6))
        F = F[np.argsort(F[:, 0])]
        cx, cz, rx, rz = (np.interp(y, F[:, 0], F[:, i]).astype(np.float32) for i in range(1, 5))
        x, w = (P[..., 0] - cx), (P[..., 2] - cz)
        ro, an = np.sqrt((x / rx) ** 2 + (w / rz) ** 2), np.arctan2(w / rz, x / rx)
        if pliegues is not None:
            ro = ro - pliegues(an, np.clip((y - S[0, 0]) / (S[-1, 0] - S[0, 0]), 0, 1))
        L = np.sqrt(x * x + w * w)
        d = (ro - 1) * np.where(ro > .05, L / np.maximum(ro, .05), np.minimum(rx, rz)) * .86
        if grueso:
            d = np.maximum(d, -(d + grueso))
        d = np.maximum(d, np.maximum(y - S[-1, 0], S[0, 0] - y))
        if arco:
            m, h = math.radians((arco[0] + arco[1]) / 2), math.radians((arco[1] - arco[0]) / 2)
            dif = np.abs((an - m + math.pi) % (2 * math.pi) - math.pi) - h
            d = np.maximum(d, dif * np.maximum(L, .02) * .9)
        self._pon(z, d.astype(np.float32), k, modo)

    def surcos(self, caja, f):
        """adds f(points) to the distance inside a box: folds, curls, tooling"""
        z = self._zona(np.array(caja[0], float), np.array(caja[1], float), 0)
        if z is None:
            return
        P = z[1]
        a, b = v3(caja[0]), v3(caja[1])
        m = (b - a) * .15
        w = np.clip(np.minimum((P - a) / m, (b - P) / m).min(-1), 0, 1)
        self.d[z[0]] += (f(P) * w * z[2]).astype(np.float32)

    def malla(self, nombre, caras, suave=2):
        d = np.clip(self.d, -4 * self.paso, 4 * self.paso)
        g = openvdb.FloatGrid(4 * self.paso)
        g.copyFromArray(d)
        V, C = g.convertToQuads(0.0)
        V = V * self.paso + np.array([e[0] for e in self.ejes])
        m = bpy.data.meshes.new(nombre)
        m.from_pydata(np.stack([V[:, 0], -V[:, 2], V[:, 1]], -1).tolist(), [], C[:, ::-1].tolist())
        ob = bpy.data.objects.new(nombre, m)
        bpy.context.scene.collection.objects.link(ob)
        bpy.context.view_layer.objects.active = ob
        if suave:
            s = ob.modifiers.new('alisar', 'SMOOTH')
            s.factor, s.iterations = .5, suave
        if caras and len(C) * 2 > caras:
            q = ob.modifiers.new('caras', 'DECIMATE')
            q.ratio = caras / (len(C) * 2)
        dep = bpy.context.evaluated_depsgraph_get()
        n = bpy.data.meshes.new_from_object(ob.evaluated_get(dep))
        ob.modifiers.clear()
        ob.data = n
        bpy.data.meshes.remove(m)
        # the outside must look out
        n.calc_loop_triangles()
        P = np.array([v.co for v in n.vertices])
        T = np.array([t.vertices for t in n.loop_triangles])
        if np.einsum('ij,ij->i', P[T[:, 0]], np.cross(P[T[:, 1]], P[T[:, 2]])).sum() < 0:
            n.flip_normals()
        for p in n.polygons:
            p.use_smooth = True
        return ob

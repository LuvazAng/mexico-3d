"""Light version of a zone for the map viewer.

  blender -b --factory-startup -P exportar.py -- todo --zona xochicalco   (then: node ../monumentos/empacar.mjs xochicalco)

Writes public/morelos/monumentos/<id>/: lod0.glb, lod1.glb (not compressed yet), campo.png (height of what one
walks on, to go around on foot) and zona.json (trees and what the viewer needs to place it all).
The stones are drawn by the shader of the viewer; here they are only faces with the name of their material.
"""
import json
import math
import os
import struct
import sys
import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from mathutils.geometry import delaunay_2d_cdt
from mathutils.kdtree import KDTree

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, AQUI)
import obra
import ambiente
import zona

ID, T, D = zona.cargar()
X = zona.obra(ID)
CLARO, SENDAS, lineas = D.CLARO, D.SENDAS, D.lineas
SALIDA = os.path.normpath(os.path.join(AQUI, '../../public/morelos/monumentos', ID))
os.makedirs(SALIDA, exist_ok=True)
BORDE = D.BORDE
BASE = T.DATUM - 60  # the model stands on this height, so that nothing in it is near y = 0
COLOR = {'piedra': ('mampuesto', '#b3a692'), 'ruina': ('mampuesto-ruina', '#a89b87'), 'encalada': ('mampuesto-encalado', '#d3ccbd'), 'peldano': ('escalon', '#978b7a'),
         'sillar': ('sillar', '#aca293'), 'relieve': ('relieve', '#b5a48f'), 'aplanado': ('encalado', '#ddd6c8'), 'estuco': ('encalado', '#ddd6c8'), 'piso': ('piso-antiguo', '#aba293'),
         'empedrado': ('empedrado', '#ab9f8b'), 'losa': ('empedrado', '#ab9f8b'), 'estela': ('estela', '#cdc3b1'), 'negro': ('vano', '#3a332c'), 'agua': ('agua', '#6b8a7c'),
         'pasto': ('hierba', '#8aa163'), 'suelo': ('hierba', '#8aa163'), 'tierra': ('sendero', '#c2ab86'), **D.COLORES}
NOMBRES = list(dict(COLOR.values()))
TONO = dict(COLOR.values())


def limpiar():
    for d in (bpy.data.objects, bpy.data.meshes, bpy.data.collections, bpy.data.materials):
        for q in list(d):
            d.remove(q)


def material(n):
    m = bpy.data.materials.new(n)
    m.use_nodes = True
    t = m.node_tree
    t.links.new(t.nodes.new('ShaderNodeRGB').outputs[0], t.nodes['Principled BSDF'].inputs['Base Color'])
    return m


# ---------- buildings ----------
def edificios(celda):
    limpiar()
    quad = obra.Parte.quad
    obra.Parte.quad = lambda s, mat, a, b, c, d, z=None: quad(s, mat, a, b, c, d, celda)
    try:
        O = obra.Obra(ID, material)
        X.todo(O)
    finally:
        obra.Parte.quad = quad
    return O


def triangulos(ob):
    me = ob.data
    me.calc_loop_triangles()
    n = len(me.loop_triangles)
    t, m, v = np.zeros(n * 3, np.int32), np.zeros(n, np.int32), np.zeros(len(me.vertices) * 3, np.float32)
    me.loop_triangles.foreach_get('vertices', t)
    me.loop_triangles.foreach_get('material_index', m)
    me.vertices.foreach_get('co', v)
    return v.reshape(-1, 3).astype(float), t.reshape(-1, 3), np.array([NOMBRES.index(COLOR[q.name.split('.')[0]][0]) for q in me.materials])[m]


def planos(v, t, m):
    """flat faces: every corner takes the normal of its triangle"""
    p = v[t]
    n = np.cross(p[:, 1] - p[:, 0], p[:, 2] - p[:, 0])
    L = np.linalg.norm(n, axis=1)
    k = L > 1e-6
    p, n, m = p[k], n[k] / L[k][:, None], m[k]
    return p.reshape(-1, 3), np.repeat(n, 3, 0), np.repeat(m, 3)


# ---------- ground ----------
def anillo(P, d, paso):
    """outline moved d metres (positive outwards), with points every few metres"""
    Q = obra.meter(obra.ccw(P), -d) if d else obra.ccw(P)
    R = []
    for a, b in zip(Q, Q[1:] + Q[:1]):
        n = max(1, round(math.dist(a, b) / paso))
        R += [(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n) for i in range(n)]
    return R


def terreno(paso):
    pts, ar = [], []

    def linea(L, cerrada=True):
        k = len(pts)
        pts.extend(L)
        ar.extend((k + i, k + i + 1) for i in range(len(L) - 1))
        if cerrada:
            ar.append((k + len(L) - 1, k))
    for _, _, P in T.NIVELES:
        linea(anillo(P, -0.35, paso))
        linea(anillo(P, 0.35, paso))
    if BORDE < 5:
        # a fenced zone ends in a straight line
        linea(anillo(CLARO, BORDE, paso))
    for P, w in SENDAS:
        # the outline of the path, a little uneven
        izq, der = [], []
        for i, (a, b) in enumerate(zip(P, P[1:])):
            n = max(1, round(math.dist(a, b) / 4))
            for k in range(n + (i == len(P) - 2)):
                x, y = a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n
                q0, q1 = P[max(0, i - 1)] if k == 0 else a, b
                d = math.dist(q0, q1)
                nx, ny = -(q1[1] - q0[1]) / d, (q1[0] - q0[0]) / d
                k1 = w * (.55 + .12 * math.sin(x * .9 + y))
                izq.append((x + nx * k1, y + ny * k1))
                der.append((x - nx * w * (.55 + .12 * math.sin(y * .8 - x)), y - ny * w * (.55 + .12 * math.sin(y * .8 - x))))
        linea(izq + der[::-1])
    gx, gy = np.meshgrid(np.arange(*D.CAJA[:2], paso * 1.5), np.arange(*D.CAJA[2:], paso * 1.5))
    r = np.random.default_rng(3)
    gx, gy = gx + r.uniform(-.25, .25, gx.shape) * paso, gy + r.uniform(-.25, .25, gy.shape) * paso
    k = T.distancia(CLARO, gx, gy) < BORDE + paso * 2
    pts += list(zip(gx[k], gy[k]))
    v, _, f, *_ = delaunay_2d_cdt([Vector(p) for p in pts], ar, [], 0, 0.05)
    v = np.array([tuple(p) for p in v])
    f = np.array([q for q in f if len(q) == 3])
    c = v[f].mean(1)
    f = f[T.distancia(CLARO, c[:, 0], c[:, 1]) < BORDE]
    senda = np.zeros(len(f), bool)
    c = v[f].mean(1)
    for P, w in SENDAS:
        for (ax, ay), (bx, by) in zip(P, P[1:]):
            ex, ey = bx - ax, by - ay
            t = np.clip(((c[:, 0] - ax) * ex + (c[:, 1] - ay) * ey) / (ex * ex + ey * ey), 0, 1)
            senda |= np.hypot(c[:, 0] - ax - ex * t, c[:, 1] - ay - ey * t) < w * .56
    z = T.suelo(v[:, 0], v[:, 1])
    p = np.column_stack([v, z])
    # the rim hangs under the ground of the map
    e = {}
    for a, b, c in f:
        for q in ((a, b), (b, c), (c, a)):
            e[q] = 1
    orilla = [q for q in e if q[::-1] not in e]
    k, extra, ef = {}, [], []
    for a, b in orilla:
        for q in (a, b):
            if q not in k:
                k[q] = len(p) + len(extra)
                extra.append((p[q][0], p[q][1], p[q][2] - 7))
        ef += [(b, a, k[a]), (b, k[a], k[b])]
    n0 = len(f)
    p = np.vstack([p, np.array(extra)])
    f = np.vstack([f, np.array(ef)])
    # flip what looks down
    q = p[f[:n0]]
    baja = np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0])[:, 2] < 0
    f[:n0][baja] = f[:n0][baja][:, ::-1]
    m = np.full(len(f), NOMBRES.index('hierba'))
    m[:n0][senda] = NOMBRES.index('sendero')
    # smooth, but not across the cut of a terrace
    q = p[f]
    fn = np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0])
    vn = np.zeros_like(p)
    for i in range(3):
        np.add.at(vn, f[:n0, i], fn[:n0])
    vn /= np.maximum(np.linalg.norm(vn, axis=1), 1e-9)[:, None]
    vn[vn[:, 2] == 0] = (0, 0, 1)
    vn[len(v):] = (0, 0, 1)
    return p, f, m, vn


# ---------- carving ----------
def tallado(O, meta):
    antes = {o.name for o in bpy.data.objects}
    ambiente.relieves(O)
    ambiente.estela(O)
    obs = [o for o in bpy.data.objects if o.name not in antes]
    total = sum(len(o.data.polygons) * 2 for o in obs)
    P, N, M, A = [], [], [], []
    for o in obs:
        v = np.zeros(len(o.data.vertices) * 3, np.float32); o.data.vertices.foreach_get('co', v); v = v.reshape(-1, 3)
        h = np.zeros(len(v), np.float32); o.data.attributes['hondo'].data.foreach_get('value', h)
        paso = 3
        kd = KDTree(len(v[::paso]))
        for i, q in enumerate(v[::paso]):
            kd.insert(q, i)
        kd.balance()
        d = o.modifiers.new('d', 'DECIMATE'); d.ratio = meta / total
        me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
        o.data = me
        w, t, m = triangulos(o)
        n = np.zeros(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('normal', n); n = n.reshape(-1, 3)
        medio = n.mean(0); medio /= np.linalg.norm(medio)
        s = np.array([h[::paso][kd.find(q)[1]] for q in w])
        P.append((w + medio * .02)[t].reshape(-1, 3)); N.append(n[t].reshape(-1, 3)); M.append(np.repeat(m, 3)); A.append((.3 + .7 * np.clip(s * 1.25, 0, 1))[t].reshape(-1))
    return [np.concatenate(q) for q in (P, N, M, A)]


# ---------- output ----------
def lineal(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return [round(v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4, 4) for v in c]


def sombra(P, N, arbol, rayos=14, lejos=5.0):
    """share of the sky each corner sees"""
    S = np.ones(len(P))
    base = []
    for i in range(rayos):
        z = 1 - (i + .5) / rayos * .92
        a, r = i * 2.39996, math.sqrt(1 - z * z)
        base.append((r * math.cos(a), r * math.sin(a), z))
    for i in range(len(P)):
        n = Vector(N[i]); x = n.orthogonal().normalized(); y = n.cross(x)
        o, g = Vector(P[i]) + n * .06, 0
        for a, b, c in base:
            q = arbol.ray_cast(o, x * a + y * b + n * c, lejos)
            if q[3] is not None:
                g += 1 - q[3] / lejos * .6
        S[i] = max(.42, 1 - .85 * g / rayos)
    return S


def escribir(ruta, P, N, M, A, arbol):
    # to the axes of the viewer: x east, y up, z south
    clave = np.column_stack([np.round(P * 200).astype(np.int64), np.round(N * 127).astype(np.int64), M, np.zeros(len(M), np.int64) if A is None else np.round(np.nan_to_num(A, nan=-1) * 32).astype(np.int64)])
    _, uno, inv = np.unique(clave, axis=0, return_index=True, return_inverse=True)
    inv = inv.reshape(-1)
    P, N, M = P[uno], N[uno], M[uno]
    s = np.full(len(P), np.nan) if A is None else A[uno].copy()
    falta = np.isnan(s)
    s[falta] = sombra(P[falta], N[falta], arbol)
    q = np.column_stack([P[:, 0], P[:, 2] + (T.DATUM - BASE), -P[:, 1]])
    n = np.column_stack([N[:, 0], N[:, 2], -N[:, 1]])
    lo, hi = q.min(0), q.max(0)
    paso, medio = (hi - lo).max() / 65000, (lo + hi) / 2
    q = np.round((q - medio) / paso).astype(np.int16)
    n = np.clip(np.round(n * 127), -127, 127).astype(np.int8)
    tri = inv.reshape(-1, 3)
    tri = tri[(tri[:, 0] != tri[:, 1]) & (tri[:, 1] != tri[:, 2]) & (tri[:, 0] != tri[:, 2])]
    bin_, vistas, acc, mats, prims = bytearray(), [], [], [], []

    def vista(d, target, stride=None):
        vistas.append({'buffer': 0, 'byteOffset': len(bin_), 'byteLength': len(d), 'target': target, **({'byteStride': stride} if stride else {})})
        bin_.extend(d); bin_.extend(b'\0' * (-len(bin_) % 4))
        return len(vistas) - 1
    for k, nombre in enumerate(NOMBRES):
        suyos = np.where(M == k)[0]
        if not len(suyos):
            continue
        nuevo = np.full(len(M), -1); nuevo[suyos] = np.arange(len(suyos))
        t = nuevo[tri[M[tri[:, 0]] == k]]
        c = len(suyos)
        a4 = np.zeros((c, 4), np.int16); a4[:, :3] = q[suyos]
        n4 = np.zeros((c, 4), np.int8); n4[:, :3] = n[suyos]
        d4 = np.zeros((c, 4), np.uint8); d4[:, 0] = len(mats) + 1; d4[:, 1] = np.round(s[suyos] * 255)
        ancho = np.uint32 if c > 65535 else np.uint16
        vp, vn, vq, vi = vista(a4.tobytes(), 34962, 8), vista(n4.tobytes(), 34962, 4), vista(d4.tobytes(), 34962, 4), vista(t.astype(ancho).tobytes(), 34963)
        b = len(acc)
        acc += [{'bufferView': vp, 'componentType': 5122, 'count': c, 'type': 'VEC3', 'min': a4[:, :3].min(0).tolist(), 'max': a4[:, :3].max(0).tolist()},
                {'bufferView': vn, 'componentType': 5120, 'normalized': True, 'count': c, 'type': 'VEC3'},
                {'bufferView': vq, 'componentType': 5121, 'count': c, 'type': 'SCALAR'},
                {'bufferView': vq, 'byteOffset': 1, 'componentType': 5121, 'normalized': True, 'count': c, 'type': 'SCALAR'},
                {'bufferView': vi, 'componentType': 5125 if ancho is np.uint32 else 5123, 'count': int(t.size), 'type': 'SCALAR'}]
        mats.append({'name': nombre, 'pbrMetallicRoughness': {'baseColorFactor': [*lineal(TONO[nombre]), 1], 'roughnessFactor': 1, 'metallicFactor': 0}})
        prims.append({'attributes': {'POSITION': b, 'NORMAL': b + 1, '_PANEL': b + 2, '_AO': b + 3}, 'indices': b + 4, 'material': len(mats) - 1})
    j = {'asset': {'version': '2.0', 'generator': 'mexico-3d zonas (Blender)'}, 'extensionsUsed': ['KHR_mesh_quantization'], 'extensionsRequired': ['KHR_mesh_quantization'],
         'scene': 0, 'scenes': [{'nodes': [0]}], 'nodes': [{'mesh': 0, 'scale': [paso] * 3, 'translation': medio.tolist()}],
         'meshes': [{'primitives': prims}], 'materials': mats, 'accessors': acc, 'bufferViews': vistas, 'buffers': [{'byteLength': len(bin_)}]}
    t = json.dumps(j, separators=(',', ':')).encode()
    t += b' ' * (-len(t) % 4)
    with open(ruta, 'wb') as f:
        f.write(struct.pack('<4sII', b'glTF', 2, 28 + len(t) + len(bin_)) + struct.pack('<I4s', len(t), b'JSON') + t + struct.pack('<I4s', len(bin_), b'BIN\0') + bin_)
    print(os.path.basename(ruta), 'tris', len(tri), 'vert', len(P), 'KB', (28 + len(t) + len(bin_)) // 1024, flush=True)
    return [m['name'] for m in mats]


def nivel(ruta, celda, paso, talla):
    O = edificios(celda)
    TR = [triangulos(ob) for ob in O.partes]
    P, N, M = (np.concatenate(q) for q in zip(*[planos(*q) for q in TR]))
    v, f, m, vn = terreno(paso)
    todo_v, todo_f = np.vstack([P, v]), np.vstack([np.arange(len(P)).reshape(-1, 3), f + len(P)])
    arbol = BVHTree.FromPolygons(todo_v.tolist(), todo_f.tolist())
    P, N, M = np.vstack([P, v[f].reshape(-1, 3)]), np.vstack([N, vn[f].reshape(-1, 3)]), np.concatenate([M, np.repeat(m, 3)])
    A = np.full(len(P), np.nan)
    if talla and hasattr(O, 'serp'):
        p, n, mm, a = tallado(O, talla)
        P, N, M, A = np.vstack([P, p]), np.vstack([N, n]), np.concatenate([M, mm]), np.concatenate([A, a])
    return escribir(ruta, P, N, M, A, arbol), arbol


def campo(arbol):
    """height of what one steps on, every metre: red and green hold steps of 5 cm"""
    x0, y0, nx, ny = D.CAMPO
    H = np.zeros((ny, nx), np.int64)
    X_, Y_ = np.meshgrid(x0 + np.arange(nx), y0 + np.arange(ny))
    d = T.distancia(CLARO, X_, Y_)
    for j, i in zip(*np.where(d < BORDE - min(3, BORDE / 2))):
        q = arbol.ray_cast(Vector((x0 + i + .01, y0 + j + .01, 200)), Vector((0, 0, -1)))[0]
        if q:
            H[j, i] = round((q.z + T.DATUM - BASE) * 20) + 1
    # close the narrow trenches, where a walker would fall in
    def filtro(M, f):
        p = np.pad(M, 1, mode='edge')
        return f([p[1 + a:1 + a + ny, 1 + b:1 + b + nx] for a in (-1, 0, 1) for b in (-1, 0, 1)], axis=0)
    H = np.where(H > 0, filtro(filtro(H, np.max), np.min), 0)
    im = bpy.data.images.new('campo', nx, ny, alpha=False)
    im.colorspace_settings.name = 'Non-Color'
    px = np.ones((ny, nx, 4), np.float32)
    px[..., 0], px[..., 1], px[..., 2] = (H >> 8) / 255, (H & 255) / 255, 0
    im.pixels.foreach_set(px.reshape(-1))   # Blender keeps the first row at the bottom: north ends up on top
    im.filepath_raw, im.file_format = os.path.join(SALIDA, 'campo.png'), 'PNG'
    im.save()
    return {'x0': x0, 'y0': y0, 'nx': nx, 'ny': ny, 'paso': 1}


def arboles():
    """the single trees seen from the air, and the first rows of the woods; the map plants the rest"""
    L = [[x, y, h] for x, y, h, _ in D.SUELTOS]
    if not D.MONTE[4]:
        q = np.array(L)
        z = T.suelo(q[:, 0], q[:, 1]) + T.DATUM
        return [round(float(v), 1) for a, b in zip(q, z) for v in (a[0], a[1], b, a[2])]
    r = np.random.default_rng(939)
    x, y = r.uniform(-300, 300, 24000), r.uniform(-215, 350, 24000)
    d = T.distancia(CLARO, x, y)
    k = (d > 3) & (d < 14) & (lineas(x, y) < .05)
    x, y = x[k], y[k]
    puestos = []
    for a, b in zip(x, y):
        if all((a - c) ** 2 + (b - e) ** 2 > 22 for c, e in puestos):
            puestos.append((a, b))
    L += [[a, b, h] for (a, b), h in zip(puestos, r.uniform(3.6, 7, len(puestos)))]
    q = np.array(L)
    z = T.suelo(q[:, 0], q[:, 1]) + T.DATUM
    return [round(float(v), 1) for a, b in zip(q, z) for v in (a[0], a[1], b, a[2])]


if __name__ == '__main__':
    cual = sys.argv[sys.argv.index('--') + 1] if '--' in sys.argv else 'todo'
    if cual in ('todo', '0'):
        print(nivel(os.path.join(SALIDA, 'lod0.glb'), 1000, 13, 0)[0])
    if cual in ('todo', '1'):
        nombres, arbol = nivel(os.path.join(SALIDA, 'lod1.glb'), *getattr(D, 'FINO', (3.0, 5)), 46000)
        c = campo(arbol)
        a = arboles()
        json.dump({'base': BASE, 'campo': c, 'arboles': a}, open(os.path.join(SALIDA, 'zona.json'), 'w'), separators=(',', ':'))
        print(nombres, 'arboles', len(a) // 4)

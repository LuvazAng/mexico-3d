"""Builds the scene of an archaeological zone in Blender.

  blender -b --factory-startup -P construir.py -- salida.blend [--bloque]
"""
import math
import os
import random
import sys
import bpy
import numpy as np
from mathutils import Vector

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, AQUI)
from obra import Obra  # noqa: E402
import xochicalco_terreno as T  # noqa: E402
import xochicalco_obra as X  # noqa: E402
from construir_datos import CLARO, lineas  # noqa: E402

args = sys.argv[sys.argv.index('--') + 1:]
salida, BLOQUE = args[0], '--bloque' in args
for d in (bpy.data.objects, bpy.data.meshes, bpy.data.collections, bpy.data.materials, bpy.data.cameras, bpy.data.lights):
    for q in list(d):
        d.remove(q)
esc = bpy.context.scene
esc.unit_settings.system = 'METRIC'
azar = random.Random(650)


# ---------- materials ----------
class Nodos:
    def __init__(self, nombre):
        self.m = bpy.data.materials.new(nombre)
        self.m.use_nodes = True
        self.t = self.m.node_tree
        self.b = self.t.nodes['Principled BSDF']
        self.pos = self.n('ShaderNodeNewGeometry').outputs['Position']

    def n(self, tipo, **k):
        q = self.t.nodes.new(tipo)
        for a, v in k.items():
            setattr(q, a, v)
        return q

    def une(self, a, b):
        self.t.links.new(a, b)

    def ruido(self, escala, detalle=4, giro=None):
        q = self.n('ShaderNodeTexNoise')
        q.inputs['Scale'].default_value = escala
        q.inputs['Detail'].default_value = detalle
        self.une(self.pos, q.inputs['Vector'])
        return q.outputs[0]

    def rampa(self, fac, *paradas):
        q = self.n('ShaderNodeValToRGB')
        e = q.color_ramp.elements
        while len(e) < len(paradas):
            e.new(0.5)
        for el, (p, c) in zip(e, paradas):
            el.position, el.color = p, (*c, 1) if len(c) == 3 else c
        self.une(fac, q.inputs[0])
        return q.outputs[0]

    def mezcla(self, fac, a, b, modo='MIX'):
        q = self.n('ShaderNodeMix', data_type='RGBA', blend_type=modo)
        for v, i in ((fac, 0), (a, 6), (b, 7)):
            if hasattr(v, 'node'):
                self.une(v, q.inputs[i])
            else:
                q.inputs[i].default_value = v if i == 0 else (*v, 1)
        return q.outputs[2]

    def mapa(self, v, a, b, c, d):
        q = self.n('ShaderNodeMapRange')
        self.une(v, q.inputs[0])
        for i, k in enumerate((a, b, c, d)):
            q.inputs[i + 1].default_value = k
        return q.outputs[0]

    def cuenta(self, op, a, b):
        q = self.n('ShaderNodeMath', operation=op)
        for i, v in enumerate((a, b)):
            if hasattr(v, 'node'):
                self.une(v, q.inputs[i])
            else:
                q.inputs[i].default_value = v
        return q.outputs[0]

    def fin(self, color, rugosidad=0.9, relieve=None, fuerza=0.5, dist=0.05):
        self.une(color, self.b.inputs['Base Color'])
        if hasattr(rugosidad, 'node'):
            self.une(rugosidad, self.b.inputs['Roughness'])
        else:
            self.b.inputs['Roughness'].default_value = rugosidad
        self.b.inputs['Specular IOR Level'].default_value = 0.25
        if relieve:
            q = self.n('ShaderNodeBump')
            q.inputs['Strength'].default_value = fuerza
            q.inputs['Distance'].default_value = dist
            self.une(relieve, q.inputs['Height'])
            self.une(q.outputs[0], self.b.inputs['Normal'])
        return self.m


def mamposteria(nombre, celda, claros, junta, achatar=1.0, hondo=0.09, liquen=0.55, aleatorio=1.0):
    """rounded stones set in lime mortar, with lichen and rain streaks"""
    N = Nodos(nombre)
    mp = N.n('ShaderNodeMapping')
    mp.inputs['Scale'].default_value = (1, 1, achatar)
    N.une(N.pos, mp.inputs[0])
    # the cells are bent a little, so that no joint is straight
    w = N.n('ShaderNodeTexNoise')
    w.inputs['Scale'].default_value = 2.2
    N.une(mp.outputs[0], w.inputs['Vector'])
    ad = N.n('ShaderNodeVectorMath', operation='MULTIPLY_ADD')
    N.une(w.outputs[1], ad.inputs[0])
    ad.inputs[1].default_value = (0.12,) * 3
    N.une(mp.outputs[0], ad.inputs[2])
    v = [N.n('ShaderNodeTexVoronoi', feature=f) for f in ('F1', 'DISTANCE_TO_EDGE')]
    for q in v:
        q.inputs['Scale'].default_value = 1 / celda
        q.inputs['Randomness'].default_value = aleatorio
        N.une(ad.outputs[0], q.inputs['Vector'])
    sep = N.n('ShaderNodeSeparateColor')
    N.une(v[0].outputs['Color'], sep.inputs[0])
    borde = N.mapa(v[1].outputs[0], 0.03, 0.16, 0, 1)
    n = len(claros)
    piedra = N.rampa(sep.outputs[0], *[(i / max(1, n - 1), c) for i, c in enumerate(claros)])
    grano = N.ruido(14, 6)
    piedra = N.mezcla(0.5, piedra, N.rampa(grano, (0.3, (0.35,) * 3), (0.7, (0.75,) * 3)), 'OVERLAY')
    color = N.mezcla(borde, junta, piedra)
    # lichen: dark on what looks up, in patches
    m = N.mapa(N.ruido(0.55, 5), 0.52, 0.68, 0, liquen)
    color = N.mezcla(m, color, (0.055, 0.052, 0.048))
    sepn = N.n('ShaderNodeSeparateXYZ')
    ge = N.n('ShaderNodeNewGeometry')
    N.une(ge.outputs['True Normal'], sepn.inputs[0])
    musgo = N.cuenta('MULTIPLY', N.mapa(sepn.outputs[2], 0.6, 0.95, 0, 0.6), N.mapa(N.ruido(1.1, 4), 0.45, 0.6, 0, 1))
    color = N.mezcla(musgo, color, (0.12, 0.13, 0.05))
    tono = N.rampa(N.ruido(0.06, 3), (0.3, (0.8, 0.78, 0.74)), (0.7, (1.08, 1.04, 0.98)))
    color = N.mezcla(1.0, color, tono, 'MULTIPLY')
    alto = N.cuenta('ADD', N.cuenta('MULTIPLY', N.mapa(v[1].outputs[0], 0, 0.3, 0, 1), 1.0), N.cuenta('MULTIPLY', grano, 0.18))
    return N.fin(color, 0.92, alto, 0.85, hondo)


def silleria(nombre, largo, alto, a, b, junta, hondo, liquen=0.6):
    """stones in courses: the pattern runs along the wall, whatever way it faces"""
    N = Nodos(nombre)
    ge = N.n('ShaderNodeNewGeometry')
    up = N.n('ShaderNodeVectorMath', operation='CROSS_PRODUCT')
    up.inputs[1].default_value = (0, 0, 1)
    N.une(ge.outputs['True Normal'], up.inputs[0])
    nz = N.n('ShaderNodeVectorMath', operation='NORMALIZE'); N.une(up.outputs[0], nz.inputs[0])
    dt = N.n('ShaderNodeVectorMath', operation='DOT_PRODUCT'); N.une(nz.outputs[0], dt.inputs[0]); N.une(N.pos, dt.inputs[1])
    sp = N.n('ShaderNodeSeparateXYZ'); N.une(N.pos, sp.inputs[0])
    sn = N.n('ShaderNodeSeparateXYZ'); N.une(ge.outputs['True Normal'], sn.inputs[0])
    plano = N.cuenta('GREATER_THAN', N.cuenta('ABSOLUTE', sn.outputs[2], 0), 0.85)
    c1, c2 = N.n('ShaderNodeCombineXYZ'), N.n('ShaderNodeCombineXYZ')
    N.une(dt.outputs['Value'], c1.inputs[0]); N.une(sp.outputs[2], c1.inputs[1]); N.une(sp.outputs[0], c2.inputs[0]); N.une(sp.outputs[1], c2.inputs[1])
    mv = N.n('ShaderNodeMix', data_type='VECTOR'); N.une(plano, mv.inputs[0]); N.une(c1.outputs[0], mv.inputs[4]); N.une(c2.outputs[0], mv.inputs[5])
    w = N.n('ShaderNodeTexNoise'); w.inputs['Scale'].default_value = 1.6; N.une(N.pos, w.inputs['Vector'])
    ad = N.n('ShaderNodeVectorMath', operation='MULTIPLY_ADD'); N.une(w.outputs[1], ad.inputs[0]); ad.inputs[1].default_value = (0.3, 0.16, 0); N.une(mv.outputs[1], ad.inputs[2])
    br = N.n('ShaderNodeTexBrick')
    N.une(ad.outputs[0], br.inputs['Vector'])
    for k, v in (('Color1', (*a, 1)), ('Color2', (*b, 1)), ('Mortar', (*junta, 1)), ('Scale', 1.0), ('Mortar Size', 0.018), ('Mortar Smooth', 0.4), ('Brick Width', largo), ('Row Height', alto)):
        br.inputs[k].default_value = v
    grano = N.ruido(11, 8)
    c = N.mezcla(0.55, br.outputs[0], N.rampa(grano, (0.3, (0.3,) * 3), (0.7, (0.76,) * 3)), 'OVERLAY')
    c = N.mezcla(N.mapa(N.ruido(0.7, 6), 0.5, 0.66, 0, liquen), c, (0.05, 0.047, 0.043))
    c = N.mezcla(N.mapa(N.ruido(2.4, 6), 0.6, 0.7, 0, 0.4), c, (0.5, 0.47, 0.4))
    # rain streaks
    me = N.n('ShaderNodeMapping'); me.inputs['Scale'].default_value = (1.5, 1.5, 0.12); N.une(N.pos, me.inputs[0])
    es = N.n('ShaderNodeTexNoise'); es.inputs['Scale'].default_value = 1.3; es.inputs['Detail'].default_value = 6; N.une(me.outputs[0], es.inputs['Vector'])
    c = N.mezcla(N.mapa(es.outputs[0], 0.52, 0.66, 0, 0.6), c, (0.045, 0.042, 0.038))
    h = N.cuenta('SUBTRACT', N.cuenta('MULTIPLY', grano, 0.35), br.outputs[1])
    return N.fin(c, 0.9, h, 0.8, hondo)


GRIS = [(0.09, 0.084, 0.076), (0.31, 0.28, 0.235), (0.44, 0.4, 0.335), (0.17, 0.155, 0.135), (0.5, 0.46, 0.39), (0.3, 0.225, 0.175), (0.36, 0.335, 0.29), (0.13, 0.122, 0.11), (0.41, 0.37, 0.305)]


def material(m):
    if m == 'piedra':
        return mamposteria(m, 0.3, GRIS, (0.27, 0.235, 0.18), 1.25, 0.05)
    if m == 'encalada':
        # masonry that keeps much of its lime coat (Acropolis)
        return mamposteria(m, 0.3, [(0.27, 0.25, 0.215), (0.42, 0.39, 0.34), (0.19, 0.175, 0.15), (0.5, 0.47, 0.41)], (0.46, 0.43, 0.37), 1.25, 0.06, 0.55)
    if m == 'canto rodado':
        # the loose stones of the masonry: one tone each
        N = Nodos(m)
        oi = N.n('ShaderNodeObjectInfo')
        c = N.rampa(oi.outputs['Random'], *[(i / (len(GRIS) - 1), q) for i, q in enumerate(GRIS)])
        c = N.mezcla(0.5, c, N.rampa(N.ruido(9, 7), (0.3, (0.32,) * 3), (0.7, (0.74,) * 3)), 'OVERLAY')
        c = N.mezcla(N.mapa(N.ruido(0.55, 5), 0.52, 0.68, 0, 0.5), c, (0.055, 0.052, 0.048))
        return N.fin(c, 0.92, N.ruido(20, 6), 0.35, 0.02)
    if m == 'ruina':
        return mamposteria(m, 0.36, GRIS, (0.3, 0.27, 0.22), 1.0, 0.16)
    if m == 'peldano':
        return silleria(m, 0.46, 0.31, (0.15, 0.137, 0.12), (0.33, 0.295, 0.245), (0.11, 0.1, 0.08), 0.025, 0.75)
    if m == 'empedrado':
        return mamposteria(m, 0.16, GRIS, (0.33, 0.3, 0.26), 1.0, 0.03, 0.3)
    if m == 'losa':
        return mamposteria(m, 0.62, [(0.27, 0.24, 0.21), (0.36, 0.32, 0.27), (0.3, 0.28, 0.25)], (0.44, 0.39, 0.31), 1.0, 0.03, 0.25)
    if m == 'sillar':
        # cut andesite of the temple: courses with thin joints, black streaks
        return silleria(m, 0.85, 0.42, (0.24, 0.225, 0.205), (0.38, 0.35, 0.31), (0.12, 0.11, 0.1), 0.012)
    N = Nodos(m)
    if m in ('aplanado', 'estuco'):
        c = N.rampa(N.ruido(0.8, 8), (0.3, (0.32, 0.29, 0.25)), (0.5, (0.56, 0.52, 0.45)), (0.7, (0.68, 0.65, 0.58)))
        c = N.mezcla(N.mapa(N.ruido(3.5, 8), 0.56, 0.66, 0, 0.55), c, (0.13, 0.12, 0.11))
        return N.fin(c, 0.9, N.ruido(9, 8), 0.35, 0.03)
    if m == 'piso':
        # weathered floors: dark crust with lighter patches
        c = N.rampa(N.ruido(0.7, 8), (0.35, (0.13, 0.125, 0.118)), (0.55, (0.2, 0.19, 0.175)), (0.68, (0.36, 0.34, 0.3)))
        c = N.mezcla(N.mapa(N.ruido(6, 6), 0.6, 0.7, 0, 0.5), c, (0.42, 0.39, 0.34))
        return N.fin(c, 0.93, N.ruido(12, 8), 0.4, 0.02)
    if m == 'estela':
        c = N.rampa(N.ruido(3, 8), (0.3, (0.42, 0.38, 0.32)), (0.7, (0.6, 0.56, 0.49)))
        return N.fin(c, 0.85, N.ruido(16, 8), 0.4, 0.02)
    if m == 'negro':
        N.b.inputs['Base Color'].default_value = (0.006, 0.006, 0.006, 1)
        return N.m
    if m == 'agua':
        N.b.inputs['Base Color'].default_value = (0.03, 0.045, 0.03, 1)
        N.b.inputs['Roughness'].default_value = 0.08
        return N.m
    if m == 'pasto':
        c = pasto(N)
        return N.fin(c, 0.95, N.ruido(18, 6), 0.6, 0.06)
    raise KeyError(m)


def pasto(N):
    c = N.rampa(N.ruido(0.09, 6), (0.32, (0.06, 0.082, 0.022)), (0.5, (0.1, 0.118, 0.034)), (0.68, (0.18, 0.165, 0.065)))
    c = N.mezcla(0.55, c, N.rampa(N.ruido(5, 6), (0.3, (0.3,) * 3), (0.7, (0.72,) * 3)), 'OVERLAY')
    # dry patches
    return N.mezcla(N.mapa(N.ruido(0.35, 6), 0.6, 0.72, 0, 0.65), c, (0.3, 0.245, 0.14))


def suelo_mat():
    """ground: grass, trodden earth on the paths, litter under the woods; the masks are vertex colours"""
    N = Nodos('terreno')
    at = N.n('ShaderNodeVertexColor', layer_name='uso')
    s = N.n('ShaderNodeSeparateColor')
    N.une(at.outputs[0], s.inputs[0])
    tierra = N.rampa(N.ruido(0.5, 8), (0.3, (0.27, 0.19, 0.115)), (0.7, (0.42, 0.32, 0.21)))
    tierra = N.mezcla(N.mapa(N.ruido(7, 6), 0.55, 0.7, 0, 0.5), tierra, (0.5, 0.43, 0.33))
    monte = N.rampa(N.ruido(0.3, 6), (0.3, (0.06, 0.07, 0.022)), (0.7, (0.15, 0.12, 0.06)))
    borde = N.cuenta('ADD', s.outputs[0], N.mapa(N.ruido(0.8, 6), 0.3, 0.7, -0.3, 0.3))
    c = N.mezcla(N.mapa(s.outputs[1], 0.2, 0.8, 0, 1), pasto(N), monte)
    c = N.mezcla(N.mapa(borde, 0.4, 0.75, 0, 1), c, tierra)
    return N.fin(c, 0.97, N.ruido(6, 8), 0.7, 0.12)


# ---------- ground ----------
def ondas(X, Y, semilla):
    r = np.random.default_rng(semilla)
    z = np.zeros(X.shape)
    for k in range(24):
        a, L = r.uniform(0, 6.28), r.uniform(5, 40)
        z += np.sin((X * math.cos(a) + Y * math.sin(a)) * 6.28 / L + r.uniform(0, 6.28)) * L / 40
    return z / 24


def terreno():
    # fine grid in the middle, coarse outside
    eje = lambda a, b, c, d: np.concatenate([np.arange(a, b, 6.0), np.arange(b, c, 1.25), np.arange(c, d, 6.0)])
    xs, ys = eje(-470, -280, 285, 395), eje(-390, -185, 325, 490)
    X_, Y_ = np.meshgrid(xs, ys)
    Z = T.suelo(X_, Y_)
    fuera = np.clip(T.distancia(CLARO, X_, Y_) / 6, 0, 1)
    Z = Z + ondas(X_, Y_, 3) * (0.12 + 1.6 * fuera)
    ny, nx = Z.shape
    v = np.stack([X_, Y_, Z], -1).reshape(-1, 3)
    i = np.arange(ny * nx).reshape(ny, nx)
    f = np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 4)
    me = bpy.data.meshes.new('Terreno')
    me.from_pydata(v.tolist(), [], f.tolist())
    me.polygons.foreach_set('use_smooth', [True] * len(f))
    c = me.color_attributes.new('uso', 'FLOAT_COLOR', 'POINT')
    senda = lineas(X_, Y_)
    monte = np.clip(T.distancia(CLARO, X_, Y_) / 5 + 0.5, 0, 1) * (1 - senda)
    c.data.foreach_set('color', np.stack([senda, monte, monte * 0, monte * 0 + 1], -1).reshape(-1).astype(np.float32))
    a = me.attributes.new('monte', 'FLOAT', 'POINT')
    a.data.foreach_set('value', monte.reshape(-1).astype(np.float32))
    me.materials.append(suelo_mat())
    ob = bpy.data.objects.new('Terreno', me)
    O.coleccion('Terreno').objects.link(ob)
    return ob


O = Obra('xochicalco', material)
for n in ('Terreno', 'Estructuras principales', 'Estructuras secundarias', 'Escalinatas', 'Plataformas', 'Muros', 'Vegetación', 'Rocas', 'Elementos decorativos', 'Materiales y referencias', 'Cámaras y luz'):
    O.coleccion(n)
TIERRA = terreno()
X.todo(O)
print('partes', len(O.partes), 'caras', sum(len(o.data.polygons) for o in O.partes), 'terreno', len(TIERRA.data.polygons))
if not BLOQUE:
    import ambiente
    ambiente.montar(O, TIERRA, T, azar)

# ---------- light and cameras ----------
sol = bpy.data.lights.new('Sol', 'SUN')
sol.energy, sol.angle, sol.color = 5.2, math.radians(0.6), (1, 0.93, 0.82)
so = bpy.data.objects.new('Sol', sol)
so.rotation_euler = (math.radians(48), 0, math.radians(38))
O.coleccion('Cámaras y luz').objects.link(so)
w = bpy.data.worlds.new('Cielo')
esc.world = w
w.use_nodes = True
nt = w.node_tree
bg = next(n for n in nt.nodes if n.type == 'BACKGROUND')
bg.inputs[1].default_value = 0.75
tc, sp, rp = nt.nodes.new('ShaderNodeTexCoord'), nt.nodes.new('ShaderNodeSeparateXYZ'), nt.nodes.new('ShaderNodeValToRGB')
nt.links.new(tc.outputs['Generated'], sp.inputs[0]); nt.links.new(sp.outputs[2], rp.inputs[0]); nt.links.new(rp.outputs[0], bg.inputs[0])
# thin clouds
mpn, nb, rn, mx = (nt.nodes.new(k) for k in ('ShaderNodeMapping', 'ShaderNodeTexNoise', 'ShaderNodeMapRange', 'ShaderNodeMix'))
mpn.inputs['Scale'].default_value = (1, 1, 3.2)
nb.inputs['Scale'].default_value, nb.inputs['Detail'].default_value = 2.6, 9
rn.inputs[1].default_value, rn.inputs[2].default_value = 0.5, 0.72
mx.data_type = 'RGBA'
mx.inputs[7].default_value = (0.95, 0.96, 0.98, 1)
nt.links.new(tc.outputs['Generated'], mpn.inputs[0]); nt.links.new(mpn.outputs[0], nb.inputs['Vector']); nt.links.new(nb.outputs[0], rn.inputs[0])
nt.links.new(rn.outputs[0], mx.inputs[0]); nt.links.new(rp.outputs[0], mx.inputs[6]); nt.links.new(mx.outputs[2], bg.inputs[0])
e = rp.color_ramp.elements
e[0].position, e[0].color = 0.0, (0.62, 0.74, 0.88, 1)
e[1].position, e[1].color = 0.5, (0.13, 0.28, 0.62, 1)


def camara(nombre, de, a, lente=28, orto=None):
    c = bpy.data.cameras.new(nombre)
    c.lens, c.clip_end, c.clip_start = lente, 4000, 0.1
    if orto:
        c.type, c.ortho_scale = 'ORTHO', orto
    ob = bpy.data.objects.new(nombre, c)
    ob.location = de
    d = Vector(a) - Vector(de)
    ob.rotation_euler = (0, 0, 0) if orto and abs(d.x) + abs(d.y) < 0.01 else d.to_track_quat('-Z', 'Y').to_euler()
    O.coleccion('Cámaras y luz').objects.link(ob)
    return ob


camara('Cenital', (-10, 100, 600), (-10, 100, 0), orto=520)
camara('Isométrica', (420, -420, 420), (10, 95, 5), orto=470)
camara('General sur', (150, -250, 120), (20, 110, 5), 32)
camara('General poniente', (-250, 20, 75), (10, 110, 8), 30)
# same places as the reference photographs
camara('Foto 27, Gran Pirámide', (48.4, -58, 2.2), (52, 0, 7.4), 26.5)
camara('Foto 09, plaza desde la pirámide', (60, 15.4, 10.4), (37, -34, 1), 26)
camara('Foto 33, pirámide desde atrás', (27, 64, 18.0), (45, 44, 14.0), 26)
camara('Templo de las Serpientes', (22, 133, 17.2), (38, 152, 17.6), 28)
camara('Juego de Pelota Sur', (-48, -40, -6), (-95, -76, -24), 26)
camara('Acrópolis', (16, 168, 17.4), (-30, 178, 19), 26)
camara('Escalinatas del poniente', (-20, 6, 4.0), (0, 70, 9), 24)
camara('Juego de Pelota Este', (116, 92, 15), (152, 122, 4), 26)
esc.camera = bpy.data.objects['Cenital']

esc.render.engine = 'CYCLES'
pr = bpy.context.preferences.addons['cycles'].preferences
for tipo in ('OPTIX', 'CUDA'):
    try:
        pr.compute_device_type = tipo
        pr.get_devices()
        if any(d.type == tipo for d in pr.devices):
            for d in pr.devices:
                d.use = d.type == tipo
            esc.cycles.device = 'GPU'
            break
    except TypeError:
        pass
esc.cycles.samples = 48
esc.cycles.use_denoising = True
esc.cycles.max_bounces = 5
esc.view_settings.view_transform = 'AgX'
try:
    esc.view_settings.look = 'AgX - Medium High Contrast'
except TypeError:
    pass
esc.view_settings.exposure = 0.3
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(salida), compress=True)
print('guardado', salida)

"""What surrounds the buildings: stones of the masonry, relief of the temple, trees, shrubs, grass."""
import math
import bpy
import numpy as np
from mathutils import Vector, Matrix, noise
import relieve_serpiente as RS


def malla(nombre, v, f, mats, idx=None, suave=False):
    me = bpy.data.meshes.new(nombre)
    me.from_pydata(v, [], f)
    for m in mats:
        me.materials.append(m)
    if idx is not None:
        me.polygons.foreach_set('material_index', idx)
    if suave:
        me.polygons.foreach_set('use_smooth', [True] * len(f))
    me.update()
    return bpy.data.objects.new(nombre, me)


def guarda(O, padre, nombre):
    """collection of the pieces that get instanced; out of the view itself"""
    c = bpy.data.collections.new(nombre)
    O.coleccion(padre).children.link(c)
    return c


# ---------- stones ----------
def piedras(O, azar):
    c = guarda(O, 'Rocas', 'Piezas: cantos')
    for k in range(7):
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=0.5)
        ob = bpy.context.object
        for u in list(ob.users_collection):
            u.objects.unlink(ob)
        c.objects.link(ob)
        ob.name = ob.data.name = f'Canto {k + 1}'
        s = Vector((k * 7.1, 3.3, 1.7))
        w, h = azar.uniform(0.55, 0.8), azar.uniform(0.34, 0.44)
        for v in ob.data.vertices:
            p = v.co.copy()
            # roughly squared block, not a river pebble
            q = max(abs(p.x), abs(p.y), abs(p.z)) or 1
            p = p.lerp(p * (0.5 / q), 0.93)
            p *= 1 + 0.2 * noise.noise(p * 1.9 + s) + 0.07 * noise.noise(p * 6 + s)
            v.co = (p.x, p.y * w, p.z * h)
        ob.data.polygons.foreach_set('use_smooth', [False] * len(ob.data.polygons))
        ob.data.materials.append(O.material('canto rodado'))
    ng = bpy.data.node_groups.new('Mampostería', 'GeometryNodeTree')
    ng.interface.new_socket('Geometry', in_out='INPUT', socket_type='NodeSocketGeometry')
    ng.interface.new_socket('Geometry', in_out='OUTPUT', socket_type='NodeSocketGeometry')
    for n, v in (('Separación', 0.185), ('Tamaño', 0.3), ('Densidad', 60.0)):
        q = ng.interface.new_socket(n, in_out='INPUT', socket_type='NodeSocketFloat')
        q.default_value = float(v)
    N, L = ng.nodes, ng.links
    e, s = N.new('NodeGroupInput'), N.new('NodeGroupOutput')
    at = N.new('GeometryNodeInputNamedAttribute'); at.data_type = 'FLOAT'; at.inputs[0].default_value = 'piedras'
    d = N.new('GeometryNodeDistributePointsOnFaces'); d.distribute_method = 'POISSON'
    L.new(e.outputs[0], d.inputs['Mesh']); L.new(e.outputs[1], d.inputs['Distance Min']); L.new(e.outputs[3], d.inputs['Density Max']); L.new(at.outputs[0], d.inputs['Density Factor'])
    ci = N.new('GeometryNodeCollectionInfo'); ci.inputs[0].default_value = c; ci.inputs[1].default_value = True; ci.inputs[2].default_value = True
    ins = N.new('GeometryNodeInstanceOnPoints'); ins.inputs['Pick Instance'].default_value = True
    L.new(d.outputs['Points'], ins.inputs['Points']); L.new(ci.outputs[0], ins.inputs['Instance'])
    r = N.new('FunctionNodeRandomValue'); r.data_type = 'FLOAT_VECTOR'
    r.inputs[0].default_value = (-0.09, -0.09, -0.16); r.inputs[1].default_value = (0.09, 0.09, 0.16)
    rot = N.new('FunctionNodeRotateRotation'); rot.rotation_space = 'LOCAL'
    L.new(d.outputs['Rotation'], rot.inputs[0]); L.new(r.outputs[0], rot.inputs[1]); L.new(rot.outputs[0], ins.inputs['Rotation'])
    t = N.new('FunctionNodeRandomValue'); t.data_type = 'FLOAT'
    q = [i for i in t.inputs if i.type == 'VALUE']
    q[0].default_value, q[1].default_value = 0.65, 1.2
    m = N.new('ShaderNodeMath'); m.operation = 'MULTIPLY'
    L.new(next(o for o in t.outputs if o.type == 'VALUE'), m.inputs[0]); L.new(e.outputs[2], m.inputs[1]); L.new(m.outputs[0], ins.inputs['Scale'])
    j = N.new('GeometryNodeJoinGeometry')
    L.new(e.outputs[0], j.inputs[0]); L.new(ins.outputs[0], j.inputs[0]); L.new(j.outputs[0], s.inputs[0])
    for ob in O.partes:
        me = ob.data
        n = [x.name for x in me.materials]
        con = [k for k, x in enumerate(n) if x in ('piedra', 'ruina')]
        if not con:
            continue
        idx = np.zeros(len(me.polygons), np.int32)
        me.polygons.foreach_get('material_index', idx)
        a = me.attributes.new('piedras', 'FLOAT', 'FACE')
        a.data.foreach_set('value', np.isin(idx, con).astype(np.float32))
        q = ob.modifiers.new('Mampostería', 'NODES')
        q.node_group = ng
        q.show_viewport = False
        if 'pasto' in n:
            a = me.attributes.new('hierba', 'FLOAT', 'FACE')
            a.data.foreach_set('value', (idx == n.index('pasto')).astype(np.float32))


def hierba(O):
    """grass on the ledges and tops of the buildings; it hangs a little over the edge"""
    ng = bpy.data.node_groups.new('Hierba', 'GeometryNodeTree')
    ng.interface.new_socket('Geometry', in_out='INPUT', socket_type='NodeSocketGeometry')
    ng.interface.new_socket('Geometry', in_out='OUTPUT', socket_type='NodeSocketGeometry')
    N, L = ng.nodes, ng.links
    e, s = N.new('NodeGroupInput'), N.new('NodeGroupOutput')
    at = N.new('GeometryNodeInputNamedAttribute'); at.data_type = 'FLOAT'; at.inputs[0].default_value = 'hierba'
    d = N.new('GeometryNodeDistributePointsOnFaces')
    m = N.new('ShaderNodeMath'); m.operation = 'MULTIPLY'; m.inputs[1].default_value = 5.0
    L.new(at.outputs[0], m.inputs[0]); L.new(e.outputs[0], d.inputs['Mesh']); L.new(m.outputs[0], d.inputs['Density'])
    ci = N.new('GeometryNodeCollectionInfo'); ci.inputs[0].default_value = bpy.data.collections['Piezas: pastos']; ci.inputs[1].default_value = True; ci.inputs[2].default_value = True
    ins = N.new('GeometryNodeInstanceOnPoints'); ins.inputs['Pick Instance'].default_value = True
    v = N.new('FunctionNodeRandomValue'); v.data_type = 'FLOAT_VECTOR'; v.inputs[0].default_value = (0, 0, 0); v.inputs[1].default_value = (0, 0, 6.28)
    er = N.new('FunctionNodeEulerToRotation')
    j = N.new('GeometryNodeJoinGeometry')
    L.new(d.outputs['Points'], ins.inputs['Points']); L.new(ci.outputs[0], ins.inputs['Instance']); L.new(v.outputs[0], er.inputs[0]); L.new(er.outputs[0], ins.inputs['Rotation'])
    ins.inputs['Scale'].default_value = (1.15, 1.15, 1.7)
    L.new(e.outputs[0], j.inputs[0]); L.new(ins.outputs[0], j.inputs[0]); L.new(j.outputs[0], s.inputs[0])
    for ob in O.partes:
        if 'pasto' in [x.name for x in ob.data.materials]:
            if 'hierba' not in ob.data.attributes:
                n = [x.name for x in ob.data.materials]
                idx = np.zeros(len(ob.data.polygons), np.int32)
                ob.data.polygons.foreach_get('material_index', idx)
                ob.data.attributes.new('hierba', 'FLOAT', 'FACE').data.foreach_set('value', (idx == n.index('pasto')).astype(np.float32))
            q = ob.modifiers.new('Hierba', 'NODES')
            q.node_group = ng
            q.show_viewport = False


def desgaste(O):
    """edges lose their line: every vertex moves a few centimetres, more towards the tops"""
    for ob in O.partes:
        me = ob.data
        if ob.name.startswith('Templo de las Serpientes') or 'Estela' in ob.name and 'Altar' not in ob.name:
            k = 0.012
        else:
            k = 0.07
        v = np.zeros(len(me.vertices) * 3, np.float32)
        me.vertices.foreach_get('co', v)
        v = v.reshape(-1, 3)
        w = v.copy()
        for i, p in enumerate(v):
            q = Vector(p)
            w[i] += np.array(noise.noise_vector(q * 0.45)) * k + np.array(noise.noise_vector(q * 1.7)) * k * 0.55
        me.vertices.foreach_set('co', w.reshape(-1))
        me.update()


# ---------- relief ----------
def tablero(O, nombre, h, a, b, c, d, hondo, mat):
    """height map as a mesh over the quad a b c d (counterclockwise from outside, a at the lower left)"""
    ny, nx = h.shape
    a, b, c, d = map(Vector, (a, b, c, d))
    n = (b - a).cross(d - a).normalized()
    u = np.linspace(0, 1, nx)[None, :, None]
    t = np.linspace(1, 0, ny)[:, None, None]
    # worn carving: softer edges, chipped here and there
    r = np.random.default_rng(len(nombre) + nx)
    q = r.random((ny // 14 + 2, nx // 14 + 2))
    yi, xi = np.arange(ny) / 14, np.arange(nx) / 14
    y0, x0 = yi.astype(int), xi.astype(int)
    fy, fx = (yi - y0)[:, None], (xi - x0)[None, :]
    g = (q[y0][:, x0] * (1 - fx) + q[y0][:, x0 + 1] * fx) * (1 - fy) + (q[y0 + 1][:, x0] * (1 - fx) + q[y0 + 1][:, x0 + 1] * fx) * fy
    h = (h + np.roll(h, 1, 0) + np.roll(h, 1, 1) + np.roll(h, (1, 1), (0, 1))) / 4
    h = h * (0.55 + 0.6 * g)
    # joints between the slabs, every stone a little out of line
    alto = (d - a).length
    fila = np.clip((np.linspace(1, 0, ny) * alto / 0.62).astype(int), 0, 9)
    col = np.linspace(0, (b - a).length, nx)
    for k in range(fila.max() + 1):
        z = np.where(fila == k)[0]
        if not len(z):
            continue
        h[z[0]:z[0] + 1] -= 0.22
        x, s = r.uniform(0, 1), 0
        while x < col[-1]:
            m = np.searchsorted(col, x)
            h[z[0]:z[-1] + 1, m:m + 1] -= 0.22
            x2 = x + r.uniform(0.7, 1.4)
            h[z[0]:z[-1] + 1, m:np.searchsorted(col, x2)] += r.uniform(-0.09, 0.09)
            x = x2
    A, B, C, D = (np.array(q)[None, None, :] for q in (a, b, c, d))
    P = (A * (1 - u) + B * u) * (1 - t) + (D * (1 - u) + C * u) * t + (h[..., None] * hondo + 0.015) * np.array(n)[None, None, :]
    i = np.arange(nx * ny).reshape(ny, nx)
    f = np.stack([i[1:, :-1], i[1:, 1:], i[:-1, 1:], i[:-1, :-1]], -1).reshape(-1, 4)
    ob = malla(nombre, P.reshape(-1, 3).tolist(), f.tolist(), [mat], suave=True)
    at = ob.data.attributes.new('hondo', 'FLOAT', 'POINT')
    at.data.foreach_set('value', h.reshape(-1).astype(np.float32))
    O.coleccion('Elementos decorativos').objects.link(ob)
    return ob


def relieves(O):
    P, A, B, w, (z0, zt, zf, zc) = O.serp
    mat = O.material('sillar').copy()
    mat.name = 'relieve'
    # recesses keep dirt and a trace of the red paint
    t = mat.node_tree
    bs = t.nodes['Principled BSDF']
    ori = bs.inputs['Base Color'].links[0].from_socket
    at = t.nodes.new('ShaderNodeAttribute'); at.attribute_name = 'hondo'
    r = t.nodes.new('ShaderNodeValToRGB')
    r.color_ramp.elements[0].color = (0.5, 0.42, 0.37, 1); r.color_ramp.elements[1].color = (1.15, 1.12, 1.07, 1); r.color_ramp.elements[1].position = 0.75
    mx = t.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs[0].default_value = 1
    t.links.new(at.outputs['Fac'], r.inputs[0]); t.links.new(ori, mx.inputs[6]); t.links.new(r.outputs[0], mx.inputs[7]); t.links.new(mx.outputs[2], bs.inputs['Base Color'])
    b0 = [Vector((*q, z0 + 0.35)) for q in O.serp_pie]
    a0 = [Vector((*q, zt)) for q in A]
    g0 = [Vector((*q, zt)) for q in B]
    oeste = min(range(4), key=lambda q: P[q][0] + P[(q + 1) % 4][0])
    for i in range(4):
        j = (i + 1) % 4
        L = (b0[j] - b0[i]).length
        tramos = [(0, 1)] if i != oeste else [(0, 0.5 - 5.5 / L), (0.5 + 5.5 / L, 1)]
        for k, (u, v) in enumerate(tramos):
            e = 0.012
            u, v = u + e, v - e
            q = [b0[i].lerp(b0[j], u), b0[i].lerp(b0[j], v), a0[i].lerp(a0[j], v), a0[i].lerp(a0[j], u)]
            alto = (q[3] - q[0]).length
            if len(tramos) == 2:
                c = RS.Lienzo((v - u) * L, alto, 60)
                RS.figura(c, (v - u) * L / 2, 0.2, alto * .8, 1 if k else -1)
                c.voluta((v - u) * L * .84, alto * .7, .3, 1.4, .9, .05)
                h = c.h
            else:
                h = RS.serpiente((v - u) * L, alto, 1 if i % 2 else -1, 60)
            tablero(O, f'Relieve del talud {i + 1}{"ab"[k] if len(tramos) == 2 else ""}', h, *q, 0.085, mat)
            q = [g0[i].lerp(g0[j], u), g0[i].lerp(g0[j], v), g0[i].lerp(g0[j], v), g0[i].lerp(g0[j], u)]
            q[2], q[3] = q[2] + Vector((0, 0, zf - zt)), q[3] + Vector((0, 0, zf - zt))
            tablero(O, f'Relieve del friso {i + 1}{"ab"[k] if len(tramos) == 2 else ""}', RS.friso((v - u) * L, zf - zt, 60), *q, 0.07, mat)


def estela(O):
    # two glyphs, one over the other
    a, b, z0, z1 = O.estela
    c = RS.Lienzo(0.66, z1 - z0, 150)
    c.marco(.05, .1, .61, z1 - z0 - .1, .02, .7)
    RS.glifo(c, .33, .35, .72)
    RS.glifo(c, .33, 1.55, .72)
    p = lambda q, z: (q[0] + (0.02 if q is a else -0.02), q[1], z)
    tablero(O, 'Relieve de la Estela de los Dos Glifos', c.h, p(a, z0), p(b, z0), p(b, z1), p(a, z1), 0.022, O.material('estela'))


# ---------- vegetation ----------
def hoja_mat(nombre, a, b):
    m = bpy.data.materials.new(nombre)
    m.use_nodes = True
    t = m.node_tree
    bs = t.nodes['Principled BSDF']
    oi, r = t.nodes.new('ShaderNodeObjectInfo'), t.nodes.new('ShaderNodeValToRGB')
    r.color_ramp.elements[0].color, r.color_ramp.elements[1].color = (*a, 1), (*b, 1)
    t.links.new(oi.outputs['Random'], r.inputs[0])
    t.links.new(r.outputs[0], bs.inputs['Base Color'])
    bs.inputs['Roughness'].default_value = 0.65
    bs.inputs['Specular IOR Level'].default_value = 0.2
    tr, mx = t.nodes.new('ShaderNodeBsdfTranslucent'), t.nodes.new('ShaderNodeMixShader')
    t.links.new(r.outputs[0], tr.inputs[0])
    mx.inputs[0].default_value = 0.3
    t.links.new(bs.outputs[0], mx.inputs[1]); t.links.new(tr.outputs[0], mx.inputs[2])
    t.links.new(mx.outputs[0], next(n for n in t.nodes if n.type == 'OUTPUT_MATERIAL').inputs[0])
    return m


def corteza(nombre, c):
    m = bpy.data.materials.new(nombre)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*c, 1)
    b.inputs['Roughness'].default_value = 0.85
    return m


def arbol(nombre, azar, mc, mh, alto, copa, plano, tronco, hojas, talla, ramas=5):
    """trunk that forks three times, and leaves in clusters around the tips"""
    v, f, idx, puntas = [], [], [], []

    def tubo(a, b, r0, r1, n=6):
        d = (b - a).normalized()
        x = d.orthogonal().normalized()
        y = d.cross(x)
        k = len(v)
        for p, r in ((a, r0), (b, r1)):
            for i in range(n):
                t = 2 * math.pi * i / n
                v.append(tuple(p + (x * math.cos(t) + y * math.sin(t)) * r))
        for i in range(n):
            j = (i + 1) % n
            f.append((k + i, k + j, k + n + j, k + n + i)); idx.append(0)

    def crece(p, d, largo, r, nivel):
        q = p
        for s in range(2):
            d2 = (d + Vector((azar.gauss(0, .16), azar.gauss(0, .16), azar.gauss(0, .08)))).normalized()
            n = q + d2 * largo / 2
            tubo(q, n, r, r * 0.8, 7 if nivel == 0 else 5 if nivel == 1 else 3)
            q, r, d = n, r * 0.8, d2
        if nivel >= 2:
            puntas.append(q); puntas.append(p.lerp(q, 0.55))
        if nivel == 3:
            return
        for i in range(ramas if nivel == 0 else 3):
            a = 2 * math.pi * (i + azar.random() * 0.7) / (ramas if nivel == 0 else 3)
            e = Vector((math.cos(a), math.sin(a), azar.uniform(0.25, 0.9) * (0.95 if plano else 1.6)))
            crece(q, (d * 0.55 + e).normalized(), copa * (0.52, 0.36, 0.24)[nivel] * azar.uniform(0.8, 1.2), r * 0.62, nivel + 1)
    crece(Vector((0, 0, -0.4)), Vector((azar.uniform(-.2, .2), azar.uniform(-.2, .2), 1)).normalized(), tronco, alto * 0.034, 0)
    por = max(1, hojas // len(puntas))
    for p in puntas:
        for _ in range(por):
            q = p + Vector([max(-1.5, min(1.5, azar.gauss(0, 1))) * s for s in (1, 1, 0.8 if plano else 1)]) * copa * 0.13
            n = Vector((azar.gauss(0, 0.6), azar.gauss(0, 0.6), 1)).normalized()
            x = n.orthogonal().normalized()
            x.rotate(Matrix.Rotation(azar.uniform(0, 6.28), 3, n))
            y = n.cross(x)
            s = talla * azar.uniform(0.7, 1.3)
            k = len(v)
            v.extend(tuple(q + x * a * s + y * b * s) for a, b in ((-1, 0), (0, -0.42), (1, 0), (0, 0.42)))
            f.append((k, k + 1, k + 2, k + 3)); idx.append(1)
    return malla(nombre, v, f, [mc, mh], idx)


def mata(nombre, azar, m, n, alto, abre, ancho):
    v, f = [], []
    for _ in range(n):
        a, r = azar.uniform(0, 6.28), azar.uniform(0, 1) ** 0.5 * abre
        x, y = r * math.cos(a), r * math.sin(a)
        h, i = alto * azar.uniform(0.5, 1.1), azar.uniform(0.3, 1.0) * alto * 0.8
        px, py = -math.sin(a) * ancho, math.cos(a) * ancho
        k = len(v)
        v += [(x - px, y - py, -.02), (x + px, y + py, -.02), (x + math.cos(a) * i * .4 + px * .7, y + math.sin(a) * i * .4 + py * .7, h * .65), (x + math.cos(a) * i * .4 - px * .7, y + math.sin(a) * i * .4 - py * .7, h * .65), (x + math.cos(a) * i, y + math.sin(a) * i, h)]
        f += [(k, k + 1, k + 2, k + 3), (k + 3, k + 2, k + 4)]
    return malla(nombre, v, f, [m])


def siembra(O, padre, nombre, piezas, P, S, azar):
    """instances over loose points; P (n, 3), S sizes"""
    me = bpy.data.meshes.new(nombre)
    me.from_pydata(P.tolist(), [], [])
    a = me.attributes.new('talla', 'FLOAT', 'POINT')
    a.data.foreach_set('value', S.astype(np.float32))
    ob = bpy.data.objects.new(nombre, me)
    O.coleccion(padre).objects.link(ob)
    ng = bpy.data.node_groups.get('Siembra, ' + piezas.name)
    if not ng:
        ng = bpy.data.node_groups.new('Siembra, ' + piezas.name, 'GeometryNodeTree')
        ng.interface.new_socket('Geometry', in_out='INPUT', socket_type='NodeSocketGeometry')
        ng.interface.new_socket('Geometry', in_out='OUTPUT', socket_type='NodeSocketGeometry')
        N, L = ng.nodes, ng.links
        e, s = N.new('NodeGroupInput'), N.new('NodeGroupOutput')
        ci = N.new('GeometryNodeCollectionInfo'); ci.inputs[1].default_value = True; ci.inputs[2].default_value = True
        ci.inputs[0].default_value = piezas
        mp = N.new('GeometryNodeMeshToPoints')
        ins = N.new('GeometryNodeInstanceOnPoints'); ins.inputs['Pick Instance'].default_value = True
        r = N.new('FunctionNodeRandomValue'); r.data_type = 'FLOAT_VECTOR'
        r.inputs[0].default_value = (-0.07, -0.07, 0); r.inputs[1].default_value = (0.07, 0.07, 6.28)
        er = N.new('FunctionNodeEulerToRotation')
        t = N.new('GeometryNodeInputNamedAttribute'); t.data_type = 'FLOAT'; t.inputs[0].default_value = 'talla'
        L.new(e.outputs[0], mp.inputs[0]); L.new(mp.outputs[0], ins.inputs['Points']); L.new(ci.outputs[0], ins.inputs['Instance'])
        L.new(r.outputs[0], er.inputs[0]); L.new(er.outputs[0], ins.inputs['Rotation']); L.new(t.outputs[0], ins.inputs['Scale']); L.new(ins.outputs[0], s.inputs[0])
    q = ob.modifiers.new('Siembra', 'NODES')
    q.node_group = ng
    q.show_viewport = padre != 'Vegetación' or len(P) < 400
    return ob


# trees that stand inside the cleared area, read from the aerial photograph: x, y, height, kind
SUELTOS = [(50, 118, 9.5, 2), (24, 118, 7.5, 1), (17, 208, 7, 1), (50, 174, 5.5, 0), (80, 67, 6, 1), (76, 33, 5, 0), (17, 52.6, 5.5, 1), (22, 25, 5, 0), (95, 33, 7, 1), (97, 17, 6, 1), (100, 121, 7, 1), (-24, 170, 6.5, 2),
           (-31, 133, 6, 2), (-19, 93, 5, 0), (-6, 100, 5.5, 1), (-3, 95, 5, 0), (60, -60.4, 6.5, 1), (50, -76, 6, 1), (97.4, -71, 6.5, 1), (85, -55, 4.5, 0), (-35, 2, 9, 2), (124, -4, 9, 2), (124, -27, 9, 2), (66, 158, 5, 0), (43, 206, 5, 1), (44, 201, 4, 0),
           (99, 199, 6, 1), (13, 289, 7.5, 1), (23, 274, 5.5, 0), (49, 255, 5.5, 1), (75, 222, 7, 2), (67, 227, 5, 1), (-12, 262, 8, 0), (-16, 273, 6, 1), (-9, 275, 5.5, 1), (-19, 281, 5, 0), (25, 226, 6, 1), (-10, 24, 4.5, 0), (-32, 27, 4.5, 0),
           (-72, -92, 6, 2), (-95, -107, 6, 1), (-76, -107, 5.5, 1), (-109, -88, 4.5, 0), (-86, -92, 5.5, 0), (-143, -114, 8.5, 2), (-114, -115, 8.5, 2), (-78, -124, 8, 2), (-243, -153, 9, 2), (-202, -122, 6, 1), (-237, -128, 5, 0), (-225, -122, 5, 0),
           (187, 122, 7, 2), (196, 104, 7, 2), (219, 112, 5, 0), (238, 116, 5, 0), (247, 92, 5, 1), (232, 100, 5, 0), (178, 112, 7, 2), (162, 87, 6, 2)]


def vegetacion(O, TIERRA, T, azar):
    import construir_datos as D
    rojo, gris = corteza('corteza de cuajiote', (0.3, 0.13, 0.075)), corteza('corteza gris', (0.19, 0.16, 0.13))
    h1, h2, h3 = hoja_mat('follaje claro', (0.085, 0.125, 0.026), (0.16, 0.175, 0.045)), hoja_mat('follaje medio', (0.05, 0.1, 0.018), (0.12, 0.155, 0.03)), hoja_mat('follaje oscuro', (0.03, 0.075, 0.014), (0.07, 0.12, 0.024))
    ca, cb, cg, cp = (guarda(O, 'Vegetación', 'Piezas: ' + n) for n in ('árboles', 'arbustos', 'pastos', 'especies sueltas'))
    tipos = [arbol('Cuajiote (Bursera)', azar, rojo, h1, 5, 4.6, False, 1.7, 9000, 0.17, 4),
             arbol('Tepehuaje', azar, gris, h2, 7, 7.4, True, 2.4, 17000, 0.17, 5),
             arbol('Amate', azar, gris, h3, 8, 7.4, False, 2.0, 19000, 0.2, 6),
             arbol('Copal', azar, gris, h1, 4.6, 4.8, False, 1.3, 9000, 0.18, 5),
             arbol('Cazahuate', azar, gris, h2, 5.4, 5.2, False, 1.5, 10000, 0.19, 5)]
    for o in tipos:
        ca.objects.link(o)
    for k in range(3):
        cb.objects.link(arbol(f'Arbusto {k + 1}', azar, gris, (h1, h2, h2)[k], 1.8, 2.1, False, 0.3, 2600, 0.14, 6))
    for k in range(4):
        cg.objects.link(mata(f'Pasto {k + 1}', azar, h1 if k % 2 else h2, (90, 90, 90, 40)[k], (0.05, 0.06, 0.075, 0.17)[k], 0.42, 0.006))
    r = np.random.default_rng(939)

    def puntos(n, x0, y0, x1, y1, dentro, margen):
        X, Y = r.uniform(x0, x1, n), r.uniform(y0, y1, n)
        d = T.distancia(D.CLARO, X, Y)
        k = (d < -margen) if dentro else (d > margen)
        k &= D.lineas(X, Y) < 0.05
        X, Y = X[k], Y[k]
        return X, Y

    def suelo(X, Y):
        # height of the ground mesh itself
        from mathutils.bvhtree import BVHTree
        nonlocal arbol_bvh
        if arbol_bvh is None:
            arbol_bvh = BVHTree.FromObject(TIERRA, bpy.context.evaluated_depsgraph_get())
        return np.array([(arbol_bvh.ray_cast(Vector((x, y, 300)), Vector((0, 0, -1)))[0] or Vector((0, 0, 0))).z for x, y in zip(X, Y)])
    arbol_bvh = None
    X, Y = puntos(24000, -465, -385, 390, 485, False, 2.5)
    siembra(O, 'Vegetación', 'Selva baja', ca, np.stack([X, Y, suelo(X, Y)], 1), r.uniform(0.55, 1.05, len(X)), azar)
    X, Y = puntos(24000, -465, -385, 390, 485, False, 0.3)
    siembra(O, 'Vegetación', 'Matorral', cb, np.stack([X, Y, suelo(X, Y)], 1), r.uniform(0.6, 1.5, len(X)), azar)
    # grass only on the ground: not under the buildings
    X, Y = puntos(420000, -275, -180, 270, 318, True, 0.0)
    ocupado = np.zeros(len(X), bool)
    dg = bpy.context.evaluated_depsgraph_get()
    from mathutils.bvhtree import BVHTree
    z = suelo(X, Y)
    for ob in O.partes:
        b = [Vector(c) for c in ob.bound_box]
        x0, x1, y0, y1 = min(c.x for c in b), max(c.x for c in b), min(c.y for c in b), max(c.y for c in b)
        i = np.where((X > x0) & (X < x1) & (Y > y0) & (Y < y1) & ~ocupado)[0]
        if not len(i):
            continue
        t = BVHTree.FromObject(ob, dg)
        for k in i:
            q = t.ray_cast(Vector((X[k], Y[k], 300)), Vector((0, 0, -1)))[0]
            if q and q.z > z[k] - 0.05:
                ocupado[k] = True
    X, Y, z = X[~ocupado], Y[~ocupado], z[~ocupado]
    siembra(O, 'Vegetación', 'Pasto', cg, np.stack([X, Y, z], 1), r.uniform(0.7, 1.5, len(X)), azar)
    # single trees, one by one
    q = np.array(SUELTOS, float)
    zs = suelo(q[:, 0], q[:, 1])
    for k, (x, y, h, t) in enumerate(SUELTOS):
        base = tipos[t]
        ob = bpy.data.objects.new(f'Árbol {k + 1:02d}, {base.name.split(" (")[0].lower()}', base.data)
        ob.location, ob.scale = (x, y, zs[k]), (h / (5, 7, 8)[t],) * 3
        ob.rotation_euler = (0, 0, azar.uniform(0, 6.28))
        O.coleccion('Vegetación').objects.link(ob)
    # loose stones fallen near the walls
    X, Y = puntos(2600, -275, -180, 270, 318, True, 0.0)
    cr = bpy.data.collections['Piezas: cantos']
    siembra(O, 'Rocas', 'Piedras sueltas', cr, np.stack([X, Y, suelo(X, Y)], 1), r.uniform(0.12, 0.5, len(X)) , azar)


def montar(O, TIERRA, T, azar):
    desgaste(O)
    piedras(O, azar)
    relieves(O)
    estela(O)
    vegetacion(O, TIERRA, T, azar)
    hierba(O)
    # the pieces are only for instancing
    for n in ('Piezas: cantos', 'Piezas: árboles', 'Piezas: arbustos', 'Piezas: pastos', 'Piezas: especies sueltas'):
        bpy.data.collections[n].hide_viewport = False

        def capa(c):
            if c.collection.name == n:
                c.exclude = True
            for h in c.children:
                capa(h)
        capa(bpy.context.view_layer.layer_collection)

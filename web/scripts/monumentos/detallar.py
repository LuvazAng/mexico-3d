"""Adds the detail of each landmark in Blender and writes its lod1.

  blender -b -P detallar.py -- <folder with the .base.json files> [id ...]

or, from an open Blender (for instance through its MCP connector):

  import sys; sys.path.insert(0, '<this folder>'); import detallar; detallar.hacer('<folder>', 'palacio-de-cortes')

Shapes follow the photographs listed in modelos.mjs. Statues, reliefs and scrolls are our own interpretation:
they stand where the real ones do, but they are not copies of them.
"""
import importlib
import json
import math
import os
import struct
import sys
from array import array

import bpy

AQUI = os.path.dirname(os.path.abspath(__file__))
if AQUI not in sys.path:
    sys.path.insert(0, AQUI)
import taller
importlib.reload(taller)
from taller import Taller, PI

DESTINO = os.path.normpath(os.path.join(AQUI, '../../public/morelos/monumentos'))


# ---------- output ----------
def lineal(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return [round(v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4, 4) for v in c]


def escribir(ruta, partes, sombra, paneles, centro):
    """GLB with positions in 16 bits (KHR_mesh_quantization), _PANEL as in the light level and _AO for the contact shadow"""
    nombres = [p[0] for p in paneles]
    todos = [k for V, _ in partes.values() for k in V]
    lo = [min(k[a] for k in todos) / 2000 for a in range(3)]
    hi = [max(k[a] for k in todos) / 2000 for a in range(3)]
    paso = max(h - l for h, l in zip(hi, lo)) / 65000
    medio = [(h + l) / 2 for h, l in zip(hi, lo)]
    bin_, vistas, acc, mats, prims = bytearray(), [], [], [], []

    def vista(datos, target, stride=None):
        vistas.append({'buffer': 0, 'byteOffset': len(bin_), 'byteLength': len(datos), 'target': target, **({'byteStride': stride} if stride else {})})
        bin_.extend(datos)
        bin_.extend(b'\0' * (-len(bin_) % 4))
        return len(vistas) - 1
    for panel in sorted(partes, key=nombres.index):
        V, I = partes[panel]
        k = nombres.index(panel)
        pos, nor, pan = bytearray(), bytearray(), bytearray()
        mn, mx = [32767] * 3, [-32768] * 3
        for q in V:
            p = [round((q[a] / 2000 - medio[a]) / paso) for a in range(3)]
            for a in range(3):
                mn[a], mx[a] = min(mn[a], p[a]), max(mx[a], p[a])
            pos += struct.pack('<4h', *p, 0)
            nor += struct.pack('<4b', *(max(-127, min(127, v)) for v in q[3:]), 0)
            pan += bytes((k, round(sombra[q] * 255), 0, 0))
        n, ancho = len(V), 'I' if len(V) > 65535 else 'H'
        vp, vn, vq, vi = vista(pos, 34962, 8), vista(nor, 34962, 4), vista(pan, 34962, 4), vista(array(ancho, I).tobytes(), 34963)
        b = len(acc)
        acc += [{'bufferView': vp, 'componentType': 5122, 'count': n, 'type': 'VEC3', 'min': mn, 'max': mx},
                {'bufferView': vn, 'componentType': 5120, 'normalized': True, 'count': n, 'type': 'VEC3'},
                {'bufferView': vq, 'componentType': 5121, 'count': n, 'type': 'SCALAR'},
                {'bufferView': vq, 'byteOffset': 1, 'componentType': 5121, 'normalized': True, 'count': n, 'type': 'SCALAR'},
                {'bufferView': vi, 'componentType': 5125 if ancho == 'I' else 5123, 'count': len(I), 'type': 'SCALAR'}]
        mats.append({'name': panel, 'pbrMetallicRoughness': {'baseColorFactor': [*lineal(paneles[k][1]), 1], 'roughnessFactor': paneles[k][2], 'metallicFactor': paneles[k][3]}})
        prims.append({'attributes': {'POSITION': b, 'NORMAL': b + 1, '_PANEL': b + 2, '_AO': b + 3}, 'indices': b + 4, 'material': len(mats) - 1})
    j = {'asset': {'version': '2.0', 'generator': 'mexico-3d monumentos (Blender)'}, 'extensionsUsed': ['KHR_mesh_quantization'], 'extensionsRequired': ['KHR_mesh_quantization'],
         'scene': 0, 'scenes': [{'nodes': [0]}], 'nodes': [{'mesh': 0, 'scale': [paso] * 3, 'translation': [medio[0] - centro[0], medio[1], medio[2] - centro[1]]}],
         'meshes': [{'primitives': prims}], 'materials': mats, 'accessors': acc, 'bufferViews': vistas, 'buffers': [{'byteLength': len(bin_)}]}
    t = json.dumps(j, separators=(',', ':')).encode()
    t += b' ' * (-len(t) % 4)
    with open(ruta, 'wb') as f:
        f.write(struct.pack('<4sII', b'glTF', 2, 28 + len(t) + len(bin_)) + struct.pack('<I4s', len(t), b'JSON') + t + struct.pack('<I4s', len(bin_), b'BIN\0') + bin_)
    return 28 + len(t) + len(bin_)


def a_escena(id_, partes, sombra, paneles, lugar):
    """the same model as Blender objects, one per material, to look at it or keep working on it"""
    vieja = bpy.data.collections.get(id_)
    if vieja:
        for o in list(vieja.objects):
            bpy.data.meshes.remove(o.data)
        bpy.data.collections.remove(vieja)
    col = bpy.data.collections.new(id_)
    bpy.context.scene.collection.children.link(col)
    colores = {p[0]: p for p in paneles}
    for panel, (V, I) in partes.items():
        me = bpy.data.meshes.new(f'{id_}.{panel}')
        me.from_pydata([(k[0] / 2000, -k[2] / 2000, k[1] / 2000) for k in V], [], [I[i:i + 3] for i in range(0, len(I), 3)])
        me.validate()
        me.update()
        me.shade_smooth()
        me.normals_split_custom_set_from_vertices([(k[3] / 127, -k[5] / 127, k[4] / 127) for k in V])
        ao = me.color_attributes.new('AO', 'FLOAT_COLOR', 'POINT')
        ao.data.foreach_set('color', [c for k in V for c in (sombra[k],) * 3 + (1,)])
        mat = bpy.data.materials.get(panel)
        if not mat:
            mat = bpy.data.materials.new(panel)
            mat.use_nodes = True
            mat.use_backface_culling = True
            nt = mat.node_tree
            b = nt.nodes['Principled BSDF']
            b.inputs['Roughness'].default_value = colores[panel][2]
            b.inputs['Metallic'].default_value = colores[panel][3]
            at, mx = nt.nodes.new('ShaderNodeVertexColor'), nt.nodes.new('ShaderNodeMix')
            at.layer_name = 'AO'
            mx.data_type, mx.blend_type = 'RGBA', 'MULTIPLY'
            mx.inputs['Factor'].default_value = .75
            mx.inputs['A'].default_value = (*lineal(colores[panel][1]), 1)
            nt.links.new(at.outputs['Color'], mx.inputs['B'])
            nt.links.new(mx.outputs['Result'], b.inputs['Base Color'])
            mat.diffuse_color = (*lineal(colores[panel][1]), 1)
        me.materials.append(mat)
        o = bpy.data.objects.new(f'{id_}.{panel}', me)
        o.location = (*lugar, 0)
        col.objects.link(o)
    return col


# ---------- shared details ----------
def esquinas(t, P, y1, panel='cantera-gris', y0=0.0, s=.035, solo=None):
    """dressed stones at the outer corners of a footprint listed as in kit.mjs"""
    n = len(P)
    for i in range(n):
        if solo is not None and i not in solo:
            continue
        a, b, c = P[i - 1], P[i], P[(i + 1) % n]
        if (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]) <= 0:
            continue
        m = int((y1 - y0) / .42)
        for k in range(m):
            y, h = y0 + (y1 - y0) * k / m, (y1 - y0) / m
            la, lb = (.85, .45) if k % 2 else (.45, .85)
            la, lb = la * t.azar.uniform(.85, 1.15), lb * t.azar.uniform(.85, 1.15)
            # seen from outside, the footprint runs from right to left
            for p, q, L, izq in ((b, a, la, True), (c, b, lb, False)):
                D = math.dist(p, q)
                with t.muro(p, q):
                    if izq:
                        t.caja(panel, -s, y + .008, 0, L, y + h - .008, s, .01, abajo=False)
                    else:
                        t.caja(panel, D - L, y + .008, 0, D + s, y + h - .008, s, .01, abajo=False)


def gargolas(t, a, b, y, n, panel='cantera-gris', L=.8):
    """stone water spouts"""
    D = math.dist(a, b)
    with t.muro(a, b):
        for i in range(n):
            x = D * (i + .5) / n
            t.caja(panel, x - .11, y - .1, 0, x - .05, y + .1, L, .01)
            t.caja(panel, x + .05, y - .1, 0, x + .11, y + .1, L, .01)
            t.caja(panel, x - .11, y - .16, 0, x + .11, y - .06, L, .01)


def rect(x0, z0, x1, z1):
    return [(x0, z0), (x1, z0), (x1, z1), (x0, z1)]


# ---------- each landmark ----------
OPCIONES, EXTRAS = {}, {}


def monumento(id_, **op):
    def f(fn):
        OPCIONES[id_], EXTRAS[id_] = op, fn
        return fn
    return f


@monumento('palacio-de-cortes', dovelas=True, celda=1.6)
def _(t):
    P = [(-17.5, -34), (19.2, -33.8), (19.4, -25.3), (9.8, -25.7), (9, -6), (5.8, -6), (5.8, 9), (8.4, 9), (7.3, 35.8), (-19.4, 34.8), (-18.5, 7.2), (-10.4, 7.3), (-10.4, -6.9), (-18, -6.9)]
    esquinas(t, P, 9.4, solo=(1, 2, 8, 9, 10, 13))
    for i, n in ((13, 5), (9, 5), (7, 4), (0, 5)):
        gargolas(t, P[(i + 1) % 14], P[i], 8.45, n)
    # capstones that run under the battlements
    for i in range(14):
        a, b = P[(i + 1) % 14], P[i]
        if i not in (4, 5, 6, 10, 11, 12):
            with t.muro(a, b):
                L = math.dist(a, b)
                t.caja('cantera-gris', 0, 9.28, 0, L, 9.42, .07, .02)
    # clock drum
    with t.en(-16.2, 0, -34.6):
        for y0, y1, f in ((10.05, 10.5, .3), (13.35, 13.75, .22)):
            r = 1.95
            t.torno('rojo' if y0 > 11 else 'cantera', 0, 0, [(r - .1 + s, y) for s, y in t.cima(f, y0, y1)] + [(r - .2, y1)], 32)
        for i in range(8):
            q = (i + .5) * PI / 4
            with t.en(math.cos(q) * 1.8, 0, math.sin(q) * 1.8, q - PI / 2):
                t.caja('rojo', -.2, 10.55, -.1, .2, 13.35, .1, .02)
                t.caja('rojo', -.26, 10.55, -.1, .26, 10.8, .16, .02)
                t.caja('rojo', -.26, 13.1, -.1, .26, 13.35, .16, .02)
        for i in range(4):
            with t.en(0, 0, 0, i * PI / 2):
                t.reloj(0, 12.05, 1.95, .72, 'cantera')
        t.torno('rojo', 0, 0, [(1.7, 14.15), (1.2, 14.45), (.5, 14.62), (0, 14.66)], 32)
    # loggias: paved floor, beams, benches between columns and pots, as in the photographs
    for a, b, fondo, n in (((-13.9, -6.9), (-13.9, 7.25), 3.5, 4), ((8.4, 9), (9, -6), 3, 4)):
        L = math.dist(a, b)
        with t.muro(a, b):
            for y in (4.36, 8.36):
                for i in range(round(L / .62)):
                    x = (i + .5) * .62
                    t.caja('madera', x - .08, y, -fondo, x + .08, y + .17, -.55)
            for i in range(n):
                x = L * (i + .5) / n
                t.caja('cantera', x - L / n / 2 + .3, 5.55, -.5, x + L / n / 2 - .3, 5.68, -.05, .02, atras=True)
                t.tubo('herreria', [(x - L / n / 2 + .25, 6.05, -.28), (x + L / n / 2 - .25, 6.05, -.28)], .025, 5)
            for y0, y1 in ((.1, 1.1), (4.75, 5.7)):
                for u, v in t.libres(0, L, -fondo, y1 - .1):
                    t.caja('rojo', u, y0, -fondo - .02, v, y1, -fondo + .04)
            t.caja('cantera-gris', -.2, 0, -fondo, L + .2, .16, .9, .03)
            for x in (.6, L * .5, L - .6):
                t.maceta(x, .55)
                t.bulto('verde', x, .95, .55, .42, .45, .42, 8, 5)
    # iron lamps on the front
    for z in (-26, -14, 14, 28):
        with t.muro((-18.6, z - 1), (-18.6, z + 1)):
            t.tubo('herreria', [(1, 3.9, .2), (1, 4.2, .5), (1, 4.1, .75)], .025, 5)
            t.torno('herreria', 1, .75, [(.05, 3.45), (.14, 3.55), (.17, 3.95), (.05, 4.1), (0, 4.16)], 6, suave=False)


@monumento('templo-tercera-orden', relieve='crema', celda=1.3)
def _(t):
    A, B, w = (-26, -72.4), (-26, -82), 9.6
    K, R = 'crema', 'rosa'
    with t.muro(A, B):
        # carved stucco between the pilasters, as on the real front
        for x0, y0, x1, y1 in ((.68, 5.0, 1.97, 6.35), (7.63, 5.0, 8.92, 6.35), (.68, .75, 1.97, 2.0), (7.63, .75, 8.92, 2.0), (.68, 7.45, 1.97, 8.35), (7.63, 7.45, 8.92, 8.35), (.68, 10.85, 1.97, 11.55), (7.63, 10.85, 8.92, 11.55),
                               (2.65, 7.5, 3.6, 11.5), (6.0, 7.5, 6.95, 11.5), (2.7, 5.95, 6.9, 6.5)):
            t.caja(K, x0, y0, 0, x1, y1, .05, .015)
            t.follaje(K, x0 + .05, y0 + .05, x1 - .05, y1 - .05, .05, .07)
        for x0, x1, y0, y1 in ((2.62, 3.1, 4.3, 5.9), (6.5, 6.98, 4.3, 5.9)):
            t.follaje(K, x0, y0, x1, y1, 0, .07)
        # curved top: garland and a shield
        for i in range(9):
            q = -1 + 2 * (i + .5) / 9
            x, y = w / 2 + q * 2.9, 12.62 + .62 * (1 - q * q)
            t.roseton(K, x, y, .02, .26, .09, 7)
        t.bulto(K, w / 2, 13.35, .05, .5, .32, .12, 12, 6)
        # impost and archivolt of the door
        t.barrido(R, [(w / 2 + math.cos(q) * 2.15, 4.05 + math.sin(q) * 2.15) for q in (PI * i / 22 for i in range(23))], [(0, 0), (0, .34), (.16, .4), (.3, .34), (.3, 0)])
        for k in range(17):
            q = PI * (k + .5) / 17
            t.bulto(K, w / 2 + math.cos(q) * 1.83, 4.05 + math.sin(q) * 1.83, .3, .1, .1, .05, 6, 4)
        for x in (.35, 2.3, 7.3, 9.25):
            t.torno(R, x, .25, [(.2, 13), (.26, 13.15), (.1, 13.4), (.17, 13.6), (0, 13.9)], 8) if x in (.35, 9.25) else None
        # brackets under the niches
        for x in (1.3, 8.3):
            for y in (1.95, 8.25):
                t.torno(K, x, .06, [(0, y - .35), (.16, y - .2), (.3, y + .02), (.32, y + .1)], 10, arco=(0, PI))
    # iron rail of the belfry
    with t.en(-27.9, 12.6, -70.5):
        for i in range(4):
            with t.en(0, .35, 0, i * PI / 2):
                for x in (.95 - 1.75, 2.55 - 1.75):
                    with t.en(x - .5, 0, 1.62):
                        t.baranda('herreria', 1.0, .4, .8, .16)
        for x in (-1, 1):
            for z in (-1, 1):
                t.torno(R, x * 1.75, z * 1.75, [(.2, 3.9), (.28, 4.1), (.1, 4.4), (.17, 4.6), (0, 4.95)], 8)
    # side portal: its scallop, twin columns and saints
    with t.muro((-43.6, -67.5), (-37.2, -67.5)):
        t.concha('blanco', 3.2, 6.72, -.72, 2.35, .7, 17)
        t.barrido(R, [(3.2 + math.cos(q) * 2.75, 6.6 + math.sin(q) * 2.62) for q in (PI * i / 26 for i in range(27))], [(-.35, 0), (-.35, .3), (-.1, .42), (.25, .42), (.35, .3), (.35, 0)])
        for k in range(15):
            q = PI * (k + .5) / 15
            t.roseton(K, 3.2 + math.cos(q) * 2.8, 6.6 + math.sin(q) * 2.67, .42, .16, .05, 6)
        for x in (.4, 1.4, 5.0, 6.0):
            t.columna(K, x, .38, .3, 5.9, .15, estrias=0, capitel='corintio', lados=10)
        for x0, x1 in ((.15, 1.65), (4.75, 6.25)):
            t.caja(R, x0, 0, 0, x1, 1.1, .62, .03)
            t.caja(R, x0 - .06, 5.9, 0, x1 + .06, 6.35, .7, .03)
        t.follaje(K, 1.75, 5.0, 4.65, 5.8, .02, .07)
        for x in (1.0, 3.2, 5.4):
            with t.en(x, 6.42 if x == 3.2 else 2.6, .3 if x == 3.2 else .22):
                t.figura(K, 1.25, tipo='SANTO')


@monumento('catedral-de-cuernavaca', dovelas=True, nervios='tezontle', celda=2.0)
def _(t):
    P = [(-26.2, -.7), (40, 1.1), (45.6, 6), (45.4, 14.5), (40, 19), (-26.9, 17)]
    for i, n in ((0, 7), (4, 7)):
        gargolas(t, P[(i + 1) % 6], P[i], 13.6, n)
    # front: stone band over the door, coat of arms and a deep window frame
    with t.muro((-27.4, 4.2), (-27.4, 17.1)):
        c = 6.45
        t.caja('piedra-oscura', c - 2.7, 6.15, 0, c + 2.7, 6.6, .22, .03)
        t.cornisa('cantera', c - 2.8, c + 2.8, 6.6, 6.85, .4)
        t.barrido('cantera-gris', [(.95 + c, 9.6), (.95 + c, 12.5), (c - .95, 12.5), (c - .95, 9.6)], [(.35, .1), (.35, .32), (.55, .32), (.55, 0)], True)
        t.torno('cantera', c, .2, [(.32, 19.4), (.45, 19.6), (.15, 19.9), (.28, 20.15), (0, 20.45)], 10)
        # weathered coping that follows the gable
        w = 12.9
        G = [(w, 15.4), (w - 1.6, 15.6), (w - 2.6, 16.8), (w - 4.2, 17.3), (w - 5, 18.4), (w / 2 + .6, 18.8), (w / 2 + .6, 19.6), (w / 2 - .6, 19.6), (w / 2 - .6, 18.8), (5, 18.4), (4.2, 17.3), (2.6, 16.8), (1.6, 15.6), (0, 15.4)]
        t.barrido('piedra-oscura', G, [(-.16, 0), (-.16, .14), (.08, .2), (.12, .2), (.12, -.9)])
    # tower: slits, mouldings, and the carved bodies
    with t.en(-29.3, 0, 1.3):
        for y, r in ((7.3, 3.1), (18.2, 3.1)):
            for i in range(4):
                with t.en(0, 0, 0, i * PI / 2):
                    with t.en(0, 0, r):
                        t.cornisa('cantera' if y < 9 else 'tezontle', -r, r, y, y + .42, .35, .1, True)
        t.torno('piedra-oscura', 0, 0, [(3.32 * 1.414, 0), (3.28 * 1.414, .8), (3.12 * 1.414, .95)], 4, suave=False, arco=(PI / 4, PI / 4 + 2 * PI))
        y0 = 18.6
        for r, alto, aw in ((2.75, 5.2, 1.5), (2.05, 3.9, 1.15)):
            for i in range(4):
                with t.en(0, y0 + .35, 0, i * PI / 2):
                    with t.en(0, 0, r):
                        e = aw / 2 + .2
                        for s in (-1, 1):
                            x0, x1 = sorted((s * e, s * (r - .12)))
                            xm, ln = (x0 + x1) / 2, x1 - x0
                            # niche with a saint between the columns
                            h = alto * .4
                            t.caja('tezontle', xm - ln * .42, .15, 0, xm + ln * .42, .55, .2, .02)
                            t.barrido('rosa', [(xm + .27, .75), (xm + .27, .75 + h)] + [(xm + math.cos(q) * .27, .75 + h + math.sin(q) * .27) for q in (PI * k / 8 for k in range(1, 8))] + [(xm - .27, .75 + h), (xm - .27, .75)], [(0, 0), (0, .12), (.09, .12), (.09, 0)])
                            t.concha('rosa', xm, .75 + h, .02, .26, .1, 5)
                            with t.en(xm, .72, .12):
                                t.figura('cantera', h * .98, tipo='SANTO' if (i + (s > 0)) % 2 else 'APOSTOL')
                            t.follaje('rosa', x0 + .04, alto * .7, x1 - .04, alto * .84, .02, .05)
                            t.follaje('rosa', x0 + .04, .18, x1 - .04, .52, .2, .04)
                        t.cornisa('tezontle', -r - .1, r + .1, alto - .55, alto - .02, .42, 0, True)
                        t.follaje('rosa', -r + .2, alto - .88, r - .2, alto - .6, .02, .05)
                        with t.en(-aw / 2, 0, -.2):
                            t.baranda('herreria', aw, .5, .8, .16)
            y0 += .35 + alto + .4
        for i in range(8):
            q = (i + .5) * PI / 4
            with t.en(math.cos(q) * 1.62, y0, math.sin(q) * 1.62, q - PI / 2):
                t.caja('rosa', -.28, .5, 0, .28, 1.15, .1, .02) if i % 2 else None
    # open chapel: ribs, paving and the two leaning buttresses
    hc = 10.5
    with t.en(0, 0, 0):
        for x0, x1 in ((-55.2, -45.9), (-45.9, -36.9), (-36.9, -27.6)):
            a, b, z0, z1, y = x0 + .3, x1 - .3, 15.3, 24.6, 6.4
            for p, q in (((a, z0), (b, z1)), ((b, z0), (a, z1)), ((a, z1), (b, z1))):
                t.tubo('cantera', [(p[0] + (q[0] - p[0]) * k / 14, y + 3.4 * math.sin(PI * k / 14), p[1] + (q[1] - p[1]) * k / 14) for k in range(15)], .16, 6)
        for x in (-45.9, -36.9):
            t.columna('cantera', x, 19.5, .15, 6.4, .42, estrias=0)
    with t.muro((-27.4, 14.2), (-55.3, 13.9)):
        for x in (9.4, 18.5):
            for s in (-1, 1):
                t.columna('rosa', x + s * 1.0, .1, .001, 4.7, .2, lados=12)
        t.cornisa('piedra-oscura', 0, 27.9, 9.75, 10.05, .22)
    # side portal with Franciscan emblems
    with t.muro(P[1], P[0]):
        x = 44
        t.barrido('cantera', [(x + 1.9, 0), (x + 1.9, 5.4), (x, 7.6), (x - 1.9, 5.4), (x - 1.9, 0)], [(0, 0), (0, .3), (.2, .36), (.4, .3), (.4, 0)])
        with t.en(x, 5.2, .15):
            t.cruz('cantera', 1.5)
        t.bulto('cantera', x, 5.05, .15, .16, .18, .14, 8, 6)


@monumento('capilla-del-carmen', celda=1.4, marco_vidrio='herreria')
def _(t):
    C, O = 'crema', 'ocre'
    z0, z1, x0, x1 = -83.6, -74.6, 14, 38
    w = 9
    with t.muro((x0, z0), (x0, z1)):
        c = w / 2
        # plinth, string course and small arches under the gable
        t.moldura('cantera-gris', 0, w, [(.18, 0), (.18, .75), (.1, .85), (0, .9)])
        t.cornisa(C, 0, w, 4.42, 4.78, .28, 0, True)
        t.barrido(C, [(c + 2.9, 4.8), (c + 2.9, 6.1)] + [(c - 2.9 + 5.8 * math.cos(q), 6.1 + 4.6 * math.sin(q)) for q in (PI / 3 * k / 9 for k in range(1, 9))] + [(c, 9.95)] + [(c + 2.9 - 5.8 * math.cos(q), 6.1 + 4.6 * math.sin(q)) for q in (PI / 3 * k / 9 for k in range(8, 0, -1))] + [(c - 2.9, 6.1), (c - 2.9, 4.8)], [(0, 0), (0, .1), (.12, .16), (.3, .16), (.3, 0)])
        for s in (-1, 1):
            t.roseton(C, c + s * 1.75, 3.9, .02, .36, .12, 10)
            t.aro(C, c + s * 1.75, 3.9, 0, .38, .1, .08, 16)
        for x in (-1.8, -.9, 0, .9, 1.8):
            t.columna(C, c + x, .12, 4.8, 6.3, .09, lados=8)
        t.aro(C, c, 8.2, 0, .52, .24, .16, 24)
        for k in range(6):
            q = k * PI / 3
            t.tubo('herreria', [(c, 8.2, -.3), (c + math.cos(q) * .5, 8.2 + math.sin(q) * .5, -.3)], .02, 4)
        # raking cornice with little arches and crockets
        for s in (-1, 1):
            a, b = (c + s * (c + .3), 7.25), (c, 10.7)
            n = 13
            L = math.dist(a, b)
            for k in range(n):
                f = (k + .5) / n
                x, y = a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f
                t.caja(C, x - .07, y - .42, 0, x + .07, y - .12, .16, .015)
                if k % 2:
                    t.torno(C, x, .15, [(.07, y + .1), (.13, y + .22), (.03, y + .42), (0, y + .5)], 6)
            p = [(0, 0), (0, .34), (.2, .4), (.3, .4), (.3, -.4)]
            t.barrido(C, [a, b] if s > 0 else [b, a], [(-.2 + u, v) for u, v in p])
        t.caja(C, c - .42, 10.4, -.42, c + .42, 11.3, .42, .03, atras=True)
        t.caja(C, c - .55, 11.3, -.55, c + .55, 11.5, .55, .04, atras=True)
    with t.en(x0 + .1, 11.5, (z0 + z1) / 2, PI / 2):
        t.cruz('herreria', 1.5)
    # tower: corner strips, corbels, pinnacles and the stone spire
    with t.en(x0 + 1.8, 0, z1 + 1.5):
        s = 1.75
        for i in range(4):
            with t.en(0, 0, 0, i * PI / 2):
                with t.en(0, 0, s):
                    t.moldura('cantera-gris', -s, s, [(.18, 0), (.18, .75), (.1, .85), (0, .9)])
                    t.cornisa(C, -s, s, 4.42, 4.78, .28, 0, True)
                    t.cornisa(C, -s - .1, s + .1, 10.1, 10.75, .42, 0, True)
                    for x in (-1.7, 1.5):
                        t.caja(O, x, .9, 0, x + .2, 10.1, .06, .01)
                    for x in (-1.0, 0, 1.0):
                        t.columna(C, x * .98, .06, 11.2, 12.95, .08, lados=8)
                    for k in range(9):
                        x = -s + .2 + k * (2 * s - .4) / 8
                        t.caja(C, x - .06, 13.55, 0, x + .06, 14.1, .3, .015)
                    t.cornisa(C, -s - .15, s + .15, 14.05, 14.65, .45, 0, False)
        for a in (-1, 1):
            for b in (-1, 1):
                t.torno(C, a * 1.72, b * 1.72, [(.24, 14.6), (.2, 15.1), (.27, 15.2), (.12, 15.7), (.03, 16.4), (0, 16.6)], 8)
        # scales of the spire
        filas = 16
        for k in range(filas):
            f = k / filas
            r = 1.75 * (1 - f) + .02
            y = 14.6 + 6 * f
            for i in range(4):
                with t.en(0, y, 0, i * PI / 2):
                    n = max(1, round(2 * r / .38))
                    for j in range(n):
                        x = -r + (j + .5) * 2 * r / n
                        a = r / n * .94
                        t.quad('cantera-gris', (x - a, 0, r + .07), (x + a, 0, r + .07), (x + a * .8, .36, r - .08), (x - a * .8, .36, r - .08))
                        t.quad('cantera-gris', (x - a, 0, r - .02), (x + a, 0, r - .02), (x + a, 0, r + .07), (x - a, 0, r + .07))
    for z, s in ((z0, -1), (z1, 1)):
        a, b = ((x1, z0), (x0, z0)) if s < 0 else ((x0, z1), (x1, z1))
        with t.muro(a, b):
            for k in range(5):
                x = 24 * k / 4
                x = min(max(x, .35), 23.65)
                t.caja(O, x - .35, 0, 0, x + .35, 6.2, .55, .03)
                t.quad(C, (x - .4, 6.2, .6), (x + .4, 6.2, .6), (x + .4, 6.9, 0), (x - .4, 6.9, 0))
            t.cornisa(C, 0, 24, 6.95, 7.35, .3)


@monumento('parroquia-de-guadalupe', estrias=14, capitel='corintio', nervios='rojo', celda=1.5)
def _(t):
    C = 'cantera'
    with t.en(0, 0, 0, -.131):
        A, B, w = (19.5, 6.5), (19.5, -6.6), 13.1
        c = w / 2
        with t.muro(A, B):
            # medallion with the Virgin, inside a wreath
            t.aro(C, c, 8.45, .02, .92, .3, .22, 28, 1.25)
            for k in range(22):
                q = 2 * PI * k / 22
                t.bulto(C, c + math.cos(q) * 1.12, 8.45 + math.sin(q) * 1.46, .22, .15, .15, .1, 6, 4)
            for k in range(20):
                q = 2 * PI * k / 20
                t.tri('dorado', (c + math.cos(q - .07) * .45, 8.45 + math.sin(q - .07) * .72, -.3), (c + math.cos(q + .07) * .45, 8.45 + math.sin(q + .07) * .72, -.3), (c + math.cos(q) * .74, 8.45 + math.sin(q) * 1.06, -.26))
            with t.en(c, 7.62, -.2):
                t.figura(C, 1.6, tipo='VIRGEN')
            # carved door surround
            for k in range(19):
                q = PI * (k + .5) / 19
                t.roseton(C, c + math.cos(q) * 1.68, 4.1 + math.sin(q) * 1.68, .36, .15, .06, 6)
            t.follaje(C, c - 2.05, 5.05, c - 1.2, 5.75, .02, .08)
            t.follaje(C, c + 1.2, 5.05, c + 2.05, 5.75, .02, .08)
            t.follaje(C, c - 4.6, 6.32, c + 4.6, 6.6, .3, .06)
            t.follaje(C, c - 4.6, 9.3, c + 4.6, 9.58, .02, .06)
            for s in (-1, 1):
                x = c + s * 3.35
                for y in (1.35, 7.0):
                    t.torno(C, x, .05, [(0, y - .15), (.2, y + .05), (.42, y + .4), (.45, y + .5)], 12, arco=(0, PI))
                    t.follaje(C, x - .42, y - .75, x + .42, y - .2, .02, .07)
                t.follaje(C, x - .5, 4.7, x + .5, 5.5, .02, .08)
                t.follaje(C, min(c + s * 1.1, c + s * 2.2), 10.3, max(c + s * 1.1, c + s * 2.2), 12.2, .02, .08)
            # saints that stand on the columns
            for k in (-2.35, 2.35):
                with t.en(c + k, 1.5, .95):
                    t.figura(C, 1.75, tipo='APOSTOL')
                with t.en(c + k, 10.0, .35):
                    t.figura(C, 1.35, tipo='SANTO')
            t.cornisa(C, c - 4.75, c + 4.75, 5.85, 6.35, .85, 0, True)
            t.cornisa(C, c - 4.75, c + 4.75, 9.55, 10.05, .7, 0, True)
            r = 4.7
            t.barrido(C, [(c + math.cos(q) * r, 9.3 + math.sin(q) * r) for q in (PI * k / 30 for k in range(31))], [(-.55, 0), (-.55, .2), (-.3, .3), (-.25, .45), (.1, .55), (.2, .55), (.2, 0)])
            # red walls at the sides
            for x0, x1 in ((-.1, c - 5.1), (c + 5.1, 13.1)):
                t.cornisa('rojo', x0, x1, 13.15, 13.65, .3)
        with t.muro((19.22, 6.6), (19.22, 3.4)):
            t.reloj(1.6, 14.9, .02, .85, 'rojo')
            t.cornisa('cantera', -.1, 3.3, 16.4, 16.95, .3)
        # yellow belfry with white trim
        with t.muro((18.8, 2.7), (18.8, -2.7)):
            S = [(5.4, 13.4), (5.4, 16.6), (4.2, 17.2), (3.4, 18), (2.7, 18.5), (2, 18), (1.2, 17.2), (0, 16.6), (0, 13.4)]
            t.barrido('blanco', S, [(-.16, 0), (-.16, .1), (.06, .16), (.1, .16), (.1, -.8)])
            for x, y in ((.95, 14.2), (2.7, 14.6), (4.45, 14.2)):
                t.barrido('blanco', [(x + .56, y)] + [(x + math.cos(q) * .56, y + 1.47 + math.sin(q) * .56) for q in (PI * k / 12 for k in range(13))] + [(x - .56, y)], [(0, 0), (0, .1), (.12, .1), (.12, 0)])
            t.aro('blanco', 2.7, 17.55, 0, .3, .1, .08, 16)
            for x, y in ((0, 16.65), (5.4, 16.65), (1.3, 17.25), (4.1, 17.25)):
                t.torno('blanco', x, -.4, [(.12, y), (.2, y + .15), (.06, y + .3), (.17, y + .5), (0, y + .75)], 8)
            t.cornisa('blanco', -.1, 5.5, 13.35, 13.6, .2)
        # buttresses and spouts of the old stone body
        P = [(-19, -6.4), (-14, -6.4), (-14, -10.6), (-2.6, -10.6), (-2.6, -6.4), (18.4, -6.4), (18.4, 6.3), (-2.6, 6.3), (-2.6, 10.6), (-14, 10.6), (-14, 6.3), (-19, 6.3)]
        esquinas(t, P, 12.2, solo=(0, 2, 3, 8, 9, 11))
        for i in (4, 6):
            gargolas(t, P[i + 1], P[i], 11.4, 4)
        with t.en(-8.3, 0, 0):
            for y0, y1, f in ((15.55, 16.1, .4),):
                t.torno('blanco', 0, 0, [(5.75 + s, y) for s, y in t.cima(f, y0, y1)], 32)
            for i in range(8):
                q = (i + .5) * PI / 4
                t.columna('blanco', math.cos(q) * .95, math.sin(q) * .95, 20.9, 22.7, .1, estrias=0, capitel='toscano', lados=8)


@monumento('palacio-de-gobierno', sencillo=True, celda=3.2, clavos=False)
def _(t):
    P = [(-23.2, -33.1), (13.8, -37.5), (23.2, 33), (-15, 37.5)]
    C = 'cantera'
    a, b = P[2], P[1]
    L = math.dist(a, b)
    c = L / 2
    with t.muro(a, b):
        # state coat of arms and the motto that is read on it
        t.barrido('cantera', [(c + 1.1, 9.95), (c + 1.1, 12.7), (c - 1.1, 12.7), (c - 1.1, 9.95)], [(-.12, .2), (-.12, .4), (.1, .46), (.22, .4), (.22, 0)], True)
        for x in (-1, 1):
            t.tubo('verde', [(c + x * .5, 10.75, .3), (c + x * .38, 11.4, .32), (c + x * .5, 11.9, .3)], .05, 5)
        t.tubo('verde', [(c, 10.7, .36), (c, 12.0, .36)], .06, 5)
        for k in range(4):
            for s in (-1, 1):
                t.tubo('verde', [(c, 10.9 + k * .26, .36), (c + s * .24, 11.08 + k * .26, .38), (c + s * .34, 10.96 + k * .26, .38)], .035, 4)
        t.roseton('amarillo', c, 12.28, .3, .2, .06, 8)
        t.follaje(C, c - 3.9, 15.0, c - 1.4, 16.2, 0, .1)
        t.follaje(C, c + 1.4, 15.0, c + 3.9, 16.2, 0, .1)
        S = [(c + 4.2, 14.8), (c + 3.2, 15.2), (c + 2.6, 16.6), (c + 1.9, 17.3), (c + 1.2, 18.5), (c, 19), (c - 1.2, 18.5), (c - 1.9, 17.3), (c - 2.6, 16.6), (c - 3.2, 15.2), (c - 4.2, 14.8)]
        t.barrido(C, S, [(-.2, 0), (-.2, .16), (.02, .3), (.14, .3), (.14, -1)])
        for x, y in ((c - 4.1, 14.9), (c + 4.1, 14.9), (c - 2.7, 16.7), (c + 2.7, 16.7)):
            t.torno(C, x, -.4, [(.24, y), (.24, y + .3), (.14, y + .4), (.3, y + .75), (.12, y + 1.05), (0, y + 1.35)], 10)
    # roof balustrade and lanterns of the arcade
    for i in range(4):
        a, b = P[(i + 1) % 4], P[i]
        L = math.dist(a, b)
        n = round(L / 4.7)
        with t.muro(a, b):
            for k in range(n):
                x0, x1 = k * L / n + .34, (k + 1) * L / n - .34
                m = 9
                for j in range(m):
                    x = x0 + (x1 - x0) * (j + .5) / m
                    t.torno(C, x, -.12, [(.07, 14.1), (.05, 14.2), (.1, 14.36), (.05, 14.55), (.07, 14.62)], 5)
                t.caja(C, x0 - .1, 14.62, -.24, x1 + .1, 14.76, .02, .02, atras=True)
                x = (x0 + x1) / 2
                if k % 2 == 0:
                    t.tubo('herreria', [(x, 4.75, -1), (x, 3.75, -1)], .015, 4)
                    t.torno('herreria', x, -1, [(.05, 3.05), (.16, 3.2), (.2, 3.65), (.04, 3.85)], 6, suave=False)
                # stone vault ribs seen through the arches
                t.caja('cantera', k * L / n - .3, 0, -2.6, k * L / n + .3, 4.9, -2.3) if 0 < k else None
    with t.en((P[1][0] + P[2][0]) / 2 - 8, 14, (P[1][1] + P[2][1]) / 2):
        t.tubo('herreria', [(0, 0, 0), (0, 5.5, 0)], .05, 6)
        t.bulto('dorado', 0, 5.6, 0, .12, .12, .12)
        for k, p in enumerate(('verde', 'blanco', 'rojo')):
            for s in (1, -1):
                q = [(k * .65, 4.1, .06 * math.sin(k)), ((k + 1) * .65, 4.0, .06 * math.sin(k + 1)), ((k + 1) * .65, 5.3, .06 * math.sin(k + 1)), (k * .65, 5.4, .06 * math.sin(k))]
                t.quad(p, *(q if s > 0 else q[::-1]))


@monumento('teatro-ocampo', celda=1.6)
def _(t):
    C = 'cantera'
    t.cambiar('dorado')
    a, b = (31.4, 8), (29.6, -9.5)
    L = math.dist(a, b)
    with t.muro(a, b):
        t.texto('dorado', 'Teatro', L * .375, 5.6, .24, .85, .1)
        t.texto('dorado', 'Ocampo', L * .625, 5.6, .24, .85, .1)
        t.cornisa(C, 0, L, 10.75, 11.25, .5, .2, True)
        t.moldura('cantera-gris', 0, L, [(.2, 0), (.2, .7), (.17, .78)])
        for k in range(4):
            u = (k + .5) * L / 4
            # half open shutters behind the balcony
            for s in (-1, 1):
                x0, x1 = sorted((u + s * .62, u + s * 1.18))
                t.caja('piedra-oscura', x0, 6.65, -.36, x1, 9.0, -.28)
                for j in range(15):
                    t.caja('cantera-gris', x0 + .05, 6.75 + j * .15, -.3, x1 - .05, 6.82 + j * .15, -.25)
            # scrolls in the gate
            for r in (.3, .62, .95, 1.25):
                t.barrido('herreria', [(u + math.cos(q) * r, 3.35 + math.sin(q) * r) for q in (PI * i / 14 for i in range(15))], [(0, -.4), (0, -.36), (.05, -.36), (.05, -.4)])
            for j in range(-7, 8):
                t.barra('herreria', u + j * .19, .3, 3.35, -.36, .016)
            for j in range(9):
                q = PI * (j + .5) / 9
                t.tubo('herreria', [(u + math.cos(q) * .3, 3.35 + math.sin(q) * .3, -.37), (u + math.cos(q) * 1.45, 3.35 + math.sin(q) * 1.45, -.37)], .015, 4)
            t.caja('cantera-gris', u - 1.9, 0, 0, u + 1.9, .15, .9, .02)
            t.caja('cantera-gris', u - 1.75, .15, 0, u + 1.75, .3, .5, .02)


@monumento('kiosco-jardin-juarez', celda=.8)
def _(t):
    N, H = 8, 'herreria'
    oct_ = lambda r: [(r * math.cos(i * PI / 4 + PI / 8), r * math.sin(i * PI / 4 + PI / 8)) for i in range(N)]
    D, R0 = oct_(4.85), oct_(6)
    for i in range(N):
        a, b = D[i], D[(i + 1) % N]
        L = math.dist(a, b)
        with t.muro(b, a):
            # lace of cast iron between the posts
            for s in (0, 1):
                k = -1 if s else 1
                x0 = L if s else 0
                for r in (.35, .62, .95):
                    pts = [(x0 + k * (r - r * math.cos(q)) * 1.25, 7.15 - r * (1 - math.sin(q)), 0) for q in (PI / 2 * j / 8 for j in range(9))]
                    t.tubo(H, pts, .022, 4)
                for r, x, y in ((.13, .3, 6.9), (.1, .62, 7.0), (.09, .2, 6.5)):
                    t.barrido(H, [(x0 + k * x + math.cos(q) * r, y + math.sin(q) * r) for q in (2 * PI * j / 12 for j in range(12))], [(0, -.012), (0, .012), (.03, .012), (.03, -.012)], True)
            for k in (.2, .5, .8):
                for s in (.03, -.03):
                    with t.en(L * k, 3.55, s, 0 if s > 0 else PI):
                        t.roseton('blanco', 0, 0, 0, .19, .03, 6)
            for j in range(12):
                x = L * (j + .5) / 12
                t.barrido(H, [(x + math.cos(q) * .11, 7.02 + math.sin(q) * .11) for q in (-PI * m / 8 for m in range(9))], [(0, -.01), (0, .01), (-.025, .01), (-.025, -.01)])
        # stands: counter, awning with its scallops, fruit
        with t.muro(oct_(5)[(i + 1) % N], oct_(5)[i]):
            L5 = math.dist(oct_(5)[0], oct_(5)[1])
            if i % 4:
                t.caja('madera', L5 / 2 - 1.4, .85, 0, L5 / 2 + 1.4, .95, .45, .02)
                for j in range(9):
                    x = L5 / 2 - 1.2 + j * .3
                    p = ('amarillo', 'rojo', 'verde')[(i + j) % 3]
                    t.bulto(p, x, 1.03, .22, .1, .09, .1, 6, 4)
                    t.bulto(p, x + .12, 1.02, .34, .08, .08, .08, 6, 4)
            for x in (0, L5):
                t.caja('cantera', x - .2, 0, -.1, x + .2, 2.9, .1, .03)
        # eaves: crest and pendants
        a, b = R0[i], R0[(i + 1) % N]
        L = math.dist(a, b)
        with t.muro(b, a):
            t.cornisa(H, 0, L, 7.15, 7.45, .16, .05, False)
            for j in range(16):
                x = L * (j + .5) / 16
                t.torno(H, x, .02, [(0, 6.92), (.04, 7.0), (.02, 7.1), (.05, 7.16)], 5)
                t.tri('blanco', (x - .1, 7.42, .05), (x + .1, 7.42, .05), (x, 7.72, .05))
                t.tri('blanco', (x + .1, 7.42, .04), (x - .1, 7.42, .04), (x, 7.72, .04))
    # seams of the roof and of the little onion dome
    for i in range(24):
        q = PI / 8 + i * PI / 12
        c = math.cos(PI / 8) / math.cos(((i % 3) - (0 if i % 3 == 0 else 1.5)) * PI / 12) if i % 3 else 1
        r = 6 * c
        t.tubo('herreria', [(math.cos(q) * r, 7.46, math.sin(q) * r), (math.cos(q) * 1.36 * c, 8.54, math.sin(q) * 1.36 * c)], .025, 4)
    for i in range(12):
        q = i * PI / 6
        t.tubo('herreria', [(math.cos(q) * r, y, math.sin(q) * r) for r, y in ((1.1, 9.3), (1.3, 9.65), (1.24, 10.1), (.87, 10.6), (.36, 10.92), (.13, 11.1))], .025, 4)
    for i in range(3):
        with t.en(0, 3.15, 0, i * 2 * PI / 3 + .4):
            t.torno('madera', 0, 2.0, [(.2, .42), (.2, .47), (0, .47)], 10)
            for q in range(4):
                t.tubo('herreria', [(math.cos(q * PI / 2) * .2, 0, 2 + math.sin(q * PI / 2) * .2), (0, .42, 2)], .012, 4)


@monumento('jardin-borda-casa', celda=1.6, marco_vidrio='madera')
def _(t):
    with t.en(56.8, 0, 15.2, -.1):
        x, z = 5, 5
        for a, b in zip(rect(-x, -z, x, z), rect(-x, -z, x, z)[1:] + [(-x, -z)]):
            for k in range(4):
                cx, cz = a[0] + (b[0] - a[0]) * k / 4, a[1] + (b[1] - a[1]) * k / 4
                with t.en(cx, 0, cz):
                    for y0, y1, s in ((0, .5, .4), (.5, .62, .36), (3.95, 4.08, .36), (4.4, 4.55, .38), (4.55, 4.75, .46)):
                        t.caja('blanco', -s, y0, -s, s, y1, s, .02, atras=True)
        # rafters
        for i in range(4):
            with t.en(0, 0, 0, i * PI / 2):
                for k in range(26):
                    u = -9 + k * .72
                    if abs(u) < 5:
                        t.quad('madera', (u - .05, 4.45, 4.5), (u + .05, 4.45, 4.5), (u + .05, 6.5, 8.4), (u - .05, 6.5, 8.4))
        # fountain in the middle and pots around the courtyard
        t.torno('azul', 0, 0, [(2.25, 0), (2.25, .74)], 32)
        t.torno('blanco', 0, 0, [(2.32, .74), (2.36, .82), (2.3, .88), (1.86, .88), (1.84, .74)], 32)
        t.torno('agua', 0, 0, [(1.86, .7), (0, .71)], 32)
        t.torno('cantera', 0, 0, [(.42, .5), (.45, .7), (.2, .9), (.16, 1.4), (.3, 1.55), (.85, 1.72), (.92, 1.84), (.8, 1.84), (.12, 1.74), (.1, 2.1), (.16, 2.2), (0, 2.35)], 20)
        for k in range(10):
            q = k * PI / 5
            t.tubo('agua', [(math.cos(q) * r, y, math.sin(q) * r) for r, y in ((.88, 1.82), (1.05, 1.75), (1.2, 1.4), (1.3, .65))], .018, 4)
        for i in range(4):
            with t.en(0, 0, 0, i * PI / 2):
                for u in (-3.6, -1.2, 1.2, 3.6):
                    t.maceta(u, 4.1, .3)
                    t.bulto('verde', u, .85, 4.1, .4, .42, .4, 8, 5)
                    t.bulto('rosa', u + .2, 1.05, 4.25, .1, .1, .1, 5, 3)


@monumento('jardin-borda-fuente-magna', nervios='blanco', celda=1.0)
def _(t):
    with t.en(0, 0, 0, 1.34):
        n, l, r = 44, 7.5, 9.3
        pts = []
        for i in range(n):
            q = -PI / 2 + PI * i / (n - 1)
            pts.append((l + r * math.cos(q), r * math.sin(q), q))
        pts += [(-x, -z, q + PI) for x, z, q in pts]
        for x, z, q in pts[::4]:
            t.torno('blanco', x, z, [(.3, .95), (.3, 1.2), (.16, 1.3), (.12, 1.45), (.34, 1.75), (.38, 1.9), (.3, 1.9), (0, 1.82)], 12)
            t.bulto('verde', x, 2.0, z, .3, .24, .3, 7, 4)
        borde = [(x, .97, z) for x, z, q in pts]
        t.tubo('blanco', borde, .1, 6, cerrado=True)
        # jets
        for x, z, q in pts[2::8]:
            a, b = x * .86, z * .86
            t.tubo('agua', [(a + (0 - a) * k * .35, .7 + 1.9 * math.sin(PI * k) , b + (0 - b) * k * .35) for k in (j / 10 for j in range(11))], .03, 4)
        for x in (-9, -4.5, 4.5, 9):
            t.tubo('agua', [(x, .7, 0), (x, 2.6, 0)], .05, 5, .02)
    for i in range(4):
        with t.en(0, 0, 0, i * PI / 2):
            with t.en(0, 0, 1.2):
                t.caja('blanco', -1.0, .3, 0, 1.0, .9, .05, .02)
                t.cornisa('blanco', -1.2, 1.2, .95, 1.12, .12)
            with t.en(0, 0, 1.15):
                t.cornisa('blanco', -1.15, 1.15, 2.9, 3.22, .18, 0, True)
                t.barrido('blanco', [(math.cos(q) * .62, 2.35 + math.sin(q) * .5) for q in (PI * k / 14 for k in range(15))], [(0, -.35), (0, -.2), (.12, -.2), (.12, -.35)])
        t.torno('blanco', .98 * (1 if i in (0, 1) else -1), .98 * (1 if i in (0, 3) else -1), [(.12, 3.2), (.18, 3.35), (.06, 3.5), (.12, 3.65), (0, 3.85)], 8)


@monumento('jardin-borda-pabellon', celda=1.0)
def _(t):
    with t.en(-43.5, 0, -45, 1.05):
        X, Z = 5.6, 2.6
        for a, b, L in (((-X, Z), (X, Z), 2 * X), ((X, -Z), (-X, -Z), 2 * X), ((X, Z), (X, -Z), 2 * Z), ((-X, -Z), (-X, Z), 2 * Z)):
            with t.muro(a, b):
                t.cornisa('blanco', 0, L, 3.4, 3.68, .2)
                n = 3 if L > 6 else 1
                for k in range(n + 1):
                    x = L * k / n
                    x0, x1 = max(0, x - (L / n - 2.7) / 2), min(L, x + (L / n - 2.7) / 2)
                    t.moldura('blanco', x0, x1, [(.08, 0), (.08, .55), (.03, .62)])
                    t.moldura('blanco', x0, x1, [(0, 1.62), (.05, 1.66), (.09, 1.76), (.09, 1.82)])
                for k in range(round(L / .5)):
                    t.caja('madera', (k + .5) * .5 - .04, 3.55, 0, (k + .5) * .5 + .04, 3.66, .48)
                for k in range(n):
                    if a[1] > 0 and n == 3 or n == 1:
                        with t.en((k + .5) * L / n - 1.35, 0, -.3):
                            t.baranda('herreria', 2.7, .25, .85, .2)
        t.tubo('teja', [(-X + 1.9, 5.26, 0), (X - 1.9, 5.26, 0)], .14, 6)


@monumento('monumento-carlos-pacheco', celda=.6)
def _(t):
    B = 'blanco'
    for i in range(4):
        with t.en(0, 0, 0, i * PI / 2):
            for y0, y1, r, f in ((1.6, 1.78, .95, .14), (3.15, 3.5, .95, .26), (4.95, 5.3, .75, .24)):
                with t.en(0, 0, r):
                    t.cornisa(B, -r, r, y0, y1, f, 0, y1 - y0 > .3)
            with t.en(0, 0, .95):
                t.barrido(B, [(.66, 1.95), (.66, 2.95), (-.66, 2.95), (-.66, 1.95)], [(0, 0), (0, .04), (.08, .04), (.08, 0)], True)
            with t.en(0, 0, .75):
                t.follaje(B, -.5, 4.4, .5, 4.85, 0, .05)
                t.barrido(B, [(.55, 3.7), (.55, 4.3), (-.55, 4.3), (-.55, 3.7)], [(0, 0), (0, .03), (.06, .03), (.06, 0)], True)
            t.torno('herreria', 2.2, 2.2, [(.1, .5), (.08, .7), (.06, 1.35), (.1, 1.45), (.05, 1.6), (0, 1.75)], 8)
    with t.en(0, 0, 0, PI / 2):
        with t.en(0, 0, .95):
            t.texto('bronce', 'CARLOS PACHECO', 0, 2.38, .01, .17, .03)


@monumento('monumento-a-morelos', celda=.6)
def _(t):
    S = 'piedra-oscura'
    with t.en(0, 0, 0, PI / 2):
        # headscarf, sash, sword and the hem of the coat
        with t.en(0, 1.5, 0):
            t.torno(S, 0, 0, [(.205, 3.7), (.235, 3.74), (.24, 3.82), (.2, 3.93), (.1, 4.0), (0, 4.02)], 18)
            t.tubo(S, [(-.08, 3.72, -.24), (-.16, 3.5, -.34), (-.13, 3.25, -.36)], .06, 6, .03)
            t.tubo(S, [(-.4, 2.16, .1), (-.2, 2.12, .31), (.12, 2.08, .34), (.3, 1.75, .36), (.32, 1.4, .4)], .05, 6)
            t.tubo('bronce', [(.55, 2.0, .05), (.72, 1.0, -.15), (.76, .35, -.35)], .04, 6, .02)
        for i in range(4):
            with t.en(0, 0, 0, i * PI / 2):
                with t.en(0, 0, 1.6):
                    t.moldura('cantera-gris', -1.6, 1.6, [(0, .38), (.06, .42), (.06, .5)])
        with t.en(0, 0, 1.06):
            t.texto('bronce', 'MORELOS', 0, .85, 0, .34, .05)


@monumento('parroquia-el-calvario', celda=1.7)
def _(t):
    S, C = 'mamposteria', 'cantera-gris'
    X, Z = 23.3, 10.2
    with t.en(0, 0, 0, -.136):
        A, B, w = (-X - .6, -Z + 1.6), (-X - .6, Z - 1.6), 2 * Z - 3.2
        with t.muro(A, B):
            c = w / 2
            # receding pointed arches of the door
            for k in range(4):
                a = 2.05 + k * .2
                H, y = 2 * a * .866, 6.4 - 4 * .866
                pts = [(c + a, 0), (c + a, y)] + [(c - a + 2 * a * math.cos(q), y + 2 * a * math.sin(q)) for q in (PI / 3 * j / 9 for j in range(1, 10))] + [(c + a - 2 * a * math.cos(q), y + 2 * a * math.sin(q)) for q in (PI / 3 * j / 9 for j in range(8, 0, -1))] + [(c - a, y), (c - a, 0)]
                t.barrido('cantera' if k % 2 else C, pts, [(0, 0), (.02, .1 + k * .07), (.1, .16 + k * .07), (.18, .1 + k * .07), (.2, 0)])
            # tracery of the rose window
            cy = 11.1
            for k in range(8):
                q = k * PI / 4
                t.tubo('cantera', [(c + math.cos(q) * .35, cy + math.sin(q) * .35, -.2), (c + math.cos(q) * 1.0, cy + math.sin(q) * 1.0, -.2)], .05, 5)
                q += PI / 8
                t.barrido('cantera', [(c + math.cos(q) * 1.25 + math.cos(p) * .34, cy + math.sin(q) * 1.25 + math.sin(p) * .34) for p in (2 * PI * j / 14 for j in range(14))], [(0, -.24), (0, -.12), (.09, -.12), (.09, -.24)], True)
            t.aro('cantera', c, cy, -.2, .28, .1, .1, 16)
            t.aro('cantera', c, cy, 0, 1.72, .5, .26, 36)
            for k in range(9):
                x = 1.4 + k * (w - 2.8) / 8
                t.caja(C, x - .12, 7.62, 0, x + .12, 8.0, .22, .02)
            t.cornisa(C, 0, w, 7.95, 8.4, .4, 0, True)
        for s in (0, 1):
            a, b = ((X, -Z), (-X, -Z)) if not s else ((-X, Z), (X, Z))
            with t.muro(a, b):
                t.cornisa(C, 0, 2 * X, 11.1, 11.55, .35)
                t.moldura(C, 0, 2 * X, [(.14, 0), (.14, .9), (.02, 1.02)])
                n, paso = 8, 2 * X / 8
                for i in range(n):
                    x = (i + .5) * paso
                    r = paso / 2 - .05
                    t.barrido('blanco', [(x + r * math.cos(q), 11.5 + 2.6 * math.sin(q)) for q in (PI * j / 18 for j in range(19))], [(-.22, 0), (-.22, .1), (.04, .16), (.1, .16), (.1, -.2)])
                    # stone mullion with its pointed twins
                    t.caja(C, x - .05, 4.2, -.48, x + .05, 7.6, -.3)
                    t.tubo(C, [(x - .7, 7.3, -.4), (x - .35, 8.0, -.4), (x, 7.3, -.4), (x + .35, 8.0, -.4), (x + .7, 7.3, -.4)], .05, 5)
        # towers: slender corner shafts, crockets on the spires, gablets
        for z, r, h1, h2, h3 in ((Z - 1.4, 1.95, 14.2, 18, 27), (-Z + 1.4, 1.55, 13.8, 16.8, 24.5)):
            with t.en(-X - .1, 0, z):
                g, s = h2 - h1, r - .25
                for i in range(4):
                    with t.en(0, 0, 0, i * PI / 2):
                        with t.en(0, 0, r):
                            for x in (-r + .12, r - .12):
                                t.caja(C, x - .16, 0, 0, x + .16, h1, .07, .02)
                            t.cornisa(C, -r, r, h1 - .12, h1 + .32, .32, 0, True)
                            t.cornisa(C, -r, r, 7.95, 8.4, .3, 0, True)
                        with t.en(0, h1 + .3, s):
                            t.barrido(C, [(s, g), (0, g + 1.5), (-s, g)], [(-.05, 0), (-.05, .1), (.1, .16), (.18, .16), (.18, 0)])
                            t.torno(C, 0, .05, [(.08, g + 1.45), (.16, g + 1.65), (.05, g + 1.85), (0, g + 2.1)], 7)
                            for k in range(1, 4):
                                for m in (-1, 1):
                                    t.bulto(C, m * s * (1 - k / 4), g + 1.5 * k / 4 + .18, .08, .09, .12, .09, 5, 3)
                for i in range(8):
                    q = i * PI / 4 + PI / 8
                    p = lambda f: ((s * .98 + (s * .5 - s * .98) * min(1, f * 2)) if f < .5 else s * .5 + (.05 - s * .5) * (f * 2 - 1), h2 + .2 + (h3 - h2 - .2) * f)
                    t.tubo(C, [(math.cos(q) * p(f)[0], p(f)[1], math.sin(q) * p(f)[0]) for f in (0, .25, .5, .75, .98)], .07, 5, .03)
                    for k in range(1, 9):
                        a, y = p(k / 9)
                        t.bulto(C, math.cos(q) * (a + .07), y, math.sin(q) * (a + .07), .08, .11, .08, 5, 3)
        # ridge finials
        for i in range(9):
            for z in (-Z, Z):
                x = -X + i * 2 * X / 8
                t.torno(C, x, z, [(.22, 11.5), (.2, 12.3), (.28, 12.4), (.1, 12.9), (0, 13.3)], 7)


@monumento('chapitel-del-calvario', nervios='rosa', celda=1.0)
def _(t):
    S, r, H = 'cantera-gris', 3.3, 8.6
    with t.en(0, 0, 0, -.136):
        for i in range(4):
            with t.en(0, 0, 0, i * PI / 2):
                with t.en(0, 0, r):
                    t.cornisa(S, -r, r, H - .4, H + .02, .45, 0, True)
                    t.cornisa(S, -r, r, 6.95, 7.25, .28, 0)
                    for s in (-1, 1):
                        x0, x1 = sorted((s * 2.0, s * 3.2))
                        t.pilastra(S, x0 + .1, x1 - .1, .7, 6.95, .12)
                    # Spanish tiles with the date panel over each arch
                    t.barrido('rosa', [(.8, 7.35), (.8, 8.1), (-.8, 8.1), (-.8, 7.35)], [(0, .1), (0, .18), (.09, .18), (.09, 0)], True)
                    t.roseton('rosa', 0, 7.72, .1, .3, .08, 8)
        with t.en(0, 1.8, 0):
            # rays around the Virgin
            for k in range(26):
                q = 2 * PI * k / 26
                a = .75 if k % 2 else .95
                P = lambda u, d: (math.cos(u) * d * .62, 1.15 + math.sin(u) * d * 1.3, -.1)
                t.tri('dorado', P(q - .06, .55), P(q + .06, .55), P(q, a + .1))
                t.tri('dorado', P(q + .06, .55), P(q - .06, .55), P(q, a + .1))
            t.torno('dorado', 0, 0, [(.2, 2.2), (.24, 2.34), (.2, 2.34)], 12)
        for x in (-.8, .8):
            t.torno('cantera', x, .7, [(.12, .4), (.2, .7), (.16, .95), (.2, 1.0), (0, .98)], 10)
            for k in range(5):
                q = k * 1.256
                t.bulto('rosa' if k % 2 else 'blanco', x + math.cos(q) * .13, 1.12, .7 + math.sin(q) * .13, .1, .1, .1, 5, 3)
        t.torno(S, 0, 0, [(1.9, 0), (1.9, .14), (1.6, .14), (1.6, .28), (1.2, .28)], 8, suave=False)


@monumento('teopanzolco', celda=2.4)
def _(t):
    S, D = 'mamposteria', 'piedra-oscura'
    az = t.azar

    def hilada(a, b, y, paso=.75, panel=D, h=.28, w=.45):
        """row of loose squared stones along an edge"""
        L = math.dist(a, b)
        n = max(1, int(L / paso))
        g = math.atan2(b[1] - a[1], b[0] - a[0])
        for i in range(n):
            if az.random() < .12:
                continue
            f = (i + .5) / n
            with t.en(a[0] + (b[0] - a[0]) * f + az.uniform(-.06, .06), y - .06, a[1] + (b[1] - a[1]) * f + az.uniform(-.06, .06), g + az.uniform(-.12, .12)):
                u, q = paso * az.uniform(.36, .47), h * az.uniform(.7, 1.2)
                t.caja(panel if az.random() < .8 else 'mamposteria', -u, 0, -w / 2, u, q, w / 2, .05, atras=True, abajo=False)

    def anillo(R, y, **k):
        for i in range(4):
            hilada(R[i], R[(i + 1) % 4], y, **k)
    anillo(rect(-9.4, -21.4, 15.7, 21.4), 6.2)
    anillo(rect(-6.9, -18.7, 13.5, 18.7), 6.2, paso=.9)
    anillo(rect(-4.5, -13.8, 9.3, 13.8), 7.2)
    # courses that stand out on the slopes
    for k in range(1, 7):
        f = k / 7
        r = 3.4 * f
        anillo(rect(-13 + r - .05, -25 + r - .05, 19.3 - r + .05, 25 - r + .05), 6.2 * f - .1, paso=1.5, h=.2, w=.3, panel=S)
    # worn walls of the twin temples
    for z in (-7, 7):
        for (a, b, y) in (((-3.6, z - 5.15), (8.6, z - 5.15), 8.9), ((-3.6, z + 5.15), (8.6, z + 5.15), 9.1), ((8.15, z - 4.7), (8.15, z + 4.7), 9.4), ((2, z - 4.7), (2, z - 1.3), 8.6), ((2, z + 1.3), (2, z + 4.7), 8.7)):
            hilada(a, b, y, .6, S, .3, .7)
        for k in range(6):
            with t.en(az.uniform(-2, 7), 7.2, z + az.uniform(-4, 4), az.uniform(0, 3)):
                t.caja(D, -.25, 0, -.2, .25, .22, .2, .06, atras=True, abajo=False)
    for s in (-1, 1):
        a, b = (-14, -2.2) if s < 0 else (2.2, 14)
        for z in (a - .65, b + .65):
            # squared top blocks of the ramps
            with t.en(-10.2, 5.75, z):
                t.caja(D, -.9, 0, -.7, .7, 1.05, .7, .05, atras=True)
            for k in range(8):
                f = (k + .5) / 8
                with t.en(-19.6 + 10 * f, .42 + 6.2 * f, z):
                    t.caja('cantera-gris', -.4, 0, -.6, .4, .14, .6, .04, atras=True)
    for R, y in ((rect(-53.2, 25.8, -26.8, 34.7), 2.4), (rect(-45.1, 35.9, -34.9, 40.6), 1.4), (rect(-50, 26.5, -30, 33), 3.3), (rect(49.8, -11.7, 67.2, 6.7), 1.8), (rect(53, -9, 65, 4.5), 3.1), (rect(51.4, -19.6, 59.1, 11.1), 1.2)):
        anillo(R, y, paso=.85, h=.22)
    for x, z, r, red in ((-73.5, -38.5, 5.2, 1), (-73, -26, 5, 0), (-73.5, -13, 4.5, 0), (-72.8, 0, 4.5, 0), (-73.4, 17.5, 4.5, 0), (-73, -58, 8.2, 1)):
        if red:
            n = round(2 * PI * r / .85)
            for i in range(n):
                q = 2 * PI * i / n
                hilada((x + math.cos(q) * (r - .5), z + math.sin(q) * (r - .5)), (x + math.cos(q + 2 * PI / n) * (r - .5), z + math.sin(q + 2 * PI / n) * (r - .5)), 1.4, .8, h=.2)
        else:
            anillo(rect(x - r / 2 - .4, z - r + .4, x + r / 2 + .4, z + r - .4), 1.3, paso=.7, h=.2)


@monumento('centro-cultural-teopanzolco', celda=2.6)
def _(t):
    K, NE, SE, W = 'concreto', (39.8, -43.6), (39.2, 36), (-44.9, -11.5)
    hN, hS, hW = 13, 4.2, 3.6
    # glass front: frames and doors behind the timber ribs
    a, b = (SE[0] - 6, SE[1] - 3.6), (NE[0] - 6, NE[1] + 3)
    L = math.dist(a, b)
    with t.muro(a, b):
        for y in (2.6, 5.2, 7.8, 10.4):
            f = max(0, (y - 3.3) / 8.3)
            if f < 1:
                t.caja('herreria', L * f, y - .04, 0, L, y + .04, .12)
        for u in range(5):
            x = L * (.3 + u * .08)
            t.caja('herreria', x - 1.1, 0, 0, x - 1.02, 2.6, .16)
            t.caja('herreria', x + 1.02, 0, 0, x + 1.1, 2.6, .16)
            t.tubo('bronce', [(x - .12, .8, .2), (x - .12, 1.6, .2)], .025, 5)
            t.tubo('bronce', [(x + .12, .8, .2), (x + .12, 1.6, .2)], .025, 5)
    # timber ceiling of the entrance
    n = 34
    for i in range(n):
        f = (i + .5) / n
        p, q = (SE[0], SE[1] - 1.4), (NE[0], NE[1] + 1.4)
        x0, z0 = a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f
        x1, z1 = p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f
        y0, y1 = 3.3 + 8.3 * f, 3.5 + 8.4 * f
        t.tubo('madera', [(x0, y0 - .12, z0), (x1, y1 - .12, z1)], .09, 4)
    # joints of the big sandstone coloured walls
    for A, B, h0, h1 in ((NE, W, hN, hW), (W, SE, hW, hS)):
        L = math.dist(A, B)
        with t.muro(A, B):
            for k in range(1, int(L / 3)):
                x = k * 3
                h = h0 + (h1 - h0) * x / L + .5
                t.caja('cantera-gris', x - .015, .1, 0, x + .015, h, .012)
            for k in range(1, 5):
                y = k * 2.4
                f = min(1, max(0, (h0 + .5 - y) / max(.01, h0 - h1))) if h0 > h1 else (1 if y < h1 else 0)
                if f > .02:
                    t.caja('cantera-gris', 0, y - .015, 0, L * f, y + .015, .012)
    # stairs, rails and people-size steps on the seats
    alto = lambda u, v: hW + u * (hN - hW) + v * (hS - hW)
    P = lambda u, v, y=0: (W[0] + u * (NE[0] - W[0]) + v * (SE[0] - W[0]), alto(u, v) + y, W[1] + u * (NE[1] - W[1]) + v * (SE[1] - W[1]))
    for f in (.25, .5, .75):
        t.tubo('herreria', [P(s * (1 - f), s * f, .95) for s in (.2, .4, .6, .8, .95)], .035, 5)
        for k in range(12):
            s = .2 + k * .068
            t.tubo('herreria', [P(s * (1 - f), s * f), P(s * (1 - f), s * f, .95)], .025, 4)
    for s0, s1 in (((0, 0), (1, 0)), ((0, 0), (0, 1))):
        t.tubo('herreria', [P(s0[0] + (s1[0] - s0[0]) * k, s0[1] + (s1[1] - s0[1]) * k, 1.35) for k in (.02, .25, .5, .75, .98)], .03, 5)


@monumento('mmac-juan-soriano', celda=2.0, marco_vidrio='herreria')
def _(t):
    B = 'blanco'
    with t.en(0, 0, -2, .034):
        # board marks and joints of the white concrete
        for R, y0, y1 in ((rect(-32, -17, -11.6, 7.8), 6.6, 17), (rect(-11.6, -14.5, 9.5, 5.6), 4.6, 11), (rect(9.5, -16, 31.6, 7.4), 0, 13.5)):
            for i in range(4):
                a, b = R[(i + 1) % 4], R[i]
                L = math.dist(a, b)
                with t.muro(a, b):
                    n = round(L / 2.4)
                    for k in range(1, n):
                        t.caja('cantera-gris', L * k / n - .012, y0 + .05, 0, L * k / n + .012, y1 - .1, .008)
                    m = round((y1 - y0) / 1.2)
                    for k in range(1, m):
                        y = y0 + (y1 - y0) * k / m
                        t.caja('cantera-gris', 0, y - .01, 0, L, y + .01, .007)
                    t.caja(B, -.05, y1 - .02, -.3, L + .05, y1 + .1, .06, .02)
        # glass of the ground floor and columns under the raised box
        for x in (-31, -24.5, -18, -12.4):
            for z in (-16, 7):
                t.torno(B, x, z, [(.24, 0), (.24, 6.6)], 16)
        with t.muro((-29.5, 5.8), (-13, 5.8)):
            for k in range(12):
                t.caja('herreria', k * 1.5 - .04, 4, 0, k * 1.5 + .04, 6.55, .1)
        with t.muro((-32, -17), (-32, 7.8)):
            t.texto('herreria', 'MMAC', 5.2, 14.2, .02, 1.5, .1)
        # sculpture garden walls and benches
        for x, z in ((-20, 14.6), (-15, 14.6)):
            t.caja('concreto', x - 1.2, 2.2, z - .25, x + 1.2, 2.65, z + .25, .03, atras=True)


@monumento('acueducto-de-amanalco', dovelas=True, celda=1.4)
def _(t):
    S, az = 'mamposteria', t.azar
    t.cambiar('tezontle', S)
    with t.en(0, 0, 0, math.atan2(-17.6, 43.6)):
        L = 47
        for lado in (0, 1):
            a, b = ((-L / 2, .8), (L / 2, .8)) if not lado else ((L / 2, -.8), (-L / 2, -.8))
            with t.muro(a, b):
                t.cornisa('cantera-gris', 0, L, 7.75, 8.1, .22)
                for k in range(9):
                    x = min(max(L * k / 8, .5), L - .5)
                    t.caja(S, x - .5, 0, 0, x + .5, 3.6, .55, .05)
                    t.quad('cantera-gris', (x - .55, 3.6, .6), (x + .55, 3.6, .6), (x + .55, 4.5, 0), (x - .55, 4.5, 0))
                    t.moldura('cantera', x - .5, x + .5, [(0, 4.05), (.08, 4.1), (.12, 4.22), (.12, 4.3)])
                if lado:
                    for k in range(8):
                        t.dovelas('tezontle', (k + .5) * L / 8, 6.4 - 2.15, 2.15, 2.45, .06, 0)
                # stones that stick out and a few missing at the top
                for _ in range(150):
                    x, y = az.uniform(.5, L - .5), az.uniform(6.9, 7.7) if az.random() < .6 else az.uniform(.3, 7.5)
                    k = (x % (L / 8)) - L / 16
                    if abs(k) < 2.5 and y < 4.3 + math.sqrt(max(0, 2.5 ** 2 - k * k)):
                        continue
                    r = az.uniform(.12, .26)
                    t.caja(az.choice((S, 'piedra-oscura', 'cantera-gris', 'tezontle')), x - r, y - r * .6, 0, x + r, y + r * .6, az.uniform(.03, .07), .025)
        for z in (-.8, .8):
            x = -L / 2
            while x < L / 2 - .6:
                w = az.uniform(.4, .75)
                if az.random() > .15:
                    h = az.uniform(.12, .3)
                    t.caja('cantera-gris', x, 8.55, z - .17, x + w - .03, 8.55 + h, z + .17, .04, atras=True)
                x += w


# ---------- run ----------
def hacer(carpeta, id_, escena=True, destino=DESTINO):
    datos = json.load(open(os.path.join(carpeta, id_ + '.base.json'), encoding='utf8'))
    op = OPCIONES.get(id_, {})
    t = Taller(datos, **op)
    base = len(t.tris)
    fig = {'monumento-carlos-pacheco': 'PROCER', 'monumento-a-morelos': 'PROCER', 'chapitel-del-calvario': 'VIRGEN'}.get(id_)
    t.automatico(saltar=('figura',) if fig else ())
    if fig:
        for p in datos['partes']:
            if p['t'] == 'figura':
                with t.parte(p):
                    t.figura('cantera-gris' if fig == 'VIRGEN' else p['panel'], p['h'], None if fig == 'VIRGEN' else p['cabeza'], fig, True)
    if id_ in EXTRAS:
        EXTRAS[id_](t)
    detalle = len(t.tris)
    partes, sombra = t.malla()
    n = sum(len(I) // 3 for _, I in partes.values())
    peso = escribir(os.path.join(destino, id_, 'lod1.glb'), partes, sombra, datos['paneles'], datos['centro'])
    if escena:
        m = json.load(open(os.path.join(destino, id_, 'manifest.json'), encoding='utf8'))
        o, lat = (-99.233335, 18.921257), 18.921257
        c = m['center']
        lugar = ((c[0] - o[0]) * 111320 * math.cos(math.radians(lat)) - datos['centro'][0], (c[1] - o[1]) * 110650 + datos['centro'][1])
        a_escena(id_, partes, sombra, datos['paneles'], lugar)
    return {'id': id_, 'base': base, 'detalle': detalle, 'final': n, 'KB': peso // 1024, 'alto': round(max(k[1] for V, _ in partes.values() for k in V) / 2000, 2)}


if __name__ == '__main__' and '--' in sys.argv:
    args = sys.argv[sys.argv.index('--') + 1:]
    ids = args[1:] or sorted(f[:-10] for f in os.listdir(args[0]) if f.endswith('.base.json'))
    for i in ids:
        print(hacer(args[0], i, escena=False), flush=True)

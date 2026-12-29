"""Sculpts of web/scripts/estatuas for the landmarks.

  blender -b --factory-startup -P lejos.py -- [id ...]     writes lejos.json, the light version seen from afar
"""
import importlib
import json
import os
import sys

AQUI = os.path.dirname(os.path.abspath(__file__))
if AQUI not in sys.path:
    sys.path.insert(0, AQUI)
# id: (module, function, triangles of the light version)
ESCULTURAS = {'zapata': ('figuras', 'zapata', 2400), 'morelos': ('figuras', 'morelos', 1300), 'pacheco': ('figuras', 'pacheco', 1400), 'humboldt': ('figuras', 'humboldt', 1500)}


def esculpir(id_):
    m, f, _ = ESCULTURAS[id_]
    return getattr(importlib.import_module(m), f)()


def ligera(id_):
    import bpy
    V, T = [], []
    O = esculpir(id_)
    total = sum(len(o.data.polygons) for o in O)
    for o in O:
        q = o.modifiers.new('q', 'DECIMATE')
        q.ratio = ESCULTURAS[id_][2] / total
        me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
        me.calc_loop_triangles()
        n = len(V)
        # x right, y up, z out; millimetres
        V += [(round(v.co.x * 1000), max(0, round(v.co.z * 1000)), round(-v.co.y * 1000)) for v in me.vertices]
        T += [[n + i for i in t.vertices] for t in me.loop_triangles]
    return {'v': [c for v in V for c in v], 't': [i for t in T for i in t]}


if __name__ == '__main__' and '--' in sys.argv:
    ids = sys.argv[sys.argv.index('--') + 1:] or list(ESCULTURAS)
    for i in ids:
        d = ligera(i)
        with open(os.path.join(AQUI, 'lejos', i + '.json'), 'w', newline='\n') as f:
            f.write(json.dumps(d, separators=(',', ':')) + '\n')
        print(i, len(d['t']) // 3, max(d['v'][1::3]), flush=True)

"""Figures the author made with an AI 3D generator, reduced in Blender from about 1.5 million triangles each.
Carlos Pacheco was also corrected: without the left leg, the cape hollow.
<id>.npz keeps each mesh: v in 1/20000 of a unit from the corner o, t triangles, n the normals of the dense mesh, so the light
still draws buttons and embroidery; z up, facing -y (the horse of Zapata looks to -x)."""
import os
import bpy
import numpy as np


def figura(id_, nombre):
    d = np.load(os.path.join(os.path.dirname(os.path.abspath(__file__)), id_ + '.npz'))
    me = bpy.data.meshes.new(nombre)
    me.from_pydata(((d['v'].astype(np.int64) + d['o']) / 20000).tolist(), [], d['t'].tolist())
    me.update()
    me.shade_smooth()
    me.normals_split_custom_set_from_vertices((d['n'] / 127.0).tolist())
    ob = bpy.data.objects.new(nombre, me)
    bpy.context.scene.collection.objects.link(ob)
    return [ob]


def pacheco():
    return figura('pacheco', 'Carlos Pacheco')


def zapata():
    return figura('zapata', 'Emiliano Zapata')


def morelos():
    return figura('morelos', 'José María Morelos')


def humboldt():
    return figura('humboldt', 'Alexander von Humboldt')

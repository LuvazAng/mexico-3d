"""Carlos Pacheco: the mesh the author made with an AI 3D generator, corrected in Blender (without the left leg, the cape hollow)
and reduced from 1.5 million triangles. pacheco.npz keeps it: v in 1/20000 of a unit from the corner o, t triangles, n the normals
of the dense mesh, so the light still draws buttons and embroidery; z up, facing -y."""
import os
import bpy
import numpy as np


def hacer():
    d = np.load(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'pacheco.npz'))
    me = bpy.data.meshes.new('Carlos Pacheco')
    me.from_pydata(((d['v'].astype(np.int64) + d['o']) / 20000).tolist(), [], d['t'].tolist())
    me.update()
    me.shade_smooth()
    me.normals_split_custom_set_from_vertices((d['n'] / 127.0).tolist())
    ob = bpy.data.objects.new('Carlos Pacheco', me)
    bpy.context.scene.collection.objects.link(ob)
    return [ob]

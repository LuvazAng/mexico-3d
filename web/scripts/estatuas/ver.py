"""quick look: blender -b -P ver.py -- module out.png px az,el,zoom[,tx,ty,tz] ..."""
import sys, os, math, time, importlib
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
from mathutils import Vector
a = sys.argv[sys.argv.index('--') + 1:]
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
m, _, solo = a[0].partition(':')
t = time.time()
M = importlib.import_module(m)
O = []
for f in (solo or 'hacer').split('+'):
    q = getattr(M, f)()
    O += q if isinstance(q, list) else [q]
print('mesh', round(time.time() - t, 1), {o.name: len(o.data.polygons) for o in O}, flush=True)
mat = bpy.data.materials.new('b'); mat.use_nodes = True
n = mat.node_tree.nodes['Principled BSDF']; n.inputs['Base Color'].default_value = (.16, .1, .07, 1); n.inputs['Metallic'].default_value = .3; n.inputs['Roughness'].default_value = .55
for o in O:
    o.data.materials.clear(); o.data.materials.append(mat)
P = [o.matrix_world @ Vector(c) for o in O for c in o.bound_box]
lo, hi = (Vector([f(p[i] for p in P) for i in range(3)]) for f in (min, max)); c0, L = (lo + hi) / 2, max(hi - lo)
S = bpy.context.scene; S.render.engine = 'BLENDER_EEVEE' if 'BLENDER_EEVEE' in [e.identifier for e in S.render.bl_rna.properties['engine'].enum_items] else 'BLENDER_EEVEE_NEXT'
w = bpy.data.worlds.new('w'); S.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.75, .82, .9, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .9
S.view_settings.view_transform = 'Standard'
for r, e in (((50, 0, 25), 3.2), ((60, 0, -120), 1.0)):
    l = bpy.data.objects.new('l', bpy.data.lights.new('l', 'SUN')); l.data.energy = e; l.data.angle = .1; l.rotation_euler = [math.radians(q) for q in r]; S.collection.objects.link(l)
cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); S.collection.objects.link(cam); S.camera = cam; cam.data.type = 'ORTHO'
S.render.resolution_x = S.render.resolution_y = int(a[2]); S.eevee.taa_render_samples = 16
for i, v in enumerate(a[3:]):
    q = [float(x) for x in v.split(',')]
    az, el = math.radians(q[0]), math.radians(q[1]); c = c0 + Vector((q[3], -q[5], q[4])) if len(q) > 3 else c0
    d = Vector((math.sin(az) * math.cos(el), -math.cos(az) * math.cos(el), math.sin(el)))
    cam.location = c + d * 10; cam.rotation_euler = d.to_track_quat('Z', 'Y').to_euler(); cam.data.ortho_scale = L * 1.05 / q[2]
    S.render.filepath = f'{a[1]}_{i}.png'; bpy.ops.render.render(write_still=True)
print('total', round(time.time() - t, 1))

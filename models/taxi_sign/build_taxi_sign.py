"""Builds the taxi roof sign every taxi wears, and writes taxi_sign.blend and taxi_sign.glb next to this file.

    blender --background --factory-startup --python models/taxi_sign/build_taxi_sign.py

+Y is the car's nose and Z = 0 is the roof under the middle of the sign. No company's name or logo: only the word the game writes on
the Display face at the front, green when the taxi is free and red when it is hired. Body takes the taxi's paint.
"""
import os

import bpy

HERE = os.path.dirname(os.path.abspath(__file__))


def linear(c): return c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4


def material(name, hexa, rough):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    p = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    p.inputs['Base Color'].default_value = [linear(int(hexa[i:i + 2], 16) / 255) for i in (0, 2, 4)] + [1]
    p.inputs['Roughness'].default_value = rough
    return m


V, F = [], []  # points; faces as (points, material, corners of the picture)


def face(pts, mat, uvs=None):
    F.append((list(range(len(V), len(V) + len(pts))), mat, uvs or [(0, 0)] * len(pts)))
    V.extend(pts)


def ring(x, y, z, cut):
    """A rectangle with its corners cut off, anticlockwise seen from above."""
    return [(x - cut, -y, z), (x, -y + cut, z), (x, y - cut, z), (x - cut, y, z), (-x + cut, y, z), (-x, y - cut, z), (-x, -y + cut, z), (-x + cut, -y, z)]


def band(a, b, mat):
    for i in range(8): face([a[i], a[(i + 1) % 8], b[(i + 1) % 8], b[i]], mat)


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    paint, trim, display = material('Body', 'F2F4F7', .4), material('Trim', '1B1E23', .7), material('Display', 'FFFFFF', .5)
    mats = [paint, trim, display]
    # The housing lies flush on the roof: its foot goes on below the roof line, as a roof falls away to its sides. It leans in all round and has a bevelled lid.
    b, c, d, e = ring(.305, .115, -.050, .035), ring(.305, .115, .030, .035), ring(.285, .080, .165, .030), ring(.255, .055, .182, .025)
    band(b, c, paint); band(c, d, paint); band(d, e, paint); face(e, paint)
    # The display: a dark frame and the lit face, on the sloping front only. The back is plain housing.
    slope = (.115 - .080) / (.165 - .030)
    at = lambda x, z, out: (-x, .115 - slope * (z - .030) + out, z)  # x runs left to right as read
    for w, z0, z1, out, mat in ((.247, .046, .157, .004, trim), (.232, .054, .149, .007, display)):
        face([at(-w, z0, out), at(w, z0, out), at(w, z1, out), at(-w, z1, out)], mat, [(0, 0), (1, 0), (1, 1), (0, 1)])
    me = bpy.data.meshes.new('Taxi_Sign')
    me.from_pydata(V, [], [f[0] for f in F])
    for m in mats: me.materials.append(m)
    layer = me.uv_layers.new(name='UVMap')
    for poly, (_, m, uvs) in zip(me.polygons, F):
        poly.material_index = mats.index(m)
        for i, u in zip(poly.loop_indices, uvs): layer.data[i].uv = u
    me.validate(); me.update()
    o = bpy.data.objects.new('Taxi_Sign', me)
    bpy.context.collection.objects.link(o)
    print('triangles', sum(len(p.vertices) - 2 for p in me.polygons))
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HERE, 'taxi_sign.blend'))
    bpy.ops.export_scene.gltf(filepath=os.path.join(HERE, 'taxi_sign.glb'), export_format='GLB', export_yup=True)


main()

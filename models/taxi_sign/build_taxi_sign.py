"""Builds the taxi roof sign every taxi wears, and writes taxi_sign.blend and taxi_sign.glb next to this file.

    blender --background --factory-startup --python models/taxi_sign/build_taxi_sign.py

+Y is the car's nose and Z = 0 is the roof under the middle of the sign. No company's name or logo: only the word the game writes on
the two Display faces, green when the taxi is free and red when it is hired. Body takes the taxi's paint.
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
    # Four feet on a carrier plate; they reach below the roof line because a roof falls away to its sides.
    for sx in (1, -1):
        for sy in (1, -1):
            x0, x1, y0, y1 = sorted((sx * .20, sx * .27)) + sorted((sy * .045, sy * .095))
            low, high = [(x0, y0, -.045), (x1, y0, -.045), (x1, y1, -.045), (x0, y1, -.045)], [(x0, y0, .022), (x1, y0, .022), (x1, y1, .022), (x0, y1, .022)]
            for i in range(4): face([low[i], low[(i + 1) % 4], high[(i + 1) % 4], high[i]], trim)
    a, b = ring(.315, .125, .018, .035), ring(.315, .125, .036, .035)
    face(a[::-1], trim); band(a, b, trim)
    # The housing leans in all round and has a bevelled lid.
    c, d, e = ring(.305, .115, .036, .035), ring(.285, .080, .165, .030), ring(.255, .055, .182, .025)
    face(b, trim); band(c, d, paint); band(d, e, paint); face(e, paint)
    # The two displays: a dark frame and the lit face, lying on the sloping front and back.
    slope = (.115 - .080) / (.165 - .036)
    for s in (1, -1):
        at = lambda x, z, out: (-s * x, s * (.115 - slope * (z - .036) + out), z)  # x runs left to right as read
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

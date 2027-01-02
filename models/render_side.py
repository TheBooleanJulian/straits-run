"""Renders one vehicle .glb as a plain side silhouette, fitted to its own size, on a transparent background.

    blender --background --factory-startup --python models/render_side.py -- <file.glb> <out.png>

The camera is orthographic and looks across the car from one side; the picture is 1600 x 900. The background is
transparent, so the silhouette is the alpha channel and the body's colour does not matter. Which way the car faces
is left to the checker, which tries both (tools/check_body.py): the side view from the other side is its mirror image.
"""
import os
import sys

import bpy
from mathutils import Vector

ARGS = sys.argv[sys.argv.index('--') + 1:]
GLB, OUT = os.path.abspath(ARGS[0]), os.path.abspath(ARGS[1])
W, H = 1600, 900

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=GLB)

corners = []
for obj in bpy.context.scene.objects:
    if obj.type == 'MESH':
        corners += [obj.matrix_world @ Vector(c) for c in obj.bound_box]
lo = Vector((min(p.x for p in corners), min(p.y for p in corners), min(p.z for p in corners)))
hi = Vector((max(p.x for p in corners), max(p.y for p in corners), max(p.z for p in corners)))
centre, size = (lo + hi) / 2, hi - lo

scene = bpy.context.scene
scene.render.engine = 'BLENDER_WORKBENCH'
scene.render.resolution_x, scene.render.resolution_y = W, H
scene.render.film_transparent = True
scene.render.image_settings.file_format = 'PNG'
scene.render.image_settings.color_mode = 'RGBA'

# Looking along -X from +X: the car's length runs across the picture (Y) and its height up it (Z).
cam = scene.camera = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
scene.collection.objects.link(cam)
cam.data.type = 'ORTHO'
cam.data.ortho_scale = max(size.y * 1.06, size.z * 1.06 * W / H)
cam.location = centre + Vector((size.x * 2 + 10, 0, 0))
cam.rotation_euler = (centre - cam.location).to_track_quat('-Z', 'Y').to_euler()
cam.data.clip_end = 1000

scene.render.filepath = OUT
bpy.ops.render.render(write_still=True)

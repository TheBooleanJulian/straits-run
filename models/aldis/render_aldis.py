"""Renders aldis.glb (the exported file, not the .blend) from the reference sheet's angles onto one contact sheet.

    blender --background --factory-startup --python models/aldis/render_aldis.py -- out.png
"""
import math
import os
import sys
import tempfile

import bpy
import numpy as np
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.abspath(sys.argv[sys.argv.index('--') + 1])
W, H = 800, 480

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=os.path.join(HERE, 'aldis.glb'))
scene = bpy.context.scene
scene.render.engine = 'BLENDER_EEVEE'
scene.render.resolution_x, scene.render.resolution_y = W, H
scene.view_settings.view_transform = 'Standard'
world = scene.world = bpy.data.worlds.new('w')
bg = next(n for n in world.node_tree.nodes if n.type == 'BACKGROUND')
bg.inputs[0].default_value, bg.inputs[1].default_value = (.16, .19, .24, 1), 1.0
for rot, power in (((50, 0, 35), 2.2), ((60, 0, 215), 1.1)):
    sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN'))
    sun.data.energy, sun.rotation_euler = power, [math.radians(a) for a in rot]
    scene.collection.objects.link(sun)
cam = scene.camera = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
scene.collection.objects.link(cam)


def shot(pos, at=(0, 0, .68), ortho=None, lens=68, turn=0):
    cam.location = pos
    cam.rotation_euler = (Vector(at) - Vector(pos)).to_track_quat('-Z', 'Y').to_euler()
    cam.rotation_euler.rotate_axis('Z', math.radians(turn))
    cam.data.type = 'ORTHO' if ortho else 'PERSP'
    if ortho: cam.data.ortho_scale = ortho
    cam.data.lens = lens
    path = os.path.join(tempfile.gettempdir(), 'aldis_shot.png')
    scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
    im = bpy.data.images.load(path, check_existing=False)
    px = np.empty(W * H * 4, dtype=np.float32)
    im.pixels.foreach_get(px)
    bpy.data.images.remove(im)
    return px.reshape(H, W, 4)


rows = [
    [shot((-4.6, 7.2, 2.3)), shot((0, 9, 1.5)), shot((4.6, 7.2, 2.3))],
    [shot((4.6, -7.2, 2.3)), shot((0, -9, 1.5)), shot((-4.6, -7.2, 2.3))],
    [shot((9, 0, .7), ortho=5), shot((0, .001, 9), ortho=5, turn=90), shot((0, .001, -9), ortho=5, turn=90)],
    [shot((-1.7, 3.9, 1.1), (-.35, 2.0, .6), lens=60), shot((1.7, -3.9, 1.2), (.4, -2.0, .75), lens=60), shot((3.4, 1.2, 1.2), (.8, 1.0, .7), lens=60)],
]
sheet = np.concatenate([np.concatenate(r, axis=1) for r in rows[::-1]], axis=0)
img = bpy.data.images.new('sheet', sheet.shape[1], sheet.shape[0])
img.pixels.foreach_set(sheet.ravel())
img.filepath_raw, img.file_format = OUT, 'PNG'
img.save()

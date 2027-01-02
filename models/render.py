"""Renders a car's .glb (the exported file, not the .blend) from the reference sheet's angles onto one contact sheet.

    blender --background --factory-startup --python models/render.py -- aldis out.png [open]

With `open` it shows the bonnet and boot raised, the bumpers off and the underside instead.
"""
import math
import os
import sys
import tempfile

import bpy
import numpy as np
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
ARGS = sys.argv[sys.argv.index('--') + 1:]
NAME, OUT = ARGS[0], os.path.abspath(ARGS[1])
W, H = 800, 480

bpy.ops.wm.read_factory_settings(use_empty=True)
GLB = NAME if NAME.endswith('.glb') else os.path.join(HERE, NAME, f'{NAME}.glb')  # a folder name, or the path to any .glb
BASE = os.path.splitext(os.path.basename(NAME))[0]
bpy.ops.import_scene.gltf(filepath=GLB)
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
    path = os.path.join(tempfile.gettempdir(), f'{BASE}_shot.png')
    scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
    im = bpy.data.images.load(path, check_existing=False)
    px = np.empty(W * H * 4, dtype=np.float32)
    im.pixels.foreach_get(px)
    bpy.data.images.remove(im)
    return px.reshape(H, W, 4)


def tilt(name, degrees):
    o = bpy.data.objects[name]
    o.rotation_mode = 'XYZ'
    o.rotation_euler = (math.radians(degrees), 0, 0)


def show(on, *names):
    for n in names:
        for o in [bpy.data.objects[n], *bpy.data.objects[n].children_recursive]: o.hide_render = not on


def opened():
    tilt('Bonnet', 58); tilt('Boot_Lid', -72)
    out = [[shot((-3.6, 6.4, 3.0), (0, .6, .7)), shot((-1.0, 4.0, 2.7), (0, 1.5, .6), lens=62), shot((3.0, -5.6, 3.0), (0, -.8, .7))]]
    show(False, 'Bonnet', 'Boot_Lid')
    out.append([shot((0, 1.45, 5), (0, 1.451, 0), ortho=2.6), shot((1.3, 3.3, 2.2), (0, 1.5, .6), lens=62), shot((.6, -4.2, 2.6), (0, -1.8, .6), lens=62)])
    show(False, 'Bumper_Front', 'Bumper_Rear')
    out.append([shot((-3.2, 5.2, 1.5), (0, 1, .6)), shot((3.2, -5.2, 1.5), (0, -1, .6)), shot((0, 7, .7), (0, 0, .6))])
    show(True, 'Bonnet', 'Boot_Lid', 'Bumper_Front', 'Bumper_Rear'); tilt('Bonnet', 0); tilt('Boot_Lid', 0)
    lamp = bpy.data.objects.new('floor', bpy.data.lights.new('floor', 'SUN'))
    lamp.data.energy, lamp.rotation_euler = 2.5, (math.radians(205), math.radians(15), 0)
    scene.collection.objects.link(lamp)
    out.append([shot((0, .001, -9), ortho=5, turn=90), shot((-3.6, 5.2, -4.2), (0, 0, .3), lens=62), shot((3.4, -5.2, -4.0), (0, 0, .3), lens=62)])
    return out


rows = opened() if 'open' in ARGS else [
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

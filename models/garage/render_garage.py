"""Renders garage.glb, or with `inside` the room in interior.glb (the exported files, not the .blend), from the reference sheets' angles onto contact sheets.

    blender --background --factory-startup --python models/garage/render_garage.py -- out-folder [night] [views|details|sides|inside]
"""
import math
import os
import sys

import bpy
import numpy as np
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
ARGS = sys.argv[sys.argv.index('--') + 1:]
OUT, NIGHT, INSIDE = os.path.abspath(ARGS[0]), 'night' in ARGS, 'inside' in ARGS
os.makedirs(OUT, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=os.path.join(HERE, 'interior.glb' if INSIDE else 'garage.glb'))
S = bpy.context.scene
S.render.engine = 'BLENDER_EEVEE'; S.view_settings.view_transform = 'Standard'
world = S.world = bpy.data.worlds.new('w'); bg = next(n for n in world.node_tree.nodes if n.type == 'BACKGROUND')
bg.inputs[0].default_value, bg.inputs[1].default_value = ((.01, .014, .022, 1), 1.6) if NIGHT else ((.30, .33, .38, 1), .75)
for rot, power in (((52, 0, 28), .06 if NIGHT else 2.0), ((62, 0, -115), .02 if NIGHT else .5)) if not INSIDE else ():
    sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN')); sun.data.energy, sun.rotation_euler = power, [math.radians(a) for a in rot]; S.collection.objects.link(sun)
# The game adds the Wash faces to what is behind them; here they become a clear layer that only gives light.
for m in bpy.data.materials:
    if m.name == 'Wash':
        nt = m.node_tree; nt.nodes.clear(); out, add, em, clear, col = (nt.nodes.new(k) for k in ('ShaderNodeOutputMaterial', 'ShaderNodeAddShader', 'ShaderNodeEmission', 'ShaderNodeBsdfTransparent', 'ShaderNodeVertexColor'))
        col.layer_name = 'Color'; em.inputs[1].default_value = 1.0 if NIGHT or INSIDE else 0
        nt.links.new(col.outputs[0], em.inputs[0]); nt.links.new(em.outputs[0], add.inputs[0]); nt.links.new(clear.outputs[0], add.inputs[1]); nt.links.new(add.outputs[0], out.inputs[0]); m.surface_render_method = 'BLENDED'
# The room carries its light in its colours, and its lamps shine: nothing in it needs lighting.
for m in [m for m in bpy.data.materials if m.name != 'Wash'] if INSIDE else ():
    nt = m.node_tree; nt.nodes.clear(); out, mix, em, clear, col = (nt.nodes.new(k) for k in ('ShaderNodeOutputMaterial', 'ShaderNodeMixShader', 'ShaderNodeEmission', 'ShaderNodeBsdfTransparent', 'ShaderNodeVertexColor'))
    col.layer_name = 'Color'; em.inputs[1].default_value = {'Glow': 1.6, 'Pane': .5}.get(m.name, 1.5); mix.inputs[0].default_value = .1 if m.name == 'Pane' else 1; m.surface_render_method = 'BLENDED' if m.name == 'Pane' else 'DITHERED'; m.use_backface_culling = True
    nt.links.new(col.outputs[0], em.inputs[0]); nt.links.new(clear.outputs[0], mix.inputs[1]); nt.links.new(em.outputs[0], mix.inputs[2]); nt.links.new(mix.outputs[0], out.inputs[0])
cam = S.camera = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); S.collection.objects.link(cam)
W, H = (800, 660) if INSIDE else (800, 520)


def shot(pos, at, lens=35, ortho=0):
    S.render.resolution_x, S.render.resolution_y = W, H
    cam.location, cam.rotation_euler = pos, (Vector(at) - Vector(pos)).to_track_quat('-Z', 'Y').to_euler(); cam.data.type = 'ORTHO' if ortho else 'PERSP'; cam.data.lens = lens; cam.data.clip_end = 500
    if ortho: cam.data.ortho_scale = ortho
    path = os.path.join(bpy.app.tempdir, 'shot.png'); S.render.filepath = path; bpy.ops.render.render(write_still=True)
    im = bpy.data.images.load(path, check_existing=False); px = np.empty(W * H * 4, dtype=np.float32); im.pixels.foreach_get(px); bpy.data.images.remove(im); return px.reshape(H, W, 4)


def sheet(name, shots, cols=3):
    rows = [np.concatenate(shots[k:k + cols], axis=1) for k in range(0, len(shots), cols)]; px = np.concatenate(rows[::-1]); im = bpy.data.images.new(name, px.shape[1], px.shape[0]); im.pixels.foreach_set(px.ravel())
    im.filepath_raw, im.file_format = os.path.join(OUT, f"{name}{'-night' if NIGHT else ''}.png"), 'PNG'; im.save(); print('saved', im.filepath_raw)


def lift(up):
    for k in (1, 2, 3): bpy.data.objects[f'Shutter_{k}'].location.z = 40 if up else 0


if INSIDE:
    sheet('inside-six', [shot((-2.2, -7.5, 1.9), (1.0, 8, 3.2), 20), shot((1.5, 1.5, 1.9), (9.2, -15, 3.0), 26), shot((-.5, .5, 1.6), (-10.2, 11.6, 2.9), 27), shot((-3.6, -5.6, 2.7), (-12.4, -12.6, 1.9), 25), shot((-1.2, -3.2, 5.9), (9.6, 10.4, 4.2), 27), shot((8.6, .3, 1.75), (15, -3.0, 1.5), 22)])
    sheet('inside-walls', [shot((0, -14, 5), (0, 15, 5), ortho=31), shot((0, 14, 5), (0, -15, 5), ortho=31), shot((-14, 0, 5), (15, 0, 5), ortho=31), shot((14, 0, 5), (-15, 0, 5), ortho=31), shot((0, 0, 8.3), (0, .001, 0), ortho=37), shot((-13, -13.5, 7.5), (3, 4, 2.5), 19)])
elif not {'details', 'sides'} & set(ARGS):
    v = [shot((-34, -38, 21), (-1, -2, 2.5)), shot((38, -36, 21), (1, -3, 2.5)), shot((-36, 38, 20), (0, 2, 3)), shot((-34, -34, 40), (0, -1, 1)), shot((-3, -39, 1.7), (-1.5, 0, 5.2), 30)]
    lift(True); v.append(shot((3.35, -23, 2.2), (3.35, 5, 3.4), 24)); lift(False); sheet('six-angles', v)
if 'details' in ARGS: sheet('details', [shot((1, -25, 2.6), (3.6, -14, 2.6), 40), shot((13.5, -24, 7), (12, -14, 3), 35), shot((-22, 5, 6), (-14.8, 5.6, 6.6), 30), shot((-5, -19.5, 1.7), (-7.4, -15, 1.1), 40), shot((-11.75, -30, 6), (-11.75, -15, 7), 45), shot((-8, -8, 16), (1, 1, 9), 30)])
if 'sides' in ARGS: sheet('sides', [shot((0, -60, 5), (0, 0, 5), ortho=34), shot((0, 60, 5), (0, 0, 5), ortho=34), shot((-60, 0, 5), (0, 0, 5), ortho=34), shot((60, 0, 5), (0, 0, 5), ortho=34), shot((4, -8, 60), (4, -7.99, 0), ortho=78), shot((-8, 12, 6), (4, -12, 2), 20)])

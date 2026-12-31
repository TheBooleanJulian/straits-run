"""Builds the room of the garage screen, the inside of the garage in full, and writes interior.blend and interior.glb next to this file.

    blender --background --factory-startup --python models/garage/build_interior.py

30 x 30 x 10 m, in the same measure as build_garage.py: X along the front, left to right as seen from the road, +Y into the building, Z up, the
origin in the middle of the floor. The light of its lamps is worked out here and kept in the colours of the faces. README.md says what is where.
"""
import json
import os
import sys

import bpy

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE); sys.dont_write_bytecode = True  # leaves no __pycache__ here
from fittings import Inside, fit_out, foot, roof, shutters, walls
from kit import grid, material, save

P = json.load(open(os.path.join(HERE, 'plan.json')))
I = P['inside']
S, TOP, LOW = I['wide'] / 2, I['high'], I['truss']
DOORS, DW, DH = P['doors'], P['door']['wide'] / 2, P['door']['high']
M = I['mezzanine']

bpy.ops.wm.read_factory_settings(use_empty=True)
for name in ('Room', 'Floor', 'Glow', 'Wash'): material(name)
material('Pane', 'pane', rough=.1, alpha=.12)
font = bpy.data.fonts.load(os.path.join(HERE, '..', '..', 'public', 'fonts', 'chakra-petch-latin-600-normal.woff2'))
p = Inside('Interior', True)
walls(p, S, -S, S, TOP, (DOORS, DW, DH), foot(P))
shutters(p, -S, DOORS, DW, DH)
roof(p, S, -S, S, LOW, TOP, lambda x, y: x < M['x0'] or y + 2 < M['y0'])
fit_out(p, P, S, -S, S, LOW, font)
p.put(); grid(p, (-S, S), (-S, S), 0, 'floor', 'Floor', 3.0, True)
for x in DOORS: p.face([(x - DW, -S - .2, 0), (x + DW, -S - .2, 0), (x + DW, -S, 0), (x - DW, -S, 0)], 'floor', 'Floor')  # on under the shutters
p.bake()
p.build()
save(os.path.join(HERE, 'interior.blend'))
bpy.ops.export_scene.gltf(filepath=os.path.join(HERE, 'interior.glb'), export_format='GLB', export_yup=True, export_normals=False, export_texcoords=False, export_vertex_color='ACTIVE', export_all_vertex_colors=False)

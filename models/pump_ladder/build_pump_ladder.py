"""Builds the low-poly fire engine with a ladder and writes pump_ladder.blend and pump_ladder.glb next to this file.

    blender --background --factory-startup --python models/pump_ladder/build_pump_ladder.py

../heavy.py does the work. Read off "SCDF Pump Ladder Vehicle Reference Sheet".
"""
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))
sys.dont_write_bytecode = True
from carve import RED
from extras import lattice
from heavy import carve, hull, lamps, lorry, quad
from lorries import big_cab, fire_paint, shutters

def build(P, M):
    body, trim = P['Body'], P['Trim']
    big_cab(P, M, 1.45, 3.90, 1.23, 3.02)
    hull(body, M['paint'], [(-4.80, 1.25, .56, 1.6, 2.86), (1.45, 1.25, .56, 1.6, 2.86)], r=.05)
    where = lambda n, m: abs(n.x) > .5
    shutters(P, [quad(.12, 1.28, .96, 2.40), quad(-1.30, -.02, .96, 2.40), quad(-2.95, -1.46, 1.36, 2.40), quad(-4.55, -3.10, .96, 2.40)])
    carve(body, 'rear', quad(0, .60, .80, 2.44), mat='dark')
    for x in (.0, .30): carve(body, 'rear', quad(max(0, x - .08), x + .08, .92, 1.08), mat='silver')
    carve(body, 'rear', quad(0, .58, 1.55, 1.60), mat='steel')
    lamps(P, M, [quad(1.0, 1.20, .84, 1.50)], [(quad(1.02, 1.18, 1.30, 1.48), 'red'), (quad(1.02, 1.18, 1.08, 1.26), 'amber'), (quad(1.02, 1.18, .86, 1.04), 'white')], rear=True, sources=('Body',))
    trim.box((-1.2, 1.2), (-4.90, -4.76), (.46, .60), 'plastic')
    roof = P['Ladder']
    lattice(roof, [[(.42, -4.75, 3.06), (.42, 1.20, 3.06)], [(.98, -4.75, 3.06), (.98, 1.20, 3.06)]], .04, 'steel', 4)
    for s in (1, -1):
        for k in range(9): roof.box((s * .70 - .27, s * .70 + .27), (-4.5 + k * .66, -4.42 + k * .66), (3.03, 3.08), 'steel', skip='lr')
        roof.box((s * .70 - .34, s * .70 + .34), (-4.80, -4.60), (2.86, 3.22), 'steel', (.8, .8), 'b')
    roof.box((-.32, .32), (-1.9, .9), (2.86, 3.10), 'steel', (.92, .95), 'b')
    P['Beacon_Rear'].box((1.02, 1.18), (-4.72, -4.56), (2.86, 3.06), 'blue', (.8, .8), 'b')


lorry(HERE, 'pump_ladder', (8.8, 2.50, 3.30), [(2.25, 'F'), (-2.25, 'R')], (.50, .34), RED, build, fire_paint(-4.8, 1.45, 3.7, 1.25, ('FIRE', (-3.8, 2.50, .24, 'F2F4F7'), 2.78)), ((3.90, .60), (-4.90, .53)), .58,
      bar=(3.02, 3.02, 1.05, ('blue', 'white', 'blue'), .34, .17), mirror=(1.13, 3.56, 1.72, (.20, .16, .62), .12), seams=[[(1.80, .7), (1.80, 2.7)], [(2.78, 1.3), (2.78, 2.7)], [(1.47, .6), (1.47, 2.9)]])

"""Builds the low-poly older fire engine, the one met in traffic, and writes fireeng.blend and fireeng.glb next to this file.

    blender --background --factory-startup --python models/fireeng/build_fireeng.py

../heavy.py does the work. No sheet shows this one. It has the shape of the pump ladder (../pump_ladder), whose axles are as far apart, on the shorter 8.2 m
body this design has always had, so it drives as before. It has a face of its own, three shutters a side and a single ladder.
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

NOSE, CAB, TAIL = 3.65, 1.30, -4.45


def build(P, M):
    body, trim = P['Body'], P['Trim']
    big_cab(P, M, CAB, NOSE, 1.22, 2.98)
    front = lambda n, m: n.y > .3
    carve(trim, 'front', quad(0, 1.10, .86, 1.08), body, M['paint'], where=front)  # a painted bar between the grille and the bumper
    carve(trim, 'front', quad(0, .95, 1.60, 1.64), mat='silver', where=front)
    hull(body, M['paint'], [(TAIL, 1.24, .56, 1.6, 2.86), (CAB, 1.24, .56, 1.6, 2.86)], r=.05)
    shutters(P, [quad(-.62, 1.10, .96, 2.34), quad(-2.98, -1.46, 1.36, 2.34), quad(-4.24, -3.12, .96, 2.34)])
    carve(body, 'rear', quad(0, .62, .84, 2.36), mat='silver'); carve(body, 'rear', quad(0, .20, .90, .95), mat='dark')
    lamps(P, M, [quad(1.0, 1.20, .84, 1.50)], [(quad(1.02, 1.18, 1.30, 1.48), 'red'), (quad(1.02, 1.18, 1.08, 1.26), 'amber'), (quad(1.02, 1.18, .86, 1.04), 'white')], rear=True, sources=('Body',))
    trim.box((-1.2, 1.2), (TAIL - .10, TAIL + .04), (.46, .60), 'plastic')
    roof = P['Ladder']
    lattice(roof, [[(.30, TAIL + .05, 3.12), (.30, CAB - .3, 3.12)]], .04, 'steel', 4)
    for k in range(9): roof.box((-.28, .28), (TAIL + .30 + k * .60, TAIL + .38 + k * .60), (3.09, 3.14), 'steel', skip='lr')
    for y in (TAIL + .55, CAB - .8): roof.box((-.40, .40), (y - .06, y + .06), (2.86, 3.08), 'plastic', (.85, 1), 'b')
    for s in (1, -1): roof.box((s * .86 - .22, s * .86 + .22), (-3.6, .4), (2.86, 3.08), 'steel', (.92, .97), 'b')
    P['Beacon_Rear'].box((.98, 1.16), (TAIL + .08, TAIL + .24), (2.86, 3.06), 'blue', (.8, .8), 'b')


lorry(HERE, 'fireeng', (8.2, 2.49, 3.25), [(2.25, 'F'), (-2.25, 'R')], (.50, .34), RED, build, fire_paint(TAIL, CAB, NOSE - .2, 1.24, ('FIRE', (-1.2, 2.44, .22, 'F2F4F7'), 2.68)), ((NOSE, .60), (TAIL - .10, .53)), .58,
      bar=(NOSE - .86, 2.98, 1.00, ('blue', 'white', 'blue'), .32, .17), mirror=(1.12, NOSE - .34, 1.66, (.20, .16, .60), .12), seams=[[(1.60, .7), (1.60, 2.6)], [(2.54, 1.3), (2.54, 2.6)], [(CAB + .02, .6), (CAB + .02, 2.8)]])

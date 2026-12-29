"""Builds the low-poly fire engine with a folding platform ladder and writes cpl60.blend and cpl60.glb next to this file.

    blender --background --factory-startup --python models/cpl60/build_cpl60.py

../heavy.py does the work. Read off "SCDF CPL60 Vehicle Reference Sheet".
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
    big_cab(P, M, 1.75, 4.02, 1.23, 2.80)
    hull(body, M['paint'], [(-3.50, 1.25, .56, 1.3, 1.98), (1.75, 1.25, .56, 1.3, 1.98)], r=.05)
    shutters(P, [quad(.62, 1.20, .98, 1.76), quad(-.86, .46, 1.0, 1.76), quad(-2.30, -1.02, 1.36, 1.76), quad(-3.24, -2.44, 1.36, 1.76)])
    carve(body, 'rear', quad(0, .60, .80, 1.80), mat='dark')
    for x in (.0, .30): carve(body, 'rear', quad(max(0, x - .08), x + .08, .92, 1.08), mat='silver')
    lamps(P, M, [quad(1.0, 1.20, .84, 1.50)], [(quad(1.02, 1.18, 1.30, 1.48), 'red'), (quad(1.02, 1.18, 1.08, 1.26), 'amber'), (quad(1.02, 1.18, .86, 1.04), 'white')], rear=True, sources=('Body',))
    trim.box((-1.2, 1.2), (-3.60, -3.46), (.46, .60), 'plastic')
    # Four legs, drawn in, with their feet clear of the road.
    legs = P['Outriggers']
    for y in (1.48, -3.36):
        for s in (1, -1):
            legs.box((s * 1.17 - .08, s * 1.17 + .08), (y - .10, y + .10), (.42, 1.96), 'white', skip='b'); legs.box((s * 1.12 - .13, s * 1.12 + .13), (y - .16, y + .16), (.34, .42), 'yellow', (.8, .8))
            for z in (.62, .92, 1.22): legs.box((s * 1.255 - .004, s * 1.255 + .004), (y - .10, y + .10), (z, z + .14), 'lampred', skip='tbfk' + ('l' if s > 0 else 'r'))
    # The turntable and the folded boom over the cab, with the cage hanging behind. Each its own part, so the game may turn and raise them later.
    turn = P['Turntable']
    turn.box((-.80, .80), (-2.75, -1.35), (1.98, 2.20), 'steel', (.9, .9), 'b'); turn.box((-.56, .56), (-2.72, -1.70), (2.20, 3.02), 'white', (.8, .62), 'b')
    boom = P['Boom']
    boom.box((-.40, .40), (-2.95, 3.05), (3.00, 3.42), 'white'); boom.box((-.30, .30), (3.05, 3.62), (3.06, 3.40), 'steel'); boom.box((-.32, .32), (-2.6, 2.6), (3.42, 3.70), 'white', (.9, 1), 'b')
    boom.box((-.46, .46), (3.50, 3.74), (3.00, 3.62), 'silver'); boom.box((-.42, .42), (-3.25, -2.95), (2.70, 3.60), 'silver')
    lattice(boom, [[(.50, -2.9, 2.94), (.50, 2.0, 2.94)]], .05, 'steel', 4)
    cage = P['Cage']
    cage.box((-.85, .85), (-3.98, -3.30), (2.02, 2.10), 'steel')
    for z in (2.42, 2.76): lattice(cage, [[(-.85, -3.98, z), (.85, -3.98, z), (.85, -3.30, z), (-.85, -3.30, z), (-.85, -3.98, z)]], .024, 'white', 3)
    lattice(cage, [[(x, y, 2.08), (x, y, 2.76)] for x in (.85, .3) for y in (-3.98, -3.30)], .024, 'white', 3)
    cage.box((-.10, .10), (-4.0, -3.72), (2.78, 2.94), 'lampred')


paint = fire_paint(-3.5, 1.75, 3.8, 1.25, ('RESCUE', (-.6, 1.79, .15, 'F2F4F7'), 2.56))
lorry(HERE, 'cpl60', (8.0, 2.50, 3.70), [(2.62, 'F'), (-1.52, 'M'), (-2.72, 'R')], (.48, .33), RED, build, paint, ((4.02, .60), (-3.60, .53)), .58, arch=1.12,
      bar=(3.42, 2.80, 1.05, ('blue', 'white', 'blue'), .30, .15), mirror=(1.13, 3.68, 1.62, (.20, .16, .60), .12), seams=[[(2.02, .7), (2.02, 2.5)], [(2.95, 1.3), (2.95, 2.5)], [(1.77, .6), (1.77, 1.95)]])

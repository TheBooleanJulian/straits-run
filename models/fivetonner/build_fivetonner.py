"""Builds the low-poly five-tonner army lorry and writes fivetonner.blend and fivetonner.glb next to this file.

    blender --background --factory-startup --python models/fivetonner/build_fivetonner.py

../heavy.py does the work. Read off "MINDEF 5 Tonner Vehicle Reference Sheet".
"""
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))
sys.dont_write_bytecode = True
from extras import lattice
from heavy import carve, hull, lamps, lorry, quad

def build(P, M):
    body, trim, glass = P['Body'], P['Trim'], P['Glass']
    hull(body, M['paint'], [(1.35, 1.20, .72, 1.75, 2.78, .06), (2.55, 1.20, .72, 1.75, 2.78, .06), ((3.05, 3.05, 2.74), 1.20, .72, 1.75, 2.74, .08), ((3.20, 3.20, 2.84), 1.05, .72, 1.75, 2.70, .08)], r=.10)  # the cab
    hull(body, M['paint'], [(-4.12, 1.24, 1.30, 1.50, 1.80, 0), (1.12, 1.24, 1.30, 1.50, 1.80, 0)], r=.02, floor=True)  # the bed's sides
    canvas = P['Canvas']
    hull(canvas, M['paint'], [(-4.12, 1.25, 1.78, 2.6, 3.25, .10), (1.12, 1.25, 1.78, 2.6, 3.25, .10)], r=.16)
    front = lambda n, m: n.y > .3 and m.y > 2
    carve(body, 'front', [(0, 1.92), (1.06, 1.92), (.96, 2.52), (0, 2.52)], glass, M['glass'], where=front)
    carve(body, 'front', quad(0, .62, 1.22, 1.78), trim, M['trim'], where=front)
    for z in (1.32, 1.46, 1.60): carve(trim, 'front', quad(0, .60, z, z + .04), mat='olive', where=front)
    carve(body, 'front', quad(0, 1.3, .5, 1.06), trim, M['trim'], where=front)
    lamps(P, M, [quad(.70, 1.12, .82, 1.04)], [(quad(.73, .94, .85, 1.01), 'white'), (quad(.97, 1.09, .85, 1.01), 'amber')])
    for q in ([(1.72, 1.86), (2.88, 1.76), (2.74, 2.46), (1.72, 2.46)],): carve(body, 'side', q, glass, M['glass'], where=lambda n, m: abs(n.x) > .4 and m.y > 1.3)
    # The frame, tanks and mudguards under the bed.
    trim.box((-.55, .55), (-4.07, 1.4), (.82, 1.30), 'plastic', skip='t')
    for s in (1, -1):
        trim.box((s * .85 - .33, s * .85 + .33), (-.95, .15), (.62, 1.16), 'olive'); trim.box((s * .88 - .28, s * .88 + .28), (.22, .92), (.70, 1.14), 'steel')
        trim.box((s * .95 - .27, s * .95 + .27), (-2.92, -1.48), (1.18, 1.26), 'plastic')
        P['Lights_Rear'].box((s * .92 - .20, s * .92 + .20), (-4.16, -4.04), (.98, 1.16), M['red_dark'], skip='f')
        P['Lights_Rear'].box((s * .92 - .17, s * .92 + .02), (-4.20, -4.16), (1.01, 1.13), M['red'], skip='f'); P['Lights_Rear'].box((s * .92 + .05, s * .92 + .17), (-4.20, -4.16), (1.01, 1.13), 'amber', skip='f')
    trim.box((-1.2, 1.2), (-4.10, -3.98), (1.0, 1.12), 'plastic')
    P['Exhaust'].pipe([(-1.12, 1.24, 1.2), (-1.12, 1.24, 2.95)], .07, 'plastic', 5, True)
    lattice(P['Bull_Bar'], [[(-1.08, 3.20, z), (-.92, 3.38, z), (.92, 3.38, z), (1.08, 3.20, z)] for z in (1.10, 1.42, 1.74)] + [[(.46, 3.38, .80), (.46, 3.38, 1.74)], [(.92, 3.38, .80), (.92, 3.38, 1.74)]], .035, 'olive', 4)
    P['Bull_Bar'].box((-1.12, 1.12), (3.16, 3.36), (.66, .86), 'plastic')


def paint(at):
    dark = '3B473B'
    for y in (-3.5, -2.8, -2.1, -1.4, -.6, .2): at.line('sides', [(y, 1.82), (y, 3.1)], dark, 1.4)
    for k in range(17):  # the lacing along the foot of the canvas
        y = -4.05 + k * .30
        at.line('sides', [(y, 1.70), (y + .15, 1.90), (y + .30, 1.70)], 'A8AD9C', 1.2)
    at.line('rear', [(0, 1.8), (0, 3.1)], dark, 3); at.line('rear', [(-1.2, 1.8), (1.2, 1.8)], dark, 2)


lorry(HERE, 'fivetonner', (7.6, 2.50, 3.25), [(2.20, 'F'), (-2.20, 'R')], (.54, .36), '5A6650', build, paint, ((3.36, .76), (-4.10, .90)), .74, rim='7B826F', mirror=(1.12, 2.86, 1.80, (.20, .14, .56), .16),
      seams=[[(1.62, .8), (1.62, 2.6)], [(2.94, 1.0), (2.94, 1.76)]])

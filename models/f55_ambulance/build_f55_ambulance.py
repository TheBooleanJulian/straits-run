"""Builds the low-poly F55 army ambulance and writes f55_ambulance.blend and f55_ambulance.glb next to this file.

    blender --background --factory-startup --python models/f55_ambulance/build_f55_ambulance.py

../heavy.py does the work. Read off "Ford F-550 Combat Ambulance Reference Sheet".
"""
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))
sys.dont_write_bytecode = True
from carve import GREEN, WHITE
from extras import lattice
from heavy import carve, hull, lamps, lorry, quad

OLIVE = '4B5A4A'


def build(P, M):
    body, trim, glass = P['Body'], P['Trim'], P['Glass']
    hull(body, M['paint'], [(-3.57, 1.20, .78, 1.6, 2.78), (-.18, 1.20, .78, 1.6, 2.78)], r=.05)  # the box
    hull(body, M['paint'], [(-.18, 1.0, .62, 1.42, 2.20, .14), (.92, 1.0, .62, 1.42, 2.20, .14), ((1.52, 1.52, .98), .97, .62, 1.40, 2.16, .15)], r=.08)  # the cab
    hull(body, M['paint'], [(1.45, .99, .62, 1.30, 1.66, .10), (2.30, .98, .62, 1.26, 1.58, .10), ((2.72, 2.72, 2.62), .84, .62, 1.22, 1.48, .08)], r=.08)  # the bonnet
    front = lambda n, m: n.y > .25
    carve(body, 'front', [(0, 1.62), (.82, 1.52), (.72, 2.06), (0, 2.08)], glass, M['glass'], where=lambda n, m: n.y > .3 and .8 < m.y < 1.6)
    for q in (quad(-.02, .42, 1.44, 2.02), [(.50, 1.44), (1.36, 1.44), (1.02, 2.02), (.50, 2.02)]): carve(body, 'side', q, glass, M['glass'], where=lambda n, m: abs(n.x) > .4 and m.y > -.17)
    carve(body, 'front', quad(0, .58, .98, 1.40), trim, M['trim'], where=lambda n, m: front(n, m) and m.y > 2.2)
    for z in (1.08, 1.20, 1.32): carve(trim, 'front', quad(0, .54, z - .015, z + .015), mat='iron')
    carve(body, 'front', quad(0, 1.0, .5, .92), trim, M['trim'], where=lambda n, m: front(n, m) and m.y > 2.2)
    lamps(P, M, [quad(.60, .97, 1.0, 1.42)], [(quad(.63, .82, 1.04, 1.38), 'white'), (quad(.85, .97, 1.06, 1.36), 'amber')], sources=('Body',))
    lamps(P, M, [quad(.88, 1.14, .86, 1.0)], [(quad(.90, 1.02, .88, .98), 'red'), (quad(1.04, 1.12, .88, .98), 'amber')], rear=True, sources=('Body',))
    for q in (quad(.28, .72, 2.10, 2.46),): carve(body, 'rear', q, mat='dark')
    carve(body, 'side', quad(-.62, -.34, 2.10, 2.50), mat='dark')
    carve(body, 'front', quad(.62, 1.06, 2.56, 2.68), mat='lampred', where=lambda n, m: n.y > .8 and m.y < 0)
    carve(body, 'rear', quad(.62, 1.06, 2.56, 2.68), mat='lampred')
    trim.box((-1.1, 1.1), (-3.62, -3.50), (.58, .76), 'plastic')
    for y in (.2, 1.0): trim.box((.96, 1.08), (y - .35, y + .45), (.50, .58), 'plastic', skip='l'); trim.box((-1.08, -.96), (y - .35, y + .45), (.50, .58), 'plastic', skip='r')
    lattice(P['Bull_Bar'], [[(-.92, 2.70, 1.44), (-.80, 2.88, 1.44), (.80, 2.88, 1.44), (.92, 2.70, 1.44)], [(-.92, 2.70, .98), (-.80, 2.88, .98), (.80, 2.88, .98), (.92, 2.70, .98)], [(.45, 2.88, .66), (.45, 2.88, 1.44)], [(.80, 2.88, .66), (.80, 2.88, 1.44)]], .035, 'plastic', 4)
    P['Bull_Bar'].box((-.92, .92), (2.66, 2.88), (.58, .82), 'plastic')
    lattice(P['Roof_Rack'], [[(-1.0, -3.3, 2.96), (-1.0, -.45, 2.96), (1.0, -.45, 2.96), (1.0, -3.3, 2.96), (-1.0, -3.3, 2.96)], [(1.0, -3.0, 2.76), (1.0, -3.0, 2.96)], [(1.0, -.7, 2.76), (1.0, -.7, 2.96)]], .03, 'plastic', 3)
    P['Snorkel'].pipe([(1.02, 1.75, 1.34), (1.06, 1.45, 1.42), (1.0, 1.02, 2.12), (1.0, 1.02, 2.34)], .055, 'plastic', 4, True)
    P['Snorkel'].box((.93, 1.07), (.96, 1.18), (2.32, 2.46), 'plastic')


def paint(at):
    """A green cross on white, not the red one: that is protected by law."""
    for v, y in (('right', -1.85), ('left', -1.85), ('rear', .50), ('rear', -.50)):
        s, z = (.42, 1.85) if v != 'rear' else (.26, 1.72)
        at.rect(v, y - s, y + s, z - s, z + s, WHITE); at.rect(v, y - s * .72, y + s * .72, z - s * .24, z + s * .24, GREEN); at.rect(v, y - s * .24, y + s * .24, z - s * .72, z + s * .72, GREEN)
    at.line('rear', [(0, .8), (0, 2.75)], '2C352C', 3)


lorry(HERE, 'f55_ambulance', (6.5, 2.40, 3.0), [(1.975, 'F'), (-1.975, 'R')], (.46, .30), OLIVE, build, paint, ((2.88, .74), (-3.57, .90)), .64, arch=1.2, rim='8A8F95', mirror=(.92, 1.10, 1.46, (.20, .14, .34), .14), spread=.12,
      seams=[[(.46, .66), (.46, 2.1)], [(1.40, .8), (1.40, 1.40)], [(-2.9, .82), (-2.9, 2.7)], [(-.9, .82), (-.9, 2.7)]])

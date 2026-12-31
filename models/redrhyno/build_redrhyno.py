"""Builds the low-poly Redrhyno light fire engine and writes redrhyno.blend and redrhyno.glb next to this file.

    blender --background --factory-startup --python models/redrhyno/build_redrhyno.py

../heavy.py does the work. Read off "SCDF Red Rhino LFAV Reference Sheet".
"""
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))
sys.dont_write_bytecode = True
from carve import RED, WHITE, YELLOW, beacons
from extras import lattice
from heavy import carve, hull, lamps, lorry, quad
from carve import Vector

def build(P, M):
    body, trim, glass = P['Body'], P['Trim'], P['Glass']
    hull(body, M['paint'], [(-2.72, .96, .52, 1.25, 2.12), (-1.02, .96, .52, 1.25, 2.12)], r=.05)  # the equipment box
    hull(body, M['paint'], [(-1.02, .93, .46, 1.16, 1.98, .12), (.42, .93, .46, 1.16, 1.98, .12), ((1.20, 1.20, .52), .92, .46, 1.14, 1.92, .13)], r=.08)  # the cab
    hull(body, M['paint'], [(1.14, .93, .46, 1.05, 1.24, .05), (2.05, .92, .46, 1.0, 1.17, .05), ((2.62, 2.62, 2.56), .74, .46, .94, 1.06, .04)], r=.07)  # the bonnet
    front = lambda n, m: n.y > .25 and m.y > 1.9
    carve(body, 'front', [(0, 1.27), (.80, 1.22), (.70, 1.82), (0, 1.84)], glass, M['glass'], where=lambda n, m: n.y > .3 and .3 < m.y < 1.3)
    # The door openings go right through, over a cabin with its own floor, back and roof.
    door = [(-.88, .66), (.62, .66), (.88, 1.10), (.42, 1.80), (-.88, 1.80)]
    carve(body, 'side', door, where=lambda n, m: abs(n.x) > .4 and -1.02 < m.y < 1.2, drop=True)
    room, mid = P['Cabin'], Vector((0, -.1, 1.2))
    for q in ([(-.92, -.95, .64), (.92, -.95, .64), (.92, 1.0, .64), (-.92, 1.0, .64)], [(-.80, -.95, 1.86), (.80, -.95, 1.86), (.80, .5, 1.86), (-.80, .5, 1.86)], [(-.92, -.95, .64), (.92, -.95, .64), (.80, -.95, 1.86), (-.80, -.95, 1.86)], [(-.92, 1.0, .64), (.92, 1.0, .64), (.90, .98, 1.12), (-.90, .98, 1.12)]): room.face(q, 'cover', centre=mid, inward=True)
    for y in (-.62, .18):
        for s in (1, -1): room.box((s * .45 - .24, s * .45 + .24), (y - .20, y + .26), (.66, .98), 'rubber', skip='b'); room.box((s * .45 - .23, s * .45 + .23), (y - .30, y - .16), (.94, 1.58), 'rubber', (.8, .8), 'b')
    room.box((-.86, .86), (.74, .98), (.90, 1.16), 'plastic', skip='bf')
    carve(body, 'side', quad(-1.40, -1.06, 1.12, 1.98), mat='dark', where=lambda n, m: abs(n.x) > .6 and m.y < -1.02)  # the pump panel
    for z, col in ((1.72, 'red'), (1.50, 'amber'), (1.28, 'silver')):
        for s in (1, -1): trim.box((s * .965 - .02, s * .965 + .02), (-1.33, -1.13), (z, z + .12), col, skip='l' if s > 0 else 'r')
    carve(body, 'front', [(0, .98), (.42, .96), (.50, .84), (.42, .70), (0, .70)], trim, M['trim'], where=front)
    carve(trim, 'front', quad(.12, .34, .80, .84), mat='white', where=front)
    carve(body, 'front', quad(0, 1.0, .3, .66), trim, M['trim'], where=lambda n, m: n.y > .1 and m.y > 1.9)
    carve(trim, 'front', quad(0, .52, .46, .56), mat='silver', where=front)
    lamps(P, M, [[(.52, .80), (.90, .84), (.90, 1.00), (.52, .96)]], [([(.56, .83), (.86, .87), (.86, .97), (.56, .93)], 'white')], sources=('Body',))
    carve(body, 'rear', quad(0, .54, .74, 1.96), mat='dark', where=lambda n, m: n.y < -.8)
    for z in (.95, 1.15, 1.35, 1.55, 1.75): carve(body, 'rear', quad(0, .52, z, z + .03), mat='iron', where=lambda n, m: n.y < -.8)
    lamps(P, M, [quad(.70, .92, .66, 1.02)], [(quad(.72, .90, .86, 1.0), 'red'), (quad(.72, .90, .68, .82), 'white')], rear=True, sources=('Body',))
    trim.box((-.94, .94), (-2.76, -2.62), (.40, .56), 'plastic')
    for s in (1, -1): trim.box((s * .91 - .07, s * .91 + .07), (-.86, .92), (.40, .47), 'silver')
    body.box((-.74, .74), (.02, .36), (1.95, 2.03), M['paint'], (.92, .8), 'b')  # the light bar, on the front edge of the cab's roof
    beacons(lambda tag: P[tag], .20, 2.03, .60, ('lampred', 'white', 'lampred'), .16, .06)
    trim.pipe([(0, -.12, 1.96), (0, -.12, 2.12)], .07, 'plastic', 6, True)
    gun = P['Nozzle']
    gun.pipe([(0, -1.16, 2.08), (0, -1.16, 2.27)], .06, 'plastic', 5, True); gun.pipe([(0, -1.24, 2.26), (0, -.70, 2.33)], .05, 'silver', 5, True); gun.box((-.07, .07), (-.74, -.60), (2.27, 2.39), 'silver')


def paint(at):
    for v in ('right', 'left'):
        at.text(v, 'FIRE', -2.05, 1.30, .24, WHITE); at.text(v, 'RESCUE', -2.05, 1.08, .13, YELLOW)
        at.poly(v, [(1.25, .98), (2.55, .80), (2.55, .88), (1.25, 1.06)], YELLOW)
        at.poly(v, [(-2.7, .62), (-1.05, .62), (-1.05, .70), (-2.7, .70)], YELLOW)
        for y, z in ((-2.50, 1.75), (-2.14, 1.75), (-1.78, 1.75), (-2.32, 1.94), (-1.96, 1.94), (-1.60, 1.94), (-2.32, .92), (-1.96, .92)):  # a honeycomb of our own, dark on the red
            at.poly(v, [(y + .115 * a, z + .09 * b) for a, b in ((-1, 0), (-.5, 1), (.5, 1), (1, 0), (.5, -1), (-.5, -1))], '8E1016')
        at.line(v, [(-.80, .57), (-.30, .57), (-.24, .62), (-.18, .51), (-.12, .57), (.60, .57)], WHITE, 1.6)
    at.chevrons('rear', .56, .96, .66, 2.0, YELLOW, RED, .22)


lorry(HERE, 'redrhyno', (5.5, 1.96, 2.20), [(1.625, 'F'), (-1.625, 'R')], (.395, .26), RED, build, paint, ((2.63, .60), (-2.76, .48)), .48, arch=1.2, rim='2A2E34', mirror=(.84, .86, 1.14, (.19, .14, .16), .08), trim='1F232B', mirror_paint='silver')

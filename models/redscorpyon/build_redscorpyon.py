"""Builds the low-poly Redscorpyon three-wheeled fire scooter and writes redscorpyon.blend and redscorpyon.glb next to this file.

    blender --background --factory-startup --python models/redscorpyon/build_redscorpyon.py

../bike.py does the work. Read off "SCDF Red Scorpion Vehicle Reference Sheet".
"""
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))
sys.dont_write_bytecode = True
from bike import bars, bike, carve, hull, lamps, quad, screen, strobe
from carve import DARK, RED, WHITE, Vector

def build(P, M):
    """The sheet gives no sizes: 2.2 m long on a 1.55 m wheelbase is an estimate."""
    body, trim = P['Body'], P['Trim']
    hull(body, M['paint'], [(.26, .24, .34, .66, .92, .05), (.50, .29, .40, .66, .96, .08), (.76, .25, .46, .66, .86, .09), ((1.03, 1.08, .94), .08, .50, .58, .70, .03)], r=.05)  # the shield and nose
    hull(body, M['paint'], [(-.86, .15, .54, .66, .74, .02), (-.40, .20, .32, .54, .70, .03), (-.06, .15, .28, .44, .62, .03)], r=.03)  # the flanks under the seat
    hull(body, M['paint'], [(-.14, .16, .24, .30, .36, .01), (.32, .20, .24, .30, .38, .01)], r=.02)  # the step, painted dark below
    hull(trim, M['trim'], [(-.68, .15, .72, .80, .90, .02), (-.44, .19, .70, .76, .82, .03), (-.02, .13, .60, .68, .76, .03)], r=.03)  # the seat
    hull(trim, 'dark', [(-.80, .12, .24, .36, .48), (-.20, .15, .22, .30, .40)], r=.04)
    box = P['Top_Box']
    hull(box, M['paint'], [(-1.10, .22, .60, .84, 1.0, .03), (-.96, .28, .54, .84, 1.03, .04), (-.60, .26, .60, .84, 1.0, .04)], r=.05, floor=True)
    P['Lights_Rear'].box((-.17, .17), (-1.125, -1.06), (.68, .77), M['red'], (.8, 1), 'f')
    trim.pipe([(.20, -.36, .30), (.22, -.98, .42)], .055, 'silver', 6, True)
    carve(body, 'front', [(0, .50), (.10, .52), (.17, .66), (0, .64)], trim, M['trim'], where=lambda n, m: n.y > .1 and m.y > .6)
    carve(body, 'rear', quad(0, .4, .3, 1.0), mat=M['trim'], where=lambda n, m: n.y < -.5 and m.y > .1)  # the back of the shield
    carve(box, 'front', quad(0, .4, .5, 1.1), mat='white', where=lambda n, m: n.y > .3)
    lamps(P, M, [[(.05, .68), (.12, .67), (.25, .80), (.13, .84)]], [([(.075, .695), (.12, .69), (.22, .795), (.135, .82)], 'white')], sources=('Body',))
    screen(P, M, [(.22, .62, .90), (.25, .44, 1.18), (.16, .28, 1.44)])
    fork = P['Fork']
    fork.pipe([(-.21, .775, .30), (.21, .775, .30)], .03, 'iron', 4)
    for s in (1, -1):
        fork.pipe([(s * .10, .62, .62), (s * .13, .775, .32)], .03, 'iron', 4)
        hull_at(fork, M, s)
    bars(P, .30, .92, .36)
    P['Beacon_Front'].box((.24, .31), (.56, .64), (.86, .92), 'blue', (.8, .8)); P['Beacon_Front'].box((-.31, -.24), (.56, .64), (.86, .92), 'blue', (.8, .8))
    trim.pipe([(0, -1.02, .64), (0, -1.105, .50)], .03, 'plastic', 4)  # holds the number plate
    strobe(P, 0, -.86, 1.02, 1.42)


def hull_at(fork, M, s):
    """A mudguard over each front wheel."""
    x, w = s * .21, .065
    line = [(.52, .50), (.66, .62), (.90, .62), (1.05, .49)]
    for (y0, z0), (y1, z1) in zip(line, line[1:]):
        q = [(x - w, y0, z0), (x + w, y0, z0), (x + w, y1, z1), (x - w, y1, z1)]
        fork.face(q, 'plastic', centre=(P0 := Vector((x, .775, .30)))); fork.face(q, 'plastic', centre=P0, inward=True)


def paint(at):
    at.rect('sides', -1.2, -.58, .53, 1.05, WHITE); at.rect('rear', -.3, .3, .53, 1.05, WHITE)
    at.rect('top', -1.2, -.58, -.3, .3, WHITE)
    at.poly('sides', [(-.62, .2), (.27, .2), (.27, .72), (-.10, .72), (-.40, .64)], DARK)  # the frame between the nose and the tail
    at.rect('top', -.20, .27, -.3, .3, DARK)
    at.text('sides', 'FIRE', -.83, .80, .10, RED); at.squares('sides', -1.10, -.60, .62, 2, .05, RED, WHITE)
    at.text('front', 'FIRE', 0, .87, .04, WHITE)


bike(HERE, 'redscorpyon', (2.2, .84, 1.44), [('Wheel_FL', -.21, .775, .30, .11), ('Wheel_FR', .21, .775, .30, .11), ('Wheel_R', 0, -.775, .32, .16)], (.40, .90), 'C9232B', build, paint, (-1.12, .50), rim='8A8F95')

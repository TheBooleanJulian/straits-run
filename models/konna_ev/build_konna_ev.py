"""Builds the low-poly electric Konna and writes konna_ev.blend and konna_ev.glb next to this file.

    blender --background --factory-startup --python models/konna_ev/build_konna_ev.py

It is ../konna/build_konna.py with a closed nose, its own wheels and tail bar, a motor for an engine and a battery under the floor.
"""
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(os.path.dirname(HERE), 'konna'))
sys.dont_write_bytecode = True
import build_konna as konna
from lowpoly import views

POINTS = {'G0': (0, 2.170, .535), 'G1': (.610, 2.105, .535)}  # the opening is only the low intake
INTAKE = 'G0 G1 Km K0|G1 G2 K1 Km'


def draw_nose(px, line, grid):
    """The dotted intake, painted light on dark, and the outline of the charge cover on the car's left."""
    FRONT, (gx, gy) = views()[2], grid
    x, z = (gx - FRONT[0]) / 200 - 1.05, 1.2 - (gy - FRONT[1]) / 200
    edge = .610 + (.535 - z).clip(0, .091) * 1.374 + (.444 - z).clip(0, 1) * .27
    px[(abs(x) < edge + .009) & (z < .540) & (z > .380)] = (.14, .155, .18)
    for up in (.418, .462, .506):
        for k in range(-9, 10):
            if abs(k) * .068 < .60 + (.506 - up) * 1.3: px[(abs(x - k * .068) < .0155) & (abs(z - up) < .0105)] = (.60, .62, .65)
    a, b, c, d, r = -.510, -.235, .605, .758, .028
    ring = [(a + r, c), (b - r, c), (b, c + r), (b, d - r), (b - r, d), (a + r, d), (a, d - r), (a, c + r), (a + r, c)]
    line(FRONT, [(u, 0, w) for u, w in ring], 2, .35)


def nose(front, trim, mech): front.named(INTAKE, mech)


def engine(motor, extra):
    """The drive motor with its inverter and junction box under a plastic cover; the charger is what `Engine_Hybrid` holds."""
    motor.pipe([(-.34, 1.44, .38), (.30, 1.44, .38)], .135, 'steel', 8, True)
    motor.box((-.42, -.24), (1.30, 1.62), (.25, .55), 'alloy', (.85, .8), 'b')  # reduction gear
    motor.box((-.30, .36), (1.28, 1.62), (.50, .66), 'alloy', skip='b')  # inverter
    motor.box((-.33, .39), (1.25, 1.65), (.66, .775), 'cover', (.90, .80), 'b')
    motor.face([(-.10, 1.41, .777), (.16, 1.41, .777), (.16, 1.49, .777), (-.10, 1.49, .777)], 'steel')  # blank name plate
    motor.box((-.12, .28), (1.74, 1.91), (.45, .67), 'alloy', (.94, .9), 'b')  # junction box
    motor.face([(-.02, 1.79, .672), (.18, 1.79, .672), (.18, 1.85, .672), (-.02, 1.85, .672)], 'orange')
    for x in (-.04, .08, .20): motor.pipe([(x, 1.61, .60), (x, 1.69, .625), (x, 1.76, .60)], .016, 'orange')
    motor.pipe([(-.28, 1.34, .58), (-.485, 1.28, .56), (-.485, 1.04, .46)], .016, 'orange')
    extra.box((-.45, -.20), (1.74, 1.91), (.45, .65), 'steel', (.92, .9), 'b')
    extra.pipe([(-.32, 1.76, .60), (-.32, 1.68, .60), (-.32, 1.60, .52)], .016, 'orange')


def underside(p):
    """A flat battery case between the axles, and no exhaust."""
    p.box((-.60, .60), (-.88, .86), (.205, .184), 'steel', (.96, .97), 'b')
    for y in (-.56, -.20, .16, .52): p.box((-.55, .55), (y - .025, y + .025), (.184, .178), 'iron', (.98, .6), 'b')
    p.box((-.10, .10), (.86, .96), (.205, .190), 'orange', (.8, .8), 'b')  # cable to the motor
    for s in (1, -1):
        p.box((.73 * s - .05, .73 * s + .05), (-.88, .88), (.205, .188), 'plastic', (.7, .97), 'b')  # sill rails
        for y in (konna.AXLE, -konna.AXLE):  # wishbones out to the hubs
            p.face([(s * .22, y + .17, .172), (s * .22, y + .06, .172), (s * .67, y - .03, .200), (s * .67, y + .05, .200)], 'steel')
            p.face([(s * .22, y - .20, .172), (s * .22, y - .11, .172), (s * .67, y + .03, .202), (s * .67, y - .05, .202)], 'steel')
    for y in (1.08, -1.40): p.box((-.48, .48), (y - .06, y + .06), (.205, .165), 'iron', (.9, .6), 'b')  # subframes
    p.box((-.40, .30), (1.30, 1.62), (.205, .160), 'alloy', (.85, .8), 'b')  # foot of the motor
    p.box((-.48, .48), (1.76, 1.90), (.205, .185), 'plastic', (.92, .85), 'b')  # undertray


if __name__ == '__main__':
    konna.main('Konna_ev', HERE, POINTS, draw_nose, nose, engine, underside, blades=5, plate=(2.186, .462), glow=(.27, .75))
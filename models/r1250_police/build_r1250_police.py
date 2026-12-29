"""Builds the low-poly R1250 police touring motorcycle and writes r1250_police.blend and r1250_police.glb next to this file.

    blender --background --factory-startup --python models/r1250_police/build_r1250_police.py

../bike.py does the work. Read off "BMW R 1250 RT P Reference Sheet".
"""
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))
sys.dont_write_bytecode = True
from bike import bars, bike, carve, hull, lamps, lattice, quad, screen, strobe
from carve import BLUE, NAVY, WHITE

def build(P, M):
    body, trim = P['Body'], P['Trim']
    hull(body, M['paint'], [(.02, .20, .52, .74, .93, .05), (.38, .33, .38, .74, .98, .07), (.66, .31, .46, .74, .95, .09), ((.93, 1.00, .84), .12, .62, .76, .90, .04)], r=.05)  # the fairing
    hull(body, M['paint'], [(-.16, .16, .62, .80, .90, .04), (.10, .20, .60, .80, .98, .05), (.36, .20, .60, .80, 1.0, .05)], r=.05)  # the tank
    hull(body, M['paint'], [(-1.06, .12, .74, .84, .90, .02), (-.55, .17, .66, .78, .86, .02)], r=.03)  # the tail
    for s in (1, -1):  # the panniers
        q = P['Pannier_R' if s > 0 else 'Pannier_L']
        q.box((s * .32 - .13, s * .32 + .13), (-1.165, -.65), (.40, .80), M['paint'], (.80, .92))
        q.box((s * .30 - .10, s * .30 + .10), (-1.18, -1.165), (.64, .74), M['red'], (.9, 1), 'f')
    hull(trim, M['trim'], [(-.60, .14, .76, .84, .92, .02), (-.36, .17, .70, .78, .84, .02), (-.12, .13, .74, .80, .86, .02)], r=.03)  # the seat
    hull(trim, 'dark', [(-.42, .13, .30, .50, .70), (.345, .17, .26, .48, .66)], r=.05)  # the engine
    for s in (1, -1): trim.box((s * .30 - .13, s * .30 + .13), (.04, .28), (.36, .52), 'iron', (.9, .8))  # its two cylinders
    trim.box((-.10, .10), (-.80, -.36), (.24, .36), 'steel')
    trim.pipe([(.19, .05, .30), (.19, -.45, .26), (.21, -.98, .36)], .055, 'silver', 6, True)
    lattice(trim, [[(.26, .52, .66), (.42, .46, .60), (.42, .44, .36), (.24, .40, .28)]], .018, 'silver')
    lamps(P, M, [[(.05, .70), (.20, .74), (.27, .86), (.10, .84)]], [([(.09, .73), (.19, .765), (.235, .84), (.11, .82)], 'white')], sources=('Body',))
    lamps(P, M, [quad(0, .10, .76, .86)], [(quad(0, .09, .78, .84), 'red')], rear=True, sources=('Body',))
    screen(P, M, [(.20, .70, .92), (.24, .50, 1.18), (.15, .33, 1.43)])
    fork = P['Fork']
    for s in (1, -1): fork.pipe([(s * .10, .48, .90), (s * .10, .745, .31)], .026, 'steel', 4)
    hull(fork, M['paint'], [((.50, .50, .52), .075, .52, .58, .63, .01), (.80, .085, .60, .645, .685, .01), ((1.02, 1.02, 1.0), .06, .48, .53, .57, .01)], r=.02)
    bars(P, .34, .94, .40)
    P['Beacon_Front'].box((.21, .30), (.62, .74), (.93, 1.0), 'blue', (.8, .8)); P['Beacon_Front'].box((-.30, -.21), (.62, .74), (.93, 1.0), 'blue', (.8, .8))
    strobe(P, 0, -.86, .88, 1.36)


def paint(at):
    at.text('sides', 'POLICE', .47, .60, .09, NAVY); at.text('sides', 'POLICE', -.91, .61, .075, NAVY)
    at.squares('sides', -1.17, -.64, .50, 1, .063, NAVY, BLUE)
    at.text('front', 'POLICE', 0, .885, .035, NAVY)


bike(HERE, 'r1250_police', (2.23, .98, 1.43), [('Wheel_F', 0, .745, .31, .13), ('Wheel_R', 0, -.745, .32, .18)], (.44, .94), WHITE, build, paint, (-1.09, .56))

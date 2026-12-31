"""Builds the low-poly F800 police trail motorcycle and writes f800_police.blend and f800_police.glb next to this file.

    blender --background --factory-startup --python models/f800_police/build_f800_police.py

../bike.py does the work. Read off "BMW F 800 GS Police Reference Sheet".
"""
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))
sys.dont_write_bytecode = True
from bike import bars, bike, carve, hull, lamps, lattice, quad, screen, strobe
from carve import BLUE, DARK, NAVY, RED, WHITE

def build(P, M):
    body, trim = P['Body'], P['Trim']
    hull(body, M['paint'], [(-.14, .13, .74, .86, .92, .02), (.12, .20, .66, .86, 1.03, .05), (.40, .23, .66, .90, 1.05, .07), ((.62, .64, .56), .14, .80, .92, 1.03, .04)], r=.05)  # tank and shoulders
    hull(body, M['paint'], [((.54, .54, .56), .11, .86, .89, .93, .01), ((1.00, 1.03, 1.0), .05, .82, .835, .85, .005)], r=.012)  # the beak
    for s in (1, -1):
        q = P['Pannier_R' if s > 0 else 'Pannier_L']
        q.box((s * .32 - .13, s * .32 + .13), (-1.18, -.70), (.45, .83), M['paint'], (.84, .92))
        q.box((s * .32 - .05, s * .32 + .05), (-1.02, -.84), (.83, .85), 'plastic', skip='b')
    top = P['Top_Box']
    top.box((-.20, .20), (-1.06, -.66), (.95, 1.13), M['paint'], (.90, .88)); top.box((-.18, .18), (-1.04, -.60), (.91, .95), 'plastic')
    hull(trim, M['trim'], [(-1.0, .09, .80, .85, .90, .01), (-.60, .13, .78, .86, .93, .02), (-.30, .16, .76, .82, .88, .02), (-.06, .12, .78, .86, .92, .02)], r=.03)  # the seat and tail
    hull(trim, 'dark', [(-.34, .12, .36, .56, .78), (.34, .15, .32, .56, .76)], r=.05)  # the engine
    trim.box((-.12, .12), (.24, .42), (.40, .72), 'iron', (.9, .7))
    trim.pipe([(-.10, -.30, .46), (-.10, -.785, .34)], .04, 'silver', 4, True); trim.pipe([(.10, -.30, .46), (.10, -.785, .34)], .04, 'silver', 4, True)
    trim.pipe([(-.20, -.18, .40), (-.22, -.50, .48), (-.22, -.98, .66)], .05, 'silver', 6, True)
    lattice(trim, [[(.20, .46, .66), (.30, .42, .66), (.31, .14, .66), (.31, .12, .36), (.30, .40, .33), (.26, .47, .52)]], .020, 'silver')  # the crash bars
    lattice(trim, [[(.13, -.45, .84), (.22, -.70, .78), (.22, -1.02, .78)]], .012, 'plastic', 3)
    lamps(P, M, [[(.02, .93), (.12, .93), (.13, 1.01), (.02, 1.02)]], [(quad(.03, .11, .945, 1.0), 'white')], sources=('Body',))
    P['Lights_Rear'].box((-.10, .10), (-1.03, -.99), (.82, .88), M['red'], skip='f')
    screen(P, M, [(.13, .60, 1.02), (.17, .47, 1.22), (.11, .34, 1.40)])
    fork = P['Fork']
    for s in (1, -1): fork.pipe([(s * .10, .47, 1.0), (s * .10, .66, .64)], .028, 'brass', 4); fork.pipe([(s * .10, .66, .64), (s * .10, .785, .34)], .022, 'silver', 4)
    hull(fork, M['trim'], [((.58, .58, .60), .055, .62, .67, .71, .01), (.84, .065, .68, .715, .75, .01), ((1.03, 1.03, 1.02), .045, .61, .64, .67, .005)], r=.02)
    bars(P, .38, 1.0, .40, .10)
    P['Beacon_Front'].box((.15, .24), (.52, .62), (1.0, 1.07), 'blue', (.8, .8)); P['Beacon_Front'].box((-.24, -.15), (.52, .62), (1.0, 1.07), 'blue', (.8, .8))
    trim.pipe([(0, -.98, .84), (0, -1.115, .60)], .025, 'plastic', 4)  # holds the number plate
    strobe(P, 0, -.96, 1.12, 1.38)


def paint(at):
    at.text('sides', 'POLICE', -.94, .68, .075, NAVY); at.squares('sides', -1.19, -.69, .55, 1, .063, NAVY, BLUE)
    at.poly('sides', [(-.80, .615), (-.69, .615), (-.69, .78)], RED); at.poly('sides', [(.02, .985), (.34, .945), (.62, .88), (.36, .975)], DARK)
    at.text('sides', 'POLICE', .25, .87, .06, NAVY)
    at.text('rear', 'POLICE', 0, 1.01, .055, NAVY)


bike(HERE, 'f800_police', (2.31, .95, 1.40), [('Wheel_F', 0, .785, .34, .10), ('Wheel_R', 0, -.785, .33, .15)], (.44, 1.0), WHITE, build, paint, (-1.13, .60), rim='3A3F46', spokes=8, brake=True)

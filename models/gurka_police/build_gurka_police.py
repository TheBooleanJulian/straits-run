"""Builds the low-poly Gurka armoured police vehicle and writes gurka_police.blend and gurka_police.glb next to this file.

    blender --background --factory-startup --python models/gurka_police/build_gurka_police.py

../service.py says what each measurement means. Read off "Terradyne Gurkha MPV Reference Sheet".
"""
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))
sys.dont_write_bytecode = True
from extras import pods, several, spare
from liveries import police
from service import car

car(HERE, name='gurka_police', size=(6.02, 2.50, 2.55), long=6.20, wb=3.72, tyre=(.52, .34), raw=(-1.86, 1.74, -3.12, 2.75), kz=.955, tall=.17, trim='22262C', rim='7C828A', inset=.10, spokes=8,
    plan=[(0, .94), (.06, 1), (.74, 1), (.90, .95), (1, .80)], stations=(-2.75, .40, .75, 1.22, 2.25), cowl=1.22, roof=(-2.75, .75), low=1.0, crease=1.38, clad=1.0, arch=1.20, guard=1.14,
    tail=dict(mid=(.0, .0, .0, .01, .01), corner=(.05, .04, .04, .05, .06), lean=(.05, 0, .06, .10, .16)), nose=dict(mid=(.04, .03, .05, .05, .06), corner=(.34, .30, .26, .28, .30), lean=(.10, 0, .10, .14, .22)),
    sill=[(-3.12, .74), (2.2, .72), (2.75, .80)], belt=[(-3.12, 1.80), (-.1, 1.86), (1.15, 1.90), (2.25, 1.68), (2.75, 1.54)],
    rail=[(-3.12, .84, 2.52), (-2.75, .88, 2.60), (.40, .88, 2.62), (.75, .84, 2.56), (1.22, .94, 1.95), (2.25, .86, 1.78), (2.75, .74, 1.64)],
    top=[(-3.12, 2.56), (-2.75, 2.65), (.40, 2.67), (.75, 2.61), (1.22, 2.00), (2.25, 1.84), (2.75, 1.70)],
    lid=1.08, lid_x=.84, bumper=(1.12, 1.04), chin=(1.12, 1.04), glasstop=.10, rear_glass=[[(.08, 2.10), (.60, 2.10), (.60, 2.38), (.08, 2.38)]],
    windows=[[(a, 2.12), (a + .57, 2.12), (a + .57, 2.36), (a, 2.36)] for a in (-2.58, -1.66, -.82)] + [[(.17, 2.06), (.55, 1.94), (.88, 1.94), (.90, 2.04), (.66, 2.36), (.17, 2.36)]],
    grille=[[(0, 1.58), (.52, 1.57), (.60, 1.26), (0, 1.26)]], slats=[[(0, z + .014), (.50, z + .014), (.50, z - .014), (0, z - .014)] for z in (1.36, 1.46)],
    head=[([(.62, 1.55), (.66, 1.32), (.98, 1.34), (.98, 1.56)], [[(.67, 1.51), (.70, 1.38), (.92, 1.39), (.92, 1.52)]])],
    rear_lamp=[([(.94, 1.56), (.94, 1.12), (1.14, 1.12), (1.14, 1.56)], [([(.96, 1.54), (.96, 1.41), (1.12, 1.41), (1.12, 1.54)], 'red'), ([(.96, 1.39), (.96, 1.28), (1.12, 1.28), (1.12, 1.39)], 'amber'), ([(.96, 1.26), (.96, 1.14), (1.12, 1.14), (1.12, 1.26)], 'white')])], wrap=(.70, .20),
    patches=[([(1.28, 1.58), (2.05, 1.52), (2.02, 1.44), (1.30, 1.48)], 'side', 'dark'), ([(.42, .98), (.52, .98), (.52, .84), (.42, .84)], 'front', 'silver')],
    seams=[[(-.02, 1.05), (-.02, 2.44)], [(-.02, 2.44), (.66, 2.44)], [(1.0, 1.05), (1.0, 1.92)]], handles=[(.20, 1.80)], handle='dark', plates=(.92, .88), mirror=(1.02, 1.80), mirror_size=(.17, .15, .30), dark_mirrors=True,
    bar=(.30, .60, ('blue', 'white', 'lampred')), fits=(.86, 1.44, 1.03, 1.47, 1.03, 1.20), extra=several(spare(.12, 1.40, .40, .27, 'rubber'), pods([(0, -1.35, 2.54)], (.70, .70, .10), 'cover'), pods([(.60, -2.65, 2.52)], (.18, .2, .14), 'white')),
    paint=police(word=(-.60, 1.12, .30), band=(-2.85, .92, 1.56), size=.15))

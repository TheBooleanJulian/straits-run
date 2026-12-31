"""Builds the low-poly Kruzer police four-wheel drive and writes kruzer_police.blend and kruzer_police.glb next to this file.

    blender --background --factory-startup --python models/kruzer_police/build_kruzer_police.py

../service.py says what each measurement means. Read off "Singapore Police Land Cruiser Reference Sheet".
"""
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))
sys.dont_write_bytecode = True
from extras import several
from carve import lattice
from liveries import police
from service import car

def rails(d, add, parts, M, Y, Z, out):
    lattice(add('Roof_Rails'), [[(.66, Y(-1.95), Z(1.70)), (.66, Y(-1.78), Z(1.80)), (.66, Y(-.30), Z(1.80)), (.66, Y(-.08), Z(1.70))]], .022, 'silver', 3)


def lamps(d, add, parts, M, Y, Z, out):
    """The four small lamps by the roof rails, as parts of their own so that the game can flash them. Beacon_Front holds one on each side."""
    for name, sides, y, z in (('Beacon_Front', (1, -1), -.35, 1.835), ('Beacon_Rear_Left', (-1,), -1.85, 1.83), ('Beacon_Rear_Right', (1,), -1.85, 1.83)):
        p = add(name)
        for s in sides: p.box((s * .45 - .08, s * .45 + .08), (y - .045, y + .045), (z, z + .05), 'blue', (.88, .88), 'b')


car(HERE, name='kruzer_police', size=(4.95, 1.98, 1.85), wb=2.85, tyre=(.39, .26), raw=(-1.425, 1.45, -2.60, 2.20), kz=1.051, tall=.07, base='15181D', trim='101216', rim='A8AFB7',
    stations=(-1.75, -.30, .35, 1.05, 1.65), cowl=1.05, roof=(-1.75, .35), low=.45, crease=.80, arch=1.17,
    sill=[(-2.60, .32), (-1.9, .26), (1.9, .26), (2.20, .34)], belt=[(-2.60, 1.12), (-1.8, 1.19), (-.9, 1.17), (1.0, 1.10), (1.65, 1.06), (2.20, .99)],
    rail=[(-2.60, .64, 1.66), (-1.75, .69, 1.70), (-.30, .69, 1.71), (.35, .66, 1.65), (1.05, .80, 1.16), (1.65, .78, 1.12), (2.20, .72, 1.05)],
    top=[(-2.60, 1.70), (-1.75, 1.755), (-.30, 1.76), (.35, 1.70), (1.05, 1.20), (1.65, 1.17), (2.20, 1.10)],
    tail=dict(mid=(.03, .02, .02, .03, .03), corner=(.16, .12, .12, .14, .12), lean=(.05, 0, .03, .08, .34)),
    lid=.80, lid_x=.72, bumper=(.80, .78), chin=(.42, .42), rear_glass=[[(0, 1.25), (.70, 1.25), (.60, 1.61), (0, 1.63)]],
    windows=[[(-1.88, 1.30), (-1.80, 1.22), (-.95, 1.19), (-.95, 1.66), (-1.75, 1.65)], [(-.90, 1.19), (-.20, 1.17), (-.22, 1.66), (-.90, 1.66)], [(-.12, 1.17), (.85, 1.13), (.80, 1.22), (.33, 1.60), (-.12, 1.65)]],
    grille=[[(0, 1.06), (.50, 1.05), (.50, .80), (0, .80)]], slats=[[(0, z + .018), (.48, z + .018), (.48, z - .018), (0, z - .018)] for z in (.93,)],
    head=[([(.52, 1.04), (.52, .86), (1.0, .88), (1.0, 1.02)], [[(.55, 1.015), (.55, .885), (.96, .91), (.96, 1.0)]])],
    rear_lamp=[([(.42, 1.12), (.42, .92), (1.0, .92), (1.0, 1.12)], [([(.44, 1.10), (.44, .97), (1.0, .97), (1.0, 1.10)], 'red')])],
    patches=[([(0, .905), (.90, .905), (.90, .865), (0, .865)], 'rear', 'silver')],
    seams=[[(.88, .36), (.92, .85), (.84, 1.12)], [(-.13, .30), (-.17, 1.17)], [(-1.0, .60), (-1.17, 1.19)]], handles=[(.05, 1.0), (-.98, 1.02)], handle='cover',
    plates=(.53, .70), dark_mirrors=True, fits=(.80, .95, .78, 1.03, .56, .94), extra=several(rails, lamps),
    paint=police(word=(-.20, .60, .21), band=(-2.35, 1.0, .82), ink='F2F4F7', two='2E7BFF', size=.11))

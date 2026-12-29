"""Builds the low-poly Hylux police pick-up and writes hylux_police.blend and hylux_police.glb next to this file.

    blender --background --factory-startup --python models/hylux_police/build_hylux_police.py

../service.py says what each measurement means. Read off "Toyota Hilux SPF FRV Reference Sheet".
"""
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))
sys.dont_write_bytecode = True
from carve import Vector, lattice
from liveries import police
from service import car

def bed(d, add, bonnet, lid, body, M, Y, Z, rings):
    """The load bed: dark floor and walls inside the painted sides, and the hoop behind the cab."""
    back, cab, floor, top = Y(-2.65) + .05, Y(-1.10), Z(.78), Z(1.32)
    inner, foot, mid = .70, .66, Vector((0, (back + cab) / 2, top))
    lip = [q[4] for q in rings if q[4][1] < cab + .01]
    for p, q in zip(lip, lip[1:]):
        for s in (1, -1): body.face([(s * p[0], p[1], p[2]), (s * q[0], q[1], q[2]), (s * foot, q[1], floor), (s * foot, p[1], floor)], 'cover', centre=mid, inward=True)
    body.face([(-foot, back - .05, floor), (foot, back - .05, floor), (foot, cab, floor), (-foot, cab, floor)], 'cover', centre=mid, inward=True)
    body.face([(-foot, cab, floor), (foot, cab, floor), (.75, cab, top), (-.75, cab, top)], 'cover', centre=mid, inward=True)  # its front wall
    bar = add('Roll_Bar')
    lattice(bar, [[(-.66, Y(-1.22), top - .02), (-.58, Y(-1.22), Z(1.80)), (.58, Y(-1.22), Z(1.80)), (.66, Y(-1.22), top - .02)], [(.58, Y(-1.24), Z(1.78)), (.66, Y(-1.93), top - .02)]], .035, 'silver')


car(HERE, name='hylux_police', size=(5.26, 1.765, 1.795), wb=3.085, tyre=(.375, .24), raw=(-1.54, 1.54, -2.65, 2.38), kz=1.02, tall=.15, bed=bed,
    stations=(-1.60, -1.10, -1.09, -.50, .45, 1.00, 1.75), cowl=1.00, roof=(-1.09, .45), low=.55, crease=.88, arch=1.17,
    tail=dict(mid=(.01, .01, .01, .01, .01), corner=(.05, .05, .05, .05, .05), lean=(.04, 0, 0, .01, .01)), plan=[(0, .97), (.1, 1), (.80, 1), (.92, .965), (1, .88)],
    sill=[(-2.65, .52), (-2.1, .42), (1.9, .38), (2.38, .42)], belt=[(-2.65, 1.28), (-1.10, 1.28), (-1.09, 1.20), (.90, 1.20), (1.75, 1.14), (2.38, 1.00)],
    rail=[(-2.65, .79, 1.315), (-1.10, .79, 1.315), (-1.09, .62, 1.68), (-.50, .64, 1.71), (.45, .60, 1.66), (1.00, .70, 1.29), (1.75, .68, 1.22), (2.38, .60, 1.07)],
    top=[(-2.65, 1.315), (-1.10, 1.315), (-1.09, 1.72), (-.50, 1.76), (.45, 1.70), (1.00, 1.33), (1.75, 1.26), (2.38, 1.12)],
    lid=.70, lid_x=.71, bumper=(.86, .68), chin=(.86, .68), rear_glass=[[(0, 1.40), (.54, 1.40), (.52, 1.64), (0, 1.66)]],
    windows=[[(-.86, 1.27), (-.19, 1.23), (-.19, 1.65), (-.86, 1.65)], [(-.07, 1.23), (.84, 1.20), (.82, 1.28), (.40, 1.63), (-.07, 1.65)]],
    grille=[[(0, 1.04), (.42, 1.03), (.42, .87), (0, .87)]], slats=[[(0, .965), (.36, .965), (.36, .945), (0, .945)]],
    head=[([(.44, 1.05), (.46, .88), (.88, .88), (.88, 1.10), (.62, 1.09)], [[(.48, 1.03), (.50, .91), (.74, .91), (.74, 1.06)]])], amber=[[(.77, 1.07), (.77, .91), (.88, .92), (.88, 1.08)]],
    rear_lamp=[([(.72, 1.16), (.72, .80), (.95, .80), (.95, 1.16)], [([(.74, 1.14), (.74, .95), (.95, .95), (.95, 1.14)], 'red'), ([(.74, .91), (.74, .83), (.86, .83), (.86, .91)], 'white')])],
    patches=[([(0, .62), (.80, .62), (.80, .50), (0, .50)], 'rear', 'silver')],
    seams=[[(1.00, .42), (1.00, .86), (.92, 1.20)], [(-.09, .42), (-.11, 1.22)], [(-1.06, .80), (-1.09, 1.27)], [(-1.09, .42), (-1.00, .72), (-1.06, .80)]], handles=[(.06, 1.10), (-.82, 1.12)],
    plates=(.55, .83), bar=(-.46, .56, ('blue', 'white', 'lampred')), dark_mirrors=True, fits=(.80, 1.0, .82, 1.05, .80, .87), handle='dark',
    paint=police(word=(-.05, .60, .21), band=(-2.35, .95, .92), tail=1.02))

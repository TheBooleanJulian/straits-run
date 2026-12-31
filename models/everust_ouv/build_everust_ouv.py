"""Builds the low-poly Everust army utility vehicle and writes everust_ouv.blend and everust_ouv.glb next to this file.

    blender --background --factory-startup --python models/everust_ouv/build_everust_ouv.py

../service.py says what each measurement means. Read off "Ford Everest OUV Reference Sheet".
"""
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))
sys.dont_write_bytecode = True
from extras import bullbar, rack, several, snorkel
from liveries import plain
from service import car

car(HERE, name='everust_ouv', size=(4.74, 1.90, 1.85), long=4.90, wb=2.85, tyre=(.39, .255), raw=(-1.42, 1.33, -2.57, 2.00), kz=.949, tall=.24, base='4B5A4A',
    stations=(-1.90, -.50, .25, 1.05, 1.50), cowl=1.05, roof=(-1.90, .25), low=.66, crease=1.0, arch=1.17, spokes=6,
    tail=dict(mid=(.03, .02, .02, .03, .03), corner=(.16, .12, .12, .13, .12), lean=(.06, 0, .04, .07, .34)),
    sill=[(-2.57, .60), (-2.0, .50), (1.75, .48), (2.00, .52)], belt=[(-2.57, 1.38), (-2.0, 1.43), (-.9, 1.41), (.75, 1.36), (1.4, 1.32), (2.00, 1.16)],
    rail=[(-2.57, .63, 1.86), (-1.90, .67, 1.90), (-.50, .67, 1.90), (.25, .63, 1.85), (1.05, .78, 1.42), (1.50, .76, 1.38), (2.00, .68, 1.23)],
    top=[(-2.57, 1.90), (-1.90, 1.945), (-.50, 1.95), (.25, 1.90), (1.05, 1.47), (1.50, 1.44), (2.00, 1.30)],
    lid=.86, lid_x=.71, bumper=(.92, .84), chin=(.90, .60), rear_glass=[[(0, 1.47), (.66, 1.47), (.58, 1.80), (0, 1.82)]],
    windows=[[(-1.97, 1.47), (-1.22, 1.44), (-1.14, 1.85), (-1.75, 1.84)], [(-1.14, 1.44), (-.35, 1.41), (-.35, 1.86), (-1.06, 1.86)], [(-.23, 1.41), (.70, 1.38), (.62, 1.50), (.22, 1.80), (-.23, 1.85)]],
    grille=[[(0, 1.21), (.46, 1.20), (.46, .92), (0, .92)]],
    head=[([(.49, 1.21), (.49, 1.02), (.95, 1.02), (.95, 1.20)], [[(.52, 1.18), (.52, 1.05), (.90, 1.05), (.90, 1.17)]])],
    rear_lamp=[([(.73, 1.37), (.73, 1.02), (.96, 1.02), (.96, 1.37)], [([(.75, 1.35), (.75, 1.23), (.96, 1.23), (.96, 1.35)], 'red'), ([(.75, 1.20), (.75, 1.04), (.89, 1.04), (.89, 1.20)], 'white')])],
    seams=[[(.72, .58), (.74, 1.0), (.72, 1.36)], [(-.24, .54), (-.27, 1.40)], [(-1.0, .85), (-1.22, 1.10), (-1.24, 1.43)]], handles=[(-.05, 1.25)], handle='dark', plates=(.70, .94), mirror=(.60, 1.42),
    fits=(.80, 1.11, .84, 1.29, .82, 1.08), extra=several(rack(-2.02, .02, .62, 1.84, .08, bars=0), snorkel([(.90, 1.28, 1.16), (.88, .98, 1.20), (.76, .66, 1.66), (.76, .66, 1.86)]), bullbar(2.27, .78, .62, 1.17)), paint=plain)

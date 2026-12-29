"""Builds the low-poly Imprezza police saloon and writes imprezza_police.blend and imprezza_police.glb next to this file.

    blender --background --factory-startup --python models/imprezza_police/build_imprezza_police.py

../service.py says what each measurement means. Read off "Singapore Police Subaru Impreza Reference Sheet".
"""
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))
sys.dont_write_bytecode = True
from liveries import police
from lowpoly import cast
from service import car

def scoop(d, add, parts, M, Y, Z, out):
    """The air intake on the bonnet. It lifts with it."""
    y0, y1 = Y(1.02), Y(1.26)
    lid, w = parts['Bonnet'], .25
    skin = cast(lid)
    z = lambda y: skin((0, y, 3), (0, 0, -1)).z
    lid.face([(-w, y1, z(y1) + .055), (w, y1, z(y1) + .055), (w * .8, y0, z(y0)), (-w * .8, y0, z(y0))], M['paint'])
    lid.face([(-w, y1, z(y1) - .01), (w, y1, z(y1) - .01), (w, y1, z(y1) + .055), (-w, y1, z(y1) + .055)], 'dark')
    for s in (1, -1): lid.face([(s * w, y1, z(y1) - .01), (s * w, y1, z(y1) + .055), (s * w * .8, y0, z(y0))], M['paint'])


car(HERE, name='imprezza_police', size=(4.46, 1.74, 1.45), wb=2.52, tyre=(.32, .205), raw=(-1.26, 1.03, -2.10, 1.83), kz=.967, tall=.16, saloon=True,
    stations=(-1.60, -1.08, -.50, .18, .80, 1.20), cowl=.80, roof=(-1.08, .18), deck=-1.60, low=.40, crease=.72, arch=1.16, tail=dict(mid=(.04, .03, .03, .04, .04), corner=(.24, .20, .20, .22, .24), lean=(.08, 0, .02, .07, .08)),
    sill=[(-2.10, .35), (-1.6, .28), (1.4, .25), (1.83, .29)], belt=[(-2.10, .97), (-1.6, 1.04), (-1.24, 1.05), (-.1, 1.02), (.65, .98), (1.2, .92), (1.83, .76)],
    rail=[(-2.10, .62, 1.05), (-1.60, .62, 1.095), (-1.08, .53, 1.40), (-.50, .55, 1.44), (.18, .53, 1.39), (.80, .68, 1.015), (1.20, .66, .965), (1.83, .54, .82)],
    top=[(-2.10, 1.08), (-1.60, 1.125), (-1.08, 1.46), (-.50, 1.50), (.18, 1.45), (.80, 1.05), (1.20, 1.01), (1.83, .88)],
    lid=.72, lid_x=.60, bumper=(.60, .70), windows=[[(-1.22, 1.07), (.55, 1.01), (.40, 1.14), (.08, 1.35), (-.35, 1.415), (-.90, 1.41), (-1.05, 1.32)]],
    pillars=[[(-.44, .9), (-.35, .9), (-.39, 1.6), (-.48, 1.6)]],
    grille=[[(0, .80), (.33, .79), (.29, .65), (0, .65)], [(0, .49), (.40, .49), (.40, .35), (0, .35)], [(.53, .46), (.72, .46), (.72, .35), (.53, .35)]], slats=[[(0, .735), (.10, .735), (.10, .71), (0, .71)]],
    head=[([(.40, .80), (.40, .68), (.52, .61), (.88, .66), (.88, .82), (.58, .85)], [[(.44, .79), (.44, .69), (.53, .64), (.69, .66), (.69, .81), (.58, .82)]])], amber=[[(.72, .81), (.72, .67), (.88, .68), (.88, .80)]],
    rear_lamp=[([(.48, .99), (.46, .75), (.88, .75), (.88, .99)], [([(.51, .97), (.49, .85), (.88, .85), (.88, .97)], 'red'), ([(.50, .83), (.50, .77), (.68, .77), (.68, .83)], 'white')])],
    seams=[[(.62, .36), (.66, .80), (.60, .99)], [(-.32, .32), (-.34, 1.03)], [(-1.0, .62), (-1.12, 1.06)]], handles=[(-.16, .955), (-.98, .975)], plates=(.55, .77), mirror=(.42, 1.05),
    bar=(-.21, .50, ('blue', 'white', 'lampred')), fits=(.70, .74, .70, .91, .58, .80), extra=scoop, paint=police(word=(-.20, .50, .19), band=(-1.70, .62, .80), tail=.89, size=.105))

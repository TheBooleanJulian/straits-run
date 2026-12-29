"""Builds the low-poly Sprynter ambulance and writes sprynter_ambulance.blend and sprynter_ambulance.glb next to this file.

    blender --background --factory-startup --python models/sprynter_ambulance/build_sprynter_ambulance.py

../service.py says what each measurement means. Read off "SCDF Ambulance Reference Sheet".
"""
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))
sys.dont_write_bytecode = True
from carve import beacons
from liveries import ambulance
from service import car

def tail_bar(d, add, parts, M, Y, Z, out):
    """The second light bar, over the back doors."""
    p = add('Beacon_Rear')
    y, z = Y(-3.02), Z(2.47)
    p.box((-.72, .72), (y - .12, y + .12), (z - .02, z + .10), 'blue', (.97, .8), 'b')
    p = add('Roof_Kit')
    p.box((-.32, .32), (Y(-1.6), Y(-.9)), (2.59, 2.66), 'white', (.9, .9), 'b')


car(HERE, name='sprynter_ambulance', size=(6.00, 2.00, 2.60), wb=3.80, tyre=(.365, .235), raw=(-1.87, 1.43, -3.22, 2.50), kz=1.04, tall=.14, inset=.02,
    plan=[(0, .965), (.05, 1), (.78, 1), (.90, .965), (1, .88)], stations=(-2.90, .50, 1.00, 1.22, 1.85, 2.0), cowl=1.85, roof=(-2.90, 1.22), low=.56, crease=.95, clad=.56, arch=1.18, guard=1.10, spokes=8,
    tail=dict(mid=(.01, .01, .01, .01, .02), corner=(.06, .05, .05, .06, .08), lean=(.04, 0, 0, .02, .14)), nose=dict(mid=(.08, .07, .07, .09, .12), corner=(.32, .30, .30, .30, .26), lean=(.05, 0, 0, .05, .12)),
    sill=[(-3.22, .42), (-2.4, .33), (1.9, .34), (2.50, .42)], belt=[(-3.22, 1.42), (1.30, 1.42), (1.85, 1.38), (2.15, 1.20), (2.50, 1.06)],
    rail=[(-3.22, .82, 2.41), (-2.90, .84, 2.43), (.50, .84, 2.43), (1.00, .80, 2.34), (1.22, .74, 2.14), (1.85, .82, 1.47), (2.15, .77, 1.31), (2.50, .68, 1.11)],
    top=[(-3.22, 2.46), (-2.90, 2.50), (.50, 2.50), (1.00, 2.42), (1.22, 2.22), (1.85, 1.53), (2.15, 1.39), (2.50, 1.19)],
    lid=.78, lid_x=.84, bumper=(.80, .76), chin=(.80, .76), windows=[[(-1.15, 1.46), (.22, 1.46), (.25, 2.14), (-1.15, 2.14)], [(.55, 1.52), (1.50, 1.45), (1.46, 1.58), (1.08, 2.02), (.98, 2.10), (.47, 2.12)]],
    pillars=[[(-.48, 1.4), (-.43, 1.4), (-.43, 2.2), (-.48, 2.2)], [(1.02, 1.4), (1.07, 1.4), (1.07, 2.2), (1.02, 2.2)]],
    grille=[[(0, 1.09), (.48, 1.08), (.54, .82), (0, .82)]], slats=[[(0, z + .01), (.46, z + .01), (.46, z - .01), (0, z - .01)] for z in (.91, 1.0)],
    head=[([(.52, 1.07), (.56, .87), (1.0, .87), (1.0, 1.20), (.80, 1.16)], [[(.57, 1.04), (.60, .91), (.94, .92), (.94, 1.14), (.80, 1.11)]])],
    rear_lamp=[([(.86, 1.38), (.86, .80), (1.02, .80), (1.02, 1.38)], [([(.875, 1.36), (.875, 1.16), (1.02, 1.16), (1.02, 1.36)], 'red'), ([(.875, 1.13), (.875, 1.01), (.985, 1.01), (.985, 1.13)], 'white'), ([(.875, .98), (.875, .83), (.985, .83), (.985, .98)], 'amber')])], wrap=(.62, .20),
    seams=[[(.30, .36), (.30, 2.36)], [(-1.17, .36), (-1.17, 2.36)], [(1.46, .95), (1.44, 1.44)], [(.40, .36), (.42, 1.2)]], handles=[(.56, 1.30), (.16, 1.30)], handle='dark', plates=(.60, .62), mirror=(1.40, 1.50), mirror_size=(.18, .15, .34), dark_mirrors=True,
    fits=(.84, 1.0, .92, 1.25, .92, 1.06), bar=(.80, .72, ('blue', 'blue', 'lampred'), 2.44), rear_glass=[[(.05, 1.52), (.68, 1.52), (.64, 2.08), (.05, 2.10)]], extra=tail_bar, paint=ambulance)

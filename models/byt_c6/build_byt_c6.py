"""Builds the low-poly BYT C6 electric bus and writes byt_c6.blend and byt_c6.glb next to this file.

    blender --background --factory-startup --python models/byt_c6/build_byt_c6.py

../bus.py does the work. Read off "BYD C6 Singapore Bus Reference Sheet".
"""
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))
sys.dont_write_bytecode = True
from bus import bus

bus(HERE, 'byt_c6', 8.61, 4.8, 2.12, 3.35, doors=[(.22, .92), (3.95, 1.20)], boxes=[(2.2, 1.0, .92, .45), (4.3, .75, .70, .26), (6.4, 1.05, .92, .45)], head='stack', tail_lamps='dots', vents=True)

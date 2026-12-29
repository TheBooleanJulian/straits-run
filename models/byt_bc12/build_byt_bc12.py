"""Builds the low-poly BYT BC12 electric bus and writes byt_bc12.blend and byt_bc12.glb next to this file.

    blender --background --factory-startup --python models/byt_bc12/build_byt_bc12.py

../bus.py does the work. Read off "BYD BC12A04 Singapore Bus Reference Sheet".
"""
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))
sys.dont_write_bytecode = True
from bus import bus

bus(HERE, 'byt_bc12', 11.995, 6.0, 3.07, 3.25, doors=[(.50, 1.30), (5.70, 1.25), (10.05, 1.15)], boxes=[(2.7, 1.55, .92, .35), (6.3, .65, .62, .16), (9.6, 1.75, .92, .33)], head='row', tail_lamps='bars')

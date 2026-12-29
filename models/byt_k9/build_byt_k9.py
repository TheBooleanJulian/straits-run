"""Builds the low-poly BYT K9 electric bus and writes byt_k9.blend and byt_k9.glb next to this file.

    blender --background --factory-startup --python models/byt_k9/build_byt_k9.py

../bus.py does the work. Read off "Singapore BYD K9 Bus Reference Sheet".
"""
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))
sys.dont_write_bytecode = True
from bus import bus

bus(HERE, 'byt_k9', 12.0, 6.05, 3.30, 3.35, doors=[(.40, 1.30), (5.40, 1.30), (9.45, 1.15)], boxes=[(3.0, 1.45, .92, .45), (5.9, .85, .70, .26), (8.7, 1.45, .92, .45)], head='stack', tail_lamps='dots')

"""Builds the low-poly Lynkker LM312 electric bus and writes lynkker_lm312.blend and lynkker_lm312.glb next to this file.

    blender --background --factory-startup --python models/lynkker_lm312/build_lynkker_lm312.py

../bus.py does the work. Read off "Linkker LM312 Electric Bus Reference Sheet".
"""
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))
sys.dont_write_bytecode = True
from bus import bus

bus(HERE, 'lynkker_lm312', 10.20, 5.1, 2.78, 3.35, doors=[(.35, 1.20), (4.55, 1.25), (8.02, 1.0)], boxes=[(2.4, 1.15, .92, .45), (4.8, .75, .70, .24), (7.3, 1.20, .92, .45)], head='stack3', tail_lamps='hook')

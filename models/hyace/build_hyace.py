"""Builds the low-poly Hyace goods van and writes hyace.blend and hyace.glb next to this file.

    blender --background --factory-startup --python models/hyace/build_hyace.py

../lowpoly.py explains the axes and holds everything the cars share.
"""
import math
import os
import sys

import bpy
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))
sys.dont_write_bytecode = True
import lowpoly
from lowpoly import *  # noqa: E402,F403

# 5.380 m long, 1.880 m wide, 2.285 m tall, 3.110 m between the axles. Measured off the sheet's side view against the wheelbase; its overhangs are
# drawn 14% long and are shortened to the stated length. Its front and rear views are drawn low for their width: heights come from the side view.
AXLE, TYRE_R, TRACK_HALF, LOW = 1.555, .38, .815, .275
lowpoly.SWATCHES['chrome'] = 'E6EAEE'


def along(a, b, t): return tuple(p + (q - p) * t for p, q in zip(a, b))


def level(a, b, z): return along(P[a], P[b], (z - P[a][2]) / (P[b][2] - P[a][2]))  # where the edge a-b passes height z


def flatten(a, b, c, d, axis):
    """Moves point d along one axis into the plane of a, b and c."""
    p, q, r, s = (Vector(P[k]) for k in (a, b, c, d))
    n = (q - p).cross(r - p)
    s[axis] -= n.dot(s - p) / n[axis]
    P[d] = tuple(s)


# ---------------------------------------------------------------- points (right-hand side)
P = {
    # roof, front to back: 0 = centre line, 1 = edge
    'RF0': (0, 1.500, 2.120), 'RF1': (.705, 1.420, 2.095), 'RN0': (0, 1.160, 2.232), 'RN1': (.700, 1.120, 2.190), 'RM0': (0, .620, 2.285), 'RM1': (.700, .620, 2.232),
    'RR0': (0, -1.900, 2.285), 'RR1': (.700, -1.900, 2.232), 'RB0': (0, -2.340, 2.262), 'RB1': (.700, -2.310, 2.212),
    # rounded top of the tailgate, and the rear window
    'SP0': (0, -2.462, 2.185), 'SP1': (.728, -2.425, 2.150), 'GT0': (0, -2.502, 2.075), 'GT1': (.752, -2.465, 2.062),
    # windscreen base
    'WB0': (0, 2.190, 1.565), 'WBm': (.500, 2.150, 1.562), 'WB1': (.825, 2.040, 1.545),
    # side windows: w = bottom, t = top; a = the sliding door's front edge, b = the front door's back edge
    'w0': (.900, -2.400, 1.455), 'w1': (.901, -.894, 1.450), 'w2a': (.901, .180, 1.448), 'w2c': (.876, .369, 1.590), 't2a': (.783, .552, 2.100), 't1': (.782, -.894, 2.105), 't0': (.780, -2.330, 2.105),
    'w2b': (.882, .930, 1.555), 'w6': (.885, 1.985, 1.455), 't2b': (.783, .843, 2.100), 't4': (.786, 1.415, 2.080), 't5': (.808, 1.657, 1.925),
    # shoulder
    'h1': (.934, -2.380, 1.185), 'h2': (.936, -.894, 1.185), 'h3': (.936, .670, 1.175), 'h4': (.932, 1.720, 1.145),
    # doors: the low crease and the top of the sill
    'd1': (.940, -.894, .560), 'd2': (.940, .670, .560), 'd3': (.940, 1.000, .600), 'l1': (.932, -.980, .345), 'l2': (.932, .980, .345),
    # bonnet
    'HC': (0, 2.410, 1.448), 'HE': (.800, 2.215, 1.445), 'HM0': (0, 2.600, 1.320), 'HM1': (.590, 2.505, 1.322), 'HL': (0, 2.680, 1.135), 'HS': (.590, 2.598, 1.135),
    # headlamp, folded round the corner: P12 top inner, P3 bottom inner, PT and PB the corner, P1 and P4 top and bottom on the wing
    'P12': (.640, 2.565, 1.200), 'P3': (.607, 2.625, .975), 'PT': (.835, 2.440, 1.255), 'PB': (.862, 2.480, .980), 'P1': (.915, 2.228, 1.300), 'P4': (.932, 2.228, .985),
    # nose: grille G, intake Q, lip L; bumper corner N and its back edge K
    'G0': (0, 2.672, 1.108), 'G1': (.605, 2.592, 1.098), 'G2': (.605, 2.675, .600), 'G3': (0, 2.735, .600), 'Q2': (.605, 2.688, .390), 'Q3': (0, 2.752, .390),
    'NM': (.890, 2.515, .620), 'NB': (.880, 2.500, .280), 'KM': (.940, 2.228, .620), 'KB': (.932, 2.228, .280), 'L0': (0, 2.755, .280), 'L1': (.605, 2.690, .280),
    # tail: foot of the window GB, crease M, foot of the tailgate B; lamp corner LC and side LS; painted corner under it D
    'GB0': (0, -2.590, 1.372), 'GB1': (.812, -2.540, 1.372), 'M0': (0, -2.612, .750), 'M1': (.806, -2.562, .750), 'B0': (0, -2.602, .545), 'B1': (.800, -2.552, .545),
    'LCt': (.893, -2.500, 1.372), 'LCb': (.914, -2.522, .750), 'LSt': (.912, -2.425, 1.372), 'LSb': (.938, -2.445, .750), 'DC': (.918, -2.518, .545), 'DS': (.940, -2.395, .545),
    # rear bumper: ledge E, foot F
    'E0': (0, -2.625, .530), 'E1': (.802, -2.576, .530), 'E2': (.928, -2.538, .530), 'F0': (0, -2.612, .280), 'F1': (.798, -2.563, .280), 'F2': (.920, -2.525, .280), 'F3': (.936, -2.395, .280),
}
flatten('P12', 'P3', 'PB', 'PT', 1); flatten('PT', 'PB', 'P4', 'P1', 0)
for n, z in ((1, 1.060), (2, .860)):  # the lamp's pale band
    P[f'K{n}'], P[f'LC{n}'], P[f'LS{n}'] = level('GB1', 'M1', z), level('LCt', 'LCb', z), level('LSt', 'LSb', z)
P['K0'] = level('GB0', 'M0', 1.060)
for n, z in (('t', 2.045), ('u', 1.500), ('b', 1.425)):  # the rear window, set in from the tailgate's edges with its lower corners cut
    P[f'q{n}0'], (x, y, _) = level('GT0', 'GB0', z), level('GT1', 'GB1', z)
    P[f'q{n}1'] = along(P[f'q{n}0'], (x, y, z), {'t': .955, 'u': .955, 'b': .88}[n])
ARCH = [(-.460, LOW), (-.440, .47), (-.315, .720), (-.118, .832), (.118, .832), (.315, .720), (.440, .47), (.460, LOW)]

BODY = '''RF0 RF1 RN1 RN0|RN0 RN1 RM1 RM0|RM0 RM1 RR1 RR0|RR0 RR1 RB1 RB0
RF1 WB1 t5|WB1 w6 t5|RF1 t5 t4|RF1 t4 RN1|RN1 t4 t2b|RN1 t2b RM1|RM1 t2b t2a|RM1 t2a t1|RM1 t1 RR1|RR1 t1 t0|RR1 t0 RB1
RB1 t0 SP1|SP1 t0 GT1|GT1 t0 LCt GB1|t0 w0 LCt|w0 LSt LCt|w0 h1 LSt|LSt h1 LSb
w2b t2b t2a w2c|w6 w2b h3 h4|w2b w2c w2a h3|w2a w1 h2 h3|w1 w0 h1 h2|WB1 w6 P1 HE|w6 h4 P1|HE P1 PT|HE PT P12
h2 h3 d2 d1|h3 h4 d3 d2|d1 d2 l1|d2 l2 l1|d2 d3 l2|l1 l2 f0 r7|r6 l1 r7|l2 f1 f0
h4 f2 d3|h4 f3 f2|h4 P1 f4 f3|P1 f5 f4|P1 P4 f5|d3 f2 f1 l2|P4 KM f6 f5|KM KB f7 f6
h2 d1 r5|r5 d1 l1 r6|h2 r5 r4|h2 r4 r3|h2 r3 h1|h1 r3 r2|h1 r2 LSb|LSb r2 DS|DS r2 r1|DS r1 r0 F3|M1 LCb DC B1|LCb LSb DS DC'''
BONNET = 'WB0 WBm HC|WBm HE HC|WBm WB1 HE|HC HE HM1|HC HM1 HM0|HE P12 HM1|HM1 P12 HS|HM0 HM1 HS HL'
TAILGATE = 'RB0 RB1 SP1 SP0|SP0 SP1 GT1 GT0|GT0 GT1 qt1 qt0|GT1 GB1 qu1 qt1|GB1 qb1 qu1|GB0 GB1 qb1 qb0|GB0 GB1 K1 K0|K0 K1 K2 M1 M0|M0 M1 B1 B0'
REAR_WINDOW = 'qt0 qt1 qu1 qb1 qb0'
BUMPER_FRONT = 'P3 PB NM G2|PB P4 KM NM|NM KM KB NB|G2 NM NB Q2|Q2 NB L1|Q3 Q2 L1 L0'
INTAKE = 'G3 G2 Q2 Q3'
BUMPER_REAR = 'B0 B1 E1 E0|B1 DC E2 E1|DC DS E2|E0 E1 F1 F0|E1 E2 F2 F1|E2 DS F3 F2'
GLASS = 'RF0 RF1 WBm WB0|RF1 WB1 WBm|w0 t0 t1 w1|w1 t1 t2a w2c w2a|w2b t2b t4 t5 w6'
GRILLE = 'G0 G1 P3 G2 G3'
NOSE = 'HL HS G1 G0|HS P12 G1|P12 P3 G1'
HEADLIGHT = 'P12 P3 PB PT|PT PB P4 P1'
FLOOR = 'L0 L1 NB KB f7|F0 F1 F2 F3 r0'
INNER = '''w0 t0 t1 w1|RB1 t0 SP1|SP1 t0 GT1|GT1 t0 LCt GB1|t0 w0 LCt|w0 LSt LCt|w0 h1 LSt|LSt h1 LSb|w1 w0 h1 h2
h2 r3 h1|h1 r3 r2|h1 r2 LSb|LSb r2 DS|M1 LCb DC B1|LCb LSb DS DC|GB1 M1 LCb LCt|LCt LCb LSb LSt'''  # the skin beside the load bay, seen from within


def bay_lining(p):
    """The short bay under the bonnet flap, closed all round, with the radiator, battery and bottles in it."""
    rim = {k: tuple(V[k]) for k in ('WB0', 'WBm', 'WB1', 'HE', 'P12', 'HS', 'HL')}
    a, b, c, z0 = (.545, 2.03, .98), (.560, 2.22, .98), (.500, 2.53, .98), .31
    down = lambda q: (q[0], q[1], z0)
    m1, m0, mid = (0, 2.03, .98), (0, 2.03, z0), Vector((0, 2.28, .85))
    tub(p, [(rim['WB1'], rim['HE'], b, a), (rim['HE'], rim['P12'], c, b), (rim['P12'], rim['HS'], c), (a, b, down(b), down(a)), (b, c, down(c), down(b))], 'bay', mid)
    tub(p, [(rim['WB1'], a, m1, rim['WBm']), (rim['WBm'], m1, rim['WB0']), (a, down(a), m0, m1)], 'bay', mid)  # bulkhead
    tub(p, [(rim['HS'], rim['HL'], (0, 2.53, .98), c)], 'plastic', mid)  # slam panel
    tub(p, [(c, (0, 2.53, .98), (0, 2.53, z0), down(c)), (down(a), down(b), down(c), (0, 2.53, z0), m0)], 'well', mid)
    p.box((-.43, .43), (2.43, 2.50), (.36, .90), 'steel', skip='bf')  # radiator, header tank and fan
    p.box((-.45, .45), (2.42, 2.51), (.90, .96), 'plastic', (.97, .7), 'b')
    p.face([(.19 * math.cos(t), 2.424, .66 + .19 * math.sin(t)) for t in (math.pi * k / 4 for k in range(8))], 'plastic', centre=Vector((0, 2.5, .66)))
    p.box((-.50, -.28), (2.06, 2.23), (.62, .95), 'plastic', skip='b')  # battery, with its terminals
    p.box((-.48, -.44), (2.08, 2.12), (.95, .98), 'red', skip='b'); p.box((-.34, -.30), (2.08, 2.12), (.95, .98), 'steel', skip='b')
    p.box((.30, .44), (2.035, 2.15), (1.02, 1.13), 'tank', (.8, .8))  # brake fluid, on the bulkhead
    p.box((.30, .48), (2.24, 2.39), (.55, .92), 'tank', (.88, .88), 'b'); p.box((.365, .415), (2.29, 2.34), (.92, .95), 'plastic', skip='b')  # coolant


def engine_front(p):
    """The front end of a three-litre diesel four: the rest of it lies behind the bulkhead, under the front seats."""
    p.box((-.17, .17), (2.032, 2.20), (.34, .78), 'steel', skip='bk')
    p.box((-.16, .16), (2.032, 2.19), (.78, .90), 'cover', (.90, .95), 'bk')
    p.box((-.15, .15), (2.20, 2.24), (.36, .76), 'iron', (.8, 1), 'bk')  # timing cover
    for x, z, rad, col in ((0, .46, .085, 'iron'), (.12, .67, .055, 'alloy'), (-.11, .69, .050, 'alloy')):  # pulleys
        p.pipe([(x, 2.24, z), (x, 2.285, z)], rad, col, 6)
        p.face([(x + rad * math.cos(t), 2.285, z + rad * math.sin(t)) for t in (math.pi * (k + .5) / 3 for k in range(6))], col, centre=Vector((x, 2.2, z)))
    p.pipe([(.08, 2.16, .86), (.10, 2.30, .93), (.10, 2.43, .93)], .026, 'hose')  # radiator hose
    p.pipe([(-.10, 2.06, .93), (-.16, 2.26, .99), (-.20, 2.36, .93), (-.20, 2.43, .88)], .036, 'hose')  # charge air
    p.pipe([(.06, 2.09, .89), (.06, 2.09, .945)], .026, 'brass', 6, True)  # oil filler


def one_box(p):
    """Engine_Hybrid has to exist, but this van is a diesel: one small box with an orange lead."""
    p.box((-.48, -.32), (2.26, 2.39), (.58, .84), 'alloy', (.92, .92), 'b')
    p.pipe([(-.40, 2.27, .78), (-.40, 2.245, .70), (-.40, 2.24, .62)], .014, 'orange')


def underside_rwd(p):
    """Gearbox, propeller shaft, axle housing with its two half shafts, and the exhaust beside them."""
    p.face([(-.15, 1.02, .194), (.15, 1.02, .194), (.15, -1.20, .194), (-.15, -1.20, .194)], 'iron')  # tunnel
    for s in (1, -1):
        p.box((.68 * s - .05, .68 * s + .05), (-.92, .92), (.21, .168), 'plastic', (.7, .97), 'b')  # sill rails
        p.face([(s * .22, 1.437 + .17, .172), (s * .22, 1.437 + .06, .172), (s * .67, 1.437 - .03, .215), (s * .67, 1.437 + .05, .215)], 'steel')  # wishbones
        p.face([(s * .22, 1.437 - .20, .172), (s * .22, 1.437 - .11, .172), (s * .67, 1.437 + .03, .218), (s * .67, 1.437 - .05, .218)], 'steel')
        p.pipe([(s * .13, -1.437, .205), (s * .69, -1.437, .235)], .036, 'steel', 6)  # half shafts, out to the hubs
        p.box((s * .50 - .035, s * .50 + .035), (-1.95, -.98), (.21, .165), 'iron', (.9, .8), 'b')  # leaf springs
    p.box((-.46, .46), (1.06, 1.17), (.21, .160), 'iron', (.9, .6), 'b')  # subframe
    p.box((-.15, .15), (1.22, 1.72), (.21, .140), 'alloy', (.85, .85), 'b')  # sump
    p.box((-.13, .13), (.50, 1.02), (.21, .140), 'steel', (.7, .9), 'b')  # gearbox
    p.box((-.50, .50), (1.90, 2.28), (.21, .180), 'plastic', (.92, .85), 'b')  # undertray
    p.pipe([(0, .52, .160), (0, -.30, .155), (0, -1.28, .165)], .034, 'alloy', 6)  # propeller shaft
    p.box((-.045, .045), (-.35, -.25), (.20, .135), 'iron', (.8, .6), 'b')  # its centre bearing
    p.box((-.15, .15), (-1.58, -1.27), (.25, .142), 'iron', (.72, .72), 'b')  # axle housing
    p.box((-.58, -.20), (-.92, -.30), (.21, .148), 'plastic', (.88, .85), 'b')  # fuel tank
    p.box((.19, .33), (.52, .88), (.21, .140), 'steel', (.75, .85), 'b')  # catalyst
    p.pipe([(.26, .52, .165), (.26, -1.20, .165), (.30, -1.72, .185)], .026, 'rust')
    p.box((.12, .42), (-2.12, -1.70), (.21, .160), 'steel', (.88, .85), 'b')  # silencer
    p.pipe([(.34, -2.10, .190), (.34, -2.26, .195)], .026, 'alloy', 6, True)
    for pts, _, _ in p.faces:  # drawn for a wheelbase of 2.874 m and a floor 0.21 m up
        for q in pts: q.y, q.z = q.y * AXLE / 1.437, .273 - (.20 - q.z) * .55


def load_bay(p):
    """What the open tailgate shows: the load floor, a bulkhead, the trim up both sides to the roof, and two parcels."""
    v = {k: tuple(V[k]) for k in ('RB0', 'RB1', 'SP1', 'GT1', 'GB1', 'K1', 'K2', 'M1', 'B1', 'B0')}
    top, roof, bar, sill, foot, waist = (.64, -1.10, 2.14), (0, -1.10, 2.17), (.55, -1.05, .57), (.55, -2.47, .57), (0, -2.52, .57), (.600, -2.20, 1.25)
    mid = Vector((0, -1.95, 1.3))
    rim = [v[k] for k in ('RB1', 'SP1', 'GT1', 'GB1', 'K1', 'K2', 'M1')]
    tub(p, [(v['RB0'], v['RB1'], top, roof), (v['RB1'], waist, top), (top, waist, bar), (waist, sill, bar), (v['M1'], v['B1'], sill, waist), (v['B1'], v['B0'], foot, sill)]
        + [(a, b, waist) for a, b in zip(rim, rim[1:])], 'carpet', mid)
    p.face([bar, sill, foot, (-.55, -2.47, .57), (-.55, -1.05, .57)], 'bay', centre=mid, inward=True)
    p.face([(-.55, -1.05, .57), bar, top, roof, (-.64, -1.10, 2.14)], 'carpet', centre=mid, inward=True)
    p.box((-.48, .02), (-1.62, -1.14), (.572, .98), 'brass', skip='b'); p.box((.10, .46), (-1.50, -1.14), (.572, .84), 'rust', skip='b')


def behind_nose(p):
    """What a missing front bumper uncovers: closing panels round the bay, under the lamps and under the grille, and the crash beam."""
    c, x, back, face, foot = Vector((0, 1.9, .62)), .57, 2.226, 2.565, .285
    under = lambda q, dz=.004: (q.x, q.y, q.z + dz)
    top = V['P3'].z + .004
    down = Vector((0, 2.4, 3))
    for s in (1, -1):
        at = lambda *pts: [(q[0] * s, q[1], q[2]) for q in pts]
        p.face(at((x, back, foot), (.930, back, foot), (.936, back, .62), (.928, back, top), (x, back, top)), 'well', centre=c)
        p.face(at((x, back, foot), (x, face, foot), (x, face, top), (x, back, top)), 'bay', centre=Vector((0, 2.4, .6)))
        p.face(at(under(V['P3']), under(V['PB']), under(V['P4']), (x, back, top), (x, face, top)), 'well', centre=down)  # under the lamp
        p.face(at(V['P3'], V['G2'], (x, face, .604), (x, face, top)), 'well', centre=Vector((0, 2.6, .8)))  # side and foot of the grille
        p.face(at((0, V['G3'].y, .604), under(V['G2']), (x, face, .604), (0, face, .604)), 'well', centre=down)
        p.box((s * .40 - .05, s * .40 + .05), (face, 2.60), (.42, .54), 'iron', skip='kf')  # crash cans
    p.face([(-x, face, foot), (x, face, foot), (x, face, .604), (-x, face, .604)], 'bay', centre=c)
    p.face([(-x, back, foot), (x, back, foot), (x, face, foot), (-x, face, foot)], 'floor', centre=c)
    p.box((-.58, .58), (2.60, 2.64), (.42, .54), 'steel')


def behind_tail(p):
    """The structure under the rear bumper: closing panels and the beam."""
    c, x, side, face, foot, top = Vector((0, -1.9, .42)), .57, -2.393, -2.515, .285, .549
    down = Vector((0, -2.4, 3))
    for s in (1, -1):
        at = lambda *pts: [(q[0] * s, q[1], q[2]) for q in pts]
        p.face(at((x, side, foot), (.934, side, foot), (.938, side, top), (x, side, top)), 'well', centre=c)
        p.face(at((x, side, foot), (x, face, foot), (x, face, top), (x, side, top)), 'bay', centre=Vector((0, -2.45, .42)))
        p.face(at(*[(V[k].x, V[k].y, top) for k in ('B1', 'DC', 'DS')], (x, side, top), (x, face, top)), 'well', centre=down)
        p.face(at((0, V['B0'].y, top), (V['B1'].x, V['B1'].y, top), (x, face, top), (0, face, top)), 'well', centre=down)
    p.face([(-x, face, foot), (x, face, foot), (x, face, top), (-x, face, top)], 'bay', centre=c)
    p.face([(-x, side, foot), (x, side, foot), (x, face, foot), (-x, face, foot)], 'floor', centre=c)
    p.box((-.62, .62), (-2.552, face), (.34, .45), 'steel', skip='f')



def inner_skin(p, mat):
    """The dark inside of the skin where a crash opens a gap beside the linings, which do not bend with it: the rear flanks, and an apron
    hanging behind the foot of the windscreen. It is in the Trim, so it bends with the skin; from outside it faces away or is covered."""
    for names in INNER.replace('\n', '|').split('|'):
        pts = [V[k] for k in names.split()]
        both(p, [tuple(q) for q in pts], mat, inward=True, uvs=[(.985, .985)] * len(pts))
    rim = [V[k] for k in ('WB0', 'WBm', 'WB1')]
    hem = [q - Vector((.025 if q.x > .6 else 0, .12, .32)) for q in rim]
    for i in (0, 1): both(p, [tuple(q) for q in (rim[i], rim[i + 1], hem[i + 1], hem[i])], mat, centre=Vector((0, .5, .9)), uvs=[(.985, .985)] * 4)


def draw(px, line, grid):
    SIDE, TOP, FRONT, REAR = views()
    gap = .42
    side = lambda *yz: [(0, y, z) for y, z in yz]
    line(SIDE, side((2.222, 1.30), (2.222, .28)), 1.6, .6)  # front wing
    line(SIDE, side((.775, 2.16), (.785, 1.20), (.840, 1.08), (1.150, .74)), 1.8, gap)  # back edge of the front door
    line(SIDE, side((-.880, 1.45), (-.880, .345), (.665, .345), (.665, 2.17), (-.880, 2.17), (-.880, 2.10)), 1.8, gap)  # sliding door
    line(SIDE, side((-.900, 1.262), (-2.400, 1.262)), 4, .30); line(SIDE, side((-.900, 1.236), (-2.400, 1.236)), 1.6, .8)  # its rail
    line(SIDE, side((-2.40, 1.180), (.77, 1.180), (2.10, 1.105)), 1.8, .72)  # shoulder crease
    line(SIDE, side((-1.05, .560), (1.00, .560)), 1.8, .8)
    for y in (AXLE, -AXLE): line(SIDE, side(*[(y + dy, z) for dy, z in ((-.53, .60), (-.375, .800), (-.140, .912), (.140, .912), (.375, .800), (.53, .60))]), 2, .82)  # wheel arch lips
    line(SIDE, side((.415, 1.41), (.415, 1.25), (.515, 1.25), (.515, 1.41), (.415, 1.41)), 1.6, .7)  # hollow behind the sliding door's handle
    for s in (1, -1):
        line(TOP, [(s * P[k][0], P[k][1], 0) for k in ('WB1', 'HE', 'P12', 'HS')], 3, .45)  # bonnet: the line straddles the real edge
        line(TOP, [(s * .60, 2.385, 0), (0, 2.45, 0)], 2, .85)
        for x in (.12, .36, .60): line(TOP, [(s * x, .95, 0), (s * x, -2.20, 0)], 2.5, .78)  # ribs of the roof
        line(REAR, [(s * P[k][0], 0, P[k][2]) for k in ('M1', 'B1', 'B0')], 3, gap)
        line(REAR, [(s * .80, 0, .70), (0, 0, .70)], 1.8, .8)
    gx, gy = grid
    x, z = np.abs((gx - REAR[0]) / lowpoly.SCALE - 1.05), 1.2 - (gy - REAR[1]) / lowpoly.SCALE
    recess = (gx > REAR[0]) & (gy > REAR[1]) & (z < 1.055) & (z > .775) & (x < .37 + (1.055 - z) * .06)
    px[recess] *= (.90 - .22 * (z[recess] - .775) / .28)[:, None]  # number plate recess, darkest under its top edge


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    use(P, ARCH, AXLE, (TYRE_R, .205), scale=176, middle=1.0, tall=2.30, half=.95, longest=2.64, top=418, ends=764, rim_x=(.932, .940))
    atlas = sheet('hyace_atlas', draw)
    paint = material('Body', 'F2F4F7', .42, image=atlas)
    trim = material('Trim', '2B2F36', .7, image=atlas)
    glass = material('Glass', '18232B', .16)
    rim = material('Wheels', 'A8AFB7', .5)
    rubber = material('Tyres', '17191D', .9)
    mech = material('Mechanical', 'FFFFFF', .6, image=atlas)
    number = material('Plate', 'FFFFFF', .5, image=plate_image('STR 4175 R'))
    red, lamp_red = material('Taillights', 'E53935', .4, glow=.8), material('TaillightHousing', 'C4242B', .45)
    white, lamp_dark = material('Headlights', 'E8EDEF', .3, glow=.8), material('HeadlightHousing', '2B2F36', .5)

    root = bpy.data.objects.new('Hyace', None)
    bpy.context.collection.objects.link(root)
    parts = []

    def part(name, origin=(0, 0, 0), parent=None):
        parts.append(Part(name, origin, parent))
        return parts[-1]

    body = part('Body'); body.named(BODY, paint)
    bonnet = part('Bonnet', (0, V['WB1'].y, V['WB1'].z)); bonnet.named(BONNET, paint)
    # The tailgate hinges at the back of the roof and takes the rear window with it: turn about X, - to open.
    lid = part('Boot_Lid', (0, V['RB1'].y, V['RB1'].z)); lid.named(TAILGATE, paint); lid.named(REAR_WINDOW, glass)
    front = part('Bumper_Front'); front.named(BUMPER_FRONT, trim); front.named(INTAKE, 'well')
    rear = part('Bumper_Rear'); rear.named(BUMPER_REAR, trim)
    nose = part('Trim'); nose.named(NOSE, paint); nose.named(GRILLE, 'well')
    heads = part('Lights_Front'); heads.named(HEADLIGHT, lamp_dark)
    tails = part('Lights_Rear')  # tall and narrow, round the corner: red, a pale band, red
    tails.named('GB1 K1 LC1 LCt|LCt LC1 LS1 LSt', red); tails.named('K1 K2 LC2 LC1|LC1 LC2 LS2 LS1', 'chrome'); tails.named('K2 M1 LCb LC2|LC2 LCb LSb LS2', red)
    glazing = part('Glass'); glazing.named(GLASS, glass)
    plain = [(.985, .985)]
    for p in (body, lid, bonnet, nose):  # the sheet's end views have no room above 1.2 m: those faces take a blank corner of it
        for i, (pts, mat, uvs) in enumerate(p.faces):
            n = sum((a.cross(b) for a, b in zip(pts, pts[1:] + pts[:1])), Vector())
            if mat is paint and abs(n.y) >= max(abs(n.x), abs(n.z)) and max(q.z for q in pts) > 1.19: p.faces[i] = (pts, mat, plain * len(pts))
    for p in (front, rear):  # the bumpers are one plain dark colour
        p.faces = [(pts, mat, plain * len(pts) if mat is trim else uvs) for pts, mat, uvs in p.faces]
    skin = cast(*parts)
    bonnet.lined(); lid.lined()

    # Grille: two bright bars standing off the dark, running from lamp to lamp, and the blank oval on the upper edge.
    for top, foot, out in ((1.015, .915, .022), (.765, .615, .020)):
        at = lambda x, z, d: tuple(skin((x, 4, z), (0, -1, 0)) + Vector((0, d, 0)))
        (a, b, c, d), (e, f, g, h) = [[at(.0, top, k), at(.600, top, k), at(.600, foot, k), at(.0, foot, k)] for k in (out, -.002)]
        for pts in ((a, b, c, d), (a, b, f, e), (d, c, g, h), (b, c, g, f)): both(nose, pts, 'chrome', centre=Vector((.2, 2.62, (top + foot) / 2)))
    lay(front, skin, 'front', [(.27, .505), (.595, .505), (.595, .480), (.27, .480)], 'plastic', .006)  # one slat in the intake
    nose.face(oval(0, 2.712, 1.085, .128, .078, 10, -.20), trim, uvs=plain * 10); nose.face(oval(0, 2.720, 1.085, .110, .062, 10, -.20), 'chrome')

    # Fog lamp pockets, folded round the bumper's corners.
    corner = lambda z: along(V['NM'], V['NB'], (.62 - z) / .34)
    for pts in ([(.745, .600), None, None, (.745, .420)],):
        lift = Vector((.004, .007, 0))
        t, b = Vector(corner(.600)) + lift, Vector(corner(.420)) + lift
        i0, i1 = (skin((.755, 4, z), (0, -1, 0)) + Vector((0, .008, 0)) for z in (.600, .420))
        s0, s1 = (skin((3, 2.420, z), (-1, 0, 0)) + Vector((.006, 0, 0)) for z in (.600, .420))
        both(front, [i0, t, b, i1], 'well'); both(front, [t, s0, s1, b], 'well')

    lay(nose, skin, 'side', [(-.905, 1.452), (-.860, 1.452), (-.860, 2.100), (-.905, 2.100)], trim, .004)  # behind the sliding door's glass
    lay(lid, skin, 'rear', [(0, 2.236), (.155, 2.226), (.155, 2.186), (0, 2.196)], lamp_red, .006)  # high brake lamp
    lay(lid, skin, 'rear', [(0, 1.118), (.375, 1.118), (.392, 1.050), (0, 1.050)], trim, .010)  # bar over the number plate
    q = skin((0, -4, 1.235), (0, 1, 0)).y
    lid.face(oval(0, q - .008, 1.235, .088, .052, 8, .036), 'chrome')

    for tag, owner, y, z, lean, s in (('Front', front, 2.750, .492, -.004, 1), ('Rear', lid, -2.610, .900, .002, -1)):
        q = part(f'Plate_{tag}', (0, y, z), owner)  # its texture fills the face, so the game's own plate drawing can replace it
        w, h, c = .26, .0585 if s < 0 else .052, Vector((0, y - s * .1, z))
        at = lambda x, up, d: (-x * s, y + s * d + lean * up, z + up * h)  # x runs left to right as read
        f = [at(-w, -1, .012), at(w, -1, .012), at(w, 1, .012), at(-w, 1, .012)]
        b = [at(-w, -1, -.035), at(w, -1, -.035), at(w, 1, -.035), at(-w, 1, -.035)]
        q.face(f[::-1] if s > 0 else f, number, centre=c, uvs=[(0, 1), (1, 1), (1, 0), (0, 0)] if s > 0 else [(0, 0), (1, 0), (1, 1), (0, 1)])
        for i in range(4): q.face([f[i], f[(i + 1) % 4], b[(i + 1) % 4], b[i]], 'plastic', centre=Vector((0, y, z)))

    # Door handles: a dark hollow with the painted grip in it, lying on the front door and standing on the sliding one.
    lay(nose, skin, 'side', [(.850, 1.300), (1.085, 1.300), (1.085, 1.372), (.850, 1.372)], trim, .004)
    lay(nose, skin, 'side', [(.862, 1.338), (1.073, 1.338), (1.073, 1.366), (.862, 1.366)], paint, .016)
    lay(nose, skin, 'side', [(.440, 1.262), (.490, 1.262), (.490, 1.398), (.440, 1.398)], trim, .004)

    # Headlamps: a dark rim, a pale lamp over each side of the fold, a grey reflector in it and the amber corner.
    def pane(names, u, v, mat, lift):
        a, b, c, d = (V[k] for k in names.split())  # top left, foot left, foot right, top right
        n = (b - a).cross(c - a).normalized()
        if n.dot(a - Vector((0, 1.5, a.z))) < 0: n = -n
        both(heads, [(a * (1 - x) + d * x) * (1 - y) + (b * (1 - x) + c * x) * y + n * lift for x, y in ((u[0], v[0]), (u[0], v[1]), (u[1], v[1]), (u[1], v[0]))], mat)
    pane('P12 P3 PB PT', (.08, 1), (.10, .90), white, .004); pane('PT PB P4 P1', (0, .93), (.09, .90), white, .004)
    pane('P12 P3 PB PT', (.22, 1), (.26, .56), 'alloy', .008); pane('PT PB P4 P1', (0, .52), (.26, .56), 'alloy', .008)
    pane('P12 P3 PB PT', (.20, .42), (.68, .84), 'orange', .008)

    inner_skin(nose, trim)

    under = part('Underside')
    for a, axle in (('f', AXLE), ('r', -AXLE)):
        for names in lowpoly.WELLS.split('|'):
            if names[0] == a:
                for s in (1, -1): under.face([(V[k].x * s, V[k].y, V[k].z) for k in names.split()], 'well', centre=Vector((s * .8, axle, .38)), inward=True)
    for names, owner in zip(FLOOR.split('|'), (front, rear)):  # nose and tail, each one face across the car, leaving with its bumper
        half = [V[k] for k in names.split()]
        owner.face(half + [(-p.x, p.y, p.z) for p in half[:0:-1]], 'floor')
    flat = lambda x, y0, y1: under.face([(-x, y0, LOW), (x, y0, LOW), (x, y1, LOW), (-x, y1, LOW)], 'floor')
    flat(.932, V['r7'].y, V['f0'].y); flat(.56, V['f0'].y, V['f7'].y); flat(.56, V['r0'].y, V['r7'].y)

    underside_rwd(part('Underside_Detail'))
    bay_lining(part('Engine_Bay')); engine_front(part('Engine')); one_box(part('Engine_Hybrid'))
    load_bay(part('Boot_Bay'))
    behind_nose(part('Behind_Front')); behind_tail(part('Behind_Rear'))

    for tag, s in (('R', 1), ('L', -1)):  # the game puts its own mirrors, with a picture in them, where these are
        m = part(f'Mirror_{tag}', (s * .93, 1.80, 1.60))
        back = [(.925, 1.745, 1.560), (1.140, 1.745, 1.560), (1.130, 1.745, 1.775), (.935, 1.745, 1.790)]
        fore = [(.945, 1.900, 1.565), (1.095, 1.870, 1.565), (1.085, 1.865, 1.745), (.950, 1.890, 1.760)]
        centre = Vector((s * 1.03, 1.82, 1.66))
        f = lambda pts, mat, c=centre: m.face([(x * s, y, z) for x, y, z in pts], mat, centre=c)
        f(back, glass); f(fore, paint)
        for i, mat in enumerate((trim, paint, paint, paint)): f([back[i], back[(i + 1) % 4], fore[(i + 1) % 4], fore[i]], mat)
        a, b = [(.870, 1.76, 1.495), (.870, 1.89, 1.495), (.860, 1.89, 1.575), (.860, 1.76, 1.575)], [(1.05, 1.765, 1.515), (1.05, 1.860, 1.515), (1.05, 1.860, 1.562), (1.05, 1.765, 1.562)]
        c = Vector((s * .95, 1.82, 1.535))  # the arm
        f(b, trim, c)
        for i in range(4): f([a[i], a[(i + 1) % 4], b[(i + 1) % 4], b[i]], trim, c)

    for tag, x, y in (('FL', -1, 1), ('FR', 1, 1), ('RL', -1, -1), ('RR', 1, -1)):
        parts.append(wheel(f'Wheel_{tag}', x * TRACK_HALF, y * AXLE, (rubber, rim), 0))
        out = x * (TRACK_HALF + .1055)
        for m in (math.pi * k / 3 for k in range(6)):  # six windows between broad spokes
            parts[-1].face([(out, y * AXLE + rad * math.cos(m + a), TYRE_R + rad * math.sin(m + a)) for rad, a in ((.095, -.20), (.225, -.27), (.225, .27), (.095, .20))], rubber, centre=Vector((0, y * AXLE, TYRE_R)))
    save('Hyace', parts, root, mech, HERE)


main()

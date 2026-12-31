"""Builds the low-poly Hyace van and writes hyace300.blend and hyace300.glb next to this file.

    blender --background --factory-startup --python models/hyace300/build_hyace300.py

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

lowpoly.SWATCHES['chrome'] = 'D3D7DA'
# 5.265 m long, 1.950 m wide, 1.990 m tall, 3.21 m between the axles. Measured off the sheet's side view against the wheelbase; its overhangs are
# drawn short, and are stretched by 12% to the stated length.
AXLE, TYRE_R, TRACK_HALF = 1.605, .355, .845


def along(a, b, t): return tuple(p + (q - p) * t for p, q in zip(a, b))


def level(a, b, z): return along(P[a], P[b], (z - P[a][2]) / (P[b][2] - P[a][2]))  # where the edge a-b passes height z


def pane(y, z): return (.935 - .2324 * (z - 1.247) - .035 * max(0, y - .9) ** 1.5, y, z)  # a point of the side glass, which leans in and tapers forward


# ---------------------------------------------------------------- points (right-hand side)
P = {
    # roof, front to back: 0 = centre line, 1 = edge
    'RF0': (0, 1.080, 1.848), 'RF1': (.735, 1.010, 1.832), 'RN0': (0, .740, 1.957), 'RN1': (.722, .720, 1.918), 'RM0': (0, .300, 1.985), 'RM1': (.722, .300, 1.950),
    'RR0': (0, -1.600, 1.990), 'RR1': (.722, -1.600, 1.952), 'RB0': (0, -2.510, 1.970), 'RB1': (.715, -2.470, 1.935),
    # the roof's rear corner SP and the top of the rear window under it
    'SP0': (0, -2.612, 1.918), 'SP1': (.745, -2.565, 1.890), 'GT0': (0, -2.650, 1.852), 'GT1': (.775, -2.600, 1.838),
    # windscreen base
    'WB0': (0, 1.775, 1.372), 'WBm': (.50, 1.735, 1.366), 'WB1': (.838, 1.640, 1.348),
    # side glass: w = bottom, t = top; the long rear one ends in a curve (w2a, w2c, t2a), the front door's starts at b
    'w0': pane(-2.509, 1.247), 'w1': pane(-.973, 1.247), 'w2a': pane(-.120, 1.247), 'w2c': pane(.105, 1.365), 't2a': pane(.223, 1.828),
    't0a': pane(-2.462, 1.770), 't0b': pane(-2.400, 1.828), 't1': pane(-.973, 1.828),
    'w2b': pane(.466, 1.323), 'w5': pane(1.335, 1.197), 'w6': pane(1.770, 1.134), 't2b': pane(.420, 1.822), 't3': pane(.722, 1.812), 't4': pane(1.170, 1.622), 't5': pane(1.360, 1.500),
    # shoulder
    'h1': (.958, -2.420, .958), 'h2': (.965, -1.050, .958), 'h3': (.965, .200, .958), 'h4': (.955, 1.300, .950),
    # doors: the low crease and the foot of the sill
    'd1': (.975, -1.110, .418), 'd2': (.975, .200, .418), 'd3': (.975, 1.110, .418), 'l1': (.955, -1.110, .300), 'l2': (.955, 1.110, .300),
    # bonnet
    'HC': (0, 2.100, 1.278), 'HC1': (.520, 2.050, 1.262), 'HM0': (0, 2.312, 1.168), 'HM1': (.520, 2.262, 1.155), 'HL': (0, 2.398, 1.045), 'HS': (.500, 2.374, 1.045),
    # headlight: P1 the tip on the wing, P12 the top inner corner, P3 the foot beside the grille, P4 the low outer corner
    'P1': (.905, 1.935, 1.195), 'P12': (.585, 2.350, 1.048), 'P3': (.600, 2.392, .905), 'P4': (.945, 2.100, .955),
    # nose, top to bottom: bar U-J, grille J-G, painted panel G-Q, intake Q-I, lip L, foot Z
    'U0': (0, 2.434, .905), 'U1': (.530, 2.408, .905), 'J0': (0, 2.446, .835), 'J1': (.530, 2.418, .835), 'G0': (0, 2.452, .658), 'G1': (.515, 2.422, .658),
    'Q0': (0, 2.452, .470), 'Q1': (.520, 2.421, .470), 'W1': (.628, 2.386, .462), 'I0': (0, 2.445, .318), 'I1': (.520, 2.414, .318),
    'L0': (0, 2.473, .300), 'L1': (.560, 2.438, .300), 'L2': (.860, 2.262, .300), 'Z0': (0, 2.455, .225), 'Z1': (.550, 2.420, .225), 'Z2': (.840, 2.240, .225), 'Z3': (.955, 2.110, .240),
    # the dark corners of the front bumper: fold V, and S where they meet the wing
    'V1': (.852, 2.246, .720), 'V2': (.858, 2.256, .390), 'S1': (.966, 2.090, .615),
    # tail: foot of the window GB, crease M, foot of the tailgate B; tail lamp corner LC and side LS; dark bumper: top C, ledge E, foot F
    'GB0': (0, -2.750, 1.200), 'GB1': (.815, -2.695, 1.200), 'M0': (0, -2.774, .670), 'M1': (.815, -2.722, .670), 'B0': (0, -2.770, .445), 'B1': (.810, -2.718, .445),
    'LCt': (.885, -2.690, 1.325), 'LCb': (.925, -2.728, .761), 'LSt': (.917, -2.610, 1.325), 'LSb': (.966, -2.615, .761),
    'C2': (.935, -2.735, .553), 'C3': (.972, -2.600, .553), 'C4': (.973, -2.585, .445), 'E0': (0, -2.792, .425), 'E1': (.810, -2.740, .425), 'E2': (.945, -2.725, .430),
    'F0': (0, -2.768, .280), 'F1': (.805, -2.716, .275), 'F2': (.940, -2.640, .265),
}
P['wt'] = level('w0', 't0a', 1.335)
P['T1'] = along(P['P3'], P['P4'], .19)  # where the painted frame of the grille meets the lamp's lower edge
P['KT'], P['KB'], P['NB'] = level('GT1', 'GB1', 1.250), level('GB1', 'M1', .761), level('M1', 'B1', .553)  # along the tailgate's edge: the lamp's ends, the bumper's top
for n, z in ((1, .999), (2, .864)): P[f'K{n}'], P[f'LC{n}'], P[f'LS{n}'] = level('GB1', 'M1', z), level('LCt', 'LCb', z), level('LSt', 'LSb', z)  # its pale band
ARCH = [(-.435, .24), (-.420, .45), (-.300, .685), (-.110, .785), (.110, .785), (.300, .685), (.420, .45), (.435, .24)]

BODY = '''RF0 RF1 RN1 RN0|RN0 RN1 RM1 RM0|RM0 RM1 RR1 RR0|RR0 RR1 RB1 RB0
RF1 WB1 t5|WB1 w6 t5|RF1 t5 t4|RF1 t4 t3|RF1 t3 RN1|RN1 t3 t2b|RN1 t2b RM1|RM1 t2b t2a|RM1 t2a t1|RM1 t1 RR1|RR1 t1 t0b|RR1 t0b RB1
RB1 t0b SP1|SP1 t0b t0a|SP1 t0a GT1|GT1 t0a wt|GT1 wt LCt KT|wt LSt LCt|wt w0 LSt|w0 h1 LSt|LSt h1 LSb
w2c w2b t2b t2a|w6 w5 h4|w5 w2b h3 h4|w2b w2c w2a h3|w2a w1 h2 h3|w1 w0 h1 h2|WB1 w6 P1|w6 h4 P1
h2 h3 d2 d1|h3 h4 d3 d2|d1 d2 l1|d2 l2 l1|d2 d3 l2|l1 l2 f0 r7|r6 l1 r7|l2 f1 f0
h4 f2 d3|h4 f3 f2|h4 P1 f4 f3|P1 f5 f4|P1 P4 f5|P4 S1 f5|d3 f2 f1 l2
h2 d1 r5|r5 d1 l1 r6|h2 r5 r4|h2 r4 r3|h2 r3 h1|h1 r3 r2|h1 r2 C3|r2 C4 C3|r2 r1 C4|h1 C3 LSb|LSb C3 C2|LSb C2 LCb|LCb C2 NB M1 KB'''
BONNET = 'WB0 WBm HC1 HC|WBm WB1 P1|WBm P1 HC1|HC1 P1 HM1|HC HC1 HM1 HM0|P1 P12 HM1|HM1 P12 HS|HM0 HM1 HL|HM1 HS HL'
TAILGATE = 'RB0 RB1 SP1 SP0|SP0 SP1 GT1 GT0|GB0 GB1 K1 K2 KB M1 M0|M0 M1 NB B1 B0'
REAR_WINDOW = 'GT0 GT1 KT GB1 GB0'
FRAME = 'U0 U1 J1 J0|U1 P3 T1 J1|J1 T1 W1|J1 W1 G1|G1 W1 Q1|G0 G1 Q1 Q0'  # the painted bar, legs and panel round the grille
BUMPER_FRONT = '''J0 J1 G1 G0|Q0 Q1 I1 I0|Q1 W1 I1|W1 L1 I1|W1 V2 L1|V2 L2 L1|I0 I1 L1 L0|T1 V1 V2 W1|T1 P4 V1|P4 S1 V1|V1 S1 V2
S1 f5 f6|S1 f6 V2|V2 f6 f7 Z3|V2 Z3 L2|L0 L1 Z1 Z0|L1 L2 Z2 Z1|L2 Z3 Z2'''
BUMPER_REAR = 'NB C2 E2 B1|B1 E2 E1|B0 B1 E1 E0|C2 C3 C4 E2|C4 r1 r0 F2|C4 F2 E2|E0 E1 F1 F0|E1 E2 F2 F1'
GLASS = 'RF0 RF1 WBm WB0|RF1 WB1 WBm|w0 wt t0a t0b t1 w1|w1 t1 t2a w2c w2a|w2b t2b t3 t4 w5|w5 t4 t5 w6'
NOSE = 'HL HS U1 U0|HS P12 P3 U1'
HEADLIGHT = 'P1 P12 P4|P12 P3 T1 P4'
FLOOR = 'Z0 Z1 Z2 Z3 f7|F0 F1 F2 r0'
INNER = '''w0 wt t0a t0b t1 w1|RB1 t0b SP1|SP1 t0b t0a|SP1 t0a GT1|GT1 t0a wt|GT1 wt LCt KT|wt LSt LCt|wt w0 LSt|w0 h1 LSt|LSt h1 LSb|w1 w0 h1 h2
h2 r3 h1|h1 r3 r2|h1 r2 C3|h1 C3 LSb|LSb C3 C2|LSb C2 LCb|KT GB1 LCt|GB1 KB LCb LCt|LCt LCb LSb LSt'''  # the skin beside the load bay, seen from within


def engine_diesel(p):
    """A 2.8 litre diesel four, set lengthways: belts at the nose, gearbox behind the bulkhead, turbo on the car's right, inlet on its left."""
    p.box((-.15, .15), (1.18, 1.78), (.25, .64), 'steel', skip='b')
    p.box((-.16, .16), (1.17, 1.79), (.64, .74), 'alloy', skip='b')
    p.box((-.14, .14), (1.20, 1.76), (.74, .835), 'cover', (.80, .93), 'b')
    for y in (1.29, 1.41, 1.53, 1.65): p.face([(-.075, y - .028, .838), (.075, y - .028, .838), (.075, y + .028, .838), (-.075, y + .028, .838)], 'steel')  # ribs of the cover
    p.box((-.13, .13), (1.78, 1.83), (.28, .72), 'iron', (.8, 1), 'bk')  # timing cover
    for x, z, rad, col in ((0, .36, .080, 'iron'), (.12, .56, .055, 'alloy'), (-.11, .58, .050, 'alloy')):  # pulleys
        p.pipe([(x, 1.83, z), (x, 1.87, z)], rad, col, 6)
        p.face([(x + rad * math.cos(t), 1.87, z + rad * math.sin(t)) for t in (math.pi * (k + .5) / 3 for k in range(6))], col, centre=Vector((x, 1.8, z)))
    p.box((.15, .25), (1.24, 1.66), (.54, .67), 'rust', (.8, .95), 'bl')  # exhaust manifold
    p.pipe([(.29, 1.34, .56), (.29, 1.48, .56)], .075, 'iron', 6, True)  # turbo
    p.pipe([(.29, 1.48, .58), (.33, 1.70, .62), (.24, 1.90, .56), (.24, 2.00, .52)], .032, 'hose')  # charge air
    p.box((-.27, -.15), (1.30, 1.70), (.55, .69), 'plastic', (.8, .95), 'br')  # inlet manifold
    p.box((-.46, -.24), (1.76, 1.97), (.50, .72), 'plastic', (.9, .9), 'b')  # air box
    p.pipe([(-.10, 1.78, .66), (-.14, 1.90, .66), (-.14, 2.00, .62)], .024, 'hose')  # radiator hose
    p.pipe([(.05, 1.72, .81), (.05, 1.72, .858)], .024, 'brass', 6, True)  # oil filler


def one_box(p):
    """Engine_Hybrid has to exist, but this car is a diesel: one small box with an orange lead."""
    p.box((-.46, -.32), (1.40, 1.62), (.55, .70), 'alloy', (.92, .92), 'b')
    p.pipe([(-.39, 1.41, .66), (-.40, 1.33, .64), (-.40, 1.27, .60)], .014, 'orange')


def underside_rwd(p):
    """Gearbox behind the engine, propeller shaft, axle housing with its two half shafts, and the exhaust beside them."""
    p.face([(-.15, 1.02, .194), (.15, 1.02, .194), (.15, -1.20, .194), (-.15, -1.20, .194)], 'iron')  # tunnel
    for s in (1, -1):
        p.box((.68 * s - .05, .68 * s + .05), (-.92, .92), (.21, .168), 'plastic', (.7, .97), 'b')  # sill rails
        p.face([(s * .22, 1.437 + .17, .172), (s * .22, 1.437 + .06, .172), (s * .67, 1.437 - .03, .215), (s * .67, 1.437 + .05, .215)], 'steel')  # wishbones
        p.face([(s * .22, 1.437 - .20, .172), (s * .22, 1.437 - .11, .172), (s * .67, 1.437 + .03, .218), (s * .67, 1.437 - .05, .218)], 'steel')
        p.pipe([(s * .13, -1.437, .205), (s * .69, -1.437, .235)], .036, 'steel', 6)  # half shafts, out to the hubs
        p.face([(s * .30, -1.437 + .30, .180), (s * .22, -1.437 + .22, .180), (s * .64, -1.437 + .05, .200), (s * .67, -1.437 + .12, .200)], 'iron')  # rear links
        p.pipe([(s * .44, -2.05, .235), (s * .54, -2.28, .262)], .026, 'alloy')  # tailpipes, up to the finishers
    p.box((-.46, .46), (1.06, 1.17), (.21, .160), 'iron', (.9, .6), 'b')  # subframe
    p.box((-.15, .15), (1.22, 1.72), (.21, .140), 'alloy', (.85, .85), 'b')  # sump
    p.box((-.13, .13), (.50, 1.02), (.21, .140), 'steel', (.7, .9), 'b')  # gearbox
    p.box((-.50, .50), (1.80, 2.08), (.24, .192), 'plastic', (.92, .85), 'b')  # undertray
    p.pipe([(0, .52, .160), (0, -.30, .155), (0, -1.28, .165)], .034, 'alloy', 6)  # propeller shaft
    p.box((-.045, .045), (-.35, -.25), (.20, .135), 'iron', (.8, .6), 'b')  # its centre bearing
    p.box((-.15, .15), (-1.58, -1.27), (.25, .142), 'iron', (.72, .72), 'b')  # axle housing
    p.box((-.58, -.20), (-1.12, -.62), (.21, .148), 'plastic', (.88, .85), 'b')  # fuel tank
    p.box((.19, .33), (.52, .88), (.21, .140), 'steel', (.75, .85), 'b')  # catalyst
    p.pipe([(.26, .52, .165), (.26, -1.20, .165), (.34, -1.86, .185)], .026, 'rust')
    p.box((-.50, .50), (-2.10, -1.84), (.255, .205), 'steel', (.92, .8), 'b')  # silencer
    for pts, _, _ in p.faces:  # drawn for a wheelbase of 2.874 m; the silencer and pipes are tucked up behind the bumper
        for q in pts:
            q.y, q.z = q.y * AXLE / 1.437, .238 - (.20 - q.z) * .55
            if q.y < -2.06: q.y, q.z = -2.06 + (q.y + 2.06) * .80, q.z + .020


def squash(p, fixed=()):
    """Fits an engine and bay made for a saloon's long bonnet under this short one: the back of them goes in under the windscreen. Points in fixed stay."""
    for pts, _, _ in p.faces:
        for q in pts:
            if not any((Vector((abs(q.x), q.y, q.z)) - f).length < 1e-4 for f in fixed): q.y, q.z = 1.50 + (q.y - 1.02) * .75, q.z + .20


def cabin(p):
    """What the open tailgate shows: the load floor, the backs of the seats, and the trim up both sides to the roof."""
    v = {k: tuple(V[k]) for k in ('RB0', 'RB1', 'SP1', 'GT1', 'KT', 'GB1', 'KB', 'M1', 'B1', 'B0')}
    top, bar, sill, foot, waist = (.64, -1.70, 1.87), (.545, -1.60, .50), (.545, -2.66, .50), (0, -2.71, .50), (.550, -2.38, 1.15)
    mid = Vector((0, -2.2, 1.15))
    rim = [v[k] for k in ('RB1', 'SP1', 'GT1', 'KT', 'GB1', 'KB', 'M1')]
    tub(p, [(v['RB0'], v['RB1'], top, (0, -1.70, 1.91)), (v['RB1'], waist, top), (top, waist, bar), (waist, sill, bar), (v['M1'], v['B1'], sill, waist), (v['B1'], v['B0'], foot, sill)]
        + [(a, b, waist) for a, b in zip(rim, rim[1:])], 'carpet', mid)
    p.face([bar, sill, foot, (-.545, -2.66, .50), (-.545, -1.60, .50)], 'bay', centre=mid, inward=True)
    p.face([(-.545, -1.60, .50), bar, top, (0, -1.70, 1.91), (-.64, -1.70, 1.87)], 'carpet', centre=mid, inward=True)
    for x in (-.28, .28):  # rear seats
        p.box((x - .25, x + .25), (-1.94, -1.69), (.50, 1.25), 'cover', (.96, .7), 'bf')
        p.box((x - .12, x + .12), (-1.88, -1.76), (1.27, 1.46), 'cover', (.9, .7), 'bf')


def behind_tail(p):
    """The structure under the rear bumper: closing panels, crash cans and beam."""
    c = Vector((0, -1.5, .45))
    for s in (1, -1):
        p.face([(s * .56, -2.050, .285), (s * .90, -2.050, .285), (s * .90, -2.050, .82), (s * .56, -2.050, .82)], 'well', centre=c)
        p.face([(s * .56, -2.050, .285), (s * .56, -2.600, .31), (s * .56, -2.600, .60), (s * .56, -2.050, .82)], 'bay', centre=c)
        p.box((s * .40 - .05, s * .40 + .05), (-2.655, -2.600), (.33, .42), 'iron', skip='btf')
    p.face([(-.56, -2.600, .31), (.56, -2.600, .31), (.56, -2.600, .48), (-.56, -2.600, .48)], 'bay', centre=c)
    p.face([(-.56, -2.050, .285), (.56, -2.050, .285), (.56, -2.600, .31), (-.56, -2.600, .31)], 'floor', centre=c)
    p.box((-.58, .58), (-2.690, -2.655), (.325, .42), 'steel')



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
    line(SIDE, side((1.338, 1.19), (1.338, .837), (1.235, .755), (1.127, .567), (1.087, .310), (-.973, .310), (-.973, 1.247)), 1.8, gap)  # doors
    line(SIDE, side((.339, .310), (.339, 1.884), (-.973, 1.892), (-.973, 1.83)), 1.8, gap)
    line(SIDE, side((-.985, 1.072), (-2.327, 1.072), (-2.327, 1.147), (-.985, 1.147)), 1.5, .62); line(SIDE, side((-.985, 1.072), (-2.327, 1.072)), 2.6, .32)  # the sliding door's rail
    for y in (AXLE, -AXLE): line(SIDE, side(*[(y + dy, z) for dy, z in ((-.500, .30), (-.475, .47), (-.345, .735), (-.128, .850), (.128, .850), (.345, .735), (.475, .47), (.500, .30))]), 2, .86)  # wheel arch lips
    line(SIDE, side((.140, 1.075), (.140, 1.215)), 20, .72); line(SIDE, side((.420, 1.150), (.565, 1.150)), 13, .74)  # hollows behind the door handles
    for s in (1, -1):
        line(TOP, [(s * P[k][0], P[k][1], 0) for k in ('WB1', 'P1', 'P12', 'HS', 'HL')], 3, .45)  # bonnet: the line straddles the real edge
        for x in (.11, .30, .48, .64): line(TOP, [(s * x, -.02, 0), (s * x, -2.38, 0)], 2.4, .78)  # grooves in the roof
        line(FRONT, [(s * P[k][0], 0, P[k][2]) for k in ('P12', 'HS', 'HL')], 2.5, .45)
        line(REAR, [(s * P[k][0], 0, P[k][2]) for k in ('KB', 'M1', 'B1', 'B0')], 3, gap)
        for z in (.790, .745, .700, .432, .395, .358): line(FRONT, [(0, 0, z), (s * .495, 0, z)], 2.8, .40)
    gx, gy = grid
    x, z = np.abs((gx - REAR[0]) / lowpoly.SCALE - 1.05), 1.2 - (gy - REAR[1]) / lowpoly.SCALE
    recess = (gx > REAR[0]) & (gy > REAR[1]) & (z < .985) & (z > .707) & (x < .39)
    px[recess] *= (.66 + .26 * (.985 - z[recess]) / .278)[:, None]  # number plate recess, darkest under its top edge


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    use(P, ARCH, AXLE, (TYRE_R, .215), scale=186, middle=.86, tall=2.01, half=1.0, longest=2.82, top=390, ends=768, rim_x=(.955, .975), low=.262)
    V['HE'] = V['P1']  # the bonnet runs right out to the lamp
    atlas = sheet('hyace300_atlas', draw)
    paint = material('Body', 'F2F4F7', .42, image=atlas)
    trim = material('Trim', '2B2F36', .7, image=atlas)
    glass = material('Glass', '18232B', .16)
    rim = material('Wheels', 'A8AFB5', .5)
    rubber = material('Tyres', '17191D', .9)
    mech = material('Mechanical', 'FFFFFF', .6, image=atlas)
    number = material('Plate', 'FFFFFF', .5, image=plate_image('STR 4175 R'))
    red = material('Taillights', 'E53935', .4, glow=.8)
    lamp_red = material('TaillightHousing', 'C4242B', .45)
    white, lamp_dark = material('Headlights', 'E8EDEF', .3, glow=.8), material('HeadlightHousing', '2B2F36', .5)

    root = bpy.data.objects.new('Hyace300', None)
    bpy.context.collection.objects.link(root)
    parts = []

    def part(name, origin=(0, 0, 0), parent=None):
        parts.append(Part(name, origin, parent))
        return parts[-1]

    body = part('Body'); body.named(BODY, paint)
    bonnet = part('Bonnet', (0, V['WB1'].y, V['WB1'].z)); bonnet.named(BONNET, paint)
    # The tailgate hinges at the back of the roof and takes the roof's rear corner and the window with it: turn about X, - to open.
    lid = part('Boot_Lid', (0, V['RB1'].y, V['RB1'].z)); lid.named(TAILGATE, paint); lid.named(REAR_WINDOW, glass)
    front = part('Bumper_Front'); front.named(FRAME, paint); front.named(BUMPER_FRONT, trim)
    rear = part('Bumper_Rear'); rear.named(BUMPER_REAR, trim)
    nose = part('Trim'); nose.named(NOSE, trim)
    heads = part('Lights_Front'); heads.named(HEADLIGHT, lamp_dark)
    tails = part('Lights_Rear')  # tall and narrow, round the corner: red, a pale band, dark red
    tails.named('KT GB1 K1 LC1 LCt|LCt LC1 LS1 LSt', red); tails.named('K1 K2 LC2 LC1|LC1 LC2 LS2 LS1', mech); tails.named('K2 KB LCb LC2|LC2 LCb LSb LS2', lamp_red)
    glazing = part('Glass'); glazing.named(GLASS, glass)
    for p in (body, lid):  # the sheet's end views have no room above 1.2 m: those faces take a blank corner of it
        for i, (pts, mat, uvs) in enumerate(p.faces):
            n = sum((a.cross(b) for a, b in zip(pts, pts[1:] + pts[:1])), Vector())
            if mat is paint and abs(n.y) >= max(abs(n.x), abs(n.z)) and max(q.z for q in pts) > 1.21: p.faces[i] = (pts, mat, [(.985, .985)] * len(pts))
    skin = cast(*parts)
    bonnet.lined(); lid.lined()

    # Upper grille: one bright bar under the bonnet, and the blank oval.
    lay(nose, skin, 'front', [(.02, 1.034), (.502, 1.034), (.512, .984), (.02, .984)], 'chrome', .008)
    lay(nose, skin, 'front', [(.502, 1.034), (.580, 1.032), (.586, .984), (.512, .984)], 'chrome', .008)
    q = skin((0, 4, .975), (0, -1, 0)).y
    for grow, lift, mat in ((1, .022, trim), (.86, .029, 'chrome')): nose.face(oval(0, q + lift, .975, .124 * grow, .068 * grow, 12, -.27), mat, centre=Vector((0, 1, .975)))

    lay(front, skin, 'side', [(2.140, .640), (2.232, .670), (2.236, .455), (2.140, .575)], 'hose', .004)  # hollows in the corners of the bumper
    lay(front, skin, 'front', [(.735, .665), (.835, .655), (.840, .405), (.735, .420)], 'hose', .004)
    lay(nose, skin, 'side', [(-.990, 1.236), (-.956, 1.236), (-.956, 1.838), (-.990, 1.838)], trim, .004)  # behind the sliding door's glass
    for d in (-.024, .024):  # bar of the fixed quarter window, a strip either side of the fold in the glass
        lay(nose, skin, 'side', [(1.335, 1.204), (1.335 + d, 1.204 - d * .145), (1.170 + d, 1.614 - d * .60), (1.170, 1.614)], 'iron', .004)
    lay(lid, skin, 'rear', [(0, 1.054), (.400, 1.054), (.400, .980), (0, .980)], trim, .010)  # grip over the number plate

    for tag, owner, y, z, lean, s in (('Front', front, 2.454, .565, 0, 1), ('Rear', lid, -2.768, .850, .003, -1)):
        q = part(f'Plate_{tag}', (0, y, z), owner)  # its texture fills the face, so the game's own plate drawing can replace it
        w, h, c = .26, .0585, Vector((0, y - s * .1, z))
        at = lambda x, up, d: (-x * s, y + s * d + lean * up, z + up * h)  # x runs left to right as read
        f = [at(-w, -1, .012), at(w, -1, .012), at(w, 1, .012), at(-w, 1, .012)]
        b = [at(-w, -1, -.03), at(w, -1, -.03), at(w, 1, -.03), at(-w, 1, -.03)]
        q.face(f[::-1] if s > 0 else f, number, centre=c, uvs=[(0, 1), (1, 1), (1, 0), (0, 0)] if s > 0 else [(0, 0), (1, 0), (1, 1), (0, 1)])
        for i in range(4): q.face([f[i], f[(i + 1) % 4], b[(i + 1) % 4], b[i]], 'plastic', centre=Vector((0, y, z)))

    for y, z, dy, dz in ((.492, 1.155, .100, .022), (.140, 1.145, .030, .085)):  # door handles: the front door's lies, the sliding door's stands
        at = lambda a, b, out: (skin((3, y + a, z + b), (-1, 0, 0)).x + out, y + a, z + b)
        a, b, c, d = at(-dy, dz, -.004), at(dy, dz, -.004), at(dy, -dz, -.004), at(-dy, -dz, -.004)
        if dy > dz:
            r0, r1 = at(-dy * .75, 0, .028), at(dy * .75, 0, .028)
            faces = [a, b, r1, r0], [d, c, r1, r0], [a, d, r0], [b, c, r1]
        else:
            r0, r1 = at(0, -dz * .75, .028), at(0, dz * .75, .028)
            faces = [a, d, r0, r1], [b, c, r0, r1], [a, b, r1], [d, c, r0]
        for pts in faces:
            for s in (1, -1): nose.face([(p[0] * s, p[1], p[2]) for p in pts], trim, centre=Vector((s * .90, y, z)))

    # Headlamps: pale nearly to the dark rim, the two halves meeting on the fold, with a grey reflector in each.
    both(heads, on('P12 P3 P4', (.93, 0, .07), (.06, .88, .06), (.07, 0, .93)), white)
    both(heads, on('P1 P12 P4', (.90, .05, .05), (0, .93, .07), (0, .07, .93)), white)
    both(heads, on('P12 P3 P4', (.72, .20, .08), (.38, .46, .16), (.24, .30, .46), (.52, .04, .44), lift=.007), 'alloy')
    both(heads, on('P1 P12 P4', (.24, .66, .10), (.60, .22, .18), (.36, .10, .54), (.08, .44, .48), lift=.007), 'alloy')

    inner_skin(nose, trim)

    under = part('Underside')
    for a, axle in (('f', AXLE), ('r', -AXLE)):
        for names in lowpoly.WELLS.split('|'):
            if names[0] == a:
                for s in (1, -1): under.face([(V[k].x * s, V[k].y, V[k].z) for k in names.split()], 'well', centre=Vector((s * .8, axle, .34)), inward=True)
    for names, owner in zip(FLOOR.split('|'), (front, rear)):  # nose and tail, each one face across the car, leaving with its bumper
        half = [V[k] for k in names.split()]
        owner.face(half + [(-p.x, p.y, p.z) for p in half[:0:-1]], 'floor')
    flat = lambda x, y0, y1, z0=.24: under.face([(-x, y0, z0), (x, y0, z0), (x, y1, .24), (-x, y1, .24)], 'floor')
    flat(.955, V['r7'].y, V['f0'].y); flat(.56, V['f0'].y, V['f7'].y); flat(.56, V['r0'].y, V['r7'].y, .262)

    detail = part('Underside_Detail'); underside_rwd(detail)
    bay, motor, box = part('Engine_Bay'), part('Engine'), part('Engine_Hybrid')
    V['HM1'], V['P2'] = V['P12'], V['HS']  # the bay's rim follows the bonnet's edge
    engine_bay(bay)
    bay.faces = [f for f in bay.faces if not (len(f[0]) == 6 and f[1] == 'steel')]  # no suspension towers: they would cut through the lining
    squash(bay, [V[k] for k in ('WB0', 'WBm', 'WB1', 'HE', 'HM1', 'P2', 'HL')])
    engine_diesel(motor); squash(motor); one_box(box); squash(box)
    cabin(part('Boot_Bay'))
    back = part('Behind_Front'); behind(back, 1, nose=(2.050, 2.290, .50, .86))
    for pts, _, _ in back.faces:
        for q in pts:
            if abs(q.y - 2.050) < 1e-5 and q.z > .55: q.z = .97 if abs(q.x) < .6 else .90  # up behind the lamps
            q.z = max(q.z, .255)
    back.face([(-.50, 2.290, .86), (.50, 2.290, .86), (.50, 2.385, .90), (-.50, 2.385, .90)], 'bay', centre=Vector((0, 2.3, 1.2)))  # up to the nose panel
    both(back, [V['P3'], V['P4'], (.86, 2.050, .90), (.50, 2.290, .86)], 'well', centre=Vector((0, 2.2, 1.4)))  # under the lamps
    for s in (1, -1):  # from there back to the wing
        back.face([(s * q[0], q[1], q[2]) for q in ((.86, 2.050, .50), (.86, 2.050, .90), V['P4'] - Vector((.012, .012, 0)), V['S1'] - Vector((.012, .012, 0)), V['f5'] - Vector((.012, 0, 0)))], 'well', centre=Vector((s * .5, 1.8, .7)))
    behind_tail(part('Behind_Rear'))

    for tag, s in (('R', 1), ('L', -1)):  # the game puts its own mirrors, with a picture in them, where these are
        m = part(f'Mirror_{tag}', (s * .93, 1.24, 1.27))
        inn = [(.965, 1.285, 1.300), (.965, 1.270, 1.490), (.965, 1.130, 1.500), (.965, 1.130, 1.285)]
        out = [(1.150, 1.235, 1.310), (1.140, 1.225, 1.475), (1.140, 1.130, 1.490), (1.150, 1.130, 1.295)]
        centre = Vector((s * 1.055, 1.20, 1.39))
        f = lambda pts, mat: m.face([(x * s, y, z) for x, y, z in pts], mat, centre=centre)
        f([inn[0], inn[1], out[1], out[0]], paint); f([inn[1], inn[2], out[2], out[1]], paint); f([inn[0], inn[3], out[3], out[0]], trim)
        f(out, paint); f(inn, paint); f([inn[2], out[2], out[3], inn[3]], glass)
        m.box((s * .965 - .065, s * .965 + .065), (1.165, 1.265), (1.235, 1.305), trim)  # its arm, from the door

    for tag, x, y in (('FL', -1, 1), ('FR', 1, 1), ('RL', -1, -1), ('RR', 1, -1)):
        w = wheel(f'Wheel_{tag}', x * TRACK_HALF, y * AXLE, (rubber, rim), 0); parts.append(w)
        for k in {id(q): q for pts, _, _ in w.faces for q in pts}.values():  # a van's deep tyre on a small rim
            if math.hypot(k.y - y * AXLE, k.z - TYRE_R) < TYRE_R * .76: k.y, k.z = y * AXLE + (k.y - y * AXLE) * .90, TYRE_R + (k.z - TYRE_R) * .90
        for k in range(6):  # six windows between broad spokes
            m, out = math.pi * k / 3 + math.pi / 6, x * (TRACK_HALF + .1105)
            w.face([(out, y * AXLE + r * math.cos(m + a), TYRE_R + r * math.sin(m + a)) for r, a in ((.095, -.16), (.200, -.27), (.200, .27), (.095, .16))], rubber, centre=Vector((0, y * AXLE, TYRE_R)))

    for p in parts:  # Mechanical without a colour name is plain white: the pale band of the tail lamps
        p.faces = [(pts, mat, [(.985, .985)] * len(pts)) if mat is mech else (pts, mat, uvs) for pts, mat, uvs in p.faces]
    save('Hyace300', parts, root, mech, HERE)


main()

"""Builds the low-poly Vyano people carrier and writes vyano.blend and vyano.glb next to this file.

    blender --background --factory-startup --python models/vyano/build_vyano.py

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

# 5.008 m long, 1.901 m wide, 1.890 m tall, 3.20 m between the axles. Measured off the sheet's side view against the wheelbase; its overhangs are drawn
# 3% long and are shortened to the stated length.
AXLE, TYRE_R, TRACK_HALF = 1.60, .34, .815


def along(a, b, t): return tuple(p + (q - p) * t for p, q in zip(a, b))


def level(a, b, z): return along(P[a], P[b], (z - P[a][2]) / (P[b][2] - P[a][2]))  # where the edge a-b passes height z


# ---------------------------------------------------------------- points (right-hand side)
P = {
    # roof, front to back: 0 = centre line, 1 = edge
    'RF0': (0, .760, 1.757), 'RF1': (.665, .660, 1.735), 'RN0': (0, .25, 1.862), 'RN1': (.672, .24, 1.818), 'RM0': (0, -.55, 1.888), 'RM1': (.680, -.55, 1.838),
    'RR0': (0, -1.65, 1.876), 'RR1': (.680, -1.65, 1.828), 'RB0': (0, -2.290, 1.835), 'RB1': (.672, -2.250, 1.800),
    # spoiler lip (SP top, SD bottom) and the top of the rear window under it
    'SP0': (0, -2.418, 1.772), 'SP1': (.662, -2.375, 1.748), 'SD0': (0, -2.410, 1.725), 'SD1': (.666, -2.367, 1.704), 'GT0': (0, -2.365, 1.715), 'GT1': (.674, -2.325, 1.695),
    # windscreen base
    'WB0': (0, 1.690, 1.250), 'WBm': (.45, 1.620, 1.247), 'WB1': (.790, 1.460, 1.228),
    # side window outline: w = bottom, t = top (a/b either side of the door pillar)
    'w0': (.868, -2.265, 1.235), 'w1': (.888, -1.03, 1.212), 'w2a': (.888, .105, 1.172), 'w2b': (.888, .250, 1.165), 'w5': (.884, 1.06, 1.122), 'w6': (.862, 1.490, 1.100),
    'wt': (.842, -2.270, 1.330), 't0a': (.752, -2.130, 1.620), 't0b': (.724, -1.930, 1.718), 't1': (.722, -1.03, 1.738), 't2a': (.722, .105, 1.742), 't2b': (.724, .250, 1.740),
    't3': (.732, .550, 1.712), 't4': (.750, .830, 1.642), 't5': (.800, 1.130, 1.440),
    # shoulder
    'h1': (.924, -2.200, .970), 'h2': (.934, -1.05, .950), 'h3': (.934, .150, .930), 'h4': (.922, 1.300, .915),
    # doors: the low crease and the top of the sill
    'd1': (.9505, -1.10, .535), 'd2': (.9505, .150, .522), 'd3': (.9505, 1.10, .510), 'l1': (.930, -1.10, .285), 'l2': (.930, 1.10, .285),
    # bonnet
    'HC': (0, 1.970, 1.140), 'HE': (.765, 1.800, 1.080), 'HM0': (0, 2.170, 1.052), 'HM1': (.520, 2.090, 1.040), 'HL': (0, 2.285, .965), 'HS': (.550, 2.218, .950),
    # headlight: P1 the tip on the wing, P12 the top inner corner, P3 the foot beside the grille, P4 the low outer corner
    'P1': (.875, 1.965, .950), 'P12': (.615, 2.200, .912), 'P3': (.522, 2.325, .692), 'P4': (.900, 2.065, .738),
    # nose: grille G, intake Q, fog lamp pocket N, lip L, foot Z
    'G0': (0, 2.315, .918), 'G1': (.540, 2.258, .908), 'G3': (0, 2.395, .650), 'G2': (.460, 2.350, .655),
    'Q0': (0, 2.420, .455), 'Q1': (.435, 2.380, .455), 'Q2': (.370, 2.382, .300), 'Q3': (0, 2.410, .300),
    'N1': (.595, 2.325, .455), 'N2': (.550, 2.338, .315), 'N3': (.850, 2.165, .475), 'N4': (.818, 2.190, .330),
    'L0': (0, 2.420, .275), 'Lm': (.450, 2.378, .275), 'L1': (.840, 2.178, .280), 'Z0': (0, 2.385, .215), 'Zm': (.450, 2.345, .215), 'Z1': (.815, 2.156, .213), 'Z2': (.930, 2.050, .212),
    # tail: foot of the window GB, crease M, foot of the tailgate B; tail lamp corner LC and side LS; bumper C, its ledge E, its foot F
    'GB0': (0, -2.520, 1.200), 'GB1': (.757, -2.475, 1.200), 'M0': (0, -2.550, .700), 'M1': (.757, -2.505, .700), 'B0': (0, -2.540, .440), 'B1': (.745, -2.495, .440),
    'LCt': (.820, -2.415, 1.305), 'LCb': (.900, -2.450, .785), 'LSt': (.850, -2.315, 1.305), 'LSb': (.935, -2.345, .785),
    'C2': (.930, -2.440, .690), 'C3': (.9505, -1.960, .700), 'E0': (0, -2.588, .415), 'E1': (.745, -2.543, .415), 'E2': (.940, -2.425, .430),
    'F0': (0, -2.555, .290), 'F1': (.735, -2.510, .285), 'F2': (.925, -2.400, .270),
}
P['KT'], P['KB'] = level('GT1', 'GB1', 1.305), level('GB1', 'M1', .785)  # the lamp's inner edge, along the tailgate
for n, z in ((1, 1.040), (2, .925)): P[f'K{n}'], P[f'LC{n}'], P[f'LS{n}'] = level('GB1', 'M1', z), level('LCt', 'LCb', z), level('LSt', 'LSb', z)  # its pale band
ARCH = [(-.425, .21), (-.405, .43), (-.285, .655), (-.105, .755), (.105, .755), (.285, .655), (.405, .43), (.425, .21)]

BODY = '''RF0 RF1 RN1 RN0|RN0 RN1 RM1 RM0|RM0 RM1 RR1 RR0|RR0 RR1 RB1 RB0
RF1 WB1 t5|WB1 w6 t5|RF1 t5 t4|RF1 t4 t3|RF1 t3 RN1|RN1 t3 t2b|RN1 t2b t2a RM1|RM1 t2a t1|RM1 t1 RR1|RR1 t1 t0b|RR1 t0b RB1
RB1 t0b t0a|RB1 t0a GT1|GT1 t0a wt|GT1 wt LCt KT|wt LSt LCt|wt w0 LSt|w0 h1 LSt|LSt h1 LSb
w6 w5 h4|w5 w2b h3 h4|w2b w2a h3|w2a w1 h2 h3|w1 w0 h1 h2|WB1 w6 P1 HE|w6 h4 P1|HE P1 P12
h2 h3 d2 d1|h3 h4 d3 d2|d1 d2 l1|d2 l2 l1|d2 d3 l2|l1 l2 f0 r7|r6 l1 r7|l2 f1 f0
h4 f2 d3|h4 f3 f2|h4 P1 f4 f3|P1 f5 f4|P1 P4 f5|d3 f2 f1 l2
h2 d1 r5|r5 d1 l1 r6|h2 r5 r4|h2 r4 r3|h2 r3 h1|h1 r3 C3|C3 r3 r2|h1 C3 LSb|LSb C3 C2|LSb C2 LCb|LCb C2 M1 KB'''
BONNET = 'WB0 WBm HC|WBm HE HC|WBm WB1 HE|HC HE HM1|HC HM1 HM0|HE P12 HM1|HM1 P12 HS|HM0 HM1 HL|HM1 HS HL'
TAILGATE = 'RB0 RB1 SP1 SP0|RB1 SP1 SD1 GT1|GB0 GB1 K1 K2 KB M1 M0|M0 M1 B1 B0'
REAR_WINDOW = 'GT0 GT1 KT GB1 GB0'
BUMPER_FRONT = '''G3 G2 Q1 Q0|G2 P3 N1 Q1|P3 N3 N1|P3 P4 N3|P4 N3 f6 f5|N3 N4 f7 f6|N4 Z2 f7
Q1 N1 N2 Q2|Q3 Q2 Lm L0|Q2 N2 Lm|N2 N4 L1 Lm|N4 Z2 L1|L0 Lm Zm Z0|Lm L1 Z1 Zm|L1 Z2 Z1'''
INTAKE = 'Q0 Q1 Q2 Q3|N1 N3 N4 N2'  # and the fog lamp pockets
BUMPER_REAR = 'M1 C2 E2 B1|B1 E2 E1|B0 B1 E1 E0|C2 C3 r2|C2 r2 r1 E2|E2 r1 r0 F2|E0 E1 F1 F0|E1 E2 F2 F1'
GLASS = 'RF0 RF1 WBm WB0|RF1 WB1 WBm|w0 wt t0a t0b t1 w1|w1 t1 t2a w2a|w2b t2b t3 t4 w5|w5 t4 t5 w6'
PILLAR = 'w2a w2b t2b t2a'
GRILLE = 'G0 G1 G2 G3'
NOSE = 'HL HS G1 G0|HS P12 G1|P12 P3 G2 G1'
HEADLIGHT = 'P1 P12 P4|P12 P3 P4'
FLOOR = 'Z0 Zm Z1 Z2 f7|F0 F1 F2 r0'


def engine_diesel(p):
    """A 2.1 litre diesel four, set lengthways: belts at the nose, gearbox behind the bulkhead, turbo on the car's right, inlet on its left."""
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
            q.y, q.z = q.y * AXLE / 1.437, .208 - (.20 - q.z) * .55
            if q.y < -2.03: q.y, q.z = -2.03 + (q.y + 2.03) * .60, q.z + .020


def squash(p, fixed=()):
    """Fits an engine and bay made for a saloon's long bonnet under this short one: the back of them goes in under the windscreen. Points in fixed stay."""
    for pts, _, _ in p.faces:
        for q in pts:
            if not any((Vector((abs(q.x), q.y, q.z)) - f).length < 1e-4 for f in fixed): q.y, q.z = 1.40 + (q.y - 1.02) * .77, q.z + .14


def cabin(p):
    """What the open tailgate shows: the load floor, the backs of the seats, and the trim up both sides to the roof."""
    v = {k: tuple(V[k]) for k in ('RB0', 'RB1', 'GT1', 'KT', 'GB1', 'KB', 'M1', 'B1', 'B0')}
    top, bar, sill, foot, waist = (.60, -1.45, 1.78), (.545, -1.35, .50), (.545, -2.43, .50), (0, -2.47, .50), (.550, -2.15, 1.10)
    mid = Vector((0, -1.95, 1.1))
    rim = [v[k] for k in ('RB1', 'GT1', 'KT', 'GB1', 'KB', 'M1')]
    tub(p, [(v['RB0'], v['RB1'], top, (0, -1.45, 1.82)), (v['RB1'], waist, top), (top, waist, bar), (waist, sill, bar), (v['M1'], v['B1'], sill, waist), (v['B1'], v['B0'], foot, sill)]
        + [(a, b, waist) for a, b in zip(rim, rim[1:])], 'carpet', mid)
    p.face([bar, sill, foot, (-.545, -2.43, .50), (-.545, -1.35, .50)], 'bay', centre=mid, inward=True)
    p.face([(-.545, -1.35, .50), bar, top, (0, -1.45, 1.82), (-.60, -1.45, 1.78)], 'carpet', centre=mid, inward=True)
    for x in (-.28, .28):  # rear seats
        p.box((x - .25, x + .25), (-1.68, -1.44), (.50, 1.20), 'cover', (.96, .7), 'bf')
        p.box((x - .12, x + .12), (-1.62, -1.50), (1.22, 1.40), 'cover', (.9, .7), 'bf')


def behind_tail(p):
    """The structure under the rear bumper: closing panels, crash cans and beam."""
    c = Vector((0, -1.5, .45))
    for s in (1, -1):
        p.face([(s * .56, -2.035, .27), (s * .90, -2.035, .27), (s * .90, -2.035, .82), (s * .56, -2.035, .82)], 'well', centre=c)
        p.face([(s * .56, -2.035, .27), (s * .56, -2.36, .31), (s * .56, -2.36, .60), (s * .56, -2.035, .82)], 'bay', centre=c)
        p.box((s * .40 - .05, s * .40 + .05), (-2.42, -2.36), (.33, .42), 'iron', skip='btf')
    p.face([(-.56, -2.36, .31), (.56, -2.36, .31), (.56, -2.36, .48), (-.56, -2.36, .48)], 'bay', centre=c)
    p.face([(-.56, -2.035, .27), (.56, -2.035, .27), (.56, -2.36, .31), (-.56, -2.36, .31)], 'floor', centre=c)
    p.box((-.58, .58), (-2.455, -2.42), (.325, .42), 'steel')


def draw(px, line, grid):
    SIDE, TOP, FRONT, REAR = views()
    gap = .42
    side = lambda *yz: [(0, y, z) for y, z in yz]
    line(SIDE, side((1.128, 1.16), (1.120, .60), (1.080, .310), (-1.010, .310), (-1.020, .90), (-1.032, 1.22)), 1.8, gap)  # doors
    line(SIDE, side((.150, 1.18), (.140, .310)), 1.8, gap)
    line(SIDE, side((.170, 1.74), (.180, 1.80)), 1.6, .5); line(SIDE, side((-1.030, 1.73), (-1.010, 1.80)), 1.6, .5)
    line(SIDE, side((-1.045, 1.012), (-2.205, 1.040)), 5, .10)  # the sliding door's rail
    line(SIDE, side((-1.045, 1.036), (-2.205, 1.064)), 1.8, .78)
    line(SIDE, side((-1.93, .697), (-2.46, .690)), 1.8, .5); line(SIDE, side((2.065, .738), (1.885, .655)), 1.8, .5)  # tops of the bumpers
    for y in (AXLE, -AXLE): line(SIDE, side(*[(y + dy, z) for dy, z in ((-.478, .30), (-.455, .46), (-.325, .705), (-.122, .820), (.122, .820), (.325, .705), (.455, .46), (.478, .30))]), 2, .86)  # wheel arch lips
    for y, z in ((.320, 1.037), (-.060, 1.050)): line(SIDE, side((y - .06, z + .012), (y + .06, z + .012)), 13, .62)  # hollows behind the door handles
    for s in (1, -1):
        line(TOP, [(s * P[k][0], P[k][1], 0) for k in ('WB1', 'HE', 'P12', 'HS', 'HL')], 3, .45)  # bonnet: the line straddles the real edge
        for x in (.15, .44): line(TOP, [(s * x, .20, 0), (s * x, -2.02, 0)], 3, .76)  # grooves in the roof
        line(FRONT, [(s * P[k][0], 0, P[k][2]) for k in ('P12', 'HS', 'HL')], 2.5, .45)
        line(REAR, [(s * P[k][0], 0, P[k][2]) for k in ('KB', 'M1', 'B1', 'B0')], 3, gap)
        for z in (.415, .377, .340): line(FRONT, [(0, 0, z), (s * .40, 0, z)], 2.5, .45)
    gx, gy = grid
    x, z = np.abs((gx - REAR[0]) / lowpoly.SCALE - 1.05), 1.2 - (gy - REAR[1]) / lowpoly.SCALE
    recess = (gx > REAR[0]) & (gy > REAR[1]) & (z < 1.0) & (z > .775) & (x < .29 + (z - .775) * .42)
    px[recess] *= (.58 + .30 * (1.0 - z[recess]) / .225)[:, None]  # number plate recess, darkest under its top edge


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    use(P, ARCH, AXLE, (TYRE_R, .215), scale=188, middle=.82, tall=1.91, half=.96, longest=2.62, top=372, ends=736, rim_x=(.935, .9505), low=.255)
    atlas = sheet('vyano_atlas', draw)
    paint = material('Body', 'F2F4F7', .42, image=atlas)
    trim = material('Trim', '2B2F36', .7, image=atlas)
    glass = material('Glass', '18232B', .16)
    rim = material('Wheels', 'A8ADB2', .5)
    rubber = material('Tyres', '17191D', .9)
    mech = material('Mechanical', 'FFFFFF', .6, image=atlas)
    number = material('Plate', 'FFFFFF', .5, image=plate_image('STR 4175 R'))
    red, lamp_red = material('Taillights', 'E53935', .4, glow=.8), material('TaillightHousing', 'C4242B', .45)
    white, lamp_dark = material('Headlights', 'E8EDEF', .3, glow=.8), material('HeadlightHousing', '2B2F36', .5)

    root = bpy.data.objects.new('Vyano', None)
    bpy.context.collection.objects.link(root)
    parts = []

    def part(name, origin=(0, 0, 0), parent=None):
        parts.append(Part(name, origin, parent))
        return parts[-1]

    body = part('Body'); body.named(BODY, paint)
    bonnet = part('Bonnet', (0, V['WB1'].y, V['WB1'].z)); bonnet.named(BONNET, paint)
    # The tailgate hinges at the back of the roof and takes the spoiler and the rear window with it: turn about X, - to open.
    lid = part('Boot_Lid', (0, V['RB1'].y, V['RB1'].z)); lid.named(TAILGATE, paint); lid.named(REAR_WINDOW, glass)
    lid.named('SP0 SP1 SD1 SD0', paint)
    lid.named('SD0 SD1 GT1 GT0', trim, centre=Vector((0, -2.35, 1.90)))
    front = part('Bumper_Front'); front.named(BUMPER_FRONT, paint); front.named(INTAKE, trim)
    rear = part('Bumper_Rear'); rear.named(BUMPER_REAR, paint)
    nose = part('Trim'); nose.named(NOSE, paint); nose.named(GRILLE + '|' + PILLAR, trim)
    heads = part('Lights_Front'); heads.named(HEADLIGHT, lamp_dark)
    tails = part('Lights_Rear')  # tall and narrow, round the corner: red, a pale band, red
    tails.named('KT GB1 K1 LC1 LCt|LCt LC1 LS1 LSt', red); tails.named('K1 K2 LC2 LC1|LC1 LC2 LS2 LS1', mech); tails.named('K2 KB LCb LC2|LC2 LCb LSb LS2', red)
    glazing = part('Glass'); glazing.named(GLASS, glass)
    for p in (body, lid):  # the sheet's rear view has no room above 1.2 m: those faces take a blank corner of it
        for i, (pts, mat, uvs) in enumerate(p.faces):
            n = sum((a.cross(b) for a, b in zip(pts, pts[1:] + pts[:1])), Vector())
            if mat is paint and abs(n.y) >= max(abs(n.x), abs(n.z)) and max(q.z for q in pts) > 1.21: p.faces[i] = (pts, mat, [(.985, .985)] * len(pts))
    skin = cast(*parts)
    bonnet.lined(); lid.lined()

    # Grille: two bright slats and the blank ring.
    for z, edge in ((.838, .508), (.735, .474)): lay(nose, skin, 'front', [(.02, z + .010), (edge, z + .010), (edge - .007, z - .010), (.02, z - .010)], 'alloy', .008)
    q = skin((0, 4, .785), (0, -1, 0)).y
    nose.face(oval(0, q + .018, .785, .108, .108, 12, -.30), mech); nose.face(oval(0, q + .025, .785, .084, .084, 12, -.30), trim)

    lay(nose, skin, 'side', [(-1.048, 1.215), (-1.012, 1.214), (-1.012, 1.735), (-1.048, 1.735)], trim, .004)  # behind the sliding door's glass
    lay(nose, skin, 'side', [(1.040, 1.126), (1.085, 1.122), (1.085, 1.462), (1.040, 1.492)], trim, .004)  # bar of the quarter window
    lay(lid, skin, 'rear', [(0, 1.764), (.15, 1.755), (.15, 1.735), (0, 1.743)], lamp_red, .004)  # high brake lamp
    lid.face([skin((x, -4, z), (0, 1, 0)) - Vector((0, .010, 0)) for x, z in ((-.235, 1.150), (-.205, 1.135), (-.050, 1.235), (-.060, 1.250))], trim)  # wiper arm

    # Roof rails, along the edges only: the taxi sign stands between them.
    ends = [(.60, 1.725), (.30, 1.864), (-2.02, 1.876), (-2.215, 1.785)]
    a, b = [(.655, y, z) for y, z in ends], [(.622, y, z + .006) for y, z in ends]
    for s in (1, -1):
        at = lambda pts: [(x * s, y, z) for x, y, z in pts]
        c = Vector((s * .638, -.9, 1.80))
        nose.face(at(a), trim, centre=c); nose.face(at(b), trim, centre=c)
        for i in range(3): nose.face(at([a[i], a[i + 1], b[i + 1], b[i]]), trim, centre=Vector((s * .638, -.9, 1.60)))

    for tag, owner, y, z, lean, s in (('Front', front, 2.409, .553, -.006, 1), ('Rear', lid, -2.541, .880, .004, -1)):
        q = part(f'Plate_{tag}', (0, y, z), owner)  # its texture fills the face, so the game's own plate drawing can replace it
        w, h, c = .26, .0585, Vector((0, y - s * .1, z))
        at = lambda x, up, d: (-x * s, y + s * d + lean * up, z + up * h)  # x runs left to right as read
        f = [at(-w, -1, .012), at(w, -1, .012), at(w, 1, .012), at(-w, 1, .012)]
        b = [at(-w, -1, -.03), at(w, -1, -.03), at(w, 1, -.03), at(-w, 1, -.03)]
        q.face(f[::-1] if s > 0 else f, number, centre=c, uvs=[(0, 1), (1, 1), (1, 0), (0, 0)] if s > 0 else [(0, 0), (1, 0), (1, 1), (0, 1)])
        for i in range(4): q.face([f[i], f[(i + 1) % 4], b[(i + 1) % 4], b[i]], 'plastic', centre=Vector((0, y, z)))

    for y, z in ((.320, 1.037), (-.060, 1.050)):  # door handles: a ridge standing off the door
        at = lambda dy, dz, out: (skin((3, y + dy, z + dz), (-1, 0, 0)).x + out, y + dy, z + dz)
        a, b, c, d = at(-.120, .020, -.004), at(.120, .020, -.004), at(.120, -.024, -.004), at(-.120, -.024, -.004)
        r0, r1 = at(-.09, 0, .028), at(.09, 0, .028)
        for pts in ([a, b, r1, r0], [d, c, r1, r0], [a, d, r0], [b, c, r1]): both(nose, pts, paint)

    # Headlamps: pale nearly to the dark rim, the two halves meeting on the fold, with a grey reflector in each.
    both(heads, on('P12 P3 P4', (.93, 0, .07), (.06, .88, .06), (.07, 0, .93)), white)
    both(heads, on('P1 P12 P4', (.90, .05, .05), (0, .93, .07), (0, .07, .93)), white)
    both(heads, on('P12 P3 P4', (.62, .30, .08), (.34, .54, .12), (.24, .40, .36), (.46, .16, .38), lift=.007), 'alloy')
    both(heads, on('P1 P12 P4', (.34, .54, .12), (.62, .24, .14), (.40, .10, .50), (.18, .34, .48), lift=.007), 'alloy')

    under = part('Underside')
    for a, axle in (('f', AXLE), ('r', -AXLE)):
        for names in lowpoly.WELLS.split('|'):
            if names[0] == a:
                for s in (1, -1): under.face([(V[k].x * s, V[k].y, V[k].z) for k in names.split()], 'well', centre=Vector((s * .8, axle, .34)), inward=True)
    for names, owner in zip(FLOOR.split('|'), (front, rear)):  # nose and tail, each one face across the car, leaving with its bumper
        half = [V[k] for k in names.split()]
        owner.face(half + [(-p.x, p.y, p.z) for p in half[:0:-1]], 'floor')
    flat = lambda x, y0, y1, z0=.21: under.face([(-x, y0, z0), (x, y0, z0), (x, y1, .21), (-x, y1, .21)], 'floor')
    flat(.935, V['r7'].y, V['f0'].y); flat(.56, V['f0'].y, V['f7'].y); flat(.56, V['r0'].y, V['r7'].y, .255)

    detail = part('Underside_Detail'); underside_rwd(detail)
    bay, motor, box = part('Engine_Bay'), part('Engine'), part('Engine_Hybrid')
    V['HM1'], V['P2'] = V['P12'], V['HS']  # the bay's rim follows the bonnet's edge
    engine_bay(bay)
    bay.faces = [f for f in bay.faces if not (len(f[0]) == 6 and f[1] == 'steel')]  # no suspension towers: they would cut through the lining
    squash(bay, [V[k] for k in ('WB0', 'WBm', 'WB1', 'HE', 'HM1', 'P2', 'HL')])
    engine_diesel(motor); squash(motor); one_box(box); squash(box)
    cabin(part('Boot_Bay'))
    back = part('Behind_Front'); behind(back, 1, nose=(2.032, 2.210, .50, .70))
    for pts, _, _ in back.faces:
        for q in pts:
            if abs(q.y - 2.032) < 1e-5 and q.z > .55: q.z = .84 if abs(q.x) < .6 else .78  # up behind the lamps
            q.z = max(q.z, .225)
    for s in (1, -1):  # from there back to the wing
        back.face([(s * q[0], q[1], q[2]) for q in ((.86, 2.032, .50), (.86, 2.032, .78), V['P4'] - Vector((.012, .012, 0)), V['f5'] - Vector((.012, 0, 0)))], 'well', centre=Vector((s * .5, 1.8, .7)))
    behind_tail(part('Behind_Rear'))

    for tag, s in (('R', 1), ('L', -1)):  # the game puts its own mirrors, with a picture in them, where these are
        m = part(f'Mirror_{tag}', (s * .875, 1.03, 1.14)); m.move = Vector((s * .072, .28, .10))
        inn = [(.822, .84, 1.066), (.822, .83, 1.160), (.822, .68, 1.180), (.822, .68, 1.066)]
        mid = [(.900, .83, 1.056), (.900, .80, 1.195), (.900, .66, 1.205), (.900, .66, 1.056)]
        out = [(.990, .75, 1.085), (.985, .74, 1.150), (.985, .66, 1.160), (.990, .66, 1.080)]
        centre = Vector((s * .90, .74, 1.12))
        f = lambda pts, mat: m.face([(x * s, y, z) for x, y, z in pts], mat, centre=centre)
        for a, b in ((inn, mid), (mid, out)):
            f([a[0], a[1], b[1], b[0]], paint); f([a[1], a[2], b[2], b[1]], paint); f([a[0], a[3], b[3], b[0]], trim)
        f(out, paint); f(inn, trim)
        f([inn[2], mid[2], out[2], out[3], mid[3], inn[3]], glass)
        foot, low = [(.790, .83, 1.045), (.790, .71, 1.045), (.88, .71, 1.062), (.88, .81, 1.062)], [(.808, .80, .985), (.808, .72, .985)]
        f([foot[0], low[0], foot[3]], trim); f([low[0], low[1], foot[2], foot[3]], trim); f([foot[1], low[1], foot[2]], trim)

    for tag, x, y in (('FL', -1, 1), ('FR', 1, 1), ('RL', -1, -1), ('RR', 1, -1)):
        parts.append(wheel(f'Wheel_{tag}', x * TRACK_HALF, y * AXLE, (rubber, rim), 0))
        for k in range(5):  # five windows between broad spokes
            m, out = 2 * math.pi * k / 5 + .314, x * (TRACK_HALF + .1105)
            parts[-1].face([(out, y * AXLE + r * math.cos(m + a), TYRE_R + r * math.sin(m + a)) for r, a in ((.095, 0), (.208, -.36), (.226, 0), (.208, .36))], rubber, centre=Vector((0, y * AXLE, TYRE_R)))

    for p in parts:  # Mechanical without a colour name is plain white: the ring, and the pale band of the tail lamps
        p.faces = [(pts, mat, [(.985, .985)] * len(pts)) if mat is mech else (pts, mat, uvs) for pts, mat, uvs in p.faces]
    save('Vyano', parts, root, mech, HERE)


main()

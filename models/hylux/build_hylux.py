"""Builds the low-poly Hylux double-cab pickup and writes hylux.blend and hylux.glb next to this file.

    blender --background --factory-startup --python models/hylux/build_hylux.py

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

# 5.325 m long, 1.855 m wide, 1.815 m tall, 3.085 m between the axles. Measured off the sheet's side view against the wheelbase; its overhangs are
# drawn 9% short of the stated length and are stretched to it, and its heights are drawn 6% too tall and are scaled to the stated height.
AXLE, TYRE_R, TYRE_W, TRACK_HALF = 1.5425, .385, .25, .780
FLOOR_Z = .86  # of the load bed

# ---------------------------------------------------------------- points (right-hand side)
P = {
    # roof, front to back: 0 = centre line, 1 = edge; C = top of the cab's back
    'RF0': (0, .52, 1.755), 'RF1': (.585, .48, 1.735), 'RN0': (0, .15, 1.800), 'RN1': (.605, .12, 1.775), 'RM0': (0, -.35, 1.815), 'RM1': (.610, -.35, 1.790),
    'RR0': (0, -.95, 1.800), 'RR1': (.605, -.93, 1.775), 'CT0': (0, -1.040, 1.765), 'CT1': (.612, -1.015, 1.735),
    # rear window, and the cab's back down to the bed's rail
    'GT0': (0, -1.049, 1.715), 'GT1': (.555, -1.035, 1.700), 'GB0': (0, -1.082, 1.410), 'GB1': (.690, -1.056, 1.410), 'CB0': (0, -1.088, 1.354), 'CB': (.788, -1.058, 1.354),
    # windscreen base
    'WB0': (0, 1.224, 1.322), 'WBm': (.45, 1.180, 1.314), 'WB1': (.720, 1.080, 1.295),
    # side window outline: w = bottom, t = top (a/b either side of the door pillar)
    'w0': (.796, -.690, 1.311), 'w2a': (.800, -.095, 1.300), 'w2b': (.801, .020, 1.297), 'w3': (.812, .925, 1.262),
    't0': (.683, -.850, 1.660), 't0b': (.660, -.785, 1.730), 't1a': (.657, -.160, 1.739), 't1b': (.657, -.035, 1.739), 't2': (.664, .400, 1.717), 't3': (.720, .700, 1.545),
    # shoulder crease h, low crease d, bottom of the cab l
    'h1': (.888, -1.045, 1.145), 'hF': (.888, 1.050, 1.145), 'hG': (.903, 1.500, 1.100),
    'd1': (.900, -.930, .720), 'd3': (.900, .970, .720), 'l1': (.850, -.970, .456), 'l3': (.850, 1.020, .456),
    # flares round the front wheel F and the rear one G
    'F1': (.905, 1.035, .640), 'F2': (.900, 1.175, .945), 'F3': (.900, 1.335, .990), 'F4': (.902, 1.750, .990), 'F5': (.888, 1.912, .915),
    'G0': (.893, -2.085, .530), 'G1': (.900, -2.055, .650), 'G2': (.900, -1.905, .995), 'G3': (.900, -1.750, 1.035), 'G4': (.900, -1.335, 1.035), 'G5': (.900, -1.175, .985), 'G6': (.900, -1.030, .650),
    # bed: rail b outside, bi inside; tail column: C inner edge by the tailgate, c its corner
    'b1': (.852, -1.066, 1.354), 'b2': (.862, -2.660, 1.354), 'bc': (.845, -2.752, 1.354), 'bj': (.705, -2.770, 1.354), 'h2': (.902, -2.150, 1.145),
    'bi1': (.765, -1.066, 1.354), 'bi2': (.765, -2.540, 1.354), 'bi3': (.705, -2.690, 1.354),
    'Ci': (.705, -2.782, .730), 'Cc': (.880, -2.745, .730), 'Cs': (.906, -2.620, .730), 'Bq': (.880, -2.540, .557),
    # tail lamp: inner edge LT LB, corner Lc, the end that wraps round Ls
    'LTi': (.705, -2.788, 1.250), 'LTc': (.858, -2.758, 1.250), 'LTs': (.880, -2.700, 1.245), 'LMc': (.888, -2.758, 1.040), 'LMs': (.902, -2.625, 1.060),
    'LBi': (.705, -2.790, .850), 'LBc': (.884, -2.752, .850), 'LBs': (.908, -2.540, .875),
    # bonnet
    'HC0': (0, 1.550, 1.300), 'HC1': (.550, 1.450, 1.282), 'HE': (.795, 1.440, 1.232), 'HM0': (0, 2.020, 1.252), 'HM1': (.560, 1.900, 1.218),
    'K0': (0, 2.440, 1.142), 'K1': (.413, 2.405, 1.142),
    # headlamp
    'P1': (.850, 1.800, 1.165), 'P12': (.730, 2.170, 1.137), 'P2': (.452, 2.396, 1.120), 'P3': (.556, 2.402, .952), 'P34': (.755, 2.235, .955), 'P4': (.862, 2.025, .974),
    # grille surround: outer edge K, inner edge I, and the grille J set back in it
    'Kw': (.606, 2.420, .863), 'Kl': (.594, 2.435, .672), 'Kb': (.500, 2.468, .598), 'Kb0': (0, 2.500, .598),
    'I0': (0, 2.462, 1.096), 'I1': (.386, 2.432, 1.096), 'Iw': (.532, 2.455, .863), 'Il': (.512, 2.465, .692), 'Ib': (.452, 2.482, .652), 'Ib0': (0, 2.5025, .652),
    'J0': (0, 2.380, 1.090), 'J1': (.370, 2.380, 1.090), 'Jw': (.512, 2.400, .863), 'Jl': (.492, 2.410, .702), 'Jb': (.440, 2.430, .665), 'Jb0': (0, 2.430, .665),
    # fog lamp pocket N, lower grille Q, chin X
    'N1': (.700, 2.335, .785), 'Na': (.680, 2.368, .610), 'N2': (.715, 2.352, .540), 'N3': (.868, 2.170, .785), 'N4': (.868, 2.180, .540),
    'Q0': (0, 2.5025, .560), 'Q1': (.413, 2.478, .560), 'Q2': (.545, 2.415, .372), 'Q3': (0, 2.440, .372), 'X1': (.780, 2.270, .380),
    # rear bumper: top step U, foot of its black strip V, bottom W; the recess R in the middle
    'U0': (0, -2.8225, .738), 'U1': (.700, -2.8225, .738), 'U2': (.898, -2.755, .738), 'U3': (.918, -2.630, .738),
    'V0': (0, -2.8225, .672), 'Va': (.392, -2.8225, .672), 'V1': (.700, -2.8225, .672), 'V2': (.898, -2.755, .672), 'V3': (.918, -2.620, .672),
    'Wa': (.355, -2.795, .470), 'W1': (.700, -2.790, .470), 'W2': (.885, -2.730, .470), 'W3': (.905, -2.545, .492),
    'R0': (0, -2.770, .655), 'R1': (.365, -2.770, .655), 'R2': (.335, -2.760, .470), 'R3': (0, -2.760, .470),
}
ARCH = [(-.480, .456), (-.430, .620), (-.290, .862), (-.170, .905), (.170, .905), (.300, .855), (.430, .620), (.485, .390)]
REAR_ARCH = [(-.480, .523), (-.430, .640), (-.290, .910), (-.170, .952), (.170, .952), (.290, .905), (.430, .630), (.482, .456)]

BODY = '''RF0 RF1 RN1 RN0|RN0 RN1 RM1 RM0|RM0 RM1 RR1 RR0|RR0 RR1 CT1 CT0
RF1 WB1 w3 t3|RF1 t3 t2 RN1|RN1 t2 t1b RM1|RM1 t1b t1a|RM1 t1a t0b RR1|RR1 t0b t0 CT1|CT1 t0 w0 CB
CT0 CT1 GT1 GT0|CT1 CB GB1 GT1|GB0 GB1 CB CB0
CB w0 h1|w0 w2a w2b w3 hF h1|WB1 hF w3|WB1 HE hF|HE hG hF|HE P1 hG
h1 hF d3 d1|d1 d3 l3 l1|h1 G5 d1|G5 G6 d1|G6 d1 l1|r6 r7 l1 G6
hF F2 d3|F2 F1 d3|F1 d3 l3|f0 f1 F1 l3|hF hG F3 F2|hG F4 F3|hG P1 F5 F4|P1 P4 F5
f1 f2 F2 F1|f2 f3 F3 F2|f3 f4 F4 F3|f4 f5 F5 F4
CB b1 h1|b1 b2 h2 h1|b2 LTs h2|h1 G4 G5|h1 h2 G3 G4|h2 G2 G3|h2 LTs LMs|h2 LMs LBs|h2 LBs G2|G2 LBs Cs G1|G1 Cs Bq G0
r0 r1 G1 G0|r1 r2 G2 G1|r2 r3 G3 G2|r3 r4 G4 G3|r4 r5 G5 G4|r5 r6 G6 G5
bj bc LTc LTi|bc b2 LTs LTc|LBi LBc Cc Ci|LBc LBs Cs Cc'''
RAIL = 'CB b1 bi1|b1 b2 bi2 bi1|b2 bc bi3 bi2|bc bj bi3'
BONNET = 'WB0 WBm HC1 HC0|WBm WB1 HE HC1|HC0 HC1 HM1 HM0|HC1 HE P1 HM1|HM1 P1 P12|HM0 HM1 K1 K0|HM1 P12 K1|P12 P2 K1'
BUMPER_FRONT = '''P3 P34 N1 Kw|P34 P4 N3 N1|P4 F5 N3|F5 f5 f6 N3|f6 f7 N4 N3|Kw N1 Na Kl|Kl Na Kb|Kb Q1 Q0 Kb0|Kb Na Q1|Na N2 Q1|Q1 N2 Q2|N2 X1 Q2|N2 N4 X1|N4 f7 X1'''
SURROUND = 'K1 P2 I1|P2 P3 Iw I1|P3 Kw Iw|K0 K1 I1 I0|Kw Kl Il Iw|Kl Kb Ib Il|Kb Kb0 Ib0 Ib'
REVEAL = 'I0 I1 J1 J0|I1 Iw Jw J1|Iw Il Jl Jw|Il Ib Jb Jl|Ib Ib0 Jb0 Jb'
GRILLE = 'J0 J1 Jw Jl Jb Jb0'
POCKETS = 'N1 N3 N4 N2 Na|Q0 Q1 Q2 Q3'
CHROME = 'Va V1 W1 Wa|V1 V2 W2 W1|V2 V3 W3 W2'
STEP = 'U0 U1 V1 Va V0|U1 U2 V2 V1|U2 U3 V3 V2|Va Wa R2 R1'
GLASS = 'RF0 RF1 WBm WB0|RF1 WB1 WBm|w0 w2a t1a t0b t0|w2b w3 t3 t2 t1b|GT0 GT1 GB1 GB0'
PILLAR = 'w2a w2b t1b t1a'
HEADLIGHT = 'P1 P12 P34 P4|P12 P2 P3 P34'
TAIL = 'LTi LTc LMc LBc LBi|LTc LTs LMs LMc|LMc LMs LBs LBc'


def mirrored(p, pts, mat, centre, inward=False):
    """A face and its mirror image, each turned away from (or, inward, towards) a centre on its own side."""
    for s in (1, -1): p.face([(q[0] * s, q[1], q[2]) for q in pts], mat, centre=Vector((centre[0] * s, centre[1], centre[2])), inward=inward)


def facing(p, pts, mat, way):
    """A face and its mirror image, turned to look the way given (for the right-hand side)."""
    mid = sum((Vector(q) for q in pts), Vector()) / len(pts)
    mirrored(p, pts, mat, mid - Vector(way))


def across(p, pts, mat, way):
    """One face over the middle of the car, from its right-hand half: the first and last points are where it crosses the centre line, and are left out."""
    half = [Vector(q) for q in pts[1:-1]]
    face = half + [Vector((-q.x, q.y, q.z)) for q in half[::-1]]
    p.face(face, mat, centre=sum(face, Vector()) / len(face) - Vector(way))


def middle(p, skin, end, pts, mat, lift):
    """lay() for a detail that sits across the centre line of a flat panel, given by its right-hand (x, z) corners."""
    way = 1 if end == 'front' else -1
    half = [skin((x, 4 * way, z), (0, -way, 0)) + Vector((0, way * lift, 0)) for x, z in pts]
    across(p, [None, *half, None], mat, (0, way, 0))


def bed(p):
    """The open load bed: headboard, side walls that turn in to meet the tailgate, floor with ribs, and the boxes over the wheels."""
    z, low = FLOOR_Z, lambda k: (V[k].x, V[k].y, FLOOR_Z)
    across(p, [None, (.788, -1.062, 1.354), (.788, -1.062, z), None], 'plastic', (0, -1, 0))
    facing(p, [V['bi1'], V['bi2'], low('bi2'), low('bi1')], 'plastic', (-1, 0, 0))
    facing(p, [V['bi2'], V['bi3'], low('bi3'), low('bi2')], 'hose', (-1, 1, 0))
    facing(p, [V['bi3'], V['bj'], (.705, -2.782, .738), (.705, -2.690, .738)], 'plastic', (-1, 0, 0))  # jamb of the tailgate
    p.face([(-.765, -1.06, z), (.765, -1.06, z), low('bi2'), low('bi3'), (-.705, -2.690, z), (-.765, -2.540, z)], 'hose', centre=Vector((0, -1.8, 0)))
    for x in (.17, .43): facing(p, [(x - .055, -1.12, z + .008), (x + .055, -1.12, z + .008), (x + .055, -2.64, z + .008), (x - .055, -2.64, z + .008)], 'cover', (0, 0, 1))
    y0, y1, x, top = -1.5425 - .385, -1.5425 + .385, .540, 1.045
    a, b, c, d = (x, y0, z), (x, y1, z), (x + .02, y1 - .10, top), (x + .02, y0 + .10, top)
    facing(p, [a, b, c, d], 'cover', (-1, 0, 0)); facing(p, [d, c, (.765, y1 - .10, top), (.765, y0 + .10, top)], 'bay', (0, 0, 1))
    facing(p, [b, c, (.765, y1 - .10, top), (.765, y1, z)], 'cover', (0, 1, 0)); facing(p, [a, d, (.765, y0 + .10, top), (.765, y0, z)], 'cover', (0, -1, 0))


def tailgate(p, paint):
    """Outer skin with a crease, painted top, and a dark inside."""
    top, mid, foot, back = -2.770, -2.806, -2.790, -2.700
    out = [[(0, y, z), (.700, y, z)] for y, z in ((top, 1.354), (mid, 1.185), (foot, .745))]
    for (a, b), (c, d) in zip(out, out[1:]): across(p, [a, b, d, c], paint, (0, -1, 0))
    across(p, [out[0][0], out[0][1], (.700, back, 1.354), (0, back, 1.354)], paint, (0, 0, 1))
    across(p, [(0, back, 1.354), (.700, back, 1.354), (.700, back, .745), (0, back, .745)], 'plastic', (0, 1, 0))
    facing(p, [out[0][1], out[1][1], out[2][1], (.700, back, .745), (.700, back, 1.354)], paint, (1, 0, 0))
    across(p, [out[2][0], out[2][1], (.700, back, .745), (0, back, .745)], 'plastic', (0, 0, -1))


def engine_bay(p):
    """Lining from the bonnet's edge down to a floor, the radiator behind its panel, battery and bottles."""
    a, b, c, d = (.540, 1.17, 1.04), (.540, 1.78, 1.02), (.500, 2.10, .985), (.440, 2.23, .950)  # ledge along the wings
    a0, b0, c0, d0 = ((x, y, .48) for x, y, _ in (a, b, c, d))
    mid, v = Vector((0, 1.7, .85)), {k: tuple(V[k]) for k in ('WB0', 'WBm', 'WB1', 'HE', 'P1', 'P12', 'P2', 'K1', 'K0')}
    tub(p, [(v['WB1'], v['HE'], a), (v['HE'], v['P1'], b, a), (v['P1'], v['P12'], c, b), (v['P12'], v['P2'], d, c), (a, b, b0, a0), (b, c, c0, b0), (c, d, d0, c0)], 'bay', mid)
    tub(p, [(v['WB1'], a, (0, 1.17, 1.04), v['WBm']), (v['WBm'], (0, 1.17, 1.04), v['WB0']), (a, a0, (0, 1.17, .48), (0, 1.17, 1.04))], 'bay', mid)  # bulkhead
    tub(p, [(v['P2'], v['K1'], v['K0'], (0, 2.23, .950), d)], 'plastic', mid)  # slam panel
    p.face([(x * s, y, z) for s, row in ((1, (a0, b0, c0, d0)), (-1, (d0, c0, b0, a0))) for x, y, z in row], 'well', centre=mid, inward=True)
    p.box((-.42, .42), (2.15, 2.21), (.50, .95), 'steel', skip='bf')  # radiator, cowl and fan
    p.box((-.43, .43), (2.13, 2.22), (.95, .99), 'plastic', (.97, .7), 'b')
    p.face([(.19 * math.cos(t), 2.142, .73 + .19 * math.sin(t)) for t in (math.pi * k / 4 for k in range(8))], 'plastic', centre=Vector((0, 2.3, .73)))
    p.box((-.51, -.29), (1.24, 1.44), (.85, 1.06), 'plastic', skip='b')  # battery, with its terminals
    p.box((-.49, -.45), (1.26, 1.30), (1.06, 1.085), 'red', skip='b'); p.box((-.35, -.31), (1.26, 1.30), (1.06, 1.085), 'steel', skip='b')
    p.box((.34, .48), (1.20, 1.33), (.98, 1.09), 'tank', (.8, .8), 'b')  # brake fluid, on the driver's side
    p.box((.34, .47), (1.90, 2.06), (.78, 1.00), 'tank', (.85, .85), 'b')  # coolant


def engine_diesel(p):
    """A 2.4 litre diesel four, set lengthways: belts at the nose, turbo on the car's right, inlet on its left."""
    p.box((-.15, .15), (1.20, 1.86), (.49, .84), 'steel', skip='b')
    p.box((-.16, .16), (1.19, 1.87), (.84, .95), 'alloy', skip='b')
    p.box((-.14, .14), (1.23, 1.83), (.95, 1.055), 'cover', (.80, .93), 'b')
    for y in (1.33, 1.46, 1.59, 1.72): p.face([(-.075, y - .03, 1.058), (.075, y - .03, 1.058), (.075, y + .03, 1.058), (-.075, y + .03, 1.058)], 'steel')  # ribs of the cover
    p.box((-.13, .13), (1.87, 1.92), (.49, .92), 'iron', (.8, 1), 'bk')  # timing cover
    for x, z, rad, col in ((0, .60, .080, 'iron'), (.12, .78, .055, 'alloy'), (-.11, .80, .050, 'alloy')):  # pulleys
        p.pipe([(x, 1.92, z), (x, 1.96, z)], rad, col, 6)
        p.face([(x + rad * math.cos(t), 1.96, z + rad * math.sin(t)) for t in (math.pi * (k + .5) / 3 for k in range(6))], col, centre=Vector((x, 1.9, z)))
    p.box((.15, .25), (1.30, 1.74), (.74, .87), 'rust', (.8, .95), 'bl')  # exhaust manifold
    p.pipe([(.29, 1.42, .78), (.29, 1.57, .78)], .075, 'iron', 6, True)  # turbo
    p.pipe([(.29, 1.57, .80), (.30, 1.80, .86), (.24, 2.02, .80), (.24, 2.13, .76)], .032, 'hose')  # charge air
    p.box((-.27, -.15), (1.36, 1.78), (.75, .89), 'plastic', (.8, .95), 'br')  # inlet manifold
    p.box((-.47, -.23), (1.82, 2.04), (.70, .98), 'plastic', (.9, .9), 'b')  # air box
    p.pipe([(-.10, 1.86, .88), (-.14, 2.00, .88), (-.14, 2.13, .84)], .024, 'hose')  # radiator hose
    p.pipe([(.05, 1.78, 1.02), (.05, 1.78, 1.080)], .024, 'brass', 6, True)  # oil filler


def one_box(p):
    """Engine_Hybrid has to exist, but this truck is a diesel: one small box with an orange lead."""
    p.box((-.51, -.35), (1.50, 1.72), (.80, .95), 'alloy', (.92, .92), 'b')
    p.pipe([(-.43, 1.51, .91), (-.44, 1.47, .89), (-.44, 1.45, .85)], .014, 'orange')


def rear_axle(p):
    """The live axle, always in sight under so tall a tail: tube and housing."""
    p.pipe([(-.66, -AXLE, TYRE_R), (.66, -AXLE, TYRE_R)], .048, 'iron')
    p.box((-.15, .15), (-1.70, -1.38), (.50, .255), 'iron', (.70, .70), 'b')


def chassis(p):
    """Ladder frame, propeller shaft, front suspension, leaf springs, tank and exhaust."""
    for s in (1, -1):
        p.box((s * .44 - .04, s * .44 + .04), (-1.00, .98), (.455, .345), 'plastic', (.9, .99), 'b')  # frame rails, between the wheels and behind them
        p.box((s * .44 - .04, s * .44 + .04), (-2.50, -2.06), (.55, .420), 'plastic', (.9, .97), 'b')
        p.pipe([(s * .50, -.98, .40), (s * .50, -AXLE, .315), (s * .50, -2.10, .46)], .030, 'steel')  # leaf springs
        p.face([(s * .22, AXLE + .20, .340), (s * .22, AXLE - .20, .340), (s * .64, AXLE - .04, .345), (s * .64, AXLE + .04, .345)], 'steel')  # lower arms
    p.box((-.42, .42), (1.40, 1.70), (.45, .335), 'iron', (.8, .8), 'b')  # front crossmember
    p.box((-.42, .42), (-.72, -.62), (.455, .375), 'plastic', (1, .8), 'b')
    p.box((-.42, .42), (1.88, 2.22), (.385, .330), 'plastic', (.92, .85), 'b')  # undertray
    p.box((-.14, .14), (.36, 1.10), (.455, .330), 'steel', (.7, .9), 'b')  # gearbox
    p.pipe([(0, .38, .385), (0, -.40, .375), (0, -1.40, .375)], .036, 'alloy', 6)  # propeller shaft
    p.box((-.37, -.10), (-1.02, -.10), (.455, .345), 'cover', (.88, .92), 'b')  # fuel tank
    p.box((.17, .33), (.30, .70), (.455, .350), 'steel', (.75, .85), 'b')  # particle filter
    p.pipe([(.25, .32, .39), (.25, -.60, .39), (.25, -1.02, .39)], .028, 'rust')
    p.box((.15, .36), (-1.04, -.72), (.455, .345), 'steel', (.8, .9), 'b')  # silencer


def behind_front(p):
    """What a missing front bumper uncovers: radiator, crash beam, and dark panels up to the lamps and the bonnet's edge."""
    z = .385
    facing(p, [(0, 2.245, z), (.46, 2.245, z), (.46, 2.245, .955), (0, 2.245, .955)], 'bay', (0, 1, 0))
    facing(p, [(0, 2.253, .46), (.40, 2.253, .46), (.40, 2.253, .92), (0, 2.253, .92)], 'iron', (0, 1, 0))
    facing(p, [(.46, 2.245, z), (.850, 1.985, z), (.850, 1.985, .975), (.46, 2.245, .955)], 'well', (.4, 1, 0))
    facing(p, [(.850, 1.985, z)] + [(.850, V[k].y, V[k].z) for k in ('f7', 'f6', 'f5', 'P4')] + [(.850, 1.985, .975)], 'well', (1, .3, 0))
    facing(p, [V['P4'], V['P34'], V['P3'], (.46, 2.245, .955), (.850, 1.985, .975)], 'well', (0, .3, -1))
    facing(p, [V['K0'], V['K1'], V['P2'], V['P3'], (.46, 2.245, .955), (0, 2.245, .955)], 'well', (0, 1, -1))
    facing(p, [(0, 2.245, z), (.46, 2.245, z), (.850, 1.985, z), (.56, 2.02, z), (0, 2.02, z)], 'floor', (0, 0, -1))
    for s in (1, -1): p.box((s * .44 - .05, s * .44 + .05), (2.245, 2.31), (.60, .72), 'iron', skip='kbt')
    p.box((-.66, .66), (2.31, 2.35), (.59, .73), 'steel')


def behind_rear(p):
    """And a missing rear one: the closing panel, the undersides of the tail columns, the ends of the frame and the beam."""
    facing(p, [(0, -2.545, .550), (.880, -2.540, .555), (.895, -2.560, .736), (0, -2.560, .736)], 'well', (0, -1, 0))
    facing(p, [(0, -2.550, .736), (.895, -2.550, .736), V['Cs'], V['Cc'], V['Ci'], (0, -2.782, .736)], 'floor', (0, 0, -1))
    for s in (1, -1): p.box((s * .44 - .045, s * .44 + .045), (-2.68, -2.55), (.57, .69), 'iron', skip='kf')
    p.box((-.66, .66), (-2.72, -2.68), (.56, .70), 'steel')


def draw(px, line, grid):
    SIDE, TOP, FRONT, REAR = views()
    gap = .42
    side = lambda *yz: [(0, y, z) for y, z in yz]
    line(SIDE, side((-1.062, 1.36), (-1.035, 1.12), (-.968, .74), (-.905, .45)), 3, .34)  # between cab and bed
    line(SIDE, side((-.935, 1.62), (-.950, 1.16), (-.880, .72), (-.775, .520), (.930, .520), (1.000, .62), (1.062, 1.13), (1.02, 1.25)), 1.8, gap)  # doors
    line(SIDE, side((-.028, 1.31), (-.028, .520)), 1.8, gap)
    line(SIDE, side((1.8425, .855), (1.912, .915), (2.025, .974)), 1.8, .5)  # top of the bumper
    for s in (1, -1):
        line(TOP, [(s * P[k][0], P[k][1], 0) for k in ('WB1', 'HE', 'P1')], 3, .45)  # bonnet: the line straddles the real edge
        for x in (.10, .30): line(TOP, [(s * x, -.88, 0), (s * x, .10, 0)], 2, .80)  # ribs of the roof
        line(TOP, [(s * .575, -1.0, 0), (s * .575, .44, 0)], 1.6, .62)  # gutters
        line(REAR, [(s * .7025, 0, 1.36), (s * .7025, 0, .72)], 3.4, .36)  # tailgate


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    use(P, ARCH, AXLE, (TYRE_R, TYRE_W), scale=175, middle=.95, tall=1.84, half=.97, longest=2.85, top=338, ends=786, rim_x=(.905, .9275))
    for i, (dy, z) in enumerate(REAR_ARCH):  # the rear arches are cut higher than the front ones
        for k in (f'r{i}', f'r{i}i'): V[k].y, V[k].z = -AXLE + dy, z
    atlas = sheet('hylux_atlas', draw)
    paint = material('Body', 'F2F4F7', .42, image=atlas)
    trim = material('Trim', '24282D', .7, image=atlas)
    glass = material('Glass', '171D25', .16)
    rim = material('Wheels', '9BA1A8', .5)
    rubber = material('Tyres', '17191D', .9)
    mech = material('Mechanical', 'FFFFFF', .6, image=atlas)
    number = material('Plate', 'FFFFFF', .5, image=plate_image('STR 4175 R'))
    red, lamp_red = material('Taillights', 'F03A38', .4, glow=.8), material('TaillightHousing', '8E1F24', .45)
    white, lamp_dark = material('Headlights', 'E8F2F5', .3, glow=.8), material('HeadlightHousing', '24292F', .5)

    root = bpy.data.objects.new('Hylux', None)
    bpy.context.collection.objects.link(root)
    parts = []

    def part(name, origin=(0, 0, 0), parent=None):
        parts.append(Part(name, origin, parent))
        return parts[-1]

    body = part('Body'); body.named(BODY, paint)
    for names in RAIL.split('|'): facing(body, [V[k] for k in names.split()], paint, (0, 0, 1))
    bed(body)
    # The bonnet hinges at the windscreen: turn about X, + to open. The tailgate's origin is at its foot,
    # on its inner side and level with the bed's floor, near where the real one hinges.
    bonnet = part('Bonnet', (0, V['WB1'].y, V['WB1'].z))
    for names in BONNET.split('|'):  # cut into triangles, so that skin and lining bend along the same line
        k = names.split()
        for i in range(1, len(k) - 1): bonnet.named(' '.join((k[0], k[i], k[i + 1])), paint)
    bonnet.lined()
    lid = part('Boot_Lid', (0, -2.700, FLOOR_Z)); tailgate(lid, paint)
    skin = cast(lid)
    middle(lid, skin, 'rear', [(.205, 1.292), (.185, 1.248)], lamp_red, .008)  # third brake lamp
    middle(lid, skin, 'rear', [(.240, 1.176), (.175, 1.060)], 'alloy', .008)  # handle: a pale tray, dark under its lip
    middle(lid, skin, 'rear', [(.130, 1.120), (.130, 1.098)], 'cover', .014)

    front = part('Bumper_Front'); front.named(BUMPER_FRONT, paint); front.named(POCKETS, trim); front.named(SURROUND, 'alloy')
    for names in REVEAL.split('|'): mirrored(front, [V[k] for k in names.split()], 'plastic', (.1, 2.6, .87), True)
    half = [V[k] for k in GRILLE.split()]
    front.face(half + [Vector((-q.x, q.y, q.z)) for q in half[-2:0:-1]], 'hose', centre=Vector((0, 2, .87)))
    skin = cast(front)
    for z, edge in ((1.018, .405), (.885, .487)):  # slats
        middle(front, skin, 'front', [(edge, z + .011), (edge + .006, z - .011)], 'steel', .022)
    middle(front, skin, 'front', [(.40, .800), (.43, .735)], 'plastic', .022)
    front.face(oval(0, 2.462, 1.000, .108, .070, 12, -.12), 'steel', centre=Vector((0, 2, 1)))  # blank badge
    rear = part('Bumper_Rear'); rear.named(CHROME, 'alloy'); rear.named(STEP, trim)
    facing(rear, [(0, -2.690, .738), (.840, -2.600, .738), V['U3'], V['U2'], V['U1'], V['U0']], trim, (0, 0, 1))
    across(rear, [None, V['Va'], V['R1'], None], trim, (0, 0, -1)); across(rear, [None, V['R1'], V['R2'], None], trim, (0, -1, 0))
    for owner, names in ((front, 'Q3 Q2 X1 f7 f7i'), (rear, 'R3 R2 Wa W1 W2 W3')):  # nose and tail, leaving with their bumpers
        half = [V[k] for k in names.split()] + ([Vector((0, -2.545, .492))] if owner is rear else [Vector((0, V['f7'].y, V['f7'].z))])
        facing(owner, half, 'floor', (0, 0, -1))

    for tag, owner, y, z, lean, s in (('Front', front, 2.500, .600, 0, 1), ('Rear', lid, -2.808, .850, 0, -1)):
        q = part(f'Plate_{tag}', (0, y, z), owner)  # its texture fills the face, so the game's own plate drawing can replace it
        w, h, c = .26, .0585, Vector((0, y - s * .1, z))
        at = lambda x, up, d: (-x * s, y + s * d + lean * up, z + up * h)  # x runs left to right as read
        f = [at(-w, -1, .012), at(w, -1, .012), at(w, 1, .012), at(-w, 1, .012)]
        b = [at(-w, -1, -.05), at(w, -1, -.05), at(w, 1, -.05), at(-w, 1, -.05)]
        q.face(f[::-1] if s > 0 else f, number, centre=c, uvs=[(0, 1), (1, 1), (1, 0), (0, 0)] if s > 0 else [(0, 0), (1, 0), (1, 1), (0, 1)])
        for i in (1, 2, 3): q.face([f[i], f[(i + 1) % 4], b[(i + 1) % 4], b[i]], 'plastic', centre=Vector((0, y, z)))

    panes = part('Glass'); panes.named(GLASS, glass)
    extras = part('Trim'); extras.named(PILLAR, trim)
    lay(extras, cast(panes), 'side', [(-.655, 1.312), (-.610, 1.312), (-.640, 1.728), (-.685, 1.728)], trim, .005)  # bar behind the rear door's glass
    for y, z in ((-.755, 1.160), (.155, 1.135)):  # door handles: a ridge standing off the door
        x = cast(body)((3, y, z), (-1, 0, 0)).x
        a, b, r0, r1 = (x - .010, y - .12, z), (x - .010, y + .12, z), (x + .026, y - .085, z + .004), (x + .026, y + .085, z + .004)
        up = lambda q, d: (q[0], q[1], q[2] + d)
        for pts in ([up(a, .028), up(b, .028), r1, r0], [up(a, -.026), up(b, -.026), r1, r0], [up(a, .028), up(a, -.026), r0], [up(b, .028), up(b, -.026), r1]): both(extras, pts, paint)
    # Side steps: a tread sloping out from the sill, a face and an underside, cut back at both ends
    A, B = -.965, 1.020
    inn, out, low, back = [(.80, y, .455) for y in (A, B)], [(.922, y, .405) for y in (A + .02, B - .02)], [(.905, y, .300) for y in (A + .10, B - .10)], [(.76, y, .330) for y in (A + .10, B - .10)]
    c = (.84, 0, .38)
    for pts in ([*inn, *out[::-1]], [*out, *low[::-1]], [*low, *back[::-1]]): mirrored(extras, pts, trim, c)
    for k in (0, 1): mirrored(extras, [inn[k], out[k], low[k], back[k]], trim, c)
    fin = [(0, -.800, 1.800), (.022, -.930, 1.797), (0, -.930, 1.835), (-.022, -.930, 1.797)]  # aerial, moved behind the taxi sign
    for a, b in ((1, 2), (3, 2)): extras.face([fin[0], fin[a], fin[b]], trim, centre=Vector((0, -.89, 1.80)))
    extras.face(fin[1:], trim, centre=Vector((0, -.89, 1.80)))

    heads = part('Lights_Front'); heads.named(HEADLIGHT, lamp_dark)
    skin = cast(heads)  # a bright line along the top, folded at the corner; a bar under it and an upright hook outside
    lay(heads, skin, 'front', [(.492, 1.086), (.724, 1.118), (.726, 1.088), (.510, 1.058)], white, .008)
    lay(heads, skin, 'front', [(.736, 1.118), (.832, 1.138), (.834, 1.110), (.738, 1.088)], white, .008)
    lay(heads, skin, 'front', [(.532, 1.032), (.690, 1.054), (.690, 1.004), (.562, .986)], white, .008)
    lay(heads, skin, 'front', [(.782, 1.082), (.834, 1.092), (.815, .992), (.764, .984)], white, .008)
    tails = part('Lights_Rear'); tails.named(TAIL, lamp_red)
    skin = cast(tails)
    lay(tails, skin, 'rear', [(.715, 1.236), (.845, 1.236), (.862, 1.180), (.715, 1.180)], red, .007)  # the upper hook
    lay(tails, skin, 'rear', [(.800, 1.180), (.862, 1.180), (.872, 1.105), (.800, 1.105)], red, .007)
    lay(tails, skin, 'rear', [(.715, 1.105), (.872, 1.105), (.878, 1.060), (.715, 1.060)], red, .007)
    lay(tails, skin, 'rear', [(.715, 1.030), (.798, 1.030), (.798, .915), (.715, .915)], 'tank', .007)  # reversing lamp
    lay(tails, skin, 'rear', [(.818, 1.030), (.878, 1.030), (.876, .900), (.818, .900)], red, .007)  # and the lower one round it
    lay(tails, skin, 'rear', [(.715, .900), (.876, .900), (.872, .864), (.715, .864)], red, .007)
    lay(tails, skin, 'side', [(-2.738, 1.225), (-2.712, 1.222), (-2.660, 1.075), (-2.742, 1.065)], red, .006)
    lay(tails, skin, 'side', [(-2.735, 1.025), (-2.640, 1.030), (-2.575, .895), (-2.732, .875)], red, .006)

    under = part('Underside')
    for a, axle in (('f', AXLE), ('r', -AXLE)):
        for names in lowpoly.WELLS.split('|'):
            if names[0] == a: mirrored(under, [V[k] for k in names.split()], 'well', (.8, axle, .5), True)
    flat = lambda x, y0, y1, z0, z1: under.face([(-x, y0, z0), (x, y0, z0), (x, y1, z1), (-x, y1, z1)], 'floor', centre=Vector((0, (y0 + y1) / 2, 2)))
    y = lambda k: V[k].y
    flat(.855, y('r7'), y('f0'), .456, .456); flat(.56, y('f0'), y('f7'), .456, .390); flat(.56, y('r0'), y('r7'), .523, .456); flat(.885, y('Bq'), y('r0'), .557, .523)
    rear_axle(under)

    chassis(part('Underside_Detail'))
    engine_bay(part('Engine_Bay')); engine_diesel(part('Engine')); one_box(part('Engine_Hybrid'))
    bay = part('Boot_Bay')  # behind the tailgate: the end of the bed's floor, with its two latches; the bed itself is always there
    facing(bay, [(0, -2.688, FLOOR_Z), (.705, -2.688, FLOOR_Z), (.705, -2.688, .738), (0, -2.688, .738)], 'cover', (0, -1, 0))
    for s in (1, -1): bay.box((s * .66 - .03, s * .66 + .03), (-2.72, -2.688), (.77, .82), 'steel', skip='f')
    behind_front(part('Behind_Front')); behind_rear(part('Behind_Rear'))

    for tag, s in (('R', 1), ('L', -1)):  # the game puts its own mirrors, with a picture in them, where these are
        up = Vector((0, .110, .335))
        m = part(f'Mirror_{tag}', Vector((s * .80, .74, .93)) + up); m.move = up
        inn = [(.845, .79, .950), (.845, .79, 1.040), (.845, .65, 1.055), (.845, .65, .950)]
        mid = [(.930, .78, .940), (.930, .76, 1.075), (.930, .63, 1.090), (.930, .63, .940)]
        out = [(1.040, .70, .975), (1.035, .69, 1.035), (1.035, .63, 1.045), (1.040, .63, .970)]
        centre = Vector((s * .92, .71, 1.0))
        f = lambda pts, mat: m.face([(x * s, .63 + (y - .63) * 1.5, z) for x, y, z in pts], mat, centre=centre)
        for a, b in ((inn, mid), (mid, out)):
            f([a[0], a[1], b[1], b[0]], paint); f([a[1], a[2], b[2], b[1]], paint); f([a[0], a[3], b[3], b[0]], trim)
        f(out, paint)
        f([inn[2], mid[2], out[2], out[3], mid[3], inn[3]], glass)
        foot = [(.795, .80, .925), (.795, .69, .925), (.90, .69, .955), (.90, .78, .955)]
        low = [(.850, .78, .850), (.850, .70, .850)]
        f([foot[0], low[0], foot[3]], trim); f([low[0], low[1], foot[2], foot[3]], trim); f([foot[1], low[1], foot[2]], trim)

    for tag, x, y in (('FL', -1, 1), ('FR', 1, 1), ('RL', -1, -1), ('RR', 1, -1)):
        w = wheel(f'Wheel_{tag}', x * TRACK_HALF, y * AXLE, (rubber, rim), 0); parts.append(w)
        for k in range(5):  # five windows between twin spokes, and the slit in each spoke
            mid, out = 2 * math.pi * k / 5 + math.pi / 2 + math.pi / 5, x * (TRACK_HALF + TYRE_W / 2 + .003)
            for m, dots in ((mid, ((.085, -.24), (.252, -.37), (.252, .37), (.085, .24))), (mid + math.pi / 5, ((.130, 0), (.252, -.105), (.252, .105)))):
                w.face([(out, y * AXLE + r * math.cos(m + a), TYRE_R + r * math.sin(m + a)) for r, a in dots], rubber, centre=Vector((0, y * AXLE, TYRE_R)))

    save('Hylux', parts, root, mech, HERE)


main()

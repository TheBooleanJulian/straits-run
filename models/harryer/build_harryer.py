"""Builds the low-poly Doyoda Harryer and writes harryer.blend and harryer.glb next to this file.

    blender --background --factory-startup --python models/harryer/build_harryer.py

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

# 4.74 m long, 1.855 m wide, 1.66 m tall to the roof, 2.69 m between the axles
AXLE, TYRE_R, TRACK_HALF = 1.345, .36, .79

# ---------------------------------------------------------------- points (right-hand side)
P = {
    # roof, front to back: 0 = centre line, 1 = edge; RC = top of the rear window, under the spoiler
    'RF0': (0, .36, 1.600), 'RF1': (.535, .27, 1.575), 'RM0': (0, -.46, 1.660), 'RM1': (.575, -.46, 1.628),
    'RB0': (0, -1.56, 1.595), 'RB1': (.545, -1.48, 1.575), 'RC0': (0, -1.84, 1.475), 'RC1': (.575, -1.77, 1.460),
    # windscreen base and rear window base
    'WB0': (0, 1.10, 1.175), 'WBm': (.42, 1.06, 1.172), 'WB1': (.72, .92, 1.160), 'GB0': (0, -2.285, 1.243), 'GB1': (.66, -2.215, 1.235),
    # side window outline: w = bottom, t = top (a/b either side of the door pillar)
    'w0': (.722, -1.673, 1.309), 'w1': (.785, -1.288, 1.236), 'w2a': (.812, -.30, 1.168), 'w2b': (.812, -.20, 1.165), 'w3': (.790, .845, 1.114),
    't0': (.660, -1.11, 1.487), 'tb': (.645, -.80, 1.548), 't1a': (.645, -.374, 1.569), 't1b': (.645, -.27, 1.567), 't2': (.625, .04, 1.535),
    # shoulder, doors: crease and foot
    'h2': (.878, -1.30, 1.070), 'h3': (.888, -.25, 1.030), 'h4': (.880, .95, .995),
    'd1': (.914, -.80, .625), 'd2': (.917, -.22, .570), 'd3': (.915, .80, .545), 'l1': (.900, -.84, .425), 'l2': (.900, .84, .415),
    # bonnet
    'HC': (0, 1.55, 1.130), 'HE': (.705, 1.50, 1.075), 'HM0': (0, 1.92, 1.052), 'HM1': (.53, 1.84, 1.020), 'HL': (0, 2.240, .905),
    # headlight outline
    'P1': (.850, 1.605, 1.000), 'P12': (.700, 1.935, .960), 'P2': (.50, 2.135, .915), 'P3': (.44, 2.195, .845), 'P4': (.838, 1.860, .862),
    # nose: foot of the V-shaped garnish, the wide grille, corner, chin
    'G0': (0, 2.315, .752), 'G1': (.273, 2.285, .757), 'Q0': (0, 2.312, .712), 'Q1': (.40, 2.268, .718), 'Q2': (.72, 2.145, .385), 'Q3': (0, 2.275, .385),
    'N1': (.892, 1.930, .700), 'N2': (.892, 1.945, .385), 'Z0': (0, 2.245, .265), 'Z1': (.70, 2.105, .265), 'Z2': (.868, 1.920, .270),
    # light bar: top edge, bottom edge with its kink, tip on the flank
    'LT0': (0, -2.385, 1.165), 'LT1': (.30, -2.365, 1.166), 'LT2': (.67, -2.300, 1.172), 'LT3': (.815, -2.100, 1.172), 'T': (.893, -1.745, 1.107),
    'LB0': (0, -2.405, 1.110), 'LBk': (.28, -2.385, 1.110), 'LB1': (.385, -2.360, 1.053), 'LB2': (.68, -2.303, 1.055), 'LB3': (.845, -2.100, 1.065), 'LBs': (.876, -1.930, 1.085),
    # tail: hollow under the bar, crease, foot of the tailgate
    'M0': (0, -2.335, .905), 'M1': (.665, -2.265, .905), 'M2': (.852, -2.055, .905),
    'S0': (0, -2.410, .810), 'S1': (.645, -2.345, .810), 'S2': (.875, -2.090, .810), 'S3': (.918, -1.860, .790), 'B0': (0, -2.425, .680), 'B1': (.57, -2.385, .680),
    # black lower bumper: top edge, ledge, foot
    'K0': (0, -2.425, .593), 'K1': (.72, -2.350, .593), 'K2': (.905, -2.070, .480),
    'L0': (0, -2.425, .455), 'L1': (.775, -2.325, .455), 'L2': (.910, -2.050, .420), 'F0': (0, -2.350, .275), 'F1': (.765, -2.250, .280), 'F2': (.885, -2.020, .285),
}
ARCH = [(-.430, .275), (-.445, .42), (-.335, .652), (-.150, .796), (.150, .796), (.335, .652), (.445, .42), (.430, .275)]
LIP = .925  # the black lip inside each arch: its inner edge, as a share of the arch's radius

BODY = '''RF0 RF1 RM1 RM0|RM0 RM1 RB1 RB0
RF1 t2 t1b RM1|RM1 t1b t1a|RM1 t1a tb|RM1 tb t0 RB1|RF1 WB1 w3 t2|RB1 t0 w0|RB1 w0 RC1|RC1 w0 GB1
GB1 w0 w1 h2|GB1 h2 T|GB1 T LT3|GB1 LT3 LT2
w1 w2a h3 h2|w2a w2b h3|w2b w3 h4 h3|WB1 h4 w3
h2 h3 d2 d1|h3 h4 d3 d2|d1 d2 l1|d2 l2 l1|d2 d3 l2
h2 d1 r5|r5 d1 l1 r6|h2 r5 r4|h2 r4 r3 T|T r3 r2 LBs
h4 f2 d3|h4 f3 f2|h4 P1 f4 f3|P1 f5 f4|d3 f2 f1 l2
WB1 h4 P1'''
SILL = 'l1 l2 f0 r7|r6 l1 r7|l2 f1 f0'  # black
BONNET = 'WB0 WBm HC|WBm HE HC|WBm WB1 HE|HC HE HM1 HM0|HM0 HM1 P2 HL|HE P12 HM1|HM1 P12 P2|HE P1 P12|WB1 P1 HE'
TAILGATE = 'RB0 RB1 RC1 RC0|GB0 GB1 LT2 LT1|GB0 LT1 LT0|LB0 LBk M0|LBk LB1 M1 M0|LB1 LB2 M1|M0 M1 S1 S0|S0 S1 B1 B0'
LIGHT_BAR = 'LT0 LT1 LBk LB0|LT1 LT2 LB1 LBk|LT2 LB2 LB1'  # lifts with the tailgate
REAR_WINDOW = 'RC0 RC1 GB1 GB0'
BUMPER_FRONT = 'P3 G1 Q1|G1 G0 Q0 Q1|P3 Q1 N1 P4|Q1 Q2 N2|Q1 N2 N1|P1 P4 f5|P4 N1 f5|N1 f6 f5|N1 N2 f6'
CHIN = 'Q0 Q1 Q2 Q3|Q3 Q2 Z1 Z0|Q2 N2 Z2 Z1|N2 f6 f7 Z2'
BUMPER_REAR = 'LB2 LB3 M2 M1|M1 M2 S2 S1|LB3 LBs S3 M2|M2 S3 S2|LBs r2 S3|B0 B1 K1 K0|S1 K1 B1|S1 S2 K2 K1|S2 S3 K2|S3 r2 r1 K2'
HEEL = 'K0 K1 L1 L0|K1 K2 L2 L1|K2 r1 L2|L0 L1 F1 F0|L1 L2 F2 F1|L2 r1 r0 F2'
GLASS = 'RF0 RF1 WBm WB0|RF1 WB1 WBm|w0 w1 t0|w1 w2a tb t0|w2a t1a tb|w2b w3 t2 t1b'
PILLAR = 'w2a w2b t1b t1a'
NOSE = 'P2 HL G0 G1|P2 G1 P3'  # black garnish between the lamps
HEADLIGHT = 'P1 P12 P4|P3 P4 P12|P2 P3 P12'
TAILLIGHT = 'LT2 LT3 LB3 LB2|LT3 T LBs LB3'
FLOOR = 'Z0 Z1 Z2 f7 f7j|F0 F1 F2 r0 r0j'


def draw(px, line, grid):
    SIDE, TOP, FRONT, REAR = views()
    gap = .42
    side = lambda *yz: [(0, y, z) for y, z in yz]
    line(SIDE, side((-1.288, 1.235), (-1.32, 1.15), (-1.19, .79)), 1.8, gap)  # doors
    line(SIDE, side((.835, .42), (.84, 1.10)), 1.8, gap)
    line(SIDE, side((-.23, 1.165), (-.20, .70), (-.20, .42)), 1.8, gap)
    for s in (1, -1):
        line(TOP, [(s * P[k][0], P[k][1], 0) for k in ('WB1', 'P1')], 3, .45)  # bonnet: the line straddles the real edge
        line(TOP, [(s * x, y, 0) for x, y in ((.512, .24), (.548, -.46), (.520, -1.48))], 3, .22)  # roof gutters
        line(REAR, [(s * P[k][0], 0, P[k][2]) for k in ('LB2', 'M1', 'S1', 'B1', 'B0')], 3, gap)  # tailgate
        line(REAR, [(0, 0, 1.045), (s * .29, 0, 1.045), (s * .45, 0, .885)], 3, .72)  # the recess for the plate
    for k in range(7):  # the grille's slats, in black
        z, half = .690 - k * .044, .395 + k * .042
        line(FRONT, [(-half, 0, z), (half, 0, z)], 4.2, .22)


def cabin(p):
    """What the open tailgate shows: the load floor, the backs of the rear seats, and the trim up both sides to the roof."""
    rb0, rb1, rc1, gb1, lt2, lb2, m1, s1, b1, b0 = (tuple(V[k]) for k in ('RB0', 'RB1', 'RC1', 'GB1', 'LT2', 'LB2', 'M1', 'S1', 'B1', 'B0'))
    top, bar, sill = (.53, -1.20, 1.52), (.55, -1.13, .76), (.55, -2.20, .70)  # behind the seats, and the floor's back corner
    waist = (.62, -1.95, 1.12)
    mid = Vector((0, -1.75, 1.08))
    tub(p, [(rb0, rb1, top, (0, -1.20, 1.55)), (rb1, waist, bar, top), (rb1, rc1, waist), (rc1, gb1, waist), (gb1, lt2, lb2, waist), (waist, lb2, m1), (waist, m1, s1), (waist, s1, b1, sill),
            (waist, sill, bar), (b1, sill, (0, -2.25, .70), b0)], 'carpet', mid)
    p.face([bar, sill, (0, -2.25, .70), (-.55, -2.20, .70), (-.55, -1.13, .76)], 'bay', centre=mid, inward=True)
    p.face([(-.55, -1.13, .76), (.55, -1.13, .76), top, (0, -1.20, 1.55), (-.53, -1.20, 1.52)], 'carpet', centre=mid, inward=True)
    for x in (-.28, .28): p.box((x - .24, x + .24), (-1.33, -1.16), (.75, 1.22), 'cover', (.96, .7), 'bf')  # rear seats
    for x in (-.28, .28): p.box((x - .11, x + .11), (-1.31, -1.20), (1.24, 1.38), 'cover', (.9, .7), 'bf')
    p.box((-.42, .42), (-1.95, -1.60), (.735, .748), 'plastic', skip='b')  # the hatch over the repair kit


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    use(P, ARCH, AXLE, (TYRE_R, .215), scale=198, middle=.76, tall=1.70, half=.95, longest=2.42, top=350, ends=730, rim_x=(.908, .9275))
    for a, axle in (('f', AXLE), ('r', -AXLE)):  # the lip's inner edge (j), and the wheel well behind it
        for i, (dy, z) in enumerate(ARCH):
            z = z if i in (0, 7) else TYRE_R + (z - TYRE_R) * LIP
            V[f'{a}{i}j'] = Vector((V[f'{a}{i}'].x - .010, axle + dy * LIP, z)); V[f'{a}{i}i'] = Vector((.56, axle + dy * LIP, z))
    atlas = sheet('harryer_atlas', draw)
    paint = material('Body', 'F2F4F7', .42, image=atlas)
    trim = material('Trim', '2B2F36', .7, image=atlas)
    glass = material('Glass', '1A1F27', .16)
    rim = material('Wheels', '868C93', .5)
    rubber = material('Tyres', '17191D', .9)
    mech = material('Mechanical', 'FFFFFF', .6, image=atlas)
    number = material('Plate', 'FFFFFF', .5, image=plate_image('STR 4175 R'))
    red, lamp_red = material('Taillights', 'E53935', .4, glow=.8), material('TaillightHousing', '5E1418', .45)
    white, lamp_dark = material('Headlights', 'E8EDEF', .3, glow=.8), material('HeadlightHousing', '2B2F36', .5)

    root = bpy.data.objects.new('Harryer', None)
    bpy.context.collection.objects.link(root)
    parts = []

    def part(name, origin=(0, 0, 0), parent=None):
        parts.append(Part(name, origin, parent))
        return parts[-1]

    body = part('Body'); body.named(BODY, paint); body.named(SILL, trim)
    bonnet = part('Bonnet', (0, V['WB1'].y, V['WB1'].z)); bonnet.named(BONNET, paint)
    # The tailgate hinges at the back of the roof and takes the rear window with it: turn about X, - to open.
    lid = part('Boot_Lid', (0, V['RB1'].y, V['RB1'].z)); lid.named(TAILGATE, paint); lid.named(LIGHT_BAR, lamp_red); lid.named(REAR_WINDOW, glass)
    front = part('Bumper_Front'); front.named(BUMPER_FRONT, paint); front.named(CHIN, trim)
    rear = part('Bumper_Rear'); rear.named(BUMPER_REAR, paint); rear.named(HEEL, trim)
    nose = part('Trim'); nose.named(NOSE, trim); nose.named(PILLAR, trim)
    heads = part('Lights_Front'); heads.named(HEADLIGHT, lamp_dark)
    tails = part('Lights_Rear'); tails.named(TAILLIGHT, lamp_red)
    skin = cast(*parts)
    bonnet.lined(); lid.lined()

    # A slim black lip inside each arch. The end nearer the bumper goes with it when it comes off.
    for a, axle, owners in (('f', AXLE, (body,) * 5 + (front,) * 2), ('r', -AXLE, (rear,) * 2 + (body,) * 5)):
        for i, owner in enumerate(owners):
            both_sides(owner, [V[f'{a}{i}'], V[f'{a}{i + 1}'], V[f'{a}{i + 1}j'], V[f'{a}{i}j']], trim, Vector((.5, axle, .36)))

    # Front: the blank oval on the garnish, slits in the corners, a silver strip under the grille.
    face = skin((0, 4, .83), (0, -1, 0)).y
    nose.face(oval(0, face + .012, .828, .090, .050, 10, -.45), rim, centre=Vector((0, 1.5, .8)))
    lay(front, skin, 'front', [(.790, .690), (.838, .690), (.866, .490), (.842, .490)], trim, .010)
    lay(front, skin, 'front', [(0, .384), (.665, .384), (.640, .350), (0, .350)], 'alloy', .012)

    # Back: reflectors in the black, twin exhaust trims under them, the blank oval on the light bar.
    lay(rear, skin, 'rear', [(.500, .550), (.702, .550), (.718, .508), (.520, .508)], red, .014)
    ring = [(.520, .366), (.545, .415), (.735, .415), (.760, .388), (.735, .333), (.550, .333)]
    edge = [skin((x, -4, z), (0, 1, 0)) + Vector((0, .01, 0)) for x, z in ring]
    lip, hole = ([(.640 + (x - .640) * a, -2.372 - out + .15 * (x - .640), .374 + (z - .374) * b) for x, z in ring] for a, b, out in ((1, 1, 0), (.70, .52, .004)))
    both(rear, lip, 'alloy'); both(rear, hole, 'hose')
    for i in range(6): both_sides(rear, [edge[i], edge[(i + 1) % 6], lip[(i + 1) % 6], lip[i]], 'alloy', Vector((.640, -2.30, .374)))
    lid.face(oval(0, -2.413, 1.128, .085, .046, 10, .30), rim, centre=Vector((0, -1.5, 1.1)))

    for tag, owner, y, z, lean, s in (('Front', front, 2.288, .490, .007, 1), ('Rear', lid, -2.364, .985, -.020, -1)):
        q = part(f'Plate_{tag}', (0, y, z), owner)  # its texture fills the face, so the game's own plate drawing can replace it
        w, h, c = .26, .0585, Vector((0, y - s * .1, z))
        at = lambda x, up, d: (-x * s, y + s * d + lean * up, z + up * h)  # x runs left to right as read
        f = [at(-w, -1, .012), at(w, -1, .012), at(w, 1, .012), at(-w, 1, .012)]
        b = [at(-w, -1, -.075 if s < 0 else -.03), at(w, -1, -.075 if s < 0 else -.03), at(w, 1, -.075 if s < 0 else -.03), at(-w, 1, -.075 if s < 0 else -.03)]
        q.face(f[::-1] if s > 0 else f, number, centre=c, uvs=[(0, 1), (1, 1), (1, 0), (0, 0)] if s > 0 else [(0, 0), (1, 0), (1, 1), (0, 1)])
        for i in range(4): q.face([f[i], f[(i + 1) % 4], b[(i + 1) % 4], b[i]], 'plastic', centre=Vector((0, y, z)))

    glazing = part('Glass'); glazing.named(GLASS, glass)
    lay(nose, cast(glazing), 'side', [(-1.255, 1.237), (-1.205, 1.234), (-1.035, 1.500), (-1.085, 1.490)], trim, .005)  # the frame at the back of the rear door

    for y, z in ((-1.078, 1.035), (-.045, .990)):  # door handles: a ridge standing off the door
        x = skin((3, y, z), (-1, 0, 0)).x
        a, b = (x - .004, y - .12, z), (x - .004, y + .12, z - .006)
        r0, r1 = (x + .030, y - .09, z + .004), (x + .030, y + .09, z - .002)
        up, dn = .028, .024
        for pts in ([(a[0], a[1], a[2] + up), (b[0], b[1], b[2] + up), r1, r0], [(a[0], a[1], a[2] - dn), (b[0], b[1], b[2] - dn), r1, r0],
                    [(a[0], a[1], a[2] + up), (a[0], a[1], a[2] - dn), r0], [(b[0], b[1], b[2] + up), (b[0], b[1], b[2] - dn), r1]):
            both(nose, pts, paint)

    fin = lambda pts: body.face(pts, paint, centre=Vector((0, -1.30, 1.55)))  # aerial
    fin([(-.024, -1.38, 1.600), (.024, -1.38, 1.600), (0, -1.385, 1.705)])
    for s in (1, -1): fin([(s * .024, -1.38, 1.600), (0, -1.17, 1.612), (0, -1.385, 1.705)])

    # Spoiler: a wedge over the top of the rear window that lifts with the tailgate.
    up = Vector((0, 0, .004))
    rb0, rb1, e0, e1 = V['RB0'] + up, V['RB1'] + up, Vector((0, -1.945, 1.556)), Vector((.535, -1.875, 1.535))
    u0, u1, c = Vector((0, -1.915, 1.522)), Vector((.545, -1.845, 1.500)), Vector((0, -1.75, 1.53))
    foot0, foot1 = V['RC0'] + Vector((0, -.012, -.012)), V['RC1'] + Vector((0, -.012, -.012))
    blank = [(.985, .5)] * 4  # a white spot on the sheet
    for s in (1, -1):
        m = lambda *pts: [(q.x * s, q.y, q.z) for q in pts]
        lid.face(m(rb0, rb1, e1, e0), paint, centre=c)
        lid.face(m(e0, e1, u1, u0), paint, centre=c, uvs=blank)
        lid.face(m(u0, u1, foot1, foot0), trim, centre=c + Vector((0, 0, .02)), uvs=blank)
        lid.face(m(rb1, e1, u1, foot1), paint, centre=c, uvs=blank)

    # Lamps: in front a bright L with small blocks above it, at the back a thin bar that widens at its ends.
    lay(heads, skin, 'front', [(.495, .855), (.785, .869), (.772, .897), (.560, .879)], white)
    lay(heads, skin, 'front', [(.785, .872), (.828, .876), (.842, .978), (.815, .966), (.795, .902)], white)
    lay(heads, skin, 'front', [(.590, .892), (.640, .895), (.645, .921), (.612, .910)], white)
    lay(heads, skin, 'front', [(.665, .899), (.730, .904), (.708, .932), (.672, .930)], white)
    lay(lid, skin, 'rear', [(0, 1.151), (.295, 1.152), (.295, 1.124), (0, 1.123)], red)
    lay(lid, skin, 'rear', [(.295, 1.152), (.664, 1.158), (.668, 1.108), (.295, 1.124)], red)
    lay(tails, skin, 'rear', [(.680, 1.158), (.812, 1.158), (.838, 1.082), (.687, 1.078)], red)
    lay(tails, skin, 'side', [(-2.094, 1.156), (-1.900, 1.122), (-1.830, 1.107), (-1.950, 1.099), (-2.094, 1.082)], red)

    under = part('Underside')
    for a, axle in (('f', AXLE), ('r', -AXLE)):
        for names in lowpoly.WELLS.split('|'):
            if names[0] == a:
                for s in (1, -1): under.face([(V[k].x * s, V[k].y, V[k].z) for k in (n if n[-1] == 'i' else n + 'j' for n in names.split())], 'well', centre=Vector((s * .8, axle, .35)), inward=True)
    for names, owner in zip(FLOOR.split('|'), (front, rear)):  # nose and tail, each one face across the car, leaving with its bumper
        half = [V[k] for k in names.split()]
        owner.face(half + [(-p.x, p.y, p.z) for p in half[:0:-1]], 'floor')
    flat = lambda x, y0, y1: under.face([(-x, y0, .275), (x, y0, .275), (x, y1, .275), (-x, y1, .275)], 'floor')
    flat(.898, V['r7j'].y, V['f0j'].y); flat(.56, V['f0j'].y, V['f7j'].y); flat(.56, V['r0j'].y, V['r7j'].y)

    detail = part('Underside_Detail'); detail.move = Vector((0, .09, .068)); lowpoly.underside(detail)
    detail.faces = [f for f in detail.faces if min(q.y for q in f[0]) > -2.0]  # no tailpipe: the trims are in the bumper
    lift = Vector((0, .03, .13))
    keep = {k: V[k] for k in ('HE', 'HM1')}
    V['HE'], V['HM1'] = V['P1'], V['P12']  # this bonnet reaches the lamps, so the lining starts there
    bay, motor, inverter = part('Engine_Bay'), part('Engine'), part('Engine_Hybrid')
    for p, make in ((bay, lowpoly.engine_bay), (motor, lowpoly.engine), (inverter, lowpoly.engine_hybrid)): p.move = lift; make(p)
    bay.faces = [f for f in bay.faces if not (len(f[0]) == 6 and f[1] == 'steel')]  # the suspension towers would cut through this lining
    V.update(keep)
    cabin(part('Boot_Bay'))
    back, tail = part('Behind_Front'), part('Behind_Rear')
    back.move = tail.move = Vector((0, 0, .06))
    lowpoly.behind(back, 1, nose=(1.80, 2.06, .50, .70)); lowpoly.behind(tail, -1, tail=(1.80, 2.17, .55, .632))
    for p, top in ((back, .868), (tail, .90)):  # the closing panels go up behind the lamps, so nothing shows through under them
        for pts, _, _ in p.faces:
            for q in pts:
                if abs(abs(q.y) - 1.80) < 1e-5:
                    q.x = max(-.835, min(.835, q.x))
                    if q.z > .6 and (p is back or abs(q.x) > .7): q.z = top  # at the back the inner corner stays under the load floor

    for tag, s in (('R', 1), ('L', -1)):  # the game puts its own mirrors, with a picture in them, where these are
        up = Vector((s * .020, -.145, .205))
        m = part(f'Mirror_{tag}', Vector((s * .80, .74, .93)) + up); m.move = up
        inn = [(.845, .79, .950), (.845, .79, 1.040), (.845, .60, 1.065), (.845, .60, .945)]
        mid = [(.930, .78, .940), (.930, .76, 1.090), (.930, .59, 1.105), (.930, .59, .935)]
        out = [(1.030, .70, .975), (1.030, .69, 1.055), (1.030, .60, 1.065), (1.035, .60, .965)]
        centre = Vector((s * .92, .71, 1.0))
        f = lambda pts, mat: m.face([(x * s, y, z) for x, y, z in pts], mat, centre=centre)
        for a, b in ((inn, mid), (mid, out)):
            f([a[0], a[1], b[1], b[0]], paint); f([a[1], a[2], b[2], b[1]], paint); f([a[0], a[3], b[3], b[0]], trim)
        f(out, paint); f(inn, trim)
        f([inn[2], mid[2], out[2], out[3], mid[3], inn[3]], glass)
        foot = [(.795, .80, .925), (.795, .69, .925), (.90, .69, .955), (.90, .78, .955)]
        low = [(.850, .78, .850), (.850, .70, .850)]
        f([foot[0], low[0], foot[3]], trim); f([low[0], low[1], foot[2], foot[3]], trim); f([foot[1], low[1], foot[2]], trim)

    for tag, x, y in (('FL', -1, 1), ('FR', 1, 1), ('RL', -1, -1), ('RR', 1, -1)):
        parts.append(wheel(f'Wheel_{tag}', x * TRACK_HALF, y * AXLE, (rubber, rim), 10))

    save('Harryer', parts, root, mech, HERE)


def both_sides(p, pts, mat, centre, inward=False):
    """A face and its mirror image, each turned away from (or, inward, towards) a centre on its own side."""
    for s in (1, -1): p.face([(q[0] * s, q[1], q[2]) for q in pts], mat, centre=Vector((centre.x * s, centre.y, centre.z)), inward=inward)


main()

"""Builds the low-poly Honta KR-V and writes krv.blend and krv.glb next to this file.

    blender --background --factory-startup --python models/krv/build_krv.py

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

# 4.623 m long, 1.855 m wide, 1.679 m tall to the roof, 2.662 m between the axles. Measured off the sheet's side view against the wheelbase; its
# overhangs are drawn 5% short of the stated length, so they are stretched to it.
AXLE, TYRE_R, TRACK_HALF = 1.331, .36, .79
SWATCHES['chrome'] = 'F0F2F4'

# ---------------------------------------------------------------- points (right-hand side)
P = {
    # roof, front to back: 0 = centre line, 1 = edge; RC = top of the rear window, under the spoiler
    'RF0': (0, .42, 1.572), 'RF1': (.530, .33, 1.558), 'RN0': (0, .02, 1.642), 'RN1': (.565, .02, 1.613), 'RM0': (0, -.70, 1.679), 'RM1': (.590, -.70, 1.648),
    'RB0': (0, -1.72, 1.617), 'RB1': (.550, -1.69, 1.592), 'RC0': (0, -1.955, 1.545), 'RC1': (.535, -1.905, 1.533),
    # windscreen base and rear window base
    'WB0': (0, 1.15, 1.205), 'WBm': (.45, 1.075, 1.200), 'WB1': (.715, .94, 1.188), 'GB0': (0, -2.285, 1.215), 'GB1': (.632, -2.215, 1.222),
    # side window outline: w = bottom, t = top (a/b either side of the door pillar); w0 is the kink at the back
    'w0': (.712, -1.666, 1.388), 'w1': (.785, -1.257, 1.200), 'w2a': (.805, -.340, 1.172), 'w2b': (.807, -.170, 1.168), 'w3': (.795, .851, 1.115),
    't0': (.668, -1.510, 1.510), 'tb': (.655, -1.050, 1.576), 't1a': (.655, -.350, 1.582), 't1b': (.655, -.235, 1.580), 't2': (.645, .120, 1.542),
    # shoulder, doors: crease and foot
    'h2': (.893, -1.25, .975), 'h3': (.898, -.25, .955), 'h4': (.888, .95, .960),
    'd1': (.912, -.70, .610), 'd2': (.915, -.22, .580), 'd3': (.910, .72, .590), 'l1': (.900, -.76, .435), 'l2': (.900, .76, .435),
    # bonnet
    'HC': (0, 1.60, 1.137), 'HE': (.70, 1.55, 1.090), 'HM0': (0, 1.93, 1.062), 'HM1': (.53, 1.87, 1.025), 'HL': (0, 2.165, .965),
    # headlight outline
    'P1': (.838, 1.625, 1.037), 'P12': (.700, 1.905, .990), 'P2': (.450, 2.120, .932), 'P3': (.545, 2.105, .832), 'P4': (.832, 1.810, .905),
    # nose: foot of the grille G, top of the black panel U with its corner, wing N, chin Z
    'G0': (0, 2.238, .665), 'G1': (.350, 2.215, .665), 'U0': (0, 2.280, .592), 'U1': (.550, 2.222, .592), 'U2': (.862, 2.005, .612), 'N1': (.893, 1.900, .720),
    'Z0': (0, 2.205, .230), 'Z1': (.560, 2.145, .230), 'Z2': (.862, 1.985, .238),
    # tail lamp: column A1 A2 up the pillar, elbow A4, tip T on the flank, lower corner A5; A3 and A6 on the tailgate's edge, B its inner end
    'A1': (.562, -1.895, 1.530), 'A2': (.628, -1.795, 1.532), 'A3': (.668, -2.245, 1.168), 'A4': (.768, -2.045, 1.240), 'T': (.866, -1.750, 1.200),
    'A5': (.840, -2.100, 1.065), 'A6': (.680, -2.262, 1.056), 'B1': (.335, -2.312, 1.128), 'B2': (.435, -2.302, 1.054),
    # tail: crease M, foot of the tailgate D, top of the black S
    'C0': (0, -2.325, 1.150), 'M0': (0, -2.340, .945), 'M1': (.676, -2.292, .945), 'M2': (.876, -2.090, .945), 'M3': (.903, -1.850, .900),
    'D0': (0, -2.340, .585), 'D1': (.676, -2.292, .585), 'S2': (.893, -2.090, .585),
    # black lower bumper: ledge and foot
    'L0': (0, -2.322, .430), 'L1': (.690, -2.272, .430), 'L2': (.905, -2.070, .430), 'F0': (0, -2.250, .262), 'F1': (.695, -2.200, .262), 'F2': (.888, -2.010, .260),
}
ARCH = [(-.465, .25), (-.480, .530), (-.365, .722), (-.165, .860), (.165, .860), (.365, .722), (.480, .530), (.465, .25)]  # outer edge of the black guards
LIP = .865  # their inner edge, as a share of the arch's radius

BODY = '''RF0 RF1 RN1 RN0|RN0 RN1 RM1 RM0|RM0 RM1 RB1 RB0
RF1 WB1 w3 t2|RF1 t2 RN1|RN1 t2 t1b|RN1 t1b RM1|RM1 t1b t1a|RM1 t1a tb|RM1 tb RB1|RB1 tb t0|RB1 t0 w0|RB1 w0 A2
A2 w0 T|w0 w1 h2|w0 h2 T
w1 w2a h3 h2|w2a w2b h3|w2b w3 h4 h3|WB1 h4 w3
h2 h3 d2 d1|h3 h4 d3 d2|d1 d2 l1|d2 l2 l1|d2 d3 l2
h2 d1 r5|r5 d1 l1 r6|h2 r5 r4|h2 r4 r3 T|T r3 r2
h4 f2 d3|h4 f3 f2|h4 P1 f4 f3|P1 f5 f4|d3 f2 f1 l2
WB1 h4 P1'''
BLANK_BODY = 'A2 T A4|RB1 A1 A2'  # faces the sheet's views would cut across
SILL = 'l1 l2 f0 r7|r6 l1 r7|l2 f1 f0'  # black
BONNET = 'WB0 WBm HC|WBm HE HC|WBm WB1 HE|HC HE HM1 HM0|HM0 HM1 P2 HL|HE P12 HM1|HM1 P12 P2|HE P1 P12|WB1 P1 HE'
TAILGATE = 'GB0 GB1 A3 B1|GB0 B1 C0|C0 B1 B2|C0 B2 M0|B2 A6 M1|B2 M1 M0|M0 M1 D1 D0'
BLANK_LID = 'RB0 RB1 RC1 RC0|RB1 A1 RC1|RC1 A1 A3 GB1'
LID_LAMP = 'A3 A6 B2 B1'  # lifts with the tailgate
REAR_WINDOW = 'RC0 RC1 GB1 GB0'
BUMPER_FRONT = 'G0 G1 U1 U0|G1 P3 U1|P3 U2 U1|P3 N1 U2|P3 P4 N1|P1 P4 f5|P4 N1 f5|N1 f6 f5|N1 U2 f6'
CHIN = 'U0 U1 Z1 Z0|U1 U2 Z2 Z1|U2 f6 f7 Z2'
BUMPER_REAR = 'A6 A5 M2 M1|A5 T M3 M2|T r2 M3|M3 r2 r1|M3 r1 S2|M2 M3 S2|M1 M2 S2 D1'
HEEL = 'D0 D1 L1 L0|D1 S2 L2 L1|S2 r1 L2|L0 L1 F1 F0|L1 L2 F2 F1|L2 r1 r0 F2'
GLASS = 'RF0 RF1 WBm WB0|RF1 WB1 WBm|w0 w1 t0|w1 w2a tb t0|w2a t1a tb|w2b w3 t2 t1b'
PILLAR = 'w2a w2b t1b t1a'
NOSE = 'P2 HL G0 G1|P2 G1 P3'  # the grille
HEADLIGHT = 'P1 P12 P4|P3 P4 P12|P2 P3 P12'
TAILLIGHT = 'A1 A2 A4 A3|A3 A4 A5 A6|A4 T A5'
FLOOR = 'Z0 Z1 Z2 f7 f7j|F0 F1 F2 r0 r0j'


def draw(px, line, grid):
    SIDE, TOP, FRONT, REAR = views()
    gap = .42
    side = lambda *yz: [(0, y, z) for y, z in yz]
    line(SIDE, side((-1.257, 1.20), (-1.272, 1.075), (-1.21, .86)), 1.8, gap)  # doors
    line(SIDE, side((.835, .44), (.829, 1.12)), 1.8, gap)
    line(SIDE, side((-.234, 1.17), (-.205, 1.04), (-.212, .25)), 1.8, gap)
    for s in (1, -1):
        line(TOP, [(s * P[k][0], P[k][1], 0) for k in ('WB1', 'P1')], 3, .45)  # bonnet: the line straddles the real edge
        line(TOP, [(s * x, y, 0) for x, y in ((.510, .30), (.542, .02), (.565, -.70), (.527, -1.68))], 3, .22)  # roof gutters
        line(REAR, [(s * P[k][0], 0, P[k][2]) for k in ('A6', 'M1', 'D1')], 3, gap)  # tailgate
        line(REAR, [(0, 0, .862), (s * .30, 0, .862), (s * .467, 0, .672), (0, 0, .672)], 3, .72)  # the recess for the plate
    for z in (.715, .755, .795): line(FRONT, [(-(z - .665) * 1.0 - .33, 0, z), ((z - .665) * 1.0 + .33, 0, z)], 3, .45)  # slats


def cabin(p):
    """What the open tailgate shows: the load floor, the backs of the rear seats, and the trim up both sides to the roof."""
    v = {k: tuple(V[k]) for k in ('RB0', 'RB1', 'A1', 'A3', 'A6', 'M1', 'D1', 'D0')}
    top, bar, sill, waist = (.53, -1.20, 1.55), (.55, -1.13, .66), (.55, -2.18, .605), (.62, -1.95, 1.12)
    mid = Vector((0, -1.75, 1.05))
    rim = [v[k] for k in ('RB1', 'A1', 'A3', 'A6', 'M1', 'D1')]
    tub(p, [(v['RB0'], v['RB1'], top, (0, -1.20, 1.58)), (v['RB1'], waist, bar, top), (waist, sill, bar), (waist, v['D1'], sill), (v['D1'], sill, (0, -2.23, .605), v['D0'])]
        + [(a, b, waist) for a, b in zip(rim, rim[1:])], 'carpet', mid)
    p.face([bar, sill, (0, -2.23, .605), (-.55, -2.18, .605), (-.55, -1.13, .66)], 'bay', centre=mid, inward=True)
    p.face([(-.55, -1.13, .66), bar, top, (0, -1.20, 1.58), (-.53, -1.20, 1.55)], 'carpet', centre=mid, inward=True)
    for x in (-.28, .28): p.box((x - .24, x + .24), (-1.33, -1.16), (.65, 1.20), 'cover', (.96, .7), 'bf')  # rear seats
    for x in (-.28, .28): p.box((x - .11, x + .11), (-1.31, -1.20), (1.22, 1.36), 'cover', (.9, .7), 'bf')
    p.box((-.42, .42), (-1.95, -1.60), (.640, .655), 'plastic', skip='b')  # the hatch over the repair kit


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    use(P, ARCH, AXLE, (TYRE_R, .215), scale=198, middle=.78, tall=1.72, half=.95, longest=2.36, top=350, ends=730, rim_x=(.900, .905))
    for a, axle in (('f', AXLE), ('r', -AXLE)):  # the guard's inner edge (j), which stands proud, and the wheel well behind it
        for i, (dy, z) in enumerate(ARCH):
            z = z if i in (0, 7) else TYRE_R + (z - TYRE_R) * LIP
            V[f'{a}{i}j'] = Vector((V[f'{a}{i}'].x + (.015 if i in (0, 7) else .0225), axle + dy * LIP, z)); V[f'{a}{i}i'] = Vector((.56, axle + dy * LIP, z))
    atlas = sheet('krv_atlas', draw)
    paint = material('Body', 'F2F4F7', .42, image=atlas)
    trim = material('Trim', '22262C', .7, image=atlas)
    glass = material('Glass', '1A1F27', .16)
    rim = material('Wheels', 'B0B5BB', .5)
    rubber = material('Tyres', '17191D', .9)
    mech = material('Mechanical', 'FFFFFF', .6, image=atlas)
    number = material('Plate', 'FFFFFF', .5, image=plate_image('STR 4175 R'))
    red, lamp_red = material('Taillights', 'E53935', .4, glow=.8), material('TaillightHousing', '7E1218', .45)
    white, lamp_dark = material('Headlights', 'E8EDEF', .3, glow=.8), material('HeadlightHousing', '22262C', .5)

    root = bpy.data.objects.new('KRV', None)
    bpy.context.collection.objects.link(root)
    parts = []

    def part(name, origin=(0, 0, 0), parent=None):
        parts.append(Part(name, origin, parent))
        return parts[-1]

    body = part('Body'); body.named(BODY, paint); body.named(SILL, trim); blank(body, BLANK_BODY, paint)
    bonnet = part('Bonnet', (0, V['WB1'].y, V['WB1'].z)); bonnet.named(BONNET, paint)
    # The tailgate hinges at the back of the roof and takes the rear window with it: turn about X, - to open.
    lid = part('Boot_Lid', (0, V['RB1'].y, V['RB1'].z)); lid.named(TAILGATE, paint); blank(lid, BLANK_LID, paint); lid.named(LID_LAMP, lamp_red); lid.named(REAR_WINDOW, glass)
    front = part('Bumper_Front'); front.named(BUMPER_FRONT, paint); front.named(CHIN, trim)
    rear = part('Bumper_Rear'); rear.named(BUMPER_REAR, paint); rear.named(HEEL, trim)
    nose = part('Trim'); nose.named(NOSE, trim); nose.named(PILLAR, trim)
    heads = part('Lights_Front'); heads.named(HEADLIGHT, lamp_dark)
    tails = part('Lights_Rear'); tails.named(TAILLIGHT, lamp_red)
    skin = cast(*parts)
    bonnet.lined(); lid.lined()

    # The black guard round each arch. The end nearer the bumper goes with it when it comes off.
    for a, axle, owners in (('f', AXLE, (body,) * 5 + (front,) * 2), ('r', -AXLE, (rear,) * 2 + (body,) * 5)):
        for i, owner in enumerate(owners):
            both_sides(owner, [V[f'{a}{i}'], V[f'{a}{i + 1}'], V[f'{a}{i + 1}j'], V[f'{a}{i}j']], trim, Vector((.5, axle, .36)))

    # Front: a bright wing across the grille into the lamps with a blank square on it, and the pale skid strip that turns up at both ends.
    lay(nose, skin, 'front', [(0, .912), (.440, .912), (.428, .878), (0, .878)], 'chrome', .012)
    lay(nose, skin, 'front', [(.442, .912), (.482, .894), (.431, .878)], 'chrome', .012)
    square = lambda y, z, r, lean: [(x * r, y + u * r * lean, z + u * r) for x, u in ((1, .85), (.85, 1), (-.85, 1), (-1, .85), (-1, -.85), (-.85, -1), (.85, -1), (1, -.85))]
    ring = square(2.212, .872, .084, -.235)
    nose.face(ring, 'chrome'); nose.face(square(2.217, .872, .067, -.235), trim)
    for p, q in zip(ring, ring[1:] + ring[:1]): nose.face([p, q, (q[0], q[1] - .045, q[2]), (p[0], p[1] - .045, p[2])], 'chrome', centre=Vector((0, 2.19, .872)))
    for strip in ([(0, .458), (.430, .458), (.412, .412), (0, .412)], [(.430, .458), (.555, .325), (.555, .262), (.412, .412)],
                  [(.555, .325), (.805, .325), (.848, .270), (.555, .262)], [(.805, .325), (.848, .270), (.856, .600), (.822, .600)]):
        lay(front, skin, 'front', strip, 'chrome', .012)

    # Back: reflectors in the black, the pale strip under them, and the dark grip over the plate.
    lay(rear, skin, 'rear', [(.605, .496), (.688, .496), (.688, .449), (.640, .449)], red, .012)
    lay(rear, skin, 'rear', [(.690, .496), (.845, .496), (.855, .449), (.690, .449)], red, .012)
    for strip in ([(0, .424), (.350, .424), (.330, .378), (0, .378)], [(.350, .424), (.450, .376), (.440, .310), (.330, .378)],
                  [(.450, .376), (.700, .376), (.700, .310), (.440, .310)], [(.700, .376), (.800, .376), (.872, .310), (.700, .310)]):
        lay(rear, skin, 'rear', strip, 'chrome', .012)
    lay(lid, skin, 'rear', [(0, 1.144), (.120, 1.140), (.080, 1.105), (0, 1.105)], trim)

    for tag, owner, y, z, lean, s in (('Front', front, 2.266, .528, .012, 1), ('Rear', lid, -2.334, .765, 0, -1)):
        q = part(f'Plate_{tag}', (0, y, z), owner)  # its texture fills the face, so the game's own plate drawing can replace it
        w, h, c = .26, .0585, Vector((0, y - s * .1, z))
        at = lambda x, up, d: (-x * s, y + s * d + lean * up, z + up * h)  # x runs left to right as read
        f = [at(-w, -1, .012), at(w, -1, .012), at(w, 1, .012), at(-w, 1, .012)]
        b = [at(-w, -1, -.045 if s < 0 else -.03), at(w, -1, -.045 if s < 0 else -.03), at(w, 1, -.045 if s < 0 else -.03), at(-w, 1, -.045 if s < 0 else -.03)]
        q.face(f[::-1] if s > 0 else f, number, centre=c, uvs=[(0, 1), (1, 1), (1, 0), (0, 0)] if s > 0 else [(0, 0), (1, 0), (1, 1), (0, 1)])
        for i in range(4): q.face([f[i], f[(i + 1) % 4], b[(i + 1) % 4], b[i]], 'plastic', centre=Vector((0, y, z)))

    glazing = part('Glass'); glazing.named(GLASS, glass)
    lay(nose, cast(glazing), 'side', [(-1.245, 1.200), (-1.090, 1.196), (-1.070, 1.572), (-1.130, 1.563)], trim, .005)  # the frame at the back of the rear door

    for y, z in ((-1.050, 1.080), (-.060, 1.055)):  # door handles: a ridge standing off the door
        x = skin((3, y, z), (-1, 0, 0)).x
        a, b = (x - .004, y - .12, z), (x - .004, y + .12, z - .006)
        r0, r1 = (x + .030, y - .09, z + .004), (x + .030, y + .09, z - .002)
        up, dn = .028, .024
        for pts in ([(a[0], a[1], a[2] + up), (b[0], b[1], b[2] + up), r1, r0], [(a[0], a[1], a[2] - dn), (b[0], b[1], b[2] - dn), r1, r0],
                    [(a[0], a[1], a[2] + up), (a[0], a[1], a[2] - dn), r0], [(b[0], b[1], b[2] + up), (b[0], b[1], b[2] - dn), r1]):
            both(nose, pts, paint)

    fin = lambda pts: body.face(pts, paint, centre=Vector((0, -1.57, 1.60)))  # aerial
    fin([(-.026, -1.66, 1.612), (.026, -1.66, 1.612), (0, -1.655, 1.705)])
    for s in (1, -1): fin([(s * .026, -1.66, 1.612), (0, -1.45, 1.632), (0, -1.655, 1.705)])

    # Spoiler: a wedge over the top of the rear window that lifts with the tailgate.
    up = Vector((0, 0, .004))
    rb0, rb1, e0, e1 = V['RB0'] + up, V['RB1'] + up, Vector((0, -2.040, 1.572)), Vector((.572, -1.975, 1.553))
    u0, u1, c = Vector((0, -2.005, 1.540)), Vector((.572, -1.940, 1.522)), Vector((0, -1.86, 1.55))
    foot0, foot1 = V['RC0'] + Vector((0, -.012, -.012)), V['RC1'] + Vector((0, -.012, -.012))
    white_spot = [(.985, .5)] * 4
    for s in (1, -1):
        m = lambda *pts: [(q.x * s, q.y, q.z) for q in pts]
        lid.face(m(rb0, rb1, e1, e0), paint, centre=c)
        lid.face(m(e0, e1, u1, u0), paint, centre=c, uvs=white_spot)
        lid.face(m(u0, u1, foot1, foot0), trim, centre=c + Vector((0, 0, .02)), uvs=white_spot)
        lid.face(m(rb1, e1, u1, foot1), paint, centre=c, uvs=white_spot)

    # Lamps: in front a bright edge along the foot and up the outer end with blocks above it; at the back a bright L in a darker one.
    # Each piece keeps to one face of the lamp, so none of it dips under a crease.
    for shape in ([(.470, .922), (.548, .850), (.561, .850), (.592, .882), (.512, .926)], [(.566, .850), (.816, .913), (.788, .932), (.600, .885)],
                  [(.822, .917), (.832, 1.015), (.806, 1.005), (.795, .934)], [(.548, .902), (.602, .912), (.632, .944), (.562, .930)],
                  [(.640, .914), (.768, .938), (.738, .962), (.688, .955)], [(.772, .958), (.794, .955), (.800, 1.000), (.742, .984)]):
        lay(heads, skin, 'front', shape, white)
    lay(lid, skin, 'rear', [(.385, 1.120), (.662, 1.146), (.670, 1.082), (.440, 1.080)], red)
    both(tails, quad('A1 A2 A4 A3', (.07, .03), (.70, .03), (.70, 1), (.07, 1)), red)
    both(tails, quad('A3 A4 A5 A6', (.03, 0), (.70, 0), (.80, .78), (.03, .78)), red)
    both(tails, on('A4 T A5', (.80, .10, .10), (.15, .75, .10), (.12, .22, .66), lift=.006), red)

    under = part('Underside')
    for a, axle in (('f', AXLE), ('r', -AXLE)):
        for names in lowpoly.WELLS.split('|'):
            if names[0] == a:
                for s in (1, -1): under.face([(V[k].x * s, V[k].y, V[k].z) for k in (n if n[-1] == 'i' else n + 'j' for n in names.split())], 'well', centre=Vector((s * .8, axle, .35)), inward=True)
    for names, owner in zip(FLOOR.split('|'), (front, rear)):  # nose and tail, each one face across the car, leaving with its bumper
        half = [V[k] for k in names.split()]
        owner.face(half + [(-p.x, p.y, p.z) for p in half[:0:-1]], 'floor')
    flat = lambda x, y0, y1: under.face([(-x, y0, .25), (x, y0, .25), (x, y1, .25), (-x, y1, .25)], 'floor')
    flat(.898, V['r7j'].y, V['f0j'].y); flat(.56, V['f0j'].y, V['f7j'].y); flat(.56, V['r0j'].y, V['r7j'].y)

    detail = part('Underside_Detail'); detail.move = Vector((0, 0, .043)); lowpoly.underside(detail)
    detail.faces = [f for f in detail.faces if min(q.y for q in f[0]) > -2.0 and max(q.y for q in f[0]) > -1.70]  # no tailpipe: the trims are in the bumper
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
    lowpoly.behind(back, 1, nose=(1.80, 2.06, .50, .70)); lowpoly.behind(tail, -1, tail=(1.80, 2.17, .55, .535))
    for p, top in ((back, .868), (tail, .90)):  # the closing panels go up behind the lamps, so nothing shows through under them
        for pts, _, _ in p.faces:
            for q in pts:
                if abs(abs(q.y) - 1.80) < 1e-5:
                    q.x = max(-.815, min(.815, q.x))
                    if q.z > .6 and (p is back or abs(q.x) > .7): q.z = top  # at the back the inner corner stays under the load floor

    # The outside of the load bay's walls, seen past the edge of the body once the bumper has gone: without it one looks through the lining from behind.
    bar, sill, waist = Vector((.55, -1.13, .66)), Vector((.55, -2.18, .605)), Vector((.62, -1.95, 1.12))
    for a, b in ((V['A3'], V['A6']), (V['A6'], V['M1']), (V['M1'], V['D1']), (V['D1'], sill), (sill, bar)):
        for s in (1, -1): tail.faces.append(([Vector((q.x * s, q.y, q.z)) for q in ((a, b, waist) if s > 0 else (b, a, waist))], 'plastic', None))
    for pts in ([V['T'], (.905, -1.705, .78), (.55, -1.79, .52), waist], [V['A6'], V['T'], waist]):  # and from there out to the flank, under the lamp
        for s in (1, -1): tail.faces.append(([Vector((q[0] * s, q[1], q[2])) for q in (pts if s < 0 else pts[::-1])], 'plastic', None))

    for tag, s in (('R', 1), ('L', -1)):  # the game puts its own mirrors, with a picture in them, where these are
        up = Vector((s * .020, -.075, .195))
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
        w = wheel(f'Wheel_{tag}', x * TRACK_HALF, y * AXLE, (rubber, rim), 5)
        for k in range(5):  # a slot down each spoke
            a, hub = 2 * math.pi * (k + .5) / 5, Vector((x * (TRACK_HALF + .1105), y * AXLE, TYRE_R))
            w.face([hub + Vector((0, r * math.cos(a + d), r * math.sin(a + d))) for r, d in ((.090, 0), (.225, -.13), (.225, .13))], rubber, centre=Vector((0, y * AXLE, TYRE_R)))
        parts.append(w)

    save('KRV', parts, root, mech, HERE)


def blank(p, spec, mat):
    """named(), but painted plain white: for faces that lie across the sheet's views."""
    for names in spec.split('|'): p.named(names, mat, uvs=[(.985, .5)] * len(names.split()))


def quad(names, *at, lift=.007):
    """Points on a named four-cornered face, as (across, down) shares of it, lifted just clear."""
    a, b, c, d = (V[k] for k in names.split())
    n = (c - a).cross(d - b).normalized()
    if n.dot(a - spine(a)) < 0: n = -n
    return [a.lerp(b, u).lerp(d.lerp(c, u), v) + n * lift for u, v in at]


def both_sides(p, pts, mat, centre, inward=False):
    """A face and its mirror image, each turned away from (or, inward, towards) a centre on its own side."""
    for s in (1, -1): p.face([(q[0] * s, q[1], q[2]) for q in pts], mat, centre=Vector((centre.x * s, centre.y, centre.z)), inward=inward)


main()

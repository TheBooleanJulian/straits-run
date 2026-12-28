"""Builds the low-poly Doyoda Wysh and writes wysh.blend and wysh.glb next to this file.

    blender --background --factory-startup --python models/wysh/build_wysh.py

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

# 4.595 m long, 1.695 m wide, 1.60 m tall, 2.75 m between the axles. Measured off the sheet's side view against the wheelbase; its overhangs are drawn
# 10% short of the stated length and its height 6% over, so both are scaled to the printed size.
AXLE, TYRE_R, TRACK_HALF = 1.375, .315, .735

# ---------------------------------------------------------------- points (right-hand side)
P = {
    # roof, front to back: 0 = centre line, 1 = edge
    'RF0': (0, .40, 1.490), 'RF1': (.530, .33, 1.472), 'RN0': (0, -.02, 1.572), 'RN1': (.560, -.05, 1.545), 'RM0': (0, -.45, 1.600), 'RM1': (.578, -.45, 1.567),
    'RR0': (0, -1.15, 1.584), 'RR1': (.585, -1.15, 1.550), 'RB0': (0, -1.92, 1.535), 'RB1': (.585, -1.88, 1.502),
    # windscreen base and rear window base
    'WB0': (0, 1.28, 1.095), 'WBm': (.42, 1.24, 1.093), 'WB1': (.69, 1.13, 1.085), 'GB0': (0, -2.275, 1.110), 'GB1': (.715, -2.165, 1.115),
    # side windows: w = bottom, t = top; a/b either side of the two door pillars, q = the fixed quarter window
    'w0': (.757, -2.025, 1.136), 'w1a': (.790, -1.308, 1.126), 'w1b': (.792, -1.210, 1.122), 'w2a': (.800, -.250, 1.073), 'w2b': (.800, -.088, 1.064),
    'wq': (.792, .80, 1.023), 'w3': (.775, 1.15, 1.005),
    't0': (.625, -1.86, 1.455), 't1a': (.650, -1.19, 1.495), 't1b': (.652, -1.11, 1.499), 't2a': (.652, -.282, 1.512), 't2b': (.650, -.183, 1.502),
    't3': (.645, .215, 1.408), 't4': (.688, .724, 1.232),
    # shoulder
    'h2': (.826, -1.30, 1.045), 'h3': (.836, -.17, .970), 'h4': (.832, 1.02, .885),
    # doors
    'd1': (.845, -.95, .600), 'd2': (.847, -.17, .560), 'd3': (.845, .92, .540), 'l1': (.838, -.93, .320), 'l2': (.838, .93, .290),
    # bonnet
    'HC': (0, 1.62, 1.005), 'HE': (.705, 1.50, .985), 'HM0': (0, 1.88, .915), 'HM1': (.630, 1.848, .876), 'HL': (0, 2.125, .752),
    # headlight outline
    'P1': (.790, 1.66, .905), 'P12': (.690, 1.865, .862), 'P2': (.430, 2.055, .765), 'P3': (.385, 2.105, .672), 'P4': (.800, 1.86, .735),
    # nose: grille foot G, crease K, lower intake Q, fog lamp pocket N, lip Z
    'G0': (0, 2.170, .640), 'K0': (0, 2.188, .575), 'K1': (.40, 2.118, .595), 'KA': (.812, 1.865, .630),
    'Q0': (0, 2.192, .442), 'Q1': (.390, 2.125, .442), 'Q2': (.435, 2.118, .262), 'Q3': (0, 2.196, .262),
    'Ni': (.565, 2.050, .468), 'No': (.785, 1.900, .478), 'Nb': (.775, 1.915, .290), 'Nj': (.645, 2.015, .290),
    'Z0': (0, 2.211, .180), 'Z1': (.60, 2.065, .178), 'Z2': (.815, 1.880, .180),
    # tail: tailgate edge GB1 Sp Sm Sb B2 B1, lamp inwards of it (LT1 Lm LB1) and outwards (LT2 T Um LB2 LBs)
    'LT0': (0, -2.300, 1.050), 'LT1': (.568, -2.222, 1.050), 'Sp': (.660, -2.190, 1.052), 'LB0': (0, -2.330, .828), 'LB1': (.515, -2.270, .828), 'Sb': (.608, -2.240, .826),
    'LT2': (.765, -2.085, 1.128), 'T': (.808, -1.951, 1.089), 'LB2': (.795, -2.150, .836), 'LBs': (.838, -2.060, .856),
    'B0': (0, -2.350, .573), 'B1': (.465, -2.300, .573), 'B2': (.572, -2.262, .680),
    # bumper: crease C, lower crease E, foot F
    'C0': (0, -2.376, .548), 'C1': (.500, -2.330, .548), 'Cm': (.625, -2.285, .650), 'C2': (.815, -2.130, .672), 'C3': (.845, -1.79, .725),
    'E0': (0, -2.384, .310), 'E1': (.620, -2.308, .310), 'E2': (.832, -2.120, .300), 'F0': (0, -2.350, .238), 'F1': (.600, -2.280, .236), 'F2': (.822, -2.090, .226),
}


def along(a, b, t): return tuple(p + (q - p) * t for p, q in zip(a, b))


P['Sm'], P['Lm'], P['Um'] = along(P['Sp'], P['Sb'], .55), along(P['LT1'], P['LB1'], .60), (.775, -2.140, .940)
ARCH = [(-.368, .19), (-.358, .40), (-.25, .585), (-.092, .675), (.092, .675), (.25, .585), (.358, .40), (.368, .19)]

BODY = '''RF0 RF1 RN1 RN0|RN0 RN1 RM1 RM0|RM0 RM1 RR1 RR0|RR0 RR1 RB1 RB0
RN1 RF1 t3|RN1 t3 t2b|RN1 t2b RM1|RM1 t2b t2a|RM1 t2a t1b RR1|RR1 t1b t1a|RR1 t1a t0 RB1|RF1 WB1 t4 t3|WB1 w3 t4|WB1 h4 w3
GB1 w0 LT2|w0 T LT2|w0 h2 T|w0 w1a h2|w1a w1b h2|w1b w2a h3 h2|w2a w2b h3|w2b wq w3 h4 h3
h2 h3 d2 d1|h3 h4 d3 d2|d1 d2 l1|d2 l2 l1|d2 d3 l2|l1 l2 f0 r7
h2 d1 r5|r5 d1 l1 r6|r6 l1 r7|h2 r5 r4|h2 r4 r3 T|T r3 C3|T C3 LBs|C3 r3 r2|C3 r2 r1
h4 f2 d3|h4 f3 f2|h4 P1 f4 f3|P1 f5 f4|d3 f2 f1 l2|l2 f1 f0
HE P12 HM1|HM1 P12 P2|WB1 h4 P1 HE|HE P1 P12'''
BONNET = 'WB0 WBm HC|WBm HE HC|WBm WB1 HE|HC HE HM1 HM0|HM0 HM1 P2 HL'
TAILGATE = 'GB0 GB1 LT1 LT0|GB1 Sp LT1|LT0 LT1 Lm LB1 LB0|LB0 LB1 B1 B0|LB1 B2 B1|LB1 Sb B2'
REAR_WINDOW = 'RB0 RB1 GB1 GB0'
BUMPER_FRONT = """P3 G0 K0 K1|P3 K1 KA P4|K0 K1 Q1 Q0|K1 Ni Q1|K1 KA No Ni|Q1 Ni Nj Q2|Q3 Q2 Z1 Z0|Q2 Nj Z1|Nj Nb Z2 Z1|Nb f7 Z2
P1 P4 f5|P4 KA f6 f5|KA No f6|No Nb f7 f6"""
INTAKE = 'Q0 Q1 Q2 Q3|No Nb Nj Ni'  # and the fog lamp pockets: they come away with the bumper
BUMPER_REAR = """B0 B1 C1 C0|B1 B2 Cm C1|B2 Sb Cm|Sb LB2 C2 Cm|LB2 LBs C3 C2|C0 C1 E1 E0|C1 Cm E1|Cm C2 E2 E1|C2 C3 r1 E2|E2 r1 r0 F2|E0 E1 F1 F0|E1 E2 F2 F1"""
GLASS = 'RF0 RF1 WBm WB0|RF1 WB1 WBm|w0 w1a t1a t0|w1b w2a t2a t1b|w2b wq t4 t3 t2b|wq w3 t4'
PILLARS = 'w1a w1b t1b t1a|w2a w2b t2b t2a'
CORNER = 'RB1 GB1 w0 t0'  # dark like the glass, so the rear window seems to wrap round
GRILLE = 'P2 HL G0 P3'
HEADLIGHT = 'P1 P12 P4|P2 P3 P4|P2 P4 P12'
LAMP_LID, LAMP_LID_CLEAR = 'LT1 Sp Sm Lm', 'Lm Sm Sb LB1'  # the part of the tail lamp on the tailgate
LAMP_RED, LAMP_CLEAR = 'GB1 LT2 Sp|Sp LT2 Um Sm|LT2 T Um|T LBs Um|LBs LB2 Um', 'Sm Um LB2 Sb'
FLOOR = 'Z0 Z1 Z2 f7|F0 F1 F2 r0'


def draw(px, line, grid):
    SIDE, TOP, FRONT, REAR = views()
    gap = .42
    side = lambda *yz: [(0, y, z) for y, z in yz]
    line(SIDE, side((-1.276, 1.125), (-1.263, .913), (-1.176, .745), (-1.04, .56), (-.95, .36), (-.90, .315), (.85, .282), (.90, .35), (.905, 1.02)), 1.8, gap)  # doors
    line(SIDE, side((-.165, 1.07), (-.150, .80), (-.150, .30)), 1.8, gap)
    line(SIDE, side((1.86, .735), (1.625, .60)), 1.8, .5)  # top of the front bumper
    line(SIDE, side((-2.06, .853), (-1.79, .725), (-1.733, .42)), 1.8, .5)
    for s in (1, -1):
        line(TOP, [(s * P[k][0], P[k][1], 0) for k in ('WB1', 'HE', 'HM1', 'P2')], 3, .45)  # bonnet: the line straddles the real edge
        line(REAR, [(s * P[k][0], 0, P[k][2]) for k in ('Sb', 'B2', 'B1', 'B0')], 3, gap)  # tailgate
        line(REAR, [(s * .335, 0, .900), (s * .315, 0, .74), (s * .25, 0, .685), (0, 0, .685)], 2.5, .68)  # plate recess
        for x in (.17, .36): line(TOP, [(s * x, -1.65, 0), (s * x, -.10, 0)], 1.6, .74)  # pressings in the roof
        line(FRONT, [(0, 0, .700), (s * .40, 0, .722)], 2.5, .45)
        for z in (.310, .355, .400): line(FRONT, [(0, 0, z), (s * .385, 0, z)], 3, .45)  # slats
    line(TOP, [(0, -1.60, 0), (0, -.10, 0)], 1.6, .74)


def cabin(p):
    """What the open tailgate shows: the load floor, the backs of the rear seats, and the trim up both sides to the roof."""
    rb0, rb1, gb1, sp, sb, b2, b1, b0 = (tuple(V[k]) for k in ('RB0', 'RB1', 'GB1', 'Sp', 'Sb', 'B2', 'B1', 'B0'))
    top, bar, sill, waist = (.53, -1.28, 1.48), (.545, -1.20, .72), (.52, -2.16, .60), (.60, -1.99, 1.04)  # behind the seats, the floor's back corner
    mid = Vector((0, -1.75, 1.0))
    tub(p, [(rb0, rb1, top, (0, -1.28, 1.51)), (rb1, waist, bar, top), (rb1, gb1, waist), (gb1, sp, waist), (sp, sb, waist), (sb, b2, sill, waist), (waist, sill, bar),
            (b2, b1, sill), (b1, sill, (0, -2.20, .60), b0)], 'carpet', mid)
    p.face([bar, sill, (0, -2.20, .60), (-sill[0], *sill[1:]), (-bar[0], *bar[1:])], 'bay', centre=mid, inward=True)
    p.face([(-bar[0], *bar[1:]), bar, top, (-top[0], *top[1:])], 'carpet', centre=mid, inward=True)
    for x in (-.28, .28):  # rear seats
        p.box((x - .24, x + .24), (-1.40, -1.22), (.72, 1.20), 'cover', (.96, .7), 'bf')
        p.box((x - .11, x + .11), (-1.38, -1.27), (1.22, 1.36), 'cover', (.9, .7), 'bf')
    p.box((-.40, .40), (-1.98, -1.62), (.690, .702), 'plastic', skip='b')  # the hatch over the repair kit


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    use(P, ARCH, AXLE, (TYRE_R, .20), scale=200, middle=.70, tall=1.63, half=.87, longest=2.42, top=340, ends=694, rim_x=(.838, .845))
    atlas = sheet('wysh_atlas', draw)
    paint = material('Body', 'F2F4F7', .42, image=atlas)
    trim = material('Trim', '24282D', .7, image=atlas)
    glass = material('Glass', '171D25', .16)
    rim = material('Wheels', '8A8F97', .5)
    rubber = material('Tyres', '17191D', .9)
    mech = material('Mechanical', 'FFFFFF', .6, image=atlas)
    number = material('Plate', 'FFFFFF', .5, image=plate_image('STR 4175 R'))
    red, lamp_red = material('Taillights', 'D83B3B', .4, glow=.8), material('TaillightHousing', '5E1418', .45)
    white, lamp_dark = material('Headlights', 'E8F2F5', .3, glow=.8), material('HeadlightHousing', '2B2F36', .5)

    root = bpy.data.objects.new('Wysh', None)
    bpy.context.collection.objects.link(root)
    parts = []

    def part(name, origin=(0, 0, 0), parent=None):
        parts.append(Part(name, origin, parent))
        return parts[-1]

    body = part('Body'); body.named(BODY, paint)
    bonnet = part('Bonnet', (0, V['WB1'].y, V['WB1'].z)); bonnet.named(BONNET, paint)
    # The tailgate hinges at the back of the roof and takes the rear window and the inner lamps with it: turn about X, - to open.
    lid = part('Boot_Lid', (0, V['RB1'].y, V['RB1'].z)); lid.named(TAILGATE, paint); lid.named(REAR_WINDOW, glass)
    lid.named(LAMP_LID, red); lid.named(LAMP_LID_CLEAR, 'alloy')
    front = part('Bumper_Front'); front.named(BUMPER_FRONT, paint); front.named(INTAKE, trim)
    rear = part('Bumper_Rear'); rear.named(BUMPER_REAR, paint)
    nose = part('Trim'); nose.named(GRILLE, trim); nose.named(PILLARS, trim)
    heads = part('Lights_Front'); heads.named(HEADLIGHT, lamp_dark)
    tails = part('Lights_Rear'); tails.named(LAMP_RED, red); tails.named(LAMP_CLEAR, 'alloy')
    glazing = part('Glass'); glazing.named(GLASS, glass); glazing.named(CORNER, glass)
    skin = cast(*parts)
    bonnet.lined(); lid.lined()

    # Front: the blank oval over the thin grille, and round fog lamps in their pockets.
    nose.face(oval(0, 2.164, .728, .088, .054, 10, -.30), 'steel', centre=Vector((0, 1.5, .7)))
    lay(front, skin, 'front', [(.706 + .046 * math.cos(t), .384 + .050 * math.sin(t)) for t in (math.pi * k / 4 for k in range(8))], 'alloy', .010)
    # Back: the bright bar over the plate, the blank oval above it, and reflectors low in the bumper.
    lay(lid, skin, 'rear', [(0, .978), (.515, .978), (.510, .922), (0, .922)], 'alloy', .014)
    lid.face(oval(0, -2.310, 1.022, .068, .034, 8), 'alloy')
    lay(rear, skin, 'rear', [(.560, .368), (.620, .368), (.620, .325), (.560, .325)], lamp_red)
    lay(rear, skin, 'rear', [(.620, .368), (.755, .368), (.755, .325), (.620, .325)], lamp_red)
    # Bars of the fixed quarter windows ahead of the front doors.
    lay(nose, skin, 'side', [(.790, 1.030), (.835, 1.028), (.760, 1.205), (.715, 1.220)], trim, .005)

    for tag, owner, y, z, lean, s in (('Front', front, 2.202, .352, .001, 1), ('Rear', lid, -2.338, .815, .006, -1)):
        q = part(f'Plate_{tag}', (0, y, z), owner)  # its texture fills the face, so the game's own plate drawing can replace it
        w, h, c = .26, .0585, Vector((0, y - s * .1, z))
        at = lambda x, up, d: (-x * s, y + s * d + lean * up, z + up * h)  # x runs left to right as read
        f = [at(-w, -1, .012), at(w, -1, .012), at(w, 1, .012), at(-w, 1, .012)]
        b = [at(-w, -1, -.03), at(w, -1, -.03), at(w, 1, -.03), at(-w, 1, -.03)]
        q.face(f[::-1] if s > 0 else f, number, centre=c, uvs=[(0, 1), (1, 1), (1, 0), (0, 0)] if s > 0 else [(0, 0), (1, 0), (1, 1), (0, 1)])
        for i in range(4): q.face([f[i], f[(i + 1) % 4], b[(i + 1) % 4], b[i]], 'plastic', centre=Vector((0, y, z)))

    for y, z in ((-1.09, .965), (.04, .906)):  # door handles: a ridge standing off the door
        x = skin((3, y, z), (-1, 0, 0)).x
        a, b = (x - .004, y - .12, z), (x - .004, y + .12, z - .006)
        r0, r1 = (x + .018, y - .09, z + .004), (x + .018, y + .09, z - .002)
        up, dn = .028, .024
        for pts in ([(a[0], a[1], a[2] + up), (b[0], b[1], b[2] + up), r1, r0], [(a[0], a[1], a[2] - dn), (b[0], b[1], b[2] - dn), r1, r0],
                    [(a[0], a[1], a[2] + up), (a[0], a[1], a[2] - dn), r0], [(b[0], b[1], b[2] + up), (b[0], b[1], b[2] - dn), r1]):
            both(nose, pts, paint)

    for s in (1, -1): body.face([(0, -1.66, 1.548), (s * .026, -1.80, 1.535), (s * .020, -1.875, 1.532), (0, -1.885, 1.632), (0, -1.86, 1.640)], paint, centre=Vector((-s * .05, -1.80, 1.57)))  # aerial
    body.face([(-.020, -1.875, 1.532), (.020, -1.875, 1.532), (0, -1.885, 1.632)], paint, centre=Vector((0, -1.8, 1.57)))

    # Spoiler: a wedge over the top of the rear window that lifts with the tailgate.
    rb0, rb1, e0, e1 = V['RB0'] + Vector((0, 0, .004)), V['RB1'] + Vector((0, 0, .004)), Vector((0, -2.070, 1.526)), Vector((.622, -2.000, 1.496))
    drop, c = Vector((0, .045, -.060)), Vector((0, -1.97, 1.50))
    b0, b1 = rb0 - Vector((0, .048, .060)), V['t0'] + Vector((.003, -.004, 0))  # its end closes on the corner of the side window
    both_sides(lid, [rb0, rb1, e1, e0], paint, c); both_sides(lid, [e0, e1, e1 + drop, e0 + drop], paint, c)
    both_sides(lid, [e0 + drop, e1 + drop, b1, b0], trim, c); both_sides(lid, [rb1, e1, e1 + drop, b1], paint, c)

    # Lamps: a round one by the grille and a tall bright one outside it, in a dark housing.
    both(heads, on('P2 P3 P4', (.80, .12, .08), (.10, .82, .08), (.05, .52, .43), (.52, .03, .45)), white)
    both(heads, on('P2 P4 P12', (.40, .56, .04), (.05, .91, .04), (.04, .22, .74), (.30, .05, .65)), white)
    both(heads, on('P1 P12 P4', (.80, .13, .07), (.10, .80, .10), (.10, .22, .68)), white)

    under = part('Underside')
    for a, axle in (('f', AXLE), ('r', -AXLE)):
        for names in lowpoly.WELLS.split('|'):
            if names[0] == a:
                for s in (1, -1): under.face([(V[k].x * s, V[k].y, V[k].z) for k in names.split()], 'well', centre=Vector((s * .8, axle, .35)), inward=True)
    for names, owner in zip(FLOOR.split('|'), (front, rear)):  # nose and tail, each one face across the car, leaving with its bumper
        half = [V[k] for k in names.split()]
        owner.face(half + [(-p.x, p.y, p.z) for p in half[:0:-1]], 'floor')
    flat = lambda x, y0, y1: under.face([(-x, y0, .19), (x, y0, .19), (x, y1, .19), (-x, y1, .19)], 'floor')
    flat(.838, V['r7'].y, V['f0'].y); flat(.56, V['f0'].y, V['f7'].y); flat(.56, V['r0'].y, V['r7'].y)

    detail = part('Underside_Detail'); lowpoly.underside(detail)
    del detail.faces[-6:]  # no tailpipe shows on the sheet
    for pts, _, _ in detail.faces[-5:]:  # the silencer, tucked up behind the bumper
        for q in pts: q.x, q.z = min(q.x, .55), q.z + .065
    for name, make in (('Engine_Bay', lowpoly.engine_bay), ('Engine', lowpoly.engine), ('Engine_Hybrid', lowpoly.engine_hybrid)):
        p = part(name); p.move = Vector((0, -.05, 0)); make(p)
        if name == 'Engine_Bay': p.faces = [q for q in p.faces if not (len(q[0]) == 6 and q[1] == 'steel')]  # the suspension towers would stand through these wings
    cabin(part('Boot_Bay'))
    for name, end in (('Behind_Front', 1), ('Behind_Rear', -1)):
        p = part(name); lowpoly.behind(p, end, nose=(1.745, 1.95, .50, .60), tail=(1.745, 2.20, .58, .57))
        for pts, _, _ in p.faces:
            for q in pts:
                if abs(abs(q.y) - 1.745) < 1e-5 and q.z > .55: q.z = .77 if end > 0 else .82  # up behind the lamps, so nothing shows through under them
                if end > 0 and q.z > .76 and abs(q.x) < .57: q.x = math.copysign(.575, q.x)  # clear of the bay's wall
                q.x = max(-.82, min(.82, q.x)) if q.z < .7 else max(-.765, min(.765, q.x))
        for pts, _, _ in p.faces[-6:]:  # the crash beam, narrowed to clear the corners of the bumper
            for q in pts: q.x *= .86

    # The underside of the load floor's lip, seen once the rear bumper is off.
    sb, b2, b1, b0 = (V[k] - Vector((0, 0, .006)) for k in ('Sb', 'B2', 'B1', 'B0'))
    sill, back, waist, c = Vector((.52, -2.16, .594)), Vector((0, -2.20, .594)), Vector((.606, -1.99, 1.034)), Vector((0, -1.75, 1.0))
    for pts in ([sb, b2, sill, waist], [b2, b1, sill], [b1, sill, back, b0], [waist, sill, Vector((.551, -1.20, .714))]): both_sides(p, pts, 'well', c)

    # and the gap between that lip and the structure behind the bumper
    corner = Vector((.58, -2.20, .57))
    for pts in ([corner, Vector((.58, -1.745, .82)), Vector((.589, -1.745, .934)), waist], [corner, waist, sill], [corner, sill, back, Vector((0, -2.20, .57))]): both_sides(p, pts, 'well', Vector((0, -1.9, .30)))

    for tag, s in (('R', 1), ('L', -1)):  # the game puts its own mirrors, with a picture in them, where these are
        up = Vector((s * -.062, .0, .078))
        m = part(f'Mirror_{tag}', Vector((s * .80, .74, .93)) + up); m.move = up
        inn = [(.845, .79, .950), (.845, .79, 1.040), (.845, .65, 1.055), (.845, .65, .950)]
        mid = [(.930, .78, .940), (.930, .76, 1.075), (.930, .63, 1.090), (.930, .63, .940)]
        out = [(1.030, .70, .975), (1.025, .69, 1.035), (1.025, .63, 1.045), (1.030, .63, .970)]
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
        parts.append(wheel(f'Wheel_{tag}', x * TRACK_HALF, y * AXLE, (rubber, rim), 7))

    save('Wysh', parts, root, mech, HERE)


def both_sides(p, pts, mat, centre, inward=False):
    """A face and its mirror image, each turned away from (or, inward, towards) a centre on its own side."""
    for s in (1, -1): p.face([(q[0] * s, q[1], q[2]) for q in pts], mat, centre=Vector((centre.x * s, centre.y, centre.z)), inward=inward)


main()

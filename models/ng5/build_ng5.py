"""Builds the low-poly NG5 electric estate and writes ng5.blend and ng5.glb next to this file.

    blender --background --factory-startup --python models/ng5/build_ng5.py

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

# 4.544 m long, 1.818 m wide, 1.513 m tall to the roof, 2.659 m between the axles. Measured off the sheet's side view against the wheelbase; its
# overhangs are drawn 7% short of the stated length and its height 2% over, so both are scaled to the printed size.
AXLE, TYRE_R, TRACK_HALF = 1.3295, .330, .785

# ---------------------------------------------------------------- points (right-hand side)
P = {
    # roof, front to back: 0 = centre line, 1 = edge
    'RF0': (0, .377, 1.438), 'RF1': (.545, .32, 1.413), 'RN0': (0, 0, 1.492), 'RN1': (.565, 0, 1.464), 'RM0': (0, -.45, 1.513), 'RM1': (.575, -.45, 1.486),
    'RR0': (0, -1.05, 1.503), 'RR1': (.572, -1.05, 1.474), 'RB0': (0, -1.56, 1.470), 'RB1': (.560, -1.52, 1.442),
    # windscreen base and rear window base
    'WB0': (0, 1.11, 1.070), 'WBm': (.42, 1.075, 1.068), 'WB1': (.710, .95, 1.058), 'GB0': (0, -2.110, 1.125), 'GB1': (.655, -2.060, 1.127),
    # side windows: w = bottom, t = top; 1 and 2 a/b either side of the dark door pillars, 0 = back corner
    'w0': (.745, -1.675, 1.146), 'w1a': (.773, -1.180, 1.125), 'w1b': (.777, -1.070, 1.121), 'w2a': (.785, -.300, 1.078), 'w2b': (.785, -.135, 1.072), 'w3': (.762, .815, 1.033),
    't0': (.640, -1.450, 1.378), 't1a': (.624, -1.040, 1.405), 't1b': (.626, -.975, 1.408), 't2a': (.634, -.310, 1.427), 't2b': (0, -.215, 1.427),
    'tx': (.636, .0, 1.413), 't3': (0, .190, 1.350), 't4': (0, .400, 1.255),
    # the crease from the headlamp to the tip of the tail lamp, and the one low on the doors
    'h2': (.868, -1.25, 1.015), 'h3': (.878, -.17, .966), 'h4': (.870, .83, .925), 'd1': (.909, -.90, .475), 'd2': (.909, -.17, .452), 'd3': (.909, .90, .420),
    # bonnet
    'HC': (0, 1.42, 1.037), 'HE': (.665, 1.36, .985), 'HM0': (0, 1.90, .948), 'HM1': (.570, 1.84, .902), 'HL': (0, 2.235, .803),
    # headlight: inner tip P2, foot P3, middle PT PL, outer end P1 P4 (PL and P4 are put in plane below)
    'P1': (.850, 1.735, .862), 'P2': (.470, 2.205, .790), 'P3': (.575, 2.165, .655), 'PT': (.690, 2.020, .831), 'PL': (.715, 0, .675), 'P4': (.850, 0, .700),
    # nose: grille foot G, crease K, lower intake Q, corner fin N, lip Z
    'G0': (0, 2.262, .612), 'G1': (.390, 2.225, .612), 'K0': (0, 2.278, .580), 'K1': (.430, 2.236, .578), 'KM': (.700, 2.090, .605), 'KA': (.872, 1.900, .640),
    'Q0': (0, 2.270, .450), 'Q1': (.430, 2.226, .450), 'Q2': (.615, 2.150, .290), 'Q3': (0, 2.276, .290),
    'Ni': (.655, 2.120, .510), 'No': (.838, 1.985, .590), 'Nb': (.856, 1.915, .345), 'Nj': (.812, 1.965, .340),
    'Z0': (0, 2.2885, .262), 'Z1': (.625, 2.155, .258), 'Z2': (.855, 1.905, .245),
    # tail: tailgate edge GB1 LI1 LI2 B2 crosses the lamp; the lamp runs from its tip LM on the lid round the corner C to the side S
    'LT0': (0, -2.195, 1.015), 'LI1': (.650, -2.172, 1.015), 'LC1': (.805, -2.100, 1.022), 'LS1': (.868, -1.845, 1.033),
    'LB0': (0, -2.212, .846), 'LI2': (.650, -2.190, .846), 'LC2': (.838, 0, .846), 'LS2': (0, -2.030, .862), 'B0': (0, -2.205, .715), 'B2': (.600, -2.182, .715),
    # bumper: crease C, top of the dark insert E, foot F
    'C0': (0, -2.250, .650), 'C1': (.620, -2.212, .650), 'C2': (.874, -2.070, .672),
    'E0': (0, -2.2555, .385), 'E1': (.545, -2.226, .385), 'E2': (.882, -2.055, .400), 'F0': (0, -2.200, .262), 'F1': (.655, -2.150, .258), 'F2': (.862, -1.980, .250),
}


def level(a, b, c, d):
    """Moves point d along the car until it lies in the plane of a, b and c."""
    p, n = Vector(P[a]), (Vector(P[b]) - Vector(P[a])).cross(Vector(P[c]) - Vector(P[a]))
    x, _, z = P[d]
    P[d] = (x, p.y - (n.x * (x - p.x) + n.z * (z - p.z)) / n.y, z)


def narrow(a, b, c, d):
    """The same, moving d in or out."""
    p, n = Vector(P[a]), (Vector(P[b]) - Vector(P[a])).cross(Vector(P[c]) - Vector(P[a]))
    _, y, z = P[d]
    P[d] = (p.x - (n.y * (y - p.y) + n.z * (z - p.z)) / n.x, y, z)


level('P3', 'P2', 'PT', 'PL'); level('PL', 'PT', 'P1', 'P4'); level('LI1', 'LC1', 'LI2', 'LC2'); narrow('LC1', 'LS1', 'LC2', 'LS2')
for k in ('t2b', 't3', 't4'): narrow('w2b', 'w3', 'tx', k)
for k, a, b, u in (('LTi', 'LT0', 'LI1', .73), ('LBi', 'LB0', 'LI2', .84), ('LM0', 'LT0', 'LB0', .5)): P[k] = tuple(Vector(P[a]).lerp(Vector(P[b]), u))
P['LM'] = tuple(Vector(P['LM0']).lerp((Vector(P['LI1']) + Vector(P['LI2'])) / 2, .61))
ARCH = [(-.405, .235), (-.395, .320), (-.325, .575), (-.145, .722), (.145, .722), (.325, .575), (.395, .320), (.405, .235)]

BODY = '''RF0 RF1 RN1 RN0|RN0 RN1 RM1 RM0|RM0 RM1 RR1 RR0|RR0 RR1 RB1 RB0
RN1 RF1 t3|RN1 t3 tx|RN1 tx t2b|RN1 t2b RM1|RM1 t2b t2a|RM1 t2a t1b RR1|RR1 t1b t1a|RR1 t1a t0 RB1|RB1 GB1 w0 t0|RF1 WB1 t4 t3|WB1 w3 t4|WB1 h4 w3
GB1 w0 LC1|GB1 LC1 LI1|w0 LS1 LC1|w0 h2 LS1|w0 w1a h2|w1a w1b h2|w1b w2a h3 h2|w2a w2b h3|w2b w3 h4 h3
h2 h3 d2 d1|h3 h4 d3 d2|d1 d2 d3 f1 r6|h2 d1 r5|r5 d1 r6|h2 r5 r4|h2 r4 r3|h2 r3 LS1|LS1 r3 r2|LS1 r2 LS2
h4 f2 d3|d3 f2 f1|h4 f3 f2|h4 P1 f4 f3|P1 f5 f4|P1 P4 f5
WB1 h4 HE|HE h4 P1|HE P1 HM1|HM1 P1 PT|HM1 PT P2|r6 f1 f0 r7'''
BONNET = 'WB0 WBm HC|WBm HE HC|WBm WB1 HE|HC HE HM1 HM0|HM0 HM1 P2 HL'
TAILGATE = 'GB0 GB1 LI1 LT0|LT0 LTi LM LM0|LM0 LM LBi LB0|LB0 LI2 B2 B0'
LID_LAMP = 'LTi LI1 LI2 LBi|LTi LBi LM'
REAR_WINDOW = 'RB0 RB1 GB1 GB0'
BUMPER_FRONT = '''G1 G0 K0 K1|P3 G1 K1|P3 K1 KM PL|PL KM KA P4|K0 K1 Q1 Q0|K1 Ni Q1|K1 KM Ni|KM KA No Ni|Q1 Ni Nj Q2|Q2 Nj Z1|Nj Nb Z2 Z1|Nb f7 Z2
P4 KA f5|KA No f6 f5|No Nb f7 f6'''
INTAKE = 'Q0 Q1 Q2 Q3|No Nb Nj Ni'  # and the corner fins: they come away with the bumper
LIP = 'Q3 Q2 Z1 Z0'
BUMPER_REAR = 'B0 B2 C1 C0|B2 LI2 C1|LI2 LC2 C2 C1|LC2 LS2 C2|LS2 r2 C2|C0 C1 E1 E0|C1 C2 E2 E1|C2 r2 r1 E2|E2 r1 r0 F2|E1 E2 F2 F1'
INSERT = 'E0 E1 F1 F0'
GLASS = 'RF0 RF1 WBm WB0|RF1 WB1 WBm|w0 w1a t1a t0|w1b w2a t2a t1b|w2b w3 t4 t3 tx t2b'
PILLARS = 'w1a w1b t1b t1a|w2a w2b t2b t2a'
GRILLE = 'HL P2 P3|HL P3 G1 G0'
HEADLIGHT = 'P2 PT PL P3|PT P1 P4 PL'
TAIL_LAMP = 'LI1 LC1 LC2 LI2|LC1 LS1 LS2 LC2'
FLOOR = 'Z0 Z1 Z2 f7|F0 F1 F2 r0'


def draw(px, line, grid):
    SIDE, TOP, FRONT, REAR = views()
    gap = .42
    side = lambda *yz: [(0, y, z) for y, z in yz]
    line(SIDE, side((.80, 1.030), (.87, .80), (.83, .310), (-.76, .310), (-.94, .554), (-1.148, .827), (-1.218, 1.03), (-1.19, 1.125)), 1.8, gap)  # doors
    line(SIDE, side((-.200, 1.075), (-.174, .310)), 1.8, gap)
    line(SIDE, side((P['P4'][1], .700), (1.6545, .575)), 1.8, .5)  # top of the bumpers
    line(SIDE, side((P['LS2'][1], .862), (-1.6545, .575)), 1.8, .5)
    for s in (1, -1):
        line(TOP, [(s * P[k][0], P[k][1], 0) for k in ('WB1', 'HE', 'HM1', 'P2')], 3, .45)  # bonnet: the line straddles the real edge
        line(REAR, [(s * P[k][0], 0, P[k][2]) for k in ('GB1', 'LI1', 'LI2', 'B2', 'B0')], 3, gap)  # tailgate
        line(TOP, [(s * .40, -1.40, 0), (s * .40, .15, 0)], 1.6, .78)  # pressings in the roof


def cabin(p):
    """What the open tailgate shows: the load floor, the backs of the rear seats, and the trim up both sides to the roof."""
    rb0, rb1, gb1, li1, li2, b2, b0 = (tuple(V[k]) for k in ('RB0', 'RB1', 'GB1', 'LI1', 'LI2', 'B2', 'B0'))
    top, bar, sill, waist, back = (.50, -1.12, 1.40), (.545, -1.05, .66), (.52, -2.04, .67), (.585, -1.92, 1.0), (0, -2.06, .67)
    mid = Vector((0, -1.60, 1.0))
    tub(p, [(rb0, rb1, top, (0, -1.12, 1.44)), (rb1, waist, bar, top), (rb1, gb1, waist), (gb1, li1, waist), (li1, li2, waist), (li2, b2, sill), (li2, sill, waist), (waist, sill, bar), (b2, sill, back, b0)], 'carpet', mid)
    p.face([bar, sill, back, (-sill[0], *sill[1:]), (-bar[0], *bar[1:])], 'bay', centre=mid, inward=True)
    p.face([(-bar[0], *bar[1:]), bar, top, (-top[0], *top[1:])], 'carpet', centre=mid, inward=True)
    for x in (-.28, .28):  # rear seats
        p.box((x - .25, x + .25), (-1.24, -1.07), (.665, 1.10), 'cover', (.96, .7), 'bf')
        p.box((x - .11, x + .11), (-1.22, -1.12), (1.12, 1.27), 'cover', (.9, .7), 'bf')
    p.box((-.40, .40), (-1.88, -1.52), (.66, .685), 'plastic', skip='b')  # the hatch over the charging cable


def motor(p):
    """An electric drive: motor and reduction gear low down, the inverter over them under a plastic cover, a junction box ahead, orange cables between."""
    p.pipe([(-.12, 1.44, .41), (.34, 1.44, .41)], .155, 'steel', 8, True)
    p.box((-.40, -.12), (1.29, 1.62), (.25, .55), 'alloy', (.85, .85), 'b')  # reduction gear
    p.box((-.40, .38), (1.25, 1.63), (.57, .70), 'alloy')  # inverter
    p.box((-.17, .36), (1.27, 1.61), (.70, .765), 'cover', (.92, .86), 'b')
    p.face([(.00, 1.40, .768), (.19, 1.40, .768), (.19, 1.48, .768), (.00, 1.48, .768)], 'steel')  # blank name plate
    p.box((-.42, -.04), (1.73, 1.91), (.42, .66), 'plastic', (.92, .85), 'b')  # junction box
    p.box((-.36, -.10), (1.76, 1.87), (.66, .675), 'steel', skip='b')
    for x in (-.33, -.24, -.15): p.pipe([(x, 1.60, .66), (x, 1.69, .70), (x, 1.77, .67)], .016, 'orange')
    for x in (.08, .18, .28): p.pipe([(x, 1.62, .62), (x, 1.68, .58), (x, 1.58, .44)], .016, 'orange')
    p.pipe([(-.40, 1.36, .64), (-.475, 1.28, .60), (-.475, 1.06, .48)], .018, 'orange')  # back to the battery


def charger(p):
    """The one small extra box."""
    p.box((.03, .27), (1.74, 1.90), (.46, .62), 'alloy', (.94, .9), 'b')
    p.pipe([(-.05, 1.82, .57), (.05, 1.82, .57)], .016, 'orange')


def beneath(p):
    """A flat battery case between the axles in place of an exhaust and tank."""
    p.box((-.54, .54), (-.92, .90), (.236, .216), 'steel', (.95, .97), 'b')
    for y in (-.46, 0, .46): p.box((-.50, .50), (y - .025, y + .025), (.216, .209), 'iron', (.98, .6), 'b')
    for s in (1, -1):
        p.box((.70 * s - .05, .70 * s + .05), (-.90, .90), (.236, .210), 'plastic', (.7, .97), 'b')  # sill rails
        for y in (AXLE, -AXLE):  # wishbones out to the hubs
            p.face([(s * .22, y + .17, .205), (s * .22, y + .06, .205), (s * .67, y - .03, .232), (s * .67, y + .05, .232)], 'steel')
            p.face([(s * .22, y - .20, .205), (s * .22, y - .11, .205), (s * .67, y + .03, .233), (s * .67, y - .05, .233)], 'steel')
    p.box((-.46, .46), (1.02, 1.13), (.236, .195), 'iron', (.9, .6), 'b')  # subframe
    p.box((-.50, .50), (-1.38, -1.25), (.236, .195), 'iron', (.9, .6), 'b')  # rear crossmember
    p.box((-.36, .34), (1.22, 1.54), (.236, .185), 'alloy', (.85, .8), 'b')  # foot of the drive unit


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    use(P, ARCH, AXLE, (TYRE_R, .215), scale=200, middle=.66, tall=1.58, half=.93, longest=2.42, top=330, ends=714, rim_x=(.886, .903))
    for k, x in (('f5', .894), ('f6', .888), ('f7', .872), ('r2', .896), ('r1', .892), ('r0', .876)): V[k].x = x  # the ends draw in past the wheels
    atlas = sheet('ng5_atlas', draw)
    paint = material('Body', 'F2F4F7', .42, image=atlas)
    trim = material('Trim', '2B2F36', .7, image=atlas)
    glass = material('Glass', '18232B', .16)
    rim = material('Wheels', 'A8ADB2', .5)
    rubber = material('Tyres', '17191D', .9)
    mech = material('Mechanical', 'FFFFFF', .6, image=atlas)
    number = material('Plate', 'FFFFFF', .5, image=plate_image('STR 4175 R'))
    red, lamp_red = material('Taillights', 'D7262E', .4, glow=.8), material('TaillightHousing', '7A1418', .45)
    white, lamp_dark = material('Headlights', 'F2F4F7', .3, glow=.8), material('HeadlightHousing', '22262C', .5)

    root = bpy.data.objects.new('NG5', None)
    bpy.context.collection.objects.link(root)
    parts = []

    def part(name, origin=(0, 0, 0), parent=None):
        parts.append(Part(name, origin, parent))
        return parts[-1]

    body = part('Body'); body.named(BODY, paint)
    bonnet = part('Bonnet', (0, V['WB1'].y, V['WB1'].z)); bonnet.named(BONNET, paint)
    # The tailgate hinges at the back of the roof and takes the rear window, the spoiler and the inner ends of the lamps with it: turn about X, - to open.
    lid = part('Boot_Lid', (0, V['RB1'].y, V['RB1'].z)); lid.named(TAILGATE, paint); lid.named(LID_LAMP, lamp_red); lid.named(REAR_WINDOW, glass)
    front = part('Bumper_Front'); front.named(BUMPER_FRONT, paint); front.named(INTAKE, trim); front.named(LIP, 'iron')
    rear = part('Bumper_Rear'); rear.named(BUMPER_REAR, paint); rear.named(INSERT, trim)
    nose = part('Trim'); nose.named(GRILLE, trim); nose.named(PILLARS, trim)
    heads = part('Lights_Front'); heads.named(HEADLIGHT, lamp_dark)
    tails = part('Lights_Rear'); tails.named(TAIL_LAMP, lamp_red)
    glazing = part('Glass'); glazing.named(GLASS, glass)
    for p in (bonnet, lid, front, rear, nose): halved(p)
    skin = cast(*parts)
    bonnet.lined(); lid.lined()

    # The blank oval on the closed grille, and its slats.
    nose.face(oval(0, 2.268, .705, .074, .086, 10, -.146), 'alloy', centre=Vector((0, 1.5, .7)))
    for z, xs in ((.755, (0, .098, .186, .465)), (.708, (0, .194, .369, .505)), (.660, (0, .292, .535))): strip(nose, skin, 'front', xs, (z + .006, z - .006), 'steel')  # they bend at its folds
    strip(lid, skin, 'rear', (0, .385), (.942, .922), 'plastic')  # the dark handle bar between the tail lamps
    # Corners of the rear bumper: a red reflector in a dark wedge.
    lay(rear, skin, 'rear', [(.655, .520), (.800, .590), (.838, .415), (.790, .425)], trim, .010)
    lay(rear, skin, 'rear', [(.690, .517), (.790, .545), (.822, .428), (.792, .436)], lamp_red, .016)

    for tag, owner, y, z, lean, s in (('Front', front, 2.2755, .515, .003, 1), ('Rear', lid, -2.211, .838, .001, -1)):
        q = part(f'Plate_{tag}', (0, y, z), owner)  # its texture fills the face, so the game's own plate drawing can replace it
        w, h, c = .26, .0585, Vector((0, y - s * .1, z))
        at = lambda x, up, d: (-x * s, y + s * d + lean * up, z + up * h)  # x runs left to right as read
        f = [at(-w, -1, .012), at(w, -1, .012), at(w, 1, .012), at(-w, 1, .012)]
        b = [at(-w, -1, -.03), at(w, -1, -.03), at(w, 1, -.03), at(-w, 1, -.03)]
        q.face(f[::-1] if s > 0 else f, number, centre=c, uvs=[(0, 1), (1, 1), (1, 0), (0, 0)] if s > 0 else [(0, 0), (1, 0), (1, 1), (0, 1)])
        for i in range(4): q.face([f[i], f[(i + 1) % 4], b[(i + 1) % 4], b[i]], 'plastic', centre=Vector((0, y, z)))

    for y, z in ((-.967, .938), (-.007, .905)):  # door handles: a ridge standing off the door
        x = skin((3, y, z), (-1, 0, 0)).x
        a, b = (x - .004, y - .11, z), (x - .004, y + .11, z - .006)
        r0, r1 = (x + .018, y - .08, z + .004), (x + .018, y + .08, z - .002)
        up, dn = .026, .022
        for pts in ([(a[0], a[1], a[2] + up), (b[0], b[1], b[2] + up), r1, r0], [(a[0], a[1], a[2] - dn), (b[0], b[1], b[2] - dn), r1, r0],
                    [(a[0], a[1], a[2] + up), (a[0], a[1], a[2] - dn), r0], [(b[0], b[1], b[2] + up), (b[0], b[1], b[2] - dn), r1]):
            both(nose, pts, paint)

    # The aerial, at the back of the roof and clear of a taxi sign.
    foot, tip, c = [(0, -1.29, 1.484), (.024, -1.45, 1.472), (-.024, -1.45, 1.472)], (0, -1.500, 1.548), Vector((0, -1.40, 1.485))
    for i in range(3): nose.face([foot[i], foot[(i + 1) % 3], tip], 'plastic', centre=c)

    for s in (1, -1): nose.pipe([(s * .490, .17, 1.446), (s * .500, -.03, 1.528), (s * .505, -.45, 1.541), (s * .503, -1.10, 1.527), (s * .495, -1.42, 1.452)], .021, 'alloy')  # roof rails

    # Spoiler: a wedge over the top of the rear window that lifts with the tailgate, with the high brake lamp in its edge.
    rb0, rb1, e0, e1 = V['RB0'] + Vector((0, 0, .004)), V['RB1'] + Vector((0, 0, .004)), Vector((0, -1.860, 1.424)), Vector((.590, -1.800, 1.398))
    drop, c = Vector((0, .035, -.036)), Vector((0, -1.68, 1.42))
    b0, b1 = (V[a].lerp(V[b], .26) + Vector((0, .006, -.008)) for a, b in (('RB0', 'GB0'), ('RB1', 'GB1')))
    lamp = [e0.lerp(e1, u) + drop * w + Vector((0, -.006, -.003)) for u, w in ((0, .2), (.22, .2), (.22, .85), (0, .85))]; both_sides(lid, lamp, red, c)
    both_sides(lid, [rb0, rb1, e1, e0], paint, c); both_sides(lid, [e0, e1, e1 + drop, e0 + drop], paint, c)
    both_sides(lid, [e0 + drop, e1 + drop, b1, b0], trim, c); both_sides(lid, [rb1, e1, e1 + drop, b1], paint, c)

    # Lamps: bright reflectors and an amber outer corner in a dark frame; at the back red over clear in a dark red frame.
    inset(heads, 'P2 PT PL P3', (.05, 1, .09, .33), white); inset(heads, 'PT P1 P4 PL', (0, .94, .09, .33), white)  # the line of light along the top
    inset(heads, 'PT P1 P4 PL', (.76, .94, .33, .90), white); inset(heads, 'PT P1 P4 PL', (.22, .56, .46, .88), 'tank')  # its outer end, and the projector
    inset(heads, 'P2 PT PL P3', (.18, .86, .62, .84), white)
    inset(tails, 'LI1 LC1 LC2 LI2', (.03, 1, .10, .42), red); inset(tails, 'LI1 LC1 LC2 LI2', (.03, 1, .64, .90), red)
    inset(tails, 'LC1 LS1 LS2 LC2', (0, .62, .10, .42), red); inset(tails, 'LC1 LS1 LS2 LC2', (0, .62, .64, .90), red); inset(tails, 'LC1 LS1 LS2 LC2', (.32, .62, .42, .64), red)
    inset(lid, 'LTi LI1 LI2 LBi', (.0, .97, .10, .46), red); inset(lid, 'LTi LI1 LI2 LBi', (.10, .97, .58, .90), 'tank')
    both(lid, on('LTi LBi LM', (.87, .10, .03), (.52, .45, .03), (.12, .09, .79), lift=.006), red)  # its inner tip

    under = part('Underside')
    for a, axle in (('f', AXLE), ('r', -AXLE)):
        for names in lowpoly.WELLS.split('|'):
            if names[0] == a:
                for s in (1, -1): under.face([(V[k].x * s, V[k].y, V[k].z) for k in names.split()], 'well', centre=Vector((s * .8, axle, .35)), inward=True)
    for names, owner in zip(FLOOR.split('|'), (front, rear)):  # nose and tail, each one face across the car, leaving with its bumper
        half = [V[k] for k in names.split()]
        owner.face(half + [(-p.x, p.y, p.z) for p in half[:0:-1]], 'floor')
    flat = lambda x, y0, y1: under.face([(-x, y0, .235), (x, y0, .235), (x, y1, .235), (-x, y1, .235)], 'floor')
    flat(.886, V['r7'].y, V['f0'].y); flat(.56, V['f0'].y, V['f7'].y); flat(.56, V['r0'].y, V['r7'].y)

    beneath(part('Underside_Detail'))
    for name, make in (('Engine_Bay', lowpoly.engine_bay), ('Engine', motor), ('Engine_Hybrid', charger)):
        p = part(name); p.move = Vector((0, -.03, .015)); make(p)
        if name == 'Engine_Bay': p.faces = [q for q in p.faces if not (len(q[0]) == 6 and q[1] == 'steel')]  # no suspension towers: they would stand through the wings
    cabin(part('Boot_Bay'))
    for name, end in (('Behind_Front', 1), ('Behind_Rear', -1)):
        p = part(name); lowpoly.behind(p, end, nose=(1.74, 2.00, .50, .635), tail=(1.74, 2.10, .58, .57))
        for pts, _, _ in p.faces:
            for q in pts:
                if abs(abs(q.y) - 1.74) < 1e-5 and q.z > .55: q.z = .735 if end > 0 else .885  # up behind the lamps, so nothing shows through under them
                if end > 0 and q.z > .72 and abs(q.x) < .57: q.x = math.copysign(.575, q.x)  # clear of the bay's wall
                q.x = max(-.84, min(.84, q.x)) if q.z < .7 else max(-.825, min(.825, q.x))
                if end > 0 and q.z > .72 and abs(q.x) > .8: q.y = 1.68  # behind the lamp's outer corner
        for pts, _, _ in p.faces[-6:]:  # the crash beam, narrowed to clear the corners of the bumper
            for q in pts: q.x *= .86
        # A shelf just inside the lower edge of each lamp, down to that structure, so nothing shows through from below.
        names, inner = (('G1', 'P3', 'PL', 'P4'), [(.825, 1.68, .735), (.575, 1.74, .735), (.50, 2.00, .635), (.335, 2.00, .635)]) if end > 0 else (('LI2', 'LC2', 'LS2'), [(.825, -1.74, .885), (.58, -1.74, .885)])
        edge = [V[k] + Vector((-.006, -end * .014, .005)) for k in names] + [Vector(q) for q in inner]
        if end > 0: edge = edge[-2:] + edge[:-2]  # a fan from the corner of the structure
        for i in range(1, len(edge) - 1): both_sides(p, [edge[0], edge[i], edge[i + 1]], 'well', Vector((.65, end * 1.9, 1.2)))
        # From the outer edge of the closing panel out to the skin of the wing, and the shelf on out to it.
        tip, foot, low = V['P4' if end > 0 else 'LS2'], V['f5' if end > 0 else 'r2'], Vector((.815, end * 1.735, .560))
        edge = foot.lerp(tip, (1.735 - abs(foot.y)) / (abs(tip.y) - abs(foot.y))) - Vector((.002, 0, 0))
        far, near = (Vector((x, end * (1.675 if end > 0 else 1.735), .735 if end > 0 else .885)) for x in ((.866, .795) if end > 0 else (.873, .795)))
        for pts in ([low, foot, edge], [low, edge, near], [edge, far, near]): both_sides(p, pts, 'well', Vector((.85, end * .8, .70)))
        both_sides(p, [tip - Vector((.004, 0, -.004)), far, near], 'well', Vector((.85, end * 1.74, 1.3)))

    # The underside of the load floor's lip, seen once the rear bumper is off, and the gap between that lip and the structure behind the bumper.
    li2, b2, b0 = (V[k] - Vector((0, 0, .006)) for k in ('LI2', 'B2', 'B0'))
    sill, back, waist, c = Vector((.52, -2.04, .664)), Vector((0, -2.06, .664)), Vector((.591, -1.92, .994)), Vector((0, -1.60, 1.0))
    for pts in ([li2, b2, sill], [li2, sill, waist], [b2, sill, back, b0], [waist, sill, Vector((.551, -1.05, .654))]): both_sides(p, pts, 'well', c)
    corner = Vector((.58, -2.10, .57))
    for pts in ([corner, Vector((.58, -1.74, .885)), Vector((.586, -1.74, .895)), waist], [corner, waist, sill], [corner, sill, back, Vector((0, -2.10, .57))]): both_sides(p, pts, 'well', Vector((0, -1.8, .30)))

    for tag, s in (('R', 1), ('L', -1)):  # the game puts its own mirrors, with a picture in them, where these are
        up = Vector((s * -.030, -.09, .105))
        m = part(f'Mirror_{tag}', Vector((s * .85, .74, .93)) + up); m.move = up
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
        parts.append(wheel(f'Wheel_{tag}', x * TRACK_HALF, y * AXLE, (rubber, rim), 5))

    save('NG5', parts, root, mech, HERE)


def inset(part, quad, box, mat, lift=.006):
    """A bright shape on a four-cornered lamp. quad: its corners, inner top first, then along the top; box: from and to along it, from and to down it."""
    a, b, c, d = (V[k] for k in quad.split())
    n = (b - a).cross(d - a).normalized()
    if n.dot(a - spine(a)) < 0: n = -n
    u0, u1, v0, v1 = box
    both(part, [(a.lerp(b, u)).lerp(d.lerp(c, u), v) + n * lift for u, v in ((u0, v0), (u1, v0), (u1, v1), (u0, v1))], mat)


def halved(part):
    """Cuts four-cornered faces along the shorter diagonal: both sides of the car, a panel and its lining then fold along the same line."""
    out = []
    for pts, mat, uvs in part.faces:
        if len(pts) != 4: out.append((pts, mat, uvs)); continue
        a, b, c, d = pts if (pts[0] - pts[2]).length < (pts[1] - pts[3]).length else pts[1:] + pts[:1]
        out += [([a, b, c], mat, None), ([a, c, d], mat, None)]
    part.faces = out


def strip(part, skin, side, xs, zs, mat, lift=.006):
    """A thin bar laid along the skin from the middle outward, bending at each x."""
    for a, b in zip(xs, xs[1:]): lay(part, skin, side, [(a, zs[0]), (b, zs[0]), (b, zs[1]), (a, zs[1])], mat, lift)


def both_sides(p, pts, mat, centre, inward=False):
    """A face and its mirror image, each turned away from (or, inward, towards) a centre on its own side."""
    for s in (1, -1): p.face([(q[0] * s, q[1], q[2]) for q in pts], mat, centre=Vector((centre.x * s, centre.y, centre.z)), inward=inward)


main()

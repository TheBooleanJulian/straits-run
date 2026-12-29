"""Builds the low-poly BYD e6 look-alike and writes esix.blend and esix.glb next to this file.

    blender --background --factory-startup --python models/esix/build_esix.py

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

# 4.56 m long, 1.82 m wide, 1.63 m tall, 2.83 m between the axles. Measured off the sheet's side view against the wheelbase; its overhangs are drawn
# 1.5% short of the stated length and its height 4% over, so both are scaled to the printed size.
AXLE, TYRE_R, TRACK_HALF = 1.415, .345, .785

# ---------------------------------------------------------------- points (right-hand side)
P = {
    # roof, front to back: 0 = centre line, 1 = edge
    'RF0': (0, .42, 1.520), 'RF1': (.600, .36, 1.500), 'RN0': (0, -.02, 1.592), 'RN1': (.628, -.02, 1.566), 'RM0': (0, -.60, 1.630), 'RM1': (.640, -.60, 1.603),
    'RR0': (0, -1.20, 1.624), 'RR1': (.640, -1.20, 1.594), 'RB0': (0, -1.72, 1.592), 'RB1': (.628, -1.72, 1.560),
    # windscreen base and rear window base
    'WB0': (0, 1.385, 1.120), 'WBm': (.42, 1.345, 1.118), 'WB1': (.735, 1.23, 1.108), 'GB0': (0, -2.180, 1.140), 'GB1': (.690, -2.105, 1.145),
    # side windows: w = bottom, t = top; a/b either side of the door pillars, d = front of the dark rear pillar, q = the small quarter window
    'w0': (.785, -2.020, 1.147), 'w0d': (.802, -1.770, 1.147), 'w1a': (.812, -1.238, 1.147), 'w1b': (.812, -1.040, 1.141), 'w2a': (.814, -.290, 1.114), 'w2b': (.814, -.095, 1.107),
    'wq': (.808, .80, 1.080), 'w3': (.792, 1.17, 1.067),
    't0': (.690, -1.74, 1.508), 't0d': (.696, -1.55, 1.522), 't1a': (.698, -1.09, 1.552), 't1b': (.698, -.97, 1.556), 't2a': (.698, -.303, 1.562), 't2b': (.698, -.20, 1.557),
    'tx': (.700, .06, 1.536), 't3': (.704, .30, 1.475), 't4': (.746, .66, 1.336),
    # shoulder and the crease low on the doors
    'h2': (.880, -1.40, 1.050), 'h3': (.888, -.17, 1.005), 'h4': (.872, 1.05, .950), 'd1': (.910, -.985, .523), 'd2': (.910, -.17, .523), 'd3': (.910, .985, .523),
    # bonnet
    'HC': (0, 1.62, 1.075), 'HE': (.705, 1.55, 1.030), 'HM0': (0, 1.86, 1.012), 'HM1': (.620, 1.83, .962), 'HL': (0, 2.195, .864),
    # headlight: inner end P2 P3, middle PT PL, outer end P1 P4 (PL and P4 are put in plane below)
    'P1': (.828, 1.84, .914), 'P2': (.505, 2.105, .860), 'P3': (.445, 2.185, .716), 'PT': (.703, 1.965, .888), 'PL': (.695, 0, .728), 'P4': (.850, 0, .744),
    # nose: grille foot G, crease K, lower intake Q, fog lamp pocket N, lip Z
    'G0': (0, 2.272, .651), 'G1': (.335, 2.235, .651), 'K0': (0, 2.307, .590), 'K1': (.36, 2.262, .590), 'KM': (.680, 2.085, .595), 'KA': (.864, 1.935, .600),
    'Q0': (0, 2.285, .485), 'Q1': (.355, 2.245, .485), 'Q2': (.410, 2.225, .350), 'Q3': (0, 2.283, .350),
    'Ni': (.520, 2.150, .497), 'No': (.812, 1.988, .505), 'Nb': (.790, 1.990, .372), 'Nj': (.568, 2.105, .366),
    'Z0': (0, 2.280, .290), 'Z1': (.60, 2.100, .285), 'Z2': (.850, 1.930, .262),
    # tail: tailgate edge GB1 LI1 LI2 B2; the lamp runs from there round the corner C to the side S (LC2 and LS2 are put in plane below)
    'LT0': (0, -2.212, 1.067), 'LI1': (.655, -2.160, 1.067), 'LC1': (.800, -2.085, 1.067), 'LS1': (.850, -1.965, 1.067),
    'LB0': (0, -2.236, .781), 'LI2': (.655, -2.188, .781), 'LC2': (.835, 0, .781), 'LS2': (.866, 0, .781), 'B0': (0, -2.236, .655), 'B2': (.610, -2.198, .655),
    # bumper: crease C, top of the dark insert E, foot F
    'C0': (0, -2.253, .620), 'C1': (.620, -2.222, .620), 'C2': (.862, -2.125, .680),
    'E0': (0, -2.250, .395), 'E1': (.625, -2.215, .395), 'E2': (.876, -2.105, .400), 'F0': (0, -2.195, .278), 'F1': (.685, -2.150, .276), 'F2': (.862, -2.050, .268),
}


def level(a, b, c, d):
    """Moves point d along the car until it lies in the plane of a, b and c."""
    p, n = Vector(P[a]), (Vector(P[b]) - Vector(P[a])).cross(Vector(P[c]) - Vector(P[a]))
    x, _, z = P[d]
    P[d] = (x, p.y - (n.x * (x - p.x) + n.z * (z - p.z)) / n.y, z)


level('P3', 'P2', 'PT', 'PL'); level('PL', 'PT', 'P1', 'P4'); level('LI1', 'LC1', 'LI2', 'LC2'); level('LC1', 'LS1', 'LC2', 'LS2')
ARCH = [(-.440, .235), (-.430, .315), (-.355, .590), (-.155, .754), (.155, .754), (.355, .590), (.430, .315), (.440, .235)]

BODY = '''RF0 RF1 RN1 RN0|RN0 RN1 RM1 RM0|RM0 RM1 RR1 RR0|RR0 RR1 RB1 RB0
RN1 RF1 t3|RN1 t3 tx|RN1 tx t2b|RN1 t2b RM1|RM1 t2b t2a|RM1 t2a t1b RR1|RR1 t1b t1a|RR1 t1a t0d|RR1 t0d t0 RB1|RF1 WB1 t4 t3|WB1 w3 t4|WB1 h4 w3
GB1 w0 LC1|GB1 LC1 LI1|w0 LS1 LC1|w0 h2 LS1|w0 w0d h2|w0d w1a h2|w1a w1b h2|w1b w2a h3 h2|w2a w2b h3|w2b wq w3 h4 h3
h2 h3 d2 d1|h3 h4 d3 d2|d1 d2 d3 f1 r6|h2 d1 r5|r5 d1 r6|h2 r5 r4|h2 r4 r3|h2 r3 LS1|LS1 r3 r2|LS1 r2 LS2
h4 f2 d3|d3 f2 f1|h4 f3 f2|h4 P1 f4 f3|P1 f5 f4|P1 P4 f5
WB1 h4 HE|HE h4 P1|HE P1 HM1|HM1 P1 PT|HM1 PT P2'''
SILL = 'r6 f1 f0 r7'
BONNET = 'WB0 WBm HC|WBm HE HC|WBm WB1 HE|HC HE HM1 HM0|HM0 HM1 P2 HL'
TAILGATE = 'GB0 GB1 LI1 LT0|LT0 LI1 LI2 LB0|LB0 LI2 B2 B0'
REAR_WINDOW = 'RB0 RB1 GB1 GB0'
BUMPER_FRONT = """G1 G0 K0 K1|P3 G1 K1|P3 K1 KM PL|PL KM KA P4|K0 K1 Q1 Q0|K1 Ni Q1|K1 KM Ni|KM KA No Ni|Q1 Ni Nj Q2|Q3 Q2 Z1 Z0|Q2 Nj Z1|Nj Nb Z2 Z1|Nb f7 Z2
P4 KA f5|KA No f6 f5|No Nb f7 f6"""
INTAKE = 'Q0 Q1 Q2 Q3|No Nb Nj Ni'  # and the fog lamp pockets: they come away with the bumper
BUMPER_REAR = 'B0 B2 C1 C0|B2 LI2 C1|LI2 LC2 C2 C1|LC2 LS2 C2|LS2 r2 C2|C0 C1 E1 E0|C1 C2 E2 E1|C2 r2 r1 E2|E2 r1 r0 F2|E1 E2 F2 F1'
INSERT = 'E0 E1 F1 F0'
GLASS = 'RF0 RF1 WBm WB0|RF1 WB1 WBm|w0d w1a t1a t0d|w1b w2a t2a t1b|w2b wq t4 t3 tx t2b|wq w3 t4'
PILLARS = 'w1a w1b t1b t1a|w2a w2b t2b t2a|w0 w0d t0d t0'
CORNER = 'RB1 GB1 w0 t0'  # dark like the glass, so the rear window seems to wrap round
GRILLE = 'HL P2 P3|HL P3 G1 G0'
HEADLIGHT = 'P2 PT PL P3|PT P1 P4 PL'
TAIL_LAMP = 'LI1 LC1 LC2 LI2|LC1 LS1 LS2 LC2'
FLOOR = 'Z0 Z1 Z2 f7|F0 F1 F2 r0'


def draw(px, line, grid):
    SIDE, TOP, FRONT, REAR = views()
    gap = .42
    side = lambda *yz: [(0, y, z) for y, z in yz]
    line(SIDE, side((.86, 1.075), (.905, .95), (.905, .52), (.880, .32)), 1.8, gap)  # doors
    line(SIDE, side((-.190, 1.108), (-.170, .90), (-.150, .32)), 1.8, gap)
    line(SIDE, side((-1.215, 1.145), (-1.235, .95), (-1.235, .75)), 1.8, gap)
    line(SIDE, side((-.98, .523), (.98, .523)), 1.8, .72)  # crease low on the doors
    line(SIDE, side((P['P4'][1], .744), (1.775, .592)), 1.8, .5)  # top of the bumpers
    line(SIDE, side((P['LS2'][1], .781), (-1.775, .592)), 1.8, .5)
    for s in (1, -1):
        line(TOP, [(s * P[k][0], P[k][1], 0) for k in ('WB1', 'HE', 'HM1', 'P2')], 3, .45)  # bonnet: the line straddles the real edge
        line(REAR, [(s * P[k][0], 0, P[k][2]) for k in ('GB1', 'LI1', 'LI2', 'B2', 'B0')], 3, gap)  # tailgate
        line(REAR, [(0, 0, .965), (s * .345, 0, .965), (s * .300, 0, .750), (0, 0, .750)], 2.5, .66)  # plate recess
        line(TOP, [(s * .33, -1.66, 0), (s * .33, .20, 0)], 1.6, .74)  # pressings in the roof
        for x, z in ((.350, .690), (.415, .735), (.445, .780), (.465, .825)): line(FRONT, [(0, 0, z), (s * x, 0, z)], 3, .5)  # grille slats
        for x, z in ((.375, .385), (.360, .418), (.347, .450)): line(FRONT, [(0, 0, z), (s * x, 0, z)], 3, .5)
    line(TOP, [(0, -1.40, 0), (0, .20, 0)], 1.6, .74)


def cabin(p):
    """What the open tailgate shows: the load floor, the backs of the rear seats, and the trim up both sides to the roof."""
    rb0, rb1, gb1, li1, li2, b2, b0 = (tuple(V[k]) for k in ('RB0', 'RB1', 'GB1', 'LI1', 'LI2', 'B2', 'B0'))
    top, bar, sill, waist, back = (.56, -1.25, 1.51), (.545, -1.18, .72), (.52, -2.05, .61), (.60, -1.93, 1.04), (0, -2.07, .61)
    mid = Vector((0, -1.70, 1.0))
    tub(p, [(rb0, rb1, top, (0, -1.25, 1.54)), (rb1, waist, bar, top), (rb1, gb1, waist), (gb1, li1, waist), (li1, li2, waist), (li2, b2, sill), (li2, sill, waist), (waist, sill, bar), (b2, sill, back, b0)], 'carpet', mid)
    p.face([bar, sill, back, (-sill[0], *sill[1:]), (-bar[0], *bar[1:])], 'bay', centre=mid, inward=True)
    p.face([(-bar[0], *bar[1:]), bar, top, (-top[0], *top[1:])], 'carpet', centre=mid, inward=True)
    for x in (-.28, .28):  # rear seats
        p.box((x - .25, x + .25), (-1.38, -1.20), (.70, 1.20), 'cover', (.96, .7), 'bf')
        p.box((x - .11, x + .11), (-1.36, -1.25), (1.22, 1.38), 'cover', (.9, .7), 'bf')
    p.box((-.40, .40), (-1.94, -1.58), (.62, .692), 'plastic', skip='b')  # the hatch over the charging cable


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
    p.box((-.50, .50), (-1.46, -1.33), (.236, .195), 'iron', (.9, .6), 'b')  # rear crossmember
    p.box((-.36, .34), (1.30, 1.62), (.236, .185), 'alloy', (.85, .8), 'b')  # foot of the drive unit


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    use(P, ARCH, AXLE, (TYRE_R, .215), scale=200, middle=.70, tall=1.66, half=.93, longest=2.42, top=344, ends=718, rim_x=(.886, .903))
    for k, x in (('f5', .896), ('f6', .888), ('f7', .872), ('r2', .900), ('r1', .894), ('r0', .878)): V[k].x = x  # the ends draw in past the wheels
    atlas = sheet('esix_atlas', draw)
    paint = material('Body', 'F2F4F7', .42, image=atlas)
    trim = material('Trim', '2B2F36', .7, image=atlas)
    glass = material('Glass', '18232B', .16)
    rim = material('Wheels', 'A8ADB2', .5)
    rubber = material('Tyres', '17191D', .9)
    mech = material('Mechanical', 'FFFFFF', .6, image=atlas)
    number = material('Plate', 'FFFFFF', .5, image=plate_image('STR 4175 R'))
    red, lamp_red = material('Taillights', 'D7262E', .4, glow=.8), material('TaillightHousing', '7A1418', .45)
    white, lamp_dark = material('Headlights', 'F2F4F7', .3, glow=.8), material('HeadlightHousing', '22262C', .5)

    root = bpy.data.objects.new('Esix', None)
    bpy.context.collection.objects.link(root)
    parts = []

    def part(name, origin=(0, 0, 0), parent=None):
        parts.append(Part(name, origin, parent))
        return parts[-1]

    body = part('Body'); body.named(BODY, paint)
    bonnet = part('Bonnet', (0, V['WB1'].y, V['WB1'].z)); bonnet.named(BONNET, paint)
    # The tailgate hinges at the back of the roof and takes the rear window and spoiler with it: turn about X, - to open. The lamps stay on the body.
    lid = part('Boot_Lid', (0, V['RB1'].y, V['RB1'].z)); lid.named(TAILGATE, paint); lid.named(REAR_WINDOW, glass)
    front = part('Bumper_Front'); front.named(BUMPER_FRONT, paint); front.named(INTAKE, trim)
    rear = part('Bumper_Rear'); rear.named(BUMPER_REAR, paint); rear.named(INSERT, trim)
    nose = part('Trim'); nose.named(GRILLE, trim); nose.named(PILLARS, trim); nose.named(SILL, trim)
    heads = part('Lights_Front'); heads.named(HEADLIGHT, lamp_dark)
    tails = part('Lights_Rear'); tails.named(TAIL_LAMP, lamp_red)
    glazing = part('Glass'); glazing.named(GLASS, glass); glazing.named(CORNER, glass)
    skin = cast(*parts)
    bonnet.lined(); lid.lined()

    # The blank ovals: silver on the grille, dark on the tailgate.
    nose.face(oval(0, 2.240, .765, .100, .052, 10, -.365), 'alloy', centre=Vector((0, 1.5, .7)))
    lid.face(oval(0, -2.226, 1.045, .074, .040, 10), 'plastic')
    # Low in the rear bumper: a red reflector each side of the dark insert, with a light bar inside it.
    lay(rear, skin, 'rear', [(.530, .386), (.612, .386), (.650, .318), (.545, .318)], lamp_red)
    lay(rear, skin, 'rear', [(.478, .388), (.506, .388), (.521, .300), (.493, .300)], 'alloy')
    # Bars of the small quarter windows ahead of the front doors.
    lay(nose, skin, 'side', [(.792, 1.090), (.660, 1.326), (.612, 1.326), (.744, 1.090)], trim, .005)

    for tag, owner, y, z, lean, s in (('Front', front, 2.290, .418, .001, 1), ('Rear', lid, -2.236, .850, .006, -1)):
        q = part(f'Plate_{tag}', (0, y, z), owner)  # its texture fills the face, so the game's own plate drawing can replace it
        w, h, c = .26, .0585, Vector((0, y - s * .1, z))
        at = lambda x, up, d: (-x * s, y + s * d + lean * up, z + up * h)  # x runs left to right as read
        f = [at(-w, -1, .012), at(w, -1, .012), at(w, 1, .012), at(-w, 1, .012)]
        b = [at(-w, -1, -.03), at(w, -1, -.03), at(w, 1, -.03), at(-w, 1, -.03)]
        q.face(f[::-1] if s > 0 else f, number, centre=c, uvs=[(0, 1), (1, 1), (1, 0), (0, 0)] if s > 0 else [(0, 0), (1, 0), (1, 1), (0, 1)])
        for i in range(4): q.face([f[i], f[(i + 1) % 4], b[(i + 1) % 4], b[i]], 'plastic', centre=Vector((0, y, z)))

    for y, z in ((-1.05, .985), (.02, .945)):  # door handles: a ridge standing off the door
        x = skin((3, y, z), (-1, 0, 0)).x
        a, b = (x - .004, y - .11, z), (x - .004, y + .11, z - .006)
        r0, r1 = (x + .018, y - .08, z + .004), (x + .018, y + .08, z - .002)
        up, dn = .026, .022
        for pts in ([(a[0], a[1], a[2] + up), (b[0], b[1], b[2] + up), r1, r0], [(a[0], a[1], a[2] - dn), (b[0], b[1], b[2] - dn), r1, r0],
                    [(a[0], a[1], a[2] + up), (a[0], a[1], a[2] - dn), r0], [(b[0], b[1], b[2] + up), (b[0], b[1], b[2] - dn), r1]):
            both(nose, pts, paint)

    # The aerial, at the back of the roof and clear of a taxi sign.
    foot, tip, c = [(0, -1.42, 1.605), (.022, -1.56, 1.596), (-.022, -1.56, 1.596)], (0, -1.630, 1.700), Vector((0, -1.52, 1.61))
    for i in range(3): nose.face([foot[i], foot[(i + 1) % 3], tip], 'plastic', centre=c)

    # Spoiler: a wedge over the top of the rear window that lifts with the tailgate.
    rb0, rb1, e0, e1 = V['RB0'] + Vector((0, 0, .004)), V['RB1'] + Vector((0, 0, .004)), Vector((0, -1.905, 1.578)), Vector((.672, -1.850, 1.548))
    drop, c = Vector((0, .040, -.045)), Vector((0, -1.80, 1.54))
    b0, b1 = rb0 - Vector((0, .050, .066)), V['t0'] + Vector((.003, -.004, 0))  # its end closes on the corner of the side window
    both_sides(lid, [rb0, rb1, e1, e0], paint, c); both_sides(lid, [e0, e1, e1 + drop, e0 + drop], paint, c)
    both_sides(lid, [e0 + drop, e1 + drop, b1, b0], trim, c); both_sides(lid, [rb1, e1, e1 + drop, b1], paint, c)

    # Lamps: bright reflectors and an amber outer corner in a dark frame; at the back red over clear in a dark red frame.
    inset(heads, 'P2 PT PL P3', (.09, .54, .14, .86), white); inset(heads, 'P2 PT PL P3', (.60, .97, .14, .86), white)
    inset(heads, 'PT P1 P4 PL', (.05, .52, .14, .86), white); inset(heads, 'PT P1 P4 PL', (.56, .90, .14, .86), 'orange')
    inset(tails, 'LI1 LC1 LC2 LI2', (.08, .97, .05, .52), red); inset(tails, 'LI1 LC1 LC2 LI2', (.16, .88, .54, .84), 'tank'); inset(tails, 'LI1 LC1 LC2 LI2', (.08, .97, .86, .96), red)
    inset(tails, 'LC1 LS1 LS2 LC2', (.05, .90, .05, .95), red)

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
        p = part(name); p.move = Vector((0, -.02, .06)); make(p)
        if name == 'Engine_Bay': p.faces = [q for q in p.faces if not (len(q[0]) == 6 and q[1] == 'steel')]  # no suspension towers: they would stand through the wings
    cabin(part('Boot_Bay'))
    for name, end in (('Behind_Front', 1), ('Behind_Rear', -1)):
        p = part(name); lowpoly.behind(p, end, nose=(1.86, 2.03, .50, .705), tail=(1.86, 2.10, .58, .57))
        for pts, _, _ in p.faces:
            for q in pts:
                if abs(abs(q.y) - 1.86) < 1e-5 and q.z > .55: q.z = .79 if end > 0 else .82  # up behind the lamps, so nothing shows through under them
                if end > 0 and q.z > .76 and abs(q.x) < .57: q.x = math.copysign(.575, q.x)  # clear of the bay's wall
                q.x = max(-.84, min(.84, q.x)) if q.z < .7 else max(-.825, min(.825, q.x))
                if end > 0 and q.z > .76 and abs(q.x) > .8: q.y = 1.80  # behind the lamp's outer corner
        for pts, _, _ in p.faces[-6:]:  # the crash beam, narrowed to clear the corners of the bumper
            for q in pts: q.x *= .86
        # A shelf just inside the lower edge of each lamp, down to that structure, so nothing shows through from below.
        names, inner = (('G1', 'P3', 'PL', 'P4'), [(.825, 1.80, .79), (.575, 1.86, .79), (.50, 2.03, .705), (.335, 2.03, .705)]) if end > 0 else (('LI2', 'LC2', 'LS2'), [(.825, -1.86, .82), (.58, -1.86, .82)])
        edge = [V[k] + Vector((-.006, -end * .014, .005)) for k in names] + [Vector(q) for q in inner]
        if end > 0: edge = edge[-2:] + edge[:-2]  # a fan from the corner of the structure
        for i in range(1, len(edge) - 1): both_sides(p, [edge[0], edge[i], edge[i + 1]], 'well', Vector((.65, end * 1.9, 1.2)))

    # The underside of the load floor's lip, seen once the rear bumper is off, and the gap between that lip and the structure behind the bumper.
    li2, b2, b0 = (V[k] - Vector((0, 0, .006)) for k in ('LI2', 'B2', 'B0'))
    sill, back, waist, c = Vector((.52, -2.05, .604)), Vector((0, -2.07, .604)), Vector((.606, -1.93, 1.034)), Vector((0, -1.70, 1.0))
    for pts in ([li2, b2, sill], [li2, sill, waist], [b2, sill, back, b0], [waist, sill, Vector((.551, -1.18, .714))]): both_sides(p, pts, 'well', c)
    corner = Vector((.58, -2.10, .57))
    for pts in ([corner, Vector((.58, -1.86, .82)), Vector((.589, -1.86, .934)), waist], [corner, waist, sill], [corner, sill, back, Vector((0, -2.10, .57))]): both_sides(p, pts, 'well', Vector((0, -1.8, .30)))

    for tag, s in (('R', 1), ('L', -1)):  # the game puts its own mirrors, with a picture in them, where these are
        up = Vector((s * -.015, -.02, .150))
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
        parts.append(wheel(f'Wheel_{tag}', x * TRACK_HALF, y * AXLE, (rubber, rim), 7))

    save('Esix', parts, root, mech, HERE)


def inset(part, quad, box, mat, lift=.006):
    """A bright shape on a four-cornered lamp. quad: its corners, inner top first, then along the top; box: from and to along it, from and to down it."""
    a, b, c, d = (V[k] for k in quad.split())
    n = (b - a).cross(d - a).normalized()
    if n.dot(a - spine(a)) < 0: n = -n
    u0, u1, v0, v1 = box
    both(part, [(a.lerp(b, u)).lerp(d.lerp(c, u), v) + n * lift for u, v in ((u0, v0), (u1, v0), (u1, v1), (u0, v1))], mat)


def both_sides(p, pts, mat, centre, inward=False):
    """A face and its mirror image, each turned away from (or, inward, towards) a centre on its own side."""
    for s in (1, -1): p.face([(q[0] * s, q[1], q[2]) for q in pts], mat, centre=Vector((centre.x * s, centre.y, centre.z)), inward=inward)


main()

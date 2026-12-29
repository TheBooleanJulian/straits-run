"""Builds the low-poly Toyoda Vellfyre and writes vellfyre.blend and vellfyre.glb next to this file.

    blender --background --factory-startup --python models/vellfyre/build_vellfyre.py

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

# 4.935 m long, 1.85 m wide, 1.895 m tall, 3.0 m between the axles. Measured off the sheet's side view against the wheelbase; its overhangs are drawn
# a twentieth short of the stated length, so they are stretched to it.
AXLE, TYRE_R, TRACK_HALF = 1.5, .35, .80


def along(a, b, t): return tuple(p + (q - p) * t for p, q in zip(a, b))


def level(a, b, c, x, z):
    """The point at x and z on the plane through a, b and c, so that a lamp's face is flat."""
    a = Vector(a); n = (Vector(b) - a).cross(Vector(c) - a)
    return x, a.y - (n.x * (x - a.x) + n.z * (z - a.z)) / n.y, z


# ---------------------------------------------------------------- points (right-hand side)
P = {
    # roof, front to back: 0 = centre line, 1 = edge
    'RF0': (0, .743, 1.757), 'RF1': (.665, .660, 1.735), 'RN0': (0, .30, 1.848), 'RN1': (.695, .30, 1.800), 'RM0': (0, -.45, 1.895), 'RM1': (.710, -.45, 1.838),
    'RR0': (0, -1.55, 1.890), 'RR1': (.710, -1.55, 1.836), 'RB0': (0, -2.17, 1.876), 'RB1': (.695, -2.12, 1.826),
    # spoiler lip (SP top, SD bottom) and the top of the rear window under it
    'SP0': (0, -2.451, 1.862), 'SP1': (.665, -2.395, 1.832), 'SD0': (0, -2.440, 1.800), 'SD1': (.680, -2.380, 1.768), 'GT0': (0, -2.330, 1.765), 'GT1': (.735, -2.275, 1.748),
    # windscreen base
    'WB0': (0, 1.638, 1.239), 'WBm': (.45, 1.580, 1.236), 'WB1': (.775, 1.370, 1.222),
    # side windows: w = bottom, t = top (a/b either side of a pillar), k = the white fin that kinks the line behind the front door
    'w1a': (.872, -1.360, 1.286), 'w1b': (.872, -1.230, 1.286), 'k1': (.872, -.510, 1.286), 'k2': (.866, -.404, 1.312), 'k3': (.794, -.031, 1.623), 'k4': (.792, .065, 1.630), 'k5': (.872, -.025, 1.286),
    'w2': (.872, .115, 1.286), 'w3': (.874, 1.057, 1.192), 'w4': (.845, 1.519, 1.174),
    't0': (.762, -2.200, 1.748), 't1a': (.765, -1.200, 1.752), 't1b': (.765, -1.150, 1.752), 't2a': (.765, .100, 1.752), 't2b': (.765, .155, 1.752), 't3': (.768, .483, 1.722), 't4': (.778, .743, 1.617), 't5': (.802, .990, 1.487),
    # shoulder, then the lower crease of the doors, which rises to the front, the sill's crease and the sill
    'h1': (.905, -2.100, 1.083), 'h2': (.912, -1.350, 1.083), 'h3': (.916, .010, 1.078), 'h4': (.912, 1.070, 1.050), 'h5': (.902, 1.560, 1.030),
    'd1': (.900, -.770, .626), 'd2': (.900, .587, .715), 's1': (.925, -1.000, .430), 's2': (.925, 1.000, .430), 'l1': (.915, -1.000, .209), 'l2': (.915, 1.000, .209),
    # bonnet
    'HE': (.805, 1.580, 1.165), 'HC': (0, 1.940, 1.200), 'HM1': (.500, 1.890, 1.180), 'HL0': (0, 2.160, 1.125), 'HL1': (.530, 2.090, 1.092),
    # upper lamp H and lower lamp L, clockwise from the rear tip; the second is worked out below
    'H1': (.875, 1.700, 1.110), 'H3': (.560, 2.245, .915), 'H4': (.575, 2.185, 1.030), 'L1': (.912, 1.940, .885), 'L3': (.555, 2.262, .700), 'L4': (.565, 2.250, .815),
    # nose: G top of the upper grille, Q its foot, S foot of the white bar, T top of the big intake, X its foot, Y the outer intake, W the lip
    'G0': (0, 2.250, 1.020), 'Q0': (0, 2.288, .855), 'Q1': (.500, 2.262, .855), 'S0': (0, 2.302, .785), 'T0': (0, 2.312, .662), 'T1': (.545, 2.278, .662), 'T2': (.595, 2.258, .685),
    'X0': (0, 2.325, .290), 'X1': (.625, 2.262, .290), 'X2': (.695, 2.235, .290), 'Y1': (.862, 2.110, .700), 'Y2': (.872, 2.120, .290),
    'W0': (0, 2.374, .252), 'W1': (.640, 2.290, .252), 'W2': (.890, 2.140, .252), 'Z0': (0, 2.360, .198), 'Z1': (.640, 2.272, .198), 'Z2': (.888, 2.110, .198),
    # tail lamp: tab K, tongue I, foot J and O, and its dark tail T8 T9 running forward under the glass
    'K1': (.755, -2.381, 1.383), 'K2': (.845, -2.270, 1.383), 'I2': (.420, -2.439, 1.285), 'I3': (.340, -2.520, 1.040), 'J1': (.760, -2.465, 1.090), 'O1': (.878, -2.400, 1.096), 'O2': (.876, -2.250, 1.286),
    'T8': (.850, -2.080, 1.383), 'T9': (.874, -2.040, 1.286),
    # tailgate and corner: GB foot of the window, B foot of the dark band, M crease, U foot, C and N corner
    'GB0': (0, -2.470, 1.285), 'B0': (0, -2.515, 1.127), 'M0': (0, -2.545, .930), 'M1': (.765, -2.490, .930), 'U0': (0, -2.545, .530), 'U1': (.745, -2.475, .530),
    'C2': (.892, -2.425, .930), 'C3': (.922, -2.150, .930), 'N2': (.900, -2.435, .665), 'N3': (.922, -2.150, .665),
    'E0': (0, -2.561, .270), 'E1': (.745, -2.490, .270), 'E2': (.905, -2.445, .270), 'F0': (0, -2.520, .222), 'F1': (.740, -2.450, .222), 'F2': (.885, -2.405, .222),
}
P['H2'], P['L2'] = level(P['H1'], P['H4'], P['H3'], .890, .965), level(P['L1'], P['L4'], P['L3'], .905, .775)
P['O1'] = level(P['K1'], P['J1'], P['K2'], .878, 1.096)
P['I1'], P['Ib'], P['N1'] = along(P['K1'], P['J1'], .283), along(P['I2'], P['I3'], .645), along(P['M1'], P['U1'], .6625)
ARCH = [(-.410, .21), (-.405, .420), (-.290, .660), (-.110, .757), (.110, .757), (.290, .660), (.405, .420), (.410, .21)]

BODY = '''RF0 RF1 RN1 RN0|RN0 RN1 RM1 RM0|RM0 RM1 RR1 RR0|RR0 RR1 RB1 RB0
RF1 WB1 w4 t5|RF1 t5 t4|RF1 t4 t3|RF1 t3 RN1|RN1 t3 t2b|RN1 t2b t2a RM1|RM1 t2a t1b|RM1 t1b t1a RR1|RR1 t1a t0 RB1|RB1 t0 GT1
k1 k5 k4 k3 k2|T9 w1a h2 h1|w1a w1b h2|w1b k1 k5 h3 h2|k5 w2 h3|w2 w3 h4 h3|w3 w4 h5 h4|WB1 w4 H1 HE|w4 h5 H1
h2 h3 d1|h3 d2 d1|h3 h4 d2|d1 d2 s2 s1|s1 s2 l2 l1|h2 d1 r5|d1 s1 r6 r5|s1 l1 r7 r6|h4 f2 d2|d2 f2 f1 s2|s2 f1 f0 l2
h4 h5 f3|h4 f3 f2|h5 f4 f3|h5 H1 H2|h5 H2 L1|h5 L1 f5 f4
h1 h2 r4|h2 r5 r4|h1 r4 r3|h1 r3 C3|C3 r3 r2 N3|O2 T9 h1|O2 h1 O1|O1 h1 C3 C2|C2 C3 N3 N2|J1 O1 C2 M1|M1 C2 N2 N1'''
BONNET = 'WB0 WBm HC|WBm HM1 HC|WBm WB1 HE|WBm HE HM1|HC HM1 HL1 HL0|HE H1 HM1|HM1 H1 HL1|H1 H4 HL1'
SPOILER = 'RB0 RB1 SP1 SP0|RB1 SP1 SD1|RB1 SD1 GT1'
TAILGATE = 'B0 Ib I3 M0|I3 J1 M1|I3 M1 M0|M0 M1 U1 U0'
REAR_WINDOW = 'GT0 GT1 K1 I1 I2 GB0'
BAND = 'GB0 I2 Ib B0'
TONGUE = 'I1 I2 Ib I3 J1'
BROW = 'HL0 HL1 H4 G0'  # the bright strip under the bonnet's edge
GRILLE = 'G0 H4 H3|G0 H3 Q1 Q0'
BAR = 'Q0 Q1 L4 S0|Q1 H3 L4|H3 H2 L1|H3 L1 L4'
MOUTH = 'S0 L4 L3 T1|S0 T1 T0|T0 T1 X1 X0|T2 Y1 Y2 X2'
BUMPER_FRONT = 'L3 T2 T1|T1 T2 X2 X1|L3 L2 Y1 T2|L1 L2 f5|L2 Y1 f6 f5|Y1 Y2 f6|Y2 W2 f7 f6|W2 Z2 f7|W0 W1 Z1 Z0|W1 W2 Z2 Z1'
LEDGE = 'X0 X1 W1 W0|X1 X2 W1|X2 Y2 W2 W1'
HEADLIGHT, FOG = 'H1 H4 H3 H2', 'L1 L4 L3 L2'
BUMPER_REAR = 'U0 U1 E1 E0|N1 N2 E2 E1 U1|N2 N3 r1|N2 r1 E2|N3 r2 r1|E0 E1 F1 F0|E1 E2 F2 F1|E2 r1 r0 F2'
GLASS = 'RF0 RF1 WBm WB0|RF1 WB1 WBm|T9 w1a t1a t0 K2 T8|w1b k1 k2 k3 t2a t1b|w2 w3 w4 t5 t4 t3 t2b'
PILLAR = 'w1a w1b t1b t1a|k5 w2 t2b t2a k4|k3 k4 t2a|GT1 K1 K2 t0'
TAILLIGHT = 'K1 K2 O1|K1 O1 J1 I1'
TAIL_WEDGE = 'K2 O2 O1|K2 T8 T9 O2'
FLOOR = 'Z0 Z1 Z2 f7|F0 F1 F2 r0'


def draw(px, line, grid):
    SIDE, TOP, FRONT, REAR = views()
    gap = .42
    side = lambda *yz: [(0, y, z) for y, z in yz]
    line(SIDE, side((-1.35, 1.30), (-1.355, 1.10), (-1.265, .80), (-1.085, .46), (-1.04, .245), (1.03, .245), (1.07, .50), (1.083, 1.20)), 1.8, gap)  # doors
    line(SIDE, side((.013, 1.30), (.013, .245)), 1.8, gap)
    line(SIDE, side((-1.20, 1.74), (-1.17, 1.82), (.06, 1.82), (.10, 1.74)), 1.6, .55)  # the sliding door runs up into the roof
    line(SIDE, side((-2.22, 1.26), (-2.27, 1.06), (-2.27, .665), (-1.80, .665)), 1.8, gap)  # rear bumper
    line(SIDE, side((1.93, .885), (1.79, .66)), 1.8, .5)  # front bumper
    for s in (1, -1):
        line(TOP, [(s * P[k][0], P[k][1], 0) for k in ('WB1', 'HE', 'H1', 'H4')], 3, .45)  # bonnet: the line straddles the real edge
        line(TOP, [(s * .60, .62, 0), (s * .635, .30, 0), (s * .645, -2.10, 0)], 2, .5)  # roof seams
        line(REAR, [(s * P[k][0], 0, P[k][2]) for k in ('J1', 'M1', 'U1', 'U0')], 3, gap)
        line(REAR, [(s * .33, 0, 1.04), (s * .25, 0, .84), (0, 0, .84)], 2.5, .66)  # the recess for the plate
        for z in (.40, .36, .32): line(FRONT, [(0, 0, z), (s * .60, 0, z)], 2, .35)


def cabin(p):
    """What the open tailgate shows: the load floor, the backs of the rear seats, and the trim up both sides to the roof."""
    v = {k: tuple(V[k]) for k in ('RB0', 'RB1', 'GT1', 'K1', 'I1', 'J1', 'M1', 'N1', 'U1', 'U0')}
    top, bar, sill, foot, waist = (.64, -1.45, 1.78), (.54, -1.40, .66), (.54, -2.40, .61), (0, -2.46, .61), (.545, -2.18, .98)
    mid = Vector((0, -1.95, 1.2))
    rim = [v[k] for k in ('RB1', 'GT1', 'K1', 'I1', 'J1', 'M1', 'N1', 'U1')]
    tub(p, [(v['RB0'], v['RB1'], top, (0, -1.45, 1.80)), (v['RB1'], waist, top), (top, waist, bar), (waist, sill, bar)], 'carpet', mid)
    tub(p, [(v['U1'], sill, waist)] + [(a, b, waist) for a, b in zip(rim, rim[1:])], 'carpet', Vector((0, -2.9, 1.3)))  # from the opening's rim inwards
    tub(p, [(v['U1'], sill, foot, v['U0'])], 'plastic', Vector((0, -3.0, 1.5)))  # the sill, which faces backwards
    p.face([bar, sill, foot, (-.54, -2.40, .61), (-.54, -1.40, .66)], 'bay', centre=mid, inward=True)
    p.face([(-.54, -1.40, .66), bar, top, (0, -1.45, 1.80), (-.64, -1.45, 1.78)], 'carpet', centre=mid, inward=True)
    for x in (-.28, .28):  # rear seats
        p.box((x - .25, x + .25), (-1.66, -1.46), (.66, 1.28), 'cover', (.96, .7), 'bf')
        p.box((x - .12, x + .12), (-1.63, -1.51), (1.30, 1.47), 'cover', (.9, .7), 'bf')
    p.face([(-.42, -2.20, .626), (.42, -2.20, .626), (.42, -1.80, .646), (-.42, -1.80, .646)], 'plastic', centre=Vector((0, -2, 0)))  # the hatch over the repair kit


def reshape(p, change):
    """Moves the corners of a shared part: change(q) alters each one in place. Corners are separate per face, so a rule must depend on the place alone."""
    for pts, _, _ in p.faces:
        for q in pts: change(q)


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    use(P, ARCH, AXLE, (TYRE_R, .215), scale=195, middle=.80, tall=1.92, half=.94, longest=2.58, top=388, ends=772, rim_x=(.915, .925))
    atlas = sheet('vellfyre_atlas', draw)
    paint = material('Body', 'F2F4F7', .42, image=atlas)
    trim = material('Trim', '24282D', .7, image=atlas)
    glass = material('Glass', '171D25', .16)
    rim = material('Wheels', '8A8F97', .5)
    rubber = material('Tyres', '17191D', .9)
    mech = material('Mechanical', 'FFFFFF', .6, image=atlas)
    number = material('Plate', 'FFFFFF', .5, image=plate_image('STR 4175 R'))
    red, lamp_red = material('Taillights', 'E53935', .4, glow=.8), material('TaillightHousing', '3A1418', .45)
    white, lamp_dark = material('Headlights', 'E8F2F5', .3, glow=.8), material('HeadlightHousing', '24282D', .5)

    root = bpy.data.objects.new('Vellfyre', None)
    bpy.context.collection.objects.link(root)
    parts = []

    def part(name, origin=(0, 0, 0), parent=None):
        parts.append(Part(name, origin, parent))
        return parts[-1]

    body = part('Body'); body.named(BODY, paint)
    bonnet = part('Bonnet', (0, V['WB1'].y, V['WB1'].z)); bonnet.named(BONNET, paint)
    # The tailgate hinges at the back of the roof and takes the spoiler, the rear window and the inner lamps with it: turn about X, - to open.
    lid = part('Boot_Lid', (0, V['RB1'].y, V['RB1'].z)); lid.named(SPOILER + '|' + TAILGATE, paint); lid.named(BAND, trim); lid.named(REAR_WINDOW, glass); lid.named(TONGUE, lamp_red)
    lid.named('SP0 SP1 SD1 SD0', paint, uvs=[(.985, .985)] * 4)  # a blank corner of the sheet: the rear view has no room this high
    lid.named('SD0 SD1 GT1 GT0', trim, centre=Vector((0, -2.30, 1.95)))
    front = part('Bumper_Front'); front.named(BUMPER_FRONT, paint); front.named(MOUTH, trim); front.named(LEDGE, paint, centre=Vector((0, 2.1, 0))); front.named(FOG, lamp_dark)
    rear = part('Bumper_Rear'); rear.named(BUMPER_REAR, paint)
    nose = part('Trim'); nose.named(GRILLE + '|' + PILLAR + '|' + TAIL_WEDGE, trim); nose.named(BAR, paint); nose.named(BROW, 'alloy')
    heads = part('Lights_Front'); heads.named(HEADLIGHT, lamp_dark)
    tails = part('Lights_Rear'); tails.named(TAILLIGHT, lamp_red)
    glazing = part('Glass'); glazing.named(GLASS, glass)
    skin = cast(*parts)
    bonnet.lined(); lid.lined()

    def patch(owner, corners, uvs, mat, lift=.008):
        """A flat shape on the four-cornered panel a b c d: u runs from edge a-d to edge b-c, v from a-b down to d-c."""
        a, b, c, d = (V[k] for k in corners.split())
        n = (c - a).cross(d - b).normalized()
        if n.dot(a - spine(a)) < 0: n = -n
        pts = []
        for u, v in uvs:
            q = a.lerp(b, u).lerp(d.lerp(c, u), v)
            pts.append((skin(q + n * .1, -n) or q) + n * lift)
        both(owner, pts, mat)

    # Upper lamps: a bright line along the top that widens at the outer end, and three square lenses under it. Lower lamps: one broad stroke.
    lamp = 'H4 H1 H2 H3'
    patch(heads, lamp, [(.08, .16), (.93, .13), (.93, .34), (.08, .34)], white)
    patch(heads, lamp, [(.72, .34), (.93, .34), (.93, .84), (.66, .84)], white)
    for u in (.07, .27, .47): patch(heads, lamp, [(u + .02, .46), (u + .16, .46), (u + .14, .84), (u, .84)], white)
    patch(front, 'L4 L1 L2 L3', [(.07, .20), (.94, .16), (.92, .66), (.07, .80)], white)

    # Upper grille: a bright slat behind the blank oval.
    lay(nose, skin, 'front', [(0, .958), (.555, .972), (.552, .944), (0, .930)], 'alloy', .010)
    q = skin((0, 4, .945), (0, -1, 0)).y
    nose.face(oval(0, q + .014, .945, .150, .082, 10, -.23), trim, centre=Vector((0, 1.5, .945)))
    nose.face(oval(0, q + .020, .945, .114, .060, 10, -.23), rim, centre=Vector((0, 1.5, .945)))
    # Lower grille: the bright line over the big intake, a thin slat above it, and four slats in each outer intake.
    lay(front, skin, 'front', [(0, .658), (.540, .658), (.548, .630), (0, .630)], 'alloy', .008)
    lay(front, skin, 'front', [(0, .738), (.535, .738), (.535, .722), (0, .722)], 'iron', .008)
    for z in (.605, .525, .445, .365):
        x = .612 + (.690 - z) * .25
        lay(front, skin, 'front', [(x, z), (.845, z + .008), (.845, z - .018), (x + .006, z - .026)], 'iron', .006)

    # Tail lamps: two bars on the tailgate, three blocks stacked on the corner.
    for v0, v1 in ((.10, .45), (.57, .88)):
        patch(lid, 'I1 I2 I3 J1', [(.03, v0), (.93, v0 + .02), (.93, v1), (.03, v1)], red)
    for v0, v1 in ((.05, .30), (.37, .62), (.69, .92)):
        patch(tails, 'K1 K2 O1 J1', [(.08, v0), (.95, v0), (.95, v1), (.08, v1)], red)
    lay(lid, skin, 'rear', [(0, 1.278), (.405, 1.278), (.383, 1.215), (0, 1.215)], 'alloy', .010)  # the bright bar between them
    lay(rear, skin, 'rear', [(.785, .525), (.838, .525), (.868, .325), (.785, .325)], 'red', .007)  # reflectors

    lay(nose, skin, 'side', [(1.000, 1.205), (1.035, 1.200), (1.000, 1.470), (.965, 1.480)], trim, .004)  # bar of the quarter window
    both(body, [q + Vector((0, 0, .005)) for q in (Vector((0, y, 1.895 - (-.45 - y) * .005 / 1.1 - x * .08)) + Vector((x, 0, 0)) for x, y in ((0, -1.08), (.42, -1.08), (.42, -1.45), (0, -1.45)))], glass)  # the rear sunroof; the front one would be under the taxi sign

    for tag, owner, y, z, lean, s in (('Front', front, 2.322, .485, -.001, 1), ('Rear', lid, -2.535, 1.000, -.009, -1)):
        q = part(f'Plate_{tag}', (0, y, z), owner)  # its texture fills the face, so the game's own plate drawing can replace it
        w, h, c = .26, .0585, Vector((0, y - s * .1, z))
        at = lambda x, up, d: (-x * s, y + s * d + s * lean * up, z + up * h)  # x runs left to right as read
        f = [at(-w, -1, .012), at(w, -1, .012), at(w, 1, .012), at(-w, 1, .012)]
        b = [at(-w, -1, -.03), at(w, -1, -.03), at(w, 1, -.03), at(-w, 1, -.03)]
        q.face(f[::-1] if s > 0 else f, number, centre=c, uvs=[(0, 1), (1, 1), (1, 0), (0, 0)] if s > 0 else [(0, 0), (1, 0), (1, 1), (0, 1)])
        for i in range(4): q.face([f[i], f[(i + 1) % 4], b[(i + 1) % 4], b[i]], 'plastic', centre=Vector((0, y, z)))

    for y, z in ((-.150, 1.115), (.170, 1.112)):  # door handles, back to back either side of the door gap
        at = lambda dy, dz, out: (skin((3, y + dy, z + dz), (-1, 0, 0)).x + out, y + dy, z + dz)
        a, b, c, d = at(-.125, .022, -.004), at(.125, .022, -.004), at(.125, -.022, -.004), at(-.125, -.022, -.004)
        r0, r1 = at(-.095, 0, .024), at(.095, 0, .024)
        for pts in ([a, b, r1, r0], [d, c, r1, r0], [a, d, r0], [b, c, r1]): both(nose, pts, 'alloy')

    foot, tip = [(.032, -1.82, 1.880), (.032, -2.05, 1.874)], [(0, -2.00, 1.940), (0, -2.06, 1.932)]  # aerial
    c, front_foot = Vector((0, -1.95, 1.87)), (0, -1.78, 1.882)
    both(body, [front_foot, foot[0], tip[0]], paint, centre=c); both(body, [foot[0], foot[1], tip[1], tip[0]], paint, centre=c)
    body.face([foot[1], tip[1], (-.032, -2.05, 1.874)], paint, centre=c)

    under = part('Underside')
    for a, axle in (('f', AXLE), ('r', -AXLE)):
        for names in lowpoly.WELLS.split('|'):
            if names[0] == a:
                for s in (1, -1): under.face([(V[k].x * s, V[k].y, V[k].z) for k in names.split()], 'well', centre=Vector((s * .8, axle, .35)), inward=True)
    for names, owner in zip(FLOOR.split('|'), (front, rear)):  # nose and tail, each one face across the car, leaving with its bumper
        half = [V[k] for k in names.split()]
        owner.face(half + [(-p.x, p.y, p.z) for p in half[:0:-1]], 'floor')
    flat = lambda x, y0, y1: under.face([(-x, y0, .21), (x, y0, .21), (x, y1, .21), (-x, y1, .21)], 'floor')
    flat(.915, V['r7'].y, V['f0'].y); flat(.56, V['f0'].y, V['f7'].y); flat(.56, V['r0'].y, V['r7'].y)

    detail = part('Underside_Detail'); detail.move = Vector((0, 0, .008)); lowpoly.underside(detail)
    def tuck(q):  # flatter, so nothing hangs in sight below the sills
        if q.z < .21: q.z = .21 - (.21 - q.z) * .5
    reshape(detail, tuck)

    # The shared engine and bay, forward and up into the tall nose. The bay's rim follows the bonnet's edge.
    V['HM1'], V['P2'], V['HL'] = V['H1'], V['HL1'], V['HL0']
    bay, motor, inverter = part('Engine_Bay'), part('Engine'), part('Engine_Hybrid')
    for p, make in ((bay, lowpoly.engine_bay), (motor, lowpoly.engine), (inverter, lowpoly.engine_hybrid)): p.move = Vector((0, .10, .15)); make(p)
    bay.move = Vector()
    bay.faces = [f for f in bay.faces if not (len(f[0]) == 6 and f[1] == 'steel')]  # the suspension towers would cut through this lining
    tub(bay, [[V['H1'] - Vector((0, 0, .018)), V['H4'] - Vector((0, 0, .002)), V['HL1'] - Vector((0, 0, .002))]], 'bay', Vector((0, 1.5, 2.5)))
    cabin(part('Boot_Bay'))

    back, tail_end = part('Behind_Front'), part('Behind_Rear')
    lowpoly.behind(back, 1, nose=(1.93, 2.165, .52, .80)); lowpoly.behind(tail_end, -1, tail=(1.93, 2.36, .55, .60))
    def fit_front(q):
        if q.y < 1.94 and q.z > .6:  # up behind the lamps, its outer corner leaning back inside the wing
            q.z = .90
            if abs(q.x) > .7: q.x, q.y, q.z = math.copysign(.895, q.x), 1.865, .86
        elif q.y < 1.94 and abs(q.x) > .8: q.x = math.copysign(.89, q.x)
        if q.y > 2.17: q.y, q.x = 2.165 + (q.y - 2.165) * .7, max(-.50, min(.50, q.x))
    def fit_rear(q):
        if q.y > -1.94 and abs(q.x) > .8: q.x, q.z = math.copysign(.905, q.x), .70 if q.z > .6 else q.z
        elif q.y > -1.94 and q.z > .55: q.z = .70
    low, high, in_ = Vector((.89, 1.93, .21)), Vector((.895, 1.865, .86)), Vector((.012, 0, 0))
    f5, f6, f7 = (V[k] - in_ for k in ('f5', 'f6', 'f7'))
    reshape(back, fit_front)
    for pts in ([high, V['L1'] - in_, f5], [high, f5, f6, low], [low, f6, f7]): both(back, pts, 'well', centre=None)  # from there back to the wing
    reshape(tail_end, fit_rear)

    for tag, s in (('R', 1), ('L', -1)):  # the game puts its own mirrors, with a picture in them, where these are
        up = Vector((s * .045, .245, .315))
        m = part(f'Mirror_{tag}', Vector((s * .82, .74, .95)) + up); m.move = up
        inn = [(.845, .79, .950), (.845, .79, 1.050), (.845, .62, 1.070), (.845, .62, .950)]
        mid = [(.950, .78, .940), (.950, .76, 1.085), (.950, .60, 1.095), (.950, .60, .940)]
        out = [(1.055, .69, .975), (1.050, .68, 1.045), (1.050, .60, 1.055), (1.055, .60, .970)]
        centre = Vector((s * .94, .70, 1.0))
        f = lambda pts, mat: m.face([(x * s, y, z) for x, y, z in pts], mat, centre=centre)
        for a, b in ((inn, mid), (mid, out)):
            f([a[0], a[1], b[1], b[0]], paint); f([a[1], a[2], b[2], b[1]], paint); f([a[0], a[3], b[3], b[0]], trim)
        f(out, paint); f(inn, trim)
        f([inn[2], mid[2], out[2], out[3], mid[3], inn[3]], glass)
        foot = [(.825, .78, .925), (.825, .67, .925), (.91, .67, .955), (.91, .78, .955)]
        low = [(.832, .77, .855), (.832, .69, .855)]
        f([foot[0], low[0], foot[3]], trim); f([low[0], low[1], foot[2], foot[3]], trim); f([foot[1], low[1], foot[2]], trim)

    for tag, x, y in (('FL', -1, 1), ('FR', 1, 1), ('RL', -1, -1), ('RR', 1, -1)):
        parts.append(wheel(f'Wheel_{tag}', x * TRACK_HALF, y * AXLE, (rubber, rim), 5))

    save('Vellfyre', parts, root, mech, HERE)


main()
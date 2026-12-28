"""Builds the low-poly Honta Fread and writes fread.blend and fread.glb next to this file.

    blender --background --factory-startup --python models/fread/build_fread.py

../lowpoly.py explains the axes and holds everything the cars share.
"""
import os
import sys

import bpy
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))
sys.dont_write_bytecode = True
import lowpoly
from lowpoly import *  # noqa: E402,F403

# 4.265 m long, 1.695 m wide, 1.71 m tall, 2.74 m between the axles. Measured off the sheet's side view against the wheelbase, which agrees with its sizes.
AXLE, TYRE_R, TRACK_HALF = 1.37, .30, .735

# ---------------------------------------------------------------- points (right-hand side)
P = {
    # roof, front to back: 0 = centre line, 1 = edge
    'RF0': (0, .505, 1.560), 'RF1': (.550, .449, 1.538), 'RN0': (0, .16, 1.655), 'RN1': (.578, .14, 1.620), 'RM0': (0, -.60, 1.710), 'RM1': (.600, -.60, 1.672),
    'RR0': (0, -1.20, 1.700), 'RR1': (.605, -1.20, 1.660), 'RB0': (0, -1.74, 1.668), 'RB1': (.600, -1.70, 1.636),
    # spoiler lip (SP top, SD bottom) and the top of the rear window under it
    'SP0': (0, -1.885, 1.645), 'SP1': (.600, -1.835, 1.617), 'SD0': (0, -1.878, 1.600), 'SD1': (.606, -1.828, 1.574), 'GT0': (0, -1.815, 1.590), 'GT1': (.610, -1.785, 1.566),
    # windscreen base
    'WB0': (0, 1.500, 1.115), 'WBm': (.42, 1.430, 1.112), 'WB1': (.695, 1.375, 1.097),
    # side window outline, clockwise from its front tip: w = bottom, t = top (a/b either side of a door pillar)
    'w6': (.775, 1.331, 1.018), 'w5': (.788, 1.215, .987), 'wq': (.798, .82, 1.016), 'w2b': (.808, -.03, 1.082), 'w2a': (.808, -.198, 1.093),
    'w1b': (.806, -1.01, 1.137), 'w1a': (.804, -1.17, 1.146), 'w0': (.795, -1.378, 1.185), 'wt': (.722, -1.707, 1.418), 't0': (.688, -1.616, 1.531),
    't1a': (.672, -1.157, 1.592), 't1b': (.670, -1.01, 1.597), 't2a': (.668, -.198, 1.603), 't2b': (.668, -.03, 1.593), 't3': (.680, .385, 1.513), 't4': (.722, .80, 1.335),
    # shoulder, ending at the front tip of the tail lamp
    'h4': (.822, 1.28, .860), 'h3': (.838, -.11, .945), 'h2': (.840, -1.20, 1.030), 'T': (.822, -1.663, 1.046),
    # doors
    'd1': (.8475, -.93, .570), 'd2': (.8475, -.11, .490), 'd3': (.8475, .84, .370), 'l1': (.816, -.95, .265), 'l2': (.816, .93, .265),
    # bonnet
    'HC': (0, 1.66, 1.072), 'HE': (.715, 1.53, .995), 'HM0': (0, 1.84, 1.000), 'HM1': (.50, 1.78, .978), 'HL': (0, 2.060, .880),
    # headlight outline
    'P1': (.785, 1.556, .954), 'P12': (.655, 1.82, .922), 'P2': (.450, 2.030, .862), 'P3': (.440, 2.085, .700), 'P4': (.805, 1.720, .820),
    # nose: grille foot G, bumper crease A, intake Q and N, lip L and Z
    'G0': (0, 2.150, .570), 'Gm': (.330, 2.115, .570), 'A0': (.560, 2.075, .560), 'A': (.812, 1.915, .560),
    'Q0': (0, 2.166, .425), 'Q1': (.480, 2.105, .425), 'N1': (.790, 1.950, .425), 'Q3': (0, 2.115, .265), 'Q2': (.560, 2.035, .265), 'N2': (.800, 1.930, .305),
    'L0': (0, 2.173, .245), 'L1': (.560, 2.090, .240), 'L2': (.815, 1.940, .285), 'Z0': (0, 2.158, .188), 'Z1': (.560, 2.076, .186), 'Z2': (.818, 1.920, .186),
    # tail lamp: top K, corner of the window GB1, inner tongue I, middle line D, foot J and O
    'K1': (.678, -1.917, 1.285), 'K2': (.740, -1.870, 1.285), 'GB1': (.690, -1.966, 1.183), 'I1': (.500, -2.009, 1.122), 'I2': (.434, -2.050, 1.043), 'I3': (.500, -2.052, .972),
    'D1': (.660, -2.005, 1.055), 'D2': (.785, -1.935, 1.055), 'J1': (.655, -2.018, .965), 'O2': (.785, -1.945, .962), 'O1': (.824, -1.820, .975),
    # tailgate and rear bumper
    'GB0': (0, -2.050, 1.107), 'M0': (0, -2.076, .960), 'U0': (0, -2.090, .730), 'U': (.650, -2.040, .720), 'B0': (0, -2.080, .400), 'B1': (.590, -2.045, .400),
    'C2': (.822, -1.960, .720), 'C3': (.8475, -1.700, .705), 'E0': (0, -2.093, .345), 'E1': (.590, -2.060, .345), 'E2': (.828, -1.975, .335),
    'F0': (0, -2.040, .285), 'F1': (.580, -2.005, .255), 'F2': (.815, -1.930, .236),
}
ARCH = [(-.382, .19), (-.372, .38), (-.265, .585), (-.100, .672), (.100, .672), (.265, .585), (.372, .38), (.382, .19)]

BODY = '''RF0 RF1 RN1 RN0|RN0 RN1 RM1 RM0|RM0 RM1 RR1 RR0|RR0 RR1 RB1 RB0
RF1 WB1 t4|WB1 w6 t4|RF1 t4 t3|RF1 t3 RN1|RN1 t3 t2b|RN1 t2b t2a RM1|RM1 t2a t1b|RM1 t1b t1a RR1|RR1 t1a t0 RB1|RB1 t0 wt GT1|GT1 wt K2 K1|wt w0 T K2
w6 w5 h4|w5 wq h4|wq w2b h3 h4|w2b w2a h3|w2a w1b h2 h3|w1b w1a h2|w1a w0 h2|w0 h2 T
WB1 w6 P1 HE|w6 h4 P1|HE P1 P12|HE P12 HM1|HM1 P12 P2
h2 h3 d2 d1|h3 h4 d3 d2|d1 d2 l1|d2 l2 l1|d2 d3 l2|l1 l2 f0 r7|r6 l1 r7|l2 f1 f0
h4 f2 d3|h4 f3 f2|h4 P1 f4 f3|P1 f5 f4|P1 P4 f5|d3 f2 f1 l2
h2 d1 r5|r5 d1 l1 r6|h2 r5 r4|h2 r4 r3|h2 r3 T|T r3 C3|C3 r3 r2|T C3 O1|O1 C3 C2|O1 C2 O2|O2 C2 U J1'''
BONNET = 'WB0 WBm HC|WBm HE HC|WBm WB1 HE|HC HE HM1|HC HM1 HM0|HM0 HM1 HL|HM1 P2 HL'
TAILGATE = 'RB0 RB1 SP1 SP0|RB1 SP1 SD1 GT1|GB0 I1 I2|GB0 I2 M0|M0 I2 I3|M0 I3 U|I3 J1 U|M0 U U0|U0 U B1|U0 B1 B0'
REAR_WINDOW = 'GT0 GT1 K1 GB1 I1 GB0'  # flat
BUMPER_FRONT = '''Gm G0 Q0 Q1|P3 Gm Q1 A0|P3 A0 A|P3 A P4|A0 Q1 N1 A|P4 A f6 f5|A N1 f6|N1 N2 f7 f6|N2 L2 Z2 f7
L0 L1 Z1 Z0|L1 L2 Z2 Z1'''
INTAKE = 'Q0 Q1 Q2 Q3|Q1 N1 N2 Q2'
LEDGE = 'Q3 Q2 L1 L0|Q2 N2 L2 L1'
BUMPER_REAR = 'U C2 E2 B1|B1 E2 E1|B0 B1 E1 E0|C2 C3 r2|C2 r2 r1 E2|E2 r1 r0 F2|E0 E1 F1 F0|E1 E2 F2 F1'
GLASS = 'RF0 RF1 WBm WB0|RF1 WB1 WBm|w2b wq t3 t2b|wq t4 t3|wq w5 w6 t4|w1b w2a t2a t1b|w1a w0 t0 t1a|w0 wt t0'
PILLAR = 'w2a w2b t2b t2a|w1a w1b t1b t1a'
GRILLE = 'P2 HL G0 Gm|P2 Gm P3'
HEADLIGHT = 'P1 P12 P4|P2 P3 P4|P2 P4 P12'
TAILLIGHT = 'GB1 D1 I2 I1|K2 T D2|I2 D1 J1 I3|D1 D2 O2 J1|D2 T O1 O2'
TAILLIGHT_LIT = 'K1 K2 D2 GB1|GB1 D2 D1'
FLOOR = 'Z0 Z1 Z2 f7|F0 F1 F2 r0'


def draw(px, line, grid):
    SIDE, TOP, FRONT, REAR = views()
    gap = .42
    side = lambda *yz: [(0, y, z) for y, z in yz]
    line(SIDE, side((-1.18, 1.60), (-1.20, 1.14), (-1.19, .78), (-1.03, .56), (-.93, .30), (-.90, .262), (.90, .262), (.945, .32), (.965, .70), (.955, 1.00)), 1.8, gap)  # doors
    line(SIDE, side((-.10, 1.09), (-.095, .262)), 1.8, gap)
    line(SIDE, side((-.03, 1.60), (-.05, 1.655)), 1.4, .55); line(SIDE, side((-1.05, 1.60), (-1.07, 1.67)), 1.4, .55)
    line(SIDE, side((1.715, .815), (1.637, .60)), 1.8, .5)  # tops of the bumpers
    for s in (1, -1):
        line(TOP, [(s * P[k][0], P[k][1], 0) for k in ('WB1', 'HE', 'HM1', 'P2')], 3, .45)  # bonnet: the line straddles the real edge
        line(TOP, [(s * (P[k][0] - .018), P[k][1], 0) for k in ('RF1', 'RN1', 'RM1', 'RR1', 'RB1')], 2.5, .22)  # the roof gutters
        for x in (.18, .38): line(TOP, [(s * x, .02, 0), (s * x, -1.45, 0)], 2, .84)
        line(REAR, [(s * P[k][0], 0, P[k][2]) for k in ('J1', 'U', 'B1', 'B0')], 3, gap)  # tailgate
        line(REAR, [(s * .37, 0, .90), (s * .27, 0, .695), (0, 0, .695)], 2.5, .68)  # plate recess
        for z, x in ((.690, .415), (.650, .38), (.610, .345)): line(FRONT, [(0, 0, z), (s * x, 0, z)], 2.5, .35)  # slats, on black
        for z in (.385, .345, .305): line(FRONT, [(0, 0, z), (s * .52, 0, z)], 2.5, .4)
        line(FRONT, [(s * .53, 0, .42), (s * .62, 0, .27)], 2.5, .35)


def squash(p, z, fixed=()):
    """Fits the shared engine or its bay, made for a long nose, into this short one: the back of it goes under the windscreen. Points in fixed stay."""
    for pts, _, _ in p.faces:
        for q in pts:
            if not any((Vector((abs(q.x), q.y, q.z)) - f).length < 1e-4 for f in fixed): q.y, q.z = 1.10 + (q.y - 1.02) * .80, 1.01 if abs(q.z - .862) < 1e-4 else q.z + z  # .862: the suspension towers, up clear of the lining


def cabin(p):
    """What the open tailgate shows: a low load floor, the backs of the seats, and the trim up both sides to the roof."""
    v = {k: tuple(V[k]) for k in ('RB0', 'RB1', 'GT1', 'K1', 'GB1', 'I1', 'I2', 'I3', 'J1', 'U', 'B1', 'B0')}
    top, bar, sill, foot, waist = (.53, -1.10, 1.60), (.54, -1.02, .47), (.54, -1.98, .46), (0, -2.01, .46), (.575, -1.78, 1.05)
    mid = Vector((0, -1.55, 1.0))
    rim = [v[k] for k in ('RB1', 'GT1', 'K1', 'GB1', 'I1', 'I2', 'I3', 'J1', 'U')]
    tub(p, [(v['RB0'], v['RB1'], top, (0, -1.10, 1.63)), (v['RB1'], waist, top), (top, waist, bar), (waist, sill, bar), (v['U'], v['B1'], sill, waist), (v['B1'], v['B0'], foot, sill)]
        + [(a, b, waist) for a, b in zip(rim, rim[1:])], 'carpet', mid)
    p.face([bar, sill, foot, (-.54, -1.98, .46), (-.54, -1.02, .47)], 'bay', centre=mid, inward=True)
    p.face([(-.54, -1.02, .47), bar, top, (0, -1.10, 1.63), (-.53, -1.10, 1.60)], 'carpet', centre=mid, inward=True)
    for x in (-.27, .27):  # rear seats
        p.box((x - .24, x + .24), (-1.26, -1.06), (.47, 1.12), 'cover', (.96, .7), 'bf')
        p.box((x - .11, x + .11), (-1.22, -1.12), (1.14, 1.30), 'cover', (.9, .7), 'bf')
    p.box((-.40, .40), (-1.85, -1.45), (.468, .478), 'plastic', skip='b')  # the hatch over the repair kit


def behind_tail(p):
    """The structure under the rear bumper: the load floor is low here, so the beam sits lower than on the other cars."""
    c = Vector((0, -1.3, .45))
    for s in (1, -1):
        p.face([(s * .56, -1.757, .24), (s * .80, -1.757, .24), (s * .80, -1.757, .76), (s * .56, -1.757, .76)], 'well', centre=c)
        p.face([(s * .56, -1.757, .24), (s * .56, -1.95, .29), (s * .56, -1.95, .72), (s * .56, -1.757, .72)], 'bay', centre=c)
        p.box((s * .40 - .05, s * .40 + .05), (-1.99, -1.95), (.31, .39), 'iron', skip='btf')
    p.face([(-.56, -1.95, .29), (.56, -1.95, .29), (.56, -1.95, .45), (-.56, -1.95, .45)], 'bay', centre=c)
    p.face([(-.56, -1.757, .24), (.56, -1.757, .24), (.56, -1.95, .29), (-.56, -1.95, .29)], 'floor', centre=c)
    p.box((-.56, .56), (-2.02, -1.99), (.305, .39), 'steel')


def inset(part, names, size, mat, lift=.006):
    """The same face, smaller, just clear of the skin: the lit part of a lamp."""
    pts = [V[k] for k in names.split()]
    mid, n = sum(pts, Vector()) / len(pts), sum((a.cross(b) for a, b in zip(pts, pts[1:] + pts[:1])), Vector()).normalized()
    if n.dot(mid - spine(mid)) < 0: n = -n
    both(part, [mid + (q - mid) * size + n * lift for q in pts], mat)


def both_sides(p, pts, mat, centre):
    """A face and its mirror image, each turned away from a centre on its own side."""
    for s in (1, -1): p.face([(q[0] * s, q[1], q[2]) for q in pts], mat, centre=Vector((centre.x * s, centre.y, centre.z)))


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    use(P, ARCH, AXLE, (TYRE_R, .185), scale=200, middle=.72, tall=1.73, half=.87, longest=2.30, top=358, ends=726, rim_x=(.830, .8475), low=.236)
    atlas = sheet('fread_atlas', draw)
    paint = material('Body', 'F2F4F7', .42, image=atlas)
    trim = material('Trim', '23272E', .7, image=atlas)
    glass = material('Glass', '182028', .16)
    rim = material('Wheels', '8A8F95', .5)
    rubber = material('Tyres', '17191D', .9)
    mech = material('Mechanical', 'FFFFFF', .6, image=atlas)
    number = material('Plate', 'FFFFFF', .5, image=plate_image('STR 4175 R'))
    red, lamp_red = material('Taillights', 'E53935', .4, glow=.8), material('TaillightHousing', '8E1A20', .45)
    white, lamp_dark = material('Headlights', 'E8EDEF', .3, glow=.8), material('HeadlightHousing', '2B2F36', .5)

    root = bpy.data.objects.new('Fread', None)
    bpy.context.collection.objects.link(root)
    parts = []

    def part(name, origin=(0, 0, 0), parent=None):
        parts.append(Part(name, origin, parent))
        return parts[-1]

    body = part('Body'); body.named(BODY, paint)
    bonnet = part('Bonnet', (0, V['WB1'].y, V['WB1'].z)); bonnet.named(BONNET, paint)
    # The tailgate hinges at the back of the roof and takes the spoiler and the rear window with it: turn about X, - to open.
    lid = part('Boot_Lid', (0, V['RB1'].y, V['RB1'].z)); lid.named(TAILGATE, paint); lid.named(REAR_WINDOW, glass)
    lid.named('SP0 SP1 SD1 SD0', paint, uvs=[(.985, .985)] * 4)  # a blank corner of the sheet: the rear view has no room this high
    lid.named('SD0 SD1 GT1 GT0', trim, centre=Vector((0, -1.80, 1.75)))
    front = part('Bumper_Front'); front.named(BUMPER_FRONT, paint); front.named(INTAKE, trim); front.named(LEDGE, paint, centre=Vector((0, 1.9, 0)))
    rear = part('Bumper_Rear'); rear.named(BUMPER_REAR, paint)
    nose = part('Trim'); nose.named(GRILLE + '|' + PILLAR, trim)
    heads = part('Lights_Front'); heads.named(HEADLIGHT, lamp_dark)
    tails = part('Lights_Rear'); tails.named(TAILLIGHT, lamp_red); tails.named(TAILLIGHT_LIT, red)
    glazing = part('Glass'); glazing.named(GLASS, glass)
    skin = cast(*parts)
    bonnet.lined(); lid.lined()

    # Grille: a bright bar along the bonnet's edge, a second through the blank square, black slats below.
    lay(nose, skin, 'front', [(0, .868), (.435, .848), (.435, .822), (0, .842)], 'tank', .010)
    lay(nose, skin, 'front', [(0, .772), (.432, .772), (.432, .738), (0, .738)], 'tank', .010)
    q = skin((0, 4, .80), (0, -1, 0)).y
    square = lambda y, z, r, lean: [(x * r, y + u * r * lean, z + u * r) for x, u in ((1, .7), (.7, 1), (-.7, 1), (-1, .7), (-1, -.7), (-.7, -1), (.7, -1), (1, -.7))]
    nose.face(square(q + .016, .800, .096, -.29), trim); nose.face(square(q + .021, .800, .083, -.29), 'tank'); nose.face(square(q + .026, .800, .064, -.29), trim)

    # Tailgate: blank square, the bar over the plate, and the high brake lamp.
    lid.face(square(-2.076, 1.030, .050, -.16), trim)
    x, y0, y1 = .385, -2.060, -2.098
    lid.face([(-x, y0, .952), (x, y0, .952), (x - .02, y1, .944), (-x + .02, y1, .944)], trim, centre=Vector((0, -2.05, .90)))
    lid.face([(-x + .02, y1, .944), (x - .02, y1, .944), (x - .03, y1 + .002, .912), (-x + .03, y1 + .002, .912)], trim)
    lid.face([(-x, y0, .905), (x, y0, .905), (x - .03, y1 + .002, .912), (-x + .03, y1 + .002, .912)], trim, centre=Vector((0, -2.05, .96)))
    for s in (1, -1): lid.face([(s * x, y0, .952), (s * (x - .02), y1, .944), (s * (x - .03), y1 + .002, .912), (s * x, y0, .905)], trim, centre=Vector((0, -2.05, .93)))
    lay(lid, skin, 'rear', [(0, 1.634), (.21, 1.626), (.21, 1.606), (0, 1.612)], lamp_red, .004)
    lay(rear, skin, 'rear', [(.758, .685), (.788, .685), (.800, .430), (.772, .430)], lamp_red, .007)  # reflectors

    for tag, owner, y, z, lean, s in (('Front', front, 2.166, .412, 0, 1), ('Rear', lid, -2.090, .822, -.002, -1)):
        q = part(f'Plate_{tag}', (0, y, z), owner)  # its texture fills the face, so the game's own plate drawing can replace it
        w, h, c = .26, .0585, Vector((0, y - s * .1, z))
        at = lambda x, up, d: (-x * s, y + s * d + lean * up, z + up * h)  # x runs left to right as read
        f = [at(-w, -1, .012), at(w, -1, .012), at(w, 1, .012), at(-w, 1, .012)]
        b = [at(-w, -1, -.03), at(w, -1, -.03), at(w, 1, -.03), at(-w, 1, -.03)]
        q.face(f[::-1] if s > 0 else f, number, centre=c, uvs=[(0, 1), (1, 1), (1, 0), (0, 0)] if s > 0 else [(0, 0), (1, 0), (1, 1), (0, 1)])
        for i in range(4): q.face([f[i], f[(i + 1) % 4], b[(i + 1) % 4], b[i]], 'plastic', centre=Vector((0, y, z)))

    lay(nose, skin, 'side', [(.775, 1.028), (.830, 1.024), (.655, 1.382), (.610, 1.400)], trim, .005)  # bar of the quarter window
    lay(nose, skin, 'side', [(-1.205, 1.038), (-1.205, 1.054), (-1.640, 1.062), (-1.640, 1.048)], trim, .003)  # the rail the sliding door runs in
    for y, z in ((.085, .995), (-.280, 1.018)):  # door handles: a ridge standing off the door
        at = lambda dy, dz, out: (skin((3, y + dy, z + dz), (-1, 0, 0)).x + out, y + dy, z + dz)
        a, b, c, d = at(-.125, .024, -.004), at(.125, .018, -.004), at(.125, -.024, -.004), at(-.125, -.018, -.004)
        r0, r1 = at(-.09, .004, .026), at(.09, -.002, .026)
        for pts in ([a, b, r1, r0], [d, c, r1, r0], [a, d, r0], [b, c, r1]): both(nose, pts, paint)

    # Lamps: two slanting reflectors by the grille, the projector, a bright line underneath and the amber end.
    both(heads, on('P2 P3 P4', (.88, .05, .07), (.06, .87, .07), (.05, .68, .27), (.68, .05, .27)), white)
    both(heads, on('P2 P3 P4', (.60, .04, .36), (.04, .62, .34), (.03, .50, .47), (.48, .03, .49)), white)
    both(heads, on('P2 P4 P12', (.48, .46, .06), (.06, .88, .06), (.05, .47, .48), (.42, .06, .52)), white)
    both(heads, on('P1 P12 P4', (.80, .10, .10), (.42, .50, .08), (.36, .10, .54)), 'orange')
    inset(tails, 'GB1 D1 I2 I1', .84, red)
    for names in ('I2 D1 J1 I3', 'D1 D2 O2 J1'): inset(tails, names, .78, 'tank')

    under = part('Underside')
    for a, axle in (('f', AXLE), ('r', -AXLE)):
        for names in lowpoly.WELLS.split('|'):
            if names[0] == a:
                for s in (1, -1): under.face([(V[k].x * s, V[k].y, V[k].z) for k in names.split()], 'well', centre=Vector((s * .8, axle, .30)), inward=True)
    for names, owner in zip(FLOOR.split('|'), (front, rear)):  # nose and tail, each one face across the car, leaving with its bumper
        half = [V[k] for k in names.split()]
        owner.face(half + [(-p.x, p.y, p.z) for p in half[:0:-1]], 'floor')
    flat = lambda x, y0, y1, z0=.19: under.face([(-x, y0, z0), (x, y0, z0), (x, y1, .19), (-x, y1, .19)], 'floor')
    flat(.83, V['r7'].y, V['f0'].y); flat(.56, V['f0'].y, V['f7'].y); flat(.56, V['r0'].y, V['r7'].y, .236)

    detail = part('Underside_Detail'); lowpoly.underside(detail)
    for pts, _, _ in detail.faces:
        for q in pts:
            q.z = .188 - (.20 - q.z) * .6  # flatter: nothing hangs below the sills
            if q.y > 1.7: q.y = 1.7 + (q.y - 1.7) * .8
            if q.y < -1.7: q.y, q.z = -1.7 + (q.y + 1.7) * .42, q.z + .075  # silencer and pipe tucked up behind the bumper
    bay, motor, inverter = part('Engine_Bay'), part('Engine'), part('Engine_Hybrid')
    lowpoly.engine_bay(bay); squash(bay, .08, [V[k] for k in ('WB0', 'WBm', 'WB1', 'HE', 'HM1', 'P2', 'HL')])
    lowpoly.engine(motor); squash(motor, .08)
    lowpoly.engine_hybrid(inverter); squash(inverter, .08)
    cabin(part('Boot_Bay'))
    back = part('Behind_Front'); lowpoly.behind(back, 1, nose=(1.757, 1.945, .50, .66))
    for pts, _, _ in back.faces:
        for q in pts:
            if abs(q.y - 1.757) < 1e-5 and q.z > .55: q.z = .82 if abs(q.x) < .6 else .78  # up behind the lamps
            elif q.z > .65: q.z = .74
            q.x = max(-.78, min(.78, q.x))
    in_ = Vector((.012, 0, 0))
    both_sides(back, [(.78, 1.757, .50), (.78, 1.757, .78), V['P4'] - in_, V['f5'] - in_], 'well', Vector((.5, 1.6, .7)))  # from there back to the wing
    behind_tail(part('Behind_Rear'))

    for tag, s in (('R', 1), ('L', -1)):  # the game puts its own mirrors, with a picture in them, where these are
        m = part(f'Mirror_{tag}', (s * .80, .75, 1.04))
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
        parts.append(wheel(f'Wheel_{tag}', x * TRACK_HALF, y * AXLE, (rubber, rim), 6))

    save('Fread', parts, root, mech, HERE)


main()
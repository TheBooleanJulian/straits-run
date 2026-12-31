"""Builds the low-poly Doyoda Sienda and writes sienda.blend and sienda.glb next to this file.

    blender --background --factory-startup --python models/sienda/build_sienda.py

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

# 4.26 m long, 1.695 m wide, 1.695 m tall, 2.75 m between the axles. Measured off the sheet's side view against the wheelbase; its overhangs are drawn
# about a tenth short of the stated length, so they are stretched to it.
AXLE, TYRE_R, TRACK_HALF = 1.375, .30, .735


def along(a, b, t): return tuple(p + (q - p) * t for p, q in zip(a, b))


def lamp(x, z): return x, 1.72 + (.73 - x) * .89 + (.975 - z) * .28, z  # the headlamp's face is one flat plane


# ---------------------------------------------------------------- points (right-hand side)
P = {
    # roof, front to back: 0 = centre line, 1 = edge
    'RF0': (0, .500, 1.530), 'RF1': (.595, .470, 1.508), 'RN0': (0, .12, 1.638), 'RN1': (.600, .12, 1.600), 'RM0': (0, -.60, 1.695), 'RM1': (.605, -.60, 1.655),
    'RR0': (0, -1.45, 1.672), 'RR1': (.605, -1.35, 1.635), 'RB0': (0, -1.915, 1.575), 'RB1': (.580, -1.870, 1.553),
    # windscreen base
    'WB0': (0, 1.24, 1.112), 'WBm': (.42, 1.18, 1.110), 'WB1': (.700, 1.02, 1.098),
    # side window outline: w = bottom, t = top (a/b either side of the door pillar); it steps up behind the sliding door
    'w0': (.765, -1.765, 1.180), 'w1a': (.782, -1.277, 1.176), 'w1b': (.795, -1.170, 1.093), 'w2a': (.800, -.200, 1.045), 'w2b': (.800, -.050, 1.040),
    'w3': (.791, .911, 1.018), 'w4': (.762, 1.040, 1.085),
    't0': (.690, -1.765, 1.528), 't1': (.655, -1.170, 1.574), 't2a': (.650, -.200, 1.580), 't2b': (.650, -.075, 1.572), 't3': (.645, .300, 1.500), 't4': (.690, .690, 1.325),
    # shoulder
    'h1': (.830, -1.800, .840), 'h2': (.834, -1.170, .870), 'h3': (.834, -.070, .860), 'h4': (.828, .930, .860), 'h5': (.826, 1.420, .800),
    # doors: one flat plane, which carries the moulding
    'd1': (.8475, -.860, .620), 'd3': (.8475, .930, .620), 'l1': (.836, -.950, .270), 'l2': (.836, .950, .270),
    # bonnet
    'HC': (0, 1.55, 1.075), 'HE': (.725, 1.47, 1.008), 'HM0': (0, 1.86, .985), 'HM1': (.42, 1.79, .996), 'HL': (0, 2.042, .892),
    # headlight outline
    'P1': (.800, 1.50, .960), 'P12': lamp(.745, .986), 'P13': lamp(.545, .968), 'P2': lamp(.455, .905), 'Pb': lamp(.462, .838), 'P3': lamp(.530, .772), 'P4': lamp(.725, .762), 'P5': lamp(.795, .850),
    # nose: G top of the grille, R its bar, Q its foot, O outside of the light surround
    'G0': (0, 2.085, .745), 'Gm': (.300, 2.070, .745), 'G1': (.470, 2.030, .745), 'R0': (0, 2.118, .635), 'Rm': (.320, 2.098, .635),
    'Q1': (.580, 2.010, .565), 'Q2': (.580, 2.010, .370), 'Q3': (.500, 2.050, .285), 'Qm': (.320, 2.108, .285), 'Q0': (0, 2.130, .285),
    'O1': (.632, 1.985, .585), 'O2': (.632, 1.985, .350), 'O3': (.535, 2.035, .258),
    'N1': (.785, 1.820, .620), 'N2': (.780, 1.830, .360), 'Z0': (0, 2.090, .230), 'Z1': (.535, 2.000, .230), 'Z2': (.765, 1.800, .230),
    # tail: lamp outline, foot of the black band, crease, foot of the tailgate
    'LT2': (.655, -1.830, 1.542), 'LB0': (0, -2.115, .975), 'LB1': (.600, -2.060, .975), 'LB2': (.722, -1.975, .985), 'LBs': (.787, -1.865, 1.015),
    'K0': (0, -2.130, .665), 'K1': (.630, -2.070, .665), 'K2': (.735, -2.005, .665), 'K3': (.812, -1.925, .645),
    'M0': (0, -2.122, .395), 'M1': (.630, -2.064, .395),
    'E0': (0, -2.120, .315), 'E1': (.630, -2.060, .315), 'E2': (.732, -1.995, .315), 'E3': (.808, -1.915, .345),
    'F0': (0, -2.060, .235), 'F1': (.600, -2.010, .235), 'F2': (.762, -1.880, .228),
}
P['R1'] = along(P['G1'], P['Q1'], .58)
P['GB0'], P['GB1'] = along(P['RB0'], P['LB0'], .78), along(P['RB1'], P['LB1'], .78)
ARCH = [(-.365, .21), (-.360, .380), (-.265, .560), (-.100, .650), (.100, .650), (.265, .560), (.360, .380), (.365, .21)]

BODY = '''RF0 RF1 RN1 RN0|RN0 RN1 RM1 RM0|RM0 RM1 RR1 RR0|RR0 RR1 RB1 RB0
RF1 WB1 w4 t4|RF1 t4 t3|RF1 t3 RN1|RN1 t3 t2b|RN1 t2b RM1|RM1 t2b t2a|RM1 t2a t1 RR1|RR1 t1 t0|RR1 t0 LT2 RB1
w1b w2a h3 h2|w2a w2b h3|w2b w3 h4 h3|w3 w4 h4|h2 h3 d1|h3 d3 d1|h3 h4 d3|d1 d3 l2 l1|l1 l2 f0 r7|r6 l1 r7|l2 f1 f0
w0 w1a h2 h1|w1a w1b h2|w0 h1 LBs|LBs h1 K3|h1 r3 K3|h1 r4 r3|h1 h2 r4|h2 r5 r4|h2 d1 r5|r5 d1 l1 r6|LBs K3 K2 LB2|LB2 K2 K1 LB1
h4 f2 d3|d3 f2 f1 l2|h4 h5 f3 f2|h5 f4 f3|w4 h5 h4|w4 P1 h5|P1 P5 h5|P5 f4 h5|P5 f5 f4|WB1 w4 P1 HE|HE P1 P12'''
BONNET = 'WB0 WBm HC|WBm HE HC|WBm WB1 HE|HC HE HM1|HC HM1 HM0|HE P12 HM1|HM1 P12 P13|HM0 HM1 HL|HM1 P2 HL|HM1 P13 P2'
TAILGATE = 'LB0 LB1 K1 K0|K0 K1 M1 M0'
BAND = 'GB0 GB1 LB1 LB0'
REAR_WINDOW = 'RB0 RB1 GB1 GB0'
BUMPER_FRONT = '''P3 P4 O1 G1|P4 N1 O1|P4 P5 f5 N1|O1 N1 N2 O2|N1 f5 f6 N2|N2 f6 f7 Z2|O2 N2 Z2|O2 Z2 Z1 O3
G1 Q1 O1|Q1 Q2 O2 O1|Q2 Q3 O3 O2|Q3 Z1 O3|Qm Z1 Q3|Q0 Qm Z1 Z0'''
GRILLE = 'G0 Gm Rm R0|Gm G1 R1 Rm|R0 Rm Qm Q0|Rm R1 Q1 Q2|Rm Q2 Q3 Qm'
BUMPER_REAR = 'K1 K2 E2 E1|K1 E1 M1|K2 K3 E3 E2|M0 M1 E1 E0|E0 E1 F1 F0|E1 E2 F2 F1|E2 E3 F2|E3 r1 r0 F2'
CLADDING = 'K3 r3 r2|K3 r2 r1 E3'  # the black corner behind the back wheel
GLASS = 'RF0 RF1 WBm WB0|RF1 WB1 WBm|w0 w1a t1 t0|w1a w1b t1|w1b w2a t2a t1|w2b t3 t2b|w2b w3 t4 t3|w3 w4 t4'
PILLAR = 'w2a w2b t2b t2a'
NOSE = 'P2 HL G0 Gm|P2 Gm Pb|Pb Gm G1 P3'
HEADLIGHT = 'P1 P12 P5|P12 P13 P2 Pb P3 P4 P5'
TAILLIGHT = 'RB1 LT2 LB2 LB1 GB1|LT2 t0 w0|LT2 w0 LBs LB2'
FLOOR = 'Z0 Z1 Z2 f7|F0 F1 F2 r0'


def draw(px, line, grid):
    SIDE, TOP, FRONT, REAR = views()
    gap = .42
    side = lambda *yz: [(0, y, z) for y, z in yz]
    line(SIDE, side((-1.17, 1.10), (-1.17, .80), (-1.12, .69), (-1.00, .50), (-.945, .30), (-.90, .25), (.85, .25), (.915, .29), (.925, .70), (.915, 1.02)), 1.8, gap)  # doors
    line(SIDE, side((-.125, 1.05), (-.075, .80), (-.065, .25)), 1.8, gap)
    line(SIDE, side((-1.835, .956), (-1.17, .950)), 5.5, .10)  # the sliding door's rail
    line(SIDE, side((1.70, .85), (1.64, .56)), 1.8, .5)  # top of the front bumper
    for s in (1, -1):
        line(TOP, [(s * P[k][0], P[k][1], 0) for k in ('WB1', 'HE', 'P12', 'P13', 'P2')], 3, .45)  # bonnet: the line straddles the real edge
        line(TOP, [(s * .53, .47, 0), (s * .55, -1.80, 0)], 2, .45)  # roof seams and ribs
        for x in (.12, .34): line(TOP, [(s * x, -.05, 0), (s * x, -1.35, 0)], 2, .78)
        line(REAR, [(s * P[k][0], 0, P[k][2]) for k in ('LB1', 'K1', 'M1', 'M0')], 3, gap)
        line(REAR, [(0, 0, .775), (s * .29, 0, .775), (s * .32, 0, .975)], 2.5, .66)  # the recess for the plate
        for z in (.715, .690, .665): line(FRONT, [(0, 0, z), (s * (.46 + (.745 - z) * .5), 0, z)], 2, .35)  # slats
        for z in (.375, .345, .315): line(FRONT, [(0, 0, z), (s * .50, 0, z)], 2, .35)


def cabin(p):
    """What the open tailgate shows: the load floor, the backs of the rear seats, and the trim up both sides to the roof."""
    rb0, rb1, gb1, lb1, k1, m1, m0 = (tuple(V[k]) for k in ('RB0', 'RB1', 'GB1', 'LB1', 'K1', 'M1', 'M0'))
    top, bar, sill, waist = (.555, -1.10, 1.56), (.55, -1.02, .64), (.55, -1.985, .61), (.60, -1.86, 1.02)
    mid = Vector((0, -1.6, 1.05))
    tub(p, [(rb0, rb1, top, (0, -1.10, 1.60)), (rb1, waist, bar, top), (rb1, gb1, waist), (gb1, lb1, waist), (lb1, k1, waist), (k1, sill, waist), (k1, m1, sill), (waist, sill, bar)], 'carpet', mid)
    tub(p, [(m1, sill, (0, -2.04, .61), m0)], 'plastic', Vector((0, -2.6, 1.5)))  # the sill, which faces backwards
    p.face([bar, sill, (0, -2.04, .61), (-.55, -1.985, .61), (-.55, -1.02, .64)], 'bay', centre=mid, inward=True)
    p.face([(-.55, -1.02, .64), (.55, -1.02, .64), top, (-.555, -1.10, 1.56)], 'carpet', centre=mid, inward=True)
    for x in (-.28, .28):  # rear seats
        p.box((x - .24, x + .24), (-1.22, -1.05), (.64, 1.16), 'cover', (.96, .7), 'bf')
        p.box((x - .11, x + .11), (-1.20, -1.09), (1.18, 1.33), 'cover', (.9, .7), 'bf')
    p.box((-.42, .42), (-1.75, -1.45), (.634, .642), 'plastic', skip='b')  # the hatch over the repair kit


def reshape(p, change):
    """Moves the corners of a shared part: change(q) alters each one in place. Corners are separate per face, so a rule must depend on the place alone."""
    for pts, _, _ in p.faces:
        for q in pts: change(q)


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    use(P, ARCH, AXLE, (TYRE_R, .185), scale=200, middle=.72, tall=1.75, half=.87, longest=2.17, top=366, ends=724, rim_x=(.822, .838))
    atlas = sheet('sienda_atlas', draw)
    paint = material('Body', 'F2F4F7', .42, image=atlas)
    trim = material('Trim', '24282D', .7, image=atlas)
    glass = material('Glass', '171D25', .16)
    rim = material('Wheels', '8A8F97', .5)
    rubber = material('Tyres', '17191D', .9)
    mech = material('Mechanical', 'FFFFFF', .6, image=atlas)
    number = material('Plate', 'FFFFFF', .5, image=plate_image('STR 4175 R'))
    red, lamp_red = material('Taillights', 'E53935', .4, glow=.8), material('TaillightHousing', '8E1A1E', .45)
    white, lamp_dark = material('Headlights', 'E8EDEF', .3, glow=.8), material('HeadlightHousing', '24282D', .5)

    root = bpy.data.objects.new('Sienda', None)
    bpy.context.collection.objects.link(root)
    parts = []

    def part(name, origin=(0, 0, 0), parent=None):
        parts.append(Part(name, origin, parent))
        return parts[-1]

    body = part('Body'); body.named(BODY, paint)
    bonnet = part('Bonnet', (0, V['WB1'].y, V['WB1'].z)); bonnet.named(BONNET, paint)
    # The tailgate hinges at the back of the roof and takes the rear window with it: turn about X, - to open.
    lid = part('Boot_Lid', (0, V['RB1'].y, V['RB1'].z)); lid.named(TAILGATE, paint); lid.named(BAND, trim); lid.named(REAR_WINDOW, glass)
    front = part('Bumper_Front'); front.named(BUMPER_FRONT, paint); front.named(GRILLE, trim)
    rear = part('Bumper_Rear'); rear.named(BUMPER_REAR, paint); rear.named(CLADDING, trim)
    nose = part('Trim'); nose.named(NOSE, paint); nose.named(PILLAR, trim)
    heads = part('Lights_Front'); heads.named(HEADLIGHT, lamp_dark)
    tails = part('Lights_Rear'); tails.named(TAILLIGHT, trim)
    glazing = part('Glass'); glazing.named(GLASS, glass)
    skin = cast(*parts)
    bonnet.lined(); lid.lined()

    # Black mouldings low on both doors, one long bar with rounded ends, and the bar behind the sliding door's glass.
    lay(body, skin, 'side', [(-.785, .365), (-.785, .420), (-.745, .463), (.720, .463), (.762, .420), (.762, .365), (.720, .320), (-.745, .320)], trim, .009)
    lay(nose, skin, 'side', [(-1.165, 1.100), (-.965, 1.090), (-.965, 1.570), (-1.165, 1.567)], trim, .004)

    # Front: a thin black bar from lamp to lamp, dipping to the blank oval in its middle.
    lay(nose, skin, 'front', [(0, .878), (.441, .890), (.402, .850), (0, .838)], trim, .010)  # in two pieces, because the nose bends beside the lamp
    lay(nose, skin, 'front', [(.441, .890), (.452, .891), (.459, .851), (.402, .850)], trim, .010)
    q = skin((0, 4, .850), (0, -1, 0)).y
    nose.face(oval(0, q + .018, .850, .128, .070, 10, -.40), trim, centre=Vector((0, 1.5, .85)))
    nose.face(oval(0, q + .026, .850, .098, .050, 10, -.40), rim, centre=Vector((0, 1.5, .85)))

    # The dark line outside the light surround of the grille.
    near, far = [(.468, .752), (.634, .588), (.634, .348), (.552, .274)], [(.492, .757), (.654, .594), (.654, .342), (.572, .262)]
    for i in range(3): lay(front, skin, 'front', [near[i], near[i + 1], far[i + 1], far[i]], trim, .008)

    # Headlamps: a ring of light in two strokes round a dark middle.
    out = [(.738, .962), (.562, .945), (.486, .892), (.488, .858), (.545, .797), (.712, .787), (.765, .862)]
    inn = [(.722, .928), (.577, .911), (.524, .880), (.525, .858), (.562, .829), (.695, .820), (.728, .868)]
    for i in (0, 1, 3, 4, 5): lay(heads, skin, 'front', [out[i], out[i + 1], inn[i + 1], inn[i]], white, .007)
    lay(heads, skin, 'front', [(.632 + .026 * math.cos(t), .866 + .021 * math.sin(t)) for t in (math.pi * k / 3 for k in range(6))], 'steel', .007)

    # Tail lamps: an upright L that wraps the corner, with a second upright inside it. u runs from the tailgate (0) round the corner (1) to the side (2).
    way = Vector((.6, -.8, 0))
    def tail(*uv):
        pts = []
        for u, v in uv:
            a, b = ('RB1', 'LB1') if u < 1 else ('LT2', 'LB2'), ('LT2', 'LB2') if u < 1 else ('t0', 'LBs')
            q = Vector(along(along(V[a[0]], V[a[1]], v), along(V[b[0]], V[b[1]], v), u % 1))
            pts.append(skin(q + way * .5, -way) + way * .010)
        both(tails, pts, red)
    tail((.22, .07), (.60, .07), (.60, .70), (.22, .70))
    tail((.76, .07), (1, .07), (1, .80), (.76, .80)); tail((1, .07), (1.42, .09), (1.42, .72), (1, .80))
    tail((.05, .82), (.76, .80), (1, .80), (1, .945), (.05, .955)); tail((1, .80), (1.42, .72), (1.30, .87), (1, .945))

    # Back: the blank oval on the black band, and an upright reflector either side of the tailgate.
    q = skin((0, -4, 1.036), (0, 1, 0)).y
    lid.face(oval(0, q - .012, 1.036, .088, .046, 10, .2), rim, centre=Vector((0, -1.5, 1.036)))
    lay(rear, skin, 'rear', [(.645, .610), (.690, .610), (.690, .415), (.645, .415)], lamp_red)

    for tag, owner, y, z, lean, s in (('Front', front, 2.133, .500, .001, 1), ('Rear', lid, -2.128, .862, -.003, -1)):
        q = part(f'Plate_{tag}', (0, y, z), owner)  # its texture fills the face, so the game's own plate drawing can replace it
        w, h, c = .26, .0585, Vector((0, y - s * .1, z))
        at = lambda x, up, d: (-x * s, y + s * d + lean * up, z + up * h)  # x runs left to right as read
        f = [at(-w, -1, .012), at(w, -1, .012), at(w, 1, .012), at(-w, 1, .012)]
        b = [at(-w, -1, -.03), at(w, -1, -.03), at(w, 1, -.03), at(-w, 1, -.03)]
        q.face(f[::-1] if s > 0 else f, number, centre=c, uvs=[(0, 1), (1, 1), (1, 0), (0, 0)] if s > 0 else [(0, 0), (1, 0), (1, 1), (0, 1)])
        for i in range(4): q.face([f[i], f[(i + 1) % 4], b[(i + 1) % 4], b[i]], 'plastic', centre=Vector((0, y, z)))

    for y, z in ((-.255, .905), (.085, .900)):  # door handles, back to back either side of the door gap
        x = skin((3, y, z), (-1, 0, 0)).x
        a, b, r0, r1 = (x - .006, y - .12, z), (x - .006, y + .12, z), (x + .024, y - .09, z), (x + .024, y + .09, z)
        up = .026
        for pts in ([(a[0], a[1], z + up), (b[0], b[1], z + up), r1, r0], [(a[0] + .003, a[1], z - up), (b[0] + .003, b[1], z - up), r1, r0],
                    [(a[0], a[1], z + up), (a[0] + .003, a[1], z - up), r0], [(b[0], b[1], z + up), (b[0] + .003, b[1], z - up), r1]):
            both(nose, pts, paint)

    foot, tip = [(.028, -1.36, 1.665), (.028, -1.60, 1.630)], [(0, -1.55, 1.735), (0, -1.61, 1.728)]  # aerial
    c, front_foot = Vector((0, -1.5, 1.66)), (0, -1.33, 1.665)
    both(body, [front_foot, foot[0], tip[0]], paint, centre=c); both(body, [foot[0], foot[1], tip[1], tip[0]], paint, centre=c)
    body.face([foot[1], tip[1], (-.028, -1.60, 1.630)], paint, centre=c)

    under = part('Underside')
    for a, axle in (('f', AXLE), ('r', -AXLE)):
        for names in lowpoly.WELLS.split('|'):
            if names[0] == a:
                for s in (1, -1): under.face([(V[k].x * s, V[k].y, V[k].z) for k in names.split()], 'well', centre=Vector((s * .8, axle, .30)), inward=True)
    for names, owner in zip(FLOOR.split('|'), (front, rear)):  # nose and tail, each one face across the car, leaving with its bumper
        half = [V[k] for k in names.split()]
        owner.face(half + [(-p.x, p.y, p.z) for p in half[:0:-1]], 'floor')
    flat = lambda x, y0, y1: under.face([(-x, y0, .21), (x, y0, .21), (x, y1, .21), (-x, y1, .21)], 'floor')
    flat(.822, V['r7'].y, V['f0'].y); flat(.56, V['f0'].y, V['f7'].y); flat(.56, V['r0'].y, V['r7'].y)

    detail = part('Underside_Detail'); detail.move = Vector((0, 0, .008)); lowpoly.underside(detail)
    def tuck(q):  # the undertray, silencer and tailpipe, drawn in under the short ends
        if q.y > 1.70: q.y = 1.70 + (q.y - 1.70) * .65
        if q.y < -1.60: q.y = -1.60 + (q.y + 1.60) * .58
        if q.z < .21: q.z = .21 - (.21 - q.z) * .4  # flatter, so nothing hangs in sight below the sills
    reshape(detail, tuck)

    # The shared engine and bay, back and up into the short, tall nose. The bay's rim follows the lamp's top edge.
    V['HM1'] = V['P12']
    bay, motor, inverter = part('Engine_Bay'), part('Engine'), part('Engine_Hybrid')
    for p, make in ((bay, lowpoly.engine_bay), (motor, lowpoly.engine), (inverter, lowpoly.engine_hybrid)): p.move = Vector((0, -.13, .10)); make(p)
    bay.move = Vector()
    bay.faces = [f for f in bay.faces if not (len(f[0]) == 6 and f[1] == 'steel')]  # the suspension towers would cut through this lining
    tub(bay, [[V[k] - Vector((0, .004, 0)) for k in ('P12', 'P13', 'P2')]], 'bay', Vector((0, 1.5, .6)))
    cabin(part('Boot_Bay'))

    back, tail_end = part('Behind_Front'), part('Behind_Rear')
    lowpoly.behind(back, 1, nose=(1.745, 1.935, .50, .76)); lowpoly.behind(tail_end, -1, tail=(1.745, 1.920, .55, .66))
    def fit_front(q):
        q.x = max(-.80, min(.80, q.x)); q.z = max(.235, q.z)
        if q.y < 1.75 and q.z > .6:  # up behind the lamps, its outer corner leaning back inside the wing
            q.z = .85
            if abs(q.x) > .7: q.x, q.y, q.z = math.copysign(.775, q.x), 1.655, .83
            else: q.x = math.copysign(.59, q.x)  # its inner corner stays behind the bay's lining
        if q.y > 1.935: q.y = 1.935 + (q.y - 1.935) * .7
    def fit_rear(q):
        q.x = max(-.80, min(.80, q.x)); q.z = max(.235, q.z)
        if abs(q.z - .62) < 1e-4: q.z = .655
        if q.y < -1.90 and q.z > .59: q.z = .59
    reshape(back, fit_front); reshape(tail_end, fit_rear)

    for tag, s in (('R', 1), ('L', -1)):  # the game puts its own mirrors, with a picture in them, where these are
        up = Vector((s * -.030, .015, .100))
        m = part(f'Mirror_{tag}', Vector((s * .82, .74, .95)) + up); m.move = up
        inn = [(.845, .79, .950), (.845, .79, 1.040), (.845, .65, 1.055), (.845, .65, .950)]
        mid = [(.930, .78, .940), (.930, .76, 1.075), (.930, .63, 1.090), (.930, .63, .940)]
        out = [(1.030, .70, .975), (1.025, .69, 1.035), (1.025, .63, 1.045), (1.030, .63, .970)]
        centre = Vector((s * .92, .71, 1.0))
        f = lambda pts, mat: m.face([(x * s, y, z) for x, y, z in pts], mat, centre=centre)
        for a, b in ((inn, mid), (mid, out)):
            f([a[0], a[1], b[1], b[0]], paint); f([a[1], a[2], b[2], b[1]], paint); f([a[0], a[3], b[3], b[0]], trim)
        f(out, paint); f(inn, trim)
        f([inn[2], mid[2], out[2], out[3], mid[3], inn[3]], glass)
        foot = [(.820, .78, .925), (.820, .67, .925), (.90, .67, .955), (.90, .78, .955)]
        low = [(.846, .77, .830), (.846, .69, .830)]
        f([foot[0], low[0], foot[3]], trim); f([low[0], low[1], foot[2], foot[3]], trim); f([foot[1], low[1], foot[2]], trim)

    for tag, x, y in (('FL', -1, 1), ('FR', 1, 1), ('RL', -1, -1), ('RR', 1, -1)):
        parts.append(wheel(f'Wheel_{tag}', x * TRACK_HALF, y * AXLE, (rubber, rim), 7))

    save('Sienda', parts, root, mech, HERE)


main()
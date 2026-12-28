"""Builds the low-poly Konna (the hybrid) and writes konna.blend and konna.glb next to this file.

    blender --background --factory-startup --python models/konna/build_konna.py

../konna_ev/build_konna_ev.py imports this and hands main() what the electric one does differently.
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

# 4.35 m long, 1.825 m wide, 1.585 m tall to the roof, 2.66 m between the axles. Measured off the sheet's side view against the wheelbase; its
# overhangs are drawn 3% short of the stated length, so they are stretched to it.
AXLE, TYRE_R, TRACK_HALF, GROUND = 1.33, .343, .780, .27

# ---------------------------------------------------------------- points (right-hand side)
P = {
    # roof, front to back: 0 = centre line, 1 = edge; the tailgate hinges at RB
    'RF0': (0, .30, 1.520), 'RF1': (.530, .25, 1.505), 'RN0': (0, .03, 1.560), 'RN1': (.550, .03, 1.540), 'RM0': (0, -.40, 1.585), 'RM1': (.560, -.40, 1.562),
    'RR0': (0, -1.05, 1.565), 'RR1': (.555, -1.05, 1.545), 'RB0': (0, -1.355, 1.528), 'RB1': (.545, -1.355, 1.510),
    # windscreen base; rear window base and the pillar edge its glass wraps round to (Q, GBs)
    'WB0': (0, 1.12, 1.118), 'WBm': (.50, 1.04, 1.112), 'WB1': (.715, .93, 1.100), 'GB0': (0, -2.020, 1.150), 'GB1': (.600, -1.985, 1.150),
    'Q': (.675, -1.44, 1.350), 'GBs': (.715, -1.915, 1.135),
    # side window outline: w = bottom, t = top (a/b either side of the door pillar); w0 is the point it is pinched to
    'w0': (.690, -1.39, 1.350), 'w1': (.775, -1.169, 1.220), 'w2a': (.800, -.345, 1.146), 'w2b': (.802, -.185, 1.138), 'w3': (.815, .797, 1.083),
    't0': (.632, -1.065, 1.481), 't1c': (.615, -.83, 1.516), 't1a': (.610, -.37, 1.523), 't1b': (.610, -.26, 1.523), 't2': (.618, -.017, 1.505),
    't3': (.668, .262, 1.400), 't4': (.738, .564, 1.238),
    # belt line h; the door crease runs from h1 down to d3
    'h0': (.866, -1.25, 1.070), 'h1': (.882, -.74, 1.045), 'h2': (.875, -.20, 1.025), 'h4': (.868, .87, .975), 'd3': (.907, .60, .544),
    # top of the black sill S and its ridge c
    'S0': (.884, -.848, .468), 'S1': (.880, -.634, .463), 'S2': (.880, -.448, .528), 'S3': (.886, .843, .444), 'c0': (.902, -.80, .415), 'c1': (.902, .80, .400),
    # cladding round the front wheel: its outer edge A1 to A7, and the lamp panel LA1 A5 A6 A7 LA2, which is flat
    'A1': (.888, .805, .532), 'A2': (.886, .865, .764), 'A3': (.878, 1.006, .938), 'A4': (.866, 1.590, .898), 'A5': (.745, 1.945, .775), 'A6': (.725, 1.995, .715),
    'A7': (.850, 1.875, .444), 'LA1': (.892, 1.700, .800), 'LA2': (.895, 1.800, .450),
    # and round the rear one, with the reflector panel LR1 E4 E5 E6 LR2
    'E1': (.848, -.769, .630), 'E2': (.875, -1.030, .930), 'E3': (.868, -1.660, .960), 'E4': (.840, -1.824, .900), 'E5': (.715, -2.000, .800),
    'E6': (.830, -1.875, .5625), 'LR1': (.885, -1.770, .850), 'LR2': (.888, -1.800, .550),
    # bonnet, and the light bar across the nose: top edge L, bottom edge J
    'HB0': (0, 1.42, 1.093), 'HBm': (.50, 1.40, 1.080), 'HM0': (0, 1.76, 1.035), 'HMm': (.50, 1.72, 1.025), 'HF0': (0, 2.000, .955), 'HE': (.800, 1.34, 1.035),
    'L0': (0, 2.100, .907), 'L2': (.500, 2.055, .911), 'L3': (.700, 1.930, .924), 'L1': (.830, 1.665, .950),
    'J0': (0, 2.128, .845), 'J2': (.500, 2.085, .849), 'J3': (.708, 1.955, .866), 'J1': (.820, 1.735, .902),
    # nose: crease N, grille opening G and its recessed back I, the grey block O at each end of it, skid plate K, dark corner C2
    'N0': (0, 2.178, .775), 'N2': (.520, 2.135, .772), 'G0': (0, 2.160, .705), 'G1': (.565, 2.100, .700), 'G2': (.735, 2.030, .444),
    'I0': (0, 2.105, .670), 'I1': (.490, 2.070, .665), 'I2': (.510, 2.085, .415), 'I3': (0, 2.115, .415), 'O1': (.570, 2.095, .655), 'O2': (.690, 2.050, .440),
    'K0': (0, 2.190, .389), 'Km': (.500, 2.150, .389), 'K1': (.750, 2.045, .389), 'B0': (0, 2.185, .305), 'Bm': (.500, 2.145, .305), 'B1': (.750, 2.040, .305),
    'C2': (.870, 1.840, .290),
    # tail: light bar T over U, tailgate corner LC, the recess for the plate X, skid plate Y, dark corner D2
    'T0': (0, -2.105, 1.105), 'T1': (.645, -2.030, 1.108), 'T2': (.850, -1.740, 1.100), 'U0': (0, -2.118, 1.032), 'U1': (.645, -2.043, 1.032), 'U2': (.880, -1.711, 1.022),
    'M0': (0, -2.128, .900), 'LC': (.645, -2.050, .880), 'X0': (0, -2.105, .790), 'X1': (.545, -2.070, .790), 'X2': (.720, -2.020, .560), 'X3': (.500, -2.050, .585), 'X4': (0, -2.080, .585),
    'Y0': (0, -2.160, .548), 'Y1': (.500, -2.130, .548), 'Y2': (.760, -1.985, .485), 'Z0': (0, -2.150, .365), 'Z1': (.500, -2.120, .365), 'Z2': (.755, -1.970, .345),
    'D2': (.868, -1.860, .320),
}
P['HM1'], P['P2'], P['HL'] = P['L1'], P['L2'], P['L0']  # what lowpoly.engine_bay calls the front of the bonnet
ARCH = [(-.415, GROUND), (-.400, .47), (-.315, .660), (-.180, .765), (.180, .765), (.315, .660), (.400, .47), (.415, GROUND)]

BODY = '''RF0 RF1 RN1 RN0|RN0 RN1 RM1 RM0|RM0 RM1 RR1 RR0|RR0 RR1 RB1 RB0
RF1 WB1 w3 t4|RF1 t4 t3|RF1 t3 t2 RN1|RN1 t2 t1b RM1|RM1 t1b t1a|RM1 t1a t1c RR1|RR1 t1c t0 RB1|RB1 t0 w0|RB1 w0 Q
w0 Q GBs|w0 GBs T2|w0 T2 h0 w1|GBs T1 T2|T2 U2 h0|U2 E3 E2 h0|U2 E4 E3|U2 U1 E5 E4|U1 LC E5
w1 w2a h1 h0|w2a w2b h2 h1|w2b w3 h4 h2|WB1 h4 w3|WB1 HE A3 h4|HE L1 A4 A3|L1 J1 A4|J1 A5 A4|J1 J3 A5
h0 h1 E2|h1 E1 E2|h1 d3 E1|h1 h2 d3|h2 h4 d3|h4 A3 A2|h4 A2 d3|A2 A1 d3|E1 d3 S2|E1 S2 S1 S0|d3 A1 S3 S2'''
# the black arches and sills are part of the skin, not laid on it
CLADDING = '''A1 S3 f1|A1 f1 f2 A2|A2 f2 f3 A3|A3 f3 f4 A4|A4 f4 f5 LA1|A4 LA1 A5|f5 f6 LA2 LA1
E1 S0 r6|E1 r6 r5|E1 r5 E2|E2 r5 r4|E2 r4 r3 E3|E3 r3 r2 LR1|E3 LR1 E4|r2 r1 LR2 LR1
S0 S1 c0|S1 S2 S3 c1 c0|S0 c0 r7 r6|c0 c1 f0 r7|S3 f1 f0 c1'''
BONNET = 'WB0 WBm HBm HB0|HB0 HBm HMm HM0|HM0 HMm L2 HF0|HF0 L2 L0|WBm WB1 HE HBm|HBm HE L1 HMm|HMm L1 L3|HMm L3 L2'
TAILGATE = 'GB0 GB1 T1 T0|GB1 GBs T1|U0 U1 LC M0|M0 LC X1 X0'
REAR_WINDOW = 'RB0 RB1 GB1 GB0|RB1 Q GBs GB1'
BUMPER_FRONT = 'J0 J2 N2 N0|J2 J3 A5 N2|N0 N2 G1 G0|N2 A5 A6|N2 A6 G1|G1 A6 A7 G2'
CORNER_FRONT = 'f6 LA2 C2 f7|LA2 A7 C2|A7 G2 C2|G2 K1 C2|K1 B1 C2'
GRILLE = 'G0 G1 I1 I0|I0 I1 I2 I3|G1 G2 O2 O1|G1 O1 I1|G2 K1 I2 O2|I3 I2 K1 Km K0'
BLOCKS, SKID_FRONT = 'I1 O1 O2 I2', 'K0 Km Bm B0|Km K1 B1 Bm'
BUMPER_REAR = 'LC X1 E5|X1 E5 E6 X2'
HEEL = 'X0 X1 X3 X4|X1 X2 X3|X4 X3 Y1 Y0|X3 X2 Y2 Y1|X2 E6 D2 Y2|Y2 D2 Z2|E6 LR2 D2|LR2 r1 r0 D2'
SKID_REAR = 'Y0 Y1 Z1 Z0|Y1 Y2 Z2 Z1'
GLASS = 'RF0 RF1 WBm WB0|RF1 WB1 WBm|w1 w2a t1a t1c t0 w0|w2b w3 t4 t3 t2 t1b'
PILLAR = 'w2a w2b t1b t1a'
BAR_FRONT, BAR_REAR, BAR_LID = 'L0 L2 J2 J0|L2 L3 J3 J2|L3 L1 J1 J3', 'T1 T2 U2 U1', 'T0 T1 U1 U0'
LAMP, REFLECTOR = 'LA1 A5 A6 A7 LA2', 'LR1 E4 E5 E6 LR2'
FLOOR = 'B0 Bm B1 C2 f7|Z0 Z1 Z2 D2 r0'


def draw(px, line, grid):
    SIDE, TOP, FRONT, REAR = views()
    gap = .42
    side = lambda *yz: [(0, y, z) for y, z in yz]
    line(SIDE, side((.850, 1.05), (.862, .70), (.850, .30)), 1.8, gap)  # doors
    line(SIDE, side((-.262, 1.14), (-.225, .30)), 1.8, gap)
    line(SIDE, side((-1.165, 1.215), (-1.235, 1.08), (-1.195, .94)), 1.8, gap)
    for s in (1, -1):
        line(TOP, [(s * P[k][0], P[k][1], 0) for k in ('WB1', 'HE', 'L1')], 3, .45)  # bonnet: the line straddles the real edge
        line(REAR, [(s * P[k][0], 0, P[k][2]) for k in ('U1', 'LC', 'X1')], 3, gap)


def draw_grille(px, line, grid):
    FRONT = views()[2]
    for z in (.460, .520, .580, .635): line(FRONT, [(-.5, 0, z), (.5, 0, z)], 3, .45)
    for k in range(-4, 5):
        for i, z in enumerate((.460, .520, .580)): line(FRONT, [(k * .11 + i % 2 * .055, 0, z), (k * .11 + i % 2 * .055, 0, z + .058)], 2, .55)


def badge(z, rx, rz): return [(rx * math.sin(t), z + rz * math.cos(t)) for t in (math.pi * k / 5 for k in range(6))]  # half an oval; lay() adds the other half


def nose(front, trim, mech):
    """The open grille of the hybrid, set back, with a grey block at each end and a blank oval over it."""
    front.named(GRILLE, trim); front.named(BLOCKS, 'steel')
    lay(front, cast(front), 'front', [(0, .386), (.085, .386), (.085, .308), (0, .308)], trim, .004)  # the gap in the skid plate
    lay(front, cast(front), 'front', badge(.811, .062, .024), 'bay', .005)


def engine(motor, extra): lowpoly.engine(motor); lowpoly.engine_hybrid(extra)


def underside(p):
    lowpoly.underside(p)
    for pts, _, _ in p.faces:  # all of it kept close to the floor, and the silencer and tailpipe, tucked up behind the bumper
        for q in pts:
            if q.z < .205: q.z = .205 - (.205 - q.z) * .6
            if q.y > 1.76: q.y = 1.76 + (q.y - 1.76) * .5  # the undertray, no further forward than the crash beam
            if q.y < -1.76: q.y, q.z = -1.76 + (q.y + 1.76) * .40, GROUND + .005 + (q.z - .215) * .3


def strip(part, spec, lo, hi, mat, end=1.0, start=0.0):
    """A lit strip along a light bar given as quads `top top bottom bottom`: between lo and hi of its height, and start and end of its length."""
    quads = [[V[k] for k in q.split()] for q in spec.split('|')]
    for i, (a, b, c, d) in enumerate(quads):
        n = (b - a).cross(d - a).normalized()
        if n.dot(a - spine(a)) < 0: n = -n
        at = lambda t, h: d.lerp(a, h).lerp(c.lerp(b, h), t) + n * .006
        t0, t1 = start if i == 0 else 0, end if i == len(quads) - 1 else 1
        both(part, [at(t0, lo), at(t0, hi), at(t1, hi), at(t1, lo)], mat)


def swirl(name, x, y, rubber, rim, blades):
    """The shared wheel with slanted dark openings between its blades, all leaning the same way round on both sides of the car."""
    p, s = lowpoly.wheel(name, x, y, (rubber, rim), 0), 1 if x > 0 else -1
    c, step = Vector((x, y, TYRE_R)), 2 * math.pi / blades
    at = lambda r, a, d: c + Vector((s * (.1075 + d), -s * r * math.sin(a) * -1, r * math.cos(a)))
    for k in range(blades):
        m = k * step
        p.face([at(.062, m - .30 * step, .003), at(.232, m + .02 * step, .003), at(.236, m + .56 * step, .003), at(.098, m + .30 * step, .003)], rubber, centre=c)
    p.face([at(.066, k * math.pi / 3, .006) for k in range(6)], rubber, centre=c)
    return p


def cabin(p):
    """What the open tailgate shows: the load floor, the backs of the rear seats, and the trim up both sides to the roof."""
    v = {k: tuple(V[k]) for k in ('RB0', 'RB1', 'X1', 'X0')}
    top, bar, sill, end, waist = (.49, -.98, 1.46), (.50, -.92, .64), (.50, -1.92, .62), (0, -1.98, .62), (.620, -1.70, .98)
    mid = Vector((0, -1.5, 1.0))
    rim = [tuple(V[k]) for k in ('RB1', 'Q', 'GBs', 'T1', 'U1', 'LC', 'X1')]
    tub(p, [(v['RB0'], v['RB1'], top, (0, -.98, 1.46)), (v['RB1'], waist, bar, top), (waist, sill, bar), (waist, v['X1'], sill),
            (v['X1'], sill, end, v['X0'])], 'carpet', mid)
    tub(p, [(a, b, waist) for a, b in zip(rim, rim[1:])], 'carpet', Vector((0, -2.0, 1.50)))
    p.face([bar, sill, end, (-.50, -1.92, .62), (-.50, -.92, .64)], 'bay', centre=mid, inward=True)
    p.face([(-.50, -.92, .64), bar, top, (-.49, -.98, 1.46)], 'carpet', centre=mid, inward=True)
    for x in (-.28, .26): p.box((x - .24, x + .24), (-1.09, -.95), (.64, 1.14), 'cover', (.96, .7), 'bf')  # rear seats
    for x in (-.28, .26): p.box((x - .11, x + .11), (-1.08, -.98), (1.16, 1.30), 'cover', (.9, .7), 'bf')
    p.box((-.40, .40), (-1.70, -1.36), (.625, .645), 'plastic', skip='b')  # the hatch over the repair kit


def main(name='Konna', here=HERE, points={}, draw_nose=draw_grille, nose=nose, engine=engine, underside=underside, blades=6, plate=(2.172, .545), glow=(.16, .84)):
    """points: what the variant moves. glow: how much of the height of the tail bar is lit."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    P.update(points)
    use(P, ARCH, AXLE, (TYRE_R, .215), scale=200, middle=.72, tall=1.66, half=.95, longest=2.30, top=346, ends=734, rim_x=(.890, .9125))
    atlas = sheet(f'{name.lower()}_atlas', lambda *a: (draw(*a), draw_nose(*a)))
    paint = material('Body', 'F2F4F7', .42, image=atlas)
    trim = material('Trim', '24282E', .7, image=atlas)
    glass = material('Glass', '1A1F27', .16)
    rim = material('Wheels', 'B6BABF', .5)
    rubber = material('Tyres', '17191D', .9)
    mech = material('Mechanical', 'FFFFFF', .6, image=atlas)
    number = material('Plate', 'FFFFFF', .5, image=plate_image('STR 4175 R'))
    red, lamp_red = material('Taillights', 'E53935', .4, glow=.8), material('TaillightHousing', '8E1C21', .45)
    white, lamp_dark = material('Headlights', 'E8EDEF', .3, glow=.8), material('HeadlightHousing', '1E2126', .5)

    root = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(root)
    parts = []

    def part(tag, origin=(0, 0, 0), parent=None):
        parts.append(Part(tag, origin, parent))
        return parts[-1]

    body = part('Body'); body.named(BODY, paint); body.named(CLADDING, trim)
    bonnet = part('Bonnet', (0, V['WB1'].y, V['WB1'].z)); bonnet.named(BONNET, paint)
    # The tailgate hinges at the back of the roof and takes the rear window with it: turn about X, - to open.
    lid = part('Boot_Lid', (0, V['RB1'].y, V['RB1'].z)); lid.named(TAILGATE, paint); lid.named(REAR_WINDOW, glass); lid.named(BAR_LID, trim)
    front = part('Bumper_Front'); front.named(BUMPER_FRONT, paint); front.named(CORNER_FRONT, trim); front.named(SKID_FRONT, 'alloy'); nose(front, trim, mech)
    rear = part('Bumper_Rear'); rear.named(BUMPER_REAR, paint); rear.named(HEEL, trim); rear.named(SKID_REAR, 'steel')
    extras = part('Trim'); extras.named(PILLAR, trim)
    heads = part('Lights_Front'); heads.named(BAR_FRONT, lamp_dark); heads.named(LAMP, lamp_dark)
    tails = part('Lights_Rear'); tails.named(BAR_REAR, trim); tails.named(REFLECTOR, trim)
    skin = cast(*parts)
    bonnet.lined(); lid.lined()

    # Lamps: the thin bar, and two bright blocks low in each dark corner; behind, the bar runs on across the tailgate, over a reflector in each corner.
    strip(heads, BAR_FRONT, .30, .70, white, .86)
    lay(heads, skin, 'front', [(.752, .735), (.874, .735), (.876, .668), (.762, .668)], white)
    lay(heads, skin, 'front', [(.784, .650), (.876, .650), (.878, .588), (.806, .588)], white)
    strip(lid, BAR_LID, *glow, red); strip(tails, BAR_REAR, *glow, red, .84, .03)
    lay(tails, skin, 'rear', [(.735, .802), (.812, .862), (.870, .842), (.875, .735), (.764, .735)], lamp_red)
    lay(tails, skin, 'rear', [(.774, .718), (.875, .718), (.877, .580), (.834, .580)], 'bay')
    lay(lid, skin, 'rear', badge(.965, .080, .040), 'steel', .005)  # blank badge

    for tag, owner, y, z, lean, s in (('Front', front, *plate, 0, 1), ('Rear', rear, -2.110, .690, .006, -1)):
        q = part(f'Plate_{tag}', (0, y, z), owner)  # its texture fills the face, so the game's own plate drawing can replace it
        w, h, c = .26, .0585, Vector((0, y - s * .1, z))
        at = lambda x, up, d: (-x * s, y + s * d + lean * up, z + up * h)  # x runs left to right as read
        f = [at(-w, -1, .012), at(w, -1, .012), at(w, 1, .012), at(-w, 1, .012)]
        b = [at(-w, -1, -.05), at(w, -1, -.05), at(w, 1, -.05), at(-w, 1, -.05)]
        q.face(f[::-1] if s > 0 else f, number, centre=c, uvs=[(0, 1), (1, 1), (1, 0), (0, 0)] if s > 0 else [(0, 0), (1, 0), (1, 1), (0, 1)])
        for i in (1, 2, 3): q.face([f[i], f[(i + 1) % 4], b[(i + 1) % 4], b[i]], 'plastic', centre=Vector((0, y, z)))

    panes = part('Glass'); panes.named(GLASS, glass)

    for y, z in ((-.985, 1.030), (-.050, .998)):  # door handles: a ridge standing off the door
        x = skin((3, y, z), (-1, 0, 0)).x
        a, b, r0, r1 = (x - .006, y - .12, z), (x - .006, y + .12, z - .004), (x + .024, y - .08, z + .004), (x + .024, y + .08, z)
        up = lambda q, d: (q[0], q[1], q[2] + d)
        for pts in ([up(a, .026), up(b, .026), r1, r0], [up(a, -.024), up(b, -.024), r1, r0], [up(a, .026), up(a, -.024), r0], [up(b, .026), up(b, -.024), r1]): both(extras, pts, paint)

    # the bar behind the rear door's glass
    lay(extras, cast(panes), 'side', [(-.985, 1.206), (-1.110, 1.216), (-.945, 1.496), (-.900, 1.503)], trim, .006)
    rail = [(.515, .12, 1.527), (.525, -.40, 1.561), (.525, -1.05, 1.545), (.515, -1.27, 1.520)]  # roof rails, well clear of the taxi sign
    for i in range(3):
        for dx in (-.018, .018):
            a, b = (Vector(q) for q in rail[i:i + 2])
            ridge = [q + Vector((0, 0, h)) for q, h in ((b, .034 if i < 2 else 0), (a, .034 if i else 0))]
            both_sides(extras, [a + Vector((dx, 0, -.008)), b + Vector((dx, 0, -.008)), *ridge], trim, (a + b) / 2 + Vector((0, 0, -.004)))
    for s in (1, -1): extras.face([(s * .030, -1.11, 1.552), (s * .030, -1.30, 1.528), (0, -1.30, 1.605), (0, -1.25, 1.612)], trim, centre=Vector((0, -1.24, 1.54)))  # aerial
    extras.face([(.030, -1.30, 1.528), (-.030, -1.30, 1.528), (0, -1.30, 1.605)], trim, centre=Vector((0, -1.2, 1.54)))

    # Spoiler: a wedge over the top of the rear window that lifts with the tailgate, its ends running down to the point of the side windows.
    rb0, rb1, e0, e1, tip = V['RB0'], V['RB1'], Vector((0, -1.730, 1.475)), Vector((.535, -1.690, 1.464)), V['Q'] + Vector((.006, -.004, -.012))
    g0, g1 = rb0.lerp(V['GB0'], .36), rb1.lerp(V['GB1'], .36)
    drop, c = Vector((0, .030, -.045)), Vector((0, -1.50, 1.44))
    both_sides(lid, [rb0, rb1, e1, e0], paint, c); both_sides(lid, [e0, e1, e1 + drop, e0 + drop], paint, c)
    both_sides(lid, [e0 + drop, e1 + drop, g1, g0], trim, c); both_sides(lid, [rb1, e1, e1 + drop, tip], paint, c); both_sides(lid, [e1 + drop, tip, g1], trim, c)
    at = lambda x, t: e0.lerp(e1, x / .535) + drop * t + Vector((0, -.006, -.003))
    both_sides(lid, [at(.15, .15), at(.15, .85), at(0, .85), at(0, .15)], red, c)

    under = part('Underside')
    for a, axle in (('f', AXLE), ('r', -AXLE)):
        for names in lowpoly.WELLS.split('|'):
            if names[0] == a:
                for s in (1, -1): under.face([(V[k].x * s, V[k].y, V[k].z) for k in names.split()], 'well', centre=Vector((s * .8, axle, .35)), inward=True)
    for names, owner in zip(FLOOR.split('|'), (front, rear)):  # nose and tail, each one face across the car, leaving with its bumper
        half = [V[k] for k in names.split()]
        owner.face(half + [(-p.x, p.y, p.z) for p in half[:0:-1]], 'floor')
    flat = lambda x, y0, y1: under.face([(-x, y0, GROUND), (x, y0, GROUND), (x, y1, GROUND), (-x, y1, GROUND)], 'floor')
    flat(.890, V['r7'].y, V['f0'].y); flat(.56, V['f0'].y, V['f7'].y); flat(.56, V['r0'].y, V['r7'].y)

    detail = part('Underside_Detail'); detail.move = Vector((0, 0, GROUND - .205)); underside(detail)
    bay, motor, extra = part('Engine_Bay'), part('Engine'), part('Engine_Hybrid')
    for p in (bay, motor, extra): p.move = Vector((0, -.10, .10))
    lowpoly.engine_bay(bay); engine(motor, extra)
    bay.faces = [f for f in bay.faces if not (f[1] == 'steel' and len(f[0]) == 6)]  # no suspension towers: they would cut through these wings
    both_sides(bay, [V[k] - bay.move for k in ('L1', 'L3', 'L2')], 'plastic', Vector((0, 1.9, 2)), True)
    cabin(part('Boot_Bay'))
    back, tail = part('Behind_Front'), part('Behind_Rear')
    back.move = tail.move = Vector((0, 0, .07))
    lowpoly.behind(back, 1, nose=(1.757, 1.935, .50, .70)); lowpoly.behind(tail, -1, tail=(1.757, 1.915, .60, .54))
    for p in (back, tail):
        for pts, _, _ in p.faces:
            for q in pts:
                if abs(abs(q.y) - 1.757) < 1e-5 and q.z > .52: q.z = .93 if q.y < 0 else .88 if abs(q.x) > .6 else .80  # up behind the lamps, so nothing shows through under them
                wide = .80 if q.z > .6 else .88; q.x = max(-wide, min(wide, q.x))
    for p, spec in ((back, LAMP), (tail, REFLECTOR)):  # the backs of the corner lamps
        both_sides(p, [Vector((V[k].x - .012, V[k].y - math.copysign(.012, V[k].y), V[k].z)) - p.move for k in spec.split()], 'well', Vector((0, math.copysign(1.2, V[spec.split()[0]].y), .7)), True)
    for p, spec, end in ((back, 'A4 f5 f6', (.80, 1.757, .88)), (tail, 'E3 r2 r1', (.80, -1.757, .93))):  # the open end of each wing, seen from the side
        both_sides(p, [Vector((V[k].x * .97, V[k].y, V[k].z)) - p.move for k in spec.split()] + [Vector(end) - p.move], 'well', Vector((.3, end[1], .7)))

    for tag, s in (('R', 1), ('L', -1)):  # the game puts its own mirrors, with a picture in them, where these are
        up = Vector((s * -.030, -.10, .150))
        m = part(f'Mirror_{tag}', Vector((s * .80, .74, .93)) + up); m.move = up
        inn = [(.845, .79, .950), (.845, .79, 1.040), (.845, .65, 1.055), (.845, .65, .950)]
        mid = [(.930, .78, .940), (.930, .76, 1.075), (.930, .63, 1.090), (.930, .63, .940)]
        out = [(1.030, .70, .975), (1.025, .69, 1.035), (1.025, .63, 1.045), (1.030, .63, .970)]
        centre = Vector((s * .92, .71, 1.0))
        f = lambda pts, mat: m.face([(x * s, .63 + (y - .63) * 1.5, z) for x, y, z in pts], mat, centre=centre)
        for a, b in ((inn, mid), (mid, out)):
            f([a[0], a[1], b[1], b[0]], paint); f([a[1], a[2], b[2], b[1]], paint); f([a[0], a[3], b[3], b[0]], trim)
        f(out, paint); f(inn, trim)
        f([inn[2], mid[2], out[2], out[3], mid[3], inn[3]], glass)
        foot = [(.795, .80, .925), (.795, .69, .925), (.90, .69, .955), (.90, .78, .955)]
        low = [(.850, .78, .850), (.850, .70, .850)]
        f([foot[0], low[0], foot[3]], trim); f([low[0], low[1], foot[2], foot[3]], trim); f([foot[1], low[1], foot[2]], trim)

    for tag, x, y in (('FL', -1, 1), ('FR', 1, 1), ('RL', -1, -1), ('RR', 1, -1)):
        parts.append(swirl(f'Wheel_{tag}', x * TRACK_HALF, y * AXLE, rubber, rim, blades))

    save(name, parts, root, mech, here)


def both_sides(p, pts, mat, centre, inward=False):
    """A face and its mirror image, each turned away from (or, inward, towards) a centre on its own side."""
    for s in (1, -1): p.face([(q[0] * s, q[1], q[2]) for q in pts], mat, centre=Vector((centre.x * s, centre.y, centre.z)), inward=inward)


if __name__ == '__main__': main()

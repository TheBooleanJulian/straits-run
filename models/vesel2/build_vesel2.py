"""Builds the low-poly second-generation Vesel and writes vesel2.blend and vesel2.glb next to this file.

    blender --background --factory-startup --python models/vesel2/build_vesel2.py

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

# 4.34 m long, 1.79 m wide, 1.59 m tall, 2.61 m between the axles. Measured off the sheet's side view against the wheelbase; its overhangs are
# drawn 3% short of the stated length, so they are stretched to it.
AXLE, TYRE_R, TRACK_HALF, GROUND = 1.305, .340, .768, .25

# the wheel arch, and the outer edge of the black guard round it, point for point: both as (y from the axle, z)
ARCH = [(-.400, GROUND), (-.392, .46), (-.290, .640), (-.112, .740), (.112, .740), (.290, .640), (.392, .46), (.400, GROUND)]
GUARD = [(-.468, GROUND), (-.452, .48), (-.335, .695), (-.135, .812), (.135, .812), (.335, .695), (.452, .48), (.468, GROUND)]

# ---------------------------------------------------------------- points (right-hand side)
P = {
    # roof, front to back: 0 = centre line, 1 = edge; the tailgate hinges at RB
    'RF0': (0, .43, 1.502), 'RF1': (.520, .36, 1.492), 'RN0': (0, .10, 1.570), 'RN1': (.545, .10, 1.548), 'RM0': (0, -.30, 1.590), 'RM1': (.555, -.30, 1.566),
    'RR0': (0, -.83, 1.568), 'RR1': (.550, -.83, 1.546), 'RB0': (0, -1.277, 1.526), 'RB1': (.540, -1.277, 1.504),
    # windscreen base and rear window base
    'WB0': (0, 1.035, 1.118), 'WBm': (.42, 1.00, 1.116), 'WB1': (.715, .90, 1.108), 'GB0': (0, -1.950, 1.175), 'GB1': (.645, -1.890, 1.170),
    # side window outline: w = bottom, t = top (a/b either side of the door pillar); w0 is the point it runs back to
    'w0': (.745, -1.456, 1.227), 'w1': (.790, -1.198, 1.135), 'w2a': (.797, -.389, 1.120), 'w2b': (.797, -.221, 1.116), 'w3': (.795, .80, 1.093),
    't0': (.672, -1.187, 1.374), 't1c': (.626, -.94, 1.482), 't1a': (.610, -.398, 1.512), 't1b': (.610, -.283, 1.513), 't2': (.615, .0, 1.507),
    't3': (.632, .28, 1.455), 't4': (.703, .564, 1.300),
    # the straight shoulder h, from the tail lamp to the headlamp; crease k under it; hollow j; top of the black sill s
    'h1': (.868, -1.25, 1.040), 'h2': (.874, -.30, 1.017), 'h3': (.872, .84, .990),
    'k1': (.885, -.85, .895), 'k2': (.885, -.25, .868), 'k3': (.883, .75, .815), 'j1': (.853, -.45, .545), 'j2': (.853, .11, .510),
    's1': (.882, -.8455, .385), 's2': (.882, .845, .365),
    # bonnet
    'HB0': (0, 1.30, 1.108), 'HBm': (.50, 1.27, 1.098), 'HS': (.800, 1.25, 1.050), 'HM0': (0, 1.64, 1.065), 'HMm': (.52, 1.60, 1.048),
    'HF0': (0, 1.91, .980), 'HFm': (.42, 1.87, .968), 'HL': (0, 2.105, .872),
    # headlamp: top edge P1 P12 P2, bottom edge P4 P34 P3
    'P1': (.845, 1.59, .972), 'P12': (.745, 1.88, .922), 'P2': (.470, 2.055, .868), 'P3': (.545, 2.045, .775), 'P34': (.755, 1.905, .795), 'P4': (.805, 1.785, .812),
    # nose: grille M and G, corner A, intake I and L, dark pocket J, lip Y, foot Z
    'M0': (0, 2.115, .775), 'G0': (0, 2.145, .575), 'G1': (.465, 2.105, .580), 'A1': (.790, 1.955, .585), 'q1': (.882, 1.766, .350),
    'I0': (0, 2.145, .440), 'I1': (.500, 2.110, .440), 'J4': (.580, 2.080, .408), 'J3': (.820, 1.945, .408), 'J2': (.842, 1.930, .340),
    'L0': (0, 2.105, .312), 'L1': (.700, 2.010, .312), 'Y0': (0, 2.160, .292), 'Y1': (.690, 2.050, .292), 'Y2': (.848, 1.935, .300),
    'Z0': (0, 2.130, .225), 'Z1': (.670, 2.030, .225), 'Z2': (.840, 1.910, .230),
    # tail: lamp bar T over U, tailgate M1 S1, corner V1
    'T0': (0, -2.130, 1.066), 'T1': (.625, -2.045, 1.066), 'Tc': (.775, -1.950, 1.062), 'T2': (.850, -1.773, 1.052),
    'U0': (0, -2.140, .942), 'U1': (.620, -2.056, .942), 'Uc': (.785, -1.960, .942), 'U2': (.845, -1.890, .942),
    'N0': (0, -2.152, .905), 'N1': (.605, -2.072, .905), 'S0': (0, -2.152, .650), 'S1': (.550, -2.085, .655), 'V1': (.815, -1.995, .640),
    # black heel: top edge B, ridge D, foot E
    'B0': (0, -2.158, .568), 'B1': (.700, -2.065, .568), 'B2': (.872, -1.935, .465), 'D0': (0, -2.178, .430), 'D1': (.690, -2.085, .430), 'D2': (.884, -1.930, .375),
    'E0': (0, -2.105, .300), 'E1': (.660, -2.030, .300), 'E2': (.865, -1.865, .272),
}
for a, axle in (('F', AXLE), ('R', -AXLE)):
    for i, (dy, z) in enumerate(GUARD): P[f'{a}{i}'] = (.882, axle + dy, z)


def level(k, a, b, c, axis):
    """Moves point k along one axis into the plane of three others, so that the lamp it belongs to is flat."""
    k_, a, b, c = (Vector(P[n]) for n in (k, a, b, c))
    n = (b - a).cross(c - a)
    k_[axis] -= n.dot(k_ - a) / n[axis]
    P[k] = tuple(k_)


level('P3', 'P2', 'P12', 'P34', 1); level('P4', 'P1', 'P12', 'P34', 0); level('Uc', 'T1', 'Tc', 'U1', 1); level('U2', 'Tc', 'T2', 'Uc', 0)
level('G1', 'M0', 'P3', 'G0', 1); level('HL', 'M0', 'P3', 'P2', 1)  # and each half of the grille, for the slats
P['HE'], P['HM1'] = P['P1'], P['P12']  # what lowpoly.engine_bay calls the edge of the bonnet

BODY = '''RF0 RF1 RN1 RN0|RN0 RN1 RM1 RM0|RM0 RM1 RR1 RR0|RR0 RR1 RB1 RB0
RF1 WB1 w3 t4|RF1 t4 t3|RF1 t3 t2 RN1|RN1 t2 t1b RM1|RM1 t1b t1a|RM1 t1a t1c RR1|RR1 t1c t0 RB1|RB1 t0 w0 GB1
GB1 T1 Tc|GB1 Tc T2|GB1 T2 w0|w0 T2 h1 w1|w1 w2a h2 h1|w2a w2b h2|w2b w3 h3 h2|WB1 h3 w3|WB1 HS h3|HS P1 h3
T2 U2 R2 R3|h1 T2 R3|h1 R3 R4|h1 R4 k1|h1 k1 k2 h2|h2 k2 k3 h3|h3 k3 F3|h3 F3 P1|F3 F4 P1|P1 F4 F5
k1 R4 R5|k1 R5 j1|k1 j1 k2|k2 j1 j2|k2 j2 k3|k3 j2 F2|k3 F2 F3|R5 R6 j1|R6 s1 j1|j1 s1 s2 j2|j2 s2 F1|j2 F1 F2'''
CLADDING = 's1 s2 F0 R7|r6 r7 R7 s1 R6|f0 f1 F1 s2 F0|' + '|'.join(f'r{i} r{i + 1} R{i + 1} R{i}' for i in (2, 3, 4, 5)) + '|' + '|'.join(f'f{i} f{i + 1} F{i + 1} F{i}' for i in (1, 2, 3, 4))
# in triangles, so that its inside, which lined() adds, bends along the same lines
BONNET = 'WB0 WBm HBm|WB0 HBm HB0|HB0 HBm HMm|HB0 HMm HM0|WBm WB1 HS|WBm HS HBm|HBm HS P1|HBm P1 HMm|HM0 HMm HFm|HM0 HFm HF0|HMm P1 P12|HMm P12 HFm|HF0 HFm P2|HF0 P2 HL|HFm P12 P2'
TAILGATE = 'GB0 GB1 T1|GB0 T1 T0|U0 U1 N1 N0|N0 N1 S1 S0'
REAR_WINDOW = 'RB0 RB1 GB1 GB0'
BUMPER_FRONT = 'P3 P34 A1 G1|G0 G1 I1 I0|G1 A1 J4 I1|J4 A1 J3|P34 P4 A1|P1 P4 F5|P4 F6 F5|P4 A1 F6|A1 J3 F6|J3 J2 q1 F6'
CHIN = 'I0 I1 L1 L0|I1 J4 L1|J4 J3 J2 L1|Y0 Y1 Z1 Z0|Y1 Y2 Z2 Z1|J2 q1 F7 Z2 Y2|f6 f7 F7 q1 F6|f5 f6 F6 F5'
LEDGE = 'L0 L1 Y1 Y0|L1 J2 Y2 Y1'  # the top of the lip, which faces up
GRILLE = 'HL P2 P3 M0|M0 P3 G1 G0'
BUMPER_REAR = 'U1 Uc N1|N1 Uc V1 S1|S0 S1 B1 B0|S1 V1 B1|V1 B2 B1|Uc U2 V1|U2 B2 V1|U2 R2 R1 B2'
HEEL = 'B0 B1 D1 D0|B1 B2 D2 D1|B2 R1 D2|R1 R0 E2 D2|D0 D1 E1 E0|D1 D2 E2 E1|r0 r1 R1 R0|r1 r2 R2 R1'
GLASS = 'RF0 RF1 WBm WB0|RF1 WB1 WBm|w1 w2a t1a t1c t0 w0|w2b w3 t4 t3 t2 t1b'
PILLAR = 'w2a w2b t1b t1a'
LAMP = 'P2 P12 P34 P3|P12 P1 P4 P34'  # each quad: top, top, bottom, bottom
BAR_LID, BAR_REAR = 'T0 T1 U1 U0', 'T1 Tc Uc U1|Tc T2 U2 Uc'
FLOOR = 'Z0 Z1 Z2 F7 f7|E0 E1 E2 R0 r0'


def draw(px, line, grid):
    SIDE, TOP, FRONT, REAR = views()
    gap = .42
    side = lambda *yz: [(0, y, z) for y, z in yz]
    line(SIDE, side((.80, 1.09), (.872, .82), (.836, .45), (.790, .25)), 1.8, gap)  # doors
    line(SIDE, side((-.300, 1.13), (-.245, .86), (-.252, .25)), 1.8, gap)
    line(SIDE, side((-1.255, 1.17), (-1.286, 1.01), (-1.205, .81)), 1.8, gap)
    line(SIDE, side((-1.890, .942), (-1.640, .695)), 1.8, .5)  # bumpers
    line(SIDE, side((1.785, .812), (1.640, .695)), 1.8, .5)
    for s in (1, -1):
        line(TOP, [(s * P[k][0], P[k][1], 0) for k in ('WB1', 'HS', 'P1')], 3, .45)  # bonnet: the line straddles the real edge
        line(REAR, [(s * P[k][0], 0, P[k][2]) for k in ('U1', 'N1', 'S1')] + [(0, 0, .650)], 3, gap)
        line(REAR, [(0, 0, .835), (s * .36, 0, .835), (s * .45, 0, .680), (0, 0, .680)], 2.5, .72)  # the recess for the plate


def strip(part, spec, lo, hi, mat, end=1.0, start=0.0):
    """A lit strip along a light bar given as quads `top top bottom bottom`: between lo and hi of its height, and start and end of its length."""
    quads = [[V[k] for k in q.split()] for q in spec.split('|')]
    for i, (a, b, c, d) in enumerate(quads):
        n = (b - a).cross(d - a).normalized()
        if n.dot(a - spine(a)) < 0: n = -n
        at = lambda t, h: d.lerp(a, h).lerp(c.lerp(b, h), t) + n * .006
        t0, t1 = start if i == 0 else 0, end if i == len(quads) - 1 else 1
        both(part, [at(t0, lo), at(t0, hi), at(t1, hi), at(t1, lo)], mat)


def cabin(p):
    """What the open tailgate shows: the load floor, the backs of the rear seats, and the trim up both sides to the roof."""
    v = {k: tuple(V[k]) for k in ('RB0', 'RB1', 'S1', 'S0')}
    top, bar, sill, end, waist = (.49, -.98, 1.46), (.50, -.92, .64), (.50, -1.92, .62), (0, -1.93, .62), (.620, -1.70, .98)
    mid = Vector((0, -1.5, 1.0))
    rim = [tuple(V[k]) for k in ('RB1', 'GB1', 'T1', 'U1', 'N1', 'S1')]
    tub(p, [(v['RB0'], v['RB1'], top, (0, -.98, 1.46)), (v['RB1'], waist, bar, top), (waist, sill, bar), (waist, v['S1'], sill),
            (v['S1'], sill, end, v['S0'])], 'carpet', mid)
    tub(p, [(a, b, waist) for a, b in zip(rim, rim[1:])], 'carpet', Vector((0, -2.0, 1.50)))
    p.face([bar, sill, end, (-.50, -1.92, .62), (-.50, -.92, .64)], 'bay', centre=mid, inward=True)
    p.face([(-.50, -.92, .64), bar, top, (-.49, -.98, 1.46)], 'carpet', centre=mid, inward=True)
    for x in (-.28, .26): p.box((x - .24, x + .24), (-1.09, -.95), (.64, 1.14), 'cover', (.96, .7), 'bf')  # rear seats
    for x in (-.28, .26): p.box((x - .11, x + .11), (-1.08, -.98), (1.16, 1.30), 'cover', (.9, .7), 'bf')
    p.box((-.40, .40), (-1.70, -1.36), (.625, .645), 'plastic', skip='b')  # the hatch over the repair kit


def square(y, z, r, lean):
    """A blank badge: a square with its corners cut, leaning with the panel behind it."""
    return [(x * r, y + u * r * lean, z + u * r) for x, u in ((1, .7), (.7, 1), (-.7, 1), (-1, .7), (-1, -.7), (-.7, -1), (.7, -1), (1, -.7))]


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    use(P, ARCH, AXLE, (TYRE_R, .210), scale=200, middle=.72, tall=1.66, half=.95, longest=2.30, top=346, ends=734, rim_x=(.884, .895))
    atlas = sheet('vesel2_atlas', draw)
    paint = material('Body', 'F2F4F7', .42, image=atlas)
    trim = material('Trim', '24282E', .7, image=atlas)
    glass = material('Glass', '1A1F27', .16)
    rim = material('Wheels', 'A4A9AF', .5)
    rubber = material('Tyres', '17191D', .9)
    mech = material('Mechanical', 'FFFFFF', .6, image=atlas)
    number = material('Plate', 'FFFFFF', .5, image=plate_image('STR 4175 R'))
    red, lamp_red = material('Taillights', 'E53935', .4, glow=.8), material('TaillightHousing', '3A1216', .45)
    white, lamp_dark = material('Headlights', 'E8EDEF', .3, glow=.8), material('HeadlightHousing', '1E2126', .5)

    root = bpy.data.objects.new('Vesel2', None)
    bpy.context.collection.objects.link(root)
    parts = []

    def part(tag, origin=(0, 0, 0), parent=None):
        parts.append(Part(tag, origin, parent))
        return parts[-1]

    body = part('Body'); body.named(BODY, paint); body.named(CLADDING, trim)
    bonnet = part('Bonnet', (0, V['WB1'].y, V['WB1'].z)); bonnet.named(BONNET, paint)
    # The tailgate hinges at the back of the roof and takes the rear window with it: turn about X, - to open.
    lid = part('Boot_Lid', (0, V['RB1'].y, V['RB1'].z)); lid.named(TAILGATE, paint); lid.named(REAR_WINDOW, glass); lid.named(BAR_LID, lamp_red)
    front = part('Bumper_Front'); front.named(BUMPER_FRONT, paint); front.named(CHIN, trim); front.named(LEDGE, trim, centre=Vector((0, 2.0, 0)))
    rear = part('Bumper_Rear'); rear.named(BUMPER_REAR, paint); rear.named(HEEL, trim)
    extras = part('Trim'); extras.named(PILLAR, trim); extras.named(GRILLE, trim)
    heads = part('Lights_Front'); heads.named(LAMP, lamp_dark)
    tails = part('Lights_Rear'); tails.named(BAR_REAR, lamp_red)
    skin = cast(*parts)
    bonnet.lined(); lid.lined()

    # Lamps: a bright blade along the top of each headlamp over three small projectors; behind, one long red line over a shorter one in each corner.
    strip(heads, LAMP, .56, .93, white, .93, .03)
    for quad, a, b in ((0, .34, .60), (0, .68, .94), (1, .08, .50)): strip(heads, LAMP.split('|')[quad], .12, .42, 'alloy', b, a)
    strip(lid, BAR_LID, .56, .88, red, 1, .10); strip(tails, BAR_REAR, .56, .88, red, .86)
    strip(lid, BAR_LID, .12, .40, red, .97, .62); strip(tails, BAR_REAR, .12, .40, red, .66, .06)

    # Grille: painted slats across the dark opening, and a blank square with a bright edge. A blank square on the tail bar too.
    for z in (.612, .660, .708, .756, .806, .846):
        end = (.465 + .41 * (z - .58) if z < .775 else .545 - .80 * (z - .775)) - .018
        lay(extras, skin, 'front', [(.06, z - .009), (end, z - .009), (end, z + .009), (.06, z + .009)], paint, .009)
    ring = square(2.142, .742, .088, -.10)
    extras.face(ring, 'tank', centre=Vector((0, 1.9, .74))); extras.face(square(2.147, .742, .070, -.10), trim, centre=Vector((0, 1.9, .74)))
    for p, q in zip(ring, ring[1:] + ring[:1]): extras.face([p, q, (q[0], q[1] - .045, q[2]), (p[0], p[1] - .045, p[2])], trim, centre=Vector((0, 2.13, .742)))
    ring = square(-2.150, 1.004, .078, .08)
    lid.face(ring, 'iron', centre=Vector((0, -1.9, 1.0))); lid.face(square(-2.155, 1.004, .062, .08), trim, centre=Vector((0, -1.9, 1.0)))
    for p, q in zip(ring, ring[1:] + ring[:1]): lid.face([p, q, (q[0], q[1] + .035, q[2]), (p[0], p[1] + .035, p[2])], trim, centre=Vector((0, -2.13, 1.004)))
    lay(rear, skin, 'rear', [(0, .408), (.640, .408), (.665, .388), (0, .388)], 'iron', .006)  # the ridge along the heel
    lay(front, skin, 'front', [(0, .284), (.660, .284), (.660, .266), (0, .266)], 'iron', .006)  # and along the lip

    for tag, owner, y, z, lean, s in (('Front', front, 2.147, .508, 0, 1), ('Rear', lid, -2.155, .757, 0, -1)):
        q = part(f'Plate_{tag}', (0, y, z), owner)  # its texture fills the face, so the game's own plate drawing can replace it
        w, h, c = .26, .0585, Vector((0, y - s * .1, z))
        at = lambda x, up, d: (-x * s, y + s * d + lean * up, z + up * h)  # x runs left to right as read
        f = [at(-w, -1, .012), at(w, -1, .012), at(w, 1, .012), at(-w, 1, .012)]
        b = [at(-w, -1, -.05), at(w, -1, -.05), at(w, 1, -.05), at(-w, 1, -.05)]
        q.face(f[::-1] if s > 0 else f, number, centre=c, uvs=[(0, 1), (1, 1), (1, 0), (0, 0)] if s > 0 else [(0, 0), (1, 0), (1, 1), (0, 1)])
        for i in (1, 2, 3): q.face([f[i], f[(i + 1) % 4], b[(i + 1) % 4], b[i]], 'plastic', centre=Vector((0, y, z)))

    panes = part('Glass'); panes.named(GLASS, glass)

    x = skin((3, -.100, 1.000), (-1, 0, 0)).x  # front door handles (the rear ones hide in the window's dark corner): a ridge standing off the door
    a, b, r0, r1 = (x - .006, -.21, .998), (x - .006, .01, .994), (x + .022, -.18, 1.002), (x + .022, -.02, .998)
    up = lambda q, d: (q[0], q[1], q[2] + d)
    for pts in ([up(a, .024), up(b, .024), r1, r0], [up(a, -.022), up(b, -.022), r1, r0], [up(a, .024), up(a, -.022), r0], [up(b, .024), up(b, -.022), r1]): both(extras, pts, paint)
    lay(extras, cast(panes), 'side', [(-1.165, 1.142), (-1.290, 1.176), (-1.290, 1.306), (-1.165, 1.370)], trim, .006)  # the dark corner with the hidden handle
    lay(extras, cast(panes), 'side', [(-1.300, 1.205), (-1.335, 1.212), (-1.335, 1.268), (-1.300, 1.285)], 'cover', .006)

    # Spoiler: a wedge over the top of the rear window that lifts with the tailgate, with the third brake lamp in its edge.
    rb0, rb1, e0, e1 = V['RB0'], V['RB1'], Vector((0, -1.640, 1.492)), Vector((.548, -1.590, 1.472))
    g0, g1, tip = rb0.lerp(V['GB0'], .40), rb1.lerp(V['GB1'], .40), rb1.lerp(V['GB1'], .32) + Vector((.006, -.004, .004))
    drop, c = Vector((0, .030, -.045)), Vector((0, -1.45, 1.42))
    both_sides(lid, [rb0, rb1, e1, e0], paint, c); both_sides(lid, [e0, e1, e1 + drop, e0 + drop], paint, c)
    both_sides(lid, [e0 + drop, e1 + drop, g1, g0], trim, c); both_sides(lid, [rb1, e1, e1 + drop, tip], paint, c); both_sides(lid, [e1 + drop, tip, g1], trim, c)
    at = lambda x, t: e0.lerp(e1, x / .548) + drop * t + Vector((0, -.006, -.003))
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
    flat(.882, V['r7'].y, V['f0'].y); flat(.56, V['f0'].y, V['f7'].y); flat(.56, V['r0'].y, V['r7'].y)

    detail = part('Underside_Detail'); detail.move = Vector((0, 0, .045)); lowpoly.underside(detail)
    for pts, _, _ in detail.faces:  # all of it kept close to the floor
        for q in pts: q.z = GROUND - .003 - (GROUND - q.z) * .25 if q.z < GROUND else q.z
    for pts, _, _ in detail.faces:  # the silencer and tailpipe, tucked up behind the bumper
        for q in pts:
            if q.y > 1.73: q.y = 1.73 + (q.y - 1.73) * .5  # the undertray, no further forward than the crash beam
            if q.y < -1.73: q.y, q.z = -1.73 + (q.y + 1.73) * .40, max(q.z, .245)
    lift = Vector((0, -.11, .10))
    bay, motor, inverter = part('Engine_Bay'), part('Engine'), part('Engine_Hybrid')
    for p, make in ((bay, lowpoly.engine_bay), (motor, lowpoly.engine), (inverter, lowpoly.engine_hybrid)): p.move = lift; make(p)
    bay.faces = [f for f in bay.faces if not (f[1] == 'steel' and len(f[0]) == 6)]  # no suspension towers: they would cut through these wings
    both_sides(bay, [V[k] - bay.move for k in ('WB1', 'HS', 'P1')], 'bay', Vector((0, 1.3, 1.0)), True)
    cabin(part('Boot_Bay'))
    back, tail = part('Behind_Front'), part('Behind_Rear')
    back.move, tail.move = Vector((0, 0, .06)), Vector((0, 0, .015))
    lowpoly.behind(back, 1, nose=(1.715, 1.920, .50, .70)); lowpoly.behind(tail, -1, tail=(1.715, 1.930, .60, .605))
    for p in (back, tail):
        for pts, _, _ in p.faces:
            for q in pts:
                if abs(abs(q.y) - 1.715) < 1e-5 and q.z > .52: q.z = .95 if q.y < 0 else .86 if abs(q.x) > .6 else .78  # up behind the lamps, so nothing shows through under them
                wide = .80 if q.z > .64 else .87; q.x = max(-wide, min(wide, q.x))

    for p, spec, end in ((back, 'P1 F5 f5 f6', (.77, 1.715, .86)), (tail, 'T2 U2 R2 r2 r1', (.77, -1.715, .95))):  # the open end of each wing, seen from the side
        both_sides(p, [Vector((V[k].x * .95, V[k].y, V[k].z)) - p.move for k in spec.split()] + [Vector(end) - p.move], 'well', Vector((.3, end[1], .7)))

    for tag, s in (('R', 1), ('L', -1)):  # the game puts its own mirrors, with a picture in them, where these are
        up = Vector((s * -.030, -.12, .175))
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
        parts.append(wheel(f'Wheel_{tag}', x * TRACK_HALF, y * AXLE, (rubber, rim), 10))

    save('Vesel2', parts, root, mech, HERE)


def both_sides(p, pts, mat, centre, inward=False):
    """A face and its mirror image, each turned away from (or, inward, towards) a centre on its own side."""
    for s in (1, -1): p.face([(q[0] * s, q[1], q[2]) for q in pts], mat, centre=Vector((centre.x * s, centre.y, centre.z)), inward=inward)


main()

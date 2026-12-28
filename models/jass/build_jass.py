"""Builds the low-poly Honta Jass and writes jass.blend and jass.glb next to this file.

    blender --background --factory-startup --python models/jass/build_jass.py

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

# 4.045 m long, 1.695 m wide, 1.525 m tall to the roof, 2.53 m between the axles
AXLE, TYRE_R, TRACK_HALF = 1.265, .30, .738

# ---------------------------------------------------------------- points (right-hand side)
P = {
    # roof, front to back: 0 = centre line, 1 = edge
    'RF0': (0, .27, 1.455), 'RF1': (.545, .23, 1.425), 'RN0': (0, 0, 1.505), 'RN1': (.560, 0, 1.473), 'RM0': (0, -.45, 1.525), 'RM1': (.565, -.45, 1.490),
    'RB0': (0, -1.42, 1.465), 'RB1': (.545, -1.40, 1.432),
    # windscreen base
    'WB0': (0, 1.22, 1.050), 'WBm': (.42, 1.17, 1.043), 'WB1': (.715, 1.08, 1.022),
    # side window outline: w = bottom, t = top, a/b either side of a door pillar
    'w0': (.695, -1.40, 1.240), 'w1': (.765, -1.17, 1.110), 'w1b': (.772, -1.02, 1.098), 'w2a': (.787, -.23, 1.035), 'w2b': (.788, -.13, 1.028),
    'w3a': (.792, .72, .950), 'w3': (.768, 1.07, .992),
    'tr': (.632, -1.27, 1.365), 'tc1': (.620, -1.06, 1.400), 'tc2': (.616, -.94, 1.415), 't1a': (.605, -.34, 1.460), 't1b': (.605, -.22, 1.460), 't2': (.612, .10, 1.435), 't3': (.678, .50, 1.268),
    # the crease that rises along the doors to the tail lamp, and the hollow under it
    'h2': (.836, -1.10, 1.005), 'h3': (.838, -.20, .915), 'h4': (.838, .35, .845), 'h5': (.834, .80, .745),
    'u2': (.812, -1.05, .945), 'u3': (.815, -.20, .858), 'u4': (.820, .35, .800),
    # the lower crease
    'l1': (.8475, -.80, .490), 'l2': (.8475, .76, .370),
    # bonnet
    'HC': (0, 1.45, .985), 'HE': (.700, 1.34, .945), 'HM0': (0, 1.75, .885), 'HM1': (.42, 1.67, .895), 'HL': (0, 1.930, .775),
    # headlamp outline
    'P1': (.800, 1.50, .862), 'P12': (.660, 1.735, .828), 'P2': (.42, 1.875, .782), 'P3': (.42, 1.955, .672), 'P4': (.790, 1.700, .712),
    # nose: foot of the grille, lower intake, corner vent, foot
    'Gb0': (0, 2.065, .535), 'Gb1': (.29, 2.030, .540), 'I0': (0, 2.062, .400), 'I1': (.30, 2.030, .400), 'I2': (.49, 1.935, .195), 'I3': (0, 2.025, .200),
    'VA': (.410, 1.995, .385), 'VB': (.785, 1.785, .500), 'VC': (.780, 1.790, .290), 'VD': (.535, 1.930, .255), 'J2': (.800, 1.740, .180),
    # tail lamp: a leg up beside the window, an elbow, a point on the flank, a foot
    'LA': (.530, -1.530, 1.345), 'LB': (.580, -1.490, 1.345), 'LC': (.645, -1.665, 1.150), 'LD': (.585, -1.800, .995), 'LE': (.768, -1.705, 1.045),
    'T': (.830, -1.490, 1.035), 'LF': (.758, -1.805, .845), 'LG': (.560, -1.890, .795),
    # tailgate: foot of the window, foot of the black bar, plate panel, foot
    'GB0': (0, -1.835, 1.065), 'GB1': (.5754, -1.753, 1.056), 'DE0': (0, -1.875, .985), 'LB0': (0, -1.925, .790), 'B0': (0, -1.940, .560), 'B1': (.475, -1.915, .570),
    # rear bumper: crease, diffuser, corner vent, foot
    'C0': (0, -1.970, .530), 'C1': (.51, -1.940, .540), 'C2': (.785, -1.810, .560), 'R0': (0, -1.965, .385), 'R1': (.50, -1.935, .385), 'R2': (.655, -1.865, .225), 'R3': (0, -1.905, .220),
    'Va': (.555, -1.920, .415), 'Vb': (.795, -1.800, .495), 'Vc': (.795, -1.790, .310), 'Vd': (.665, -1.875, .290), 'E2': (.805, -1.750, .225),
}
ARCH = [(-.375, .19), (-.365, .40), (-.265, .585), (-.100, .665), (.100, .665), (.265, .585), (.365, .40), (.375, .19)]

BODY = '''RF0 RF1 RN1 RN0|RN0 RN1 RM1 RM0|RM0 RM1 RB1 RB0
RF1 WB1 w3 t3|RF1 t3 t2|RF1 t2 RN1|RN1 t2 t1b|RN1 t1b t1a RM1|RM1 t1a tc2|RM1 tc2 tc1|RM1 tc1 tr RB1|RB1 tr w0|RB1 w0 LB|RB1 LB LA
w0 LC LB|w0 T LC|w0 w1 T|w1 h2 T
w1 w1b h2|w1b w2a h3 h2|w2a w2b h3|w2b w3a h4 h3|w3a h5 h4|w3a w3 h5
h2 h3 u3 u2|h3 h4 u4 u3|h4 h5 u4|u2 u3 l1|u3 l2 l1|u3 u4 l2|u4 h5 l2|l1 l2 f0 r7
T h2 r4 r3|T r3 r2|T r2 LF|h2 u2 r4|u2 r5 r4|u2 l1 r5|l1 r6 r5|l1 r7 r6
w3 f3 h5|w3 P1 f4 f3|h5 f3 f2|h5 f2 l2|l2 f2 f1|l2 f1 f0|P1 P4 f5|P1 f5 f4
WB1 HE w3|HE P1 w3|HE P12 P1'''
# lined panels are in triangles where they bend, so that a panel and its lining fold the same way
BONNET = 'WB0 WBm HC|WBm HE HC|WBm WB1 HE|HC HE HM1|HC HM1 HM0|HM1 HE P12|HM1 P12 P2|HM0 HM1 P2|HM0 P2 HL'
TAILGATE = 'DE0 LD LG|DE0 LG LB0|LB0 LG B1|LB0 B1 B0'
REAR_WINDOW = 'RB0 RB1 LA|RB0 LA GB1|RB0 GB1 GB0'
GARNISH = 'GB0 GB1 LD|GB0 LD DE0'
BUMPER_FRONT = 'Gb0 Gb1 I1 I0|Gb1 VA I1|Gb1 P3 VA|P3 VB VA|P3 P4 VB|P4 f5 f6|P4 f6 VB|VB f6 VC|I1 VA VD I2|VD VC J2 I2|VC f6 f7 J2'
CHIN = 'I0 I1 I2 I3|VA VB VC VD'
BUMPER_REAR = 'B0 B1 C1 C0|LG C1 B1|LG LF C1|LF C2 C1|LF r2 C2|C2 r2 r1|C2 r1 Vb|C0 C1 R1 R0|C1 Va R1|C1 C2 Vb Va|R1 Va Vd R2|Vd Vc E2 R2|Vb r1 Vc|Vc r1 r0 E2'
HEEL = 'R0 R1 R2 R3|Va Vb Vc Vd'
GLASS = 'RF0 RF1 WBm WB0|RF1 WB1 WBm|w0 w1 tc1 tr|w1b w2a t1a tc2|w2b w3a t2 t1b|w3a t3 t2|w3a w3 t3'
PILLAR = 'w1 w1b tc2 tc1|w2a w2b t1b t1a'
NOSE = 'HL P2 Gb1 Gb0|P2 P3 Gb1'
HEADLIGHT = 'P1 P12 P4|P2 P3 P4|P2 P4 P12'
TAILLIGHT, TAIL_FLANK = 'LA LB LC|LA LC GB1|GB1 LC LD|LC LE LD|LD LE LF|LD LF LG', 'LC T LE|LE T LF'
FLOOR = 'I3 I2 J2 f7|R3 R2 E2 r0'


def draw(px, line, grid):
    SIDE, TOP, FRONT, REAR = views()
    gap = .42
    side = lambda *yz: [(0, y, z) for y, z in yz]
    line(SIDE, side((-1.17, 1.11), (-1.20, .99), (-1.10, .83), (-.88, .52), (-.80, .33), (-.72, .275), (.77, .275), (.83, .42), (.85, .74), (.79, .955)), 1.8, gap)
    line(SIDE, side((-.18, 1.03), (-.19, .275)), 1.8, gap)
    line(SIDE, side((-.74, .478), (.72, .377)), 3, .78)  # the lower crease
    for s in (1, -1):
        line(TOP, [(s * P[k][0], P[k][1], 0) for k in ('WB1', 'HE', 'P12', 'P2')], 3, .45)  # bonnet: the line straddles the real edge
        line(REAR, [(s * P[k][0], 0, P[k][2]) for k in ('LG', 'B1', 'B0')], 3, gap)
        line(REAR, [(s * .40, 0, .975), (s * .27, 0, .800), (0, 0, .790)], 3, .72)  # the recess for the plate


def reshape(p, change):
    """Moves every point of a part made by a shared helper, to fit it into a smaller car."""
    p.faces = [([Vector(change(*q)) for q in pts], mat, uvs) for pts, mat, uvs in p.faces]


def engine_bay(p):
    """The shared bay, drawn again for a nose 25 cm shorter."""
    wb0, wbm, wb1, he, p12, p2, hl = (tuple(V[k]) for k in ('WB0', 'WBm', 'WB1', 'HE', 'P12', 'P2', 'HL'))
    a, b, c, d = (.545, 1.00, .80), (.545, 1.44, .76), (.50, 1.70, .70), (.40, 1.815, .66)  # ledge along the wings
    a0, b0, c0, d0 = ((x, y, .215) for x, y, _ in (a, b, c, d))
    mid = Vector((0, 1.4, .60))
    tub(p, [(wb1, he, b, a), (he, p12, c, b), (p12, p2, d, c), (a, b, b0, a0), (b, c, c0, b0), (c, d, d0, c0), (p2, hl, (0, 1.815, .66), d)], 'bay', mid)
    tub(p, [(wb1, a, (0, 1.00, .80), wbm), (wbm, (0, 1.00, .80), wb0), (a, a0, (0, 1.00, .215), (0, 1.00, .80))], 'bay', mid)  # bulkhead
    p.face([(x * s, y, z) for s, row in ((1, (a0, b0, c0, d0)), (-1, (d0, c0, b0, a0))) for x, y, z in row], 'well', centre=mid, inward=True)
    p.box((-.38, .38), (1.765, 1.810), (.25, .62), 'steel', skip='bf')  # radiator, its cowl and fans
    p.box((-.40, .40), (1.755, 1.812), (.62, .665), 'plastic', (.97, .7), 'b')
    for x in (-.18, .18):
        p.face([(x + .14 * math.cos(t), 1.758, .43 + .14 * math.sin(t)) for t in (math.pi * k / 4 for k in range(8))], 'plastic', centre=Vector((x, 1.9, .43)))
    for s in (1, -1): p.face([(s * .60 + .055 * math.cos(t), 1.22 + .055 * math.sin(t), .855) for t in (math.pi * k / 3 for k in range(6))], 'steel', centre=Vector((s * .6, 1.22, .7)))  # suspension towers
    p.box((-.46, -.24), (1.05, 1.20), (.50, .755), 'plastic', skip='b')  # battery, with its terminals
    p.box((-.44, -.40), (1.07, 1.11), (.755, .785), 'red', skip='b'); p.box((-.30, -.26), (1.07, 1.11), (.755, .785), 'steel', skip='b')
    p.box((.27, .41), (1.03, 1.15), (.70, .80), 'tank', (.8, .8), 'b')  # brake fluid, on the driver's side
    p.box((.33, .44), (1.60, 1.70), (.48, .67), 'tank', (.85, .85), 'b')  # coolant


def cabin(p):
    """What the open tailgate shows: the load floor, the backs of the rear seats, and the trim up both sides to the roof."""
    rb0, rb1, la, gb1, ld, lg, b1, b0 = (tuple(V[k]) for k in ('RB0', 'RB1', 'LA', 'GB1', 'LD', 'LG', 'B1', 'B0'))
    top, bar, waist, sill, end = (.52, -1.02, 1.40), (.55, -.98, .69), (.57, -1.60, .98), (.47, -1.80, .60), (0, -1.82, .60)
    mid = Vector((0, -1.45, 1.0))
    tub(p, [(rb0, rb1, top, (0, -1.02, 1.43)), (rb1, waist, bar, top), (rb1, la, waist), (la, gb1, waist), (gb1, ld, waist), (ld, lg, waist), (waist, lg, b1, sill), (waist, sill, bar), (b1, sill, end, b0)], 'carpet', mid)
    p.face([bar, sill, end, (-.47, -1.80, .60), (-.55, -.98, .69)], 'bay', centre=mid, inward=True)
    p.face([(-.55, -.98, .69), bar, top, (-.52, -1.02, 1.40)], 'carpet', centre=mid, inward=True)
    for x in (-.27, .27):  # rear seats
        p.box((x - .24, x + .24), (-1.13, -.99), (.69, 1.10), 'cover', (.96, .7), 'bf')
        p.box((x - .11, x + .11), (-1.11, -1.02), (1.12, 1.25), 'cover', (.9, .7), 'bf')


def behind(p, end, side, face, wide, top, beam, edge):
    """The structure a missing bumper uncovers. side, face: how far out the wings end and the closing panel stands. edge: the lamp's lower edge, inner end first."""
    side, face, c = end * side, end * face, Vector((0, end * (side - .5), .45))
    for s in (1, -1):
        p.face([(s * wide, side, .232), (s * .80, side, .232), (s * .80, side, .60), (s * wide, side, top)], 'well', centre=c)
        p.face([(s * wide, side, .23), (s * wide, face, .24), (s * wide, face, top), (s * wide, side, top)], 'bay', centre=c)
        i, o = (V[k] - Vector((.006, end * .012, -.004)) for k in edge)
        i, o = (s * i.x, i.y, i.z), (s * o.x, o.y, o.z)
        p.face([i, o, (s * .80, side, .60), (s * wide, face, top)], 'well', centre=c)  # up to the lamp
        p.face([(s * .80, side, .60), (s * wide, side, top), (s * wide, face, top)], 'well', centre=c)
        p.box((s * .34 - .05, s * .34 + .05), tuple(sorted((face, face + end * .04))), (.40, .50), 'iron', skip='bt' + ('k' if end > 0 else 'f'))  # crash cans
    p.face([(-wide, face, .24), (wide, face, .24), (wide, face, top), (-wide, face, top)], 'bay', centre=c)
    p.face([(-wide, side, .24), (wide, side, .24), (wide, face, .24), (-wide, face, .24)], 'floor', centre=c)
    if end > 0: p.face([(-.44, face - .01, top), (.44, face - .01, top), (.42, face - .01, .70), (-.42, face - .01, .70)], 'well', centre=c)  # behind the grille
    else:
        for s in (1, -1):  # beside the tailgate's foot, and in front of the lamp
            q = lambda k: (s * (V[k].x - .006), V[k].y + .012, V[k].z)
            p.face([q('LG'), q('B1'), (s * wide, face, top)], 'well', centre=c)
            p.face([q('LF'), (s * .82, V['r2'].y - .012, V['r2'].z + .01), (s * .80, side, .60)], 'well', centre=c)
    if end > 0: p.face([(-.36, face + .006, .27), (.36, face + .006, .27), (.36, face + .006, .56), (-.36, face + .006, .56)], 'iron', centre=c)
    p.box((-beam, beam), tuple(sorted((face + end * .04, face + end * .07))), (.40, .50), 'steel')


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    use(P, ARCH, AXLE, (TYRE_R, .185), scale=214, middle=.66, tall=1.535, half=.87, longest=2.02, top=345, ends=725, rim_x=(.835, .843), low=.225)
    atlas = sheet('jass_atlas', draw)
    paint = material('Body', 'F2F4F7', .42, image=atlas)
    trim = material('Trim', '1F2329', .6, image=atlas)
    glass = material('Glass', '182028', .16)
    rim = material('Wheels', 'A0A6AC', .5)
    rubber = material('Tyres', '17191D', .9)
    mech = material('Mechanical', 'FFFFFF', .6, image=atlas)
    number = material('Plate', 'FFFFFF', .5, image=plate_image('STR 4175 R'))
    red, lamp_red = material('Taillights', 'D7262E', .4, glow=.6), material('TaillightHousing', '6A1218', .45)
    white, lamp_dark = material('Headlights', 'E8E4D6', .3, glow=.6), material('HeadlightHousing', '2B2F36', .5)

    root = bpy.data.objects.new('Jass', None)
    bpy.context.collection.objects.link(root)
    parts = []

    def part(name, origin=(0, 0, 0), parent=None):
        parts.append(Part(name, origin, parent))
        return parts[-1]

    body = part('Body'); body.named(BODY, paint)
    bonnet = part('Bonnet', (0, V['WB1'].y, V['WB1'].z)); bonnet.named(BONNET, paint)
    # The tailgate hinges at the back of the roof and takes the rear window with it: turn about X, - to open.
    lid = part('Boot_Lid', (0, V['RB1'].y, V['RB1'].z)); lid.named(TAILGATE, paint); lid.named(GARNISH, trim); lid.named(REAR_WINDOW, glass)
    front = part('Bumper_Front'); front.named(BUMPER_FRONT, paint); front.named(CHIN, trim)
    rear = part('Bumper_Rear'); rear.named(BUMPER_REAR, paint); rear.named(HEEL, trim)
    nose = part('Trim'); nose.named(NOSE, trim); nose.named(PILLAR, trim)
    heads = part('Lights_Front'); heads.named(HEADLIGHT, lamp_dark)
    tails = part('Lights_Rear'); tails.named(TAILLIGHT, red); tails.named(TAIL_FLANK, lamp_red)
    skin = cast(*parts)
    bonnet.lined(); lid.lined()

    # Grille: the bright line that swoops in from the lamps, and the blank square on it.
    lay(nose, skin, 'front', [(.415, .752), (.415, .770), (.24, .728), (.10, .718), (.10, .700), (.24, .708)], rim, .010)
    square = lambda r, lift: [skin((x * r, 4, .668 + z * r), (0, -1, 0)) + Vector((0, lift, 0)) for x, z in ((-1, -.7), (-.7, -1), (.7, -1), (1, -.7), (1, .7), (.7, 1), (-.7, 1), (-1, .7))]
    nose.face(square(.082, .020), rim); nose.face(square(.062, .026), trim)
    # Bumpers: slats in the lower intake, fog lamps, and reflectors in the rear corners.
    for z in (.345, .285): lay(front, skin, 'front', [(0, z), (.31, z), (.32, z - .018), (0, z - .018)], 'cover', .008)
    lay(front, skin, 'front', [(.665, .355), (.700, .375), (.735, .355), (.735, .325), (.700, .305), (.665, .325)], 'steel')
    lay(rear, skin, 'rear', [(.655, .385), (.770, .400), (.770, .355), (.675, .345)], lamp_red, .018)

    for tag, owner, y, z, lean, s in (('Front', front, 2.066, .468, 0, 1), ('Rear', lid, -1.913, .880, .015, -1)):
        q = part(f'Plate_{tag}', (0, y, z), owner)  # its texture fills the face, so the game's own plate drawing can replace it
        w, h, c = .26, .0585, Vector((0, y - s * .1, z))
        at = lambda x, up, d: (-x * s, y + s * d + lean * up, z + up * h)  # x runs left to right as read
        f = [at(-w, -1, .012), at(w, -1, .012), at(w, 1, .012), at(-w, 1, .012)]
        b = [at(-w, -1, -.03), at(w, -1, -.03), at(w, 1, -.03), at(-w, 1, -.03)]
        q.face(f[::-1] if s > 0 else f, number, centre=c, uvs=[(0, 1), (1, 1), (1, 0), (0, 0)] if s > 0 else [(0, 0), (1, 0), (1, 1), (0, 1)])
        for i in range(4): q.face([f[i], f[(i + 1) % 4], b[(i + 1) % 4], b[i]], 'plastic', centre=Vector((0, y, z)))

    part('Glass').named(GLASS, glass)

    for y, z in ((-1.00, 1.010), (-.04, .915)):  # door handles: a ridge standing off the door
        ends = [skin((3, y + d, z - .1 * d), (-1, 0, 0)) - Vector((.006, 0, 0)) for d in (-.12, .12)]
        r0, r1 = (.849, y - .07, z + .004), (.849, y + .07, z - .010)
        a, b = ends
        up, dn = Vector((-.010, 0, .036)), Vector((0, 0, -.024))
        for pts in ([a + up, b + up, r1, r0], [a + dn, b + dn, r1, r0], [a + up, a + dn, r0], [b + up, b + dn, r1]): both(nose, pts, paint)

    body.face([(-.022, -1.08, 1.480), (.022, -1.08, 1.480), (0, -1.27, 1.580)], paint, centre=Vector((0, -1.2, 1.3)))  # aerial
    for s in (1, -1): body.face([(s * .022, -1.08, 1.480), (s * .022, -1.27, 1.465), (0, -1.29, 1.570), (0, -1.27, 1.580)], paint, centre=Vector((0, -1.2, 1.48)))

    body.face([(-.022, -1.27, 1.465), (.022, -1.27, 1.465), (0, -1.29, 1.570)], paint, centre=Vector((0, -1.2, 1.48)))
    lid.face([skin((x, -4, z), (0, 1, 0)) - Vector((0, .018, 0)) for x, z in ((-.055, .995), (.055, .995), (.055, 1.075), (-.055, 1.075))], 'iron')  # blank square

    # Spoiler: a wedge over the top of the rear window that lifts with the tailgate.
    rb0, rb1, e0, e1 = V['RB0'] + Vector((0, 0, .003)), V['RB1'] + Vector((.004, 0, .003)), Vector((0, -1.665, 1.432)), Vector((.535, -1.600, 1.402))
    drop, c, foot = Vector((0, .02, -.034)), Vector((0, -1.50, 1.42)), Vector((0, -.02, -.055))
    both_sides(lid, [rb0, rb1, e1, e0], paint, c); both_sides(lid, [e0, e1, e1 + drop, e0 + drop], paint, c)
    both_sides(lid, [e0 + drop, e1 + drop, rb1 + foot, rb0 + foot], trim, c)
    both_sides(lid, [rb1, e1, e1 + drop, rb1 + foot], paint, c)

    # Lamps: three clear cells in each headlamp, a clear reversing lamp inside the red C.
    for pts in ([(.435, .695), (.530, .706), (.500, .758), (.435, .768)], [(.565, .710), (.640, .716), (.600, .782), (.535, .764)], [(.672, .720), (.755, .724), (.712, .770), (.648, .788)]):
        lay(heads, skin, 'front', pts, white)
    lay(tails, skin, 'rear', [(.592, .980), (.690, 1.000), (.705, .890), (.606, .850)], 'tank')

    under = part('Underside')
    for a, axle in (('f', AXLE), ('r', -AXLE)):
        for names in lowpoly.WELLS.split('|'):
            if names[0] == a:
                for s in (1, -1): under.face([(V[k].x * s, V[k].y, V[k].z) for k in names.split()], 'well', centre=Vector((s * .8, axle, .30)), inward=True)
    for names, owner in zip(FLOOR.split('|'), (front, rear)):  # nose and tail, each one face across the car, leaving with its bumper
        half = [V[k] for k in names.split()]
        owner.face(half + [(-p.x, p.y, p.z) for p in half[:0:-1]], 'floor')
    flat = lambda x, y0, y1, z0=.19: under.face([(-x, y0, z0), (x, y0, z0), (x, y1, .19), (-x, y1, .19)], 'floor')
    flat(.835, V['r7'].y, V['f0'].y); flat(.56, V['f0'].y, V['f7'].y); flat(.56, V['r0'].y, V['r7'].y, .225)

    detail = part('Underside_Detail')
    lowpoly.AXLE = AXLE / .84; lowpoly.underside(detail); lowpoly.AXLE = AXLE
    reshape(detail, lambda x, y, z: (x, y * .84, .195 + (z - .21) * .5 + (.03 if y < -1.73 else 0)))
    engine_bay(part('Engine_Bay'))
    for name, make in (('Engine', lowpoly.engine), ('Engine_Hybrid', lowpoly.engine_hybrid)):
        p = part(name); make(p)
        reshape(p, lambda x, y, z: (x * .95, 1.13 + (y - 1.21) * .80, z))
    cabin(part('Boot_Bay'))
    behind(part('Behind_Front'), 1, 1.655, 1.855, .50, .62, .46, ('P3', 'P4')); behind(part('Behind_Rear'), -1, 1.655, 1.830, .56, .55, .50, ('LG', 'LF'))

    for tag, s in (('R', 1), ('L', -1)):  # the game puts its own mirrors, with a picture in them, where these are
        up = Vector((s * -.072, -.095, .040))
        m = part(f'Mirror_{tag}', Vector((s * .82, .74, .97)) + up); m.move = up
        inn = [(.845, .78, .955), (.845, .78, 1.035), (.845, .65, 1.050), (.845, .65, .955)]
        mid = [(.930, .77, .945), (.930, .75, 1.060), (.930, .63, 1.075), (.930, .63, .945)]
        out = [(1.030, .70, .975), (1.025, .69, 1.030), (1.025, .63, 1.040), (1.030, .63, .970)]
        centre = Vector((s * .92, .71, 1.0))
        f = lambda pts, mat: m.face([(x * s, y, z) for x, y, z in pts], mat, centre=centre)
        for a, b in ((inn, mid), (mid, out)):
            f([a[0], a[1], b[1], b[0]], paint); f([a[1], a[2], b[2], b[1]], paint); f([a[0], a[3], b[3], b[0]], trim)
        f(out, paint); f(inn, trim)
        f([inn[2], mid[2], out[2], out[3], mid[3], inn[3]], glass)
        foot = [(.835, .77, .930), (.835, .68, .930), (.92, .68, .958), (.92, .76, .958)]
        low = [(.880, .76, .845), (.880, .69, .845)]
        f([foot[0], low[0], foot[3]], trim); f([low[0], low[1], foot[2], foot[3]], trim); f([foot[1], low[1], foot[2]], trim)

    for tag, x, y in (('FL', -1, 1), ('FR', 1, 1), ('RL', -1, -1), ('RR', 1, -1)):
        w = wheel(f'Wheel_{tag}', x * TRACK_HALF, y * AXLE, (rubber, rim), 0)
        for k in range(10):  # five pairs of spokes: a wide gap, a narrow one
            m, (i, o) = math.pi * k / 5 + math.pi / 2, ((.20, .28), (.06, .08))[k % 2]
            w.face([w.origin + Vector((x * .0955, r * math.cos(m + t), r * math.sin(m + t))) for r, t in ((.075, -i), (.200, -o), (.200, o), (.075, i))], rubber, centre=w.origin)
        parts.append(w)

    shell = cast(*parts[:parts.index(under)], under)
    for p in parts:  # nothing under the skin may stand out of it
        if p.name in HIDDEN and p.name != 'Underside_Detail':
            for q in {tuple(v) for pts, _, _ in p.faces for v in pts}:
                for way in ((0, 0, 1), (0, 1 if q[1] > 0 else -1, 0), (1 if q[0] > 0 else -1, 0, 0)):
                    if shell(q, way) is None: print('OUT', p.name, [round(c, 3) for c in q], way)

    save('Jass', parts, root, mech, HERE)


def both_sides(p, pts, mat, centre, inward=False):
    """A face and its mirror image, each turned away from (or, inward, towards) a centre on its own side."""
    for s in (1, -1): p.face([(q[0] * s, q[1], q[2]) for q in pts], mat, centre=Vector((centre.x * s, centre.y, centre.z)), inward=inward)


main()

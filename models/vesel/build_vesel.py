"""Builds the low-poly Honta Vesel and writes vesel.blend and vesel.glb next to this file.

    blender --background --factory-startup --python models/vesel/build_vesel.py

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

# 4.295 m long, 1.77 m wide, 1.605 m tall to the roof, 2.61 m between the axles. Measured off the sheet's side view against the wheelbase; its
# overhangs are drawn 7% short of the stated length, so they are stretched to it.
AXLE, TYRE_R, TRACK_HALF = 1.305, .335, .758

# ---------------------------------------------------------------- points (right-hand side)
P = {
    # roof, front to back: 0 = centre line, 1 = edge
    'RF0': (0, .28, 1.515), 'RF1': (.500, .22, 1.500), 'RN0': (0, .02, 1.574), 'RN1': (.505, .02, 1.552), 'RM0': (0, -.35, 1.605), 'RM1': (.510, -.35, 1.582),
    'RR0': (0, -.85, 1.588), 'RR1': (.510, -.85, 1.566), 'RB0': (0, -1.36, 1.515), 'RB1': (.500, -1.33, 1.500),
    # windscreen base and rear window base
    'WB0': (0, 1.10, 1.135), 'WBm': (.42, 1.06, 1.133), 'WB1': (.690, .93, 1.120), 'GB0': (0, -1.90, 1.200), 'GB1': (.640, -1.80, 1.235),
    # side window outline: w = bottom, t = top (a/b either side of the door pillar); w0 is the point it is pinched to
    'w0': (.700, -1.437, 1.287), 'w1': (.758, -1.195, 1.191), 'w2a': (.778, -.357, 1.150), 'w2b': (.780, -.185, 1.138), 'w3': (.800, .886, 1.059),
    't0': (.655, -1.207, 1.381), 't1c': (.608, -.80, 1.492), 't1a': (.595, -.382, 1.528), 't1b': (.595, -.259, 1.528),
    't2': (.615, .02, 1.485), 't3': (.656, .27, 1.400), 't4': (.728, .566, 1.251),
    # belt line h; the swoosh s, from the corner of the rear window down to the front wheel; k, the hollow under it
    'h0': (.862, -1.42, .950), 'h3': (.846, -.20, 1.000), 'h4': (.843, .93, .955),
    's0': (.806, -1.17, 1.125), 's1': (.853, -.714, 1.015), 's2': (.872, -.22, .907), 's3': (.872, .27, .835), 's4': (.860, .70, .775),
    'k1': (.832, -.80, .890), 'k2': (.836, -.22, .790), 'k3': (.842, .42, .710),
    # lower crease and the top of the black sill
    'd1': (.868, -.69, .618), 'd3': (.862, .714, .486), 'l1': (.838, -.78, .350), 'l2': (.838, .78, .350),
    # bonnet
    'HC': (0, 1.517, 1.092), 'HE': (.725, 1.38, 1.020), 'HM0': (0, 1.85, 1.003), 'HM1': (.52, 1.80, .968), 'HL': (0, 2.085, .890),
    # headlight outline
    'P1': (.822, 1.53, .960), 'P12': (.700, 1.82, .928), 'P2': (.43, 2.045, .885), 'P3': (.47, 2.070, .765), 'P4': (.800, 1.745, .848),
    # nose: grille M and G, fog lamp pocket N, lower intake Q, lip Z
    'M0': (0, 2.155, .775), 'G0': (0, 2.185, .510), 'Gm': (.255, 2.165, .510), 'Gk': (.39, 2.110, .700), 'A': (.854, 1.76, .735),
    'Nt': (.848, 1.840, .475), 'Nu': (.525, 2.100, .478), 'Ni': (.450, 2.135, .435), 'Nj': (.540, 2.095, .385), 'Nb': (.838, 1.845, .390),
    'Q0': (0, 2.198, .395), 'Q1': (.350, 2.165, .392), 'Q2': (.475, 2.125, .298), 'Q3': (0, 2.206, .298), 'W': (.840, 1.850, .310),
    'Z0': (0, 2.165, .205), 'Z1': (.55, 2.065, .205), 'Z2': (.815, 1.840, .210),
    # tail: tail lamp outline L (T is its tip on the side), lip H and recess R over the plate, crease S
    'DE0': (0, -1.985, 1.150), 'La': (.405, -1.985, 1.140), 'Lt': (.690, -1.900, 1.158), 'T': (.832, -1.570, 1.116),
    'Lb': (.385, -2.003, 1.060), 'Lc': (.585, -1.965, 1.030), 'Ld': (.694, -1.940, .890),
    'H0': (0, -2.015, 1.062), 'R0': (0, -1.980, 1.040), 'R1': (.370, -1.968, 1.036), 'S0': (0, -2.045, .725), 'S1': (.300, -2.020, .755),
    # bumper: crease C, top of the black part B and K, its ridge D and E, foot F
    'C1': (.694, -1.975, .700), 'Cc': (.848, -1.790, .700), 'B0': (0, -2.045, .560), 'B1': (.694, -1.970, .555), 'K2': (.862, -1.795, .474),
    'D0': (0, -2.085, .535), 'D1': (.670, -2.010, .530), 'E0': (0, -2.080, .450), 'E1': (.655, -2.005, .445), 'E2': (.850, -1.810, .370),
    'F0': (0, -2.000, .310), 'F1': (.60, -1.945, .310), 'F2': (.822, -1.780, .290),
}
P['Lm'], P['Ln'] = (tuple(a + (b - a) * t for a, b in zip(P[k], P['Ld'])) for k, t in (('Lt', .47), ('T', .38)))  # where the red of the tail lamp ends
ARCH = [(-.398, .25), (-.388, .46), (-.280, .640), (-.108, .735), (.108, .735), (.280, .640), (.388, .46), (.398, .25)]
# the black guard round each arch: its outer edge, point for point
GUARD = [(-.470, .257), (-.450, .485), (-.330, .690), (-.145, .808), (.145, .808), (.330, .690), (.450, .485), (.470, .257)]

BODY = '''RF0 RF1 RN1 RN0|RN0 RN1 RM1 RM0|RM0 RM1 RR1 RR0|RR0 RR1 RB1 RB0
RF1 WB1 w3 t4|RF1 t4 t3|RF1 t3 t2 RN1|RN1 t2 t1b RM1|RM1 t1b t1a|RM1 t1a t1c RR1|RR1 t1c t0 RB1|RB1 t0 w0 GB1
GB1 w0 T|GB1 T Lt|w0 w1 s0 T|w1 w2a s1 s0|w2a w2b h3 s1|w2b w3 h4 h3|WB1 h4 w3
s1 h3 s2|h3 h4 s3 s2|h4 s4 s3|s0 h0 T|s0 s1 k1|s0 k1 r5 r4|s0 r4 r3 h0|h0 r3 r2 T
s1 s2 k2 k1|s2 s3 k3 k2|s3 s4 k3|k1 k2 d1|k2 k3 d3 d1|k1 d1 r5|r5 d1 r6|d1 l1 r6|d1 d3 l2 l1
h4 P1 f4 f3|P1 f5 f4|h4 f3 f2 s4|s4 f2 f1 d3|s4 d3 k3|d3 f1 l2
HE P12 HM1|HM1 P12 P2|WB1 h4 P1 HE|HE P1 P12'''
SILL = 'l1 l2 f0 r7|r6 l1 r7|l2 f1 f0'  # black, like the guards
BONNET = 'WB0 WBm HC|WBm HE HC|WBm WB1 HE|HC HE HM1 HM0|HM0 HM1 P2 HL'
TAILGATE = 'GB0 GB1 La|GB0 La DE0|GB1 Lt La|DE0 La Lb H0|H0 Lb R1 R0|Lb Lc R1|R0 R1 S1 S0|R1 Lc S1|Lc Ld S1|S1 Ld C1|S1 C1 B1|S0 S1 B1 B0'
REAR_WINDOW = 'RB0 RB1 GB1 GB0'
BUMPER_FRONT = 'P3 Gk A P4|Gk Gm Ni Nu|Gk Nu A|Nu Nt A|Gm G0 Q0 Q1|Gm Q1 Ni|Q1 Q2 Nj Ni|Q2 W Nb Nj|P1 P4 f5|P4 A f6 f5|A Nt f6|Nt Nb f7 f6|Nb W f7'
CHIN = 'Nt Nu Nb|Nu Ni Nj Nb|Q0 Q1 Q2 Q3|Q3 Q2 Z1 Z0|Q2 W Z2 Z1|W f7 Z2'  # and the fog lamp pockets
BUMPER_REAR = 'T Ld Cc|Ld C1 Cc|C1 B1 K2 Cc|T Cc r2|Cc K2 r1 r2'
HEEL = 'B0 B1 D1 D0|B1 K2 D1|D0 D1 E1 E0|D1 K2 E2 E1|K2 r1 E2|E2 r1 r0 F2|E0 E1 F1 F0|E1 E2 F2 F1'
GLASS = 'RF0 RF1 WBm WB0|RF1 WB1 WBm|w1 w2a t1a t1c t0 w0|w2b w3 t4 t3 t2 t1b'
PILLAR = 'w2a w2b t1b t1a'
GRILLE = 'P2 HL M0 P3|P3 M0 Gk|Gk M0 G0 Gm'
HEADLIGHT = 'P1 P12 P4|P2 P3 P4|P2 P4 P12'
TAIL_RED = 'La Lt Lc|La Lc Lb|Lt Lm Lc|Lt T Ln Lm'
TAIL_CLEAR = 'Lc Lm Ld|Lm Ln Ld'
FLOOR = 'Z0 Z1 Z2 f7|F0 F1 F2 r0'


def draw(px, line, grid):
    SIDE, TOP, FRONT, REAR = views()
    gap = .42
    side = lambda *yz: [(0, y, z) for y, z in yz]
    line(SIDE, side((.874, 1.05), (.862, .70), (.837, .35)), 1.8, gap)  # doors
    line(SIDE, side((-.271, 1.14), (-.222, .87), (-.230, .35)), 1.8, gap)
    line(SIDE, side((-1.225, 1.19), (-1.244, 1.04), (-1.207, .81)), 1.8, gap)
    line(SIDE, side((1.745, .84), (1.60, .74)), 1.8, .5)
    for s in (1, -1):
        line(TOP, [(s * P[k][0], P[k][1], 0) for k in ('WB1', 'HE', 'HM1', 'P2')], 3, .45)  # bonnet: the line straddles the real edge
        line(REAR, [(s * P[k][0], 0, P[k][2]) for k in ('Ld', 'C1', 'B1')], 3, gap)
        line(REAR, [(0, 0, 1.040), (s * .375, 0, 1.040)], 5, .35)  # shadow under the lip, and the recess for the plate
        line(REAR, [(s * .33, 0, 1.03), (s * .30, 0, .825), (0, 0, .815)], 2.5, .70)
        for z in (.650, .690): line(FRONT, [(0, 0, z), (s * (.24 + (z - .51) * .70), 0, z)], 3, .35)  # slats


def cabin(p):
    """What the open tailgate shows: the load floor, the backs of the rear seats, and the trim up both sides to the roof."""
    v = {k: tuple(V[k]) for k in ('RB0', 'RB1', 'GB1', 'Lt', 'La', 'Lb', 'Lc', 'Ld', 'C1', 'B1', 'B0')}
    top, bar, sill, waist = (.49, -.98, 1.46), (.54, -.92, .62), (.54, -1.90, .575), (.600, -1.72, 1.06)
    mid = Vector((0, -1.5, 1.0))
    rim = [v[k] for k in ('RB1', 'GB1', 'Lt', 'La', 'Lb', 'Lc', 'Ld', 'C1')]
    tub(p, [(v['RB0'], v['RB1'], top, (0, -.98, 1.46)), (v['RB1'], waist, bar, top), (waist, sill, bar), (waist, v['C1'], v['B1'], sill),
            (v['B1'], sill, (0, -1.96, .575), v['B0'])] + [(a, b, waist) for a, b in zip(rim, rim[1:])], 'carpet', mid)
    p.face([bar, sill, (0, -1.96, .575), (-.54, -1.90, .575), (-.54, -.92, .62)], 'bay', centre=mid, inward=True)
    p.face([(-.54, -.92, .62), bar, top, (-.49, -.98, 1.46)], 'carpet', centre=mid, inward=True)
    for x in (-.28, .26): p.box((x - .24, x + .24), (-1.09, -.95), (.62, 1.14), 'cover', (.96, .7), 'bf')  # rear seats
    for x in (-.28, .26): p.box((x - .11, x + .11), (-1.08, -.98), (1.16, 1.30), 'cover', (.9, .7), 'bf')
    p.box((-.40, .40), (-1.66, -1.36), (.605, .612), 'plastic', skip='b')  # the hatch over the repair kit


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    use(P, ARCH, AXLE, (TYRE_R, .210), scale=200, middle=.72, tall=1.66, half=.93, longest=2.30, top=346, ends=732, rim_x=(.835, .862))
    atlas = sheet('vesel_atlas', draw)
    paint = material('Body', 'F2F4F7', .42, image=atlas)
    trim = material('Trim', '24282E', .7, image=atlas)
    glass = material('Glass', '1A1F27', .16)
    rim = material('Wheels', 'A4A9AF', .5)
    rubber = material('Tyres', '17191D', .9)
    mech = material('Mechanical', 'FFFFFF', .6, image=atlas)
    number = material('Plate', 'FFFFFF', .5, image=plate_image('STR 4175 R'))
    red, lamp_red = material('Taillights', 'E53935', .4, glow=.8), material('TaillightHousing', '7A1519', .45)
    white, lamp_dark = material('Headlights', 'E8EDEF', .3, glow=.8), material('HeadlightHousing', '2B2F36', .5)

    root = bpy.data.objects.new('Vesel', None)
    bpy.context.collection.objects.link(root)
    parts = []

    def part(name, origin=(0, 0, 0), parent=None):
        parts.append(Part(name, origin, parent))
        return parts[-1]

    body = part('Body'); body.named(BODY, paint); body.named(SILL, trim)
    bonnet = part('Bonnet', (0, V['WB1'].y, V['WB1'].z)); bonnet.named(BONNET, paint)
    # The tailgate hinges at the back of the roof and takes the rear window with it: turn about X, - to open.
    lid = part('Boot_Lid', (0, V['RB1'].y, V['RB1'].z)); lid.named(TAILGATE, paint); lid.named(REAR_WINDOW, glass)
    front = part('Bumper_Front'); front.named(BUMPER_FRONT, paint); front.named(CHIN, trim)
    rear = part('Bumper_Rear'); rear.named(BUMPER_REAR, paint); rear.named(HEEL, trim)
    nose = part('Trim'); nose.named(GRILLE, trim); nose.named(PILLAR, trim)
    heads = part('Lights_Front'); heads.named(HEADLIGHT, lamp_dark)
    tails = part('Lights_Rear'); tails.named(TAIL_RED, red); tails.named(TAIL_CLEAR, lamp_red)
    skin = cast(*parts)
    bonnet.lined(); lid.lined()

    # Guards round the arches. The end nearer the bumper goes with it when it comes off.
    for a, axle, owners in (('f', AXLE, (body,) * 4 + (front,) * 3), ('r', -AXLE, (rear,) * 3 + (body,) * 4)):
        edge, outer = [], []
        for i, ((dy, z), (gy, gz)) in enumerate(zip(ARCH, GUARD)):
            q = skin((3, axle + gy, gz), (-1, 0, 0))
            edge.append(Vector((.885, axle + dy, z))); outer.append(Vector(((q.x if q else .835) + .010, axle + gy, gz)))
        for i, owner in enumerate(owners):
            c = Vector((.5, axle, .35))
            both_sides(owner, [edge[i], edge[i + 1], outer[i + 1], outer[i]], trim, c)
            both_sides(owner, [outer[i], outer[i + 1], outer[i + 1] - Vector((.03, 0, 0)), outer[i] - Vector((.03, 0, 0))], trim, c)
            both_sides(owner, [edge[i], edge[i + 1], V[f'{a}{i + 1}'], V[f'{a}{i}']], trim, c, True)

    # Front: a bright bar across the grille from lamp to lamp with a blank square on it, and the fog lamps.
    lay(nose, skin, 'front', [(0, .826), (.420, .838), (.440, .814), (0, .800)], 'tank', .010)
    square = lambda y, z, r, lean: [(x * r, y + u * r * lean, z + u * r) for x, u in ((1, .7), (.7, 1), (-.7, 1), (-1, .7), (-1, -.7), (-.7, -1), (.7, -1), (1, -.7))]
    ring = square(2.172, .795, .080, -.40)
    nose.face(ring, 'tank'); nose.face(square(2.178, .795, .062, -.40), trim)
    for p, q in zip(ring, ring[1:4]): nose.face([p, q, (q[0], q[1] - .06, q[2]), (p[0], p[1] - .06, p[2])], trim, centre=Vector((0, 2.15, .795)))
    lay(front, skin, 'front', [(.565 + .034 * math.cos(t), .430 + .034 * math.sin(t)) for t in (math.pi * (k / 2 + .25) for k in range(4))], 'tank', .010)

    lay(rear, skin, 'rear', [(.560, .400), (.640, .400), (.625, .352), (.590, .352)], red)  # reflectors, in two pieces because the bumper bends
    lay(rear, skin, 'rear', [(.655, .400), (.800, .402), (.780, .356), (.640, .352)], red)
    lid.face(square(-2.008, 1.104, .040, .34), rim, centre=Vector((0, -1.5, 1.1)))  # blank badge

    for tag, owner, y, z, lean, s in (('Front', front, 2.180, .574, -.0066, 1), ('Rear', lid, -2.006, .922, .013, -1)):
        q = part(f'Plate_{tag}', (0, y, z), owner)  # its texture fills the face, so the game's own plate drawing can replace it
        w, h, c = .26, .0585, Vector((0, y - s * .1, z))
        at = lambda x, up, d: (-x * s, y + s * d + lean * up, z + up * h)  # x runs left to right as read
        f = [at(-w, -1, .012), at(w, -1, .012), at(w, 1, .012), at(-w, 1, .012)]
        b = [at(-w, -1, -.03), at(w, -1, -.03), at(w, 1, -.03), at(-w, 1, -.03)]
        q.face(f[::-1] if s > 0 else f, number, centre=c, uvs=[(0, 1), (1, 1), (1, 0), (0, 0)] if s > 0 else [(0, 0), (1, 0), (1, 1), (0, 1)])
        for i in (1, 2, 3): q.face([f[i], f[(i + 1) % 4], b[(i + 1) % 4], b[i]], 'plastic', centre=Vector((0, y, z)))

    panes = part('Glass'); panes.named(GLASS, glass)

    for y, z in ((-.087, 1.022),):  # front door handles (the rear ones hide in the window's dark corner): a ridge standing off the door
        x = skin((3, y, z), (-1, 0, 0)).x
        a, b = (x - .004, y - .12, z), (x - .004, y + .12, z - .006)
        r0, r1 = (x + .030, y - .09, z + .004), (x + .030, y + .09, z - .002)
        up, dn = .028, .024
        for pts in ([(a[0], a[1], a[2] + up), (b[0], b[1], b[2] + up), r1, r0], [(a[0], a[1], a[2] - dn), (b[0], b[1], b[2] - dn), r1, r0],
                    [(a[0], a[1], a[2] + up), (a[0], a[1], a[2] - dn), r0], [(b[0], b[1], b[2] + up), (b[0], b[1], b[2] - dn), r1]):
            both(nose, pts, paint)

    # the bar behind the rear door's glass
    lay(nose, cast(panes), 'side', [(-1.130, 1.189), (-1.185, 1.192), (-1.185, 1.384), (-1.130, 1.399)], trim, .006)
    body.face([(-.024, -1.06, 1.545), (.024, -1.06, 1.545), (0, -1.27, 1.640)], paint, centre=Vector((0, -1.2, 1.4)))  # aerial
    for s in (1, -1): body.face([(s * .024, -1.06, 1.545), (s * .024, -1.31, 1.510), (0, -1.33, 1.625), (0, -1.27, 1.640)], paint, centre=Vector((0, -1.22, 1.55)))

    # Spoiler: a wedge over the top of the rear window that lifts with the tailgate, with the third brake lamp in its edge.
    rb0, rb1, e0, e1 = V['RB0'], V['RB1'], Vector((0, -1.643, 1.478)), Vector((.545, -1.585, 1.462))
    g0, g1 = rb0.lerp(V['GB0'], .40), rb1.lerp(V['GB1'], .40)
    drop, c = Vector((0, .040, -.060)), Vector((0, -1.50, 1.44))
    both_sides(lid, [rb0, rb1, e1, e0], paint, c); both_sides(lid, [e0, e1, e1 + drop, e0 + drop], paint, c)
    both_sides(lid, [e0 + drop, e1 + drop, g1, g0], trim, c); both_sides(lid, [rb1, e1, e1 + drop, g1], paint, c)
    at = lambda x, t: e0.lerp(e1, x / .545) + drop * t + Vector((0, -.006, -.003))
    both_sides(lid, [at(.16, .2), at(.16, .75), at(0, .75), at(0, .2)], red, c)

    # Lamps: two bright reflectors and an orange indicator in a dark housing; red over clear at the back.
    both(heads, on('P2 P3 P4', (.86, .07, .07), (.07, .87, .06), (.05, .42, .53), (.50, .04, .46)), white)
    both(heads, on('P2 P4 P12', (.48, .49, .03), (.05, .92, .03), (.03, .52, .45), (.36, .04, .60)), white)
    both(heads, on('P1 P12 P4', (.74, .13, .13), (.28, .66, .06), (.28, .06, .66)), 'orange')
    both(tails, on('Lc Lm Ld', (.80, .13, .07), (.06, .87, .07), (.06, .13, .81)), 'tank')
    both(tails, on('Lm Ln Ld', (.87, .06, .07), (.10, .80, .10), (.13, .06, .81)), 'tank')

    under = part('Underside')
    for a, axle in (('f', AXLE), ('r', -AXLE)):
        for names in lowpoly.WELLS.split('|'):
            if names[0] == a:
                for s in (1, -1): under.face([(V[k].x * s, V[k].y, V[k].z) for k in names.split()], 'well', centre=Vector((s * .8, axle, .35)), inward=True)
    for names, owner in zip(FLOOR.split('|'), (front, rear)):  # nose and tail, each one face across the car, leaving with its bumper
        half = [V[k] for k in names.split()]
        owner.face(half + [(-p.x, p.y, p.z) for p in half[:0:-1]], 'floor')
    flat = lambda x, y0, y1: under.face([(-x, y0, .25), (x, y0, .25), (x, y1, .25), (-x, y1, .25)], 'floor')
    flat(.835, V['r7'].y, V['f0'].y); flat(.56, V['f0'].y, V['f7'].y); flat(.56, V['r0'].y, V['r7'].y)

    detail = part('Underside_Detail'); detail.move = Vector((0, 0, .045)); lowpoly.underside(detail)
    for pts, _, _ in detail.faces:  # the silencer and tailpipe, tucked up behind the bumper
        for q in pts:
            if q.y > 1.73: q.y = 1.73 + (q.y - 1.73) * .5  # the undertray, no further forward than the crash beam
            if q.y < -1.73: q.y, q.z = -1.73 + (q.y + 1.73) * .40, .255 + (q.z - .195) * .3
    lift = Vector((0, -.11, .10))
    bay, motor, inverter = part('Engine_Bay'), part('Engine'), part('Engine_Hybrid')
    for p, make in ((bay, lowpoly.engine_bay), (motor, lowpoly.engine), (inverter, lowpoly.engine_hybrid)): p.move = lift; make(p)
    bay.faces = [f for f in bay.faces if not (f[1] == 'steel' and len(f[0]) == 6)]  # no suspension towers: they would cut through these wings
    cabin(part('Boot_Bay'))
    back, tail = part('Behind_Front'), part('Behind_Rear')
    back.move, tail.move = Vector((0, 0, .06)), Vector((0, 0, .015))
    lowpoly.behind(back, 1, nose=(1.715, 1.920, .50, .70)); lowpoly.behind(tail, -1, tail=(1.715, 1.850, .60, .54))
    for p in (back, tail):
        for pts, _, _ in p.faces:
            for q in pts:
                if abs(abs(q.y) - 1.715) < 1e-5 and q.z > .52: q.z = .95 if q.y < 0 else .86 if abs(q.x) > .6 else .78  # up behind the lamps, so nothing shows through under them
                q.x = max(-.77, min(.77, q.x))

    for p, spec, end in ((back, 'P1 f5 f6', (.77, 1.715, .86)), (tail, 'T r2 r1', (.77, -1.715, .95))):  # the open end of each wing, seen from the side
        both_sides(p, [Vector((V[k].x * .97, V[k].y, V[k].z)) - p.move for k in spec.split()] + [Vector(end) - p.move], 'well', Vector((.3, end[1], .7)))

    for tag, s in (('R', 1), ('L', -1)):  # the game puts its own mirrors, with a picture in them, where these are
        up = Vector((s * -.045, -.07, .160))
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
        parts.append(wheel(f'Wheel_{tag}', x * TRACK_HALF, y * AXLE, (rubber, rim), 5))

    save('Vesel', parts, root, mech, HERE)


def both_sides(p, pts, mat, centre, inward=False):
    """A face and its mirror image, each turned away from (or, inward, towards) a centre on its own side."""
    for s in (1, -1): p.face([(q[0] * s, q[1], q[2]) for q in pts], mat, centre=Vector((centre.x * s, centre.y, centre.z)), inward=inward)


main()

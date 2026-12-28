"""Builds the low-poly Pryus liftback and writes pryus.blend and pryus.glb next to this file.

    blender --background --factory-startup --python models/pryus/build_pryus.py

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

# 4.600 m long, 1.780 m wide, 1.430 m tall, 2.75 m between the axles. Lengths are measured off the sheet's side view against the wheelbase; its
# overhangs are drawn 9% short of the stated length and its height 10% too tall, so both are brought to the printed size.
AXLE, TYRE_R, TRACK_HALF = 1.375, .335, .770

# ---------------------------------------------------------------- points (right-hand side)
P = {
    # roof, front to back: 0 = centre line, 1 = edge. The peak is just behind the door pillar
    'RF0': (0, .33, 1.350), 'RF1': (.535, .27, 1.332), 'RN0': (0, .02, 1.408), 'RN1': (.555, .00, 1.384), 'RM0': (0, -.38, 1.430), 'RM1': (.562, -.38, 1.402),
    'RR0': (0, -.88, 1.396), 'RR1': (.558, -.88, 1.368), 'RB0': (0, -1.27, 1.322), 'RB1': (.550, -1.25, 1.298),
    # windscreen base and rear window base
    'WB0': (0, 1.250, 1.018), 'WBm': (.42, 1.225, 1.011), 'WB1': (.720, 1.130, .995), 'GB0': (0, -2.170, 1.137), 'GB1': (.585, -2.105, 1.124),
    # side window outline: w = bottom, t = top (a/b either side of the door pillar)
    'w0': (.735, -1.667, 1.122), 'w1': (.772, -1.310, 1.045), 'w2a': (.795, -.320, .998), 'w2b': (.797, -.175, .992), 'w4': (.812, .780, .942), 'w3': (.775, 1.060, .985),
    't0': (.645, -1.020, 1.298), 't1r': (.615, -.720, 1.350), 't1a': (.607, -.365, 1.364), 't1b': (.608, -.235, 1.362), 't2': (.625, .176, 1.325), 't3': (.695, .575, 1.188),
    # shoulder
    'h1': (.845, -1.800, .930), 'h2': (.880, -1.380, .875), 'h3': (.882, -.250, .855), 'h4': (.866, 1.000, .845),
    # doors: the crease in their lower half climbs towards the back
    'd1': (.888, -.900, .520), 'd2': (.882, -.200, .420), 'd3': (.882, .900, .420), 'l1': (.866, -.870, .300), 'l2': (.866, .860, .300),
    # bonnet
    'HC': (0, 1.520, .955), 'HE': (.715, 1.480, .905), 'HM0': (0, 1.840, .872), 'HM1': (.700, 1.827, .826), 'P2': (.470, 2.066, .774), 'HL': (0, 2.100, .785),
    # headlamp, a C open towards the middle: outer top, mouth, outer foot, foot; L where it runs into the grille
    'P1': (.832, 1.700, .860), 'M': (.670, 1.930, .782), 'P4': (.826, 1.848, .688), 'P5': (.625, 2.068, .640), 'L2': (.390, 2.208, .693), 'L3': (.390, 2.224, .616),
    # nose: grille, intake outline I, lip Z
    'N0': (0, 2.245, .697), 'G0': (0, 2.258, .604),
    'I0': (0, 2.258, .436), 'I1': (.525, 2.172, .436), 'I2': (.670, 2.062, .310), 'I3': (.842, 1.880, .272), 'I4': (.580, 2.140, .222), 'I5': (0, 2.248, .222),
    'Z0': (0, 2.262, .188), 'Z1': (.580, 2.158, .188), 'Z2': (.846, 1.865, .205),
    # tail: tailgate lip, light bar (c middle, a edge of the tailgate, b outer end), lamp outline and its fang T
    'DE0': (0, -2.250, 1.113), 'DE1': (.600, -2.185, 1.098), 'c1': (0, -2.258, 1.014), 'a1': (.582, -2.200, 1.018), 'c2': (0, -2.262, .974), 'a2': (.574, -2.208, .972),
    'b1': (.705, -2.130, 1.030), 'b2': (.755, -2.105, .966), 'LT2': (.725, -2.095, 1.052), 'LTs': (.803, -2.047, .924), 'T': (.874, -1.965, .670),
    'LB0': (0, -2.268, .898), 'LB1': (.560, -2.218, .896), 'LB2': (.752, -2.118, .900),
    'B0': (0, -2.300, .735), 'B1': (.550, -2.250, .735),  # foot of the tailgate
    # bumper: crease C, black panel D with the reflectors R, foot F
    'C0': (0, -2.338, .700), 'C1': (.620, -2.280, .700), 'C2': (.838, -2.130, .695), 'C3': (.886, -1.780, .590),
    'D0': (0, -2.326, .556), 'D1': (.430, -2.296, .556), 'D2': (.630, -2.250, .392), 'D3': (.785, -2.158, .388), 'D4': (.826, -2.128, .320), 'D5': (.600, -2.246, .282), 'D6': (0, -2.312, .282),
    'R1': (.806, -2.143, .352), 'R2': (.655, -2.240, .352), 'F0': (0, -2.308, .246), 'F1': (.600, -2.232, .242), 'F2': (.838, -2.080, .232),
}
ARCH = [(-.385, .22), (-.380, .42), (-.275, .615), (-.105, .712), (.105, .712), (.275, .615), (.380, .42), (.385, .22)]

BODY = '''RF0 RF1 RN1 RN0|RN0 RN1 RM1 RM0|RM0 RM1 RR1 RR0|RR0 RR1 RB1 RB0
RF1 WB1 w3 t3|RF1 t3 t2|RF1 t2 RN1|RN1 t2 t1b RM1|RM1 t1b t1a|RM1 t1a t1r RR1|RR1 t1r t0 RB1|RB1 t0 w0 GB1
GB1 w0 h1|GB1 h1 LT2|GB1 LT2 DE1|LT2 h1 LTs|LTs h1 T
w0 w1 h2 h1|w1 w2a h3 h2|w2a w2b h3|w2b w4 h4 h3|w4 w3 h4|WB1 h4 w3
h2 h3 d2 d1|h3 h4 d3 d2|d1 d2 l1|d2 l2 l1|d2 d3 l2|l1 l2 f0 r7
h2 d1 r5|r5 d1 l1 r6|r6 l1 r7|h2 r5 r4|h2 r4 r3 h1|h1 r3 T|T r3 r2|T r2 C3|C3 r2 r1
h4 f2 d3|h4 f3 f2|h4 P1 f4 f3|P1 f5 f4|d3 f2 f1 l2|l2 f1 f0
WB1 h4 P1 HE|HE P1 HM1'''
BONNET = 'WB0 WBm HC|WBm HE HC|WBm WB1 HE|HC HE HM1 HM0|HM0 HM1 P2 HL'
TAILGATE = 'LB0 LB1 B1 B0'
TAILGATE_DARK = 'GB0 GB1 DE1 DE0|DE0 DE1 a1 c1|c2 a2 LB1 LB0'
LIGHT_BAR = 'c1 a1 a2 c2'
REAR_WINDOW = 'RB0 RB1 GB1 GB0'
NOSE = 'P2 HL N0 L2|P2 L2 M'
GRILLE = 'L2 N0 G0 L3'
BUMPER_FRONT = 'G0 L3 I1 I0|L3 P5 I1|P5 P4 I2 I1|P4 I3 I2|P1 P4 f5|P4 f6 f5|P4 I3 f6|I3 f7 f6|I3 Z2 f7|I5 I4 Z1 Z0|I4 I3 Z2 Z1'
INTAKE = 'I0 I1 I4 I5|I1 I2 I4|I2 I3 I4'
BUMPER_REAR = 'LB1 LB2 C1|LB1 C1 B1|LB2 C2 C1|LB2 T C2|C2 T C3|B0 B1 C1 C0|C0 C1 D1 D0|C1 D2 D1|C1 C2 D3 D2|C2 D4 D3|C2 C3 r1 D4|D4 r1 r0 F2|D6 D5 F1 F0|D5 D4 F2 F1'
DIFFUSER = 'D0 D1 D5 D6|D1 D2 D5|D2 R2 D5|R2 R1 D4 D5'
REFLECTOR = 'D2 D3 R1 R2|D3 D4 R1'
GLASS = 'RF0 RF1 WBm WB0|RF1 WB1 WBm|w0 w1 t0|w1 w2a t1a t1r t0|w2b w4 t3 t2 t1b|w4 w3 t3'
PILLAR = 'w2a w2b t1b t1a'
HEADLIGHT = 'P1 HM1 P2 M|P1 M P4|M P5 P4|M L2 P5|L2 L3 P5'
TAILLIGHT = 'DE1 LT2 b1 a1|LT2 LTs b2 b1|a2 b2 LB2 LB1|LTs LB2 b2|LTs T LB2'
FLOOR = 'Z0 Z1 Z2 f7|F0 F1 F2 r0'


def draw(px, line, grid):
    SIDE, TOP, FRONT, REAR = views()
    gap = .42
    side = lambda *yz: [(0, y, z) for y, z in yz]
    line(SIDE, side((-1.31, 1.05), (-1.285, .88), (-1.177, .726), (-1.008, .57), (-.915, .44), (-.89, .30), (.865, .29), (.90, .57), (.913, .86), (.90, .965)), 1.8, gap)  # doors
    line(SIDE, side((-.245, 1.0), (-.19, .85), (-.195, .295)), 1.8, gap)
    line(SIDE, side((1.79, .775), (1.63, .72)), 1.5, .7)  # tops of the bumpers
    line(SIDE, side((-1.965, .67), (-1.74, .60)), 1.5, .7)
    for s in (1, -1):
        line(TOP, [(s * P[k][0], P[k][1], 0) for k in ('RF1', 'RN1', 'RM1', 'RR1', 'RB1', 'GB1')], 7, .16)  # the black channel along the roof
        line(TOP, [(s * P[k][0], P[k][1], 0) for k in ('WB1', 'HE', 'HM1')], 3, .45)  # bonnet: the line straddles the real edge
        line(REAR, [(s * P[k][0], 0, P[k][2]) for k in ('DE1', 'LB1', 'B1', 'B0')], 3, gap)  # tailgate
        line(REAR, [(0, 0, .520), (s * .36, 0, .520), (s * .50, 0, .325)], 2.5, .45)  # the recess for the plate
        line(FRONT, [(0, 0, .785), (s * .470, 0, .774)], 3, .5)
        line(FRONT, [(0, 0, .400), (s * .50, 0, .400), (s * .585, 0, .262), (0, 0, .250)], 3, .3)  # intake
        for z in (.290, .325, .360): line(FRONT, [(0, 0, z), (s * (.72 - z * .60), 0, z)], 2.5, .4)


def cabin(p):
    """What the open tailgate shows: the load floor, the backs of the rear seats, and the trim up both sides to the roof."""
    rb0, rb1, gb1, de1, lb1, b1, b0 = (tuple(V[k]) for k in ('RB0', 'RB1', 'GB1', 'DE1', 'LB1', 'B1', 'B0'))
    top, bar, sill, waist = (.53, -1.10, 1.25), (.545, -1.00, .74), (.545, -2.12, .725), (.60, -1.95, .98)
    mid = Vector((0, -1.65, .95))
    tub(p, [(rb0, rb1, top, (0, -1.10, 1.28)), (rb1, waist, bar, top), (rb1, gb1, waist), (gb1, de1, waist), (de1, lb1, waist), (waist, lb1, b1, sill), (waist, sill, bar), (b1, sill, (0, -2.16, .725), b0)], 'carpet', mid)
    p.face([bar, sill, (0, -2.16, .725), (-.545, -2.12, .725), (-.545, -1.00, .74)], 'bay', centre=mid, inward=True)
    p.face([(-.545, -1.00, .74), bar, top, (0, -1.10, 1.28), (-.53, -1.10, 1.25)], 'carpet', centre=mid, inward=True)
    for x in (-.27, .27):  # rear seats
        p.box((x - .24, x + .24), (-1.20, -1.05), (.74, 1.10), 'cover', (.96, .7), 'bf')
        p.box((x - .11, x + .11), (-1.18, -1.08), (1.11, 1.21), 'cover', (.9, .7), 'bf')
    p.box((-.42, .42), (-1.90, -1.50), (.735, .748), 'plastic', skip='b')  # the hatch over the repair kit


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    use(P, ARCH, AXLE, (TYRE_R, .205), longest=2.36, rim_x=(.866, .888))
    atlas = sheet('pryus_atlas', draw)
    paint = material('Body', 'F2F4F7', .42, image=atlas)
    trim = material('Trim', '24282D', .7, image=atlas)
    glass = material('Glass', '171D25', .16)
    rim = material('Wheels', 'A9AFB6', .5)
    rubber = material('Tyres', '17191D', .9)
    mech = material('Mechanical', 'FFFFFF', .6, image=atlas)
    number = material('Plate', 'FFFFFF', .5, image=plate_image('STR 4175 R'))
    red, lamp_red = material('Taillights', 'E53935', .4, glow=.8), material('TaillightHousing', '1E2025', .45)
    white, lamp_dark = material('Headlights', 'E8EDEF', .3, glow=.8), material('HeadlightHousing', '1A1E23', .5)

    root = bpy.data.objects.new('Pryus', None)
    bpy.context.collection.objects.link(root)
    parts = []

    def part(name, origin=(0, 0, 0), parent=None):
        parts.append(Part(name, origin, parent))
        return parts[-1]

    body = part('Body'); body.named(BODY, paint)
    # The bonnet hinges at the windscreen, the tailgate at the back of the roof, taking the rear window with it: turn about X, + and - to open.
    bonnet = part('Bonnet', (0, V['WB1'].y, V['WB1'].z)); bonnet.named(BONNET, paint); bonnet.lined()
    lid = part('Boot_Lid', (0, V['RB1'].y, V['RB1'].z))
    lid.named(TAILGATE, paint); lid.named(TAILGATE_DARK, trim); lid.named(LIGHT_BAR, red); lid.named(REAR_WINDOW, glass); lid.lined()
    front = part('Bumper_Front'); front.named(BUMPER_FRONT, paint); front.named(INTAKE, trim)
    rear = part('Bumper_Rear'); rear.named(BUMPER_REAR, paint); rear.named(DIFFUSER, trim); rear.named(REFLECTOR, 'red')

    for tag, owner, y, z, lean, s in (('Front', front, 2.250, .330, .003, 1), ('Rear', rear, -2.322, .425, -.003, -1)):
        q = part(f'Plate_{tag}', (0, y, z), owner)  # its texture fills the face, so the game's own plate drawing can replace it
        w, h, c = .26, .0585, Vector((0, y - s * .1, z))
        at = lambda x, up, d: (-x * s, y + s * d + lean * up, z + up * h)  # x runs left to right as read
        f = [at(-w, -1, .012), at(w, -1, .012), at(w, 1, .012), at(-w, 1, .012)]
        b = [at(-w, -1, -.03), at(w, -1, -.03), at(w, 1, -.03), at(-w, 1, -.03)]
        q.face(f[::-1] if s > 0 else f, number, centre=c, uvs=[(0, 1), (1, 1), (1, 0), (0, 0)] if s > 0 else [(0, 0), (1, 0), (1, 1), (0, 1)])
        for i in range(4): q.face([f[i], f[(i + 1) % 4], b[(i + 1) % 4], b[i]], 'plastic', centre=Vector((0, y, z)))

    glazing = part('Glass'); glazing.named(GLASS, glass)

    grille = part('Trim'); grille.named(GRILLE, trim); grille.named(PILLAR, trim); grille.named(NOSE, paint)
    grille.face(oval(0, 2.262, .655, .085, .046, 10, -.15), trim, centre=Vector((0, 1.5, .65)))  # blank badge
    grille.face(oval(0, 2.266, .655, .062, .031, 10, -.15), rim, centre=Vector((0, 1.5, .65)))
    skin = cast(glazing)  # bars of the rear quarter window, and the back door's handle standing in the black corner
    lay(grille, skin, 'side', [(-1.010, 1.033), (-.965, 1.031), (-.985, 1.300), (-1.018, 1.294)], trim, .005)
    lay(grille, skin, 'side', [(-1.305, 1.050), (-1.200, 1.043), (-1.045, 1.282), (-1.085, 1.266)], trim, .005)
    lay(grille, skin, 'side', [(-1.235, 1.075), (-1.200, 1.073), (-1.095, 1.235), (-1.125, 1.225)], 'iron', .016)
    for y, z in ((-.02, .872),):  # front door handle: a ridge standing off the door
        x = .878
        a, b = (x - .012, y - .12, z), (x - .012, y + .12, z - .008)
        r0, r1 = (x + .022, y - .09, z + .004), (x + .022, y + .09, z - .004)
        up, dn = .030, .026
        for pts in ([(a[0], a[1], a[2] + up), (b[0], b[1], b[2] + up), r1, r0], [(a[0], a[1], a[2] - dn), (b[0], b[1], b[2] - dn), r1, r0],
                    [(a[0], a[1], a[2] + up), (a[0], a[1], a[2] - dn), r0], [(b[0], b[1], b[2] + up), (b[0], b[1], b[2] - dn), r1]):
            both(grille, pts, paint)

    heads = part('Lights_Front'); heads.named(HEADLIGHT, lamp_dark)
    # the light: down the outer side and in along the foot, thinning out towards the grille
    both(heads, on('P1 M P4', (.84, .11, .05), (.70, .05, .25), (0, .45, .55), (0, .86, .14)), white)
    both(heads, on('M P5 P4', (.86, 0, .14), (.45, 0, .55), (.50, .50, 0), (.86, .14, 0)), white)
    both(heads, on('M L2 P5', (.86, 0, .14), (.05, .93, .02), (.03, .87, .10), (.50, 0, .50)), white)
    tails = part('Lights_Rear'); tails.named(TAILLIGHT, lamp_red); tails.named('a1 b1 b2 a2', red)

    fin = Vector((0, -1.0, 1.30))  # aerial
    for s in (1, -1): body.face([(0, -.90, 1.393), (s * .028, -1.09, 1.356), (0, -1.09, 1.445), (0, -1.03, 1.445)], paint, centre=fin)
    body.face([(-.028, -1.09, 1.356), (.028, -1.09, 1.356), (0, -1.09, 1.445)], paint, centre=fin)

    under = part('Underside')
    for a, axle in (('f', AXLE), ('r', -AXLE)):
        for names in lowpoly.WELLS.split('|'):
            if names[0] == a:
                for s in (1, -1): under.face([(V[k].x * s, V[k].y, V[k].z) for k in names.split()], 'well', centre=Vector((s * .8, axle, .3)), inward=True)
    for names, owner in zip(FLOOR.split('|'), (front, rear)):  # nose and tail, each one face across the car, leaving with its bumper
        half = [V[k] for k in names.split()]
        owner.face(half + [(-p.x, p.y, p.z) for p in half[:0:-1]], 'floor')
    flat = lambda x, y0, y1, z0, z1: under.face([(-x, y0, z0), (x, y0, z0), (x, y1, z1), (-x, y1, z1)], 'floor')
    flat(.866, V['r7'].y, V['f0'].y, .22, .22); flat(.56, V['f0'].y, V['f7'].y, .22, .22); flat(.56, V['r0'].y, V['r7'].y, .22, .22)

    detail = part('Underside_Detail'); detail.move = Vector((0, 0, .03)); underside(detail)
    for pts, _, _ in detail.faces:  # the silencer tucked up behind the bumper
        for q in pts:
            if q.y < -1.70: q.y, q.z = max(q.y, -2.20), max(q.z, .222)
    for name, fill in (('Engine_Bay', engine_bay), ('Engine', engine), ('Engine_Hybrid', engine_hybrid)):
        p = part(name); p.move = Vector((0, -.13, -.01)); fill(p)  # a shorter nose than the Aldis
    cabin(part('Boot_Bay'))
    for name, end in (('Behind_Front', 1), ('Behind_Rear', -1)):
        p = part(name); behind(p, end, nose=(1.768, 1.955, .50, .64), tail=(1.768, 2.120, .60, .722))
        for pts, _, _ in p.faces:
            for q in pts:
                if abs(abs(q.y) - 1.768) < 1e-5 and q.z > .55: q.z = .69  # up behind the lamps, so nothing shows through under them
                q.x = max(-.83, min(.83, q.x))
    for s in (1, -1):  # and behind the tail lamps, up the outside of the load bay
        c = Vector((s * .3, -1.9, .6))
        p.face([(s * .60, -1.768, .68), (s * .60, -2.120, .68), (s * .60, -2.120, .895), (s * .60, -1.768, .895)], 'bay', centre=c)
        p.face([(s * .60, -2.120, .70), (s * .54, -2.120, .722), (s * .60, -2.120, .895)], 'bay', centre=c)
        p.face([(s * .60, -1.768, .68), (s * .83, -1.768, .68), (s * .83, -1.768, .90), (s * .60, -1.768, .90)], 'well', centre=Vector((s * .3, -1.0, .8)))

    for tag, s in (('R', 1), ('L', -1)):  # each mirror is its own node, hinged at the door, so it can be knocked off
        m = part(f'Mirror_{tag}', (s * .79, .68, .95))
        # sections from the door outwards: front foot, front top, back top, back foot
        shift = lambda pts: [(x - .030, y - .065, .990 + (z - .940) * .72) for x, y, z in pts]
        inn = shift([(.845, .79, .950), (.845, .79, 1.040), (.845, .65, 1.055), (.845, .65, .950)])
        mid = shift([(.930, .78, .940), (.930, .76, 1.075), (.930, .63, 1.090), (.930, .63, .940)])
        out = shift([(1.030, .70, .975), (1.025, .69, 1.035), (1.025, .63, 1.045), (1.030, .63, .970)])
        centre = Vector((s * .885, .645, 1.025))
        f = lambda pts, mat: m.face([(x * s, y, z) for x, y, z in pts], mat, centre=centre)
        for a, b in ((inn, mid), (mid, out)):
            f([a[0], a[1], b[1], b[0]], paint); f([a[1], a[2], b[2], b[1]], paint); f([a[0], a[3], b[3], b[0]], trim)
        f(out, paint); f(inn, trim)
        f([inn[2], mid[2], out[2], out[3], mid[3], inn[3]], glass)
        foot = [(.770, .73, .945), (.770, .62, .945), (.875, .62, .980), (.875, .71, .980)]
        low = [(.830, .71, .860), (.830, .63, .860)]
        f([foot[0], low[0], foot[3]], trim); f([low[0], low[1], foot[2], foot[3]], trim); f([foot[1], low[1], foot[2]], trim)

    for tag, x, y in (('FL', -1, 1), ('FR', 1, 1), ('RL', -1, -1), ('RR', 1, -1)):
        parts.append(wheel(f'Wheel_{tag}', x * TRACK_HALF, y * AXLE, (rubber, rim), 7))

    save('Pryus', parts, root, mech, HERE)


main()

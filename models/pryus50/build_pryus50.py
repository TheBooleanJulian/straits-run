"""Builds the low-poly Pryus 50, the older taxi liftback, and writes pryus50.blend and pryus50.glb next to this file.

    blender --background --factory-startup --python models/pryus50/build_pryus50.py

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

# 4.540 m long, 1.760 m wide, 1.470 m tall, 2.70 m between the axles. Lengths are measured off the sheet's side view against the wheelbase; its
# overhangs are drawn 6% short of the stated length and its height 6% too tall, so both are brought to the printed size.
AXLE, TYRE_R, TRACK_HALF = 1.350, .325, .762

# ---------------------------------------------------------------- points (right-hand side)
P = {
    # roof, front to back: 0 = centre line, 1 = edge. K is the tip of the painted finger that reaches back over the rear quarter window
    'RF0': (0, .400, 1.388), 'RF1': (.535, .330, 1.372), 'RN0': (0, .100, 1.448), 'RN1': (.555, .080, 1.425), 'RM0': (0, -.240, 1.470), 'RM1': (.565, -.240, 1.444),
    'RR0': (0, -.850, 1.432), 'RR1': (.565, -.850, 1.406), 'RB0': (0, -1.390, 1.347), 'RB1': (.558, -1.290, 1.342), 'K': (.632, -1.370, 1.262),
    # windscreen base and rear window base
    'WB0': (0, 1.245, 1.020), 'WBm': (.42, 1.205, 1.012), 'WB1': (.712, 1.085, .992), 'GB0': (0, -2.050, 1.166), 'GB1': (.622, -1.900, 1.152),
    # side window outline: w = bottom, t = top (a/b either side of the door pillar)
    'w0': (.700, -1.790, 1.145), 'w1': (.762, -1.256, 1.100), 'w2a': (.790, -.330, 1.014), 'w2b': (.792, -.190, 1.003), 'w4': (.806, .890, .917), 'w3': (.772, 1.020, .972),
    't1r': (.622, -1.093, 1.302), 't1a': (.612, -.370, 1.388), 't1b': (.612, -.230, 1.392), 't2': (.616, .170, 1.364), 't3': (.690, .630, 1.192),
    # shoulder crease, climbing to the waist of the tail lamp; S is the top of the front wing
    'h1': (.846, -1.740, .940), 'h2': (.868, -1.300, .900), 'h3': (.878, -.250, .806), 'h4': (.874, .960, .715), 'S': (.846, 1.330, .850),
    # doors: the crease in their lower half climbs towards the back
    'd1': (.876, -.880, .465), 'd2': (.878, -.200, .395), 'd3': (.876, .870, .335), 'l1': (.860, -.850, .285), 'l2': (.860, .860, .275),
    # bonnet, its front corners running along the top of the headlamps
    'HC': (0, 1.593, .967), 'HE': (.738, 1.330, .945), 'HM0': (0, 1.936, .856), 'HM1': (.778, 1.580, .880), 'M': (.612, 1.930, .797), 'P2': (.385, 2.140, .702), 'HL': (0, 2.192, .722),
    'P4': (.806, 1.850, .700),  # the headlamp's outer foot
    # nose: grille slit from E in to the middle, corner intakes V, wide intake I, lip Z over its foot Y
    'E': (.517, 2.100, .632), 'Nm': (.260, 2.198, .606), 'N0': (0, 2.236, .592), 'Gm': (.260, 2.212, .560), 'G0': (0, 2.250, .540),
    'V1': (.805, 1.925, .602), 'V2': (.705, 2.030, .560), 'V3': (.826, 1.925, .300),
    'I0': (0, 2.250, .405), 'I1': (.463, 2.165, .400), 'I2': (.670, 2.030, .272), 'I5': (0, 2.232, .272),
    'Z0': (0, 2.278, .250), 'Z1': (.640, 2.090, .250), 'Z2': (.842, 1.880, .205), 'Y0': (0, 2.262, .195), 'Y1': (.630, 2.070, .195),
    # tail: spoiler lip, lower rear window c, tail lamp (LT top, LW waist, T foot)
    'DE0': (0, -2.196, 1.138), 'DE1': (.655, -2.092, 1.120), 'c1': (0, -2.170, 1.108), 'LT1': (.655, -2.076, 1.088), 'LT2': (.768, -2.010, 1.082), 'LTs': (.798, -1.718, 1.062),
    'LB0': (0, -2.176, .945), 'LW1': (.664, -2.090, .938), 'LW2': (.762, -2.062, .925), 'T': (.782, -2.120, .612),
    'B0': (0, -2.234, .618), 'B1': (.520, -2.182, .622),  # foot of the tailgate
    # bumper: corner C, black panel D
    'Q': (.852, -1.985, .720), 'C2': (.848, -2.050, .560), 'C3': (.878, -1.760, .520), 'D0': (0, -2.262, .476), 'D1': (.625, -2.190, .472), 'D2': (.852, -2.030, .262), 'F0': (0, -2.232, .250), 'F1': (.600, -2.170, .242),
}
ARCH = [(-.380, .215), (-.375, .42), (-.272, .608), (-.105, .700), (.105, .700), (.272, .608), (.375, .42), (.380, .215)]

BODY = '''RF0 RF1 RN1 RN0|RN0 RN1 RM1 RM0|RM0 RM1 RR1 RR0|RR0 RR1 RB1 RB0
RF1 WB1 w3 t3|RF1 t3 t2|RF1 t2 RN1|RN1 t2 t1b RM1|RM1 t1b t1a|RM1 t1a t1r RR1|RR1 t1r K RB1
GB1 w0 LTs|GB1 LTs LT2|GB1 LT2 DE1|DE1 LT2 LT1|w0 h1 LTs|LTs h1 LW2|LW2 h1 Q|LW2 Q T|T Q C2|Q h1 C3|Q C3 C2
w0 w1 h2 h1|w1 w2a h3 h2|w2a w2b h3|w2b w4 h4 h3|w4 w3 h4|w3 S h4|w3 WB1 S|WB1 HE S|HE HM1 S
h2 h3 d2 d1|h3 h4 d3 d2|d1 d2 l1|d2 l2 l1|d2 d3 l2|l1 l2 f0 r7
h2 d1 r5|r5 d1 l1 r6|r6 l1 r7|h2 r5 r4|h2 r4 r3 h1|h1 r3 r2|h1 r2 C3|C3 r2 r1
h4 S f3|h4 f3 f2|h4 f2 d3|d3 f2 f1 l2|l2 f1 f0|S f4 f3|S HM1 f5 f4'''
BONNET = 'WB0 WBm HC|WBm HE HC|WBm WB1 HE|HC HE HM1 HM0|HM0 HM1 M|HM0 M P2 HL'
TAILGATE = 'GB0 GB1 DE1 DE0|DE0 DE1 LT1 c1|LB0 LW1 B1 B0'
REAR_WINDOW = 'RB0 RB1 GB1 GB0|c1 LT1 LW1 LB0'  # split by the spoiler
NOSE = 'HL P2 Nm N0|P2 E Nm'
GRILLE = 'E Nm Gm|Nm N0 G0 Gm'
BUMPER_FRONT = 'P2 P4 E|P4 V2 E|P4 V1 V2|HM1 P4 f5|P4 f6 f5|P4 V1 f6|V1 V3 f6|V3 Z2 f7 f6|G0 Gm I1 I0|Gm E I1|E V2 I1|V2 V3 I2 I1|V3 Z2 Z1 I2|I5 I2 Z1 Z0|Z0 Z1 Y1 Y0|Z1 Z2 Y1'
INTAKE = 'I0 I1 I2 I5|V1 V2 V3'
BUMPER_REAR = 'LW1 T B1|B0 B1 D1 D0|B1 T D1|T C2 D1|C2 D2 D1|C2 C3 r1 D2|D2 r1 r0'
DIFFUSER = 'D0 D1 F1 F0|D1 D2 F1'
GLASS = 'RF0 RF1 WBm WB0|RF1 WB1 WBm|w1 w2a t1a t1r|w0 w1 t1r K|RB1 K w0 GB1|w2b w4 t3 t2 t1b|w4 w3 t3'
PILLAR = 'w2a w2b t1b t1a'
HEADLIGHT = 'HM1 M P4|M P2 P4'
FLOOR = 'Y0 Y1 Z2 f7|F0 F1 D2 r0'


def draw(px, line, grid):
    SIDE, TOP, FRONT, REAR = views()
    gap = .42
    side = lambda *yz: [(0, y, z) for y, z in yz]
    line(SIDE, side((-1.256, 1.10), (-1.184, .91), (-1.00, .56), (-.88, .37), (-.80, .295), (-.70, .275), (.80, .265), (.845, .30), (.875, .70), (.89, .92)), 1.8, gap)  # doors
    line(SIDE, side((-.245, 1.01), (-.245, .27)), 1.8, gap)
    line(SIDE, side((-1.84, .99), (-1.60, .66)), 1.3, .72)  # crease and shut line behind the back door
    line(SIDE, side((-2.05, .56), (-1.72, .515)), 1.5, .6)  # tops of the bumpers
    line(SIDE, side((1.85, .70), (1.62, .625)), 1.5, .6)
    for s in (1, -1):
        line(TOP, [(s * P[k][0], P[k][1], 0) for k in ('RF1', 'RN1', 'RM1', 'RR1', 'RB1')], 3, .4)  # roof channel
        line(TOP, [(s * P[k][0], P[k][1], 0) for k in ('WB1', 'HE', 'HM1')], 3, .45)  # bonnet: the line straddles the real edge
        line(TOP, [(s * .56, 1.30, 0), (s * .24, 2.02, 0)], 2, .82)
        line(REAR, [(s * P[k][0], 0, P[k][2]) for k in ('LW1', 'B1', 'B0')], 3, gap)  # tailgate
        line(REAR, [(0, 0, .845), (s * .385, 0, .842), (s * .315, 0, .640), (0, 0, .640)], 2.5, .6)  # the recess for the plate
        line(REAR, [(0, 0, .335), (s * .70, 0, .335)], 3, .45)
        line(FRONT, [(0, 0, .722), (s * .385, 0, .702)], 3, .5)
        for z in (.300, .335, .370): line(FRONT, [(0, 0, z), (s * (1.0 - z * 1.35), 0, z)], 2.5, .4)


def cabin(p):
    """What the open tailgate shows: the load floor, the backs of the rear seats, and the trim up both sides to the roof."""
    rb0, rb1, gb1, de1, lt1, lw1, b1, b0 = (tuple(V[k]) for k in ('RB0', 'RB1', 'GB1', 'DE1', 'LT1', 'LW1', 'B1', 'B0'))
    top, bar, sill, waist = (.53, -1.12, 1.29), (.545, -1.02, .62), (.510, -2.10, .605), (.60, -1.90, .97)
    mid = Vector((0, -1.65, .90))
    tub(p, [(rb0, rb1, top, (0, -1.12, 1.32)), (rb1, waist, bar, top), (rb1, gb1, waist), (gb1, de1, waist), (de1, lt1, waist), (lt1, lw1, waist), (waist, lw1, b1, sill), (waist, sill, bar), (b1, sill, (0, -2.14, .605), b0)], 'carpet', mid)
    p.face([bar, sill, (0, -2.14, .605), (-.510, -2.10, .605), (-.545, -1.02, .62)], 'bay', centre=mid, inward=True)
    p.face([(-.545, -1.02, .62), bar, top, (0, -1.12, 1.32), (-.53, -1.12, 1.29)], 'carpet', centre=mid, inward=True)
    for x in (-.27, .27):  # rear seats
        p.box((x - .24, x + .24), (-1.22, -1.07), (.62, 1.08), 'cover', (.96, .7), 'bf')
        p.box((x - .11, x + .11), (-1.20, -1.10), (1.09, 1.20), 'cover', (.9, .7), 'bf')
    p.box((-.40, .40), (-1.90, -1.50), (.615, .632), 'plastic', skip='b')  # the hatch over the repair kit


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    use(P, ARCH, AXLE, (TYRE_R, .205), tall=1.475, top=328, ends=718, rim_x=(.862, .880))
    atlas = sheet('pryus50_atlas', draw)
    paint = material('Body', 'F2F4F7', .42, image=atlas)
    trim = material('Trim', '24282D', .7, image=atlas)
    glass = material('Glass', '171D25', .16)
    rim = material('Wheels', 'B4BAC0', .5)
    rubber = material('Tyres', '17191D', .9)
    mech = material('Mechanical', 'FFFFFF', .6, image=atlas)
    number = material('Plate', 'FFFFFF', .5, image=plate_image('STR 4175 R'))
    red, lamp_red = material('Taillights', 'E53935', .4, glow=.8), material('TaillightHousing', '1E2025', .45)
    white, lamp_dark = material('Headlights', 'E8EDEF', .3, glow=.8), material('HeadlightHousing', '1A1E23', .5)

    root = bpy.data.objects.new('Pryus50', None)
    bpy.context.collection.objects.link(root)
    parts = []

    def part(name, origin=(0, 0, 0), parent=None):
        parts.append(Part(name, origin, parent))
        return parts[-1]

    body = part('Body'); body.named(BODY, paint)
    # The bonnet hinges at the windscreen, the tailgate at the back of the roof, taking the rear window with it: turn about X, + and - to open.
    bonnet = part('Bonnet', (0, V['WB1'].y, V['WB1'].z)); bonnet.named(BONNET, paint); bonnet.lined()
    lid = part('Boot_Lid', (0, V['RB1'].y, V['RB1'].z))
    lid.named(TAILGATE, paint); lid.named(REAR_WINDOW, glass); lid.lined()
    lay(lid, cast(lid), 'rear', [(0, 1.133), (.200, 1.128), (.200, 1.106), (0, 1.112)], red, .005)  # high brake lamp, under the spoiler lip
    front = part('Bumper_Front'); front.named(BUMPER_FRONT, paint); front.named(INTAKE, trim)
    rear = part('Bumper_Rear'); rear.named(BUMPER_REAR, paint); rear.named(DIFFUSER, trim)

    for tag, owner, y, z, lean, s in (('Front', front, 2.252, .338, .003, 1), ('Rear', lid, -2.216, .738, .0108, -1)):
        q = part(f'Plate_{tag}', (0, y, z), owner)  # its texture fills the face, so the game's own plate drawing can replace it
        w, h, c = .26, .0585, Vector((0, y - s * .1, z))
        at = lambda x, up, d: (-x * s, y + s * d + lean * up, z + up * h)  # x runs left to right as read
        f = [at(-w, -1, .012), at(w, -1, .012), at(w, 1, .012), at(-w, 1, .012)]
        b = [at(-w, -1, -.05), at(w, -1, -.05), at(w, 1, -.05), at(-w, 1, -.05)]
        q.face(f[::-1] if s > 0 else f, number, centre=c, uvs=[(0, 1), (1, 1), (1, 0), (0, 0)] if s > 0 else [(0, 0), (1, 0), (1, 1), (0, 1)])
        for i in range(4): q.face([f[i], f[(i + 1) % 4], b[(i + 1) % 4], b[i]], 'plastic', centre=Vector((0, y, z)))

    glazing = part('Glass'); glazing.named(GLASS, glass)

    grille = part('Trim'); grille.named(GRILLE, trim); grille.named(PILLAR, trim); grille.named(NOSE, paint)
    grille.face(oval(0, 2.262, .612, .108, .066, 10, -.15), trim, centre=Vector((0, 1.5, .61)))  # blank badge
    grille.face(oval(0, 2.267, .612, .084, .048, 10, -.15), rim, centre=Vector((0, 1.5, .61)))
    skin = cast(glazing)  # bars of the back door's window
    lay(grille, skin, 'side', [(-.950, 1.076), (-.905, 1.072), (-.905, 1.318), (-.935, 1.314)], trim, .005)
    lay(grille, skin, 'side', [(-1.250, 1.103), (-1.170, 1.096), (-1.060, 1.298), (-1.100, 1.290)], trim, .005)
    for x, y, z in ((.847, -.055, .872), (.836, -1.020, .944)):  # door handles: ridges standing off the doors
        a, b = (x - .012, y - .12, z), (x - .012, y + .12, z - .008)
        r0, r1 = (x + .022, y - .09, z + .004), (x + .022, y + .09, z - .004)
        up, dn = .030, .026
        for pts in ([(a[0], a[1], a[2] + up), (b[0], b[1], b[2] + up), r1, r0], [(a[0], a[1], a[2] - dn), (b[0], b[1], b[2] - dn), r1, r0],
                    [(a[0], a[1], a[2] + up), (a[0], a[1], a[2] - dn), r0], [(b[0], b[1], b[2] + up), (b[0], b[1], b[2] - dn), r1]):
            both(grille, pts, paint)

    heads = part('Lights_Front'); heads.named(HEADLIGHT, lamp_dark)
    # the light: a big hook at the outer end, then blocks thinning out towards the grille
    both(heads, on('HM1 M P4', (.66, .16, .18), (.10, .78, .12), (.05, .42, .53), (.08, .08, .84)), white)
    both(heads, on('M P2 P4', (.80, .07, .13), (.46, .43, .11), (.20, .38, .42), (.07, .09, .84)), white)
    both(heads, on('M P2 P4', (.39, .51, .10), (.09, .82, .09), (.05, .74, .21), (.16, .46, .38)), white)
    tails = part('Lights_Rear'); tails.named('LT2 LTs LW2|LW1 LW2 T', lamp_red); tails.named('LT1 LT2 LW2 LW1', red)
    both(tails, on('LT2 LTs LW2', (.97, .01, .02), (.14, .84, .02), (.50, .22, .28), (.02, .02, .96)), red)
    both(tails, on('LW1 LW2 T', (.95, .02, .03), (.16, .81, .03), (.04, .10, .86), (.09, .05, .86)), red)

    fin = Vector((0, -1.10, 1.30))  # aerial
    for s in (1, -1): body.face([(0, -1.00, 1.402), (s * .028, -1.19, 1.372), (0, -1.19, 1.472), (0, -1.13, 1.472)], paint, centre=fin)
    body.face([(-.028, -1.19, 1.372), (.028, -1.19, 1.372), (0, -1.19, 1.472)], paint, centre=fin, uvs=[(.992, .5)] * 3)  # a blank spot of the sheet

    under = part('Underside')
    for a, axle in (('f', AXLE), ('r', -AXLE)):
        for names in lowpoly.WELLS.split('|'):
            if names[0] == a:
                for s in (1, -1): under.face([(V[k].x * s, V[k].y, V[k].z) for k in names.split()], 'well', centre=Vector((s * .8, axle, .3)), inward=True)
    for names, owner in zip(FLOOR.split('|'), (front, rear)):  # nose and tail, each one face across the car, leaving with its bumper
        half = [V[k] for k in names.split()]
        owner.face(half + [(-p.x, p.y, p.z) for p in half[:0:-1]], 'floor')
    flat = lambda x, y0, y1, z0, z1: under.face([(-x, y0, z0), (x, y0, z0), (x, y1, z1), (-x, y1, z1)], 'floor')
    flat(.862, V['r7'].y, V['f0'].y, .22, .22); flat(.56, V['f0'].y, V['f7'].y, .22, .22); flat(.56, V['r0'].y, V['r7'].y, .22, .22)

    detail = part('Underside_Detail'); detail.move = Vector((0, 0, .03)); underside(detail)
    for pts, _, _ in detail.faces:  # the silencer tucked up behind the bumper
        for q in pts:
            if q.y < -1.70: q.y, q.z = max(q.y, -2.12), max(q.z, .225)
    for name, fill in (('Engine_Bay', engine_bay), ('Engine', engine), ('Engine_Hybrid', engine_hybrid)):
        p = part(name); p.move = Vector((0, -.06, 0)); fill(p)  # a shorter nose than the Aldis
        if name == 'Engine_Bay':  # no suspension towers: they would cut the wings. The bonnet bulges at M, so the lining beside the lamps follows it
            p.faces = [f for f in p.faces if not (len(f[0]) == 6 and f[1] == 'steel')]
            hm, m, p2 = (V[k] for k in ('HM1', 'M', 'P2'))
            near = lambda f, q: any((c - Vector((abs(q.x) * (1 if c.x > 0 else -1), q.y, q.z))).length < 1e-4 for c in f[0])
            p.faces = [f for f in p.faces if not (near(f, hm) and near(f, p2))]
            c, d = Vector((.47, 1.94, .70)), Vector((.47, 2.06, .64))
            tub(p, [(hm - p.move, m - p.move, c), (m - p.move, p2 - p.move, d, c)], 'bay', Vector((0, 1.5, .60)))
    cabin(part('Boot_Bay'))
    for name, end in (('Behind_Front', 1), ('Behind_Rear', -1)):
        p = part(name); behind(p, end, nose=(1.750, 1.990, .50, .64), tail=(1.750, 2.070, .60, .600))
        for pts, _, _ in p.faces:
            for q in pts:
                if abs(abs(q.y) - 1.750) < 1e-5 and q.z > .55: q.z = .69  # up behind the lamps, so nothing shows through under them
                q.x = max(-.795, min(.795, q.x))
    for s in (1, -1):  # and behind the tail lamps, up the outside of the load bay
        c = Vector((s * .3, -1.9, .6))
        p.face([(s * .60, -1.750, .58), (s * .665, -2.070, .58), (s * .665, -2.070, .93), (s * .62, -1.750, .93)], 'bay', centre=c)
        p.face([(s * .60, -1.750, .58), (s * .83, -1.750, .58), (s * .83, -1.750, .92), (s * .60, -1.750, .92)], 'well', centre=Vector((s * .3, -1.0, .8)))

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
        parts.append(wheel(f'Wheel_{tag}', x * TRACK_HALF, y * AXLE, (rubber, rim), 5))

    save('Pryus50', parts, root, mech, HERE)


main()

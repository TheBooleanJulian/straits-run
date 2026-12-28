"""Builds the low-poly Vyos saloon and writes vyos.blend and vyos.glb next to this file.

    blender --background --factory-startup --python models/vyos/build_vyos.py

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

# 4.425 m long, 1.730 m wide, 1.475 m tall, 2.55 m between the axles. Measured off the sheet's side view against the wheelbase; its overhangs are drawn
# 14% short of the stated length, so they are stretched to it.
AXLE, TYRE_R, TRACK_HALF = 1.275, .30, .745


def along(a, b, t): return tuple(p + (q - p) * t for p, q in zip(a, b))


# ---------------------------------------------------------------- points (right-hand side)
P = {
    # roof, front to back: 0 = centre line, 1 = edge
    'RF0': (0, .22, 1.425), 'RF1': (.535, .17, 1.400), 'RN0': (0, -.05, 1.458), 'RN1': (.545, -.06, 1.432), 'RM0': (0, -.35, 1.475), 'RM1': (.548, -.35, 1.446),
    'RR0': (0, -.86, 1.455), 'RR1': (.540, -.84, 1.428), 'RB0': (0, -1.21, 1.385), 'RB1': (.515, -1.17, 1.362),
    # windscreen base and rear screen base
    'WB0': (0, 1.13, 1.045), 'WBm': (.42, 1.06, 1.043), 'WB1': (.685, .93, 1.030), 'GB0': (0, -1.86, 1.135), 'GB1': (.595, -1.80, 1.125),
    # side window outline: w = bottom, t = top (a/b either side of the door pillar)
    'wc': (.690, -1.39, 1.152), 'w0': (.735, -1.20, 1.069), 'w2a': (.768, -.29, 1.027), 'w2b': (.770, -.145, 1.018), 'w3': (.750, .97, .963),
    't0': (.625, -1.10, 1.270), 't1r': (.582, -.80, 1.375), 't1a': (.575, -.30, 1.407), 't1b': (.575, -.21, 1.405), 't2': (.585, .12, 1.372), 't3': (.625, .40, 1.262), 't4': (.675, .69, 1.114),
    # shoulder crease, ending at the tip of the tail lamp
    'h1': (.832, -1.775, .985), 'h2': (.850, -1.20, .955), 'h3': (.856, -.20, .920), 'h4': (.848, .93, .830),
    # doors
    'd1': (.860, -.90, .620), 'd2': (.865, -.20, .600), 'd3': (.862, .80, .580), 'l1': (.853, -.80, .360), 'l2': (.853, .80, .330),
    # bonnet
    'HC': (0, 1.50, .985), 'HE': (.700, 1.43, .930), 'HM0': (0, 1.83, .900), 'HM1': (.560, 1.80, .868), 'HL': (0, 2.100, .752),
    # headlight outline
    'P1': (.795, 1.49, .885), 'P12': (.665, 1.83, .840), 'P2': (.490, 2.005, .797), 'P3': (.400, 2.085, .690), 'P4': (.775, 1.80, .715),
    # nose: grille foot G, big lower grille Q, bumper corner A (in one plane with Q1 and Q2, for the vents), side S, lip Y and Z
    'G0': (0, 2.150, .612), 'Gm': (.123, 2.145, .630), 'Q0': (0, 2.150, .590), 'Q1': (.470, 2.072, .590), 'Q2': (.595, 2.045, .280), 'Q3': (0, 2.150, .280),
    'At': (.735, 1.903, .625), 'Ab': (.800, 1.920, .270), 'S': (.850, 1.720, .620), 'Sb': (.845, 1.720, .250),
    'Y0': (0, 2.157, .245), 'Y1': (.600, 2.060, .245), 'Z0': (0, 2.135, .195), 'Z1': (.600, 2.035, .195), 'Z2': (.810, 1.925, .200),
    # tail: boot lip DE; lamp: K = the piece on the lid, LT1 to LB1 = where lid and body part, L3 = its lower front corner on the side
    'DE0': (0, -2.210, 1.100), 'DE1': (.600, -2.145, 1.087), 'LT0': (0, -2.206, .940), 'K1': (.360, -2.165, .980), 'K2': (.280, -2.212, .912), 'LM0': (0, -2.220, .912),
    'LT1': (.595, -2.125, 1.005), 'LB1': (.590, -2.155, .845), 'LT2': (.765, -2.045, 1.005), 'LB2': (.788, -2.085, .845), 'L3': (.842, -1.985, .857),
    'B0': (0, -2.258, .635), 'B1': (.450, -2.230, .635),  # foot of the boot lid
    'C0': (0, -2.268, .600), 'C1': (.600, -2.225, .612), 'C2': (.835, -2.100, .665), 'C3': (.862, -1.75, .600),
    'E0': (0, -2.262, .345), 'E1': (.600, -2.215, .335), 'E2': (.835, -2.075, .325),
    'F0': (0, -2.210, .285), 'F1': (.600, -2.170, .255), 'F2': (.810, -2.010, .235),
}
P['wq'] = along(P['w2b'], P['w3'], .60)
P['Lq'], P['Uq'] = along(P['LT1'], P['LB1'], .56), along(P['LT2'], P['LB2'], .56)  # the clear part of the tail lamp starts here
ARCH = [(-.355, .20), (-.345, .39), (-.24, .565), (-.088, .652), (.088, .652), (.24, .565), (.345, .39), (.355, .20)]

BODY = '''RF0 RF1 RN1 RN0|RN0 RN1 RM1 RM0|RM0 RM1 RR1 RR0|RR0 RR1 RB1 RB0
RN1 t2 t1b RM1|RF1 t3 t2 RN1|RF1 WB1 t4 t3|WB1 w3 t4|RM1 t1b t1a|RM1 t1a t1r RR1|RR1 t1r t0 RB1|RB1 t0 wc GB1
GB1 wc w0 h2|GB1 h2 h1|GB1 h1 LT2 DE1|DE1 LT2 LT1
w0 w2a h3 h2|w2a w2b h3|w2b wq w3 h4 h3|WB1 h4 w3
h2 h3 d2 d1|h3 h4 d3 d2|d1 d2 l1|d2 l2 l1|d2 d3 l2|l1 l2 f0 r7
h2 d1 r5|r5 d1 l1 r6|r6 l1 r7|h2 r5 r4|h2 r4 r3 h1|h1 r3 L3|L3 r3 r2
h4 f2 d3|h4 f3 f2|h4 P1 f4 f3|P1 f5 f4|P1 P4 f5|d3 f2 f1 l2|l2 f1 f0
HE P12 HM1|HM1 P12 P2|WB1 h4 P1 HE|HE P1 P12'''
BONNET = 'WB0 WBm HC|WBm HE HC|WBm WB1 HE|HC HE HM1|HC HM1 HM0|HM0 HM1 P2|HM0 P2 HL'  # triangles, so the lining bends where the skin does
BOOT_LID = 'GB0 GB1 DE1|GB0 DE1 DE0|DE0 DE1 LT1|DE0 LT1 K1|DE0 K1 LT0|LT0 K1 K2|LT0 K2 LM0|LM0 K2 B1|LM0 B1 B0|K2 LB1 B1'
LID_RED, LID_CLEAR = 'K1 LT1 Lq|K1 Lq K2', 'K2 Lq LB1'
BUMPER_FRONT = 'Gm G0 Q0 Q1|P3 Gm Q1|P3 Q1 At|P3 At P4|Q1 Q2 Ab At|P4 At S|P4 S f5|S f6 f5|At Ab Sb S|S Sb f7 f6|Q3 Q2 Y1 Y0|Y0 Y1 Z1 Z0|Q2 Ab Z2 Y1|Y1 Z2 Z1|Ab Sb Z2|Sb f7 Z2'
BUMPER_REAR = 'LB1 C1 B1|B0 B1 C1 C0|LB1 LB2 C2 C1|LB2 L3 C3 C2|L3 r2 C3|C3 r2 r1|C0 C1 E1 E0|C1 C2 E2 E1|C2 C3 r1 E2|E2 r1 r0 F2|E0 E1 F1 F0|E1 E2 F2 F1'
GLASS = 'RF0 RF1 WBm WB0|RF1 WB1 WBm|RB0 RB1 GB1 GB0|w0 wc t0|w2a w0 t0 t1r t1a|wq w3 t4|wq t4 t3|w2b wq t3 t2 t1b'
PILLAR = 'w2a w2b t1b t1a'
GRILLE = 'P2 HL G0 Gm|P2 Gm P3'
LOWER_GRILLE = 'Q0 Q1 Q2 Q3'  # comes away with the bumper
HEADLIGHT = 'P1 P12 P4|P2 P3 P4|P2 P4 P12'
TAIL_RED = 'LT1 LT2 Uq Lq|LT2 h1 Uq|Uq h1 L3'
TAIL_CLEAR = 'Lq Uq LB2 LB1|Uq L3 LB2'
FLOOR = 'Z0 Z1 Z2 f7|F0 F1 F2 r0'


def draw(px, line, grid):
    SIDE, TOP, FRONT, REAR = views()
    gap = .42
    side = lambda *yz: [(0, y, z) for y, z in yz]
    line(SIDE, side((-1.20, 1.07), (-1.21, .98), (-1.09, .73), (-.90, .48), (-.81, .27), (.79, .262), (.85, .53), (.88, .96)), 1.8, gap)  # doors
    line(SIDE, side((-.205, 1.03), (-.205, .265)), 1.8, gap)
    line(SIDE, side((1.80, .715), (1.515, .565)), 1.8, .5)  # tops of the bumpers
    line(SIDE, side((-1.985, .857), (-1.515, .565)), 1.8, .5)
    for s in (1, -1):
        line(TOP, [(s * P[k][0], P[k][1], 0) for k in ('WB1', 'HE', 'HM1', 'P2')], 3, .45)  # bonnet: the line straddles the real edge
        line(TOP, [(s * P[k][0], P[k][1], 0) for k in ('GB1', 'DE1')], 3, .45)
        line(REAR, [(s * P[k][0], 0, P[k][2]) for k in ('LB1', 'B1', 'B0')], 3, gap)  # boot
        line(REAR, [(s * P[k][0], 0, P[k][2]) for k in ('DE1', 'LT1')], 3, gap)
        line(REAR, [(s * P[k][0], 0, P[k][2]) for k in ('LM0', 'K2', 'LB1')], 7, .16)  # dark edge under the lamps
        line(REAR, [(s * .33, 0, .87), (s * .30, 0, .690), (0, 0, .690)], 2, .72)  # plate recess
    for z in (.535, .480, .425, .370, .315):  # slats of the lower grille, stopping short of its slanting ends
        x = .470 + (.590 - z) * .403 - .03
        line(FRONT, [(-x, 0, z), (x, 0, z)], 4, .38)


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    use(P, ARCH, AXLE, (TYRE_R, .20), scale=210, tall=1.50, top=330, ends=712, rim_x=(.838, .860), low=.235)
    atlas = sheet('vyos_atlas', draw)
    paint = material('Body', 'F2F4F7', .42, image=atlas)
    trim = material('Trim', '2B2F36', .7, image=atlas)
    glass = material('Glass', '1A1F27', .16)
    rim = material('Wheels', '989EA5', .5)
    rubber = material('Tyres', '17191D', .9)
    dark = 'well'
    mech = material('Mechanical', 'FFFFFF', .6, image=atlas)
    number = material('Plate', 'FFFFFF', .5, image=plate_image('STR 4175 R'))
    red, lamp_red = material('Taillights', 'E53935', .4, glow=.8), material('TaillightHousing', '5E1418', .45)
    white, lamp_dark = material('Headlights', 'E8EDEF', .3, glow=.8), material('HeadlightHousing', '2B2F36', .5)

    root = bpy.data.objects.new('Vyos', None)
    bpy.context.collection.objects.link(root)
    parts = []

    def part(name, origin=(0, 0, 0), parent=None):
        parts.append(Part(name, origin, parent))
        return parts[-1]

    part('Body').named(BODY, paint)
    # Bonnet and boot lid hinge at the glass: turn about X, + to open the bonnet, - to open the boot.
    bonnet = part('Bonnet', (0, V['WB1'].y, V['WB1'].z)); bonnet.named(BONNET, paint); bonnet.lined()
    lid = part('Boot_Lid', (0, V['GB1'].y, V['GB1'].z)); lid.named(BOOT_LID + '|' + LID_RED + '|' + LID_CLEAR, paint); lid.lined()
    inside = lid.faces[len(lid.faces) // 2:]  # the lid's inside is all paint, its outside carries the inner ends of the lamps
    lid.faces = []; lid.named(BOOT_LID, paint); lid.named(LID_RED, red); lid.named(LID_CLEAR, 'tank'); lid.faces += inside
    lid.face(oval(0, -2.216, 1.010, .068, .045, 10, -.025), rim)  # blank badge
    lay(lid, cast(lid), 'rear', [(.576, 1.001), (.592, 1.001), (.587, .853), (.576, .853)], trim, .005)  # gap between the two pieces of the lamp
    front = part('Bumper_Front'); front.named(BUMPER_FRONT, paint); front.named(LOWER_GRILLE, trim)
    skin = cast(front)
    lay(front, skin, 'front', [(.650, .588), (.712, .588), (.778, .305), (.715, .305)], trim)  # side vents, each a slanting bar with a foot
    lay(front, skin, 'front', [(.715, .305), (.655, .305), (.672, .345), (.706, .345)], trim)
    lay(front, skin, 'front', [(.490, .578), (.650, .588), (.654, .570), (.490, .564)], trim)
    lay(front, skin, 'front', [(.505, .275), (.580, .275), (.572, .2455), (.497, .2455)], trim, .004)  # gaps between the lip and the corners
    lay(front, skin, 'front', [(.497, .2445), (.572, .2445), (.555, .200), (.490, .200)], trim, .004)
    rear = part('Bumper_Rear'); rear.named(BUMPER_REAR, paint)
    skin = cast(rear)  # reflectors, in two pieces because the bumper bends under them
    lay(rear, skin, 'rear', [(.6005, .398), (.834, .398), (.834, .345), (.6005, .345)], 'red', .009)
    lay(rear, skin, 'rear', [(.560, .398), (.5995, .398), (.5995, .345), (.580, .345)], 'red', .009)
    lay(rear, skin, 'side', [(-2.082, .398), (-1.985, .398), (-1.995, .352), (-2.078, .345)], 'red', .009)

    for tag, owner, y, z, lean, s in (('Front', front, 2.147, .400, .0, 1), ('Rear', lid, -2.242, .772, .008, -1)):
        q = part(f'Plate_{tag}', (0, y, z), owner)  # its texture fills the face, so the game's own plate drawing can replace it
        w, h, c = .26, .0585, Vector((0, y - s * .1, z))
        at = lambda x, up, d: (-x * s, y + s * d + lean * up, z + up * h)  # x runs left to right as read
        f = [at(-w, -1, .012), at(w, -1, .012), at(w, 1, .012), at(-w, 1, .012)]
        b = [at(-w, -1, -.03), at(w, -1, -.03), at(w, 1, -.03), at(-w, 1, -.03)]
        q.face(f[::-1] if s > 0 else f, number, centre=c, uvs=[(0, 1), (1, 1), (1, 0), (0, 0)] if s > 0 else [(0, 0), (1, 0), (1, 1), (0, 1)])
        for i in range(4): q.face([f[i], f[(i + 1) % 4], b[(i + 1) % 4], b[i]], 'plastic', centre=Vector((0, y, z)))

    glazing = part('Glass'); glazing.named(GLASS, glass)

    grille = part('Trim'); grille.named(GRILLE, trim)
    grille.face(oval(0, 2.134, .690, .098, .058, 10, -.357), rim)  # blank badge
    grille.named(PILLAR, trim)
    skin = cast(glazing)  # bars of the fixed quarter windows, front and rear
    lay(grille, skin, 'side', [(.560, .990), (.600, .988), (.600, 1.150), (.560, 1.171)], trim, .005)
    lay(grille, skin, 'side', [(-.885, 1.058), (-.860, 1.057), (-.860, 1.350), (-.885, 1.340)], trim, .005)
    lay(grille, skin, 'side', [(-1.180, 1.073), (-1.135, 1.071), (-.955, 1.312), (-.990, 1.300)], trim, .005)
    for s in (1, -1): grille.face([(0, -.84, 1.450), (s * .034, -1.03, 1.415), (0, -1.01, 1.505)], paint, centre=Vector((-s * .05, -.95, 1.44)))  # aerial fin
    grille.face([(.034, -1.03, 1.415), (-.034, -1.03, 1.415), (0, -1.01, 1.505)], paint, centre=Vector((0, -.95, 1.44)))
    for y, z in ((-.966, .905), (-.025, .862)):  # door handles: a ridge standing off the door
        x = .853
        a, b = (x - .012, y - .12, z), (x - .012, y + .12, z - .008)
        r0, r1 = (x + .018, y - .09, z + .004), (x + .018, y + .09, z - .004)
        up, dn = .030, .026
        for pts in ([(a[0], a[1], a[2] + up), (b[0], b[1], b[2] + up), r1, r0], [(a[0], a[1], a[2] - dn), (b[0], b[1], b[2] - dn), r1, r0],
                    [(a[0], a[1], a[2] + up), (a[0], a[1], a[2] - dn), r0], [(b[0], b[1], b[2] + up), (b[0], b[1], b[2] - dn), r1]):
            both(grille, pts, paint)

    heads = part('Lights_Front'); heads.named(HEADLIGHT, lamp_dark)
    both(heads, on('P2 P3 P4', (.08, .87, .05), (.03, .08, .89), (.33, .05, .62), (.33, .63, .04)), white)  # the L: along the foot, up the outer end, back along the top
    both(heads, on('P2 P4 P12', (.02, .94, .04), (.02, .06, .92), (.34, .04, .62), (.34, .62, .04)), white)
    both(heads, on('P2 P4 P12', (.92, .04, .04), (.36, .04, .60), (.36, .30, .34), (.68, .29, .03)), white)
    both(heads, on('P1 P12 P4', (.26, .18, .56), (.40, .36, .24), (.28, .48, .24), (.15, .29, .56)), 'orange')
    tails = part('Lights_Rear'); tails.named(TAIL_RED, red); tails.named(TAIL_CLEAR, 'tank')

    under = part('Underside'); 
    for a, axle in (('f', AXLE), ('r', -AXLE)):
        for names in lowpoly.WELLS.split('|'):
            if names[0] == a:
                for s in (1, -1): under.face([(V[k].x * s, V[k].y, V[k].z) for k in names.split()], dark, centre=Vector((s * .8, axle, .3)), inward=True)
    for names, owner in zip(FLOOR.split('|'), (front, rear)):  # nose and tail, each one face across the car, leaving with its bumper
        half = [V[k] for k in names.split()]
        owner.face(half + [(-p.x, p.y, p.z) for p in half[:0:-1]], 'floor')
    flat = lambda x, y0, y1, z0, z1: under.face([(-x, y0, z0), (x, y0, z0), (x, y1, z1), (-x, y1, z1)], 'floor')
    flat(.85, V['r7'].y, V['f0'].y, .20, .20)
    flat(.56, V['f0'].y, V['f7'].y, .20, .20)
    flat(.56, V['r0'].y, V['r7'].y, .24, .20)

    p = part('Underside_Detail'); underside(p)
    for pts, _, _ in p.faces:  # tucked up under a shorter car than the Aldis
        for q in pts:
            if q.y < -1.7: q.y, q.z = -1.7 + (q.y + 1.7) * .6, q.z + .075
            if q.y > 1.7: q.y = 1.7 + (q.y - 1.7) * .7
            if q.z < .2: q.z = .2 - (.2 - q.z) * .6
    for name, fill in (('Engine_Bay', engine_bay), ('Engine', engine), ('Engine_Hybrid', engine_hybrid)):
        p = part(name); p.move = Vector((0, -.15, 0)); fill(p)  # a shorter nose than the Aldis
        for pts, _, _ in p.faces:
            if all(abs(q.z - .862) < 1e-4 for q in pts):  # suspension towers: in from the wings and down onto the ledge
                for q in pts: q.x -= math.copysign(.07, q.x); q.z = .805
    p = part('Boot_Bay'); boot_bay(p)
    near = lambda q, *at: (Vector((abs(q.x), q.y, q.z)) - Vector(at)).length < 1e-4
    p.faces = [f for f in p.faces if not (any(near(q, *V['LT1']) for q in f[0]) and any(near(q, *V['LB1']) for q in f[0]))]
    for s in (1, -1):  # the flange behind each tail lamp is seen from both sides
        for names in (('DE1', 'LT1'), ('LT1', 'LB1')):
            pts = [Vector((s * q[0], q[1], q[2])) for q in (*(V[k] for k in names), (.545, -2.12, .88))]
            for back in (False, True): p.face([q + Vector((0, -.002 * back, 0)) for q in pts], 'carpet', centre=Vector((0, -1.7, .70)), inward=not back)
    for name, end in (('Behind_Front', 1), ('Behind_Rear', -1)):
        p = part(name); behind(p, end, nose=(1.725, 1.90, .50, .60), tail=(1.725, 2.12, .66, .625))
        for pts, _, _ in p.faces:
            for q in pts:
                if abs(abs(q.y) - 1.725) < 1e-5 and q.z > .55: q.z = .66  # up behind the lamps, so nothing shows through under them
                if end < 0: q.z = max(q.z, .26 if q.y > -1.73 else .30)  # above the rising floor of the tail
                q.x = max(-.78, min(.78, q.x))

    for tag, s in (('R', 1), ('L', -1)):  # each mirror is its own node, hinged at the door, so it can be knocked off
        m = part(f'Mirror_{tag}', (s * .77, .68, .96))
        # sections from the door outwards: front foot, front top, back top, back foot
        shift = lambda pts: [(x - .045, y - .06, z + .035) for x, y, z in pts]
        inn = shift([(.845, .79, .950), (.845, .79, 1.040), (.845, .65, 1.055), (.845, .65, .950)])
        mid = shift([(.930, .78, .940), (.930, .76, 1.075), (.930, .63, 1.090), (.930, .63, .940)])
        out = shift([(1.030, .70, .975), (1.025, .69, 1.035), (1.025, .63, 1.045), (1.030, .63, .970)])
        centre = Vector((s * .875, .650, 1.035))
        f = lambda pts, mat: m.face([(x * s, y, z) for x, y, z in pts], mat, centre=centre)
        for a, b in ((inn, mid), (mid, out)):
            f([a[0], a[1], b[1], b[0]], paint); f([a[1], a[2], b[2], b[1]], paint); f([a[0], a[3], b[3], b[0]], trim)
        f(out, paint); f(inn, trim)
        f([inn[2], mid[2], out[2], out[3], mid[3], inn[3]], glass)
        foot = [(.745, .73, .965), (.745, .62, .970), (.86, .62, .990), (.86, .71, .990)]
        low = [(.815, .71, .880), (.815, .63, .880)]
        f([foot[0], low[0], foot[3]], trim); f([low[0], low[1], foot[2], foot[3]], trim); f([foot[1], low[1], foot[2]], trim)

    for tag, x, y in (('FL', -1, 1), ('FR', 1, 1), ('RL', -1, -1), ('RR', 1, -1)):
        parts.append(wheel(f'Wheel_{tag}', x * TRACK_HALF, y * AXLE, (rubber, rim), 7))

    save('Vyos', parts, root, mech, HERE)


main()

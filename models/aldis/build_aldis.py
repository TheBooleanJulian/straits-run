"""Builds the low-poly Aldis saloon and writes aldis.blend and aldis.glb next to this file.

    blender --background --factory-startup --python models/aldis/build_aldis.py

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

# 4.63 m long, 1.78 m wide, 1.435 m tall, 2.70 m between the axles
AXLE, TYRE_R, TRACK_HALF = 1.35, .33, .772

# ---------------------------------------------------------------- points (right-hand side)
P = {
    # roof, front to back: 0 = centre line, 1 = edge
    'RF0': (0, .30, 1.388), 'RF1': (.575, .25, 1.362), 'RM0': (0, -.40, 1.435), 'RM1': (.60, -.40, 1.408),
    'RB0': (0, -1.19, 1.392), 'RB1': (.56, -1.14, 1.366),
    # windscreen base and rear screen base
    'WB0': (0, 1.16, .985), 'WBm': (.44, 1.125, .981), 'WB1': (.735, .99, .965), 'GB0': (0, -1.90, 1.09), 'GB1': (.66, -1.83, 1.078),
    # side window outline: w = bottom, t = top (a/b either side of the door pillar)
    'w0': (.752, -1.35, 1.075), 'w1': (.788, -1.24, 1.032), 'w2a': (.805, -.30, 1.000), 'w2b': (.805, -.20, .996), 'w3': (.792, .93, .945),
    't0': (.640, -.84, 1.328), 't1a': (.655, -.36, 1.356), 't1b': (.655, -.24, 1.354), 't2': (.632, .22, 1.325),
    # shoulder crease
    'h1': (.835, -1.90, .940), 'h2': (.858, -1.24, .955), 'h3': (.866, -.24, .915), 'h4': (.860, .99, .855),
    # doors
    'd1': (.884, -.92, .600), 'd2': (.890, -.24, .585), 'd3': (.884, .92, .575), 'l1': (.868, -.83, .385), 'l2': (.868, .87, .320),
    # bonnet
    'HC': (0, 1.60, .925), 'HE': (.715, 1.56, .880), 'HM0': (0, 2.02, .858), 'HM1': (.50, 1.96, .845), 'HL': (0, 2.235, .755),
    # headlight outline
    'P1': (.846, 1.60, .800), 'P12': (.755, 1.90, .775), 'P2': (.50, 2.135, .735), 'P3': (.41, 2.232, .620), 'P4': (.808, 1.985, .635),
    # nose
    'G0': (0, 2.290, .600), 'Q0': (0, 2.300, .550), 'Q1': (.465, 2.232, .550), 'Q2': (.60, 2.195, .265), 'Q3': (0, 2.290, .265),
    'N2': (.835, 1.995, .265), 'Z0': (0, 2.315, .205), 'Z1': (.61, 2.225, .205), 'Z2': (.835, 1.985, .200),
    # tail: boot lip, lamp outline, bumper crease, bumper foot
    'DE0': (0, -2.285, 1.045), 'DE1': (.675, -2.195, 1.030),
    'LT0': (0, -2.255, .940), 'LT1': (.27, -2.240, .945), 'LT2': (.765, -2.165, .950), 'T': (.862, -1.86, .865),
    'LB0': (0, -2.285, .815), 'LB1': (.42, -2.255, .820), 'LB2': (.795, -2.195, .795), 'LBs': (.868, -2.00, .785),
    'B0': (0, -2.311, .660), 'B1': (.48, -2.288, .660),  # foot of the boot lid
    'C0': (0, -2.315, .630), 'C1': (.64, -2.285, .630), 'C2': (.855, -2.170, .630), 'C3': (.888, -1.80, .655),
    'E0': (0, -2.305, .330), 'E1': (.62, -2.270, .330), 'E2': (.850, -2.150, .330),
    'F0': (0, -2.245, .245), 'F1': (.60, -2.220, .245), 'F2': (.825, -2.110, .240),
}
ARCH = [(-.372, .20), (-.365, .43), (-.255, .615), (-.092, .705), (.092, .705), (.255, .615), (.365, .43), (.372, .20)]

BODY = '''RF0 RF1 RM1 RM0|RM0 RM1 RB1 RB0
RF1 t2 t1b RM1|RM1 t1b t1a|RM1 t1a t0 RB1|RF1 WB1 w3 t2|RB1 t0 w0 GB1
GB1 w0 w1 h2|GB1 h2 h1|GB1 h1 LT2 DE1|DE1 LT2 LT1
w1 w2a h3 h2|w2a w2b h3|w2b w3 h4 h3|WB1 h4 w3
h2 h3 d2 d1|h3 h4 d3 d2|d1 d2 l1|d2 l2 l1|d2 d3 l2|l1 l2 f0 r7
h2 d1 r5|r5 d1 l1 r6|r6 l1 r7|h2 r5 r4|h2 r4 r3 h1|h1 r3 T|T r3 r2|T r2 C3|C3 r2 r1
h4 f2 d3|h4 f3 f2|h4 P1 f4 f3|P1 f5 f4|d3 f2 f1 l2|l2 f1 f0
HE P12 HM1|HM1 P12 P2|WB1 h4 P1 HE|HE P1 P12'''
BONNET = 'WB0 WBm HC|WBm HE HC|WBm WB1 HE|HC HE HM1 HM0|HM0 HM1 P2 HL'
BOOT_LID = 'GB0 GB1 DE1 DE0|DE0 DE1 LT1 LT0|LT0 LT1 LB1 LB0|LB0 LB1 B1 B0'
BUMPER_FRONT = 'P3 G0 Q0 Q1|P3 Q1 P4|Q1 Q2 N2|Q1 N2 P4|Q3 Q2 Z1 Z0|Q2 N2 Z2 Z1|N2 f7 Z2|P1 P4 f5|P4 f6 f5|P4 N2 f7 f6'
BUMPER_REAR = 'LB1 C1 B1|B0 B1 C1 C0|LB1 LB2 C2 C1|LB2 LBs C3 C2|LBs T C3|C0 C1 E1 E0|C1 C2 E2 E1|C2 C3 r1 E2|E2 r1 r0 F2|E0 E1 F1 F0|E1 E2 F2 F1'
GLASS = 'RF0 RF1 WBm WB0|RF1 WB1 WBm|RB0 RB1 GB1 GB0|w0 w1 w2a t0|w2a t1a t0|w2b w3 t2 t1b'
PILLAR = 'w2a w2b t1b t1a'
GRILLE = 'P2 HL G0 P3'
LOWER_GRILLE = 'Q0 Q1 Q2 Q3'  # comes away with the bumper
HEADLIGHT = 'P1 P12 P4|P2 P3 P4|P2 P4 P12'
TAILLIGHT = 'LT1 LT2 LB1|LT2 LB2 LB1|LT2 LBs LB2|LT2 T LBs|LT2 h1 T'
FLOOR = 'Z0 Z1 Z2 f7|F0 F1 F2 r0'


def draw(px, line, grid):
    SIDE, TOP, FRONT, REAR = views()
    gap = .42
    side = lambda *yz: [(0, y, z) for y, z in yz]
    line(SIDE, side((-1.24, 1.03), (-1.20, .85), (-.95, .47), (-.82, .27), (.87, .25), (.90, .60), (.91, .94)), 1.8, gap)
    line(SIDE, side((-.25, 1.0), (-.23, .60), (-.23, .26)), 1.8, gap)
    for s in (1, -1):
        line(TOP, [(s * P[k][0], P[k][1], 0) for k in ('WB1', 'HE', 'HM1', 'P2')], 3, .45)  # bonnet: the line straddles the real edge
        line(TOP, [(s * P[k][0], P[k][1], 0) for k in ('GB1', 'DE1')], 3, .45)
        line(REAR, [(s * P[k][0], 0, P[k][2]) for k in ('LB1', 'B1', 'B0')], 3, gap)  # boot
        line(REAR, [(0, 0, .930), (s * .30, 0, .930)], 4, .16)
    for z in (.305, .355, .405, .455, .505):  # grille slats
        x = .60 - (z - .265) * .474 - .025  # stops short of the grille's slanting ends
        line(FRONT, [(-x, 0, z), (x, 0, z)], 4, .38)


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    use(P, ARCH, AXLE, (TYRE_R, .20), low=.24)
    atlas = sheet('aldis_atlas', draw)
    paint = material('Body', 'F2F4F7', .42, image=atlas)
    trim = material('Trim', '2B2F36', .7, image=atlas)
    glass = material('Glass', '1A1F27', .16)
    rim = material('Wheels', '7A7F86', .5)
    rubber = material('Tyres', '17191D', .9)
    dark = 'well'
    mech = material('Mechanical', 'FFFFFF', .6, image=atlas)
    number = material('Plate', 'FFFFFF', .5, image=plate_image('STR 4175 R'))
    red, lamp_red = material('Taillights', 'E53935', .4, glow=.8), material('TaillightHousing', '5E1418', .45)
    white, lamp_dark = material('Headlights', 'E8EDEF', .3, glow=.8), material('HeadlightHousing', '2B2F36', .5)

    root = bpy.data.objects.new('Aldis', None)
    bpy.context.collection.objects.link(root)
    parts = []

    def part(name, origin=(0, 0, 0), parent=None):
        parts.append(Part(name, origin, parent))
        return parts[-1]

    part('Body').named(BODY, paint)
    # Bonnet and boot lid hinge at the glass: turn about X, + to open the bonnet, - to open the boot.
    bonnet = part('Bonnet', (0, V['WB1'].y, V['WB1'].z)); bonnet.named(BONNET, paint); bonnet.lined()
    lid = part('Boot_Lid', (0, V['GB1'].y, V['GB1'].z)); lid.named(BOOT_LID, paint); lid.lined()
    lid.face(oval(0, -2.279, .985, .07, .026, 6, -.33), paint)
    front = part('Bumper_Front'); front.named(BUMPER_FRONT, paint); front.named(LOWER_GRILLE, trim)
    both(front, on('Q1 N2 P4', (.42, .02, .56), (.12, .02, .86), (.06, .86, .08), (.16, .80, .04)), trim)  # corner blade
    rear = part('Bumper_Rear'); rear.named(BUMPER_REAR, paint)
    refl = [(.64, .400), (.80, .400), (.775, .350), (.655, .350)]
    both(rear, [(x, -2.285 + (x - .62) * .52 - .006, z) for x, z in refl], lamp_red)

    for tag, owner, y, z, lean, s in (('Front', front, 2.302, .400, .002, 1), ('Rear', lid, -2.304, .738, .010, -1)):
        q = part(f'Plate_{tag}', (0, y, z), owner)  # its texture fills the face, so the game's own plate drawing can replace it
        w, h, c = .26, .0585, Vector((0, y - s * .1, z))
        at = lambda x, up, d: (-x * s, y + s * d + lean * up, z + up * h)  # x runs left to right as read
        f = [at(-w, -1, .012), at(w, -1, .012), at(w, 1, .012), at(-w, 1, .012)]
        b = [at(-w, -1, -.03), at(w, -1, -.03), at(w, 1, -.03), at(-w, 1, -.03)]
        q.face(f[::-1] if s > 0 else f, number, centre=c, uvs=[(0, 1), (1, 1), (1, 0), (0, 0)] if s > 0 else [(0, 0), (1, 0), (1, 1), (0, 1)])
        for i in range(4): q.face([f[i], f[(i + 1) % 4], b[(i + 1) % 4], b[i]], 'plastic', centre=Vector((0, y, z)))

    part('Glass').named(GLASS, glass)

    grille = part('Trim'); grille.named(GRILLE, trim); grille.named(PILLAR, trim)
    ring = oval(0, 2.292, .640, .175, .085, 8, -.33)
    grille.face(ring, trim)
    badge = oval(0, 2.299, .642, .115, .056, 8, -.33)
    grille.face(badge, rim)
    for y, z in ((-1.02, .868), (-.04, .822)):  # door handles: a ridge standing off the door
        x = .879
        a, b = (x - .012, y - .12, z), (x - .012, y + .12, z - .008)
        r0, r1 = (x + .026, y - .09, z + .004), (x + .026, y + .09, z - .004)
        up, dn = .030, .026
        for pts in ([(a[0], a[1], a[2] + up), (b[0], b[1], b[2] + up), r1, r0], [(a[0], a[1], a[2] - dn), (b[0], b[1], b[2] - dn), r1, r0],
                    [(a[0], a[1], a[2] + up), (a[0], a[1], a[2] - dn), r0], [(b[0], b[1], b[2] + up), (b[0], b[1], b[2] - dn), r1]):
            both(grille, pts, paint)

    heads = part('Lights_Front'); heads.named(HEADLIGHT, lamp_dark)
    both(heads, on('P2 P3 P4', (.05, .88, .07), (.04, 0, .96), (.17, 0, .83), (.36, .52, .12)), white)
    both(heads, on('P2 P4 P12', (.04, .96, 0), (.04, .10, .86), (.15, .10, .75), (.17, .83, 0)), white)
    tails = part('Lights_Rear'); tails.named(TAILLIGHT, lamp_red)
    both(tails, on('LT1 LT2 LB1', (.86, .06, .08), (0, .92, .08), (0, .74, .26), (.62, .08, .30)), red)
    both(tails, on('LT2 LB2 LB1', (.92, 0, .08), (.06, .90, .04), (.06, .66, .28), (.74, 0, .26)), red)
    both(tails, on('LT2 LBs LB2', (.88, .04, .08), (.06, .40, .54), (.05, .04, .91)), red)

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

    underside(part('Underside_Detail'))
    engine_bay(part('Engine_Bay')); engine(part('Engine')); engine_hybrid(part('Engine_Hybrid')); boot_bay(part('Boot_Bay'))
    behind(part('Behind_Front'), 1); behind(part('Behind_Rear'), -1)

    for tag, s in (('R', 1), ('L', -1)):  # each mirror is its own node, hinged at the door, so it can be knocked off
        m = part(f'Mirror_{tag}', (s * .80, .74, .93))
        # sections from the door outwards: front foot, front top, back top, back foot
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
        parts.append(wheel(f'Wheel_{tag}', x * TRACK_HALF, y * AXLE, (rubber, rim)))

    save('Aldis', parts, root, mech, HERE)


main()

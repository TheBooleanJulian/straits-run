"""Builds the low-poly Latytude saloon and writes latytude.blend and latytude.glb next to this file.

    blender --background --factory-startup --python models/latytude/build_latytude.py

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

# 4.890 m long, 1.830 m wide, 1.490 m tall, 2.760 m between the axles. Measured off the sheet's side view against the wheelbase; its overhangs are drawn
# about 15% short of the stated length, so they are stretched to it, and its heights are scaled to the stated height.
AXLE, TYRE_R, TRACK_HALF = 1.380, .335, .796

# ---------------------------------------------------------------- points (right-hand side)
P = {
    # roof, front to back: 0 = centre line, 1 = edge
    'RF0': (0, .42, 1.405), 'RF1': (.545, .35, 1.390), 'RN0': (0, .12, 1.462), 'RN1': (.565, .10, 1.437), 'RM0': (0, -.35, 1.490), 'RM1': (.577, -.35, 1.460),
    'RR0': (0, -.92, 1.462), 'RR1': (.570, -.90, 1.434), 'RB0': (0, -1.26, 1.398), 'RB1': (.550, -1.20, 1.384),
    # windscreen base and rear screen base
    'WB0': (0, 1.24, 1.050), 'WBm': (.53, 1.15, 1.035), 'WB1': (.725, 1.03, 1.005), 'GB0': (0, -1.97, 1.155), 'GB1': (.640, -1.90, 1.142),
    # side window outline: w = bottom, t = top (a/b either side of the door pillar)
    'wc': (.695, -1.345, 1.195), 'w0': (.765, -1.305, 1.066), 'w2a': (.789, -.300, 1.027), 'w2b': (.790, -.153, 1.021), 'w3': (.785, .928, .978),
    't0': (.648, -1.175, 1.340), 't1r': (.614, -.90, 1.398), 't1a': (.600, -.369, 1.417), 't1b': (.600, -.239, 1.417), 't2': (.608, .02, 1.398), 't3': (.637, .337, 1.333), 't4': (.704, .654, 1.182),
    # shoulder crease, ending at the tip of the tail lamp
    'h1': (.868, -1.960, 1.012), 'h2': (.888, -1.26, .955), 'h3': (.900, -.22, .905), 'h4': (.897, .92, .865),
    # doors: the low crease and the top of the sill
    'd1': (.902, -.950, .520), 'd2': (.892, -.21, .470), 'd3': (.892, .89, .410), 'l1': (.862, -.70, .325), 'l2': (.862, .85, .290),
    # bonnet
    'HC': (0, 1.56, 1.006), 'HE': (.765, 1.50, .945), 'HM0': (0, 1.88, .934), 'HM1': (.700, 1.84, .890), 'HN0': (0, 2.10, .860), 'HL': (0, 2.245, .785),
    # headlight: P1 P12 P2 its top edge, P3 the low inner corner, P4 the low outer one
    'P1': (.862, 1.790, .858), 'P12': (.740, 2.042, .825), 'P2': (.575, 2.175, .785), 'P3': (.490, 2.250, .622), 'P4': (.875, 1.940, .690),
    # nose: grille K G, lower grille Q, fog lamp pocket N, lip L, foot Z
    'K0': (0, 2.275, .757), 'K1': (.545, 2.225, .757), 'G0': (0, 2.345, .535), 'G1': (.376, 2.310, .540),
    'Q0': (0, 2.372, .395), 'Q1': (.425, 2.325, .395), 'Q2': (.400, 2.322, .265), 'Q3': (0, 2.365, .265),
    'N1': (.550, 2.272, .412), 'N2': (.525, 2.297, .278), 'N3': (.820, 2.045, .418), 'N4': (.765, 2.095, .282),
    'L0': (0, 2.367, .238), 'Lm': (.420, 2.318, .238), 'L1': (.770, 2.080, .238), 'Z0': (0, 2.300, .200), 'Zm': (.420, 2.250, .200), 'Z1': (.740, 2.030, .200), 'Z2': (.886, 1.890, .200),
    # boot lid: lip DE, step LM, lamp (T top, U bottom), foot B
    'DE0': (0, -2.400, 1.098), 'DE1': (.625, -2.345, 1.085), 'LT0': (0, -2.430, .965), 'LM0': (0, -2.452, .860), 'T0': (.485, -2.408, .955), 'T1': (.665, -2.372, .985),
    'U1': (.628, -2.410, .838), 'U0': (.392, -2.438, .832), 'B0': (0, -2.460, .685), 'B1': (.575, -2.425, .685),
    # rest of the tail lamp, bumper crease Y C, low edge E F
    'T2': (.846, -2.265, 1.002), 'U2': (.868, -2.275, .848), 'S1': (.893, -2.185, .858), 'BT': (.912, -1.780, .670),
    'Y1': (.625, -2.425, .715), 'Y2': (.884, -2.275, .715), 'C0': (0, -2.518, .650), 'C1': (.620, -2.468, .650), 'C2': (.882, -2.310, .650),
    'E0': (0, -2.505, .390), 'E1': (.680, -2.430, .390), 'E2': (.882, -2.290, .420), 'F0': (0, -2.440, .275), 'F1': (.740, -2.330, .275), 'F2': (.888, -2.140, .275),
}
P['LT1'], P['LB1'] = P['T1'], P['U1']  # names the shared boot lining asks for
ARCH = [(-.410, .20), (-.398, .42), (-.28, .615), (-.103, .702), (.103, .702), (.28, .615), (.398, .42), (.410, .20)]

BODY = '''RF0 RF1 RN1 RN0|RN0 RN1 RM1 RM0|RM0 RM1 RR1 RR0|RR0 RR1 RB1 RB0
RN1 t2 t1b RM1|RF1 t3 t2 RN1|RF1 WB1 t4 t3|WB1 w3 t4|RM1 t1b t1a|RM1 t1a t1r RR1|RR1 t1r t0 RB1|RB1 t0 wc GB1
GB1 wc w0 h2|GB1 h2 h1|GB1 h1 T2 DE1|DE1 T2 T1
w0 w2a h3 h2|w2a w2b h3|w2b w3 h4 h3|WB1 h4 w3
h2 h3 d2 d1|h3 h4 d3 d2|d1 d2 l1|d2 l2 l1|d2 d3 l2|l1 l2 f0 r7
h2 d1 r5|r5 d1 l1 r6|r6 l1 r7|h2 r5 r4|h2 r4 r3 h1|h1 r3 BT S1|BT r3 r2
h4 f2 d3|h4 f3 f2|h4 P1 f4 f3|P1 f5 f4|d3 f2 f1 l2|l2 f1 f0
HM1 P12 P2|WB1 h4 P1 HE|HE P1 P12 HM1
HL P2 K1 K0'''
# lined panels are cut into triangles here, so that skin and lining bend along the same line
BONNET = 'WB0 WBm HC|WBm HE HC|WBm WB1 HE|HC HE HM1|HC HM1 HM0|HM0 HM1 HN0|HM1 P2 HN0|HN0 P2 HL'
BOOT_LID = 'GB0 GB1 DE1|GB0 DE1 DE0|DE0 DE1 T0|DE0 T0 LT0|DE1 T1 T0|LT0 T0 U0|LT0 U0 LM0|LM0 U0 B0|U0 B1 B0|U0 U1 B1'
LID_LAMP = 'T0 T1 U1|T0 U1 U0'
BUMPER_FRONT = '''P2 P3 K1|K1 P3 G1|G0 G1 Q1 Q0|G1 N1 Q1|G1 P3 N1|P3 N3 N1|P3 P4 N3|P1 P4 f5|P4 N3 f6 f5|N3 N4 f7 f6|N4 Z2 f7
Q1 N1 N2 Q2|Q3 Q2 Lm L0|Q2 N2 Lm|N2 N4 L1 Lm|N4 Z2 L1|L0 Lm Zm Z0|Lm L1 Z1 Zm|L1 Z2 Z1'''
BUMPER_REAR = 'U1 U2 Y2 Y1|U1 Y1 B1|B0 B1 C1 C0|B1 Y1 C1|Y1 Y2 C2 C1|U2 S1 BT Y2|Y2 BT C2|C0 C1 E1 E0|C1 C2 E2 E1|E1 E2 F2 F1|C2 BT r1 E2|BT r2 r1|E2 r1 r0 F2'
REAR_FOOT = 'E0 E1 F1 F0'
GLASS = 'RF0 RF1 WBm WB0|RF1 WB1 WBm|RB0 RB1 GB1 GB0|w0 wc t0|w2a w0 t0 t1r t1a|w2b w3 t4 t3 t2 t1b'
PILLAR = 'w2a w2b t1b t1a'
GRILLE = 'K0 K1 G1|K0 G1 G0'
LOWER_GRILLE = 'Q0 Q1 Q2 Q3|N1 N3 N4 N2'  # and the fog lamp pockets: they come away with the bumper
HEADLIGHT = 'P1 P12 P4|P12 P2 P3 P4'
TAIL = 'T1 T2 U2 U1|T2 h1 S1 U2'
FLOOR = 'Z0 Zm Z1 Z2 f7|F0 F1 F2 r0'


def draw(px, line, grid):
    SIDE, TOP, FRONT, REAR = views()
    gap = .42
    side = lambda *yz: [(0, y, z) for y, z in yz]
    line(SIDE, side((-1.285, 1.06), (-1.219, .902), (-.96, .55), (-.87, .42), (-.787, .345), (.856, .315), (.90, .60), (.914, .889), (.90, .97)), 1.8, gap)  # doors
    line(SIDE, side((-.215, 1.02), (-.200, .80), (-.187, .335)), 1.8, gap)
    line(SIDE, side((1.94, .69), (1.68, .62)), 1.8, .5)  # tops of the bumpers
    line(SIDE, side((-2.185, .855), (-2.06, .735), (-1.78, .67), (-1.66, .615)), 1.8, .5)
    for s in (1, -1):
        line(TOP, [(s * P[k][0], P[k][1], 0) for k in ('WB1', 'HE', 'HM1', 'P2', 'HL')], 3, .45)  # bonnet: the line straddles the real edge
        line(TOP, [(s * P[k][0], P[k][1], 0) for k in ('GB1', 'DE1')], 3, .45)
        line(FRONT, [(s * P[k][0], 0, P[k][2]) for k in ('P2', 'HL')], 2.5, .45)
        line(REAR, [(s * P[k][0], 0, P[k][2]) for k in ('DE1', 'T1')], 2.5, .5)  # boot
        line(REAR, [(s * P[k][0], 0, P[k][2]) for k in ('U1', 'B1', 'B0')], 3, gap)
        line(REAR, [(s * .62, 0, .490), (s * .83, 0, .490)], 7, .88)  # the shallow recess in each corner of the bumper
    gx, gy = grid
    x, z = np.abs((gx - REAR[0]) / lowpoly.SCALE - 1.05), 1.2 - (gy - REAR[1]) / lowpoly.SCALE
    px[(gx > REAR[0]) & (z < .858) & (z > .705) & (x < .30 + (z - .705) * .5)] *= .80  # number plate recess
    x = np.abs((gx - FRONT[0]) / lowpoly.SCALE - 1.05)
    px[(z < .752) & (z > .545) & (x < .370 + (z - .54) * .786)] = .45  # behind the slats
    px[((z - .272) % .040 < .024) & (z > .272) & (z < .390) & (x < .396)] = .30  # level bars, inside the lower grille only


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    use(P, ARCH, AXLE, (TYRE_R, .21), scale=200, tall=1.50, half=.93, longest=2.53, top=316, ends=694, rim_x=(.894, .915), low=.23)
    atlas = sheet('latytude_atlas', draw)
    paint = material('Body', 'F2F4F7', .42, image=atlas)
    trim = material('Trim', '2B2F36', .7, image=atlas)
    glass = material('Glass', '1A1F27', .16)
    rim = material('Wheels', 'A8ADB2', .5)
    rubber = material('Tyres', '17191D', .9)
    dark = 'well'
    mech = material('Mechanical', 'FFFFFF', .6, image=atlas)
    number = material('Plate', 'FFFFFF', .5, image=plate_image('STR 4175 R'))
    red, lamp_red = material('Taillights', 'F03A38', .4, glow=.8), material('TaillightHousing', 'B02A2E', .45)
    white, lamp_dark = material('Headlights', 'E8EDEF', .3, glow=.8), material('HeadlightHousing', '2B2F36', .5)

    root = bpy.data.objects.new('Latytude', None)
    bpy.context.collection.objects.link(root)
    parts = []

    def part(name, origin=(0, 0, 0), parent=None):
        parts.append(Part(name, origin, parent))
        return parts[-1]

    part('Body').named(BODY, paint)
    # Bonnet and boot lid hinge at the glass: turn about X, + to open the bonnet, - to open the boot.
    bonnet = part('Bonnet', (0, V['WB1'].y, V['WB1'].z)); bonnet.named(BONNET, paint); bonnet.lined()
    lid = part('Boot_Lid', (0, V['GB1'].y, V['GB1'].z)); lid.named(BOOT_LID, paint)
    lid.named(LID_LAMP, lamp_red)  # the inner end of each lamp goes up with the lid
    lay(lid, cast(lid), 'rear', [(.500, .936), (.642, .962), (.612, .860), (.426, .855)], red, .008)
    n = len(lid.faces); lid.lined()
    lid.faces[n:] = [(pts, paint, uvs) for pts, _, uvs in lid.faces[n:]]
    lid.face(oval(0, -2.436, .985, .066, .046, 10, .23), rim)  # blank badge
    front = part('Bumper_Front'); front.named(BUMPER_FRONT, paint); front.named(LOWER_GRILLE, trim)
    rear = part('Bumper_Rear'); rear.named(BUMPER_REAR, paint); rear.named(REAR_FOOT, trim)
    for s in (1, -1):  # the two exhaust finishers, let into the dark strip
        rear.box(tuple(sorted((s * .415, s * .660))), (-2.490, -2.380), (.288, .372), rim, skip='f')
        rear.face([(s * .435, -2.494, .303), (s * .640, -2.494, .303), (s * .640, -2.494, .357), (s * .435, -2.494, .357)], 'well')
    lay(front, cast(front), 'front', [(.640, .372), (.715, .374), (.705, .328), (.632, .326)], rim, .010)  # fog lamps

    for tag, owner, y, z, lean, s in (('Front', front, 2.362, .438, -.0155, 1), ('Rear', lid, -2.462, .785, .003, -1)):
        q = part(f'Plate_{tag}', (0, y, z), owner)  # its texture fills the face, so the game's own plate drawing can replace it
        w, h, c = .26, .0585, Vector((0, y - s * .1, z))
        at = lambda x, up, d: (-x * s, y + s * d + lean * up, z + up * h)  # x runs left to right as read
        f = [at(-w, -1, .012), at(w, -1, .012), at(w, 1, .012), at(-w, 1, .012)]
        b = [at(-w, -1, -.05), at(w, -1, -.05), at(w, 1, -.05), at(-w, 1, -.05)]
        q.face(f[::-1] if s > 0 else f, number, centre=c, uvs=[(0, 1), (1, 1), (1, 0), (0, 0)] if s > 0 else [(0, 0), (1, 0), (1, 1), (0, 1)])
        for i in range(4): q.face([f[i], f[(i + 1) % 4], b[(i + 1) % 4], b[i]], 'plastic', centre=Vector((0, y, z)))

    glazing = part('Glass'); glazing.named(GLASS, glass)

    grille = part('Trim'); grille.named(GRILLE, trim)
    skin = cast(grille)
    for z in (.708, .648, .590):  # slats
        edge = .376 + (z - .54) * .786 - .012
        lay(grille, skin, 'front', [(.02, z + .009), (edge, z + .009), (edge - .014, z - .009), (.02, z - .009)], rim, .008)
    grille.face(oval(0, 2.326, .648, .072, .088, 12, -.315), rim)  # blank badge
    grille.named(PILLAR, trim)
    skin = cast(glazing)  # bar of the rear door's fixed window
    lay(grille, skin, 'side', [(-1.045, 1.078), (-1.005, 1.076), (-1.035, 1.355), (-1.075, 1.348)], trim, .005)
    for y, z in ((-1.032, .893), (-.014, .853)):  # door handles: a ridge standing off the door
        x = .900
        a, b = (x - .015, y - .12, z), (x - .015, y + .12, z - .006)
        r0, r1 = (x + .025, y - .09, z + .004), (x + .025, y + .09, z - .002)
        up, dn = .030, .026
        for pts in ([(a[0], a[1], a[2] + up), (b[0], b[1], b[2] + up), r1, r0], [(a[0], a[1], a[2] - dn), (b[0], b[1], b[2] - dn), r1, r0],
                    [(a[0], a[1], a[2] + up), (a[0], a[1], a[2] - dn), r0], [(b[0], b[1], b[2] + up), (b[0], b[1], b[2] - dn), r1]):
            both(grille, pts, paint)

    heads = part('Lights_Front'); heads.named(HEADLIGHT, lamp_dark)
    skin = cast(heads)  # a bright bar along the top, folded at the corner, and two reflectors under it
    lay(heads, skin, 'front', [(.757, .807), (.590, .768), (.576, .738), (.784, .780)], white, .007)
    lay(heads, skin, 'front', [(.757, .807), (.842, .834), (.848, .792), (.784, .780)], white, .007)
    lay(heads, skin, 'front', [(.564, .722), (.668, .744), (.636, .664), (.530, .646)], white, .007)
    lay(heads, skin, 'front', [(.692, .749), (.786, .766), (.808, .694), (.660, .668)], white, .007)
    tails = part('Lights_Rear'); tails.named(TAIL, lamp_red)
    skin = cast(tails)
    lay(tails, skin, 'rear', [(.684, .968), (.832, .982), (.842, .930), (.668, .918)], red, .007)
    lay(tails, skin, 'rear', [(.666, .908), (.844, .920), (.852, .868), (.652, .858)], rim, .007)  # the pale section
    lay(tails, skin, 'side', [(-2.245, .980), (-2.035, .997), (-2.170, .890), (-2.250, .880)], red, .007)

    under = part('Underside')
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

    detail = part('Underside_Detail'); underside(detail)
    for pts, _, _ in detail.faces:
        for q in pts:
            if q.y < -1.70: q.z += .085  # silencer and tailpipe, tucked up behind the bumper
    for name, fill in (('Engine_Bay', engine_bay), ('Engine', engine), ('Engine_Hybrid', engine_hybrid)):
        p = part(name); p.move = Vector((0, .03, .02)); fill(p)  # the longer nose
        if name == 'Engine_Bay': p.faces = [f for f in p.faces if not (len(f[0]) == 6 and f[1] == 'steel')]  # no suspension towers: the wings are too narrow
    boot = part('Boot_Bay'); boot.move = Vector((0, -.12, 0)); boot_bay(boot)
    for name, end in (('Behind_Front', 1), ('Behind_Rear', -1)):
        p = part(name); behind(p, end, nose=(1.810, 2.07, .52, .62), tail=(1.810, 2.27, .62, .76))
        for pts, _, _ in p.faces:
            for q in pts:
                if abs(abs(q.y) - 1.810) < 1e-5 and q.z > .55: q.z = .70  # up behind the lamps, so nothing shows through under them
                if end < 0: q.z = max(q.z, .30)  # clear of the bumper's rising floor
                q.x = max(-.86, min(.86, q.x))

    for tag, s in (('R', 1), ('L', -1)):  # each mirror is its own node, hinged at the door, so it can be knocked off
        m = part(f'Mirror_{tag}', (s * .80, .64, .98))
        # sections from the door outwards: front foot, front top, back top, back foot
        inn = [(.832, .740, 1.005), (.832, .720, 1.125), (.832, .580, 1.145), (.832, .565, 1.005)]
        mid = [(.930, .740, .992), (.930, .710, 1.145), (.930, .565, 1.160), (.930, .550, .988)]
        out = [(1.040, .665, 1.025), (1.030, .645, 1.105), (1.030, .570, 1.115), (1.040, .565, 1.020)]
        centre = Vector((s * .92, .64, 1.07))
        f = lambda pts, mat: m.face([(x * s, y, z) for x, y, z in pts], mat, centre=centre)
        for a, b in ((inn, mid), (mid, out)):
            f([a[0], a[1], b[1], b[0]], paint); f([a[1], a[2], b[2], b[1]], paint); f([a[0], a[3], b[3], b[0]], trim)
        f(out, paint); f(inn, trim)
        f([inn[2], mid[2], out[2], out[3], mid[3], inn[3]], glass)
        foot = [(.770, .700, 1.000), (.770, .585, 1.000), (.905, .585, 1.010), (.905, .695, 1.010)]
        low = [(.862, .690, .900), (.862, .610, .900)]
        m.face([(x * s, y, z) for x, y, z in foot], trim, centre=Vector((s * .85, .64, .9)))
        f([foot[0], low[0], foot[3]], trim); f([low[0], low[1], foot[2], foot[3]], trim); f([foot[1], low[1], foot[2]], trim)

    for tag, x, y in (('FL', -1, 1), ('FR', 1, 1), ('RL', -1, -1), ('RR', 1, -1)):
        parts.append(wheel(f'Wheel_{tag}', x * TRACK_HALF, y * AXLE, (rubber, rim), 0))
        for k in range(7):  # windows between seven broad spokes
            m, out = 2 * math.pi * k / 7, x * (TRACK_HALF + .108)
            parts[-1].face([(out, y * AXLE + r * math.cos(m + a), TYRE_R + r * math.sin(m + a)) for r, a in ((.075, -.16), (.215, -.26), (.215, .26), (.075, .16))], rubber, centre=Vector((0, y * AXLE, TYRE_R)))

    save('Latytude', parts, root, mech, HERE)


main()

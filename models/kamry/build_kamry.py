"""Builds the low-poly Kamry saloon and writes kamry.blend and kamry.glb next to this file.

    blender --background --factory-startup --python models/kamry/build_kamry.py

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

# 4.920 m long, 1.840 m wide, 1.455 m tall, 2.825 m between the axles. Measured off the sheet's side view against the wheelbase; its overhangs are drawn
# about 7% short of the stated length, so they are stretched to it.
AXLE, TYRE_R, TRACK_HALF = 1.4125, .335, .798


def along(a, b, t): return tuple(p + (q - p) * t for p, q in zip(a, b))


# ---------------------------------------------------------------- points (right-hand side)
P = {
    # roof, front to back: 0 = centre line, 1 = edge
    'RF0': (0, .28, 1.362), 'RF1': (.525, .22, 1.345), 'RN0': (0, .05, 1.422), 'RN1': (.550, .03, 1.395), 'RM0': (0, -.35, 1.455), 'RM1': (.562, -.35, 1.427),
    'RR0': (0, -.98, 1.440), 'RR1': (.560, -.95, 1.408), 'RB0': (0, -1.30, 1.368), 'RB1': (.545, -1.24, 1.352),
    # windscreen base and rear screen base
    'WB0': (0, 1.22, 1.000), 'WBm': (.54, 1.11, .990), 'WB1': (.735, .96, .972), 'GB0': (0, -2.10, 1.100), 'GB1': (.635, -2.02, 1.092),
    # side window outline: w = bottom, t = top (a/b either side of the door pillar)
    'wc': (.708, -1.405, 1.140), 'w0': (.765, -1.26, 1.030), 'w2a': (.797, -.254, .985), 'w2b': (.798, -.171, .983), 'w3': (.788, .87, .960),
    't0': (.655, -1.16, 1.250), 't1r': (.612, -.88, 1.342), 't1a': (.598, -.349, 1.384), 't1b': (.598, -.275, 1.384), 't2': (.614, .086, 1.338), 't3': (.665, .411, 1.213), 't4': (.742, .70, 1.050),
    # shoulder crease, ending at the tip of the tail lamp
    'h1': (.885, -1.977, .915), 'h2': (.895, -1.26, .925), 'h3': (.899, -.22, .840), 'h4': (.895, .92, .796),
    # doors: the lower crease, which climbs to the rear wheel, and the top of the sill
    'd1': (.906, -.978, .615), 'd2': (.893, -.24, .528), 'd3': (.893, .90, .400), 'l1': (.862, -.68, .325), 'l2': (.862, .87, .275),
    # bonnet
    'HC': (0, 1.60, .998), 'HE': (.770, 1.50, .935), 'HM0': (0, 1.92, .946), 'HM1': (.690, 1.86, .872), 'HN0': (0, 2.21, .855), 'HL': (0, 2.375, .757),
    # headlight: P1, P12, P2 its top edge, W the apex of the painted wedge that makes it a C, K1 and P3 where the nose band starts
    'P1': (.868, 1.759, .818), 'P12': (.725, 2.060, .787), 'P2': (.495, 2.245, .755), 'W': (.690, 2.140, .752), 'P4': (.878, 1.915, .695), 'P3': (.600, 2.285, .648),
    # nose: band K G, lower grille Q, slanting vent N, lip L, foot Z
    'K0': (0, 2.402, .695), 'K1': (.550, 2.300, .705), 'G0': (0, 2.418, .580), 'G1': (.150, 2.410, .598),
    'Q0': (0, 2.420, .545), 'Qm': (.340, 2.390, .545), 'Q1': (.530, 2.325, .543), 'Q2': (.700, 2.190, .265), 'Qn': (.400, 2.325, .268), 'Q3': (0, 2.375, .270),
    'Na': (.715, 2.215, .562), 'Nb': (.832, 2.088, .530), 'Nm': (.795, 2.130, .505), 'Nc': (.888, 1.980, .275), 'Nd': (.856, 2.022, .275),
    'L0': (0, 2.420, .243), 'Lm': (.400, 2.375, .241), 'L1': (.720, 2.220, .238), 'Z0': (0, 2.360, .200), 'Zm': (.400, 2.310, .200), 'Z1': (.720, 2.150, .200), 'Z2': (.888, 1.950, .200),
    # boot lid: lip, bar across it, lamp (T top, U bottom, V inner tip), foot
    'DE0': (0, -2.430, 1.075), 'DE1': (.620, -2.330, 1.068), 'LT0': (0, -2.425, .928), 'LM0': (0, -2.430, .888), 'T0': (.470, -2.400, .930), 'T1': (.615, -2.370, .942),
    'U1': (.588, -2.385, .812), 'U0': (.350, -2.418, .815), 'V0': (.300, -2.422, .872), 'B0': (0, -2.410, .660), 'B1': (.495, -2.385, .660),
    # rest of the tail lamp, bumper crease Y C, black foot E F
    'T2': (.848, -2.225, .950), 'U2': (.866, -2.245, .808), 'S1': (.892, -2.140, .800), 'BT': (.914, -1.790, .645),
    'Y1': (.600, -2.375, .695), 'Y2': (.880, -2.225, .690), 'C0': (0, -2.500, .610), 'C1': (.600, -2.445, .610), 'C2': (.868, -2.300, .610),
    'E0': (0, -2.500, .435), 'E1': (.570, -2.450, .435), 'En': (.640, -2.425, .472), 'E2': (.868, -2.300, .472),
    'F0': (0, -2.410, .275), 'F1': (.620, -2.350, .275), 'F2': (.888, -2.150, .280),
}
P['wq'] = along(P['w2b'], P['w3'], .60)
P['Tb'], P['M1'] = along(P['T1'], P['U1'], .13), along(P['T1'], P['U1'], .54)  # the lamp where the boot lid's edge cuts it
P['LT1'], P['LB1'] = P['T1'], P['U1']  # names the shared boot lining asks for
ARCH = [(-.410, .20), (-.398, .42), (-.28, .615), (-.103, .702), (.103, .702), (.28, .615), (.398, .42), (.410, .20)]

BODY = '''RF0 RF1 RN1 RN0|RN0 RN1 RM1 RM0|RM0 RM1 RR1 RR0|RR0 RR1 RB1 RB0
RN1 t2 t1b RM1|RF1 t3 t2 RN1|RF1 WB1 t4 t3|WB1 w3 t4|RM1 t1b t1a|RM1 t1a t1r RR1|RR1 t1r t0 RB1|RB1 t0 wc GB1
GB1 wc w0 h2|GB1 h2 h1|GB1 h1 T2 DE1|DE1 T2 T1
w0 w2a h3 h2|w2a w2b h3|w2b wq w3 h4 h3|WB1 h4 w3
h2 h3 d2 d1|h3 h4 d3 d2|d1 d2 l1|d2 l2 l1|d2 d3 l2|l1 l2 f0 r7
h2 d1 r5|r5 d1 l1 r6|r6 l1 r7|h2 r5 r4|h2 r4 r3 h1|h1 r3 BT S1|BT r3 r2
h4 f2 d3|h4 f3 f2|h4 P1 f4 f3|P1 f5 f4|d3 f2 f1 l2|l2 f1 f0
HM1 P12 P2|WB1 h4 P1 HE|HE P1 P12 HM1
HL P2 K1 K0|P2 W K1'''
# lined panels are cut into triangles here, so that skin and lining bend along the same line
BONNET = 'WB0 WBm HC|WBm HE HC|WBm WB1 HE|HC HE HM1|HC HM1 HM0|HM0 HM1 HN0|HM1 P2 HN0|HN0 P2 HL'
BOOT_LID = 'GB0 GB1 DE1|GB0 DE1 DE0|DE0 DE1 T0|DE0 T0 LT0|DE1 T1 T0|LM0 V0 U0|LM0 U0 B0|U0 B1 B0|U0 U1 B1'
LID_BAR, LID_LAMP, LID_ARM = 'LT0 T0 V0|LT0 V0 LM0|T0 Tb V0|Tb M1 V0', 'V0 M1 U1|V0 U1 U0', 'T0 T1 Tb'
BUMPER_FRONT = '''G0 G1 Qm Q0|G1 P3 Q1 Qm|P3 Na Q1|P3 P4 Nb Na|P1 P4 f5|P4 Nb f6 f5|Nb Nc f7 f6|Q1 Na Nm Q2|Q2 Nm Nd
Q3 Qn Lm L0|Qn Q2 L1 Lm|Q2 Nd L1|Nd Nc Z2 L1|Nc f7 Z2|L0 Lm Zm Z0|Lm L1 Z1 Zm|L1 Z2 Z1'''
BUMPER_REAR = 'U1 U2 Y2 Y1|U1 Y1 B1|B0 B1 C1 C0|B1 Y1 C1|Y1 Y2 C2 C1|U2 S1 BT Y2|Y2 BT C2|C0 C1 E1 E0|C1 En E1|C1 C2 E2 En|C2 BT r1 E2|BT r2 r1|E2 r1 r0 F2'
REAR_FOOT = 'E0 E1 F1 F0|E1 En E2 F1|E2 F2 F1'
GLASS = 'RF0 RF1 WBm WB0|RF1 WB1 WBm|RB0 RB1 GB1 GB0|w0 wc t0|w2a w0 t0 t1r t1a|wq w3 t4|wq t4 t3|w2b wq t3 t2 t1b'
PILLAR = 'w2a w2b t1b t1a'
BAND = 'K0 K1 P3 G1|K0 G1 G0'
LOWER_GRILLE = 'Q0 Qm Qn Q3|Qm Q1 Q2 Qn|Na Nb Nm|Nm Nb Nc Nd'  # and the slanting vents: they come away with the bumper
HEADLIGHT = 'P1 P12 W|P12 P2 W|P1 W P4|W K1 P3|W P3 P4'
TAIL = 'T1 T2 U2 U1|T2 h1 S1 U2'
FLOOR = 'Z0 Zm Z1 Z2 f7|F0 F1 F2 r0'


def draw(px, line, grid):
    SIDE, TOP, FRONT, REAR = views()
    gap = .42
    side = lambda *yz: [(0, y, z) for y, z in yz]
    line(SIDE, side((-1.262, 1.02), (-1.305, .905), (-1.215, .746), (-.993, .542), (-.934, .338), (-.88, .262), (.90, .262), (.937, .69), (.862, .95)), 1.8, gap)  # doors
    line(SIDE, side((-.215, .98), (-.245, .80), (-.245, .262)), 1.8, gap)
    line(SIDE, side((1.90, .69), (1.70, .62)), 1.8, .5)  # tops of the bumpers
    line(SIDE, side((-2.14, .795), (-1.80, .65), (-1.69, .615)), 1.8, .5)
    for s in (1, -1):
        line(TOP, [(s * P[k][0], P[k][1], 0) for k in ('WB1', 'HE', 'HM1', 'P2', 'HL')], 3, .45)  # bonnet: the line straddles the real edge
        line(TOP, [(s * P[k][0], P[k][1], 0) for k in ('GB1', 'DE1')], 3, .45)
        line(FRONT, [(s * P[k][0], 0, P[k][2]) for k in ('P2', 'HL')], 2.5, .45)
        line(REAR, [(s * P[k][0], 0, P[k][2]) for k in ('DE1', 'T1')], 2.5, .5)  # boot
        line(REAR, [(s * P[k][0], 0, P[k][2]) for k in ('U1', 'B1', 'B0')], 3, gap)
    # level bars, inside the lower grille only
    gx, gy = grid
    x, z = np.abs((gx - FRONT[0]) / lowpoly.SCALE - 1.05), 1.2 - (gy - FRONT[1]) / lowpoly.SCALE
    px[((z - .272) % .0455 < .027) & (z > .272) & (z < .540) & (x < .515 + (.543 - z) * .61)] = .30


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    use(P, ARCH, AXLE, (TYRE_R, .21), scale=200, tall=1.46, half=.93, longest=2.52, top=306, ends=686, rim_x=(.896, .920), low=.23)
    atlas = sheet('kamry_atlas', draw)
    paint = material('Body', 'F2F4F7', .42, image=atlas)
    trim = material('Trim', '2B2F36', .7, image=atlas)
    glass = material('Glass', '1A1F27', .16)
    rim = material('Wheels', '8A9199', .5)
    rubber = material('Tyres', '17191D', .9)
    dark = 'well'
    mech = material('Mechanical', 'FFFFFF', .6, image=atlas)
    number = material('Plate', 'FFFFFF', .5, image=plate_image('STR 4175 R'))
    red, lamp_red = material('Taillights', 'F03A38', .4, glow=.8), material('TaillightHousing', 'B02A2E', .45)
    white, lamp_dark = material('Headlights', 'E8EDEF', .3, glow=.8), material('HeadlightHousing', '2B2F36', .5)

    root = bpy.data.objects.new('Kamry', None)
    bpy.context.collection.objects.link(root)
    parts = []

    def part(name, origin=(0, 0, 0), parent=None):
        parts.append(Part(name, origin, parent))
        return parts[-1]

    part('Body').named(BODY, paint)
    # Bonnet and boot lid hinge at the glass: turn about X, + to open the bonnet, - to open the boot.
    bonnet = part('Bonnet', (0, V['WB1'].y, V['WB1'].z)); bonnet.named(BONNET, paint); bonnet.lined()
    lid = part('Boot_Lid', (0, V['GB1'].y, V['GB1'].z)); lid.named(BOOT_LID, paint)
    lid.named(LID_BAR, trim); lid.named(LID_LAMP, lamp_red); lid.named(LID_ARM, lamp_red)  # the inner end of each lamp goes up with the lid
    lay(lid, cast(lid), 'rear', [(.322, .863), (.596, .863), (.587, .825), (.362, .825)], red, .007)
    n = len(lid.faces); lid.lined()
    lid.faces[n:] = [(pts, paint, uvs) for pts, _, uvs in lid.faces[n:]]
    lid.face(oval(0, -2.436, 1.000, .074, .038, 10), rim)  # blank badge
    front = part('Bumper_Front'); front.named(BUMPER_FRONT, paint); front.named(LOWER_GRILLE, trim)
    rear = part('Bumper_Rear'); rear.named(BUMPER_REAR, paint); rear.named(REAR_FOOT, trim)
    skin = cast(rear)
    lay(rear, skin, 'rear', [(.655, .456), (.815, .456), (.790, .418), (.675, .418)], red, .009)  # reflectors

    for tag, owner, y, z, lean, s in (('Front', front, 2.400, .400, .010, 1), ('Rear', lid, -2.424, .765, -.006, -1)):
        q = part(f'Plate_{tag}', (0, y, z), owner)  # its texture fills the face, so the game's own plate drawing can replace it
        w, h, c = .26, .0585, Vector((0, y - s * .1, z))
        at = lambda x, up, d: (-x * s, y + s * d + lean * up, z + up * h)  # x runs left to right as read
        f = [at(-w, -1, .012), at(w, -1, .012), at(w, 1, .012), at(-w, 1, .012)]
        b = [at(-w, -1, -.03), at(w, -1, -.03), at(w, 1, -.03), at(-w, 1, -.03)]
        q.face(f[::-1] if s > 0 else f, number, centre=c, uvs=[(0, 1), (1, 1), (1, 0), (0, 0)] if s > 0 else [(0, 0), (1, 0), (1, 1), (0, 1)])
        for i in range(4): q.face([f[i], f[(i + 1) % 4], b[(i + 1) % 4], b[i]], 'plastic', centre=Vector((0, y, z)))

    glazing = part('Glass'); glazing.named(GLASS, glass)

    grille = part('Trim'); grille.named(BAND, trim)
    grille.face(oval(0, 2.420, .643, .124, .074, 12, -.14), trim); grille.face(oval(0, 2.426, .643, .092, .050, 12, -.14), 'steel')  # blank badge
    grille.named(PILLAR, trim)
    skin = cast(glazing)  # bars of the fixed quarter window
    lay(grille, skin, 'side', [(-1.010, 1.022), (-.975, 1.020), (-.965, 1.308), (-1.000, 1.296)], trim, .005)
    lay(grille, skin, 'side', [(-1.245, 1.045), (-1.215, 1.035), (-1.150, 1.235), (-1.180, 1.222)], trim, .005)
    for y, z in ((-1.073, .895), (-.062, .846)):  # door handles: a ridge standing off the door
        x = .900
        a, b = (x - .015, y - .12, z), (x - .015, y + .12, z - .006)
        r0, r1 = (x + .025, y - .09, z + .004), (x + .025, y + .09, z - .002)
        up, dn = .030, .026
        for pts in ([(a[0], a[1], a[2] + up), (b[0], b[1], b[2] + up), r1, r0], [(a[0], a[1], a[2] - dn), (b[0], b[1], b[2] - dn), r1, r0],
                    [(a[0], a[1], a[2] + up), (a[0], a[1], a[2] - dn), r0], [(b[0], b[1], b[2] + up), (b[0], b[1], b[2] - dn), r1]):
            both(grille, pts, paint)

    heads = part('Lights_Front'); heads.named(HEADLIGHT, lamp_dark)
    skin = cast(heads)  # the C-shaped daytime lamp: down the outer end, then in along the foot
    lay(heads, skin, 'front', [(.838, .796), (.772, .782), (.748, .738), (.822, .714)], white, .007)
    lay(heads, skin, 'front', [(.748, .738), (.822, .714), (.785, .688), (.715, .707)], white, .007)
    lay(heads, skin, 'front', [(.715, .707), (.785, .688), (.612, .657), (.632, .682)], white, .007)
    tails = part('Lights_Rear'); tails.named(TAIL, lamp_red)
    skin = cast(tails)
    lay(tails, skin, 'rear', [(.601, .863), (.708, .863), (.735, .825), (.592, .825)], red, .007)
    lay(tails, skin, 'rear', [(.708, .863), (.755, .930), (.812, .933), (.812, .825), (.735, .825)], red, .007)
    lay(tails, skin, 'rear', [(.612, .925), (.727, .925), (.697, .875), (.603, .875)], trim, .007)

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

    detail = part('Underside_Detail'); underside(detail)
    for pts, _, _ in detail.faces:
        for q in pts:
            if q.y < -1.70: q.z += .085  # silencer and tailpipe, tucked up behind the bumper
    for name, fill in (('Engine_Bay', engine_bay), ('Engine', engine), ('Engine_Hybrid', engine_hybrid)):
        p = part(name); p.move = Vector((0, .07, .02)); fill(p)  # the longer nose
    boot = part('Boot_Bay'); boot.move = Vector((0, -.12, 0)); boot_bay(boot)
    for name, end in (('Behind_Front', 1), ('Behind_Rear', -1)):
        p = part(name); behind(p, end, nose=(1.845, 2.10, .52, .62), tail=(1.845, 2.27, .62, .76))
        for pts, _, _ in p.faces:
            for q in pts:
                if abs(abs(q.y) - 1.845) < 1e-5 and q.z > .55: q.z = .70  # up behind the lamps, so nothing shows through under them
                if end < 0: q.z = max(q.z, .30)  # clear of the bumper's rising floor
                q.x = max(-.86, min(.86, q.x))

    for tag, s in (('R', 1), ('L', -1)):  # each mirror is its own node, hinged at the door, so it can be knocked off
        m = part(f'Mirror_{tag}', (s * .80, .64, .93))
        # sections from the door outwards: front foot, front top, back top, back foot
        inn = [(.832, .735, .955), (.832, .715, 1.050), (.832, .580, 1.066), (.832, .570, .955)]
        mid = [(.925, .735, .940), (.925, .705, 1.070), (.925, .565, 1.082), (.925, .555, .935)]
        out = [(1.045, .660, .975), (1.040, .640, 1.042), (1.040, .570, 1.050), (1.045, .570, .970)]
        centre = Vector((s * .92, .64, 1.0))
        f = lambda pts, mat: m.face([(x * s, y, z) for x, y, z in pts], mat, centre=centre)
        for a, b in ((inn, mid), (mid, out)):
            f([a[0], a[1], b[1], b[0]], paint); f([a[1], a[2], b[2], b[1]], paint); f([a[0], a[3], b[3], b[0]], trim)
        f(out, paint); f(inn, trim)
        f([inn[2], mid[2], out[2], out[3], mid[3], inn[3]], glass)
        foot = [(.785, .700, .950), (.785, .585, .950), (.905, .585, .960), (.905, .695, .960)]
        low = [(.862, .690, .860), (.862, .610, .860)]
        f([foot[0], low[0], foot[3]], trim); f([low[0], low[1], foot[2], foot[3]], trim); f([foot[1], low[1], foot[2]], trim)

    for tag, x, y in (('FL', -1, 1), ('FR', 1, 1), ('RL', -1, -1), ('RR', 1, -1)):
        parts.append(wheel(f'Wheel_{tag}', x * TRACK_HALF, y * AXLE, (rubber, rim), 0))
        for k in range(8):  # narrow windows, which leave eight broad spokes
            m, out = 2 * math.pi * k / 8, x * (TRACK_HALF + .108)
            parts[-1].face([(out, y * AXLE + r * math.cos(m + a), TYRE_R + r * math.sin(m + a)) for r, a in ((.065, -.10), (.222, -.23), (.222, .23), (.065, .10))], rubber, centre=Vector((0, y * AXLE, TYRE_R)))

    save('Kamry', parts, root, mech, HERE)


main()

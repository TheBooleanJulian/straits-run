"""Builds the low-poly Aldis E170 saloon, the car before the one in ../aldis, and writes aldis170.blend and aldis170.glb next to this file.

    blender --background --factory-startup --python models/aldis170/build_aldis170.py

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

# 4.620 m long, 1.775 m wide, 1.460 m tall, 2.700 m between the axles. Measured off the sheet's side view against the wheelbase; its overhangs are drawn
# 5% short of the stated length and its heights 3% over the stated height, so both are scaled to what is stated.
AXLE, TYRE_R, TRACK_HALF = 1.350, .320, .770

# ---------------------------------------------------------------- points (right-hand side)
P = {
    # roof, front to back: 0 = centre line, 1 = edge
    'RF0': (0, .335, 1.378), 'RF1': (.500, .29, 1.362), 'RN0': (0, .09, 1.437), 'RN1': (.505, .07, 1.415), 'RM0': (0, -.33, 1.460), 'RM1': (.515, -.33, 1.435),
    'RR0': (0, -.92, 1.442), 'RR1': (.510, -.90, 1.416), 'RB0': (0, -1.29, 1.372), 'RB1': (.505, -1.25, 1.360),
    # windscreen base and rear screen base
    'WB0': (0, 1.14, 1.014), 'WBm': (.50, 1.07, 1.006), 'WB1': (.700, .965, .992), 'GB0': (0, -1.96, 1.130), 'GB1': (.640, -1.89, 1.122),
    # side window outline: w = bottom, t = top (a/b either side of the door pillar)
    'wc': (.715, -1.347, 1.115), 'w0': (.765, -1.019, 1.041), 'w2a': (.778, -.322, 1.005), 'w2b': (.779, -.157, .998), 'w3': (.780, .94, .922),
    't0': (.598, -.984, 1.318), 't1r': (.572, -.80, 1.355), 't1a': (.562, -.351, 1.369), 't1b': (.562, -.241, 1.369), 't2': (.572, .10, 1.352), 't3': (.630, .375, 1.246), 't4': (.712, .66, 1.095),
    # shoulder crease, climbing to the tip of the tail lamp
    'h1': (.855, -1.819, .959), 'h2': (.868, -1.26, .950), 'h3': (.880, -.22, .885), 'h4': (.875, .92, .800),
    # doors: the low crease and, standing out below it, the sill
    'd1': (.860, -.86, .455), 'd2': (.856, -.21, .395), 'd3': (.856, .85, .320), 'l1': (.878, -.80, .275), 'l2': (.878, .84, .245),
    # bonnet
    'HC': (0, 1.42, .968), 'HE': (.755, 1.42, .900), 'HM0': (0, 1.76, .886), 'HM1': (.655, 1.78, .850), 'HN0': (0, 1.98, .810), 'HL': (0, 2.150, .722),
    # headlight: P1 P12 P2 its top edge, P3 the inner end, P5 the low corner, P4 the low outer one
    'P1': (.842, 1.620, .838), 'P12': (.715, 1.920, .790), 'P2': (.420, 2.100, .722), 'P3': (.385, 2.128, .666), 'P5': (.550, 2.078, .612), 'P4': (.830, 1.850, .650),
    # nose: grille G, bumper crease M, lower intake Q, corner fin N, lip L, foot Z
    'G0': (0, 2.185, .574), 'G1': (.250, 2.172, .600), 'M0': (0, 2.222, .530), 'M1': (.400, 2.195, .536), 'M2': (.800, 1.985, .560),
    'Q0': (0, 2.224, .460), 'Q1': (.435, 2.190, .460), 'Q2': (.595, 2.135, .248), 'Q3': (0, 2.205, .248),
    'N1': (.785, 2.000, .488), 'N2': (.610, 2.130, .452), 'N3': (.800, 1.985, .262),
    'L0': (0, 2.226, .222), 'Lm': (.600, 2.150, .222), 'L1': (.800, 2.000, .222), 'Z0': (0, 2.170, .188), 'Zm': (.590, 2.090, .188), 'Z1': (.770, 1.955, .188), 'Z2': (.862, 1.850, .190),
    # boot lid: lip DE, step LM, lamp (T top, U bottom), foot B
    'DE0': (0, -2.275, 1.094), 'DE1': (.600, -2.225, 1.080), 'LT0': (0, -2.318, .905), 'LM0': (0, -2.332, .790), 'T0': (.257, -2.315, .888), 'T1': (.620, -2.285, .948),
    'U1': (.620, -2.300, .778), 'U0': (.316, -2.325, .782), 'B0': (0, -2.345, .612), 'B1': (.500, -2.312, .615),
    # rest of the tail lamp, bumper crease Y C, low edge E F
    'T2': (.815, -2.200, .972), 'U2': (.830, -2.210, .785), 'S1': (.855, -2.073, .790), 'BT': (.8855, -1.730, .655),
    'Y1': (.560, -2.318, .638), 'Y2': (.838, -2.212, .686), 'C0': (0, -2.394, .580), 'C1': (.560, -2.348, .605), 'C2': (.848, -2.228, .655),
    'E0': (0, -2.390, .335), 'E1': (.620, -2.335, .335), 'E2': (.848, -2.215, .345), 'F0': (0, -2.345, .290), 'F1': (.660, -2.270, .285), 'F2': (.862, -2.040, .255),
}
P['LT1'], P['LB1'] = P['T1'], P['U1']  # names the shared boot lining asks for
ARCH = [(-.375, .19), (-.365, .39), (-.262, .585), (-.098, .672), (.098, .672), (.262, .585), (.365, .39), (.375, .19)]

BODY = '''RF0 RF1 RN1 RN0|RN0 RN1 RM1 RM0|RM0 RM1 RR1 RR0|RR0 RR1 RB1 RB0
RN1 t2 t1b RM1|RF1 t3 t2 RN1|RF1 WB1 t4 t3|WB1 w3 t4|RM1 t1b t1a|RM1 t1a t1r RR1|RR1 t1r t0 RB1|RB1 t0 wc GB1
GB1 wc w0 h2|GB1 h2 h1|GB1 h1 T2 DE1|DE1 T2 T1
w0 w2a h3 h2|w2a w2b h3|w2b w3 h4 h3|WB1 h4 w3
h2 h3 d2 d1|h3 h4 d3 d2|d1 d2 l1|d2 l2 l1|d2 d3 l2|l1 l2 f0 r7
h2 d1 r5|r5 d1 l1 r6|r6 l1 r7|h2 r5 r4|h2 r4 r3 h1|h1 r3 BT S1|BT r3 r2
h4 f2 d3|h4 f3 f2|h4 P1 f4 f3|P1 f5 f4|d3 f2 f1 l2|l2 f1 f0
HM1 P12 P2|WB1 h4 P1 HE|HE P1 P12 HM1'''
# lined panels are cut into triangles here, so that skin and lining bend along the same line
BONNET = 'WB0 WBm HC|WBm HE HC|WBm WB1 HE|HC HE HM1|HC HM1 HM0|HM0 HM1 HN0|HM1 P2 HN0|HN0 P2 HL'
BOOT_LID = 'GB0 GB1 DE1|GB0 DE1 DE0|DE0 DE1 T0|DE0 T0 LT0|DE1 T1 T0|LT0 T0 U0|LT0 U0 LM0|LM0 U0 B0|U0 B1 B0|U0 U1 B1'
LID_LAMP = 'T0 T1 U1|T0 U1 U0'
BUMPER_FRONT = '''G0 G1 M1 M0|G1 P3 M1|P3 P5 M1|P5 M2 M1|P5 P4 M2|P1 P4 f5|P4 M2 f6 f5|M2 N1 f6|N1 N3 f7 f6|N3 Z2 f7
M0 M1 Q1 Q0|M1 N2 Q1|M1 M2 N1 N2|Q1 N2 N3 Q2|Q3 Q2 Lm L0|Q2 N3 L1 Lm|N3 Z2 L1|L0 Lm Zm Z0|Lm L1 Z1 Zm|L1 Z2 Z1'''
BUMPER_REAR = 'U1 U2 Y2 Y1|U1 Y1 B1|B0 B1 C1 C0|B1 Y1 C1|Y1 Y2 C2 C1|U2 S1 BT Y2|Y2 BT C2|C0 C1 E1 E0|C1 C2 E2|C1 E2 E1|E1 E2 F2 F1|C2 BT r1 E2|BT r2 r1|E2 r1 r0 F2'
REAR_FOOT = 'E0 E1 F1 F0'
GLASS = 'RF0 RF1 WBm WB0|RF1 WB1 WBm|RB0 RB1 GB1 GB0|w0 wc t0|w2a w0 t0 t1r t1a|w2b w3 t4 t3 t2 t1b'
PILLAR = 'w2a w2b t1b t1a'
GRILLE = 'HL P2 G1|P2 P3 G1|HL G1 G0'
LOWER_GRILLE = 'Q0 Q1 Q2 Q3|N1 N2 N3'  # and the corner fins: they come away with the bumper
HEADLIGHT = 'P1 P12 P4|P12 P5 P4|P12 P2 P5|P2 P3 P5'  # triangles, so both sides fold alike under the lights laid on them
TAIL = 'T1 T2 U2|T1 U2 U1|T2 h1 S1|T2 S1 U2'
FLOOR = 'Z0 Zm Z1 Z2 f7|F0 F1 F2 r0'


def draw(px, line, grid):
    SIDE, TOP, FRONT, REAR = views()
    gap = .42
    side = lambda *yz: [(0, y, z) for y, z in yz]
    line(SIDE, side((-1.347, 1.10), (-1.280, .908), (-1.077, .640), (-.961, .385), (-.900, .300), (-.816, .270), (.840, .250), (.900, .40), (.932, .640), (.940, .915)), 1.8, gap)  # doors
    line(SIDE, side((-.240, .99), (-.206, .262)), 1.8, gap)
    line(SIDE, side((1.85, .645), (1.612, .585)), 1.8, .5)  # tops of the bumpers
    line(SIDE, side((-2.073, .785), (-1.90, .690), (-1.73, .655), (-1.612, .585)), 1.8, .5)
    for s in (1, -1):
        line(TOP, [(s * P[k][0], P[k][1], 0) for k in ('WB1', 'HE', 'HM1', 'P2', 'HL')], 3, .45)  # bonnet: the line straddles the real edge
        line(TOP, [(s * P[k][0], P[k][1], 0) for k in ('GB1', 'DE1')], 3, .45)
        line(FRONT, [(s * P[k][0], 0, P[k][2]) for k in ('P2', 'HL')], 2, .45)
        line(REAR, [(s * P[k][0], 0, P[k][2]) for k in ('DE1', 'T1')], 2.5, .5)  # boot
        line(REAR, [(s * P[k][0], 0, P[k][2]) for k in ('U1', 'B1', 'B0')], 3, gap)
    gx, gy = grid
    x, z = np.abs((gx - REAR[0]) / lowpoly.SCALE - 1.05), 1.2 - (gy - REAR[1]) / lowpoly.SCALE
    px[(gx > REAR[0]) & (z < .782) & (z > .650) & (x < .29 + (z - .650) * .35)] *= .82  # number plate recess
    x = np.abs((gx - FRONT[0]) / lowpoly.SCALE - 1.05)
    px[((z - .262) % .046 < .022) & (z > .262) & (z < .452) & (x < .425 + (.460 - z) * .70) & (gx < REAR[0])] = .45  # level bars, inside the lower intake only

def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    use(P, ARCH, AXLE, (TYRE_R, .20), scale=212, tall=1.48, half=.92, longest=2.42, top=328, ends=724, rim_x=(.868, .8855), low=.24)
    atlas = sheet('aldis170_atlas', draw)
    paint = material('Body', 'F2F4F7', .42, image=atlas)
    trim = material('Trim', '2B2F36', .7, image=atlas)
    glass = material('Glass', '1A1F27', .16)
    rim = material('Wheels', 'A0A5AB', .5)
    rubber = material('Tyres', '17191D', .9)
    dark = 'well'
    mech = material('Mechanical', 'FFFFFF', .6, image=atlas)
    number = material('Plate', 'FFFFFF', .5, image=plate_image('STR 4175 R'))
    red, lamp_red = material('Taillights', 'F03A38', .4, glow=.8), material('TaillightHousing', 'B02A2E', .45)
    white, lamp_dark = material('Headlights', 'E8EDEF', .3, glow=.8), material('HeadlightHousing', '2B2F36', .5)

    root = bpy.data.objects.new('Aldis170', None)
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
    lay(lid, cast(lid), 'rear', [(.312, .866), (.607, .906), (.607, .796), (.337, .798)], red, .008)
    n = len(lid.faces); lid.lined()
    lid.faces[n:] = [(pts, paint, uvs) for pts, _, uvs in lid.faces[n:]]
    lid.face(oval(0, -2.312, .985, .066, .042, 10, .23), 'alloy')  # blank badge
    skin = cast(lid)  # the bright line along the top of each lamp, carried across the boot
    lay(lid, skin, 'rear', [(.300, .887), (.607, .936), (.607, .914), (.310, .874)], 'alloy', .008)
    lay(lid, skin, 'rear', [(0, .902), (.264, .886), (.284, .862), (0, .876)], 'alloy', .008)
    front = part('Bumper_Front'); front.named(BUMPER_FRONT, paint); front.named(LOWER_GRILLE, trim)
    rear = part('Bumper_Rear'); rear.named(BUMPER_REAR, paint); rear.named(REAR_FOOT, paint)
    lay(rear, cast(rear), 'rear', [(.635, .396), (.800, .396), (.780, .358), (.650, .358)], 'red', .007)  # reflectors
    lay(front, cast(front), 'front', [(.712, .432), (.768, .442), (.774, .375), (.736, .368)], 'steel', .008)  # fog lamps

    for tag, owner, y, z, lean, s in (('Front', front, 2.226, .486, .0, 1), ('Rear', lid, -2.338, .714, .004, -1)):
        q = part(f'Plate_{tag}', (0, y, z), owner)  # its texture fills the face, so the game's own plate drawing can replace it
        w, h, c = .26, .0585, Vector((0, y - s * .1, z))
        at = lambda x, up, d: (-x * s, y + s * d + lean * up, z + up * h)  # x runs left to right as read
        f = [at(-w, -1, .012), at(w, -1, .012), at(w, 1, .012), at(-w, 1, .012)]
        b = [at(-w, -1, -.05), at(w, -1, -.05), at(w, 1, -.05), at(-w, 1, -.05)]
        q.face(f[::-1] if s > 0 else f, number, centre=c, uvs=[(0, 1), (1, 1), (1, 0), (0, 0)] if s > 0 else [(0, 0), (1, 0), (1, 1), (0, 1)])
        for i in range(4): q.face([f[i], f[(i + 1) % 4], b[(i + 1) % 4], b[i]], 'plastic', centre=Vector((0, y, z)))

    glazing = part('Glass'); glazing.named(GLASS, glass)

    grille = part('Trim'); grille.named(GRILLE, trim)
    lay(grille, cast(grille), 'front', [(.398, .708), (.070, .690), (.070, .664), (.380, .684)], 'alloy', .007)  # chrome bar, from the badge out to the lamp
    grille.face(oval(0, 2.184, .652, .088, .055, 12, -.243), rim)  # blank badge
    grille.named(PILLAR, trim)
    skin = cast(glazing)  # bar of the rear door's fixed window
    lay(grille, skin, 'side', [(-1.000, 1.050), (-.965, 1.048), (-.955, 1.312), (-.982, 1.306)], trim, .005)
    for y, z in ((-1.057, .905), (-.040, .848)):  # door handles: a ridge standing off the door
        x = .874
        a, b = (x - .015, y - .12, z), (x - .015, y + .12, z - .006)
        r0, r1 = (x + .025, y - .09, z + .004), (x + .025, y + .09, z - .002)
        up, dn = .030, .026
        for pts in ([(a[0], a[1], a[2] + up), (b[0], b[1], b[2] + up), r1, r0], [(a[0], a[1], a[2] - dn), (b[0], b[1], b[2] - dn), r1, r0],
                    [(a[0], a[1], a[2] + up), (a[0], a[1], a[2] - dn), r0], [(b[0], b[1], b[2] + up), (b[0], b[1], b[2] - dn), r1]):
            both(grille, pts, paint)

    heads = part('Lights_Front'); heads.named(HEADLIGHT, lamp_dark)
    skin = cast(heads)  # the light runs down the outer end and back along the foot; projector inside it, and a bar towards the grille
    lay(heads, skin, 'front', [(.782, .800), (.822, .816), (.823, .674), (.806, .690)], white, .007)
    lay(heads, skin, 'front', [(.793, .690), (.602, .660), (.574, .628), (.790, .656)], white, .007)
    lay(heads, skin, 'front', [(.707 + .037 * math.cos(t), .727 + .037 * math.sin(t)) for t in (math.pi * k / 3 for k in range(6))], white, .007)
    lay(heads, skin, 'front', [(.655, .757), (.440, .710), (.464, .688), (.628, .718)], white, .007)
    tails = part('Lights_Rear'); tails.named(TAIL, lamp_red)
    skin = cast(tails)
    lay(tails, skin, 'rear', [(.633, .940), (.805, .961), (.806, .938), (.633, .918)], 'alloy', .007)  # the bright line
    lay(tails, skin, 'rear', [(.633, .908), (.806, .928), (.815, .803), (.633, .797)], red, .007)
    lay(tails, skin, 'side', [(-2.187, .948), (-1.900, .940), (-2.078, .812), (-2.192, .806)], red, .007)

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
        p = part(name); p.move = Vector((0, -.065, 0)); fill(p)  # the shorter nose
        if name == 'Engine_Bay': p.faces = [f for f in p.faces if not (len(f[0]) == 6 and f[1] == 'steel')]  # no suspension towers: the wings are too narrow
    boot = part('Boot_Bay'); boot_bay(boot)
    for name, end in (('Behind_Front', 1), ('Behind_Rear', -1)):
        p = part(name); behind(p, end, nose=(1.745, 2.00, .50, .60), tail=(1.745, 2.15, .60, .74))
        for pts, _, _ in p.faces:
            for q in pts:
                if abs(abs(q.y) - 1.745) < 1e-5 and q.z > .55: q.z = .70  # up behind the lamps, so nothing shows through under them
                if end < 0 and .39 < q.z < .53: q.z -= .06  # crash beam, below the boot floor
                if end < 0: q.z = max(q.z, .30)  # clear of the bumper's rising floor
                q.x = max(-.83, min(.83, q.x))

    for tag, s in (('R', 1), ('L', -1)):  # each mirror is its own node, hinged at the door, so it can be knocked off
        m = part(f'Mirror_{tag}', (s * .775, .71, .925))
        # sections from the door outwards: front foot, front top, back top, back foot
        inn = [(.832, .740, 1.005), (.832, .720, 1.125), (.832, .580, 1.145), (.832, .565, 1.005)]
        mid = [(.930, .740, .992), (.930, .710, 1.145), (.930, .565, 1.160), (.930, .550, .988)]
        out = [(1.040, .665, 1.025), (1.030, .645, 1.105), (1.030, .570, 1.115), (1.040, .565, 1.020)]
        inn, mid, out = ([(x - .03, y + .07, z - .055) for x, y, z in ring] for ring in (inn, mid, out))
        centre = Vector((s * .89, .71, 1.015))
        f = lambda pts, mat: m.face([(x * s, y, z) for x, y, z in pts], mat, centre=centre)
        for a, b in ((inn, mid), (mid, out)):
            f([a[0], a[1], b[1], b[0]], paint); f([a[1], a[2], b[2], b[1]], paint); f([a[0], a[3], b[3], b[0]], trim)
        f(out, paint); f(inn, trim)
        f([inn[2], mid[2], out[2], out[3], mid[3], inn[3]], glass)
        foot = [(.740, .770, .945), (.740, .655, .945), (.875, .655, .955), (.875, .765, .955)]
        low = [(.835, .760, .850), (.835, .680, .850)]
        m.face([(x * s, y, z) for x, y, z in foot], trim, centre=Vector((s * .82, .71, .85)))
        f([foot[0], low[0], foot[3]], trim); f([low[0], low[1], foot[2], foot[3]], trim); f([foot[1], low[1], foot[2]], trim)

    for tag, x, y in (('FL', -1, 1), ('FR', 1, 1), ('RL', -1, -1), ('RR', 1, -1)):
        parts.append(wheel(f'Wheel_{tag}', x * TRACK_HALF, y * AXLE, (rubber, rim), 0))
        for k in range(7):  # windows between seven broad spokes
            m, out = 2 * math.pi * k / 7, x * (TRACK_HALF + .103)
            parts[-1].face([(out, y * AXLE + r * math.cos(m + a), TYRE_R + r * math.sin(m + a)) for r, a in ((.075, -.16), (.205, -.26), (.205, .26), (.075, .16))], rubber, centre=Vector((0, y * AXLE, TYRE_R)))

    save('Aldis170', parts, root, mech, HERE)


main()

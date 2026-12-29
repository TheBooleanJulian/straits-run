"""Builds the low-poly Cyvic FE saloon, two generations after the one in ../cyvic, and writes cyvicfe.blend and cyvicfe.glb next to this file.

    blender --background --factory-startup --python models/cyvicfe/build_cyvicfe.py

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

# 4.681 m long, 1.802 m wide, 1.415 m tall, 2.735 m between the axles. Measured off the sheet's side view against the wheelbase; its overhangs are drawn
# 11% short of the stated length and its heights 4% over the stated height, so both are scaled to what is stated.
AXLE, TYRE_R, TRACK_HALF = 1.3675, .325, .785

# ---------------------------------------------------------------- points (right-hand side)
P = {
    # roof, front to back: 0 = centre line, 1 = edge
    'RF0': (0, .40, 1.334), 'RF1': (.510, .34, 1.318), 'RN0': (0, .12, 1.386), 'RN1': (.535, .10, 1.365), 'RM0': (0, -.29, 1.415), 'RM1': (.545, -.29, 1.392),
    'RR0': (0, -.75, 1.396), 'RR1': (.540, -.72, 1.374), 'RB0': (0, -1.17, 1.310), 'RB1': (.530, -1.10, 1.297),
    # windscreen base and rear screen base
    'WB0': (0, 1.06, .987), 'WBm': (.42, 1.01, .982), 'WB1': (.700, .90, .962), 'GB0': (0, -1.87, 1.085), 'GB1': (.605, -1.79, 1.080),
    # side window outline: w = bottom, t = top (a/b either side of the door pillar)
    'wc': (.720, -1.50, 1.062), 'w0': (.775, -1.175, .986), 'w2a': (.787, -.310, .973), 'w2b': (.788, -.157, .971), 'w3': (.785, .803, .957),
    't0': (.638, -1.013, 1.246), 't1r': (.595, -.688, 1.331), 't1a': (.588, -.320, 1.346), 't1b': (.588, -.190, 1.346), 't2': (.605, .139, 1.309), 't3': (.648, .345, 1.224), 't4': (.727, .611, 1.062),
    # shoulder crease, from the headlamp to the tip of the tail lamp
    'h1': (.868, -1.886, .912), 'h2': (.880, -1.26, .892), 'h3': (.885, -.22, .872), 'h4': (.880, .95, .855),
    # doors: the low crease and, standing out below it, the sill
    'd1': (.872, -.93, .425), 'd2': (.870, -.21, .390), 'd3': (.870, .85, .330), 'l1': (.892, -.85, .250), 'l2': (.892, .85, .240),
    # bonnet
    'HC': (0, 1.45, .962), 'HE': (.755, 1.42, .905), 'HM0': (0, 1.79, .917), 'HM1': (.655, 1.80, .855), 'HN0': (0, 2.06, .836), 'HL': (0, 2.235, .702),
    # headlamp: P1 P12 P2 its top edge, P4 P6 P5 its foot; the grille starts at P2 P5
    'P1': (.846, 1.694, .792), 'P12': (.700, 1.990, .757), 'P2': (.400, 2.195, .700), 'P5': (.500, 2.195, .592), 'P6': (.700, 2.055, .637), 'P4': (.836, 1.790, .668),
    # nose: upper grille foot G, bumper crease M, lower grille Q, corner intake N, lip L, foot Z
    'G0': (0, 2.285, .522), 'G1': (.375, 2.250, .520), 'M0': (0, 2.315, .502), 'M1': (.400, 2.282, .500), 'M2': (.848, 1.995, .545),
    'Q0': (0, 2.312, .476), 'Q1': (.420, 2.276, .476), 'Qc': (.560, 2.222, .398), 'Q2': (.585, 2.205, .235), 'Q3': (0, 2.288, .235),
    'N1': (.852, 1.995, .508), 'N2': (.806, 2.065, .492), 'N4': (.782, 2.090, .258), 'N3': (.850, 1.995, .258),
    'L0': (0, 2.310, .212), 'Lm': (.600, 2.210, .212), 'L1': (.805, 2.060, .212), 'Z0': (0, 2.260, .180), 'Zm': (.590, 2.150, .180), 'Z1': (.780, 2.010, .180), 'Z2': (.880, 1.880, .180),
    # boot lid: dip DK, lip DE, step LM, lamp (T top, U bottom), foot B
    'DK0': (0, -2.080, 1.046), 'DK1': (.625, -2.010, 1.040), 'DE0': (0, -2.235, 1.057), 'DE1': (.635, -2.165, 1.046), 'LM0': (0, -2.262, .862),
    'T0': (.322, -2.250, .868), 'Tt': (.415, -2.240, .906), 'T1': (.672, -2.200, .915), 'U1': (.612, -2.235, .752), 'B0': (0, -2.300, .598), 'B1': (.535, -2.262, .600),
    # rest of the tail lamp, bumper crease Y C, low edge E, dark foot D F
    'T2': (.832, -2.105, .917), 'U2': (.838, -2.125, .758), 'S1': (.851, -2.040, .768), 'BT': (.9005, -1.750, .665),
    'Y1': (.600, -2.268, .622), 'Y2': (.848, -2.145, .655), 'C0': (0, -2.352, .572), 'C1': (.580, -2.300, .582), 'C2': (.866, -2.165, .620),
    'E0': (0, -2.365, .385), 'E1': (.620, -2.305, .385), 'E2': (.872, -2.165, .350), 'D0': (0, -2.355, .328), 'D1': (.590, -2.298, .322), 'D2': (.815, -2.180, .262),
    'F0': (0, -2.300, .245), 'F1': (.620, -2.235, .240), 'F2': (.872, -1.930, .227),
}
P['LT1'], P['LB1'] = P['T1'], P['U1']  # names the shared boot lining asks for
ARCH = [(-.385, .18), (-.375, .39), (-.268, .595), (-.100, .688), (.100, .688), (.268, .595), (.375, .39), (.385, .18)]

BODY = '''RF0 RF1 RN1 RN0|RN0 RN1 RM1 RM0|RM0 RM1 RR1 RR0|RR0 RR1 RB1 RB0
RN1 t2 t1b RM1|RF1 t3 t2 RN1|RF1 WB1 t4 t3|WB1 w3 t4|RM1 t1b t1a|RM1 t1a t1r RR1|RR1 t1r t0 RB1|RB1 t0 wc GB1
GB1 wc w0 h2|GB1 h2 h1|GB1 h1 DK1|DK1 h1 T2 DE1|DE1 T2 T1
w0 w2a h3 h2|w2a w2b h3|w2b w3 h4 h3|WB1 h4 w3
h2 h3 d2 d1|h3 h4 d3 d2|d1 d2 l1|d2 l2 l1|d2 d3 l2|l1 l2 f0 r7
h2 d1 r5|r5 d1 l1 r6|r6 l1 r7|h2 r5 r4|h2 r4 r3 h1|h1 r3 BT S1|BT r3 r2
h4 f2 d3|h4 f3 f2|h4 P1 f4 f3|P1 f5 f4|d3 f2 f1 l2|l2 f1 f0
HM1 P12 P2|WB1 h4 P1 HE|HE P1 P12 HM1'''
# lined panels are cut into triangles here, so that skin and lining bend along the same line
BONNET = 'WB0 WBm HC|WBm HE HC|WBm WB1 HE|HC HE HM1|HC HM1 HM0|HM0 HM1 HN0|HM1 P2 HN0|HN0 P2 HL'
BOOT_LID = 'GB0 GB1 DK1|GB0 DK1 DK0|DK0 DK1 DE1|DK0 DE1 DE0|DE0 DE1 Tt|DE1 T1 Tt|DE0 Tt T0|DE0 T0 LM0|LM0 T0 U1|LM0 U1 B0|U1 B1 B0'
LID_LAMP = 'T0 Tt T1|T0 T1 U1'
BUMPER_FRONT = '''G0 G1 M1 M0|G1 P5 M1|P5 P6 M1|P6 M2 M1|P6 P4 M2|P1 P4 f5|P4 M2 f6 f5|M2 N1 f6|N1 N3 f7 f6|N3 Z2 f7
M0 M1 Q1 Q0|M1 Qc Q1|M1 N2 Qc|M1 M2 N2|M2 N1 N2|Qc N2 N4 Q2|N4 N3 L1|N3 Z2 L1|L1 Z2 Z1'''
LOWER_GRILLE = 'Q0 Q1 Qc Q2 Q3|N1 N2 N4 N3|Q3 Q2 Lm L0|Q2 N4 L1 Lm|L0 Lm Zm Z0|Lm L1 Z1 Zm'  # with the corner intakes and the lip: all come away with the bumper
BUMPER_REAR = 'U1 U2 Y2 Y1|U1 Y1 B1|B0 B1 C1 C0|B1 Y1 C1|Y1 Y2 C2 C1|U2 S1 BT Y2|Y2 BT C2|C0 C1 E1 E0|C1 C2 E2|C1 E2 E1|C2 BT r1 E2|BT r2 r1|E0 E1 D1 D0|E1 E2 D2 D1|E2 r1 r0 F2|E2 F2 D2'
REAR_FOOT = 'D0 D1 F1 F0|D1 D2 F1|D2 F2 F1'
GLASS = 'RF0 RF1 WBm WB0|RF1 WB1 WBm|RB0 RB1 GB1 GB0|w0 wc t0|w2a w0 t0 t1r t1a|w2b w3 t4 t3 t2 t1b'
PILLAR = 'w2a w2b t1b t1a'
GRILLE = 'HL P2 G1|P2 P5 G1|HL G1 G0'
HEADLIGHT = 'P1 P12 P6|P1 P6 P4|P12 P2 P5|P12 P5 P6'
TAIL = 'T1 T2 U2|T1 U2 U1|T2 h1 S1|T2 S1 U2'
FLOOR = 'Z0 Zm Z1 Z2 f7|F0 F1 F2 r0'


def draw(px, line, grid):
    SIDE, TOP, FRONT, REAR = views()
    gap = .42
    side = lambda *yz: [(0, y, z) for y, z in yz]
    line(SIDE, side((-1.175, .985), (-1.220, .920), (-1.130, .708), (-.954, .425), (-.880, .300), (-.790, .262), (.815, .245), (.860, .330), (.871, .860), (.810, .955)), 1.8, gap)  # doors
    line(SIDE, side((-.215, .97), (-.215, .252)), 1.8, gap)
    line(SIDE, side((-1.34, .955), (-1.56, .955), (-1.56, .850), (-1.34, .850), (-1.34, .955)), 1.4, .72)  # fuel flap
    line(SIDE, side((1.790, .668), (1.635, .595)), 1.8, .5)  # tops of the bumpers
    line(SIDE, side((-2.040, .765), (-1.75, .665), (-1.635, .595)), 1.8, .5)
    for s in (1, -1):
        line(TOP, [(s * P[k][0], P[k][1], 0) for k in ('WB1', 'HE', 'HM1', 'P2', 'HL')], 3, .45)  # bonnet: the line straddles the real edge
        line(TOP, [(s * P[k][0], P[k][1], 0) for k in ('GB1', 'DK1', 'DE1')], 3, .45)
        line(REAR, [(s * P[k][0], 0, P[k][2]) for k in ('DE1', 'T1')], 2.5, .5)  # boot
        line(REAR, [(s * P[k][0], 0, P[k][2]) for k in ('U1', 'B1', 'B0')], 3, gap)
        line(REAR, [(0, 0, .864), (s * .322, 0, .869)], 2.5, .5)  # step between the lamps
    # honeycomb: dark cells between lighter ribs, inside the two grilles only
    gx, gy = grid
    x, z = np.abs((gx - FRONT[0]) / lowpoly.SCALE - 1.05), 1.2 - (gy - FRONT[1]) / lowpoly.SCALE
    wide, high = .078, .046  # one cell
    near = lambda ox, oz: (((x - ox + wide / 2) % wide - wide / 2) / wide, ((z - oz + high / 2) % high - high / 2) / high)
    hexagon = lambda u, v: np.maximum(np.abs(v), np.abs(u) * 1.1 + np.abs(v) * .5) < .40
    cells = hexagon(*near(0, 0)) | hexagon(*near(wide / 2, high / 2))
    upper = (z > .532) & (z < .685) & (x < np.minimum(.36 + (z - .52) * 1.7, .455 - (z - .592) * .9))
    lower = (z > .245) & (z < .466) & (x < np.minimum(.555, .555 - (z - .398) * 1.8))
    px[cells & (upper | lower) & (gx < REAR[0])] = .35


SQUARE = (1, .7), (.7, 1), (-.7, 1), (-1, .7), (-1, -.7), (-.7, -1), (.7, -1), (1, -.7)
def square(y, z, r, lean): return [(x * r, y + u * r * lean, z + u * r) for x, u in SQUARE]


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    use(P, ARCH, AXLE, (TYRE_R, .20), scale=212, tall=1.48, half=.92, longest=2.42, top=328, ends=724, rim_x=(.883, .9005), low=.227)
    atlas = sheet('cyvicfe_atlas', draw)
    paint = material('Body', 'F2F4F7', .42, image=atlas)
    trim = material('Trim', '2B2F36', .7, image=atlas)
    glass = material('Glass', '1A1F27', .16)
    rim = material('Wheels', '9AA0A7', .5)
    rubber = material('Tyres', '17191D', .9)
    dark = 'well'
    mech = material('Mechanical', 'FFFFFF', .6, image=atlas)
    number = material('Plate', 'FFFFFF', .5, image=plate_image('STR 4175 R'))
    red, lamp_red = material('Taillights', 'CF222C', .4, glow=.6), material('TaillightHousing', '4A171C', .45)
    white, lamp_dark = material('Headlights', 'E8EDEF', .3, glow=.8), material('HeadlightHousing', '2B2F36', .5)

    root = bpy.data.objects.new('Cyvicfe', None)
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
    skin = cast(lid)
    lay(lid, skin, 'rear', [(.338, .871), (.420, .900), (.655, .907), (.640, .868)], red, .008)  # the red bar, over smoked glass
    lay(lid, skin, 'rear', [(.480, .842), (.618, .848), (.600, .792), (.560, .800)], 'cover', .008)
    n = len(lid.faces); lid.lined()
    lid.faces[n:] = [(pts, paint, uvs) for pts, _, uvs in lid.faces[n:]]
    lid.face(square(-2.262, .915, .048, .139), trim)  # blank badge
    front = part('Bumper_Front'); front.named(BUMPER_FRONT, paint); front.named(LOWER_GRILLE, trim)
    rear = part('Bumper_Rear'); rear.named(BUMPER_REAR, paint); rear.named(REAR_FOOT, trim)
    lay(rear, cast(rear), 'rear', [(.590, .517), (.815, .520), (.815, .492), (.590, .489)], 'red', .009)  # reflectors

    for tag, owner, y, z, lean, s in (('Front', front, 2.309, .412, .006, 1), ('Rear', lid, -2.283, .752, .008, -1)):
        q = part(f'Plate_{tag}', (0, y, z), owner)  # its texture fills the face, so the game's own plate drawing can replace it
        w, h, c = .26, .0585, Vector((0, y - s * .1, z))
        at = lambda x, up, d: (-x * s, y + s * d + lean * up, z + up * h)  # x runs left to right as read
        f = [at(-w, -1, .012), at(w, -1, .012), at(w, 1, .012), at(-w, 1, .012)]
        b = [at(-w, -1, -.05), at(w, -1, -.05), at(w, 1, -.05), at(-w, 1, -.05)]
        q.face(f[::-1] if s > 0 else f, number, centre=c, uvs=[(0, 1), (1, 1), (1, 0), (0, 0)] if s > 0 else [(0, 0), (1, 0), (1, 1), (0, 1)])
        for i in range(4): q.face([f[i], f[(i + 1) % 4], b[(i + 1) % 4], b[i]], 'plastic', centre=Vector((0, y, z)))

    glazing = part('Glass'); glazing.named(GLASS, glass)

    grille = part('Trim'); grille.named(GRILLE, trim)
    grille.face(square(2.264, .618, .080, -.28), 'alloy'); grille.face(square(2.268, .618, .058, -.28), trim)  # blank badge
    grille.named(PILLAR, trim)
    skin = cast(glazing)  # bar in front of the slim quarter window
    lay(grille, skin, 'side', [(-1.095, .990), (-1.160, .992), (-1.012, 1.238), (-.968, 1.250)], trim, .005)
    fin = [(.022, -.98, 1.340), (.022, -1.12, 1.310), (0, -1.10, 1.372), (0, -.98, 1.340)]  # aerial, at the back of the roof
    both(grille, fin[:3], paint, centre=Vector((0, -1.06, 1.33))); grille.face([fin[1], (-.022, -1.12, 1.310), fin[2]], paint, centre=Vector((0, -1.0, 1.33)))
    grille.face([fin[0], (-.022, -.98, 1.340), fin[2]], paint, centre=Vector((0, -1.06, 1.31)))
    for y, z in ((-.970, .850), (-.040, .836)):  # door handles: a ridge standing off the door
        x = .874
        a, b = (x - .015, y - .12, z), (x - .015, y + .12, z - .006)
        r0, r1 = (x + .025, y - .09, z + .004), (x + .025, y + .09, z - .002)
        up, dn = .030, .026
        for pts in ([(a[0], a[1], a[2] + up), (b[0], b[1], b[2] + up), r1, r0], [(a[0], a[1], a[2] - dn), (b[0], b[1], b[2] - dn), r1, r0],
                    [(a[0], a[1], a[2] + up), (a[0], a[1], a[2] - dn), r0], [(b[0], b[1], b[2] + up), (b[0], b[1], b[2] - dn), r1]):
            both(grille, pts, paint)

    heads = part('Lights_Front'); heads.named(HEADLIGHT, lamp_dark)
    skin = cast(heads)  # a bright line along the top, turning down at the outer end; a dim row of lenses under it
    lay(heads, skin, 'front', [(.492, .690), (.695, .736), (.695, .706), (.515, .662)], white, .007)
    lay(heads, skin, 'front', [(.705, .738), (.832, .770), (.832, .742), (.705, .708)], white, .007)
    lay(heads, skin, 'front', [(.798, .733), (.832, .742), (.829, .682), (.788, .672)], white, .007)
    lay(heads, skin, 'front', [(.545, .652), (.690, .688), (.685, .655), (.560, .624)], 'steel', .007)
    tails = part('Lights_Rear'); tails.named(TAIL, lamp_red)
    skin = cast(tails)  # red along the top and round the corner; the clear reversing lamp inside it
    lay(tails, skin, 'rear', [(.680, .907), (.826, .908), (.828, .868), (.668, .868)], red, .007)
    lay(tails, skin, 'rear', [(.772, .868), (.828, .868), (.833, .770), (.748, .768)], red, .007)
    lay(tails, skin, 'rear', [(.660, .850), (.745, .850), (.728, .775), (.636, .775)], 'steel', .007)
    lay(tails, skin, 'side', [(-2.100, .905), (-1.925, .902), (-2.045, .780), (-2.117, .774)], red, .007)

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
        p = part(name); p.move = Vector((0, .02, 0)); fill(p)
        if name == 'Engine_Bay': p.faces = [f for f in p.faces if not (len(f[0]) == 6 and f[1] == 'steel')]  # no suspension towers: the wings are too narrow
    boot = part('Boot_Bay'); boot_bay(boot)
    for pts, _, _ in boot.faces:  # the lining follows the dip in front of the boot's lip
        for a, b in zip(list(pts), list(pts[1:] + pts[:1])):
            if {round(a.y, 3), round(b.y, 3)} == {-1.79, -2.165}: pts.insert(pts.index(a) + 1, Vector((math.copysign(V['DK1'].x, a.x), V['DK1'].y, V['DK1'].z)))
    corner = [tuple(V[k]) for k in ('DE1', 'T1', 'U1')]  # closes the gap behind each lamp, so it faces backwards
    for pts in ([corner[0], corner[1], (.545, -2.12, .88)], [corner[1], corner[2], (.545, -2.12, .88)], [corner[2], tuple(V['B1']), (.545, -2.12, .43)], [corner[2], (.545, -2.12, .43), (.545, -2.12, .88)]):
        both(boot, pts, 'carpet', centre=Vector((0, -1.0, .7)))
    for name, end in (('Behind_Front', 1), ('Behind_Rear', -1)):
        p = part(name); behind(p, end, nose=(1.765, 2.07, .50, .60), tail=(1.765, 2.13, .58, .73))
        for pts, _, _ in p.faces:
            for q in pts:
                if abs(abs(q.y) - 1.765) < 1e-5 and q.z > .55: q.z = .70  # up behind the lamps, so nothing shows through under them
                if end < 0 and .39 < q.z < .53: q.z -= .06  # crash beam, below the boot floor
                if end < 0: q.z = max(q.z, .30)  # clear of the bumper's rising floor
                q.x = max(-.83, min(.83, q.x))

    for tag, s in (('R', 1), ('L', -1)):  # each mirror is its own node, hinged at the door, so it can be knocked off
        m = part(f'Mirror_{tag}', (s * .785, .585, .925))
        # sections from the door outwards: front foot, front top, back top, back foot
        inn = [(.832, .740, 1.005), (.832, .720, 1.125), (.832, .580, 1.145), (.832, .565, 1.005)]
        mid = [(.930, .740, .992), (.930, .710, 1.145), (.930, .565, 1.160), (.930, .550, .988)]
        out = [(1.040, .665, 1.025), (1.030, .645, 1.105), (1.030, .570, 1.115), (1.040, .565, 1.020)]
        inn, mid, out = ([(x - .035, y - .055, z - .055) for x, y, z in ring] for ring in (inn, mid, out))
        centre = Vector((s * .885, .585, 1.015))
        f = lambda pts, mat: m.face([(x * s, y, z) for x, y, z in pts], mat, centre=centre)
        for a, b in ((inn, mid), (mid, out)):
            f([a[0], a[1], b[1], b[0]], paint); f([a[1], a[2], b[2], b[1]], paint); f([a[0], a[3], b[3], b[0]], trim)
        f(out, paint); f(inn, trim)
        f([inn[2], mid[2], out[2], out[3], mid[3], inn[3]], glass)
        foot = [(.755, .645, .955), (.755, .530, .955), (.880, .530, .955), (.880, .640, .955)]
        low = [(.850, .635, .865), (.850, .555, .865)]
        m.face([(x * s, y, z) for x, y, z in foot], trim, centre=Vector((s * .82, .585, .85)))
        f([foot[0], low[0], foot[3]], trim); f([low[0], low[1], foot[2], foot[3]], trim); f([foot[1], low[1], foot[2]], trim)

    for tag, x, y in (('FL', -1, 1), ('FR', 1, 1), ('RL', -1, -1), ('RR', 1, -1)):
        parts.append(wheel(f'Wheel_{tag}', x * TRACK_HALF, y * AXLE, (rubber, rim), 0))
        for k in range(9):  # windows between nine slim spokes
            m, out = 2 * math.pi * k / 9, x * (TRACK_HALF + .103)
            parts[-1].face([(out, y * AXLE + r * math.cos(m + a), TYRE_R + r * math.sin(m + a)) for r, a in ((.075, -.10), (.212, -.24), (.212, .24), (.075, .10))], rubber, centre=Vector((0, y * AXLE, TYRE_R)))

    save('Cyvicfe', parts, root, mech, HERE)


main()

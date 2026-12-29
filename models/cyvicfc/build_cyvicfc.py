"""Builds the low-poly Cyvic FC saloon, the car after the one in ../cyvic, and writes cyvicfc.blend and cyvicfc.glb next to this file.

    blender --background --factory-startup --python models/cyvicfc/build_cyvicfc.py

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

# 4.630 m long, 1.799 m wide, 1.416 m tall, 2.700 m between the axles. Measured off the sheet's side view against the wheelbase; its overhangs are drawn
# 3% short of the stated length and its heights 11% over the stated height, so both are scaled to what is stated.
AXLE, TYRE_R, TRACK_HALF = 1.350, .325, .780


def along(a, b, t): return tuple(p + (q - p) * t for p, q in zip(a, b))


# ---------------------------------------------------------------- points (right-hand side)
P = {
    # roof, front to back: 0 = centre line, 1 = edge
    'RF0': (0, .36, 1.345), 'RF1': (.500, .29, 1.325), 'RN0': (0, .06, 1.397), 'RN1': (.505, .04, 1.372), 'RM0': (0, -.30, 1.416), 'RM1': (.515, -.30, 1.390),
    'RR0': (0, -.80, 1.398), 'RR1': (.510, -.79, 1.370), 'RB0': (0, -1.20, 1.330), 'RB1': (.500, -1.16, 1.312),
    # windscreen base and rear screen base
    'WB0': (0, 1.13, .990), 'WBm': (.42, 1.08, .985), 'WB1': (.690, .975, .965), 'GB0': (0, -1.90, 1.112), 'GB1': (.595, -1.84, 1.105),
    # side window outline: w = bottom, t = top (a/b either side of the door pillar)
    'wc': (.700, -1.494, 1.084), 'w0': (.758, -1.15, 1.022), 'w2a': (.785, -.350, .978), 'w2b': (.787, -.200, .970), 'w3': (.785, .845, .907),
    't0': (.648, -1.20, 1.195), 't1r': (.602, -.78, 1.283), 't1a': (.585, -.390, 1.322), 't1b': (.585, -.270, 1.322), 't2': (.592, .06, 1.300), 't3': (.640, .36, 1.200), 't4': (.712, .62, 1.060),
    # shoulder crease, climbing to the tip of the tail lamp
    'h1': (.845, -1.80, .932), 'h2': (.876, -1.22, .925), 'h3': (.880, -.24, .880), 'h4': (.874, .93, .800),
    # doors: the low wedge line, where the door tucks in, and the sill standing out below it
    'd1': (.858, -.84, .510), 'd2': (.856, -.23, .440), 'd3': (.856, .80, .350), 'l1': (.886, -.76, .275), 'l2': (.886, .84, .240),
    # bonnet
    'HC': (0, 1.60, .918), 'HE': (.755, 1.42, .888), 'HM0': (0, 1.93, .838), 'HM1': (.620, 1.84, .812), 'HL': (0, 2.160, .742),
    # headlight: P1 P12 P2 its top edge, P5 the inner low corner, P4 the outer low one
    'P1': (.838, 1.690, .803), 'P12': (.700, 1.905, .775), 'P2': (.410, 2.085, .738), 'P5': (.483, 2.105, .600), 'P4': (.815, 1.850, .668),
    # nose: grille foot G, lower intake Q, corner intake N, foot L
    'G0': (0, 2.245, .490), 'G1': (.345, 2.200, .486), 'Q0': (0, 2.255, .345), 'Q1': (.345, 2.215, .345), 'Q2': (.460, 2.165, .215), 'Q3': (0, 2.235, .215),
    'N1': (.795, 1.945, .480), 'N2': (.395, 2.200, .365), 'N3': (.480, 2.165, .275), 'N4': (.825, 1.910, .290), 'N5': (.856, 1.835, .370), 'L1': (.835, 1.890, .205),
    # boot lid: lip DE, step LM, foot B; the lamp's arm on it is T0 T1 Tb, and its shut line runs T1 Tb U0 B1
    'DE0': (0, -2.225, 1.082), 'DE1': (.560, -2.138, 1.072), 'LT0': (0, -2.245, 1.010), 'LM0': (0, -2.292, .850), 'LM1': (.300, -2.284, .850),
    'T0': (.385, -2.215, 1.036), 'T1': (.650, -2.150, 1.036), 'Tb': (.645, -2.180, .966), 'U0': (.532, -2.262, .718), 'B0': (0, -2.330, .605), 'B1': (.430, -2.310, .610),
    # tail lamp: outer corner T2 U2, foot of its tip S, inner edge of the C: K2 K3
    'T2': (.795, -2.065, 1.000), 'U2': (.826, -2.165, .762), 'S': (.858, -1.985, .792), 'K2': (.742, -2.125, .936), 'K3': (.738, -2.180, .818), 'BT': (.892, -1.740, .660),
    # rear bumper: crest C, corner pocket V, dark foot D, F
    'C0': (0, -2.375, .585), 'C1': (.520, -2.335, .600), 'C2': (.850, -2.170, .640),
    'V1': (.600, -2.292, .492), 'V2': (.842, -2.165, .492), 'V5': (.878, -2.010, .430), 'V3': (.852, -2.140, .374), 'V4': (.635, -2.262, .374),
    'D0': (0, -2.360, .380), 'D1': (.510, -2.320, .380), 'D2': (.600, -2.262, .265), 'D3': (0, -2.300, .245), 'F2': (.868, -2.060, .262),
}
P['Um'] = along(P['Tb'], P['U0'], .84)  # foot of the clear part of the tail lamp
P['Ta'], P['Sa'] = along(P['T2'], P['h1'], .5), along(P['U2'], P['S'], .5)  # where the tail lamp turns dark
P['LT1'], P['LB1'] = P['Tb'], P['U0']  # names the shared boot lining asks for
ARCH = [(-.380, .19), (-.372, .39), (-.270, .600), (-.100, .688), (.100, .688), (.270, .600), (.372, .39), (.380, .19)]

BODY = '''RF0 RF1 RN1 RN0|RN0 RN1 RM1 RM0|RM0 RM1 RR1 RR0|RR0 RR1 RB1 RB0
RN1 t2 t1b RM1|RF1 t3 t2 RN1|RF1 WB1 t4 t3|WB1 w3 t4|RM1 t1b t1a|RM1 t1a t1r RR1|RR1 t1r t0 RB1|RB1 t0 wc GB1
GB1 wc w0 h2|GB1 h2 h1|GB1 h1 Ta T2 DE1|DE1 T2 T1
w0 w2a h3 h2|w2a w2b h3|w2b w3 h4 h3|WB1 h4 w3
h2 h3 d2 d1|h3 h4 d3 d2|d1 d2 l1|d2 l2 l1|d2 d3 l2|l1 l2 f0 r7
h2 d1 r5|r5 d1 l1 r6|r6 l1 r7|h2 r5 r4|h2 r4 r3 h1|h1 r3 BT S|BT r3 r2
h4 f2 d3|h4 f3 f2|h4 P1 f4 f3|P1 f5 f4|d3 f2 f1 l2|l2 f1 f0
HM1 P12 P2|WB1 h4 P1 HE|HE P1 P12 HM1'''
# lined panels are cut into triangles where they bend, so that skin and lining bend along the same line
BONNET = 'WB0 WBm HC|WBm HE HC|WBm WB1 HE|HC HE HM1|HC HM1 HM0|HM0 HM1 HL|HM1 P2 HL'
BOOT_LID = 'GB0 GB1 DE1|GB0 DE1 DE0|DE0 DE1 T0|DE0 T0 LT0|DE1 T1 T0|LT0 T0 LM1|LT0 LM1 LM0|T0 Tb LM1|Tb U0 LM1|LM1 U0 B1|LM0 LM1 B1|LM0 B1 B0'
LID_LAMP = 'T0 T1 Tb'
BUMPER_FRONT = 'G0 G1 Q1 Q0|P5 P4 N1|P5 N1 N2|P5 N2 G1|G1 N2 Q1|Q1 N2 N3 Q2|Q2 N3 N4 L1|P1 P4 f5|P4 N1 f5|N1 N5 f6 f5|N5 f7 f6|N5 N4 L1 f7'
BUMPER_REAR = 'B0 B1 C1 C0|B1 U0 C1|U0 U2 C2 C1|U2 Sa S BT C2|BT r2 r1|C0 C1 D1 D0|C1 V1 D1|C1 C2 V2 V1|C2 BT V5 V2|BT r1 V5|D1 V1 V4|D1 V4 D2|V4 V3 F2 D2|V3 V5 F2|V5 r1 r0 F2'
REAR_DARK = 'D0 D1 D2 D3|V1 V2 V3 V4|V2 V5 V3'
GLASS = 'RF0 RF1 WBm WB0|RF1 WB1 WBm|RB0 RB1 GB1 GB0|w0 wc t0|w2a w0 t0 t1r t1a|w2b w3 t4 t3 t2 t1b'
PILLAR = 'w2a w2b t1b t1a'
GRILLE = 'HL P2 G1 G0|P2 P5 G1'
LOWER_GRILLE = 'Q0 Q1 Q2 Q3|N1 N5 N4|N1 N4 N3 N2'  # and the corner intakes: they come away with the bumper
HEADLIGHT = 'P1 P12 P4|P12 P5 P4|P12 P2 P5'
TAIL_RED = 'T1 T2 K2 Tb|T2 U2 K3 K2|U2 U0 Um K3|T2 Ta Sa U2'
TAIL_DARK, TAIL_CLEAR = 'Ta h1 S Sa', 'Tb K2 K3 Um'
FLOOR = 'Q3 Q2 L1 f7|D3 D2 F2 r0'


def draw(px, line, grid):
    SIDE, TOP, FRONT, REAR = views()
    gap = .42
    side = lambda *yz: [(0, y, z) for y, z in yz]
    line(SIDE, side((-1.17, 1.02), (-1.235, .955), (-1.167, .81), (-.94, .51), (-.815, .35), (-.70, .297), (.80, .272), (.85, .33), (.905, .71), (.868, .90)), 1.8, gap)  # doors
    line(SIDE, side((-.275, .97), (-.23, .78), (-.245, .29)), 1.8, gap)
    line(SIDE, side((1.85, .665), (1.79, .625), (1.62, .640)), 1.8, .5)  # tops of the bumpers
    line(SIDE, side((-1.985, .79), (-1.74, .66), (-1.62, .60)), 1.8, .5)
    line(SIDE, side((-.84, .51), (-.23, .44), (.72, .357)), 2.2, .72)  # shadow under the low crease
    for s in (1, -1):
        line(TOP, [(s * P[k][0], P[k][1], 0) for k in ('WB1', 'HE', 'HM1', 'P2')], 3, .45)  # bonnet: the line straddles the real edge
        line(TOP, [(s * P[k][0], P[k][1], 0) for k in ('GB1', 'DE1')], 3, .45)
        line(REAR, [(s * P[k][0], 0, P[k][2]) for k in ('U0', 'B1', 'B0')], 3, gap)  # boot
        line(REAR, [(s * .415, 0, .765), (s * .31, 0, .852), (0, 0, .852)], 2, .66)  # plate recess
    gx, gy = grid
    x, z = np.abs((gx - FRONT[0]) / lowpoly.SCALE - 1.05), 1.2 - (gy - FRONT[1]) / lowpoly.SCALE
    bars = lambda lo, hi, step, wide: (z > lo) & (z < hi) & ((z - lo) % step < step * .42) & wide & (gx < REAR[0])
    px[bars(.505, .625, .038, x < .33 + (z - .49) * .9) | bars(.225, .335, .036, x < .445 - (z - .215) * .9)] = .5  # level bars, inside the two grilles only


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    use(P, ARCH, AXLE, (TYRE_R, .20), scale=212, tall=1.44, half=.92, longest=2.42, top=320, ends=716, rim_x=(.886, .8995), low=.24)
    atlas = sheet('cyvicfc_atlas', draw)
    paint = material('Body', 'F2F4F7', .42, image=atlas)
    trim = material('Trim', '23272E', .7, image=atlas)
    glass = material('Glass', '182028', .16)
    rim = material('Wheels', '9AA0A7', .5)
    rubber = material('Tyres', '17191D', .9)
    dark = 'well'
    mech = material('Mechanical', 'FFFFFF', .6, image=atlas)
    number = material('Plate', 'FFFFFF', .5, image=plate_image('STR 4175 R'))
    red, lamp_red = material('Taillights', 'E02A30', .4, glow=.8), material('TaillightHousing', '7A161B', .45)
    white, lamp_dark = material('Headlights', 'E8E4D6', .3, glow=.8), material('HeadlightHousing', '2B2F36', .5)

    root = bpy.data.objects.new('CyvicFC', None)
    bpy.context.collection.objects.link(root)
    parts = []

    def part(name, origin=(0, 0, 0), parent=None):
        parts.append(Part(name, origin, parent))
        return parts[-1]

    body = part('Body'); body.named(BODY, paint)
    fin = [(0, -1.00, 1.362), (0, -1.165, 1.392), (.022, -1.18, 1.325), (-.022, -1.18, 1.325)]  # aerial, at the very back of the roof
    for ids in ((0, 1, 2), (0, 1, 3), (1, 2, 3)): body.face([fin[i] for i in ids], paint, centre=Vector((0, -1.12, 1.345)))
    # Bonnet and boot lid hinge at the glass: turn about X, + to open the bonnet, - to open the boot.
    bonnet = part('Bonnet', (0, V['WB1'].y, V['WB1'].z)); bonnet.named(BONNET, paint); bonnet.lined()
    lid = part('Boot_Lid', (0, V['GB1'].y, V['GB1'].z)); lid.named(BOOT_LID, paint)
    lid.named(LID_LAMP, red)  # the arm of each lamp goes up with the lid
    n = len(lid.faces); lid.lined()
    lid.faces[n:] = [(pts, paint, uvs) for pts, _, uvs in lid.faces[n:]]
    square = lambda y, z, r, lean: [(x * r, y + u * r * lean, z + u * r) for x, u in ((1, .7), (.7, 1), (-.7, 1), (-1, .7), (-1, -.7), (-.7, -1), (.7, -1), (1, -.7))]
    lid.face(square(-2.277, .934, .058, .29), 'steel'); lid.face(square(-2.282, .934, .048, .29), paint)  # blank badge
    front = part('Bumper_Front'); front.named(BUMPER_FRONT, paint); front.named(LOWER_GRILLE, trim)
    lay(front, cast(front), 'front', [(.735 + .046 * math.cos(t), .378 + .046 * math.sin(t)) for t in (math.pi * k / 3 for k in range(6))], 'tank', .010)  # fog lamp
    rear = part('Bumper_Rear'); rear.named(BUMPER_REAR, paint); rear.named(REAR_DARK, trim)
    lay(rear, cast(rear), 'rear', [(.775, .478), (.832, .478), (.840, .388), (.785, .388)], 'red', .007)  # reflectors

    for tag, owner, y, z, lean, s in (('Front', front, 2.254, .418, -.06, 1), ('Rear', lid, -2.314, .738, .16, -1)):
        q = part(f'Plate_{tag}', (0, y, z), owner)  # its texture fills the face, so the game's own plate drawing can replace it
        w, h, c = .26, .0585, Vector((0, y - s * .1, z))
        at = lambda x, up, d: (-x * s, y + s * d + lean * up * h, z + up * h)  # x runs left to right as read
        f = [at(-w, -1, .012), at(w, -1, .012), at(w, 1, .012), at(-w, 1, .012)]
        b = [at(-w, -1, -.05), at(w, -1, -.05), at(w, 1, -.05), at(-w, 1, -.05)]
        q.face(f[::-1] if s > 0 else f, number, centre=c, uvs=[(0, 1), (1, 1), (1, 0), (0, 0)] if s > 0 else [(0, 0), (1, 0), (1, 1), (0, 1)])
        for i in range(4): q.face([f[i], f[(i + 1) % 4], b[(i + 1) % 4], b[i]], 'plastic', centre=Vector((0, y, z)))

    glazing = part('Glass'); glazing.named(GLASS, glass)

    heads = part('Lights_Front'); heads.named(HEADLIGHT, lamp_dark)
    skin = cast(heads)  # reflector next to the grille, projector, amber corner
    lay(heads, skin, 'front', [(.632, .712), (.512, .694), (.500, .622), (.588, .638)], white, .007)
    lay(heads, skin, 'front', [(.722, .733), (.655, .719), (.618, .644), (.775, .676)], white, .007)
    lay(heads, skin, 'front', [(.816, .758), (.748, .744), (.797, .696), (.810, .694)], 'orange', .007)

    grille = part('Trim'); grille.named(GRILLE, trim)
    lay(grille, skin, 'front', [(.828, .797), (.698, .771), (.698, .742), (.818, .764)], 'tank', .012)  # the chrome wing: over the lamp,
    lay(grille, skin, 'front', [(.698, .771), (.420, .735), (.446, .676), (.698, .742)], 'tank', .012)
    skin = cast(grille)
    lay(grille, skin, 'front', [(.405, .733), (.100, .698), (.100, .634), (.440, .678)], 'tank', .012)  # and across the grille
    a = [(x, skin((x, 4, z), (0, -1, 0)).y + .012, z) for x, z in ((.1, .698), (-.1, .698), (-.1, .634), (.1, .634))]
    grille.face(a, 'tank')
    lean = (V['G0'].y - V['HL'].y) / (V['G0'].z - V['HL'].z)
    for r, d, mat in ((.078, .022, 'alloy'), (.058, .027, trim)): grille.face(square(V['HL'].y + (.640 - V['HL'].z) * lean + d, .640, r, lean), mat)  # blank badge
    grille.named(PILLAR, trim)
    skin = cast(glazing)  # broad slanting bar of the rear door's fixed window
    lay(grille, skin, 'side', [(-1.135, 1.024), (-1.045, 1.019), (-.945, 1.245), (-.985, 1.236)], trim, .005)
    for y, z in ((-1.02, .895), (-.075, .828)):  # door handles: a ridge standing off the door
        x = .868
        a, b = (x - .012, y - .12, z), (x - .012, y + .12, z - .006)
        r0, r1 = (x + .028, y - .09, z + .004), (x + .028, y + .09, z - .002)
        up, dn = .030, .026
        for pts in ([(a[0], a[1], a[2] + up), (b[0], b[1], b[2] + up), r1, r0], [(a[0], a[1], a[2] - dn), (b[0], b[1], b[2] - dn), r1, r0],
                    [(a[0], a[1], a[2] + up), (a[0], a[1], a[2] - dn), r0], [(b[0], b[1], b[2] + up), (b[0], b[1], b[2] - dn), r1]):
            both(grille, pts, paint)

    tails = part('Lights_Rear'); tails.named(TAIL_RED, red); tails.named(TAIL_DARK, lamp_red); tails.named(TAIL_CLEAR, 'tank')

    under = part('Underside')
    for a, axle in (('f', AXLE), ('r', -AXLE)):
        for names in lowpoly.WELLS.split('|'):
            if names[0] == a:
                for s in (1, -1): under.face([(V[k].x * s, V[k].y, V[k].z) for k in names.split()], dark, centre=Vector((s * .8, axle, .3)), inward=True)
    for names, owner in zip(FLOOR.split('|'), (front, rear)):  # nose and tail, each one face across the car, leaving with its bumper
        half = [V[k] for k in names.split()]
        owner.face(half + [(-p.x, p.y, p.z) for p in half[:0:-1]], 'floor')
    flat = lambda x, y0, y1, z0, z1: under.face([(-x, y0, z0), (x, y0, z0), (x, y1, z1), (-x, y1, z1)], 'floor')
    flat(.86, V['r7'].y, V['f0'].y, .20, .20)
    flat(.56, V['f0'].y, V['f7'].y, .20, .20)
    flat(.56, V['r0'].y, V['r7'].y, .24, .20)

    detail = part('Underside_Detail'); underside(detail)
    for pts, _, _ in detail.faces:
        for q in pts:
            if q.y < -1.70: q.z += .085; q.y += .06  # silencer and tailpipe, tucked up behind the bumper
    for name, fill in (('Engine_Bay', engine_bay), ('Engine', engine), ('Engine_Hybrid', engine_hybrid)):
        p = part(name); p.move = Vector((0, -.085, -.02)); fill(p)  # the shorter, lower nose
        if name == 'Engine_Bay': p.faces = [f for f in p.faces if not (len(f[0]) == 6 and f[1] == 'steel')]  # no suspension towers: the wings are too narrow
    boot = part('Boot_Bay'); boot_bay(boot)
    boot.faces = [f for f in boot.faces if not {tuple(abs(c) for c in V[k]) for k in ('DE1', 'LT1')} <= {tuple(abs(c) for c in q) for q in f[0]}]
    corner = Vector((.545, -2.12, .88))  # beside the lamps the lining has to face backwards, the way one looks in
    for tri in ((V['DE1'], V['T1'], V['Tb']), (V['DE1'], V['Tb'], corner), (V['Tb'], V['U0'], corner)): both(boot, tri, 'carpet', centre=Vector((0, -1.2, .85)))
    for name, end in (('Behind_Front', 1), ('Behind_Rear', -1)):
        p = part(name); behind(p, end, nose=(1.745, 1.93, .50, .60), tail=(1.745, 2.13, .60, .70))
        for pts, _, _ in p.faces:
            for q in pts:
                if abs(abs(q.y) - 1.745) < 1e-5 and q.z > .55: q.z = .68  # up behind the lamps, so nothing shows through under them
                if end < 0 and .39 < q.z < .53: q.z -= .10  # crash beam, below the boot floor
                if end < 0: q.z = max(q.z, .30)  # clear of the bumper's rising floor
                q.x = max(-.83, min(.83, q.x))

    for tag, s in (('R', 1), ('L', -1)):  # each mirror is its own node, hinged at the door, so it can be knocked off
        m = part(f'Mirror_{tag}', (s * .79, .60, .925))
        # sections from the door outwards: front foot, front top, back top, back foot
        inn = [(.808, .640, .950), (.808, .635, 1.040), (.808, .490, 1.060), (.808, .490, .950)]
        mid = [(.900, .630, .940), (.900, .605, 1.075), (.900, .470, 1.088), (.900, .470, .940)]
        out = [(1.000, .540, .985), (.992, .530, 1.045), (.992, .470, 1.055), (1.000, .470, .980)]
        centre = Vector((s * .87, .56, 1.0))
        f = lambda pts, mat: m.face([(x * s, y, z) for x, y, z in pts], mat, centre=centre)
        for a, b in ((inn, mid), (mid, out)):
            f([a[0], a[1], b[1], b[0]], paint); f([a[1], a[2], b[2], b[1]], paint); f([a[0], a[3], b[3], b[0]], trim)
        f(out, paint); f(inn, trim)
        f([inn[2], mid[2], out[2], out[3], mid[3], inn[3]], glass)
        foot = [(.755, .655, .935), (.755, .530, .935), (.860, .530, .952), (.860, .630, .952)]
        low = [(.830, .640, .855), (.830, .550, .855)]
        f([foot[0], low[0], foot[3]], trim); f([low[0], low[1], foot[2], foot[3]], trim); f([foot[1], low[1], foot[2]], trim)

    for tag, x, y in (('FL', -1, 1), ('FR', 1, 1), ('RL', -1, -1), ('RR', 1, -1)):
        parts.append(wheel(f'Wheel_{tag}', x * TRACK_HALF, y * AXLE, (rubber, rim), 0))
        for k in range(7):  # windows between seven spokes, slanting like a turbine's
            m, out = 2 * math.pi * k / 7, x * (TRACK_HALF + .103)
            parts[-1].face([(out, y * AXLE + r * math.cos(m + a), TYRE_R + r * math.sin(m + a)) for r, a in ((.080, -.06), (.212, -.12), (.212, .38), (.080, .26))], rubber, centre=Vector((0, y * AXLE, TYRE_R)))

    save('CyvicFC', parts, root, mech, HERE)


main()

"""Builds the low-poly Doyoda Nowa and writes nowa.blend and nowa.glb next to this file.

    blender --background --factory-startup --python models/nowa/build_nowa.py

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

# 4.695 m long, 1.695 m wide, 1.825 m tall, 2.85 m between the axles. Measured off the sheet's side view against the wheelbase; its overhangs are drawn
# 12 cm short of the stated length, so they are stretched to it. Its front and rear views are drawn too wide for their height: heights are the side view's.
AXLE, TYRE_R, TRACK_HALF = 1.425, .325, .735


def along(a, b, t): return tuple(p + (q - p) * t for p, q in zip(a, b))


def lamp(x, z): return x, 2.17 + (.485 - x) * .85 + (.965 - z) * .25, z  # the headlamp's face is one flat plane


# ---------------------------------------------------------------- points (right-hand side)
P = {
    # roof, front to back: 0 = centre line, 1 = edge
    'RF0': (0, .540, 1.690), 'RF1': (.595, .500, 1.662), 'RN0': (0, .20, 1.787), 'RN1': (.625, .20, 1.750), 'RM0': (0, -.50, 1.825), 'RM1': (.642, -.50, 1.787),
    'RR0': (0, -1.35, 1.823), 'RR1': (.645, -1.30, 1.785), 'RB0': (0, -1.990, 1.812), 'RB1': (.645, -1.965, 1.775),
    # spoiler lip (SP top, SD bottom) and the top of the rear window under it
    'SP0': (0, -2.240, 1.782), 'SP1': (.675, -2.190, 1.757), 'SD0': (0, -2.225, 1.722), 'SD1': (.688, -2.172, 1.702), 'GT0': (0, -2.150, 1.702), 'GT1': (.612, -2.118, 1.696),
    # windscreen base
    'WB0': (0, 1.535, 1.172), 'WBm': (.42, 1.460, 1.168), 'WB1': (.712, 1.310, 1.150),
    # side window outline: w = bottom, t = top (a/b either side of the door pillar); it steps down from the rear quarter to the sliding door
    'w0': (.782, -2.075, 1.232), 'w1a': (.784, -1.185, 1.222), 'w1b': (.792, -1.045, 1.168), 'w2a': (.803, -.148, 1.120), 'w2b': (.803, -.012, 1.114),
    'w3': (.806, .970, 1.066), 'w4': (.778, 1.272, 1.126),
    't0': (.692, -2.020, 1.702), 't1': (.692, -1.100, 1.706), 't2a': (.690, -.148, 1.706), 't2b': (.690, -.012, 1.704), 't3': (.703, .470, 1.620), 't4': (.735, .800, 1.442),
    # shoulder
    'h1': (.832, -2.090, .970), 'h2': (.842, -1.185, 1.000), 'h3': (.842, -.030, .925), 'h4': (.838, 1.000, .880), 'h5': (.832, 1.560, .880),
    # doors: one flat plane, creased low down
    'd1': (.8475, -.980, .470), 'd3': (.8475, .965, .370), 'l1': (.830, -.985, .240), 'l2': (.830, .985, .240),
    # bonnet
    'HC': (0, 1.85, 1.118), 'HE': (.725, 1.690, 1.082), 'HM0': (0, 2.11, 1.040), 'HM1': (.42, 2.030, 1.035), 'HL': (0, 2.250, .965),
    # headlight outline
    'P1': (.808, 1.667, 1.045), 'P12': lamp(.755, 1.042), 'P13': lamp(.600, 1.005), 'P2': lamp(.485, .965), 'P3': lamp(.465, .755), 'P4': lamp(.720, .830), 'P5': lamp(.790, .885),
    # nose: G top of the lower grille, Q its foot, O and N the slot of the corner lamp, Z the lip
    'G0': (0, 2.270, .745), 'Gm': (.300, 2.252, .745), 'G1': (.530, 2.205, .745), 'Q0': (0, 2.295, .280), 'Qm': (.300, 2.280, .280), 'Q3': (.410, 2.262, .280),
    'O1': (.665, 2.115, .655), 'O2': (.695, 2.170, .300), 'N1': (.795, 2.010, .665), 'N2': (.808, 2.070, .300),
    'Z0': (0, 2.320, .205), 'Z1': (.500, 2.290, .188), 'Z2': (.830, 2.030, .188),
    # tail: lamp outline, foot of the black band, crease, foot of the tailgate
    'LT2': (.668, -2.088, 1.698), 'LB0': (0, -2.300, .985), 'LB1': (.660, -2.262, .985), 'LB2': (.765, -2.205, 1.000), 'LBs': (.803, -2.150, 1.060),
    'K0': (0, -2.328, .620), 'K1': (.685, -2.285, .620), 'K2': (.772, -2.225, .620), 'K3': (.835, -2.120, .628),
    'M0': (0, -2.335, .365), 'M1': (.600, -2.297, .365),
    'E0': (0, -2.375, .320), 'E1': (.640, -2.325, .320), 'E2': (.768, -2.270, .320), 'E3': (.835, -2.150, .330),
    'F0': (0, -2.315, .205), 'F1': (.620, -2.265, .205), 'F2': (.805, -2.110, .200),
}
P['Hm'] = along(P['HL'], P['P2'], .62)
P['GB0'], P['GB1'] = along(P['GT0'], P['LB0'], .84), along(P['GT1'], P['LB1'], .84)
ARCH = [(-.405, .19), (-.395, .420), (-.290, .625), (-.110, .720), (.110, .720), (.290, .625), (.395, .420), (.405, .19)]

BODY = '''RF0 RF1 RN1 RN0|RN0 RN1 RM1 RM0|RM0 RM1 RR1 RR0|RR0 RR1 RB1 RB0
RF1 WB1 w4 t4|RF1 t4 t3|RF1 t3 RN1|RN1 t3 t2b|RN1 t2b RM1|RM1 t2b t2a|RM1 t2a t1 RR1|RR1 t1 t0|RR1 t0 RB1
w1b w2a h3 h2|w2a w2b h3|w2b w3 h4 h3|w3 w4 h4|h2 h3 d1|h3 d3 d1|h3 h4 d3|d1 d3 l2 l1|l1 l2 f0 r7|r6 l1 r7|l2 f1 f0
w0 w1a h2 h1|w1a w1b h2|w0 h1 LBs|LBs h1 K3|h1 r3 r2 K3|h1 r4 r3|h1 h2 r4|h2 r5 r4|h2 d1 r5|r5 d1 l1 r6|LBs K3 K2 LB2|LB2 K2 K1 LB1
h4 f2 d3|d3 f2 f1 l2|h4 h5 f3 f2|h5 f4 f3|w4 h5 h4|w4 P1 h5|P1 P5 h5|P5 f4 h5|P5 f5 f4|WB1 w4 P1 HE|HE P1 P12'''
EAVES = 'RB1 t0 LT2 GT1'  # under the spoiler's ends, over the tail lamps
BONNET = 'WB0 WBm HC|WBm HE HC|WBm WB1 HE|HC HE HM1|HC HM1 HM0|HE P12 HM1|HM1 P12 P13|HM0 HM1 HL|HM1 P2 Hm HL|HM1 P13 P2'
TAILGATE = 'LB0 LB1 K1 K0|K0 K1 M1 M0|RB0 RB1 SP1 SP0'
BAND = 'GB0 GB1 LB1 LB0'
REAR_WINDOW = 'GT0 GT1 GB1 GB0'
BUMPER_FRONT = '''P3 P4 G1|G1 P4 O1|P4 P5 N1 O1|P5 f5 N1|G1 O1 O2 Q3|N1 f5 f6 N2|N2 f6 f7 Z2|O2 N2 Z2 Z1|Q3 O2 Z1|Qm Q3 Z1|Q0 Qm Z1 Z0'''
SLOT = 'O1 N1 N2 O2'
GRILLE = 'G0 Gm Qm Q0|Gm G1 Q3 Qm'
BUMPER_REAR = 'K1 K2 E2 E1|K1 E1 M1|K2 K3 E3 E2|M0 M1 E1 E0|E0 E1 F1 F0|E1 E2 F2 F1|E2 E3 F2|E3 r1 r0 F2|K3 r2 r1 E3'
GLASS = 'RF0 RF1 WBm WB0|RF1 WB1 WBm|w0 w1a t1 t0|w1a w1b t1|w1b w2a t2a t1|w2b t3 t2b|w2b w3 t4 t3|w3 w4 t4'
PILLAR = 'w2a w2b t2b t2a'
NOSE = 'HL Hm Gm G0|Hm P2 P3 Gm|Gm P3 G1'
HEADLIGHT = 'P1 P12 P5|P12 P13 P2 P3 P4 P5'
TAILLIGHT = 'GT1 LT2 LB2 LB1 GB1|LT2 t0 w0|LT2 w0 LBs LB2'
FLOOR = 'Z0 Z1 Z2 f7|F0 F1 F2 r0'
BLANK = [(.985, .985)] * 4  # a white corner of the sheet, for paint above what the rear view holds


def draw(px, line, grid):
    SIDE, TOP, FRONT, REAR = views()
    gap = .42
    side = lambda *yz: [(0, y, z) for y, z in yz]
    line(SIDE, side((-1.185, 1.23), (-1.21, .97), (-1.185, .77), (-1.06, .60), (-.975, .355), (-.955, .245), (.930, .245), (.963, .43), (.988, .72), (.972, 1.066)), 1.8, gap)  # doors
    line(SIDE, side((-.045, 1.12), (-.045, .245)), 1.8, gap)
    line(SIDE, side((1.90, .845), (1.71, .635)), 1.8, .5)  # top of the front bumper
    for s in (1, -1):
        line(TOP, [(s * P[k][0], P[k][1], 0) for k in ('WB1', 'HE', 'P12', 'P13', 'P2')], 3, .45)  # bonnet: the line straddles the real edge
        line(TOP, [(s * .555, .50, 0), (s * .590, .10, 0), (s * .595, -1.96, 0)], 2, .45)  # roof seams and ribs
        for x in (.16, .38): line(TOP, [(s * x, -.10, 0), (s * x, -1.85, 0)], 2, .80)
        line(REAR, [(s * P[k][0], 0, P[k][2]) for k in ('LB1', 'K1', 'M1', 'M0')], 3, gap)
        line(REAR, [(0, 0, .705), (s * .30, 0, .705), (s * .355, 0, .985)], 2.5, .66)  # the recess for the plate


def cabin(p):
    """What the open tailgate shows: the load floor, the backs of the rear seats, and the trim up both sides to the roof."""
    rb0, rb1, gt1, gb1, lb1, k1, m1, m0 = (tuple(V[k]) for k in ('RB0', 'RB1', 'GT1', 'GB1', 'LB1', 'K1', 'M1', 'M0'))
    top, bar, sill, waist = (.60, -1.30, 1.70), (.55, -1.22, .56), (.55, -2.235, .56), (.63, -2.08, 1.05)
    mid = Vector((0, -1.8, 1.1))
    tub(p, [(rb0, rb1, top, (0, -1.30, 1.74)), (rb1, waist, bar, top), (rb1, gt1, waist), (gt1, gb1, waist), (gb1, lb1, waist), (lb1, k1, waist), (k1, sill, waist), (k1, m1, sill), (waist, sill, bar)], 'carpet', mid)
    tub(p, [(m1, sill, (0, -2.27, .56), m0)], 'plastic', Vector((0, -2.9, 1.5)))  # the sill, which faces backwards
    p.face([bar, sill, (0, -2.27, .56), (-.55, -2.235, .56), (-.55, -1.22, .56)], 'bay', centre=mid, inward=True)
    p.face([(-.55, -1.22, .56), bar, top, (0, -1.30, 1.74), (-.60, -1.30, 1.70)], 'carpet', centre=mid, inward=True)
    for x in (-.28, .28):  # rear seats
        p.box((x - .24, x + .24), (-1.46, -1.25), (.56, 1.16), 'cover', (.96, .7), 'bf')
        p.box((x - .11, x + .11), (-1.43, -1.32), (1.18, 1.36), 'cover', (.9, .7), 'bf')
    p.box((-.42, .42), (-2.05, -1.65), (.556, .566), 'plastic', skip='b')  # the hatch over the repair kit


def reshape(p, change):
    """Moves the corners of a shared part: change(q) alters each one in place. Corners are separate per face, so a rule must depend on the place alone."""
    for pts, _, _ in p.faces:
        for q in pts: change(q)


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    use(P, ARCH, AXLE, (TYRE_R, .185), scale=205, middle=.80, tall=1.86, half=.86, longest=2.40, top=394, ends=752, rim_x=(.832, .845), low=.20)
    atlas = sheet('nowa_atlas', draw)
    paint = material('Body', 'F2F4F7', .42, image=atlas)
    trim = material('Trim', '24282D', .7, image=atlas)
    glass = material('Glass', '171D25', .16)
    rim = material('Wheels', '8A8F97', .5)
    rubber = material('Tyres', '17191D', .9)
    mech = material('Mechanical', 'FFFFFF', .6, image=atlas)
    number = material('Plate', 'FFFFFF', .5, image=plate_image('STR 4175 R'))
    red, lamp_red = material('Taillights', 'E53935', .4, glow=.8), material('TaillightHousing', '8E1A1E', .45)
    white, lamp_dark = material('Headlights', 'E8EDEF', .3, glow=.8), material('HeadlightHousing', '24282D', .5)

    root = bpy.data.objects.new('Nowa', None)
    bpy.context.collection.objects.link(root)
    parts = []

    def part(name, origin=(0, 0, 0), parent=None):
        parts.append(Part(name, origin, parent))
        return parts[-1]

    body = part('Body'); body.named(BODY, paint); body.named(EAVES, paint, uvs=BLANK)
    bonnet = part('Bonnet', (0, V['WB1'].y, V['WB1'].z)); bonnet.named(BONNET, paint)
    # The tailgate hinges at the back of the roof and takes the rear window with it: turn about X, - to open.
    lid = part('Boot_Lid', (0, V['RB1'].y, V['RB1'].z)); lid.named(TAILGATE, paint); lid.named(BAND, trim); lid.named(REAR_WINDOW, glass)
    lid.named('SP0 SP1 SD1 SD0', paint, uvs=BLANK); both(lid, [V[k] for k in ('RB1', 'SP1', 'SD1', 'GT1')], paint, centre=Vector((0, -2.1, 1.80)), uvs=BLANK); lid.named('SD0 SD1 GT1 GT0', trim, centre=Vector((0, -2.1, 1.9)))
    front = part('Bumper_Front'); front.named(BUMPER_FRONT, paint); front.named(GRILLE + '|' + SLOT, trim)
    rear = part('Bumper_Rear'); rear.named(BUMPER_REAR, paint)
    nose = part('Trim'); nose.named(NOSE + '|' + PILLAR, trim)
    heads = part('Lights_Front'); heads.named(HEADLIGHT, lamp_dark)
    tails = part('Lights_Rear'); tails.named(TAILLIGHT, lamp_red)
    glazing = part('Glass'); glazing.named(GLASS, glass)
    skin = cast(*parts)
    bonnet.lined(); lid.lined()

    # Black bars between the side windows, and the rail the sliding door runs in.
    lay(nose, skin, 'side', [(-1.175, 1.214), (-1.050, 1.166), (-1.050, 1.704), (-1.175, 1.704)], trim, .005)
    lay(nose, skin, 'side', [(.795, 1.078), (.865, 1.075), (.865, 1.388), (.795, 1.432)], trim, .006)
    for y0, y1 in ((-2.060, -1.800), (-1.800, -1.500), (-1.500, -1.215)): lay(nose, skin, 'side', [(y0, 1.093), (y0, 1.069), (y1, 1.069), (y1, 1.093)], trim, .007)  # in pieces, because the panel is bent

    # Grille: a bright line under the bonnet, a bright bar from lamp to lamp, and two deep slats in the bumper, each leaning out at its foot.
    lay(nose, skin, 'front', [(0, .960), (.300, .960), (.300, .938), (0, .938)], 'alloy', .010); lay(nose, skin, 'front', [(.300, .960), (.480, .957), (.478, .936), (.300, .938)], 'alloy', .010)
    for owner, z1, z0, x1, x0 in ((nose, .858, .768, .472, .462), (front, .694, .580, .455, .425), (front, .512, .385, .408, .378)):
        at = lambda x, z, out: skin((x, 4, z), (0, -1, 0)) + Vector((0, out, 0))
        a, b, c, d, e, f = at(0, z1, .008), at(.30, z1, .008), at(x1, z1, .008), at(0, z0, .024), at(.30, z0, .024), at(x0, z0, .024)
        i, j, k = at(0, z0, -.002), at(.30, z0, -.002), at(x0, z0, -.002)
        both(owner, [a, b, e, d], 'alloy'); both(owner, [b, c, f, e], 'alloy')
        for under in ([d, e, j, i], [e, f, k, j]): both(owner, under, 'iron', centre=Vector((0, 2.1, z0 + .5)))
        both(owner, [c, f, k], 'iron')
    q = skin((0, 4, .905), (0, -1, 0)).y
    nose.face(oval(0, q + .020, .905, .092, .056, 10, -.12), rim, centre=Vector((0, 1.5, .90)))

    # The corner lamps low in their black slots.
    lay(front, skin, 'front', [(.745 + .030 * math.cos(t), .362 + .036 * math.sin(t)) for t in (math.pi * k / 3 for k in range(6))], 'tank', .006)

    # Headlamps: a bright line along the top, down the outer end and back along the foot, round two reflectors.
    out = [(.497, .950), (.600, .986), (.738, 1.018), (.764, .905), (.708, .853), (.480, .785)]
    inn = [(.502, .920), (.605, .953), (.702, .976), (.722, .917), (.690, .888), (.484, .825)]
    for i in range(5): lay(heads, skin, 'front', [out[i], out[i + 1], inn[i + 1], inn[i]], white, .007)
    for block in ([(.680, .950), (.608, .930), (.604, .880), (.680, .902)], [(.592, .925), (.520, .902), (.516, .853), (.590, .876)]): lay(heads, skin, 'front', block, 'steel', .007)

    # Tail lamps: one tall bar that wraps the corner, split near its foot. u runs from the tailgate (0) round the corner (1) to the side (2).
    way = Vector((.6, -.8, 0))
    def tail(*uv):
        pts = []
        for u, v in uv:
            a, b = ('GT1', 'LB1') if u < 1 else ('LT2', 'LB2'), ('LT2', 'LB2') if u < 1 else ('t0', 'LBs')
            q = Vector(along(along(V[a[0]], V[a[1]], v), along(V[b[0]], V[b[1]], v), u % 1))
            pts.append(skin(q + way * .5, -way) + way * .010)
        both(tails, pts, red)
    for v0, v1, u0, u1 in ((.03, .72, 1.62, 1.50), (.745, .955, 1.48, 1.25)):
        tail((.20, v0), (1, v0), (1, v1), (.20, v1)); tail((1, v0), (u0, v0), (u1, v1), (1, v1))

    # Back: a bright bar with a blank oval on the black band, and an upright reflector either side of the tailgate.
    lay(lid, skin, 'rear', [(0, 1.082), (.640, 1.082), (.646, 1.020), (0, 1.020)], 'alloy', .006)
    q = skin((0, -4, 1.052), (0, 1, 0)).y
    lid.face(oval(0, q - .014, 1.052, .088, .046, 10, .2), rim, centre=Vector((0, -1.5, 1.052)))
    lay(rear, skin, 'rear', [(.712, .550), (.757, .550), (.757, .360), (.712, .360)], lamp_red)

    for tag, owner, y, z, lean, s in (('Front', front, 2.314, .447, -.003, 1), ('Rear', lid, -2.324, .845, -.004, -1)):
        q = part(f'Plate_{tag}', (0, y, z), owner)  # its texture fills the face, so the game's own plate drawing can replace it
        w, h, c = .26, .0585, Vector((0, y - s * .1, z))
        at = lambda x, up, d: (-x * s, y + s * d + lean * up, z + up * h)  # x runs left to right as read
        f = [at(-w, -1, .012), at(w, -1, .012), at(w, 1, .012), at(-w, 1, .012)]
        b = [at(-w, -1, -.03), at(w, -1, -.03), at(w, 1, -.03), at(-w, 1, -.03)]
        q.face(f[::-1] if s > 0 else f, number, centre=c, uvs=[(0, 1), (1, 1), (1, 0), (0, 0)] if s > 0 else [(0, 0), (1, 0), (1, 1), (0, 1)])
        for i in range(4): q.face([f[i], f[(i + 1) % 4], b[(i + 1) % 4], b[i]], 'plastic', centre=Vector((0, y, z)))

    for y, z in ((-.195, .990), (.105, .975)):  # door handles, back to back either side of the door gap
        x = skin((3, y, z), (-1, 0, 0)).x
        a, b, r0, r1 = (x - .006, y - .12, z), (x - .006, y + .12, z), (x + .024, y - .09, z), (x + .024, y + .09, z)
        up = .026
        for pts in ([(a[0], a[1], z + up), (b[0], b[1], z + up), r1, r0], [(a[0] + .003, a[1], z - up), (b[0] + .003, b[1], z - up), r1, r0],
                    [(a[0], a[1], z + up), (a[0] + .003, a[1], z - up), r0], [(b[0], b[1], z + up), (b[0] + .003, b[1], z - up), r1]):
            both(nose, pts, paint)

    foot, tip = [(.026, -1.80, 1.810), (.026, -1.95, 1.806)], [(0, -1.90, 1.858), (0, -1.945, 1.854)]  # a small aerial at the very back of the roof
    c, front_foot = Vector((0, -1.88, 1.80)), (0, -1.76, 1.812)
    both(body, [front_foot, foot[0], tip[0]], paint, centre=c); both(body, [foot[0], foot[1], tip[1], tip[0]], paint, centre=c)
    body.face([foot[1], tip[1], (-.026, -1.95, 1.806)], paint, centre=c)

    under = part('Underside')
    for a, axle in (('f', AXLE), ('r', -AXLE)):
        for names in lowpoly.WELLS.split('|'):
            if names[0] == a:
                for s in (1, -1): under.face([(V[k].x * s, V[k].y, V[k].z) for k in names.split()], 'well', centre=Vector((s * .8, axle, .30)), inward=True)
    for names, owner in zip(FLOOR.split('|'), (front, rear)):  # nose and tail, each one face across the car, leaving with its bumper
        half = [V[k] for k in names.split()]
        owner.face(half + [(-p.x, p.y, p.z) for p in half[:0:-1]], 'floor')
    flat = lambda x, y0, y1, z0=.19: under.face([(-x, y0, z0), (x, y0, z0), (x, y1, .19), (-x, y1, .19)], 'floor')
    flat(.832, V['r7'].y, V['f0'].y); flat(.56, V['f0'].y, V['f7'].y); flat(.56, V['r0'].y, V['r7'].y, .20)

    detail = part('Underside_Detail'); lowpoly.underside(detail)
    def tuck(q):  # flatter, so nothing hangs in sight below the sills, and the silencer and tailpipe drawn in behind the bumper
        q.z = .188 - (.20 - q.z) * .4
        if q.y < -1.70: q.y, q.z = -1.70 + (q.y + 1.70) * .75, q.z + .012
    reshape(detail, tuck)

    # The shared engine and bay, moved up into the tall nose. The bay's rim follows the lamp's top edge.
    V['HM1'] = V['P12']
    bay, motor, inverter = part('Engine_Bay'), part('Engine'), part('Engine_Hybrid')
    for p, make in ((bay, lowpoly.engine_bay), (motor, lowpoly.engine), (inverter, lowpoly.engine_hybrid)): p.move = Vector((0, .07, .14)); make(p)
    bay.move = Vector()
    bay.faces = [f for f in bay.faces if not (len(f[0]) == 6 and f[1] == 'steel')]  # the suspension towers would cut through this lining
    tub(bay, [[V[k] - Vector((0, .004, 0)) for k in ('P12', 'P13', 'P2')]], 'bay', Vector((0, 1.7, .7)))
    cabin(part('Boot_Bay'))

    back, tail_end = part('Behind_Front'), part('Behind_Rear')
    lowpoly.behind(back, 1, nose=(1.845, 2.130, .50, .76)); lowpoly.behind(tail_end, -1, tail=(1.845, 2.115, .55, .55))
    def fit_front(q):
        q.x, q.z = max(-.80, min(.80, q.x)), max(.215, q.z)
        if q.y < 1.85 and q.z > .6: q.z = .84 if abs(q.x) < .7 else .80  # up behind the lamps
        if q.y > 2.13:  # the crash beam, short enough for the round nose
            q.y = 2.13 + (q.y - 2.13) * .7
            if abs(q.x) > .5: q.x = math.copysign(.44, q.x)
    def fit_rear(q): q.x, q.z = max(-.80, min(.80, q.x)), max(.215, q.z)
    reshape(back, fit_front); reshape(tail_end, fit_rear)

    for tag, s in (('R', 1), ('L', -1)):  # the game puts its own mirrors, with a picture in them, where these are
        up = Vector((s * -.030, .065, .215))
        m = part(f'Mirror_{tag}', Vector((s * .82, .74, .95)) + up); m.move = up
        inn = [(.845, .79, .950), (.845, .79, 1.040), (.845, .65, 1.055), (.845, .65, .950)]
        mid = [(.930, .78, .940), (.930, .76, 1.075), (.930, .63, 1.090), (.930, .63, .940)]
        out = [(1.030, .70, .975), (1.025, .69, 1.035), (1.025, .63, 1.045), (1.030, .63, .970)]
        inn, mid, out = ([(.845 + (x - .845) * 1.2, .71 + (y - .71) * 1.3, .95 + (z - .95) * 1.2) for x, y, z in ring] for ring in (inn, mid, out))
        centre = Vector((s * .92, .71, 1.0))
        f = lambda pts, mat: m.face([(x * s, y, z) for x, y, z in pts], mat, centre=centre)
        for a, b in ((inn, mid), (mid, out)):
            f([a[0], a[1], b[1], b[0]], paint); f([a[1], a[2], b[2], b[1]], paint); f([a[0], a[3], b[3], b[0]], trim)
        f(out, paint); f(inn, trim)
        f([inn[2], mid[2], out[2], out[3], mid[3], inn[3]], glass)
        foot = [(.820, .78, .925), (.820, .67, .925), (.90, .67, .955), (.90, .78, .955)]
        low = [(.846, .77, .830), (.846, .69, .830)]
        f([foot[0], low[0], foot[3]], trim); f([low[0], low[1], foot[2], foot[3]], trim); f([foot[1], low[1], foot[2]], trim)

    for tag, x, y in (('FL', -1, 1), ('FR', 1, 1), ('RL', -1, -1), ('RR', 1, -1)):
        parts.append(wheel(f'Wheel_{tag}', x * TRACK_HALF, y * AXLE, (rubber, rim), 8))

    save('Nowa', parts, root, mech, HERE)


main()
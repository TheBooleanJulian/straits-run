"""Builds the low-poly Cyvic saloon and writes cyvic.blend and cyvic.glb next to this file.

    blender --background --factory-startup --python models/cyvic/build_cyvic.py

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

# 4.525 m long, 1.755 m wide, 1.435 m tall, 2.67 m between the axles. Measured off the sheet's side view against the wheelbase; its overhangs are drawn
# 8% short of the stated length, so they are stretched to it.
AXLE, TYRE_R, TRACK_HALF = 1.335, .316, .755


def along(a, b, t): return tuple(p + (q - p) * t for p, q in zip(a, b))


# ---------------------------------------------------------------- points (right-hand side)
P = {
    # roof, front to back: 0 = centre line, 1 = edge
    'RF0': (0, .42, 1.345), 'RF1': (.515, .36, 1.325), 'RN0': (0, .08, 1.408), 'RN1': (.540, .06, 1.380), 'RM0': (0, -.35, 1.435), 'RM1': (.550, -.35, 1.406),
    'RR0': (0, -.82, 1.416), 'RR1': (.550, -.80, 1.388), 'RB0': (0, -1.14, 1.352), 'RB1': (.545, -1.10, 1.335),
    # windscreen base and rear screen base
    'WB0': (0, 1.27, .972), 'WBm': (.42, 1.20, .967), 'WB1': (.695, 1.05, .950), 'GB0': (0, -1.78, 1.100), 'GB1': (.615, -1.70, 1.088),
    # side window outline: w = bottom, t = top (a/b either side of the door pillar)
    'wc': (.690, -1.325, 1.130), 'w0': (.738, -1.25, 1.010), 'w2a': (.772, -.300, .960), 'w2b': (.775, -.215, .955), 'w3': (.778, 1.12, .869),
    't0': (.638, -1.03, 1.285), 't1r': (.612, -.80, 1.342), 't1a': (.604, -.335, 1.360), 't1b': (.604, -.245, 1.360), 't2': (.606, .13, 1.328), 't3': (.640, .47, 1.220), 't4': (.704, .86, 1.045),
    # shoulder crease, ending at the tip of the tail lamp
    'h1': (.836, -1.863, .922), 'h2': (.858, -1.26, .905), 'h3': (.866, -.22, .828), 'h4': (.860, 1.06, .745),
    # doors
    'd1': (.872, -.92, .590), 'd2': (.873, -.22, .565), 'd3': (.871, .90, .545), 'l1': (.850, -.87, .430), 'l2': (.852, .87, .350),
    # bonnet
    'HC': (0, 1.61, .922), 'HE': (.705, 1.50, .862), 'HM0': (0, 1.88, .845), 'HM1': (.54, 1.85, .808), 'HL': (0, 2.135, .698),
    # headlight outline
    'P1': (.832, 1.639, .775), 'P12': (.672, 1.925, .738), 'P2': (.476, 2.075, .678), 'P3': (.43, 2.135, .550), 'P4': (.795, 1.86, .648),
    # nose: grille foot, lower grille Q, fog lamp pocket N, lip Z
    'G0': (0, 2.205, .480), 'Gm': (.288, 2.180, .480), 'Q0': (0, 2.221, .352), 'Q1': (.357, 2.190, .350), 'Q2': (.430, 2.165, .245), 'Q3': (0, 2.214, .245),
    'A': (.812, 1.945, .500), 'Nt': (.812, 1.940, .385), 'Ni': (.465, 2.160, .345), 'Nj': (.560, 2.115, .262), 'Nb': (.808, 1.940, .272),
    'Z0': (0, 2.208, .200), 'Z1': (.58, 2.110, .200), 'Z2': (.800, 1.930, .200),
    # tail: boot lip, lamp outline, bumper crease, bumper foot
    'DE0': (0, -2.215, 1.052), 'DE1': (.600, -2.140, 1.045), 'LT0': (0, -2.224, .915), 'LT1': (.573, -2.155, 1.000), 'LT2': (.745, -2.095, .985),
    'LB0': (0, -2.245, .720), 'LB1': (.457, -2.215, .700), 'LB2': (.795, -2.135, .770), 'BT': (.864, -1.86, .690),
    'B0': (0, -2.255, .640), 'B1': (.367, -2.235, .640),  # foot of the boot lid
    'C0': (0, -2.303, .605), 'C1': (.60, -2.255, .605), 'C2': (.825, -2.130, .605), 'C3': (.872, -1.76, .590),
    'E0': (0, -2.298, .385), 'E1': (.62, -2.255, .385), 'E2': (.832, -2.115, .360),
    'F0': (0, -2.235, .255), 'F1': (.58, -2.200, .250), 'F2': (.815, -2.060, .245),
}
P['wq'] = along(P['w2b'], P['w3'], .60)
P['Lk'], P['Lm'] = along(P['LT1'], P['LB1'], .30), along(P['LT1'], P['LB1'], .63)  # the clear part of the tail lamp, inner edge
P['Uk'], P['Um'] = along(P['LT2'], P['LB2'], .32), along(P['LT2'], P['LB2'], .68)  # and outer edge
ARCH = [(-.368, .20), (-.358, .40), (-.25, .585), (-.092, .672), (.092, .672), (.25, .585), (.358, .40), (.368, .20)]

BODY = '''RF0 RF1 RN1 RN0|RN0 RN1 RM1 RM0|RM0 RM1 RR1 RR0|RR0 RR1 RB1 RB0
RN1 t2 t1b RM1|RF1 t3 t2 RN1|RF1 WB1 t4 t3|WB1 w3 t4|RM1 t1b t1a|RM1 t1a t1r RR1|RR1 t1r t0 RB1|RB1 t0 wc GB1
GB1 wc w0 h2|GB1 h2 h1|GB1 h1 LT2 DE1|DE1 LT2 LT1
w0 w2a h3 h2|w2a w2b h3|w2b wq w3 h4 h3|WB1 h4 w3
h2 h3 d2 d1|h3 h4 d3 d2|d1 d2 l1|d2 l2 l1|d2 d3 l2|l1 l2 f0 r7
h2 d1 r5|r5 d1 l1 r6|r6 l1 r7|h2 r5 r4|h2 r4 r3 h1|h1 r3 BT|h1 BT LB2|BT r3 r2|BT r2 C3|C3 r2 r1
h4 f2 d3|h4 f3 f2|h4 P1 f4 f3|P1 f5 f4|d3 f2 f1 l2|l2 f1 f0
HE P12 HM1|HM1 P12 P2|WB1 h4 P1 HE|HE P1 P12'''
BONNET = 'WB0 WBm HC|WBm HE HC|WBm WB1 HE|HC HE HM1 HM0|HM0 HM1 P2 HL'
BOOT_LID = 'GB0 GB1 DE1 DE0|DE0 DE1 LT1|DE0 LT1 Lk LT0|LT0 Lk Lm LB1|LT0 LB1 LB0|LB0 LB1 B1 B0'
BUMPER_FRONT = 'Gm G0 Q0 Q1|P3 Gm Q1 Ni|P3 A P4|P3 Ni Nt A|Q1 Ni Nj Q2|Q3 Q2 Z1 Z0|Q2 Nj Z1|Nj Nb Z2 Z1|Nb f7 Z2|P1 P4 f5|P4 A f6 f5|A Nt f6|Nt Nb f7 f6'
BUMPER_REAR = 'LB1 C1 B1|B0 B1 C1 C0|LB1 LB2 C2 C1|LB2 BT C3 C2|C0 C1 E1 E0|C1 C2 E2 E1|C2 C3 r1 E2|E2 r1 r0 F2|E0 E1 F1 F0|E1 E2 F2 F1'
GLASS = 'RF0 RF1 WBm WB0|RF1 WB1 WBm|RB0 RB1 GB1 GB0|w0 wc t0|w2a w0 t0 t1r t1a|wq w3 t4|wq t4 t3|w2b wq t3 t2 t1b'
PILLAR = 'w2a w2b t1b t1a'
GRILLE = 'P2 HL G0 Gm|P2 Gm P3'
LOWER_GRILLE = 'Q0 Q1 Q2 Q3|Nt Nb Nj Ni'  # and the fog lamp pockets: they come away with the bumper
HEADLIGHT = 'P1 P12 P4|P2 P3 P4|P2 P4 P12'
TAIL_RED = 'LT1 LT2 Uk Lk|Lm Um LB2 LB1|LT2 h1 Uk|Uk h1 Um|Um h1 LB2'
TAIL_CLEAR = 'Lk Uk Um Lm'
FLOOR = 'Z0 Z1 Z2 f7|F0 F1 F2 r0'


def draw(px, line, grid):
    SIDE, TOP, FRONT, REAR = views()
    gap = .42
    side = lambda *yz: [(0, y, z) for y, z in yz]
    line(SIDE, side((-1.25, 1.0), (-1.19, .74), (-1.01, .59), (-.92, .36), (-.81, .265), (.86, .25), (.89, .30), (.90, .84)), 1.8, gap)  # doors
    line(SIDE, side((-.255, .95), (-.215, .80), (-.215, .26)), 1.8, gap)
    line(SIDE, side((1.79, .65), (1.60, .595)), 1.8, .5)  # tops of the bumpers
    line(SIDE, side((-2.14, .768), (-2.03, .715), (-1.60, .605)), 1.8, .5)
    for s in (1, -1):
        line(TOP, [(s * P[k][0], P[k][1], 0) for k in ('WB1', 'HE', 'HM1', 'P2')], 3, .45)  # bonnet: the line straddles the real edge
        line(TOP, [(s * P[k][0], P[k][1], 0) for k in ('GB1', 'DE1')], 3, .45)
        line(REAR, [(s * P[k][0], 0, P[k][2]) for k in ('LT1', 'LB1', 'B1', 'B0')], 3, gap)  # boot
        line(REAR, [(0, 0, .912), (s * .53, 0, .912)], 2.5, .45)
        line(REAR, [(s * .335, 0, .905), (s * .30, 0, .69), (0, 0, .69)], 2, .72)  # plate recess
    # honeycomb: dark cells between lighter ribs, inside the two grilles only
    gx, gy = grid
    x, z = np.abs((gx - FRONT[0]) / lowpoly.SCALE - 1.05), 1.2 - (gy - FRONT[1]) / lowpoly.SCALE
    wide, high = .075, .046  # one cell
    near = lambda ox, oz: (((x - ox + wide / 2) % wide - wide / 2) / wide, ((z - oz + high / 2) % high - high / 2) / high)
    hexagon = lambda u, v: np.maximum(np.abs(v), np.abs(u) * 1.1 + np.abs(v) * .5) < .40
    cells = hexagon(*near(0, 0)) | hexagon(*near(wide / 2, high / 2))
    within = lambda lo, hi, foot, slope: (z > lo) & (z < hi) & (x < foot + (z - lo) * slope)
    px[cells & (within(.488, .69, .28, 1.0) & (x < .455) | within(.252, .345, .415, -.60))] = .30


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    use(P, ARCH, AXLE, (TYRE_R, .20), rim_x=(.846, .874), low=.24)
    atlas = sheet('cyvic_atlas', draw)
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

    root = bpy.data.objects.new('Cyvic', None)
    bpy.context.collection.objects.link(root)
    parts = []

    def part(name, origin=(0, 0, 0), parent=None):
        parts.append(Part(name, origin, parent))
        return parts[-1]

    part('Body').named(BODY, paint)
    # Bonnet and boot lid hinge at the glass: turn about X, + to open the bonnet, - to open the boot.
    bonnet = part('Bonnet', (0, V['WB1'].y, V['WB1'].z)); bonnet.named(BONNET, paint); bonnet.lined()
    lid = part('Boot_Lid', (0, V['GB1'].y, V['GB1'].z)); lid.named(BOOT_LID, paint); lid.lined()
    square = lambda y, z, r, lean: [(x * r, y + u * r * lean, z + u * r) for x, u in ((1, .7), (.7, 1), (-.7, 1), (-1, .7), (-1, -.7), (-.7, -1), (.7, -1), (1, -.7))]
    lid.face(square(-2.226, .980, .052, 0), rim); lid.face(square(-2.230, .980, .042, 0), paint)  # blank badge
    front = part('Bumper_Front'); front.named(BUMPER_FRONT, paint); front.named(LOWER_GRILLE, trim)
    skin = cast(front)
    lay(front, skin, 'front', [(.695 + .048 * math.cos(t), .322 + .044 * math.sin(t)) for t in (math.pi * k / 3 for k in range(6))], 'tank')  # fog lamp
    rear = part('Bumper_Rear'); rear.named(BUMPER_REAR, paint)
    skin = cast(rear)  # reflectors, in two pieces because the bumper bends under them
    lay(rear, skin, 'rear', [(.525, .366), (.614, .366), (.602, .318), (.565, .318)], lamp_red, .007)
    lay(rear, skin, 'rear', [(.614, .366), (.735, .360), (.755, .318), (.602, .318)], lamp_red, .007)

    for tag, owner, y, z, lean, s in (('Front', front, 2.222, .345, .001, 1), ('Rear', lid, -2.232, .800, .012, -1)):
        q = part(f'Plate_{tag}', (0, y, z), owner)  # its texture fills the face, so the game's own plate drawing can replace it
        w, h, c = .26, .0585, Vector((0, y - s * .1, z))
        at = lambda x, up, d: (-x * s, y + s * d + lean * up, z + up * h)  # x runs left to right as read
        f = [at(-w, -1, .012), at(w, -1, .012), at(w, 1, .012), at(-w, 1, .012)]
        b = [at(-w, -1, -.03), at(w, -1, -.03), at(w, 1, -.03), at(-w, 1, -.03)]
        q.face(f[::-1] if s > 0 else f, number, centre=c, uvs=[(0, 1), (1, 1), (1, 0), (0, 0)] if s > 0 else [(0, 0), (1, 0), (1, 1), (0, 1)])
        for i in range(4): q.face([f[i], f[(i + 1) % 4], b[(i + 1) % 4], b[i]], 'plastic', centre=Vector((0, y, z)))

    glazing = part('Glass'); glazing.named(GLASS, glass)

    grille = part('Trim'); grille.named(GRILLE, trim)
    skin = cast(grille)
    lay(grille, skin, 'front', [(.448, .664), (.30, .640), (.30, .614), (.440, .642)], 'tank', .006)  # bright wing above the honeycomb
    lay(grille, skin, 'front', [(.30, .640), (.05, .644), (.05, .618), (.30, .614)], 'tank', .006)
    grille.face(square(2.183, .592, .078, -.32), 'alloy'); grille.face(square(2.188, .592, .062, -.32), trim)  # blank badge
    grille.named(PILLAR, trim)
    skin = cast(glazing)  # bars of the fixed quarter windows, front and rear
    lay(grille, skin, 'side', [(.555, .912), (.600, .909), (.600, 1.155), (.555, 1.175)], trim, .005)
    lay(grille, skin, 'side', [(-1.045, 1.004), (-1.010, 1.002), (-1.000, 1.285), (-1.030, 1.278)], trim, .005)
    for y, z in ((-1.03, .884), (-.03, .822)):  # door handles: a ridge standing off the door
        x = .862
        a, b = (x - .012, y - .12, z), (x - .012, y + .12, z - .008)
        r0, r1 = (x + .022, y - .09, z + .004), (x + .022, y + .09, z - .004)
        up, dn = .030, .026
        for pts in ([(a[0], a[1], a[2] + up), (b[0], b[1], b[2] + up), r1, r0], [(a[0], a[1], a[2] - dn), (b[0], b[1], b[2] - dn), r1, r0],
                    [(a[0], a[1], a[2] + up), (a[0], a[1], a[2] - dn), r0], [(b[0], b[1], b[2] + up), (b[0], b[1], b[2] - dn), r1]):
            both(grille, pts, paint)

    heads = part('Lights_Front'); heads.named(HEADLIGHT, lamp_dark)
    both(heads, on('P2 P3 P4', (.90, .03, .07), (.07, .88, .05), (.04, .56, .40), (.56, .02, .42)), white)  # slanting reflector next to the grille
    both(heads, on('P2 P4 P12', (.44, .53, .03), (.04, .93, .03), (.03, .42, .55), (.30, .04, .66)), white)
    both(heads, on('P1 P12 P4', (.84, .08, .08), (.42, .53, .05), (.42, .05, .53)), 'orange')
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

    underside(part('Underside_Detail'))
    for name, fill in (('Engine_Bay', engine_bay), ('Engine', engine), ('Engine_Hybrid', engine_hybrid)):
        p = part(name); p.move = Vector((0, -.115, -.03)); fill(p)  # a shorter, lower nose than the Aldis
    boot_bay(part('Boot_Bay'))
    for name, end in (('Behind_Front', 1), ('Behind_Rear', -1)):
        p = part(name); behind(p, end, nose=(1.725, 1.97, .50, .60), tail=(1.725, 2.12, .60, .70))
        for pts, _, _ in p.faces:
            for q in pts:
                if abs(abs(q.y) - 1.725) < 1e-5 and q.z > .55: q.z = .69  # up behind the lamps, so nothing shows through under them
                q.x = max(-.82, min(.82, q.x))

    for tag, s in (('R', 1), ('L', -1)):  # each mirror is its own node, hinged at the door, so it can be knocked off
        m = part(f'Mirror_{tag}', (s * .78, .68, .91))
        # sections from the door outwards: front foot, front top, back top, back foot
        shift = lambda pts: [(x - .035, y - .065, z - .015) for x, y, z in pts]
        inn = shift([(.845, .79, .950), (.845, .79, 1.040), (.845, .65, 1.055), (.845, .65, .950)])
        mid = shift([(.930, .78, .940), (.930, .76, 1.075), (.930, .63, 1.090), (.930, .63, .940)])
        out = shift([(1.030, .70, .975), (1.025, .69, 1.035), (1.025, .63, 1.045), (1.030, .63, .970)])
        centre = Vector((s * .885, .645, .985))
        f = lambda pts, mat: m.face([(x * s, y, z) for x, y, z in pts], mat, centre=centre)
        for a, b in ((inn, mid), (mid, out)):
            f([a[0], a[1], b[1], b[0]], paint); f([a[1], a[2], b[2], b[1]], paint); f([a[0], a[3], b[3], b[0]], trim)
        f(out, paint); f(inn, trim)
        f([inn[2], mid[2], out[2], out[3], mid[3], inn[3]], glass)
        foot = [(.755, .73, .905), (.755, .62, .905), (.87, .62, .940), (.87, .71, .940)]
        low = [(.820, .71, .820), (.820, .63, .820)]
        f([foot[0], low[0], foot[3]], trim); f([low[0], low[1], foot[2], foot[3]], trim); f([foot[1], low[1], foot[2]], trim)

    for tag, x, y in (('FL', -1, 1), ('FR', 1, 1), ('RL', -1, -1), ('RR', 1, -1)):
        parts.append(wheel(f'Wheel_{tag}', x * TRACK_HALF, y * AXLE, (rubber, rim), 5))
        for k in range(5):  # a slit down each spoke, so they stand in pairs
            m, out = 2 * math.pi * (k + .5) / 5, x * (TRACK_HALF + .103)
            parts[-1].face([(out, y * AXLE + r * math.cos(m + a), TYRE_R + r * math.sin(m + a)) for r, a in ((.10, 0), (.205, -.10), (.205, .10))], rubber, centre=Vector((0, y * AXLE, TYRE_R)))

    save('Cyvic', parts, root, mech, HERE)


main()

"""Builds the low-poly Eklass saloon and writes eklass.blend and eklass.glb next to this file.

    blender --background --factory-startup --python models/eklass/build_eklass.py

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

# 4.868 m long, 1.854 m wide, 1.474 m tall, 2.874 m between the axles. Measured off the sheet's side view against the wheelbase, which gives the stated
# length; its heights are drawn 8% too tall and are scaled to the stated height.
AXLE, TYRE_R, TRACK_HALF = 1.437, .335, .796

# ---------------------------------------------------------------- points (right-hand side)
P = {
    # roof, front to back: 0 = centre line, 1 = edge
    'RF0': (0, .20, 1.398), 'RF1': (.545, .13, 1.382), 'RN0': (0, -.10, 1.450), 'RN1': (.565, -.09, 1.424), 'RM0': (0, -.55, 1.474), 'RM1': (.577, -.53, 1.446),
    'RR0': (0, -1.02, 1.456), 'RR1': (.572, -1.00, 1.430), 'RB0': (0, -1.34, 1.408), 'RB1': (.560, -1.28, 1.392),
    # windscreen base and rear screen base
    'WB0': (0, 1.13, 1.046), 'WBm': (.50, 1.06, 1.038), 'WB1': (.725, .93, 1.010), 'GB0': (0, -1.97, 1.128), 'GB1': (.668, -1.90, 1.106),
    # side window outline: w = bottom, t = top (a/b either side of the door pillar)
    'wc': (.712, -1.376, 1.205), 'w0': (.782, -1.500, 1.063), 'w2a': (.800, -.395, 1.014), 'w2b': (.802, -.235, 1.008), 'w3': (.800, .80, .950),
    't0': (.668, -1.250, 1.312), 't1r': (.630, -1.07, 1.386), 't1a': (.612, -.440, 1.405), 't1b': (.612, -.325, 1.405), 't2': (.618, -.07, 1.387), 't3': (.645, .19, 1.304), 't4': (.698, .42, 1.195),
    # shoulder crease, ending at the tip of the tail lamp
    'h1': (.868, -2.050, .925), 'h2': (.904, -1.25, .908), 'h3': (.912, -.315, .872), 'h4': (.904, .95, .800),
    # the second crease: up from the rear door, over the wheel and down to the bumper
    'q1': (.917, -.930, .690), 'q2': (.927, -1.150, .800), 'q3': (.927, -1.640, .826), 'q4': (.915, -1.970, .785),
    # doors: the low crease and the top of the sill
    'd1': (.912, -.945, .465), 'd2': (.909, -.28, .430), 'd3': (.904, .87, .380), 'l1': (.880, -.90, .325), 'l2': (.874, .85, .285),
    # bonnet
    'HC': (0, 1.48, 1.010), 'HE': (.772, 1.40, .915), 'HM0': (0, 1.86, .950), 'HM1': (.690, 1.80, .876), 'HN0': (0, 2.10, .884), 'HL': (0, 2.215, .815),
    # headlight: P1 P12 P2 its top edge, P3 the low inner corner, P4 the low outer one
    'P1': (.866, 1.790, .814), 'P12': (.722, 2.020, .845), 'P2': (.577, 2.135, .772), 'P3': (.464, 2.228, .600), 'P4': (.862, 1.916, .668),
    # nose: grille K G, lower grille Q, fog lamp pocket N, lip L, foot Z
    'K0': (0, 2.252, .762), 'K1': (.457, 2.195, .756), 'G2': (.405, 2.240, .612), 'G0': (0, 2.302, .508), 'G1': (.317, 2.270, .518),
    'Q0': (0, 2.325, .408), 'Q1': (.430, 2.278, .408), 'Q2': (.365, 2.285, .282), 'Q3': (0, 2.322, .282),
    'N1': (.577, 2.222, .425), 'N2': (.525, 2.248, .292), 'N3': (.826, 2.045, .442), 'N4': (.858, 2.000, .308),
    'L0': (0, 2.325, .255), 'Lm': (.420, 2.280, .255), 'L1': (.800, 2.060, .250), 'Z0': (0, 2.250, .205), 'Zm': (.420, 2.210, .205), 'Z1': (.770, 2.020, .200), 'Z2': (.896, 1.885, .200),
    # boot lid: lip DE, step LM, lamp (T top, U bottom), foot B
    'DE0': (0, -2.400, 1.070), 'DE1': (.622, -2.340, 1.060), 'LT0': (0, -2.430, .965), 'LM0': (0, -2.455, .850), 'T0': (.476, -2.402, .911), 'T1': (.630, -2.355, .935),
    'U1': (.585, -2.425, .757), 'U0': (.419, -2.445, .752), 'B0': (0, -2.478, .635), 'B1': (.535, -2.448, .640),
    # rest of the tail lamp, bumper crease Y C, low edge E F
    'T2': (.819, -2.235, .957), 'U2': (.858, -2.250, .765), 'S1': (.886, -2.165, .780), 'BT': (.921, -1.810, .648),
    'Y1': (.580, -2.452, .675), 'Y2': (.886, -2.262, .675), 'C0': (0, -2.543, .577), 'C1': (.620, -2.478, .577), 'C2': (.893, -2.285, .577),
    'E0': (0, -2.530, .360), 'E1': (.690, -2.420, .360), 'E2': (.888, -2.255, .365), 'F0': (0, -2.460, .240), 'F1': (.740, -2.330, .228), 'F2': (.903, -2.120, .222),
}
P['LT1'], P['LB1'] = P['T1'], P['U1']  # names the shared boot lining asks for
ARCH = [(-.425, .20), (-.408, .42), (-.285, .615), (-.103, .702), (.103, .702), (.285, .615), (.408, .42), (.425, .20)]

BODY = '''RF0 RF1 RN1 RN0|RN0 RN1 RM1 RM0|RM0 RM1 RR1 RR0|RR0 RR1 RB1 RB0
RN1 t2 t1b RM1|RF1 t3 t2 RN1|RF1 WB1 t4 t3|WB1 w3 t4|RM1 t1b t1a|RM1 t1a t1r RR1|RR1 t1r t0 RB1|RB1 t0 wc GB1
GB1 wc w0 h2|GB1 h2 h1|GB1 h1 T2 DE1|DE1 T2 T1
w0 w2a h3 h2|w2a w2b h3|w2b w3 h4 h3|WB1 h4 w3
h2 h3 q1|h2 q1 q2|h3 d2 d1 q1|h3 h4 d3 d2|d1 d2 l1|d2 l2 l1|d2 d3 l2|l1 l2 f0 r7
q1 d1 r5|r5 d1 l1 r6|r6 l1 r7|q1 r5 q2|q2 r5 r4|q2 r4 r3 q3|q3 r3 r2 q4|h2 q2 q3|h2 q3 h1|h1 q3 q4|h1 q4 S1|q4 r2 BT|S1 q4 BT
h4 f2 d3|h4 f3 f2|h4 P1 f4 f3|P1 f5 f4|d3 f2 f1 l2|l2 f1 f0
HM1 P12 P2|WB1 h4 P1 HE|HE P1 P12 HM1
HL P2 K1 K0'''
# lined panels are cut into triangles here, so that skin and lining bend along the same line
BONNET = 'WB0 WBm HC|WBm HE HC|WBm WB1 HE|HC HE HM1|HC HM1 HM0|HM0 HM1 HN0|HM1 P2 HN0|HN0 P2 HL'
BOOT_LID = 'GB0 GB1 DE1|GB0 DE1 DE0|DE0 DE1 T0|DE0 T0 LT0|DE1 T1 T0|LT0 T0 U0|LT0 U0 LM0|LM0 U0 B0|U0 B1 B0|U0 U1 B1'
LID_LAMP = 'T0 T1 U1|T0 U1 U0'
BUMPER_FRONT = '''P2 P3 K1|K1 P3 G2|G2 P3 G1|G0 G1 Q1 Q0|G1 N1 Q1|G1 P3 N1|P3 N3 N1|P3 P4 N3|P1 P4 f5|P4 N3 f6 f5|N3 N4 f7 f6|N4 Z2 f7
Q1 N1 N2 Q2|Q3 Q2 Lm L0|Q2 N2 Lm|N2 N4 L1 Lm|N4 Z2 L1|L0 Lm Zm Z0|Lm L1 Z1 Zm|L1 Z2 Z1'''
BUMPER_REAR = 'U1 U2 Y2 Y1|U1 Y1 B1|B0 B1 C1 C0|B1 Y1 C1|Y1 Y2 C2 C1|U2 S1 BT Y2|Y2 BT C2|C0 C1 E1 E0|C1 C2 E2 E1|E1 E2 F2 F1|C2 BT r1 E2|BT r2 r1|E2 r1 r0 F2'
REAR_FOOT = 'E0 E1 F1|E0 F1 F0'
GLASS = 'RF0 RF1 WBm WB0|RF1 WB1 WBm|RB0 RB1 GB1 GB0|w0 wc t0|w2a w0 t0 t1r t1a|w2b w3 t4 t3 t2 t1b'
PILLAR = 'w2a w2b t1b t1a'
GRILLE = 'K0 K1 G2|K0 G2 G1|K0 G1 G0'
LOWER_GRILLE = 'Q0 Q1 Q2 Q3|N1 N3 N4 N2'  # and the fog lamp pockets: they come away with the bumper
HEADLIGHT = 'P1 P12 P4|P12 P2 P4|P2 P3 P4'
TAIL = 'T1 T2 U2 U1|T2 h1 S1 U2'
FLOOR = 'Z0 Zm Z1 Z2 f7|F0 F1 F2 r0'


def engine_diesel(p):
    """A 2.1 litre diesel four, set lengthways: belts at the nose, gearbox behind the bulkhead, turbo on the car's right, inlet on its left."""
    p.box((-.15, .15), (1.18, 1.78), (.25, .64), 'steel', skip='b')
    p.box((-.16, .16), (1.17, 1.79), (.64, .74), 'alloy', skip='b')
    p.box((-.14, .14), (1.20, 1.76), (.74, .835), 'cover', (.80, .93), 'b')
    for y in (1.29, 1.41, 1.53, 1.65): p.face([(-.075, y - .028, .838), (.075, y - .028, .838), (.075, y + .028, .838), (-.075, y + .028, .838)], 'steel')  # ribs of the cover
    p.box((-.13, .13), (1.78, 1.83), (.28, .72), 'iron', (.8, 1), 'bk')  # timing cover
    for x, z, rad, col in ((0, .36, .080, 'iron'), (.12, .56, .055, 'alloy'), (-.11, .58, .050, 'alloy')):  # pulleys
        p.pipe([(x, 1.83, z), (x, 1.87, z)], rad, col, 6)
        p.face([(x + rad * math.cos(t), 1.87, z + rad * math.sin(t)) for t in (math.pi * (k + .5) / 3 for k in range(6))], col, centre=Vector((x, 1.8, z)))
    p.box((.15, .25), (1.24, 1.66), (.54, .67), 'rust', (.8, .95), 'bl')  # exhaust manifold
    p.pipe([(.29, 1.34, .56), (.29, 1.48, .56)], .075, 'iron', 6, True)  # turbo
    p.pipe([(.29, 1.48, .58), (.33, 1.70, .62), (.24, 1.90, .56), (.24, 2.00, .52)], .032, 'hose')  # charge air
    p.box((-.27, -.15), (1.30, 1.70), (.55, .69), 'plastic', (.8, .95), 'br')  # inlet manifold
    p.box((-.46, -.24), (1.76, 1.97), (.50, .72), 'plastic', (.9, .9), 'b')  # air box
    p.pipe([(-.10, 1.78, .66), (-.14, 1.90, .66), (-.14, 2.00, .62)], .024, 'hose')  # radiator hose
    p.pipe([(.05, 1.72, .81), (.05, 1.72, .858)], .024, 'brass', 6, True)  # oil filler


def one_box(p):
    """Engine_Hybrid has to exist, but this car is a diesel: one small box with an orange lead."""
    p.box((-.46, -.32), (1.40, 1.62), (.55, .70), 'alloy', (.92, .92), 'b')
    p.pipe([(-.39, 1.41, .66), (-.40, 1.33, .64), (-.40, 1.27, .60)], .014, 'orange')


def underside_rwd(p):
    """Gearbox behind the engine, propeller shaft, axle housing with its two half shafts, and the exhaust beside them."""
    p.face([(-.15, 1.02, .194), (.15, 1.02, .194), (.15, -1.20, .194), (-.15, -1.20, .194)], 'iron')  # tunnel
    for s in (1, -1):
        p.box((.68 * s - .05, .68 * s + .05), (-.92, .92), (.21, .168), 'plastic', (.7, .97), 'b')  # sill rails
        p.face([(s * .22, AXLE + .17, .172), (s * .22, AXLE + .06, .172), (s * .67, AXLE - .03, .215), (s * .67, AXLE + .05, .215)], 'steel')  # wishbones
        p.face([(s * .22, AXLE - .20, .172), (s * .22, AXLE - .11, .172), (s * .67, AXLE + .03, .218), (s * .67, AXLE - .05, .218)], 'steel')
        p.pipe([(s * .13, -AXLE, .205), (s * .69, -AXLE, .235)], .036, 'steel', 6)  # half shafts, out to the hubs
        p.face([(s * .30, -AXLE + .30, .180), (s * .22, -AXLE + .22, .180), (s * .64, -AXLE + .05, .200), (s * .67, -AXLE + .12, .200)], 'iron')  # rear links
        p.pipe([(s * .44, -2.05, .235), (s * .54, -2.28, .262)], .026, 'alloy')  # tailpipes, up to the finishers
    p.box((-.46, .46), (1.06, 1.17), (.21, .160), 'iron', (.9, .6), 'b')  # subframe
    p.box((-.15, .15), (1.22, 1.72), (.21, .140), 'alloy', (.85, .85), 'b')  # sump
    p.box((-.13, .13), (.50, 1.02), (.21, .140), 'steel', (.7, .9), 'b')  # gearbox
    p.box((-.50, .50), (1.80, 2.08), (.24, .192), 'plastic', (.92, .85), 'b')  # undertray
    p.pipe([(0, .52, .160), (0, -.30, .155), (0, -1.28, .165)], .034, 'alloy', 6)  # propeller shaft
    p.box((-.045, .045), (-.35, -.25), (.20, .135), 'iron', (.8, .6), 'b')  # its centre bearing
    p.box((-.15, .15), (-1.58, -1.27), (.25, .142), 'iron', (.72, .72), 'b')  # axle housing
    p.box((-.58, -.20), (-1.12, -.62), (.21, .148), 'plastic', (.88, .85), 'b')  # fuel tank
    p.box((.19, .33), (.52, .88), (.21, .140), 'steel', (.75, .85), 'b')  # catalyst
    p.pipe([(.26, .52, .165), (.26, -1.20, .165), (.34, -1.86, .185)], .026, 'rust')
    p.box((-.50, .50), (-2.10, -1.84), (.255, .205), 'steel', (.92, .8), 'b')  # silencer


def draw(px, line, grid):
    SIDE, TOP, FRONT, REAR = views()
    gap = .42
    side = lambda *yz: [(0, y, z) for y, z in yz]
    line(SIDE, side((-1.500, 1.055), (-1.465, .936), (-1.350, .820), (-1.120, .655), (-.996, .515), (-.955, .335), (.820, .290), (.856, .470), (.856, .800), (.84, .955)), 1.8, gap)  # doors
    line(SIDE, side((-.318, 1.01), (-.275, .68), (-.287, .328)), 1.8, gap)
    line(SIDE, side((1.94, .668), (1.72, .625)), 1.8, .5)  # tops of the bumpers
    line(SIDE, side((-2.165, .780), (-2.09, .715), (-1.81, .650), (-1.73, .625)), 1.8, .5)
    for s in (1, -1):
        line(TOP, [(s * P[k][0], P[k][1], 0) for k in ('WB1', 'HE', 'HM1', 'P2', 'HL')], 3, .45)  # bonnet: the line straddles the real edge
        line(TOP, [(s * P[k][0], P[k][1], 0) for k in ('GB1', 'DE1')], 3, .45)
        line(FRONT, [(s * P[k][0], 0, P[k][2]) for k in ('P2', 'HL')], 2.5, .45)
        line(REAR, [(s * P[k][0], 0, P[k][2]) for k in ('DE1', 'T1')], 2.5, .5)  # boot
        line(REAR, [(s * P[k][0], 0, P[k][2]) for k in ('U1', 'B1', 'B0')], 3, gap)
    gx, gy = grid
    x, z = np.abs((gx - REAR[0]) / lowpoly.SCALE - 1.05), 1.2 - (gy - REAR[1]) / lowpoly.SCALE
    recess = (gx > REAR[0]) & (gy > REAR[1]) & (z < .900) & (z > .690) & (x < .27 + (z - .690) * .48)
    px[recess] *= (.62 + .28 * (.900 - z[recess]) / .21)[:, None]  # number plate recess, darkest under its top edge
    x = np.abs((gx - FRONT[0]) / lowpoly.SCALE - 1.05)
    px[(gy > FRONT[1]) & (z < .752) & (z > .512) & (x < np.minimum(.400 + (z - .612) * .357, .312 + (z - .518) * .936)) & (gx < REAR[0])] = .42  # behind the slats
    px[(gy > FRONT[1]) & (gx < REAR[0]) & ((z - .288) % .030 < .012) & (z > .288) & (z < .405) & (x < .355)] = .45  # level bars, inside the lower grille only


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    use(P, ARCH, AXLE, (TYRE_R, .21), scale=200, tall=1.50, half=.94, longest=2.56, top=316, ends=694, rim_x=(.894, .915), low=.23)
    atlas = sheet('eklass_atlas', draw)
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

    root = bpy.data.objects.new('Eklass', None)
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
    lay(lid, cast(lid), 'rear', [(.486, .893), (.614, .914), (.602, .871), (.472, .853)], red, .008)
    lay(lid, cast(lid), 'rear', [(.465, .838), (.598, .855), (.587, .814), (.451, .800)], red, .008)
    lay(lid, cast(lid), 'rear', [(.446, .787), (.581, .798), (.574, .771), (.437, .765)], rim, .008)
    n = len(lid.faces); lid.lined()
    lid.faces[n:] = [(pts, paint, uvs) for pts, _, uvs in lid.faces[n:]]
    lid.face(oval(0, -2.434, .990, .042, .042, 10, .25), rim)  # blank badge
    front = part('Bumper_Front'); front.named(BUMPER_FRONT, paint); front.named(LOWER_GRILLE, trim)
    rear = part('Bumper_Rear'); rear.named(BUMPER_REAR, paint); rear.named(REAR_FOOT, trim)
    skin = cast(rear)  # the two exhaust finishers, let into the dark strip
    lay(rear, skin, 'rear', [(.400, .336), (.648, .336), (.690, .246), (.445, .250)], rim, .012)
    lay(rear, skin, 'rear', [(.428, .322), (.638, .322), (.664, .261), (.458, .264)], 'well', .018)
    for tag, owner, y, z, lean, s in (('Front', front, 2.318, .462, -.012, 1), ('Rear', lid, -2.464, .795, .010, -1)):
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
    for z, edge in ((.700, .428), (.635, .405), (.570, .356)):  # slats
        lay(grille, skin, 'front', [(.02, z + .009), (edge, z + .009), (edge - .008, z - .009), (.02, z - .009)], rim, .008)
    frame = cast(grille, front, parts[0])  # bright surround
    ring = [((0, .771), (0, .750)), ((.474, .768), (.448, .746)), ((.424, .600), (.399, .613)), ((.326, .500), (.311, .522)), ((0, .490), (0, .512))]
    for (a, b), (c, d) in zip(ring, ring[1:]): lay(grille, frame, 'front', [a, c, d, b], rim, .014)
    grille.face(oval(0, 2.306, .640, .086, .086, 12, -.20), rim)  # blank badge
    fin = [(0, -1.10, 1.442), (.024, -1.225, 1.422), (0, -1.225, 1.472), (-.024, -1.225, 1.422)]  # aerial, behind the taxi sign
    for a, b in ((1, 2), (3, 2), (1, 3)): grille.face([fin[0], fin[a], fin[b]] if (a, b) != (1, 3) else fin[1:], trim, centre=Vector((0, -1.19, 1.44)))
    grille.named(PILLAR, trim)
    skin = cast(glazing)  # bar of the rear door's fixed window
    lay(grille, skin, 'side', [(-1.115, 1.052), (-1.070, 1.050), (-1.085, 1.366), (-1.125, 1.352)], trim, .005)
    for x, y, z in ((.893, -1.143, .922), (.908, -.105, .880)):  # door handles: a ridge standing off the door
        a, b = (x - .024, y - .12, z), (x - .024, y + .12, z - .006)
        r0, r1 = (x + .025, y - .09, z + .004), (x + .025, y + .09, z - .002)
        up, dn = .030, .026
        for pts in ([(a[0], a[1], a[2] + up), (b[0], b[1], b[2] + up), r1, r0], [(a[0], a[1], a[2] - dn), (b[0], b[1], b[2] - dn), r1, r0],
                    [(a[0], a[1], a[2] + up), (a[0], a[1], a[2] - dn), r0], [(b[0], b[1], b[2] + up), (b[0], b[1], b[2] - dn), r1]):
            both(grille, pts, paint)

    heads = part('Lights_Front'); heads.named(HEADLIGHT, lamp_dark)
    skin = cast(heads)  # the LED line: a bar along the top, folded at the corner, and one across; a grey reflector either side of that
    lay(heads, skin, 'front', [(.738, .824), (.594, .752), (.584, .726), (.758, .797)], white, .009)
    lay(heads, skin, 'front', [(.738, .824), (.848, .801), (.850, .773), (.758, .797)], white, .009)
    lay(heads, skin, 'front', [(.705, .762), (.660, .744), (.543, .628), (.610, .640)], white, .009)
    lay(heads, skin, 'front', [(.572, .704), (.632, .730), (.524, .624), (.494, .619)], rim, .006)
    lay(heads, skin, 'front', [(.722, .769), (.770, .782), (.838, .684), (.640, .650)], rim, .006)
    tails = part('Lights_Rear'); tails.named(TAIL, lamp_red)
    skin = cast(tails)
    lay(tails, skin, 'rear', [(.641, .917), (.813, .936), (.822, .893), (.629, .874)], red, .007)
    lay(tails, skin, 'rear', [(.624, .857), (.825, .876), (.833, .832), (.613, .816)], red, .007)
    lay(tails, skin, 'rear', [(.607, .799), (.836, .815), (.843, .779), (.599, .771)], rim, .007)  # the pale section
    lay(tails, skin, 'side', [(-2.226, .934), (-2.090, .914), (-2.112, .882), (-2.232, .892)], red, .007)
    lay(tails, skin, 'side', [(-2.234, .875), (-2.120, .866), (-2.146, .829), (-2.240, .831)], red, .007)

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

    underside_rwd(part('Underside_Detail'))
    bay = part('Engine_Bay'); bay.move = Vector((0, .03, .02)); engine_bay(bay)
    bay.faces = [f for f in bay.faces if not (len(f[0]) == 6 and f[1] == 'steel')]  # no suspension towers: the wings are too narrow
    engine_diesel(part('Engine')); one_box(part('Engine_Hybrid'))
    boot = part('Boot_Bay'); boot.move = Vector((0, -.07, 0)); boot_bay(boot)
    for name, end in (('Behind_Front', 1), ('Behind_Rear', -1)):
        p = part(name); behind(p, end, nose=(1.870, 2.08, .52, .62), tail=(1.870, 2.312, .62, .72))
        for pts, _, _ in p.faces:
            for q in pts:
                if abs(abs(q.y) - 1.870) < 1e-5 and q.z > .55: q.z = .68  # up behind the lamps, so nothing shows through under them
                if end < 0: q.z = max(q.z, .30)  # clear of the bumper's rising floor
                q.x = max(-.86, min(.86, q.x))

    for tag, s in (('R', 1), ('L', -1)):  # each mirror is its own node, hinged at the door, so it can be knocked off
        m = part(f'Mirror_{tag}', (s * .81, .55, .96)); m.move = Vector((s * .005, -.09, -.02))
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
        for k in range(5):  # five windows between twin spokes, and the slit in each spoke
            mid, out = 2 * math.pi * k / 5 + .314, x * (TRACK_HALF + .108)
            for m, dots in ((mid, ((.085, -.26), (.218, -.40), (.218, .40), (.085, .26))), (mid + math.pi / 5, ((.09, 0), (.215, -.05), (.215, .05)))):
                parts[-1].face([(out, y * AXLE + r * math.cos(m + a), TYRE_R + r * math.sin(m + a)) for r, a in dots], rubber, centre=Vector((0, y * AXLE, TYRE_R)))

    save('Eklass', parts, root, mech, HERE)


main()

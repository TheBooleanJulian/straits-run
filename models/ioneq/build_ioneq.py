"""Builds the low-poly Ioneq liftback and writes ioneq.blend and ioneq.glb next to this file.

    blender --background --factory-startup --python models/ioneq/build_ioneq.py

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

# 4.470 m long, 1.820 m wide, 1.450 m tall, 2.70 m between the axles. Lengths are measured off the sheet's side view against the wheelbase; its
# overhangs are drawn 14% short of the stated length, so they are stretched to reach the printed size.
AXLE, TYRE_R, TRACK_HALF = 1.350, .318, .790

# ---------------------------------------------------------------- points (right-hand side)
P = {
    # roof, front to back: 0 = centre line, 1 = edge. The peak is just behind the door pillar
    'RF0': (0, .235, 1.380), 'RF1': (.545, .195, 1.354), 'RN0': (0, -.05, 1.427), 'RN1': (.553, -.06, 1.402), 'RM0': (0, -.36, 1.450), 'RM1': (.558, -.36, 1.425),
    'RR0': (0, -.88, 1.416), 'RR1': (.562, -.88, 1.390), 'RB0': (0, -1.45, 1.322), 'RB1': (.575, -1.40, 1.306),
    # windscreen base and rear window base
    'WB0': (0, 1.120, 1.016), 'WBm': (.42, 1.085, 1.011), 'WB1': (.715, .985, 1.000), 'GB0': (0, -2.010, 1.187), 'GB1': (.605, -1.930, 1.178),
    # side window outline: w = bottom, t = top (a/b either side of the door pillar)
    'w0': (.752, -1.360, 1.064), 'w2a': (.786, -.363, 1.010), 'w2b': (.788, -.210, .998), 'w4': (.796, .585, .950), 'w3': (.778, .946, .930),
    't0': (.662, -1.210, 1.272), 't1r': (.614, -.800, 1.358), 't1a': (.602, -.363, 1.394), 't1b': (.603, -.210, 1.390), 't2': (.617, .100, 1.356), 't2b': (.648, .370, 1.274), 't3': (.712, .700, 1.105),
    # shoulder; it starts at T, the front tip of the tail lamp
    'h2': (.888, -1.050, .915), 'h3': (.892, -.200, .868), 'h4': (.886, .960, .795),
    # doors: the crease in their lower half climbs towards the back
    'd1': (.904, -.800, .510), 'd2': (.900, -.200, .450), 'd3': (.900, .910, .390), 'l1': (.892, -.850, .318), 'l2': (.892, .880, .318),
    # bonnet
    'HC': (0, 1.500, .948), 'HE': (.750, 1.320, .902), 'HM0': (0, 1.880, .855), 'HM1': (.660, 1.900, .782), 'P2': (.460, 2.072, .706), 'HL': (0, 2.130, .716),
    # headlamp: outer top P1, outer foot P4, bend P5, and L, the side corner of the grille
    'P1': (.838, 1.655, .838), 'P4': (.850, 1.870, .680), 'P5': (.680, 2.022, .628), 'L': (.505, 2.128, .572),
    # nose: grille N G, corner recess K (inner top, going round), lip E, foot Z
    'N0': (0, 2.180, .572), 'G0': (0, 2.196, .316), 'G1': (.325, 2.182, .316),
    'K1': (.866, 1.900, .600), 'K2': (.665, 2.078, .535), 'K3': (.755, 2.010, .305), 'K4': (.874, 1.900, .290),
    'E0': (0, 2.212, .290), 'E1': (.370, 2.192, .290), 'Z0': (0, 2.170, .238), 'Z1': (.370, 2.150, .238), 'Z2': (.530, 2.070, .180), 'Z3': (.872, 1.810, .182),
    # tail: spoiler lip DE, underside of the lip U, foot of lamps and lower window A (2 = edge of the tailgate), front tip of the lamp T
    'DE0': (0, -2.140, 1.150), 'DE1': (.540, -2.090, 1.138), 'U0': (0, -2.100, 1.124), 'U1': (.535, -2.055, 1.116), 'U2': (.618, -2.015, 1.094), 'U3': (.735, -1.925, 1.038), 'T': (.848, -1.755, .964),
    'A0': (0, -2.185, .945), 'A1': (.390, -2.165, .945), 'A2': (.622, -2.090, .945), 'A3': (.780, -1.975, .945),
    'M0': (0, -2.196, .800), 'M1': (.605, -2.115, .800), 'B0': (0, -2.245, .690), 'B1': (.500, -2.205, .690),  # crease and foot of the tailgate
    # bumper: crease C, black panel D, foot F, blue strip J
    'C0': (0, -2.258, .655), 'C1': (.500, -2.225, .655), 'C2': (.845, -2.080, .645), 'C3': (.904, -1.800, .600),
    'D0': (0, -2.254, .580), 'D1': (.500, -2.215, .580), 'D2': (.775, -2.120, .585), 'D3': (.822, -2.070, .320), 'D4': (.535, -2.205, .312), 'D5': (.485, -2.220, .337), 'D6': (0, -2.254, .337),
    'F0': (0, -2.250, .282), 'F1': (.475, -2.214, .282), 'F2': (.545, -2.185, .205), 'F3': (.880, -1.900, .205), 'J0': (0, -2.236, .245), 'J1': (.508, -2.200, .245),
}
ARCH = [(-.378, .195), (-.372, .38), (-.275, .583), (-.105, .683), (.105, .683), (.275, .583), (.372, .38), (.378, .195)]

BODY = '''RF0 RF1 RN1 RN0|RN0 RN1 RM1 RM0|RM0 RM1 RR1 RR0|RR0 RR1 RB1 RB0
RF1 WB1 w3 t3|RF1 t3 t2b|RF1 t2b t2|RF1 t2 RN1|RN1 t2 t1b RM1|RM1 t1b t1a|RM1 t1a t1r RR1|RR1 t1r t0 RB1|RB1 t0 w0 GB1
GB1 w0 T|GB1 T U3|GB1 U3 U2|w0 h2 T|w0 w2a h2|w2a h3 h2|w2a w2b h3|w2b w4 h4 h3|w4 w3 h4|WB1 h4 w3
h2 h3 d2 d1|h3 h4 d3 d2|d1 d2 l1|d2 l2 l1|d2 d3 l2|l1 l2 f0 r7
h2 d1 r5|r5 d1 l1 r6|r6 l1 r7|h2 r5 r4|h2 r4 r3 T|T r3 r2|T r2 C3|C3 r2 r1
h4 f2 d3|h4 f3 f2|h4 P1 f4 f3|P1 f5 f4|d3 f2 f1 l2|l2 f1 f0
WB1 h4 P1 HE|HE P1 HM1'''
BONNET = 'WB0 WBm HC|WBm HE HC|WBm WB1 HE|HC HE HM1 HM0|HM0 HM1 P2 HL'
TAILGATE = 'GB0 GB1 DE1 DE0|GB1 U2 DE1|A0 A1 M0|A1 M1 M0|A1 A2 M1|M0 M1 B1|M0 B1 B0'
LIP = 'DE0 DE1 U1 U0|DE1 U2 U1'  # underside of the spoiler
REAR_WINDOW = 'RB0 RB1 GB1 GB0|U0 U1 A1 A0'
LAMP_LID = 'U1 U2 A1|U2 A2 A1'
GRILLE = 'HL P2 L N0|N0 L G1 G0'
BUMPER_FRONT = 'G0 G1 E1 E0|E0 E1 Z1 Z0|P5 K1 P4|P5 K2 K1|P5 L K2|L G1 K2|G1 K3 K2|G1 E1 K3|E1 Z1 Z2 K3|K3 Z2 Z3 K4|P1 P4 f5|P4 K1 f6 f5|K1 K4 f6|K4 Z3 f7 f6'
RECESS = 'K1 K2 K3 K4'
BUMPER_REAR = 'A2 A3 M1|A3 C2 M1|M1 C2 C1|M1 C1 B1|B0 B1 C1 C0|A3 T C2|T C3 C2|C0 C1 D1 D0|C1 C2 D2 D1|C2 D3 D2|C2 C3 r1 D3|D3 r1 r0 F3|D3 F3 F2 D4|D4 F2 F1 D5|D5 F1 F0 D6'
PANEL = 'D0 D1 D5 D6|D1 D4 D5|D1 D2 D4|D2 D3 D4'
BLUE = 'F0 F1 J1 J0'
GLASS = 'RF0 RF1 WBm WB0|RF1 WB1 WBm|w0 w2a t1a t1r t0|w2b w4 t2b t2 t1b|w4 t3 t2b|w4 w3 t3'
PILLAR = 'w2a w2b t1b t1a'
HEADLIGHT = 'P1 HM1 P4|HM1 P5 P4|HM1 P2 L|HM1 L P5'
TAILLIGHT = 'U2 U3 A2|U3 A3 A2|U3 T A3'
FLOOR = 'Z0 Z1 Z2 Z3 f7|J0 J1 F2 F3 r0'


def draw(px, line, grid):
    SIDE, TOP, FRONT, REAR = views()
    gap = .42
    side = lambda *yz: [(0, y, z) for y, z in yz]
    line(SIDE, side((-1.25, 1.05), (-1.28, .96), (-1.20, .83), (-.995, .55), (-.825, .318)), 1.8, gap)  # doors
    line(SIDE, side((.856, .935), (.90, .794), (.907, .605), (.872, .318)), 1.8, gap)
    line(SIDE, side((-.27, .994), (-.244, .883), (-.244, .318)), 1.8, gap)
    for s in (1, -1):
        line(TOP, [(s * P[k][0], P[k][1], 0) for k in ('RF1', 'RN1', 'RM1', 'RR1', 'RB1')], 3, .3)  # the channel along the roof
        line(TOP, [(s * P[k][0], P[k][1], 0) for k in ('WB1', 'HE', 'HM1')], 3, .45)  # bonnet: the line straddles the real edge
        line(REAR, [(s * P[k][0], 0, P[k][2]) for k in ('A2', 'M1', 'B1', 'B0')], 3, gap)  # tailgate
        line(REAR, [(0, 0, .520), (s * .34, 0, .520), (s * .47, 0, .345)], 2.5, .45)  # the recess for the plate


def cabin(p):
    """What the open tailgate shows: the load floor, the backs of the rear seats, and the trim up both sides to the roof."""
    rb0, rb1, gb1, u2, a2, m1, b1, b0 = (tuple(V[k]) for k in ('RB0', 'RB1', 'GB1', 'U2', 'A2', 'M1', 'B1', 'B0'))
    top, bar, sill, waist = (.53, -1.10, 1.25), (.545, -1.00, .74), (.47, -2.10, .680), (.585, -1.90, .96)
    mid = Vector((0, -1.65, .95))
    tub(p, [(rb0, rb1, top, (0, -1.10, 1.28)), (rb1, waist, bar, top), (rb1, gb1, waist), (gb1, u2, waist), (u2, a2, waist), (a2, m1, waist), (waist, m1, b1, sill), (waist, sill, bar), (b1, sill, (0, -2.14, .680), b0)], 'carpet', mid)
    p.face([bar, sill, (0, -2.14, .680), (-.47, -2.10, .680), (-.545, -1.00, .74)], 'bay', centre=mid, inward=True)
    p.face([(-.545, -1.00, .74), bar, top, (0, -1.10, 1.28), (-.53, -1.10, 1.25)], 'carpet', centre=mid, inward=True)
    for x in (-.27, .27):  # rear seats
        p.box((x - .24, x + .24), (-1.20, -1.05), (.74, 1.10), 'cover', (.96, .7), 'bf')
        p.box((x - .11, x + .11), (-1.18, -1.08), (1.11, 1.21), 'cover', (.9, .7), 'bf')
    p.box((-.42, .42), (-1.90, -1.50), (.700, .738), 'plastic', skip='b')  # the hatch over the repair kit


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    use(P, ARCH, AXLE, (TYRE_R, .205), tall=1.46, half=.92, longest=2.30, rim_x=(.885, .910))
    lowpoly.SWATCHES['blue'] = '2479B5'  # the hybrid's thin line: a swatch of its own, so that it stays blue in any paint
    atlas = sheet('ioneq_atlas', draw)
    paint = material('Body', 'F2F4F7', .42, image=atlas)
    trim = material('Trim', '24282D', .7, image=atlas)
    glass = material('Glass', '171D25', .16)
    rim = material('Wheels', 'B2B7BD', .5)
    rubber = material('Tyres', '17191D', .9)
    mech = material('Mechanical', 'FFFFFF', .6, image=atlas)
    number = material('Plate', 'FFFFFF', .5, image=plate_image('STR 4175 R'))
    red, lamp_red = material('Taillights', 'FF5A4A', .4, glow=.8), material('TaillightHousing', '8C1D22', .45)
    white, lamp_dark = material('Headlights', 'E8EDEF', .3, glow=.8), material('HeadlightHousing', '1A1E23', .5)

    root = bpy.data.objects.new('Ioneq', None)
    bpy.context.collection.objects.link(root)
    parts = []

    def part(name, origin=(0, 0, 0), parent=None):
        parts.append(Part(name, origin, parent))
        return parts[-1]

    body = part('Body'); body.named(BODY, paint)
    # The bonnet hinges at the windscreen, the tailgate at the back of the roof, taking the rear window with it: turn about X, + and - to open.
    bonnet = part('Bonnet', (0, V['WB1'].y, V['WB1'].z)); bonnet.named(BONNET, paint); bonnet.lined()
    lid = part('Boot_Lid', (0, V['RB1'].y, V['RB1'].z))
    lid.named(TAILGATE, paint); lid.named(LIP, paint, centre=Vector((0, -1.9, 1.6))); lid.named(REAR_WINDOW, glass); lid.named(LAMP_LID, lamp_red); lid.lined()
    both(lid, on('U2 A2 A1', (.20, .77, .03), (.42, .55, .03), (.42, .03, .55), (.20, .05, .75)), red)
    lid.face(oval(0, -2.196, .868, .085, .042, 10, -.07), 'alloy', centre=Vector((0, -1.5, .87)))  # blank badge
    front = part('Bumper_Front'); front.named(BUMPER_FRONT, paint); front.named(RECESS, trim)
    skin = cast(front)
    for z in (.515, .465, .415, .365):  # the column of small lamps
        x = .815 + (.515 - z) * .16
        lay(front, skin, 'front', [(x - .024, z - .017), (x + .024, z - .017), (x + .024, z + .017), (x - .024, z + .017)], white, .010)
    rear = part('Bumper_Rear'); rear.named(BUMPER_REAR, paint); rear.named(PANEL, trim); rear.named(BLUE, 'blue')
    lay(rear, cast(rear), 'rear', [(.722, .545), (.752, .548), (.797, .365), (.765, .362)], 'red', .008)  # reflectors

    for tag, owner, y, z, lean, s in (('Front', front, 2.196, .388, -.002, 1), ('Rear', rear, -2.249, .440, 0, -1)):
        q = part(f'Plate_{tag}', (0, y, z), owner)  # its texture fills the face, so the game's own plate drawing can replace it
        w, h, c = .26, .0585, Vector((0, y - s * .1, z))
        at = lambda x, up, d: (-x * s, y + s * d + lean * up, z + up * h)  # x runs left to right as read
        f = [at(-w, -1, .012), at(w, -1, .012), at(w, 1, .012), at(-w, 1, .012)]
        b = [at(-w, -1, -.03), at(w, -1, -.03), at(w, 1, -.03), at(-w, 1, -.03)]
        q.face(f[::-1] if s > 0 else f, number, centre=c, uvs=[(0, 1), (1, 1), (1, 0), (0, 0)] if s > 0 else [(0, 0), (1, 0), (1, 1), (0, 1)])
        for i in range(4): q.face([f[i], f[(i + 1) % 4], b[(i + 1) % 4], b[i]], 'plastic', centre=Vector((0, y, z)))

    glazing = part('Glass'); glazing.named(GLASS, glass)

    grille = part('Trim'); grille.named(GRILLE, trim); grille.named(PILLAR, trim);
    skin = cast(grille)
    for z in (.655, .530, .485, .420, .380, .340):  # slats
        w = .44 if z > .572 else .290 + (z - .316) * .70
        lay(grille, skin, 'front', [(0, z - .008), (w, z - .008), (w, z + .008), (0, z + .008)], 'iron', .012)
    grille.face(oval(0, 2.180, .612, .098, .050, 10, -.36), trim, centre=Vector((0, 1.5, .61)))  # blank badge
    grille.face(oval(0, 2.184, .612, .086, .040, 10, -.36), rim, centre=Vector((0, 1.5, .61)))
    skin = cast(glazing)  # the bar and the black corner of the rear quarter window
    lay(grille, skin, 'side', [(-.990, 1.046), (-.955, 1.044), (-.972, 1.318), (-1.002, 1.312)], trim, .006)
    lay(grille, skin, 'side', [(-1.345, 1.068), (-1.205, 1.060), (-1.125, 1.284), (-1.205, 1.268)], trim, .006)
    side = cast(body)
    lay(grille, side, 'side', [(-.815, .312), (.857, .312), (.840, .236), (-.755, .236)], trim, .006)  # sill strip, and its blue line
    lay(grille, side, 'side', [(-.790, .304), (.845, .304), (.838, .272), (-.765, .272)], 'blue', .011)
    for y, z in ((-.05, .800), (-1.03, .852)):  # door handles: ridges standing off the doors
        x = side((3, y, z), (-1, 0, 0)).x
        a, b = (x - .012, y - .12, z), (x - .012, y + .12, z - .008)
        r0, r1 = (x + .022, y - .09, z + .004), (x + .022, y + .09, z - .004)
        up, dn = .030, .026
        for pts in ([(a[0], a[1], a[2] + up), (b[0], b[1], b[2] + up), r1, r0], [(a[0], a[1], a[2] - dn), (b[0], b[1], b[2] - dn), r1, r0],
                    [(a[0], a[1], a[2] + up), (a[0], a[1], a[2] - dn), r0], [(b[0], b[1], b[2] + up), (b[0], b[1], b[2] - dn), r1]):
            both(grille, pts, paint)

    heads = part('Lights_Front'); heads.named(HEADLIGHT, lamp_dark)
    # the light: a C down the outer side and in along the foot, turning up at the grille; then the lens
    both(heads, on('P1 HM1 P4', (.80, .04, .16), (.66, .18, .16), (0, .22, .78), (0, .05, .95)), white)
    both(heads, on('HM1 P5 P4', (.05, 0, .95), (.22, 0, .78), (.25, .75, 0), (.07, .93, 0)), white)
    both(heads, on('HM1 L P5', (.07, 0, .93), (.25, 0, .75), (.20, .52, .28), (.04, .58, .38)), white)
    both(heads, on('HM1 L P5', (.04, .58, .38), (.20, .52, .28), (.26, .74, 0)), white)
    both(heads, on('P1 HM1 P4', (.47, .22, .31), (.36, .48, .16), (.12, .60, .28), (.20, .30, .50)), white)
    tails = part('Lights_Rear'); tails.named(TAILLIGHT, lamp_red)
    both(tails, on('U2 U3 A2', (.20, .02, .78), (.42, .02, .56), (0, .70, .30), (0, .33, .67)), red)
    both(tails, on('U3 A3 A2', (.33, 0, .67), (.70, 0, .30), (.70, .30, 0), (.33, .67, 0)), red)
    both(tails, on('U3 T A3', (.33, 0, .67), (.70, 0, .30), (.22, .55, .23)), red)

    fin = Vector((0, -1.18, 1.30))  # aerial
    for s in (1, -1): body.face([(0, -1.08, 1.381), (s * .032, -1.28, 1.347), (0, -1.28, 1.430), (0, -1.22, 1.430)], paint, centre=fin)
    body.face([(-.032, -1.28, 1.347), (.032, -1.28, 1.347), (0, -1.28, 1.430)], paint, centre=fin)

    under = part('Underside')
    for a, axle in (('f', AXLE), ('r', -AXLE)):
        for names in lowpoly.WELLS.split('|'):
            if names[0] == a:
                for s in (1, -1): under.face([(V[k].x * s, V[k].y, V[k].z) for k in names.split()], 'well', centre=Vector((s * .8, axle, .3)), inward=True)
    for names, owner in zip(FLOOR.split('|'), (front, rear)):  # nose and tail, each one face across the car, leaving with its bumper
        half = [V[k] for k in names.split()]
        owner.face(half + [(-p.x, p.y, p.z) for p in half[:0:-1]], 'floor')
    flat = lambda x, y0, y1, z0, z1: under.face([(-x, y0, z0), (x, y0, z0), (x, y1, z1), (-x, y1, z1)], 'floor')
    flat(.885, V['r7'].y, V['f0'].y, .195, .195); flat(.56, V['f0'].y, V['f7'].y, .195, .195); flat(.56, V['r0'].y, V['r7'].y, .195, .195)

    detail = part('Underside_Detail'); detail.move = Vector((0, 0, -.002)); underside(detail)
    for pts, _, _ in detail.faces:  # the silencer tucked up behind the bumper
        for q in pts:
            if q.y < -1.70: q.y, q.z = max(q.y, -2.14), max(q.z, .188)
    for name, fill in (('Engine_Bay', engine_bay), ('Engine', engine), ('Engine_Hybrid', engine_hybrid)):
        p = part(name); p.move = Vector((0, -.13, -.01)); fill(p)  # a shorter nose than the Aldis
        if name == 'Engine_Bay': p.faces = [f for f in p.faces if not (len(f[0]) == 6 and f[1] == 'steel')]  # no room for the suspension towers
    cabin(part('Boot_Bay'))
    for name, end in (('Behind_Front', 1), ('Behind_Rear', -1)):
        p = part(name); behind(p, end, nose=(1.745, 1.945, .50, .62), tail=(1.745, 2.060, .60, .680))
        for pts, _, _ in p.faces:
            for q in pts:
                if abs(abs(q.y) - 1.745) < 1e-5 and q.z > .55: q.z = .68  # up behind the lamps, so nothing shows through under them
                q.x = max(-.83, min(.83, q.x))
    for s in (1, -1):  # and behind the tail lamps, up the outside of the load bay
        c = Vector((s * .3, -1.0, .8))
        at = lambda *pts: [(s * x, y, z) for x, y, z in pts]
        p.face(at((.66, -1.745, .66), (.66, -2.030, .66), (.66, -2.030, .940), (.66, -1.745, .940)), 'bay', centre=c)
        p.face(at((.620, -2.076, .940), (.600, -2.100, .800), (.66, -2.030, .66), (.66, -2.030, .940)), 'bay', centre=c)  # out to the edge of the load bay
        p.face(at((.600, -2.100, .800), (.495, -2.190, .690), (.46, -2.060, .66), (.66, -2.030, .66)), 'bay', centre=c)
        p.face(at((.60, -2.060, .665), (.66, -2.030, .665), (.66, -1.745, .665), (.60, -1.745, .665)), 'bay', centre=Vector((s * .6, -1.9, .9)))
        p.face(at((.60, -1.745, .66), (.885, -1.745, .66), (.842, -1.745, .955), (.60, -1.745, .950)), 'well', centre=c)

    for tag, s in (('R', 1), ('L', -1)):  # each mirror is its own node, hinged at the door, so it can be knocked off
        m = part(f'Mirror_{tag}', (s * .79, .68, .95))
        # sections from the door outwards: front foot, front top, back top, back foot
        shift = lambda pts: [(x - .022, y - .070, 1.000 + (z - .940) * .72) for x, y, z in pts]
        inn = shift([(.845, .79, .950), (.845, .79, 1.040), (.845, .65, 1.055), (.845, .65, .950)])
        mid = shift([(.930, .78, .940), (.930, .76, 1.075), (.930, .63, 1.090), (.930, .63, .940)])
        out = shift([(1.030, .70, .975), (1.025, .69, 1.035), (1.025, .63, 1.045), (1.030, .63, .970)])
        centre = Vector((s * .885, .645, 1.025))
        f = lambda pts, mat: m.face([(x * s, y, z) for x, y, z in pts], mat, centre=centre)
        for a, b in ((inn, mid), (mid, out)):
            f([a[0], a[1], b[1], b[0]], paint); f([a[1], a[2], b[2], b[1]], paint); f([a[0], a[3], b[3], b[0]], trim)
        f(out, paint); f(inn, trim)
        f([inn[2], mid[2], out[2], out[3], mid[3], inn[3]], glass)
        foot = [(.770, .73, .945), (.770, .62, .945), (.875, .62, .980), (.875, .71, .980)]
        low = [(.830, .71, .860), (.830, .63, .860)]
        f([foot[0], low[0], foot[3]], trim); f([low[0], low[1], foot[2], foot[3]], trim); f([foot[1], low[1], foot[2]], trim)

    for tag, x, y in (('FL', -1, 1), ('FR', 1, 1), ('RL', -1, -1), ('RR', 1, -1)):
        parts.append(wheel(f'Wheel_{tag}', x * TRACK_HALF, y * AXLE, (rubber, rim), 5))

    save('Ioneq', parts, root, mech, HERE)


main()

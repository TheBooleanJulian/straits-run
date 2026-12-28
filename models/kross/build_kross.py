"""Builds the low-poly Coruller Kross and writes kross.blend and kross.glb next to this file.

    blender --background --factory-startup --python models/kross/build_kross.py

../lowpoly.py explains the axes and holds everything the cars share.
"""
import math
import os
import sys

import bpy
import numpy as np
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))
sys.dont_write_bytecode = True
import lowpoly
from lowpoly import *  # noqa: E402,F403

# 4.46 m long, 1.825 m wide, 1.62 m tall to the roof, 2.64 m between the axles
AXLE, TYRE_R, TRACK_HALF = 1.32, .35, .785

# ---------------------------------------------------------------- points (right-hand side)
P = {
    # roof, front to back: 0 = centre line, 1 = edge
    'RF0': (0, .40, 1.530), 'RF1': (.54, .33, 1.500), 'RM0': (0, -.45, 1.620), 'RM1': (.565, -.45, 1.585),
    'RB0': (0, -1.50, 1.565), 'RB1': (.545, -1.46, 1.535),
    # windscreen base and rear window base
    'WB0': (0, 1.14, 1.115), 'WBm': (.42, 1.11, 1.110), 'WB1': (.725, .98, 1.095), 'GB0': (0, -2.075, 1.170), 'GB1': (.665, -2.00, 1.165),
    # side window outline: w = bottom, t = top (a/b either side of the door pillar)
    'w0': (.765, -1.49, 1.215), 'w1': (.792, -1.38, 1.175), 'w2a': (.806, -.33, 1.130), 'w2b': (.806, -.21, 1.125), 'w3': (.785, .84, 1.080),
    't0': (.628, -1.20, 1.450), 't1a': (.648, -.34, 1.483), 't1b': (.648, -.22, 1.480), 't2': (.630, .27, 1.455),
    # shoulder
    'h1': (.832, -1.88, 1.105), 'h2': (.862, -1.38, 1.065), 'h3': (.874, -.26, 1.030), 'h4': (.866, .98, .985),
    # doors
    'd1': (.888, -.84, .680), 'd2': (.894, -.24, .665), 'd3': (.888, .84, .665), 'l1': (.876, -.78, .430), 'l2': (.876, .80, .430),
    # bonnet
    'HC': (0, 1.62, 1.050), 'HE': (.705, 1.52, 1.020), 'HM0': (0, 2.00, .975), 'HM1': (.50, 1.92, .965), 'HL': (0, 2.205, .875),
    # headlight outline
    'P1': (.862, 1.54, .985), 'P12': (.775, 1.86, .940), 'P2': (.46, 2.135, .870), 'P3': (.42, 2.195, .765), 'P4': (.835, 1.915, .790),
    # nose
    'G0': (0, 2.245, .735), 'Q0': (0, 2.258, .565), 'Q1': (.55, 2.185, .565), 'Q2': (.60, 2.155, .310), 'Q3': (0, 2.262, .310),
    'N2': (.868, 1.900, .430), 'Z0': (0, 2.225, .255), 'Z1': (.60, 2.115, .255), 'Z2': (.850, 1.880, .270),
    # tail: tailgate lip, lamp outline, bumper crease, bumper foot
    'DE0': (0, -2.125, 1.120), 'DE1': (.675, -2.045, 1.115),
    'LT0': (0, -2.140, 1.090), 'LT1': (.32, -2.120, 1.090), 'LT2': (.795, -2.010, 1.095), 'T': (.872, -1.690, .990),
    'LB0': (0, -2.160, .965), 'LB1': (.42, -2.135, .965), 'LB2': (.825, -2.030, .960), 'LBs': (.878, -1.860, .950),
    'B0': (0, -2.172, .660), 'B1': (.62, -2.130, .660),  # foot of the tailgate
    'C0': (0, -2.195, .630), 'C1': (.68, -2.150, .630), 'C2': (.868, -2.020, .600), 'C3': (.892, -1.800, .640),
    'E0': (0, -2.195, .330), 'E1': (.62, -2.155, .330), 'E2': (.866, -2.020, .340),
    'F0': (0, -2.110, .270), 'F1': (.60, -2.080, .270), 'F2': (.840, -1.970, .275),
}
ARCH = [(-.405, .27), (-.395, .47), (-.285, .655), (-.110, .750), (.110, .750), (.285, .655), (.395, .47), (.405, .27)]
# the black guard round each arch: its outer edge, point for point
GUARD = [(-.500, .275), (-.480, .520), (-.360, .765), (-.180, .865), (.180, .865), (.360, .765), (.480, .520), (.500, .275)]

BODY = '''RF0 RF1 RM1 RM0|RM0 RM1 RB1 RB0
RF1 t2 t1b RM1|RM1 t1b t1a|RM1 t1a t0 RB1|RF1 WB1 w3 t2|RB1 t0 w0 GB1
GB1 w0 w1 h2|GB1 h2 h1|GB1 h1 LT2 DE1|DE1 LT2 LT1
w1 w2a h3 h2|w2a w2b h3|w2b w3 h4 h3|WB1 h4 w3
h2 h3 d2 d1|h3 h4 d3 d2|d1 d2 l1|d2 l2 l1|d2 d3 l2
h2 d1 r5|r5 d1 l1 r6|h2 r5 r4|h2 r4 r3 h1|h1 r3 T|T r3 r2|T r2 C3|C3 r2 r1
h4 f2 d3|h4 f3 f2|h4 P1 f4 f3|P1 f5 f4|d3 f2 f1 l2
HE P12 HM1|HM1 P12 P2|WB1 h4 P1 HE|HE P1 P12'''
SILL = 'l1 l2 f0 r7|r6 l1 r7|l2 f1 f0'  # black, like the guards
BONNET = 'WB0 WBm HC|WBm HE HC|WBm WB1 HE|HC HE HM1 HM0|HM0 HM1 P2 HL'
TAILGATE = 'GB0 GB1 DE1 DE0|DE0 DE1 LT1 LT0|LT0 LT1 LB1 LB0|LB0 LB1 B1 B0'
REAR_WINDOW = 'RB0 RB1 GB1 GB0'
BUMPER_FRONT = 'P3 G0 Q0 Q1|P3 Q1 P4|Q1 N2 P4|P1 P4 f5|P4 f6 f5|P4 N2 f7 f6'
CHIN = 'Q0 Q1 Q2 Q3|Q1 Q2 N2|Q3 Q2 Z1 Z0|Q2 N2 Z2 Z1|N2 f7 Z2'
BUMPER_REAR = 'LB1 C1 B1|B0 B1 C1 C0|LB1 LB2 C2 C1|LB2 LBs C3 C2|LBs T C3'
HEEL = 'C0 C1 E1 E0|C1 C2 E2 E1|C2 C3 r1 E2|E2 r1 r0 F2|E0 E1 F1 F0|E1 E2 F2 F1'
GLASS = 'RF0 RF1 WBm WB0|RF1 WB1 WBm|w0 w1 w2a t0|w2a t1a t0|w2b w3 t2 t1b'
PILLAR = 'w2a w2b t1b t1a'
NOSE = 'P2 HL G0 P3'
HEADLIGHT = 'P1 P12 P4|P2 P3 P4|P2 P4 P12'
TAILLIGHT = 'LT1 LT2 LB1|LT2 LB2 LB1|LT2 LBs LB2|LT2 T LBs|LT2 h1 T'
FLOOR = 'Z0 Z1 Z2 f7|F0 F1 F2 r0'


def draw(px, line, grid):
    SIDE, TOP, FRONT, REAR = views()
    gap = .42
    side = lambda *yz: [(0, y, z) for y, z in yz]
    line(SIDE, side((-1.30, 1.17), (-1.27, .98), (-1.05, .78), (-.86, .56), (-.80, .44), (.84, .44), (.89, .70), (.88, 1.09)), 1.8, gap)
    line(SIDE, side((-.27, 1.13), (-.25, .70), (-.25, .44)), 1.8, gap)
    for s in (1, -1):
        line(TOP, [(s * P[k][0], P[k][1], 0) for k in ('WB1', 'HE', 'HM1', 'P2')], 3, .45)  # bonnet: the line straddles the real edge
        line(TOP, [(s * P[k][0], P[k][1], 0) for k in ('GB1', 'DE1')], 3, .45)
        line(REAR, [(s * P[k][0], 0, P[k][2]) for k in ('LB1', 'B1', 'B0')], 3, gap)
        line(REAR, [(0, 0, .885), (s * .30, 0, .885), (s * .40, 0, .745)], 3, .62)  # the recess for the plate
    line(REAR, [(-.30, 0, .888), (.30, 0, .888)], 4, .2)
    # the honeycomb: dark six-sided holes in the paint, in rows that shift by half a cell, narrowing towards the top
    gx, gy = grid
    x, z = (gx - FRONT[0]) / lowpoly.SCALE - 1.05, 1.2 - (gy - FRONT[1]) / lowpoly.SCALE
    wide, tall = .094, .040
    for row in range(4):
        zc = .588 + row * tall
        u = np.abs((x / wide + (row % 2) * .5 + .5) % 1 - .5) * wide
        cell = np.abs(np.floor(x / wide + (row % 2) * .5 + .5) - (row % 2) * .5) * wide  # how far out this hole's middle is
        v = np.abs(z - zc)
        hole = np.clip((.0125 - v) * lowpoly.SCALE + .5, 0, 1) * np.clip((.037 - v * .75 - u) * lowpoly.SCALE + .5, 0, 1) * (cell < .50 - row * .035)
        px[:] = px * (1 - hole[..., None]) + .13 * hole[..., None]


def cabin(p):
    """What the open tailgate shows: the load floor, the backs of the rear seats, and the trim up both sides to the roof."""
    m = p.move
    rb0, rb1, gb1, de1, lt1, lb1, b1, b0 = (tuple(V[k] - m) for k in ('RB0', 'RB1', 'GB1', 'DE1', 'LT1', 'LB1', 'B1', 'B0'))
    top, bar, sill = (.53, -1.10, 1.48), (.56, -1.02, .74), (.56, -2.03, .70)  # behind the seats, and the floor's back corner
    waist = (.60, -1.90, 1.08)
    mid = Vector((0, -1.6, 1.05))
    tub(p, [(rb0, rb1, top, (0, -1.10, 1.51)), (rb1, waist, bar, top), (rb1, gb1, waist), (gb1, de1, waist), (de1, lt1, lb1, waist), (waist, lb1, b1, sill), (waist, sill, bar), (b1, sill, (0, -2.07, .70), b0)], 'carpet', mid)
    p.face([bar, sill, (0, -2.07, .70), (-.56, -2.03, .70), (-.56, -1.02, .74)], 'bay', centre=mid, inward=True)
    p.face([(-.56, -1.02, .74), (.56, -1.02, .74), top, (-.53, -1.10, 1.48)], 'carpet', centre=mid, inward=True)
    for x in (-.29, .27): p.box((x - .24, x + .24), (-1.20, -1.05), (.74, 1.20), 'cover', (.96, .7), 'bf')  # rear seats
    for x in (-.29, .27): p.box((x - .11, x + .11), (-1.18, -1.08), (1.22, 1.36), 'cover', (.9, .7), 'bf')
    p.box((-.42, .42), (-1.75, -1.45), (.735, .742), 'plastic', skip='b')  # the hatch over the repair kit


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    use(P, ARCH, AXLE, (TYRE_R, .215), scale=200, middle=.72, tall=1.66, half=.93, longest=2.30, top=346, ends=732, rim_x=(.862, .890))
    atlas = sheet('kross_atlas', draw)
    paint = material('Body', 'F2F4F7', .42, image=atlas)
    trim = material('Trim', '2B2F36', .7, image=atlas)
    glass = material('Glass', '1A1F27', .16)
    rim = material('Wheels', '7A7F86', .5)
    rubber = material('Tyres', '17191D', .9)
    mech = material('Mechanical', 'FFFFFF', .6, image=atlas)
    number = material('Plate', 'FFFFFF', .5, image=plate_image('STR 4175 R'))
    red, lamp_red = material('Taillights', 'E53935', .4, glow=.8), material('TaillightHousing', '5E1418', .45)
    white, lamp_dark = material('Headlights', 'E8EDEF', .3, glow=.8), material('HeadlightHousing', '2B2F36', .5)

    root = bpy.data.objects.new('Kross', None)
    bpy.context.collection.objects.link(root)
    parts = []

    def part(name, origin=(0, 0, 0), parent=None):
        parts.append(Part(name, origin, parent))
        return parts[-1]

    body = part('Body'); body.named(BODY, paint); body.named(SILL, trim)
    bonnet = part('Bonnet', (0, V['WB1'].y, V['WB1'].z)); bonnet.named(BONNET, paint)
    # The tailgate hinges at the back of the roof and takes the rear window with it: turn about X, - to open.
    lid = part('Boot_Lid', (0, V['RB1'].y, V['RB1'].z)); lid.named(TAILGATE, paint); lid.named(REAR_WINDOW, glass)
    front = part('Bumper_Front'); front.named(BUMPER_FRONT, paint); front.named(CHIN, trim)
    rear = part('Bumper_Rear'); rear.named(BUMPER_REAR, paint); rear.named(HEEL, trim)
    nose = part('Trim'); nose.named(NOSE, paint); nose.named(PILLAR, trim)
    heads = part('Lights_Front'); heads.named(HEADLIGHT, lamp_dark)
    tails = part('Lights_Rear'); tails.named(TAILLIGHT, lamp_red)
    skin = cast(*parts)
    bonnet.lined(); lid.lined()

    # Guards round the arches. The end nearer the bumper goes with it when it comes off.
    for a, axle, owners in (('f', AXLE, (body,) * 4 + (front,) * 3), ('r', -AXLE, (rear,) * 3 + (body,) * 4)):
        edge, outer = [], []
        for i, ((dy, z), (gy, gz)) in enumerate(zip(ARCH, GUARD)):
            q = skin((3, axle + gy, gz), (-1, 0, 0))
            edge.append(Vector((.9125, axle + dy, z))); outer.append(Vector(((q.x if q else .862) + .012, axle + gy, gz)))
        for i, owner in enumerate(owners):
            c = Vector((.5, axle, .35))
            both_sides(owner, [edge[i], edge[i + 1], outer[i + 1], outer[i]], trim, c)
            both_sides(owner, [outer[i], outer[i + 1], outer[i + 1] - Vector((.03, 0, 0)), outer[i] - Vector((.03, 0, 0))], trim, c)
            both_sides(owner, [edge[i], edge[i + 1], V[f'{a}{i + 1}'], V[f'{a}{i}']], trim, c, True)

    # Front: a black bar between the lamps with the blank oval on it, corner vents, the wide lower intake and a silver plate under it.
    lay(front, skin, 'front', [(.735, .66), (.80, .66), (.815, .47), (.76, .455)], trim)
    bar = [skin((x, 4, z), (0, -1, 0)) + Vector((0, .012, 0)) for x, z in ((-.46, .855), (0, .860), (.46, .855), (.46, .822), (0, .824), (-.46, .822))]
    nose.face(bar, trim)
    q = skin((0, 4, .80), (0, -1, 0)).y
    nose.face(oval(0, q + .016, .800, .150, .078, 10, -.22), trim, centre=Vector((0, 1.5, .8)))
    nose.face(oval(0, q + .023, .800, .110, .052, 10, -.22), rim, centre=Vector((0, 1.5, .8)))
    lay(front, skin, 'front', [(0, .392), (.49, .392), (.545, .315), (0, .315)], 'alloy', .014)

    # Back: reflectors in the black corners and a silver plate low in the middle.
    lay(rear, skin, 'rear', [(.70, .555), (.80, .570), (.815, .475), (.755, .455)], lamp_red)
    both(rear, [(x, -(2.206 - .10 * x ** 2) - (z - .43) * -.05, z) for x, z in ((0, .435), (.50, .435), (.59, .305), (0, .305))], 'alloy')

    for tag, owner, y, z, lean, s in (('Front', front, 2.272, .468, .002, 1), ('Rear', lid, -2.172, .800, .002, -1)):
        q = part(f'Plate_{tag}', (0, y, z), owner)  # its texture fills the face, so the game's own plate drawing can replace it
        w, h, c = .26, .0585, Vector((0, y - s * .1, z))
        at = lambda x, up, d: (-x * s, y + s * d + lean * up, z + up * h)  # x runs left to right as read
        f = [at(-w, -1, .012), at(w, -1, .012), at(w, 1, .012), at(-w, 1, .012)]
        b = [at(-w, -1, -.03), at(w, -1, -.03), at(w, 1, -.03), at(-w, 1, -.03)]
        q.face(f[::-1] if s > 0 else f, number, centre=c, uvs=[(0, 1), (1, 1), (1, 0), (0, 0)] if s > 0 else [(0, 0), (1, 0), (1, 1), (0, 1)])
        for i in range(4): q.face([f[i], f[(i + 1) % 4], b[(i + 1) % 4], b[i]], 'plastic', centre=Vector((0, y, z)))

    part('Glass').named(GLASS, glass)

    for y, z in ((-1.05, 1.010), (-.06, .985)):  # door handles: a ridge standing off the door
        x = skin((3, y, z), (-1, 0, 0)).x
        a, b = (x - .004, y - .12, z), (x - .004, y + .12, z - .006)
        r0, r1 = (x + .030, y - .09, z + .004), (x + .030, y + .09, z - .002)
        up, dn = .028, .024
        for pts in ([(a[0], a[1], a[2] + up), (b[0], b[1], b[2] + up), r1, r0], [(a[0], a[1], a[2] - dn), (b[0], b[1], b[2] - dn), r1, r0],
                    [(a[0], a[1], a[2] + up), (a[0], a[1], a[2] - dn), r0], [(b[0], b[1], b[2] + up), (b[0], b[1], b[2] - dn), r1]):
            both(nose, pts, paint)

    for s in (1, -1):  # roof rails, and the sills' own shadow line
        nose.pipe([(s * .515, .20, 1.545), (s * .525, .02, 1.615), (s * .530, -.45, 1.640), (s * .520, -1.22, 1.605), (s * .510, -1.40, 1.555)], .019, trim)
    body.face([(-.022, -1.10, 1.585), (.022, -1.10, 1.585), (0, -1.33, 1.655)], paint, centre=Vector((0, -1.2, 1.4)))  # aerial
    for s in (1, -1): body.face([(s * .022, -1.10, 1.585), (s * .022, -1.34, 1.570), (0, -1.36, 1.650), (0, -1.33, 1.655)], paint, centre=Vector((0, -1.22, 1.58)))

    # Spoiler: a wedge over the top of the rear window that lifts with the tailgate.
    rb0, rb1, e0, e1 = V['RB0'] + Vector((0, 0, .004)), V['RB1'] + Vector((0, 0, .004)), Vector((0, -1.800, 1.535)), Vector((.545, -1.735, 1.508))
    drop, c = Vector((0, .03, -.040)), Vector((0, -1.62, 1.52))
    both_sides(lid, [rb0, rb1, e1, e0], paint, c); both_sides(lid, [e0, e1, e1 + drop, e0 + drop], paint, c)
    both_sides(lid, [e0 + drop, e1 + drop, rb1 - Vector((0, .02, .03)), rb0 - Vector((0, .02, .03))], trim, c)
    both_sides(lid, [rb1, e1, e1 + drop, rb1 - Vector((0, .02, .03))], paint, c)

    # Lamps: a bright bar that kinks down at its outer end, front and back.
    lay(heads, skin, 'front', [(.480, .832), (.492, .862), (.755, .922), (.775, .895)], white)
    lay(tails, skin, 'rear', [(.385, 1.015), (.405, 1.050), (.780, 1.072), (.775, 1.035)], red)
    lay(tails, skin, 'rear', [(.735, 1.035), (.785, 1.040), (.815, .980), (.770, .975)], red)
    lay(tails, skin, 'side', [(-1.985, 1.070), (-1.900, 1.055), (-1.850, .985), (-1.895, .980), (-1.930, 1.030), (-1.990, 1.040)], red)

    under = part('Underside')
    for a, axle in (('f', AXLE), ('r', -AXLE)):
        for names in lowpoly.WELLS.split('|'):
            if names[0] == a:
                for s in (1, -1): under.face([(V[k].x * s, V[k].y, V[k].z) for k in names.split()], 'well', centre=Vector((s * .8, axle, .35)), inward=True)
    for names, owner in zip(FLOOR.split('|'), (front, rear)):  # nose and tail, each one face across the car, leaving with its bumper
        half = [V[k] for k in names.split()]
        owner.face(half + [(-p.x, p.y, p.z) for p in half[:0:-1]], 'floor')
    flat = lambda x, y0, y1: under.face([(-x, y0, .27), (x, y0, .27), (x, y1, .27), (-x, y1, .27)], 'floor')
    flat(.862, V['r7'].y, V['f0'].y); flat(.56, V['f0'].y, V['f7'].y); flat(.56, V['r0'].y, V['r7'].y)

    detail = part('Underside_Detail'); detail.move = Vector((0, .09, .065)); lowpoly.underside(detail)
    lift = Vector((0, -.03, .10))
    bay, motor, inverter = part('Engine_Bay'), part('Engine'), part('Engine_Hybrid')
    for p, make in ((bay, lowpoly.engine_bay), (motor, lowpoly.engine), (inverter, lowpoly.engine_hybrid)): p.move = lift; make(p)
    cabin(part('Boot_Bay'))
    back, tail = part('Behind_Front'), part('Behind_Rear')
    back.move = tail.move = Vector((0, 0, .06))
    lowpoly.behind(back, 1, nose=(1.725, 1.985, .50, .66)); lowpoly.behind(tail, -1, tail=(1.725, 2.015, .66, .60))

    for tag, s in (('R', 1), ('L', -1)):  # the game puts its own mirrors, with a picture in them, where these are
        up = Vector((s * .012, -.09, .135))
        m = part(f'Mirror_{tag}', Vector((s * .80, .74, .93)) + up); m.move = up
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
        parts.append(wheel(f'Wheel_{tag}', x * TRACK_HALF, y * AXLE, (rubber, rim), 9))

    save('Kross', parts, root, mech, HERE)


def both_sides(p, pts, mat, centre, inward=False):
    """A face and its mirror image, each turned away from (or, inward, towards) a centre on its own side."""
    for s in (1, -1): p.face([(q[0] * s, q[1], q[2]) for q in pts], mat, centre=Vector((centre.x * s, centre.y, centre.z)), inward=inward)


main()

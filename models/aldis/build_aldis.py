"""Builds the low-poly Aldis saloon and writes aldis.blend and aldis.glb next to this file.

    blender --background --factory-startup --python models/aldis/build_aldis.py

Blender axes: +Y is the nose, +X the car's right, +Z up, origin on the road midway between the axles.
The glTF export turns that into the game's axes: nose at -Z, right at +X, up +Y. Metres throughout.
Points below are for the right-hand side; the left is mirrored from them.
"""
import math
import os

import bpy
import numpy as np
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
LENGTH, WIDTH, HEIGHT, WHEELBASE = 4.63, 1.78, 1.435, 2.70
AXLE, TYRE_R, TYRE_W, TRACK_HALF = WHEELBASE / 2, 0.33, 0.20, 0.772
TEX = 1024

# ---------------------------------------------------------------- points (right-hand side)
P = {
    # roof, front to back: 0 = centre line, 1 = edge
    'RF0': (0, .30, 1.388), 'RF1': (.575, .25, 1.362), 'RM0': (0, -.40, 1.435), 'RM1': (.60, -.40, 1.408),
    'RB0': (0, -1.19, 1.392), 'RB1': (.56, -1.14, 1.366),
    # windscreen base and rear screen base
    'WB0': (0, 1.16, .985), 'WBm': (.44, 1.125, .981), 'WB1': (.735, .99, .965), 'GB0': (0, -1.90, 1.09), 'GB1': (.66, -1.83, 1.078),
    # side window outline: w = bottom, t = top (a/b either side of the door pillar)
    'w0': (.752, -1.35, 1.075), 'w1': (.788, -1.24, 1.032), 'w2a': (.805, -.30, 1.000), 'w2b': (.805, -.20, .996), 'w3': (.792, .93, .945),
    't0': (.640, -.84, 1.328), 't1a': (.655, -.36, 1.356), 't1b': (.655, -.24, 1.354), 't2': (.632, .22, 1.325),
    # shoulder crease
    'h1': (.835, -1.90, .940), 'h2': (.858, -1.24, .955), 'h3': (.866, -.24, .915), 'h4': (.860, .99, .855),
    # doors
    'd1': (.884, -.92, .600), 'd2': (.890, -.24, .585), 'd3': (.884, .92, .575), 'l1': (.868, -.83, .385), 'l2': (.868, .87, .320),
    # bonnet
    'HC': (0, 1.60, .925), 'HE': (.715, 1.56, .880), 'HM0': (0, 2.02, .858), 'HM1': (.50, 1.96, .845), 'HL': (0, 2.235, .755),
    # headlight outline
    'P1': (.846, 1.60, .800), 'P12': (.755, 1.90, .775), 'P2': (.50, 2.135, .735), 'P3': (.41, 2.232, .620), 'P4': (.808, 1.985, .635),
    # nose
    'G0': (0, 2.290, .600), 'Q0': (0, 2.300, .550), 'Q1': (.465, 2.232, .550), 'Q2': (.60, 2.195, .265), 'Q3': (0, 2.290, .265),
    'N2': (.835, 1.995, .265), 'Z0': (0, 2.315, .205), 'Z1': (.61, 2.225, .205), 'Z2': (.835, 1.985, .200),
    # tail: boot lip, lamp outline, bumper crease, bumper foot
    'DE0': (0, -2.285, 1.045), 'DE1': (.675, -2.195, 1.030),
    'LT0': (0, -2.255, .940), 'LT1': (.27, -2.240, .945), 'LT2': (.765, -2.165, .950), 'T': (.862, -1.86, .865),
    'LB0': (0, -2.285, .815), 'LB1': (.42, -2.255, .820), 'LB2': (.795, -2.195, .795), 'LBs': (.868, -2.00, .785),
    'B0': (0, -2.311, .660), 'B1': (.48, -2.288, .660),  # foot of the boot lid
    'C0': (0, -2.315, .630), 'C1': (.64, -2.285, .630), 'C2': (.855, -2.170, .630), 'C3': (.888, -1.80, .655),
    'E0': (0, -2.305, .330), 'E1': (.62, -2.270, .330), 'E2': (.850, -2.150, .330),
    'F0': (0, -2.245, .245), 'F1': (.60, -2.220, .245), 'F2': (.825, -2.110, .240),
}
ARCH = [(-.372, .20), (-.365, .43), (-.255, .615), (-.092, .705), (.092, .705), (.255, .615), (.365, .43), (.372, .20)]
for name, axle in (('f', AXLE), ('r', -AXLE)):
    for i, (dy, z) in enumerate(ARCH):
        rim = i in (0, 7)
        P[f'{name}{i}'] = (.850 if rim else .888, axle + dy, .24 if name == 'r' and i == 0 else z)
        P[f'{name}{i}i'] = (.56, axle + dy, P[f'{name}{i}'][2])  # inner edge of the wheel well
V = {k: Vector(v) for k, v in P.items()}

BODY = '''RF0 RF1 RM1 RM0|RM0 RM1 RB1 RB0
RF1 t2 t1b RM1|RM1 t1b t1a|RM1 t1a t0 RB1|RF1 WB1 w3 t2|RB1 t0 w0 GB1
GB1 w0 w1 h2|GB1 h2 h1|GB1 h1 LT2 DE1|DE1 LT2 LT1
w1 w2a h3 h2|w2a w2b h3|w2b w3 h4 h3|WB1 h4 w3
h2 h3 d2 d1|h3 h4 d3 d2|d1 d2 l1|d2 l2 l1|d2 d3 l2|l1 l2 f0 r7
h2 d1 r5|r5 d1 l1 r6|r6 l1 r7|h2 r5 r4|h2 r4 r3 h1|h1 r3 T|T r3 r2|T r2 C3|C3 r2 r1
h4 f2 d3|h4 f3 f2|h4 P1 f4 f3|P1 f5 f4|d3 f2 f1 l2|l2 f1 f0
HE P12 HM1|HM1 P12 P2|WB1 h4 P1 HE|HE P1 P12'''
BONNET = 'WB0 WBm HC|WBm HE HC|WBm WB1 HE|HC HE HM1 HM0|HM0 HM1 P2 HL'
BOOT_LID = 'GB0 GB1 DE1 DE0|DE0 DE1 LT1 LT0|LT0 LT1 LB1 LB0|LB0 LB1 B1 B0'
BUMPER_FRONT = 'P3 G0 Q0 Q1|P3 Q1 P4|Q1 Q2 N2|Q1 N2 P4|Q3 Q2 Z1 Z0|Q2 N2 Z2 Z1|N2 f7 Z2|P1 P4 f5|P4 f6 f5|P4 N2 f7 f6'
BUMPER_REAR = 'LB1 C1 B1|B0 B1 C1 C0|LB1 LB2 C2 C1|LB2 LBs C3 C2|LBs T C3|C0 C1 E1 E0|C1 C2 E2 E1|C2 C3 r1 E2|E2 r1 r0 F2|E0 E1 F1 F0|E1 E2 F2 F1'
GLASS = 'RF0 RF1 WBm WB0|RF1 WB1 WBm|RB0 RB1 GB1 GB0|w0 w1 w2a t0|w2a t1a t0|w2b w3 t2 t1b'
PILLAR = 'w2a w2b t1b t1a'
GRILLE = 'P2 HL G0 P3'
LOWER_GRILLE = 'Q0 Q1 Q2 Q3'  # comes away with the bumper
HEADLIGHT = 'P1 P12 P4|P2 P3 P4|P2 P4 P12'
TAILLIGHT = 'LT1 LT2 LB1|LT2 LB2 LB1|LT2 LBs LB2|LT2 T LBs|LT2 h1 T'
WELLS = '|'.join(f'{a}{i} {a}{i + 1} {a}{i + 1}i {a}{i}i' for a in 'fr' for i in range(7)) + '|' + '|'.join(' '.join(f'{a}{i}i' for i in range(8)) for a in 'fr')
FLOOR = 'Z0 Z1 Z2 f7|F0 F1 F2 r0'

# ---------------------------------------------------------------- materials (sheet palette)
def linear(c): return c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4


def material(name, hexa, rough, metal=0.0, glow=0.0, image=None):
    m = bpy.data.materials.new(name)
    m.use_backface_culling = True
    rgb = [linear(int(hexa[i:i + 2], 16) / 255) for i in (0, 2, 4)] + [1]
    m.diffuse_color = rgb
    nodes, links = m.node_tree.nodes, m.node_tree.links
    b = next(n for n in nodes if n.type == 'BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value = rgb
    b.inputs['Roughness'].default_value, b.inputs['Metallic'].default_value = rough, metal
    if glow:
        b.inputs['Emission Color'].default_value, b.inputs['Emission Strength'].default_value = rgb, glow
    if image:  # texture x colour, which glTF keeps as a texture and a factor: the game can repaint by setting material.color
        t, mix = nodes.new('ShaderNodeTexImage'), nodes.new('ShaderNodeMix')
        t.image, mix.data_type, mix.blend_type = image, 'RGBA', 'MULTIPLY'
        mix.inputs[0].default_value = 1
        colour = [s for s in mix.inputs if s.type == 'RGBA']
        colour[1].default_value = rgb
        links.new(t.outputs['Color'], colour[0])
        links.new(next(s for s in mix.outputs if s.type == 'RGBA'), b.inputs['Base Color'])
    return m


# ---------------------------------------------------------------- texture: side, top, front and rear projections on one sheet
SCALE = 215  # pixels per metre
SIDE, TOP, FRONT, REAR = (14, 8), (14, 322), (14, 716), (520, 716)


def pixel(view, x, y, z):
    ox, oy = view
    if view is SIDE: return ox + (y + 2.32) * SCALE, oy + (1.44 - z) * SCALE
    if view is TOP: return ox + (y + 2.32) * SCALE, oy + (x + .89) * SCALE
    if view is FRONT: return ox + (x + 1.05) * SCALE, oy + (1.2 - z) * SCALE
    return ox + (x + 1.05) * SCALE, oy + (1.2 - z) * SCALE


def texture():
    px = np.ones((TEX, TEX, 3), dtype=np.float64)
    gy, gx = np.mgrid[0:TEX, 0:TEX] + .5

    def line(view, pts, width, shade):
        q = [pixel(view, *p) for p in pts]
        for (ax, ay), (bx, by) in zip(q, q[1:]):
            dx, dy = bx - ax, by - ay
            t = np.clip(((gx - ax) * dx + (gy - ay) * dy) / (dx * dx + dy * dy), 0, 1)
            a = np.clip(width / 2 + .5 - np.hypot(gx - ax - t * dx, gy - ay - t * dy), 0, 1)[..., None]
            px[:] = px * (1 - a) + np.minimum(px, shade) * a

    gap = .42
    side = lambda *yz: [(0, y, z) for y, z in yz]
    line(SIDE, side((-1.24, 1.03), (-1.20, .85), (-.95, .47), (-.82, .27), (.87, .25), (.90, .60), (.91, .94)), 1.8, gap)
    line(SIDE, side((-.25, 1.0), (-.23, .60), (-.23, .26)), 1.8, gap)
    for s in (1, -1):
        line(TOP, [(s * P[k][0], P[k][1], 0) for k in ('WB1', 'HE', 'HM1', 'P2')], 3, .45)  # bonnet: the line straddles the real edge
        line(TOP, [(s * P[k][0], P[k][1], 0) for k in ('GB1', 'DE1')], 3, .45)
        line(REAR, [(s * P[k][0], 0, P[k][2]) for k in ('LB1', 'B1', 'B0')], 3, gap)  # boot
        line(REAR, [(0, 0, .930), (s * .30, 0, .930)], 4, .16)
    for z in (.305, .355, .405, .455, .505):  # grille slats
        x = .60 - (z - .265) * .474 - .025  # stops short of the grille's slanting ends
        line(FRONT, [(-x, 0, z), (x, 0, z)], 4, .38)
    for name, hexa in SWATCHES.items():
        x = 40 * list(SWATCHES).index(name)
        px[984:1020, x + 2:x + 38] = [int(hexa[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return image('aldis_atlas', px)


# Flat colours for everything mechanical, as a strip of squares along the foot of the sheet: one material, one draw call per part.
SWATCHES = {'floor': '3C424A', 'well': '14171B', 'bay': '596069', 'steel': '8C949C', 'alloy': 'A9AFB4', 'iron': '565C63', 'rust': '6E5546', 'plastic': '292C31',
            'cover': '3B4047', 'hose': '1A1C1F', 'orange': 'E8731A', 'tank': 'C9CCBE', 'red': 'B3261E', 'carpet': '5E636B', 'rubber': '17191D', 'brass': 'B79A4B'}


def swatch(name): return (20 + 40 * list(SWATCHES).index(name)) / TEX, 1 - 1002 / TEX


# A plain stroke alphabet, just enough for the plate: letters 1 wide and 2 tall.
STROKES = {'S': [(1, 1.75), (.8, 2), (.2, 2), (0, 1.8), (0, 1.25), (.2, 1.05), (.8, .95), (1, .75), (1, .2), (.8, 0), (.2, 0), (0, .25)],
           'T': [(0, 2), (1, 2), None, (.5, 2), (.5, 0)], 'R': [(0, 0), (0, 2), (.8, 2), (1, 1.8), (1, 1.2), (.8, 1), (0, 1), None, (.5, 1), (1, 0)],
           '4': [(.75, 0), (.75, 2), (0, .6), (1, .6)], '1': [(.15, 1.6), (.55, 2), (.55, 0)], '7': [(0, 2), (1, 2), (.35, 0)],
           '5': [(.95, 2), (.1, 2), (.05, 1.1), (.75, 1.2), (1, .95), (1, .25), (.8, 0), (.2, 0), (0, .2)]}


def stroke(px, ax, ay, bx, by, width, colour):
    h, w = px.shape[:2]
    gy, gx = np.mgrid[0:h, 0:w] + .5
    dx, dy = bx - ax, by - ay
    t = np.clip(((gx - ax) * dx + (gy - ay) * dy) / (dx * dx + dy * dy), 0, 1)
    a = np.clip(width / 2 + .5 - np.hypot(gx - ax - t * dx, gy - ay - t * dy), 0, 1)[..., None]
    px[:] = px * (1 - a) + np.array(colour) * a


def image(name, px):
    h, w = px.shape[:2]
    rgba = np.ones((h, w, 4), dtype=np.float32)
    rgba[..., :3] = px[::-1]
    img = bpy.data.images.new(name, w, h)
    img.pixels.foreach_set(rgba.ravel())
    img.update()
    img.pack()
    return img


def plate_image(text):
    """White on black at 512 x 116, the size the game draws its own plates."""
    px = np.full((116, 512, 3), .047)
    cell, x = 50, (512 - 50 * len(text) + 18) / 2
    for ch in text:
        pts = STROKES.get(ch, [])
        for a, b in zip(pts, pts[1:]):
            if a and b: stroke(px, x + a[0] * 32, 90 - a[1] * 32, x + b[0] * 32, 90 - b[1] * 32, 10, (.95, .95, .95))
        x += cell
    return image('aldis_plate', px)


def uv(co, n):
    """Every face takes the sheet view it faces most squarely."""
    ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
    view = SIDE if ax >= max(ay, az) else TOP if az > ay else FRONT if n.y > 0 else REAR
    u, v = pixel(view, *co)
    return u / TEX, 1 - v / TEX


# ---------------------------------------------------------------- mesh building
def spine(c): return Vector((0, max(-1.3, min(1.3, c.y)), .62))


class Part:
    """Flat-shaded faces, turned to point away from a centre, that become one object."""
    def __init__(self, name, origin=(0, 0, 0), parent=None):
        self.name, self.origin, self.parent, self.faces = name, Vector(origin), parent, []

    def face(self, pts, mat, centre=None, inward=False, uvs=None):
        pts = [Vector(p) for p in pts]
        n = Vector()
        for a, b in zip(pts, pts[1:] + pts[:1]): n += a.cross(b)
        mid = sum(pts, Vector()) / len(pts)
        if (n.dot(mid - (centre if centre is not None else spine(mid))) < 0) != inward: 
            pts.reverse()
            if uvs: uvs = uvs[::-1]
        self.faces.append((pts, mat, uvs))

    def lined(self):
        """Adds the inside of a panel, so it still has two sides once it is off the car."""
        normals = {}
        for pts, _, _ in self.faces:
            n = sum((a.cross(b) for a, b in zip(pts, pts[1:] + pts[:1])), Vector()).normalized()
            for q in pts: normals[tuple(q)] = normals.get(tuple(q), Vector()) + n
        self.faces += [([q - normals[tuple(q)].normalized() * .012 for q in reversed(pts)], mat, None) for pts, mat, _ in self.faces]

    def box(self, x, y, z, col, top=(1, 1), skip=''):
        """A box between pairs of x, y and z, its top narrowed by `top`. skip leaves out sides no one sees: b(ottom) t(op) l r f(ront) k(back)."""
        cx, cy, hx, hy = sum(x) / 2, sum(y) / 2, (x[1] - x[0]) / 2, (y[1] - y[0]) / 2
        q = [(cx + i * hx * (top[0] if k else 1), cy + j * hy * (top[1] if k else 1), z[k]) for k in (0, 1) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        c = Vector((cx, cy, sum(z) / 2))
        for side, ids in {'b': (0, 1, 2, 3), 't': (4, 5, 6, 7), 'k': (0, 1, 5, 4), 'r': (1, 2, 6, 5), 'f': (2, 3, 7, 6), 'l': (3, 0, 4, 7)}.items():
            if side not in skip: self.face([q[i] for i in ids], col, centre=c)

    def pipe(self, pts, rad, col, n=4, caps=False):
        """A straight-sided tube through points."""
        pts, rings = [Vector(p) for p in pts], []
        for i, p in enumerate(pts):
            d = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
            u = d.cross(Vector((0, 0, 1)) if abs(d.z) < .9 else Vector((0, 1, 0))).normalized()
            v = u.cross(d)
            rings.append([p + (u * math.cos(t) + v * math.sin(t)) * rad for t in (2 * math.pi * (k + .5) / n for k in range(n))])
        for i in range(len(pts) - 1):
            for k in range(n):
                j = (k + 1) % n
                self.face([rings[i][k], rings[i][j], rings[i + 1][j], rings[i + 1][k]], col, centre=(pts[i] + pts[i + 1]) / 2)
        if caps:
            for e, o in ((0, 1), (-1, -2)): self.face(rings[e], col, centre=pts[o])

    def named(self, spec, mat, **kw):
        """Both sides of faces written as point names."""
        for names in spec.replace('\n', '|').split('|'):
            pts = [V[k] for k in names.split()]
            for s in (1, -1): self.face([(p.x * s, p.y, p.z) for p in pts], mat, **kw)

    def build(self, parent, mech):
        verts, index, polys, mats, slots, maps = [], {}, [], [], [], []
        for pts, mat, uvs in self.faces:
            if isinstance(mat, str): mat, uvs = mech, [swatch(mat)] * len(pts)  # a colour name
            ids = []
            for p in pts:
                key = tuple(round(c, 5) for c in p)
                if key not in index:
                    index[key] = len(verts)
                    verts.append(p - self.origin)
                ids.append(index[key])
            if mat not in mats: mats.append(mat)
            polys.append(ids)
            maps.append(uvs)
            slots.append(mats.index(mat))
        me = bpy.data.meshes.new(self.name)
        me.from_pydata(verts, [], polys)
        for m in mats: me.materials.append(m)
        layer = me.uv_layers.new(name='UVMap')
        for poly, slot, uvs in zip(me.polygons, slots, maps):
            poly.material_index, poly.use_smooth = slot, False
            for k, li in enumerate(poly.loop_indices):
                layer.data[li].uv = uvs[k] if uvs else uv(me.vertices[me.loops[li].vertex_index].co + self.origin, poly.normal)
        me.validate()
        ob = bpy.data.objects.new(self.name, me)
        ob.location, ob.parent = self.origin - (self.parent.origin if self.parent else Vector()), bpy.data.objects[self.parent.name] if self.parent else parent
        bpy.context.collection.objects.link(ob)
        return ob


def on(tri, *weights, lift=.004):
    """Points on a named triangle, lifted just clear of it, for details laid on a panel."""
    a, b, c = (V[k] for k in tri.split())
    n = (b - a).cross(c - a).normalized()
    if n.dot(a - spine(a)) < 0: n = -n
    return [(a * u + b * v + c * w) / (u + v + w) + n * lift for u, v, w in weights]


def both(part, pts, mat, **kw):
    for s in (1, -1): part.face([(p[0] * s, p[1], p[2]) for p in pts], mat, **kw)


def oval(cx, cy, cz, rx, rz, n, tilt=0.0):
    out = []
    for i in range(n):
        a = 2 * math.pi * (i + .5) / n
        out.append((cx + rx * math.cos(a), cy + rz * math.sin(a) * tilt, cz + rz * math.sin(a)))
    return out


def underside(p):
    """What shows when the car is on its side or roof."""
    p.face([(-.13, .95, .194), (.13, .95, .194), (.13, -.35, .194), (.42, -.62, .194), (-.42, -.62, .194), (-.13, -.35, .194)], 'iron')  # tunnel heat shield
    for s in (1, -1):
        p.box((.66 * s - .05, .66 * s + .05), (-.90, .90), (.21, .168), 'plastic', (.7, .97), 'b')  # sill rails
        p.box((.30 * s - .11, .30 * s + .11), (-.28, .86), (.21, .180), 'plastic', (.85, .92), 'b')  # floor stiffeners
        for y in (AXLE, -AXLE):  # wishbones out to the hubs
            p.face([(s * .22, y + .17, .172), (s * .22, y + .06, .172), (s * .67, y - .03, .215), (s * .67, y + .05, .215)], 'steel')
            p.face([(s * .22, y - .20, .172), (s * .22, y - .11, .172), (s * .67, y + .03, .218), (s * .67, y - .05, .218)], 'steel')
    p.box((-.46, .46), (1.02, 1.13), (.21, .160), 'iron', (.9, .6), 'b')  # subframe
    p.box((-.50, .50), (-1.44, -1.28), (.21, .160), 'iron', (.9, .6), 'b')  # rear crossmember
    p.box((.02, .38), (1.30, 1.64), (.21, .140), 'alloy', (.8, .8), 'b')  # sump
    p.box((-.40, -.02), (1.32, 1.60), (.21, .150), 'steel', (.75, .8), 'b')  # gearbox pan
    p.box((-.50, .50), (1.74, 2.06), (.24, .182), 'plastic', (.92, .85), 'b')  # undertray, up to the panel above it
    p.box((-.52, -.02), (-1.20, -.70), (.21, .148), 'plastic', (.88, .85), 'b')  # fuel tank
    p.pipe([(.05, 1.28, .170), (.05, .86, .165)], .026, 'rust')
    p.box((-.03, .13), (.50, .86), (.21, .138), 'steel', (.75, .85), 'b')  # catalyst
    p.pipe([(.05, .50, .165), (.10, -.95, .165), (.34, -1.32, .140), (.38, -1.74, .170)], .026, 'rust')
    p.box((.14, .60), (-2.04, -1.74), (.24, .150), 'steel', (.88, .8), 'b')  # silencer
    p.pipe([(.50, -2.02, .195), (.50, -2.27, .205)], .028, 'alloy', 6)


def tub(p, faces, col, centre):
    """Lining seen from inside: faces point at the centre."""
    for pts in faces:
        for s in (1, -1): p.face([(x * s, y, z) for x, y, z in pts], col, centre=centre, inward=True)


def engine_bay(p):
    wb0, wbm, wb1, he, hm, p2, hl = (tuple(V[k]) for k in ('WB0', 'WBm', 'WB1', 'HE', 'HM1', 'P2', 'HL'))
    a, b, c, d = (.545, 1.02, .80), (.545, 1.56, .76), (.47, 1.94, .70), (.47, 2.06, .64)  # ledge along the wings
    a0, b0, c0, d0 = ((x, y, .235) for x, y, _ in (a, b, c, d))
    mid = Vector((0, 1.5, .60))
    tub(p, [(wb1, he, b, a), (he, hm, c, b), (hm, p2, d, c), (a, b, b0, a0), (b, c, c0, b0), (c, d, d0, c0)], 'bay', mid)
    tub(p, [(wb1, a, (0, 1.02, .80), wbm), (wbm, (0, 1.02, .80), wb0), (a, a0, (0, 1.02, .235), (0, 1.02, .80))], 'bay', mid)  # bulkhead
    tub(p, [(p2, hl, (0, 2.06, .64), d)], 'plastic', mid)  # slam panel
    p.face([(x * s, y, z) for s, row in ((1, (a0, b0, c0, d0)), (-1, (d0, c0, b0, a0))) for x, y, z in row], 'well', centre=mid, inward=True)
    p.box((-.43, .43), (1.985, 2.05), (.26, .65), 'steel', skip='bf')  # radiator, fan cowl and fan
    p.box((-.45, .45), (1.975, 2.055), (.65, .70), 'plastic', (.97, .7), 'b')
    for x in (-.20, .20):
        p.face([(x + .15 * math.cos(t), 1.978, .46 + .15 * math.sin(t)) for t in (math.pi * k / 4 for k in range(8))], 'plastic', centre=Vector((x, 2.05, .46)))
    for s in (1, -1):  # suspension towers
        ring = [(s * .625 + .062 * math.cos(t), 1.33 + .062 * math.sin(t), .862) for t in (math.pi * k / 3 for k in range(6))]
        p.face(ring, 'steel', centre=Vector((s * .625, 1.33, .7)))
    p.box((-.46, -.24), (1.08, 1.26), (.55, .755), 'plastic', skip='b')  # battery, with its terminals
    p.box((-.44, -.40), (1.10, 1.14), (.755, .785), 'red', skip='b'); p.box((-.30, -.26), (1.10, 1.14), (.755, .785), 'steel', skip='b')
    p.box((.27, .41), (1.04, 1.17), (.72, .80), 'tank', (.8, .8), 'b')  # brake fluid, on the driver's side
    p.box((.32, .45), (1.76, 1.92), (.50, .69), 'tank', (.85, .85), 'b'); p.box((.365, .405), (1.82, 1.86), (.69, .715), 'plastic', skip='b')  # coolant


def engine(p):
    """A 1.8 litre four, set across the car: belts at the car's right, gearbox at its left, inlet forward, exhaust behind."""
    p.box((-.12, .38), (1.32, 1.64), (.25, .62), 'steel', (1, .92), 'b')
    p.box((-.13, .39), (1.33, 1.63), (.62, .71), 'alloy', skip='b')
    p.box((-.10, .36), (1.35, 1.61), (.71, .785), 'cover', (.92, .78), 'b')
    p.face([(.05, 1.44, .787), (.21, 1.44, .787), (.21, 1.52, .787), (.05, 1.52, .787)], 'steel')  # blank name plate
    p.box((.38, .43), (1.35, 1.60), (.26, .74), 'iron', (1, .8), 'bl')  # timing cover
    for y, z, rad, col in ((1.47, .33, .075, 'iron'), (1.60, .52, .055, 'alloy'), (1.38, .55, .045, 'alloy')):  # pulleys
        p.pipe([(.43, y, z), (.465, y, z)], rad, col, 6)
        p.face([(.465, y + rad * math.cos(t), z + rad * math.sin(t)) for t in (math.pi * (k + .5) / 3 for k in range(6))], col, centre=Vector((.4, y, z)))
    p.box((-.44, -.12), (1.36, 1.62), (.25, .54), 'alloy', (.8, .8), 'br')  # gearbox
    p.box((-.08, .34), (1.76, 1.86), (.55, .66), 'plastic', (.95, .7), 'b')  # inlet manifold
    for x in (-.03, .08, .19, .30): p.face([(x - .03, 1.62, .69), (x + .03, 1.62, .69), (x + .03, 1.79, .655), (x - .03, 1.79, .655)], 'cover', centre=Vector((x, 1.7, .5)))
    p.box((-.44, -.16), (1.74, 1.93), (.50, .70), 'plastic', (.9, .9), 'b')  # air box and its trunk
    p.pipe([(-.18, 1.82, .62), (-.07, 1.81, .61)], .045, 'hose', 6)
    p.box((-.06, .32), (1.21, 1.33), (.50, .64), 'rust', (.9, .6), 'bf')  # exhaust manifold
    p.pipe([(.30, 1.66, .64), (.36, 1.82, .60), (.36, 1.98, .60)], .024, 'hose')  # radiator hose
    p.pipe([(.12, 1.40, .775), (.12, 1.36, .80)], .02, 'brass', 6, True)  # oil filler


def engine_hybrid(p):
    """The inverter over the gearbox and its orange cables. Hide this node for a petrol car."""
    p.box((-.44, -.17), (1.36, 1.60), (.56, .73), 'alloy', (.94, .92))
    p.face([(-.40, 1.40, .732), (-.21, 1.40, .732), (-.21, 1.47, .732), (-.40, 1.47, .732)], 'orange')
    for x in (-.38, -.31, -.24): p.pipe([(x, 1.60, .66), (x, 1.67, .62), (x, 1.66, .46), (x, 1.58, .42)], .014, 'orange')
    p.pipe([(-.44, 1.42, .66), (-.485, 1.30, .60), (-.485, 1.04, .50)], .014, 'orange')


def boot_bay(p):
    gb0, gb1, de1, lt1, lb1, b1, b0 = (tuple(V[k]) for k in ('GB0', 'GB1', 'DE1', 'LT1', 'LB1', 'B1', 'B0'))
    i1, i2, j1, j2, j0 = (.545, -1.28, .95), (.545, -2.12, .88), (.545, -1.25, .43), (.545, -2.12, .43), (0, -2.15, .43)
    mid = Vector((0, -1.7, .70))
    tub(p, [(gb0, gb1, i1, (0, -1.28, .95)), (i1, j1, (0, -1.25, .43), (0, -1.28, .95)), (gb1, i1, i2, de1), (i1, j1, j2, i2), (de1, i2, lb1, lt1), (i2, j2, b1, lb1), (b1, j2, j0, b0)], 'carpet', mid)
    p.face([j1, j2, j0, (-j2[0], j2[1], j2[2]), (-j1[0], j1[1], j1[2])], 'bay', centre=mid, inward=True)
    n, c = 10, Vector((0, -1.72, .47))  # spare wheel, lying in the floor
    ring = lambda rad, z: [(c.x + rad * math.cos(t), c.y + rad * math.sin(t), z) for t in (2 * math.pi * k / n for k in range(n))]
    foot, out, inn = ring(.30, .43), ring(.28, .53), ring(.19, .53)
    for k in range(n):
        j = (k + 1) % n
        p.face([foot[k], foot[j], out[j], out[k]], 'rubber', centre=c)
        p.face([out[k], out[j], inn[j], inn[k]], 'rubber', centre=c)
    p.face(ring(.19, .528), 'brass', centre=c)
    p.face([(x * .055, c.y + y * .055, .532) for x, y in ((1, 0), (.5, .87), (-.5, .87), (-1, 0), (-.5, -.87), (.5, -.87))], 'iron', centre=c)


def behind(p, end):
    """The structure a missing bumper uncovers: closing panels, crash beam and, in front, the radiator."""
    side, face, wide, top = (1.725, 2.065, .50, .66) if end > 0 else (-1.725, -2.165, .66, .79)
    c = Vector((0, side - end * .5, .45))
    for s in (1, -1):
        p.face([(s * wide, side, .21), (s * .86, side, .21), (s * .86, side, .62), (s * wide, side, top)], 'well', centre=c)
        p.face([(s * wide, side, .22), (s * wide, face, .24), (s * wide, face, top), (s * wide, side, top)], 'bay', centre=c)
        p.box((s * .40 - .05, s * .40 + .05), tuple(sorted((face, face + end * .05))), (.40, .52), 'iron', skip='bt' + ('k' if end > 0 else 'f'))  # crash cans
    p.face([(-wide, face, .24), (wide, face, .24), (wide, face, top), (-wide, face, top)], 'bay', centre=c)
    p.face([(-wide, side, .24), (wide, side, .24), (wide, face, .24), (-wide, face, .24)], 'floor', centre=c)
    if end > 0: p.face([(-.42, face + .006, .27), (.42, face + .006, .27), (.42, face + .006, .62), (-.42, face + .006, .62)], 'iron', centre=c)
    p.box((-.58, .58), tuple(sorted((face + end * .05, face + end * .085))), (.40, .52), 'steel')


def wheel(name, x, y, mats):
    """Twelve-sided tyre with six dark windows in the rim. Origin at the hub: it spins about its own X."""
    rubber, rim = mats
    s, c = (1 if x > 0 else -1), Vector((x, y, TYRE_R))
    p = Part(name, c)
    n, half = 12, TYRE_W / 2
    grow = 1 / math.cos(math.pi / n) ** .5  # so the flats and corners straddle the true radius

    def at(r, a, out): return c + Vector((s * out, r * math.cos(a), r * math.sin(a)))
    ang = [2 * math.pi * (i + .5) / n for i in range(n)]
    tread, bead = TYRE_R * grow, TYRE_R * .75
    for a, b in zip(ang, ang[1:] + ang[:1]):
        p.face([at(tread, a, -half), at(tread, b, -half), at(tread, b, half * .9), at(tread, a, half * .9)], rubber, centre=c)
        p.face([at(tread, a, half * .9), at(tread, b, half * .9), at(bead, b, half), at(bead, a, half)], rubber, centre=c)
    p.face([at(bead, a, half) for a in ang], rim, centre=c)
    p.face([at(tread, a, -half) for a in ang], rubber, centre=c)
    for k in range(6):
        m = 2 * math.pi * k / 6
        p.face([at(.075, m - .24, half + .003), at(.215, m - .38, half + .003), at(.215, m + .38, half + .003), at(.075, m + .24, half + .003)], rubber, centre=c)
    return p


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    atlas = texture()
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

    root = bpy.data.objects.new('Aldis', None)
    bpy.context.collection.objects.link(root)
    parts = []

    def part(name, origin=(0, 0, 0), parent=None):
        parts.append(Part(name, origin, parent))
        return parts[-1]

    part('Body').named(BODY, paint)
    # Bonnet and boot lid hinge at the glass: turn about X, + to open the bonnet, - to open the boot.
    bonnet = part('Bonnet', (0, V['WB1'].y, V['WB1'].z)); bonnet.named(BONNET, paint); bonnet.lined()
    lid = part('Boot_Lid', (0, V['GB1'].y, V['GB1'].z)); lid.named(BOOT_LID, paint); lid.lined()
    lid.face(oval(0, -2.279, .985, .07, .026, 6, -.33), paint)
    front = part('Bumper_Front'); front.named(BUMPER_FRONT, paint); front.named(LOWER_GRILLE, trim)
    both(front, on('Q1 N2 P4', (.42, .02, .56), (.12, .02, .86), (.06, .86, .08), (.16, .80, .04)), trim)  # corner blade
    rear = part('Bumper_Rear'); rear.named(BUMPER_REAR, paint)
    refl = [(.64, .400), (.80, .400), (.775, .350), (.655, .350)]
    both(rear, [(x, -2.285 + (x - .62) * .52 - .006, z) for x, z in refl], lamp_red)

    for tag, owner, y, z, lean, s in (('Front', front, 2.302, .400, .002, 1), ('Rear', lid, -2.304, .738, .010, -1)):
        q = part(f'Plate_{tag}', (0, y, z), owner)  # its texture fills the face, so the game's own plate drawing can replace it
        w, h, c = .26, .0585, Vector((0, y - s * .1, z))
        at = lambda x, up, d: (-x * s, y + s * d + lean * up, z + up * h)  # x runs left to right as read
        f = [at(-w, -1, .012), at(w, -1, .012), at(w, 1, .012), at(-w, 1, .012)]
        b = [at(-w, -1, -.03), at(w, -1, -.03), at(w, 1, -.03), at(-w, 1, -.03)]
        q.face(f[::-1] if s > 0 else f, number, centre=c, uvs=[(0, 1), (1, 1), (1, 0), (0, 0)] if s > 0 else [(0, 0), (1, 0), (1, 1), (0, 1)])
        for i in range(4): q.face([f[i], f[(i + 1) % 4], b[(i + 1) % 4], b[i]], 'plastic', centre=Vector((0, y, z)))

    part('Glass').named(GLASS, glass)

    grille = part('Trim'); grille.named(GRILLE, trim); grille.named(PILLAR, trim)
    ring = oval(0, 2.292, .640, .175, .085, 8, -.33)
    grille.face(ring, trim)
    badge = oval(0, 2.299, .642, .115, .056, 8, -.33)
    grille.face(badge, rim)
    for y, z in ((-1.02, .868), (-.04, .822)):  # door handles: a ridge standing off the door
        x = .879
        a, b = (x - .012, y - .12, z), (x - .012, y + .12, z - .008)
        r0, r1 = (x + .026, y - .09, z + .004), (x + .026, y + .09, z - .004)
        up, dn = .030, .026
        for pts in ([(a[0], a[1], a[2] + up), (b[0], b[1], b[2] + up), r1, r0], [(a[0], a[1], a[2] - dn), (b[0], b[1], b[2] - dn), r1, r0],
                    [(a[0], a[1], a[2] + up), (a[0], a[1], a[2] - dn), r0], [(b[0], b[1], b[2] + up), (b[0], b[1], b[2] - dn), r1]):
            both(grille, pts, paint)

    heads = part('Lights_Front'); heads.named(HEADLIGHT, lamp_dark)
    both(heads, on('P2 P3 P4', (.05, .88, .07), (.04, 0, .96), (.17, 0, .83), (.36, .52, .12)), white)
    both(heads, on('P2 P4 P12', (.04, .96, 0), (.04, .10, .86), (.15, .10, .75), (.17, .83, 0)), white)
    tails = part('Lights_Rear'); tails.named(TAILLIGHT, lamp_red)
    both(tails, on('LT1 LT2 LB1', (.86, .06, .08), (0, .92, .08), (0, .74, .26), (.62, .08, .30)), red)
    both(tails, on('LT2 LB2 LB1', (.92, 0, .08), (.06, .90, .04), (.06, .66, .28), (.74, 0, .26)), red)
    both(tails, on('LT2 LBs LB2', (.88, .04, .08), (.06, .40, .54), (.05, .04, .91)), red)

    under = part('Underside'); 
    for a, axle in (('f', AXLE), ('r', -AXLE)):
        for names in WELLS.split('|'):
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
    engine_bay(part('Engine_Bay')); engine(part('Engine')); engine_hybrid(part('Engine_Hybrid')); boot_bay(part('Boot_Bay'))
    behind(part('Behind_Front'), 1); behind(part('Behind_Rear'), -1)

    for tag, s in (('R', 1), ('L', -1)):  # each mirror is its own node, hinged at the door, so it can be knocked off
        m = part(f'Mirror_{tag}', (s * .80, .74, .93))
        # sections from the door outwards: front foot, front top, back top, back foot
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
        parts.append(wheel(f'Wheel_{tag}', x * TRACK_HALF, y * AXLE, (rubber, rim)))

    obs = [p.build(root, mech) for p in parts]
    bpy.context.view_layer.update()
    total, hidden = 0, 0
    for o in obs:
        o.data.calc_loop_triangles()
        total += len(o.data.loop_triangles)
        if o.name in ('Engine_Bay', 'Engine', 'Engine_Hybrid', 'Boot_Bay', 'Behind_Front', 'Behind_Rear', 'Underside_Detail'): hidden += len(o.data.loop_triangles)
        print(f'  {o.name:14} {len(o.data.polygons):4} faces {len(o.data.loop_triangles):4} tris')
    pts = [o.matrix_world @ v.co for o in obs if not o.name.startswith('Mirror') for v in o.data.vertices]
    size = [max(p[i] for p in pts) - min(p[i] for p in pts) for i in range(3)]
    print(f'ALDIS {total} tris, {total - hidden} without the parts that start out of sight, {sum(len(o.data.polygons) for o in obs)} faces, {size[1]:.3f} x {size[0]:.3f} x {size[2]:.3f} m, lowest {min(p.z for p in pts):.3f}')

    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HERE, 'aldis.blend'), compress=True)
    bpy.ops.export_scene.gltf(filepath=os.path.join(HERE, 'aldis.glb'), export_format='GLB', export_yup=True, export_apply=True)


main()

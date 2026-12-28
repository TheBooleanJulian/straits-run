"""What the low-poly car builders share: materials, the texture sheet, mesh building, and the parts under the skin.

A car's own script (aldis/build_aldis.py, kross/build_kross.py) names its points and faces, calls use() once, adds its parts and calls save().
Blender axes: +Y is the nose, +X the car's right, +Z up, origin on the road midway between the axles. The glTF export turns that into the
game's axes: nose at -Z, right at +X, up +Y. Metres throughout. Points are for the right-hand side; the left is mirrored from them.
"""
import math
import os

import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

TEX = 1024
V, WELLS = {}, ''
AXLE = TYRE_R = TYRE_W = SCALE = MIDDLE = TALL = HALF = LONG = 0.0
SIDE, TOP, FRONT, REAR = (14, 8), (14, 322), (14, 716), (520, 716)


def use(points, arch, axle, tyre, scale=215, middle=.62, tall=1.44, half=.89, longest=2.32, top=322, ends=716, rim_x=(.850, .888), low=None):
    """Sets the car being built. arch: the wheel arch as (y from the axle, z). tyre: radius and width. scale: pixels a metre on the sheet; tall, half,
    longest: how much of the car its side and top views hold, in metres; top, ends: how far down the sheet the top view and the two end views start."""
    global WELLS, AXLE, TYRE_R, TYRE_W, SCALE, MIDDLE, TALL, HALF, LONG, SIDE, TOP, FRONT, REAR
    AXLE, (TYRE_R, TYRE_W), SCALE, MIDDLE, TALL, HALF, LONG = axle, tyre, scale, middle, tall, half, longest
    TOP, FRONT, REAR = (14, top), (14, ends), (520, ends)
    V.clear(); V.update({k: Vector(v) for k, v in points.items()})
    for name, at in (('f', axle), ('r', -axle)):
        for i, (dy, z) in enumerate(arch):
            z = low if low and name == 'r' and i == 0 else z
            V[f'{name}{i}'] = Vector((rim_x[i not in (0, 7)], at + dy, z))
            V[f'{name}{i}i'] = Vector((.56, at + dy, z))  # inner edge of the wheel well
    n = len(arch)
    WELLS = '|'.join(f'{a}{i} {a}{i + 1} {a}{i + 1}i {a}{i}i' for a in 'fr' for i in range(n - 1)) + '|' + '|'.join(' '.join(f'{a}{i}i' for i in range(n)) for a in 'fr')


# ---------------------------------------------------------------- materials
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
def pixel(view, x, y, z):
    ox, oy = view
    if view is SIDE: return ox + (y + LONG) * SCALE, oy + (TALL - z) * SCALE
    if view is TOP: return ox + (y + LONG) * SCALE, oy + (x + HALF) * SCALE
    return ox + (x + 1.05) * SCALE, oy + (1.2 - z) * SCALE


def views(): return SIDE, TOP, FRONT, REAR


def sheet(name, draw):
    """The texture: white, with whatever draw(px, line, grid) puts on it, and the swatches along its foot."""
    px = np.ones((TEX, TEX, 3), dtype=np.float64)
    gy, gx = np.mgrid[0:TEX, 0:TEX] + .5

    def line(view, pts, width, shade):
        q = [pixel(view, *p) for p in pts]
        for (ax, ay), (bx, by) in zip(q, q[1:]):
            dx, dy = bx - ax, by - ay
            t = np.clip(((gx - ax) * dx + (gy - ay) * dy) / (dx * dx + dy * dy), 0, 1)
            a = np.clip(width / 2 + .5 - np.hypot(gx - ax - t * dx, gy - ay - t * dy), 0, 1)[..., None]
            px[:] = px * (1 - a) + np.minimum(px, shade) * a

    draw(px, line, (gx, gy))
    for swatch_name, hexa in SWATCHES.items():
        x = 40 * list(SWATCHES).index(swatch_name)
        px[984:1020, x + 2:x + 38] = [int(hexa[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return image(name, px)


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
    return image('plate', px)


def uv(co, n):
    """Every face takes the sheet view it faces most squarely."""
    ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
    view = SIDE if ax >= max(ay, az) else TOP if az > ay else FRONT if n.y > 0 else REAR
    u, v = pixel(view, *co)
    return u / TEX, 1 - v / TEX


# ---------------------------------------------------------------- mesh building
def spine(c): return Vector((0, max(-1.3, min(1.3, c.y)), MIDDLE))


class Part:
    """Flat-shaded faces, turned to point away from a centre, that become one object."""
    def __init__(self, name, origin=(0, 0, 0), parent=None):
        self.name, self.origin, self.parent, self.faces, self.move = name, Vector(origin), parent, [], Vector()  # move: shifts every face added after it is set

    def face(self, pts, mat, centre=None, inward=False, uvs=None):
        pts = [Vector(p) + self.move for p in pts]
        if centre is not None: centre = centre + self.move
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


def cast(*parts):
    """What the skin of these parts is like from outside: a function that gives the point met from `start` in direction `way`, or None."""
    verts, polys = [], []
    for p in parts:
        for pts, _, _ in p.faces: polys.append(range(len(verts), len(verts) + len(pts))); verts += pts
    tree = BVHTree.FromPolygons(verts, [list(q) for q in polys])
    return lambda start, way: tree.ray_cast(Vector(start), Vector(way))[0]


def lay(part, skin, side, pts, mat, lift=.008):
    """A flat detail laid on the skin on both sides of the car. side: 'front' or 'rear' with (x, z) points, or 'side' with (y, z) points."""
    out = []
    for a, z in pts:
        start, way = ((3, a, z), (-1, 0, 0)) if side == 'side' else ((a, 4, z), (0, -1, 0)) if side == 'front' else ((a, -4, z), (0, 1, 0))
        q = skin(start, way)
        assert q is not None, f'{part.name}: nothing at {side} {a}, {z}'
        out.append(q - Vector(way) * lift)
    both(part, out, mat)
    return out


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
    wb0, wbm, wb1, he, hm, p2, hl = (tuple(V[k] - p.move) for k in ('WB0', 'WBm', 'WB1', 'HE', 'HM1', 'P2', 'HL'))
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
    gb0, gb1, de1, lt1, lb1, b1, b0 = (tuple(V[k] - p.move) for k in ('GB0', 'GB1', 'DE1', 'LT1', 'LB1', 'B1', 'B0'))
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


def behind(p, end, nose=(1.725, 2.065, .50, .66), tail=(1.725, 2.165, .66, .79)):
    """The structure a missing bumper uncovers: closing panels, crash beam and, in front, the radiator."""
    side, face, wide, top = nose if end > 0 else (-tail[0], -tail[1], *tail[2:])
    c = Vector((0, side - end * .5, .45))
    for s in (1, -1):
        p.face([(s * wide, side, .21), (s * .86, side, .21), (s * .86, side, .62), (s * wide, side, top)], 'well', centre=c)
        p.face([(s * wide, side, .22), (s * wide, face, .24), (s * wide, face, top), (s * wide, side, top)], 'bay', centre=c)
        p.box((s * .40 - .05, s * .40 + .05), tuple(sorted((face, face + end * .05))), (.40, .52), 'iron', skip='bt' + ('k' if end > 0 else 'f'))  # crash cans
    p.face([(-wide, face, .24), (wide, face, .24), (wide, face, top), (-wide, face, top)], 'bay', centre=c)
    p.face([(-wide, side, .24), (wide, side, .24), (wide, face, .24), (-wide, face, .24)], 'floor', centre=c)
    if end > 0: p.face([(-.42, face + .006, .27), (.42, face + .006, .27), (.42, face + .006, .62), (-.42, face + .006, .62)], 'iron', centre=c)
    p.box((-.58, .58), tuple(sorted((face + end * .05, face + end * .085))), (.40, .52), 'steel')


def wheel(name, x, y, mats, windows=6):
    """Twelve-sided tyre with dark windows in the rim. Origin at the hub: it spins about its own X."""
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
    for k in range(windows):
        m, f = 2 * math.pi * k / windows, 6 / windows
        p.face([at(.075, m - .24 * f, half + .003), at(TYRE_R / .33 * .215, m - .38 * f, half + .003), at(TYRE_R / .33 * .215, m + .38 * f, half + .003), at(.075, m + .24 * f, half + .003)], rubber, centre=c)
    return p


HIDDEN = ('Engine_Bay', 'Engine', 'Engine_Hybrid', 'Boot_Bay', 'Behind_Front', 'Behind_Rear', 'Underside_Detail')


def save(name, parts, root, mech, here):
    """Turns the parts into objects, says how big it all is, and writes name.blend and name.glb."""
    obs = [p.build(root, mech) for p in parts]
    bpy.context.view_layer.update()
    total, hidden = 0, 0
    for o in obs:
        o.data.calc_loop_triangles()
        total += len(o.data.loop_triangles)
        if o.name in HIDDEN: hidden += len(o.data.loop_triangles)
        print(f'  {o.name:14} {len(o.data.polygons):4} faces {len(o.data.loop_triangles):4} tris')
    pts = [o.matrix_world @ v.co for o in obs if not o.name.startswith('Mirror') for v in o.data.vertices]
    size = [max(p[i] for p in pts) - min(p[i] for p in pts) for i in range(3)]
    print(f'{name} {total} tris, {total - hidden} without the parts that start out of sight, {sum(len(o.data.polygons) for o in obs)} faces, {size[1]:.3f} x {size[0]:.3f} x {size[2]:.3f} m, lowest {min(p.z for p in pts):.3f}')

    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(here, f'{name.lower()}.blend'), compress=True)
    bpy.ops.export_scene.gltf(filepath=os.path.join(here, f'{name.lower()}.glb'), export_format='GLB', export_yup=True, export_apply=True)


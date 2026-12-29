"""Builds the Straits Run garage and writes garage.blend and garage.glb next to this file.

    blender --background --factory-startup --python models/garage/build_garage.py

Metres. X runs along the front, left to right as seen from the road; +Y goes into the building; Z is up. The origin is the middle of the
building's base, on its floor. Sizes the game must share (walls, doors, posts) are in plan.json. The forecourt is built level: the game
bends it down to the kerb. README.md lists the parts by name.
"""
import json
import math
import os

import bpy
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
P = json.load(open(os.path.join(HERE, 'plan.json')))
W, H, IN, T = P['wide'] / 2, P['high'], P['inset'], P['wall']
TX, TD, TH = P['tower']['x1'], -W + P['tower']['deep'], P['tower']['high']
BX, BD = P['block']['x1'], W - P['block']['deep']
DOORS, DW, DH = P['doors'], P['door']['wide'] / 2, P['door']['high']
PLINTH, BAND, LOW, LINE = 1.1, 8.6, 1.32, 8.5

COLOURS = dict(charcoal='1A202B', charcoal2='222935', light='D3D7DC', mid='8A94A6', plinth='5D636D', joint='8E949C', dark='11151C', slat='7E858F', frame='2B3442',
               yellow='FFC400', black='14161A', white='E6EAF0', cable='15171B', concrete='6A6E74', seam='54585E', screen='0E2A33', unit='9AA1AA',
               room='343C48', room2='2B3442', rib='1E2530', floor='4A4F56', floor2='41464D', cyan='00D8E8')


def linear(c): return c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4
def rgb(name, k=1.0): return tuple(min(1, linear(int(COLOURS[name][i:i + 2], 16) / 255) * k) for i in (0, 2, 4)) + (1,)


MATS = {}


def material(name, colour='white', glow=0.0, rough=.85, alpha=1.0, image=None):
    """Paint-like materials take their colour from the corners of the faces, so the whole shell is one draw."""
    m = MATS[name] = bpy.data.materials.new(name)
    m.use_nodes = True; m.use_backface_culling = name not in ('Glass', 'Wash')
    nt, p = m.node_tree, next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    p.inputs['Roughness'].default_value, p.inputs['Metallic'].default_value = rough, .1
    if image:
        n = nt.nodes.new('ShaderNodeTexImage'); n.image = image
        nt.links.new(n.outputs['Color'], p.inputs['Base Color']); nt.links.new(n.outputs['Alpha'], p.inputs['Alpha'])
        nt.links.new(n.outputs['Color'], p.inputs['Emission Color']); p.inputs['Emission Strength'].default_value = glow
        m.surface_render_method = 'BLENDED'
    elif glow or alpha < 1:
        p.inputs['Base Color'].default_value = rgb(colour); p.inputs['Alpha'].default_value = alpha
        p.inputs['Emission Color'].default_value = rgb(colour); p.inputs['Emission Strength'].default_value = glow
        if alpha < 1: m.surface_render_method = 'BLENDED'
    else:
        n = nt.nodes.new('ShaderNodeVertexColor'); n.layer_name = 'Color'
        nt.links.new(n.outputs['Color'], p.inputs['Base Color'])
    return m


class Part:
    """One object of the .glb: flat faces, each with a material and a colour."""
    def __init__(self, name, origin=(0, 0, 0)): self.name, self.o, self.v, self.f = name, origin, [], []

    def face(self, pts, colour, mat='Paint', uvs=None, shade=1.0):
        n = len(self.v); self.v += [tuple(a - b for a, b in zip(p, self.o)) for p in pts]
        c = colour if isinstance(colour, list) else [rgb(colour, shade)] * len(pts)
        self.f.append((range(n, n + len(pts)), mat, c, uvs or [(0, 0)] * len(pts)))

    def box(self, x, y, z, colour, mat='Paint', skip=''):
        """x, y and z are (from, to). skip: sides nobody sees, of w e s n b t."""
        (a, b), (c, d), (e, f) = x, y, z
        for side, pts in dict(s=((a, c, e), (b, c, e), (b, c, f), (a, c, f)), n=((b, d, e), (a, d, e), (a, d, f), (b, d, f)), e=((b, c, e), (b, d, e), (b, d, f), (b, c, f)),
                              w=((a, d, e), (a, c, e), (a, c, f), (a, d, f)), t=((a, c, f), (b, c, f), (b, d, f), (a, d, f)), b=((a, d, e), (b, d, e), (b, c, e), (a, c, e))).items():
            if side not in skip: self.face(pts, colour, mat)

    def drum(self, x, y, r, z0, z1, colour, n=8, mat='Paint', top=True):
        at = [(x + r * math.cos(2 * math.pi * (k + .5) / n), y + r * math.sin(2 * math.pi * (k + .5) / n)) for k in range(n)]
        for k in range(n): a, b = at[k], at[(k + 1) % n]; self.face([(*a, z0), (*b, z0), (*b, z1), (*a, z1)], colour, mat)
        if top: self.face([(*a, z1) for a in at], colour, mat)

    def wall(self, side, at, u, z, paint, holes=(), cuts=(), rows=(), mat='Paint', gap=.02):
        """A wall in one plane, cut into cells so that joints, bands and openings lie in it rather than on it: nothing to flicker from afar.
        side: the way it faces. u and z: its extent. paint(u, z) gives a cell's colour. cuts and rows: panel joints."""
        us = sorted({*u, *(v for h in holes for v in h[:2]), *(c + s * gap for c in cuts for s in (-1, 1))}); zs = sorted({*z, *(v for h in holes for v in h[2:]), PLINTH, BAND, *(c + s * gap for c in rows for s in (-1, 1))})
        us, zs = [v for v in us if u[0] <= v <= u[1]], [v for v in zs if z[0] <= v <= z[1]]
        put = {'s': lambda a, b: (a, at, b), 'n': lambda a, b: (-a, at, b), 'e': lambda a, b: (at, a, b), 'w': lambda a, b: (at, -a, b)}[side]
        for a, b in zip(us, us[1:]):
            for c, d in zip(zs, zs[1:]):
                m, k = (a + b) / 2, (c + d) / 2
                if b - a < 1e-6 or d - c < 1e-6 or any(h[0] < m < h[1] and h[2] < k < h[3] for h in holes): continue
                colour = paint(m, k); shade = 1.0
                if any(abs(m - q) < gap for q in cuts) or any(abs(k - q) < gap for q in rows): colour = 'joint' if colour == 'light' else 'dark'
                elif colour == 'light': shade = 1 - .05 * ((sum(m > q for q in cuts) * 5 + sum(k > q for q in rows) * 3) % 4) / 3
                self.face([put(a, c), put(b, c), put(b, d), put(a, d)], colour, mat, shade=shade)

    def build(self):
        me = bpy.data.meshes.new(self.name); me.from_pydata(self.v, [], [list(f[0]) for f in self.f])
        used = list(dict.fromkeys(f[1] for f in self.f))
        for m in used: me.materials.append(MATS[m])
        uv, col = me.uv_layers.new(name='UVMap'), me.color_attributes.new('Color', 'BYTE_COLOR', 'CORNER')
        for poly, (_, m, c, uvs) in zip(me.polygons, self.f):
            poly.material_index = used.index(m)
            for i, u, q in zip(poly.loop_indices, uvs, c): uv.data[i].uv = u; col.data[i].color = q
        me.update(); o = bpy.data.objects.new(self.name, me); o.location = self.o; bpy.context.collection.objects.link(o)
        print(f'{self.name}: {sum(len(p.vertices) - 2 for p in me.polygons)} triangles in {len(used)} materials')
        return o


def every(a, b, step): n = max(1, round((b - a) / step)); return [a + (b - a) * k / n for k in range(1, n)]
clad = lambda u, z: 'plinth' if z < PLINTH else 'charcoal' if z > BAND else 'light'
dark = lambda u, z: 'charcoal2' if z > PLINTH else 'charcoal'


def person_door(p, side, u, at):
    """A steel door in its frame with a small canopy light."""
    out = {'s': (0, -1), 'n': (0, 1), 'e': (1, 0), 'w': (-1, 0)}[side]
    def slab(a, b, z0, z1, d0, d1, colour, mat='Paint'):
        if out[0]: p.box((u + a, u + b)[::-1] if 0 else sorted((at + out[0] * d0, at + out[0] * d1)), (u + a, u + b), (z0, z1), colour, mat)
        else: p.box((u + a, u + b), sorted((at + out[1] * d0, at + out[1] * d1)), (z0, z1), colour, mat)
    slab(-.75, .75, 0, 2.7, -.05, .05, 'frame'); slab(-.6, .6, .05, 2.55, 0, .08, 'mid'); slab(.36, .5, 1.05, 1.15, .08, .16, 'black'); slab(-.4, .4, .12, .4, .08, .09, 'slat')
    slab(-.45, .45, 3.0, 3.16, 0, .16, 'frame'); slab(-.4, .4, 2.97, 3.0, .02, .15, 'white', 'White')


def louvre(p, side, u, z, at, step=.3):
    """Blades that shed the rain, in a frame, over a dark back."""
    s = {'s': -1, 'n': 1, 'e': 1, 'w': -1}[side]; flat = side in 'ew'
    q = lambda a, d, h: (at + s * d, a, h) if flat else (a, at + s * d, h)
    turn = side in 'en' and flat or side == 's'
    def quad(pts, c): p.face(pts if turn else pts[::-1], c)
    (a, b), (c, d) = u, z
    for (a0, b0, c0, d0) in ((a - .14, b + .14, d, d + .14), (a - .14, b + .14, c - .14, c), (a - .14, a, c, d), (b, b + .14, c, d)):
        p.box(*((sorted((at, at + s * .16)), (a0, b0)) if flat else ((a0, b0), sorted((at, at + s * .16)))), (c0, d0), 'frame')
    quad([q(a, .01, c), q(b, .01, c), q(b, .01, d), q(a, .01, d)], 'dark')
    n = round((d - c) / step)
    for k in range(n):
        e = c + (d - c) * k / n; f = e + (d - c) / n
        quad([q(a, .14, e), q(b, .14, e), q(b, .03, f - .04), q(a, .03, f - .04)], 'slat'); quad([q(a, .01, e), q(b, .01, e), q(b, .14, e), q(a, .14, e)], 'black')


def shell():
    p = Part('Shell'); f = -W + IN; s = W - IN
    # Front: tower, then three doors under a band of windows.
    glass = [(DOORS[0] - DW, DOORS[-1] + DW, 6.65, 8.05)]
    holes = [(x - DW, x + DW, 0, DH) for x in DOORS] + glass
    piers = [(a + b) / 2 for a, b in zip(DOORS, DOORS[1:])]
    p.wall('s', f, (TX, s), (0, H), clad, holes, [*piers, DOORS[-1] + DW + 1.3], [5.6])
    p.wall('s', -W, (-W, TX), (0, TH), dark, cuts=[-W + (TX + W) / 2], rows=[3.4, 6.7, 9.2])
    p.wall('e', TX, (-W, f), (0, H), dark); p.wall('e', TX, (-W, TD), (H, TH), dark); p.wall('n', TD, (-TX, W), (H, TH), dark); p.wall('w', -W, (-TD, W), (0, TH), dark, rows=[3.4, 6.7, 9.2])
    # The other sides, with a dark block at the rear left corner.
    p.wall('w', -s, (-BD, -TD), (0, H), clad, cuts=every(-BD, -TD, 5), rows=[4.85]); p.wall('w', -W, (-W, -BD), (0, H), dark, rows=[3.4, 6.7]); p.wall('s', BD, (-W, -s), (0, H), dark); p.wall('n', TD, (s, W), (0, H), dark)
    p.wall('n', W, (-BX, W), (0, H), dark, cuts=[-(BX - W) / 2], rows=[3.4, 6.7]); p.wall('e', BX, (s, W), (0, H), dark)
    p.wall('n', s, (-s, -BX), (0, H), clad, cuts=every(-s, -BX, 5), rows=[4.85]); p.wall('e', s, (f, s), (0, H), clad, cuts=every(f, s, 5), rows=[4.85])
    # The parapet's cap, the roof inside it and what stands on the roof.
    deck = H - .55
    p.face([(-s, f, deck), (s, f, deck), (s, s, deck), (-s, s, deck)], 'charcoal2')
    for x, y in (((-s - .05, s + .05), (f - .05, f + .3)), ((-s - .05, s + .05), (s - .3, s + .05)), ((-s - .05, -s + .3), (f + .3, s - .3)), ((s - .3, s + .05), (f + .3, s - .3))): p.box(x, y, (H - .16, H + .06), 'frame')
    for side, at in (('n', f + .28), ('s', s - .28), ('e', -s + .28), ('w', s - .28)): p.wall(side, at, (-s, s), (deck, H - .15), lambda u, z: 'charcoal')
    p.face([(-W, -W, TH), (TX, -W, TH), (TX, TD, TH), (-W, TD, TH)], 'frame'); p.box((-W - .05, BX + .05), (BD - .05, W + .05), (H - .16, H + .07), 'frame')
    for x, y, w, d in ((-6.5, -5.5, 3.6, 2.2), (6.5, -6.5, 3.6, 2.2), (-5.5, 7.5, 2.2, 3.6), (7, 6.5, 3.6, 2.2)):
        p.box((x - w / 2, x + w / 2), (y - d / 2, y + d / 2), (deck, deck + .3), 'frame', skip='b'); p.box((x - w / 2 + .15, x + w / 2 - .15), (y - d / 2 + .15, y + d / 2 - .15), (deck + .3, deck + .75), 'unit', skip='b')
        for k in range(5):
            t = (k + .5) / 5 - .5
            p.box((x - w / 2 + .3, x + w / 2 - .3) if w < d else (x + t * (w - .5) - .12, x + t * (w - .5) + .12), (y + t * (d - .5) - .12, y + t * (d - .5) + .12) if w < d else (y - d / 2 + .3, y + d / 2 - .3), (deck + .75, deck + .8), 'slat', skip='b')
    p.box((-1.2, 1.2), (-.6, 6.8), (deck, deck + .22), 'frame', skip='b'); [p.face([(-1.05, y, deck + .24), (1.05, y, deck + .24), (1.05, y + .95, deck + .24), (-1.05, y + .95, deck + .24)], 'mid') for y in np.arange(-.5, 6.3, 1.05)]
    p.box((.4, 1.5), (-5, -4), (deck, deck + .9), 'unit', skip='b'); p.box((1.8, 2.4), (-4.8, -4.2), (deck, deck + .5), 'mid', skip='b'); p.drum(-1.4, -8.2, .28, deck, deck + 1.1, 'unit'); p.drum(-1.4, -8.2, .4, deck + 1.1, deck + 1.25, 'frame')
    # Door surrounds, rain hoods, tracks and the striped sills.
    for x in DOORS:
        for q in (-1, 1): p.box(sorted((x + q * DW, x + q * (DW + .38))), (f - .1, f), (0, DH + .42), 'frame', skip='nb')
        p.box((x - DW, x + DW), (f - .1, f), (DH, DH + .42), 'frame', skip='n'); p.box((x - DW - .45, x + DW + .45), (f - .28, f), (DH + .42, DH + .52), 'charcoal')
        for q in (-1, 1): p.face([(x + q * DW, f, 0), (x + q * DW, f + T, 0), (x + q * DW, f + T, DH), (x + q * DW, f, DH)][::-q], 'frame')
        p.face([(x - DW, f + T, DH), (x + DW, f + T, DH), (x + DW, f, DH), (x - DW, f, DH)], 'frame')
    # Windows: mullions in front of dark glass.
    a, b, c, d = glass[0]; p.face([(a, f + .12, c), (b, f + .12, c), (b, f + .12, d), (a, f + .12, d)], 'dark', 'Glass')
    for x in every(a, b, (b - a) / 9): p.box((x - .05, x + .05), (f + .04, f + .2), (c, d), 'frame', skip='bt')
    for x in piers: p.box((x - .3, x + .3), (f - .02, f + .24), (c, d), 'light', skip='bt')
    for z in (c, d): p.box((a - .1, b + .1), (f - .06, f + .22), (z - .07, z + .07), 'frame')
    # Louvres, doors for people, cyan light lines and flood lamps.
    louvre(p, 'w', (3.2, 8.7), (5.4, 8.1), -s); louvre(p, 'e', (-12.6, -7.1), (5.4, 8.1), s); louvre(p, 'n', (-12.9, -11), (1.5, 3.4), W)
    person_door(p, 'w', -7.2, -s); person_door(p, 'e', -6, s); person_door(p, 'e', 5, s); person_door(p, 'n', -8.5, s)
    g, e = .07, .09
    p.box((TX, s + g), (f - g, f), (LINE - e, LINE), 'cyan', 'Cyan', skip='n'); p.box((s, s + g), (f, f + 13), (LINE - e, LINE), 'cyan', 'Cyan', skip='w'); p.box((-s - g, -s), (TD, BD), (LINE - e, LINE), 'cyan', 'Cyan', skip='e'); p.box((BX, 1.5), (s, s + g), (LINE - e, LINE), 'cyan', 'Cyan', skip='s')
    p.box((-W - g, TX + g), (-W - g, -W), (LOW - e, LOW), 'cyan', 'Cyan', skip='n'); p.box((-W - g, -W), (-W, TD), (LOW - e, LOW), 'cyan', 'Cyan', skip='e'); p.box((TX, TX + g), (-W, f), (LOW - e, LOW), 'cyan', 'Cyan', skip='w')
    p.box((-W - g, BX), (W, W + g), (LOW - e, LOW), 'cyan', 'Cyan', skip='s'); p.box((-W - g, -W), (BD, W), (LOW - e, LOW), 'cyan', 'Cyan', skip='e')
    for x in [*piers, DOORS[-1] + DW + 1.1]: p.box((x - .2, x + .2), (f - .3, f), (5.75, 6.05), 'frame', skip='n'); p.face([(x - .15, f - .28, 5.745), (x - .15, f - .04, 5.745), (x + .15, f - .04, 5.745), (x + .15, f - .28, 5.745)], 'white', 'White')
    # Light falling on the walls after dark, added over them: cyan under the upper line, white from the lamps, magenta round the sign.
    k = [(0, 0, 0, 1)]
    def fade(pts, c, m): p.face(pts, [tuple(v * q for v in rgb(c)[:3]) + (1,) if c != 'pink' else (.9 * q, .02 * q, .25 * q, 1) for q in m], 'Wash')
    o = .012
    fade([(TX, f - o, LINE - 1.6), (s, f - o, LINE - 1.6), (s, f - o, LINE - e), (TX, f - o, LINE - e)], 'cyan', (0, 0, .3, .3))
    fade([(s + o, f, LINE - 1.6), (s + o, f + 13, LINE - 1.6), (s + o, f + 13, LINE - e), (s + o, f, LINE - e)], 'cyan', (0, 0, .3, .3)); fade([(-s - o, BD, LINE - 1.6), (-s - o, TD, LINE - 1.6), (-s - o, TD, LINE - e), (-s - o, BD, LINE - e)], 'cyan', (0, 0, .3, .3))
    for x in [*piers, DOORS[-1] + DW + 1.1]: fade([(x - .68, f - o, 0), (x + .68, f - o, 0), (x + .3, f - o, 5.7), (x - .3, f - o, 5.7)], 'white', (.12, .12, .55, .55))
    m = (TX - W) / 2; ring = [(-W + .02, 4.2), (TX - .02, 4.2), (TX - .02, TH - .1), (-W + .02, TH - .1)]
    for a, b in zip(ring, ring[1:] + ring[:1]): fade([(a[0], -W - o, a[1]), (b[0], -W - o, b[1]), (m, -W - o, 7.4)], 'pink', (0, 0, .3))
    return p


def sign(p):
    """The game's own mark, its cyan half turned magenta, and the words under it: one picture, with real letters for the last line."""
    src = bpy.data.images.load(os.path.join(ROOT, 'docs', 'brand', 'straits-run-logo-transparent.png')); n = src.size[0]
    px = np.empty(n * n * 4, dtype=np.float32); src.pixels.foreach_get(px); px = px.reshape(n, n, 4)
    x0, x1, y0, y1 = 30, 1226, n - 1040, n - 204
    a = px[y0:y1, x0:x1].copy(); rows = np.arange(y0, y1)[:, None]
    # How coloured each point is, white being none. In the mark the colour becomes magenta; the line under the words keeps its own.
    c = a[..., :3]; full = c.max(-1); sat = np.where(full > 0, (full - c.min(-1)) / np.maximum(full, 1e-5), 0)[..., None]; pink = np.array([1, .18, .533], dtype=np.float32)
    a[..., :3] = np.where((rows > n - 880)[..., None], (1 - sat + sat * pink) * full[..., None], c)
    w, h = 1024, round(1024 * a.shape[0] / a.shape[1]); ys, xs = (np.arange(h) * a.shape[0] / h).astype(int), (np.arange(w) * a.shape[1] / w).astype(int); out = a[ys][:, xs]
    out[out[..., 3] < .02, :3] = pink
    im = bpy.data.images.new('sign', w, h, alpha=True); im.pixels.foreach_set(out.ravel()); im.update(); im.pack()
    material('Sign', glow=1.0, image=im)
    m, half, top = (TX - W) / 2, 2.95, 9.25; tall = 2 * half * h / w; y = -W - .06
    p.face([(m - half, y, top - tall), (m + half, y, top - tall), (m + half, y, top), (m - half, y, top)], 'white', 'Sign', [(0, 0), (1, 0), (1, 1), (0, 1)])
    t = bpy.data.curves.new('t', 'FONT'); t.body, t.font, t.resolution_u, t.align_x, t.size = 'INDUSTRIAL GARAGE', bpy.data.fonts.load(os.path.join(ROOT, 'public', 'fonts', 'chakra-petch-latin-600-normal.woff2')), 1, 'CENTER', .82
    o = bpy.data.objects.new('t', t); bpy.context.collection.objects.link(o); bpy.context.view_layer.update(); me = o.to_mesh()
    for f in me.polygons: p.face([(m + me.vertices[i].co.x, y, top - tall - .72 + me.vertices[i].co.y) for i in f.vertices], 'cyan', 'Cyan')
    bpy.data.objects.remove(o)


def shutter(k, x):
    """A curtain of slats, bottom first, so the game can leave out those that have rolled up. Its origin is on the sill."""
    y = -W + IN + .17; p = Part(f'Shutter_{k + 1}', (x, y, 0)); n = 30; a, b = x - DW - .04, x + DW + .04
    p.box((a, b), (y - .05, y + .05), (.0, .15), 'frame')
    for i in range(1, n):
        e, f = i * DH / n, (i + 1) * DH / n; m = e + .1
        for d, s in ((-1, 1), (1, -1)): p.face([(a, y + d * .01, e), (b, y + d * .01, e), (b, y + d * .045, m), (a, y + d * .045, m)][::s], 'slat', shade=.8); p.face([(a, y + d * .045, m), (b, y + d * .045, m), (b, y + d * .01, f), (a, y + d * .01, f)][::s], 'slat')
    return p


def props():
    p = Part('Props')
    for x, y in P['bollards']:
        p.drum(x, y, .11, 0, .72, 'yellow', top=False); p.drum(x, y, .113, .72, .86, 'black', top=False); p.drum(x, y, .11, .86, 1.05, 'yellow')
    for x, y in P['chargers']:
        p.box((x - .5, x + .5), (y - .35, y + .35), (0, .1), 'concrete', skip='b'); p.box((x - .36, x + .36), (y - .22, y + .22), (.1, 1.95), 'white', skip='b')
        p.box((x - .3, x + .3), (y - .25, y - .22), (1.05, 1.88), 'black', skip='n'); p.face([(x - .2, y - .253, 1.4), (x + .2, y - .253, 1.4), (x + .2, y - .253, 1.76), (x - .2, y - .253, 1.76)], 'cyan', 'Cyan')
        p.box((x - .06, x + .06), (y - .33, y - .25), (1.08, 1.32), 'mid'); p.box((x + .36, x + .42), (y - .1, y + .1), (1.2, 1.5), 'black')
        for a, b in (((.03, 1.1), (.12, .5)), ((.12, .5), (.3, .32)), ((.3, .32), (.44, .6)), ((.44, .6), (.42, 1.25))): p.face([(x + a[0] - .025, y - .29, a[1]), (x + a[0] + .025, y - .29, a[1] + .02), (x + b[0] + .025, y - .29, b[1] + .02), (x + b[0] - .025, y - .29, b[1])], 'cable'); p.face([(x + b[0] - .025, y - .27, b[1]), (x + b[0] + .025, y - .27, b[1] + .02), (x + a[0] + .025, y - .27, a[1] + .02), (x + a[0] - .025, y - .27, a[1])], 'cable')
    return p


def grid(p, x, y, z, colour, mat, step=2.0, seams=None):
    """A flat piece cut into squares small enough to bend."""
    cut = lambda a, b: [a + (b - a) * k / max(1, math.ceil((b - a) / step - 1e-6)) for k in range(max(1, math.ceil((b - a) / step - 1e-6)) + 1)]
    xs, ys = cut(*x), cut(*y)
    if seams: xs, ys = (sorted({q for v in (vs[1:-1]) for q in (v - .02, v + .02)} | {vs[0], vs[-1]}) for vs in (cut(*x), cut(*y)))
    for i, (a, b) in enumerate(zip(xs, xs[1:])):
        for j, (c, d) in enumerate(zip(ys, ys[1:])): p.face([(a, c, z), (b, c, z), (b, d, z), (a, d, z)], 'seam' if seams and (i % 2 or j % 2) else colour, mat, shade=1 - .06 * ((i * 3 + j) % 5) / 4 if seams else 1)


def forecourt():
    p = Part('Forecourt'); F, B = P['forecourt'], P['pad']; e = 2.4; f = -W + IN
    grid(p, (F['x0'], F['x1']), (F['y0'], F['y1']), 0, 'concrete', 'Ground', e, True)
    for x, y in (((B['x0'], -W + IN), (-W, W - IN)), ((W - IN, B['x1']), (-W, W - IN)), ((B['x0'], B['x1']), (W - IN, B['y1']))): grid(p, x, y, 0, 'concrete', 'Ground', e, True)
    p.face([(TX, -W, 0), (W - IN, -W, 0), (W - IN, f, 0), (TX, f, 0)], 'concrete', 'Ground')
    # Its sides, down into the bank.
    ring = [(F['x0'], F['y0']), (F['x1'], F['y0']), (F['x1'], F['y1']), (B['x1'], F['y1']), (B['x1'], B['y1']), (B['x0'], B['y1'])]
    for a, b in zip(ring, ring[1:] + ring[:1]):
        n = math.ceil(max(abs(b[0] - a[0]), abs(b[1] - a[1])) / 2.4); q = [(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n) for k in range(n + 1)]
        for c, d in zip(q, q[1:]): p.face([(*c, -1.8), (*d, -1.8), (*d, 0), (*c, 0)], 'seam', 'Ground')
    # Lines: charging places by the tower, a lane out of each door, a line to wait at before the road, and stripes on the sills.
    L, z = 'Lines', .012; S = P['stalls']; w = S['wide'] / 2
    for x in sorted({round(v + q * w, 3) for v in S['x'] for q in (-1, 1)}): grid(p, (x - .06, x + .06), (S['y0'], S['y1']), z, 'white', L)
    grid(p, (S['x'][0] - w - .06, S['x'][-1] + w + .06), (S['y1'], S['y1'] + .12), z, 'cyan', L)
    for x in S['x']: p.face([(x + a * .5, S['y1'] - 1.6 + b * .5, z) for a, b in ((.35, 1), (-.45, -.12), (-.05, -.12), (-.35, -1.1), (.45, .12), (.05, .12))], 'cyan', L)
    for x in DOORS:
        for q in (-1, 1): grid(p, (x + q * (DW + .2) - .07, x + q * (DW + .2) + .07), (-23, -15.5), z, 'cyan', L)
        p.face([(x + a, -25.2 + b, z) for a, b in ((-.12, 0), (-.12, 2), (.12, 2), (.12, 0))][::-1], 'white', L); p.face([(x + a, -25.2 + b, z) for a, b in ((-.5, 0), (0, -1.3), (.5, 0))], 'white', L)
        n = 15; h = 2 * DW / n
        for k in range(n):
            a = x - DW + k * h; p.face([(a, -15.32, z), (a + h, -15.32, z), (min(a + h + h, x + DW), -14.88, z), (min(a + h, x + DW), -14.88, z)], 'black' if k % 2 else 'yellow', L)
    for x in np.arange(F['x0'] + 1, F['x1'] - 1, 1.5): grid(p, (x, x + .9), (-30.6, -30.35), z, 'white', L)
    grid(p, (F['x0'] + .5, F['x1'] - .5), (-15 - 9.6, -15 - 9.5), z, 'cyan', L) if 0 else None
    # Light on the ground after dark: out of the open doors, and pink from the sign.
    for x in DOORS: p.face([(x - DW, -15.3, .02), (x - DW - .8, -21, .02), (x + DW + .8, -21, .02), (x + DW, -15.3, .02)], [tuple(v * q for v in (.8, .95, 1)) + (1,) for q in (.22, 0, 0, .22)], 'Wash')
    p.face([(-W, -15.1, .02), (-W - 1, -20, .02), (TX + 1, -20, .02), (TX, -15.1, .02)], [(.9 * q, .03 * q, .3 * q, 1) for q in (.22, 0, 0, .22)], 'Wash')
    return p


def room():
    """The inside, plain until it is fitted out: walls, ribs, roof beams, lamps and guide lines."""
    p = Part('Room'); s = W - IN - T; f = -W + IN + T; top = 9.0
    tone = lambda u, z: 'room2' if z < 1.1 or z > BAND else 'room'
    p.wall('n', f, (-s, s), (0, top), tone, [(-x - DW, -x + DW, 0, DH) for x in DOORS] + [(-DOORS[-1] - DW, -DOORS[0] + DW, 6.65, 8.05)], mat='Room')
    p.wall('s', s, (-s, s), (0, top), tone, cuts=every(-s, s, 5), mat='Room'); p.wall('w', s, (-s, -f), (0, top), tone, cuts=every(-s, -f, 5), mat='Room'); p.wall('e', -s, (f, s), (0, top), tone, cuts=every(f, s, 5), mat='Room')
    p.face([(-s, s, top), (s, s, top), (s, f, top), (-s, f, top)], 'rib', 'Room')
    for y in every(f, s, 5): p.box((-s, s), (y - .12, y + .12), (8.75, top), 'rib', 'Room', skip='tew'); p.box((-s, s), (y - .1, y + .1), (8.0, 8.16), 'rib', 'Room', skip='ew'); [p.face([(x, y + q * .01, 8.1), (x + .12, y + q * .01, 8.1), (x + 1.6, y + q * .01, 8.8), (x + 1.48, y + q * .01, 8.8)][::q], 'rib', 'Room') for x in np.arange(-s, s - 1.5, 1.6) for q in (-1, 1)]
    for y in every(f, s, 5):
        for q in (-1, 1): p.box(sorted((q * s, q * (s - .25))), (y - .15, y + .15), (0, 8.0), 'rib', 'Room', skip='tb')
    for x in (-10, -3.35, 3.35, 10):
        for y in (-9, -2, 5, 11): p.box((x - .08, x + .08), (y - 1.6, y + 1.6), (7.85, 7.95), 'white', 'White', skip='t')
    for x in DOORS: p.box((x - DW - .25, x + DW + .25), (f, f + .75), (DH, DH + .8), 'frame', 'Room')
    p.box((-s, s), (s - .06, s), (5.0, 5.09), 'cyan', 'Cyan', skip='n'); [p.box(sorted((q * s, q * (s - .06))), (f, s - .06), (5.0, 5.09), 'cyan', 'Cyan') for q in (-1, 1)]
    grid(p, (-s, s), (f, s), 0, 'floor', 'Floor', 4.9, True)
    for x in DOORS: p.face([(x - DW, f - T, 0), (x + DW, f - T, 0), (x + DW, f, 0), (x - DW, f, 0)], 'floor', 'Floor')
    for x in DOORS:
        for q in (-1, 1): p.box((x + q * (DW + .2) - .05, x + q * (DW + .2) + .05), (f + .3, 0), (0, .012), 'cyan', 'Cyan', skip='bnsew')
    return p


bpy.ops.wm.read_factory_settings(use_empty=True)
for name in ('Paint', 'Ground', 'Lines', 'Room', 'Floor', 'Wash'): material(name)
material('Cyan', 'cyan', 1.6); material('White', 'white', 1.6); material('Glass', 'dark', rough=.2, alpha=.8)
body = shell(); sign(body)
for part in (body, props(), forecourt(), room(), *(shutter(k, x) for k, x in enumerate(DOORS))): part.build()
bpy.ops.file.pack_all()
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HERE, 'garage.blend'))
bpy.ops.export_scene.gltf(filepath=os.path.join(HERE, 'garage.glb'), export_format='GLB', export_yup=True, export_image_format='WEBP', export_image_quality=88, export_vertex_color='ACTIVE', export_all_vertex_colors=False)

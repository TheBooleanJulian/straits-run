"""Builds the Straits Run garage and writes garage.blend and garage.glb next to this file.

    blender --background --factory-startup --python models/garage/build_garage.py

Metres. X runs along the front, left to right as seen from the road; +Y goes into the building; Z is up. The origin is the middle of the
building's base, on its floor. Sizes the game must share (walls, doors, posts) are in plan.json. The forecourt is built level: the game
bends it down to the kerb. README.md lists the parts by name.
"""
import json
import math
import os
import sys

import bpy
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE); sys.dont_write_bytecode = True  # leaves no __pycache__ here
from fittings import Inside, drum, fit_out, foot, roof, walls
from kit import BAND, PLINTH, Part, every, grid, material, rgb, save

ROOT = os.path.dirname(os.path.dirname(HERE))
P = json.load(open(os.path.join(HERE, 'plan.json')))
W, H, IN, T = P['wide'] / 2, P['high'], P['inset'], P['wall']
TX, TD, TH = P['tower']['x1'], -W + P['tower']['deep'], P['tower']['high']
BX, BD = P['block']['x1'], W - P['block']['deep']
DOORS, DW, DH = P['doors'], P['door']['wide'] / 2, P['door']['high']
LOW, LINE = 1.32, 8.5

clad = lambda u, z: 'plinth' if z < PLINTH else 'charcoal' if z > BAND else 'light'
dark = lambda u, z: 'charcoal2' if z > PLINTH else 'charcoal'


def person_door(p, side, u, at):
    """A steel door in its frame with a small canopy light."""
    out = {'s': (0, -1), 'n': (0, 1), 'e': (1, 0), 'w': (-1, 0)}[side]
    def slab(a, b, z0, z1, d0, d1, colour, mat='Paint'):
        if out[0]: p.box(sorted((at + out[0] * d0, at + out[0] * d1)), (u + a, u + b), (z0, z1), colour, mat)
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
    def fade(pts, c, m): p.face(pts, [tuple(v * q for v in rgb(c)[:3]) + (1,) if c != 'pink' else (.9 * q, .02 * q, .25 * q, 1) for q in m], 'Wash')
    o = .012
    fade([(TX, f - o, LINE - 1.6), (s, f - o, LINE - 1.6), (s, f - o, LINE - e), (TX, f - o, LINE - e)], 'cyan', (0, 0, .3, .3))
    fade([(s + o, f, LINE - 1.6), (s + o, f + 13, LINE - 1.6), (s + o, f + 13, LINE - e), (s + o, f, LINE - e)], 'cyan', (0, 0, .3, .3)); fade([(-s - o, BD, LINE - 1.6), (-s - o, TD, LINE - 1.6), (-s - o, TD, LINE - e), (-s - o, BD, LINE - e)], 'cyan', (0, 0, .3, .3))
    for x in [*piers, DOORS[-1] + DW + 1.1]: [fade([(x, f - o, .2), (x + q * .68, f - o, 1.6), (x + q * .3, f - o, 5.7), (x, f - o, 5.7)], 'white', (.03, 0, 0, .4)) for q in (-1, 1)]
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
    c = a[..., :3]; full = c.max(-1); sat = np.where(full > 0, (full - c.min(-1)) / np.maximum(full, 1e-5), 0)[..., None]; pink = np.array([1, .10, .50], dtype=np.float32)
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


def spill(k, x):
    """Light falling out of an open door after dark. The game shows it only while the door is up."""
    p = Part(f'Spill_{k + 1}'); p.face([(x - DW, -15.3, .02), (x - DW - .8, -21, .02), (x + DW + .8, -21, .02), (x + DW, -15.3, .02)], [tuple(v * q for v in (.8, .95, 1)) + (1,) for q in (.22, 0, 0, .22)], 'Wash'); return p


def props():
    p = Part('Props')
    for x, y in P['bollards']:
        p.drum(x, y, .11, 0, .72, 'yellow', top=False); p.drum(x, y, .11, .72, .86, 'black', top=False); p.drum(x, y, .11, .86, 1.05, 'yellow')
    for x, y in P['chargers']:
        p.box((x - .5, x + .5), (y - .35, y + .35), (0, .1), 'concrete', skip='b'); p.box((x - .36, x + .36), (y - .22, y + .22), (.1, 1.95), 'white', skip='b')
        p.box((x - .3, x + .3), (y - .25, y - .22), (1.05, 1.88), 'black', skip='n'); p.face([(x - .2, y - .253, 1.4), (x + .2, y - .253, 1.4), (x + .2, y - .253, 1.76), (x - .2, y - .253, 1.76)], 'cyan', 'Cyan')
        p.box((x - .06, x + .06), (y - .33, y - .25), (1.08, 1.32), 'mid'); p.box((x + .36, x + .42), (y - .1, y + .1), (1.2, 1.5), 'black')
        for a, b in (((.03, 1.1), (.12, .5)), ((.12, .5), (.3, .32)), ((.3, .32), (.44, .6)), ((.44, .6), (.42, 1.25))): p.face([(x + a[0] - .025, y - .28, a[1]), (x + a[0] + .025, y - .28, a[1] + .02), (x + b[0] + .025, y - .28, b[1] + .02), (x + b[0] - .025, y - .28, b[1])], 'cable'); p.face([(x + b[0] - .025, y - .28, b[1]), (x + b[0] + .025, y - .28, b[1] + .02), (x + a[0] + .025, y - .28, a[1] + .02), (x + a[0] - .025, y - .28, a[1])], 'cable')
    return p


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
    # Pink light on the ground from the sign after dark.
    p.face([(-W, -15.1, .02), (-W - 1, -20, .02), (TX + 1, -20, .02), (TX, -15.1, .02)], [(.9 * q, .03 * q, .3 * q, 1) for q in (.22, 0, 0, .22)], 'Wash')
    return p


def room():
    """The inside as seen through the doors and from the bays: what build_interior.py makes, in the same places but plainer, and between walls that have a thickness."""
    p = Inside('Room', False); s = W - IN - T; low, top = 8.15, 9.0; I = P['inside']; M = I['mezzanine']
    walls(p, s, -s, s, top, (DOORS, DW, DH), foot(P), (DOORS[0] - DW, DOORS[-1] + DW, 6.65, 8.05))
    for x in DOORS:
        drum(p, x, -s, DW, DH); [p.lamp(sorted((x + q * DW, x + q * (DW + .07))), (-s, -s + .05), (0, DH), 'accent', .06, None, skip='sbt', off=(0, 1.5, 0)) for q in (-1, 1)]
        p.lamp((x - DW, x + DW), (-s, -s + .05), (DH, DH + .07), 'accent', .06, None, skip='s', off=(0, 1.5, -.3))
    roof(p, s, -s, s, low, top, lambda x, y: x < M['x0'] or y + 3 < M['y0'])
    fit_out(p, P, s, -s, s, low, bpy.data.fonts.load(os.path.join(ROOT, 'public', 'fonts', 'chakra-petch-latin-600-normal.woff2')))
    p.put(); grid(p, (-s, s), (-s, s), 0, 'floor', 'Floor', 4.9, True)
    for x in DOORS: p.face([(x - DW, -s - T, 0), (x + DW, -s - T, 0), (x + DW, -s, 0), (x - DW, -s, 0)], 'floor', 'Floor')
    a, b = DOORS[0] - DW, DOORS[-1] + DW  # the sides of the window, from wall to wall
    for u, v in (((a, 6.65), (b, 6.65)), ((b, 6.65), (b, 8.05)), ((b, 8.05), (a, 8.05)), ((a, 8.05), (a, 6.65))): p.face([(u[0], -s - T, u[1]), (v[0], -s - T, v[1]), (v[0], -s, v[1]), (u[0], -s, u[1])], 'steel')
    p.bake(only=('Room',)); return p


bpy.ops.wm.read_factory_settings(use_empty=True)
for name in ('Paint', 'Ground', 'Lines', 'Room', 'Floor', 'Wash'): material(name)
material('Cyan', 'cyan', 1.6); material('White', 'white', 1.6); material('Glass', 'dark', rough=.2, alpha=.8); material('Pane', 'pane', rough=.1, alpha=.12)
body = shell(); sign(body)
for part in (body, props(), forecourt(), room(), *(f(k, x) for k, x in enumerate(DOORS) for f in (shutter, spill))): part.build()
save(os.path.join(HERE, 'garage.blend'))
bpy.ops.export_scene.gltf(filepath=os.path.join(HERE, 'garage.glb'), export_format='GLB', export_yup=True, export_image_format='WEBP', export_image_quality=88, export_vertex_color='ACTIVE', export_all_vertex_colors=False)

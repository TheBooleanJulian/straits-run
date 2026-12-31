"""What stands inside the garage: walls, roof, lifts, dyno, office on its mezzanine, benches, shelves. Built twice from here: in full for the
garage screen (build_interior.py) and plainer for the building by the road (build_garage.py), with everything in the same place.

Metres, in the garage's own measure: see build_garage.py. Things that stand against a wall are described as you face it: x to the right along
the wall, y = 0 on it and negative towards you. The places the game must know (what the camera keeps clear of) are in plan.json.
"""
import math

import bpy
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

from kit import Part, every, rgb

DARK_SIDE = {'Room', 'Floor'}  # materials that take the light worked out here; the others shine by themselves


class Inside(Part):
    """A Part whose things can be put down anywhere, turned, and whose lamps light it: bake() works the light out for every face."""
    def __init__(self, name, fine): super().__init__(name); self.fine, self.m, self.lights = fine, Matrix(), []

    def put(self, x=0, y=0, turn=0, z=0): self.m = Matrix.Translation((x, y, z)) @ Matrix.Rotation(math.radians(turn), 4, 'Z'); return self

    def face(self, pts, colour, mat='Room', uvs=None, shade=1.0): super().face([tuple(self.m @ Vector(p)) for p in pts], colour, mat, uvs, shade)

    def box(self, x, y, z, colour, mat='Room', skip=''): super().box(x, y, z, colour, mat, skip)

    def shine(self, colour): return 'Glow' if self.fine else 'Cyan' if colour == 'accent' else 'White'

    def light(self, at, colour, power, way=None): self.lights.append((self.m @ Vector(at), rgb(colour)[:3], power, way and (self.m.to_3x3() @ Vector(way)).normalized()))

    def lamp(self, x, y, z, colour='panel', power=0.0, way=(0, 0, -1), skip='', points=None, off=(0, 0, 0)):
        """A box that shines, with the light it gives: power for each metre of it, thrown `way`, or all round, from `off` it so that what it lies on isn't flooded."""
        self.box(x, y, z, colour, self.shine(colour), skip)
        a, b = Vector((x[0], y[0], z[0])), Vector((x[1], y[1], z[1])); size = b - a; k = max(range(3), key=lambda i: size[i]); n = points or max(1, round(size[k] / 1.6))
        for i in range(n if power else 0):
            at = (a + b) / 2; at[k] = a[k] + size[k] * (i + .5) / n
            self.light(at + Vector(way or (0, 0, 0)) * .12 + Vector(off), colour, power * size[k] / n, way)

    def beam(self, a, b, w, colour, mat='Room', n=4, caps=False, turn=.5):
        """A bar, pipe or roller from a to b, w across, with n sides."""
        a, b = Vector(a), Vector(b); d = (b - a).normalized(); u = d.cross((0, 0, 1) if abs(d.z) < .9 else (1, 0, 0)).normalized(); v = d.cross(u); r = w / 2 / math.cos(math.pi / n)
        ring = [(u * math.cos(2 * math.pi * (k + turn) / n) + v * math.sin(2 * math.pi * (k + turn) / n)) * r for k in range(n)]
        for k in range(n): p, q = ring[k], ring[(k + 1) % n]; self.face([a + p, a + q, b + q, b + p], colour, mat)
        if caps: self.face([a + p for p in reversed(ring)], colour, mat); self.face([b + p for p in ring], colour, mat)

    def sheet(self, pts, colour, mat='Room', shade=1.0):
        """A face seen from both sides. In the plain room the game draws every face so."""
        self.face(pts, colour, mat, shade=shade)
        if self.fine or mat != 'Room': self.face(pts[::-1], colour, mat, shade=shade)

    def tyre(self, x, y, z, r=.34, w=.24, stand=None):
        """A tyre lying down, or standing with its axle along x or y (stand)."""
        n = 10 if self.fine else 6; put = {None: lambda a, b, h: (x + a, y + b, z + h), 'x': lambda a, b, h: (x + h, y + a, z + b), 'y': lambda a, b, h: (x + b, y + h, z + a)}[stand]
        at = lambda k, q, h: put(math.cos(2 * math.pi * k / n) * q, math.sin(2 * math.pi * k / n) * q, h - (w / 2 if stand else 0))
        for k in range(n):
            j = k + 1; self.face([at(k, r, .03), at(j, r, .03), at(j, r, w - .03), at(k, r, w - .03)], 'rubber', shade=.7 + .5 * (k % 2))
            self.face([at(k, r, w - .03), at(j, r, w - .03), at(j, r * .6, w), at(k, r * .6, w)], 'rubber2')
            if stand: self.face([at(j, r, .03), at(k, r, .03), at(k, r * .6, 0), at(j, r * .6, 0)], 'rubber2')
            if self.fine: self.face([at(j, r * .6, 0), at(k, r * .6, 0), at(k, r * .6, w), at(j, r * .6, w)], 'black')

    def crates(self, x0, x1, y0, y1, z, seed, high=.38, colours=('card', 'card2', 'steel2')):
        """A row of boxes side by side, no two rows alike."""
        k = 0
        while x0 < x1 - .25:
            q = (seed * 7 + k * 5) % 9; w = min((.42 + .045 * q) * (1 if self.fine else 1.7), x1 - x0); h = high * (.62 + .38 * ((seed + k * 4) % 5) / 4)
            if q != 4 or self.fine and k: self.box((x0 + .02, x0 + w - .02), (y0 + .02 * (q % 3), y1), (z, z + h), colours[(seed + k) % len(colours)], skip='bn'); self.fine and self.face([(x0 + w * .4, y0 + .02 * (q % 3) - .004, z + h * .5), (x0 + w * .6, y0 + .02 * (q % 3) - .004, z + h * .5), (x0 + w * .6, y0 + .02 * (q % 3) - .004, z + h * .72), (x0 + w * .4, y0 + .02 * (q % 3) - .004, z + h * .72)], 'black')
            x0 += w; k += 1

    def bake(self, ambient=.17, gain=1.15, seen=1.6, only=DARK_SIDE):
        """Lights every face: what falls on it from each lamp it can see, and a little from all round, less in corners. Big faces get it at each corner, so
        that pools of light spread over walls and floor; small ones as a whole, so that they stay flat."""
        self.put(); solid = [f for f in self.f if f[1] in DARK_SIDE]; tree = BVHTree.FromPolygons(self.v, [list(f[0]) for f in solid]); golden = math.pi * (3 - 5 ** .5); done = {}
        dome = [Vector((math.cos(golden * k) * (1 - z * z) ** .5, math.sin(golden * k) * (1 - z * z) ** .5, z)) for k in range(18) for z in [(k + .5) / 18]]

        def falls(at, n):
            key = tuple(round(c, 2) for c in (*at, *n))
            if key in done: return done[key]
            turn = Vector((0, 0, 1)).rotation_difference(n); open_ = 1.0
            for d in dome:
                hit = tree.ray_cast(at, turn @ d, seen)[3]
                if hit is not None: open_ -= (1 - hit / seen) / len(dome)
            k = ambient * open_ ** 1.5 * (.86 + .14 * n.z + .12 * n.x - .1 * n.y); out = [k * .93, k, k * 1.1]
            for p, c, power, way in self.lights:
                d = p - at; far = d.length; d /= far; cos = n.dot(d)
                if cos <= 0: continue
                if way is not None: cos *= max(0, -d.dot(way)) ** .7
                e = power * cos / (far * far + .15)
                if e < 4e-4: continue
                if tree.ray_cast(at, d, far - .05)[3] is not None: e *= .3  # what the walls send back into a shadow
                for i in range(3): out[i] += c[i] * e * gain
            done[key] = out; return out

        for k, (idx, mat, colours, uvs) in enumerate(self.f):
            if mat not in only: continue
            pts = [Vector(self.v[i]) for i in idx]; mid = sum(pts, Vector()) / len(pts); n = (pts[1] - pts[0]).cross(pts[2] - pts[0])
            if n.length < 1e-9: n = (pts[2] - pts[0]).cross(pts[-1] - pts[0])
            big = mat == 'Floor' or max((p - mid).length for p in pts) > .9; n.normalize()
            got = [falls(p + (mid - p).normalized() * min(.15, (mid - p).length) + n * .02, n) for p in pts] if big else [falls(mid + n * .02, n)] * len(pts)
            self.f[k] = (idx, mat, [tuple(min(1, a * b) for a, b in zip(c[:3], g)) + (1,) for c, g in zip(colours, got)], uvs)


# ---------------------------------------------------------------- the room itself
def walls(p, s, f, b, top, doors, foot, glass=None):
    """Four walls of concrete panels between steel columns, and the doorways in the front one. foot(side, at): how high a column starts, over what stands against the wall there, or None for no column."""
    step = 2.5 if p.fine else 4.9; rows = [3.3, 6.6] if p.fine else []; tone = lambda u, z: 'wall'; (dw, dh) = doors[1:]; p.put()
    e = .2 if p.fine else 0  # the frame round a door covers this much of the wall
    holes = [(-x - dw - e, -x + dw + e, 0, dh + e / 2) for x in doors[0]] + ([(-glass[1], -glass[0], glass[2], glass[3])] if glass else [])
    p.wall('n', f, (-s, s), (0, top), tone, holes, cuts=[-(a + c) / 2 for a, c in zip(doors[0], doors[0][1:])] + [8.6, 12] if p.fine else [], rows=rows, mat='Room')
    p.wall('s', b, (-s, s), (0, top), tone, cuts=every(-s, s, step), rows=rows, mat='Room'); p.wall('w', s, (-b, -f), (0, top), tone, cuts=every(-b, -f, step), rows=rows, mat='Room'); p.wall('e', -s, (f, b), (0, top), tone, cuts=every(f, b, step), rows=rows, mat='Room')
    n = 4 if p.fine else 1
    for i in range(n):
        for j in range(n): x0, x1, y0, y1 = -s + 2 * s * i / n, -s + 2 * s * (i + 1) / n, f + (b - f) * j / n, f + (b - f) * (j + 1) / n; p.face([(x0, y1, top), (x1, y1, top), (x1, y0, top), (x0, y0, top)], 'charcoal')
    # Columns: a flange on a web, or a plain post from afar.
    for y in every(f, b, 5):
        for q in (-1, 1):
            z = foot('e' if q > 0 else 'w', y)
            if z is None: continue
            if p.fine: p.box(sorted((q * s, q * (s - .24))), (y - .05, y + .05), (z, top - 1.1), 'steel', skip='tb'); p.box(sorted((q * (s - .24), q * (s - .3))), (y - .17, y + .17), (z, top - 1.1), 'steel', skip='tb')
            else: p.box(sorted((q * s, q * (s - .28))), (y - .16, y + .16), (z, top - 1), 'steel', skip='tb' + ('e' if q > 0 else 'w'))
    for x in every(-s, s, 5): p.box((x - .16, x + .16), (b - .26, b), (foot('n', x), top - 1.1), 'steel', skip='tbn')


def shutters(p, f, xs, dw, dh):
    """The roller doors from inside, shut: the same slats as outside, the drum over them, and cyan round the opening."""
    for x in xs:
        p.put(); y = f - .17
        for i in range(30):
            e, h = i * dh / 30, (i + 1) * dh / 30; m = e + .1
            if i: p.face([(x + dw, y + .01, e), (x - dw, y + .01, e), (x - dw, y + .045, m), (x + dw, y + .045, m)], 'slat', shade=.62); p.face([(x + dw, y + .045, m), (x - dw, y + .045, m), (x - dw, y + .01, h), (x + dw, y + .01, h)], 'slat', shade=.8)
        p.box((x - dw, x + dw), (y - .05, y + .06), (0, .15), 'steel', skip='sbew')
        for q in (-1, 1): p.face([(x + q * dw, f, 0), (x + q * dw, f - .2, 0), (x + q * dw, f - .2, dh), (x + q * dw, f, dh)][::q], 'steel'); p.box(sorted((x + q * dw, x + q * (dw + .22))), (f, f + .1), (0, dh + .1), 'steel', skip='sb')
        for q in (-1, 1): p.lamp(sorted((x + q * (dw - .07), x + q * dw)), (f - .06, f + .04), (0, dh - .07), 'accent', .06, None, skip='sbt', off=(0, 1.5, 0))
        p.lamp((x - dw, x + dw), (f - .06, f + .04), (dh - .07, dh), 'accent', .06, None, skip='st', off=(0, 1.5, -.3))
        p.face([(x - dw, f, dh), (x + dw, f, dh), (x + dw, f - .2, dh), (x - dw, f - .2, dh)], 'steel')
        # The lock bar across the middle, with its handle.
        for a, c in ((-dw + .07, -.4), (.4, dw - .07)): p.lamp((x + a, x + c), (y + .05, y + .1), (1.75, 1.81), 'accent', 0, None, skip='s')
        p.box((x - .36, x + .36), (y + .04, y + .12), (1.7, 1.86), 'steel2', skip='s'); p.box((x - dw - .22, x + dw + .22), (f, f + .1), (dh, dh + .12), 'steel', skip='s')
        # Their light on the polished floor, added to it.
        for a, w, k in ((x - dw, .16, .3), (x + dw, .16, .3), (x, dw, .07)): p.face([(a - w, f, .006), (a + w, f, .006), (a + w * 1.5, f + 3.6, .006), (a - w * 1.5, f + 3.6, .006)], [tuple(v * q for v in rgb('accent')[:3]) + (1,) for q in (k, k, 0, 0)], 'Wash')
        drum(p, x, f, dw, dh)


def drum(p, x, f, dw, dh):
    """The housing the curtain rolls into."""
    a, b, z = x - dw - .28, x + dw + .28, dh + .1; side = [(f, z), (f + .62, z), (f + .74, z + .2), (f + .74, z + .55), (f + .45, z + .78), (f, z + .78)]; p.put()
    for (y0, z0), (y1, z1) in zip(side, side[1:]): p.face([(a, y0, z0), (a, y1, z1), (b, y1, z1), (b, y0, z0)], 'steel')
    p.face([(b, y, h) for y, h in side], 'steel'); p.face([(a, y, h) for y, h in side][::-1], 'steel')


def roof(p, s, f, b, low, top, keep):
    """Trusses across the room, purlins along it, and what hangs from them: ducts, a tray of cables, pipes and rows of strip lights. keep(x, y): where a lamp may hang."""
    p.put(); ys = [y for y in every(f, b, 5)]; n = 12 if p.fine else 6; w = 2 * s / n; hi = top - .18
    for y in ys:
        if p.fine: p.box((-s, s), (y - .09, y + .09), (hi - .16, hi), 'steel', skip='ewt'); p.box((-s, s), (y - .08, y + .08), (low, low + .13), 'steel', skip='ew')
        else: p.box((-s, s), (y - .1, y + .1), (low, low + .16), 'steel', skip='ewt'); p.box((-s, s), (y - .1, y + .1), (hi - .16, hi), 'steel', skip='ewt')
        for k in range(n):
            x = -s + k * w; a, c = ((x, low + .1), (x + w / 2, hi - .1)), ((x + w / 2, hi - .1), (x + w, low + .1))
            for (x0, z0), (x1, z1) in (a, c):
                if p.fine: p.beam((x0, y, z0), (x1, y, z1), .08, 'steel')
                else: p.face([(x0, y - .02, z0), (x0 + .14, y - .02, z0), (x1 + .14, y - .02, z1), (x1, y - .02, z1)], 'steel')
    if p.fine:
        for x in (-12.5, -7.5, -2.5, 2.5, 7.5, 12.5): p.box((x - .05, x + .05), (f, b), (hi, hi + .12), 'steel', skip='snt')
        for a, c, r, z in (((-6.1, f), (-6.1, b), .5, low + .5), ((6.4, f), (6.4, 4.6), .36, low + .45)): p.beam((*a, z), (*c, z), r, 'duct', n=8)
        for y in (-12, -7.2, -2.4, 2.4, 7.2, 12): p.beam((-6.1, y - .06, low + .5), (-6.1, y + .06, low + .5), .56, 'steel', n=8, caps=True)
        p.box((.2, .7), (f, b), (low + .2, low + .28), 'steel', skip='sn'); [p.beam((x, f, low + .33), (x, b, low + .33), .05, 'black') for x in (.32, .45, .58)]
        for x, c in ((-13.9, 'duct'), (-13.65, 'strap'), (13.9, 'duct')): p.beam((x, f, low + .25), (x, b, low + .25), .09, c, n=5)
    long = 4.0 if p.fine else 5.6; rows = (-10.2, -3.4, 3.4, 10.2)
    for x in rows:
        for k in range(6 if p.fine else 4):
            y = f + .9 + (k + .5) * (b - f - 1.8) / (6 if p.fine else 4)
            if not keep(x, y): continue
            z = low - .3; p.lamp((x - .07, x + .07), (y - long / 2, y + long / 2), (z, z + .05), 'panel', .62 if p.fine else .55, skip='t')
            if p.fine:
                p.box((x - .11, x + .11), (y - long / 2 - .04, y + long / 2 + .04), (z + .05, z + .13), 'steel')
                for q in (-1.5, 1.5): p.sheet([(x - .01, y + q, z + .13), (x + .01, y + q, z + .13), (x + .01, y + q, low + .1), (x - .01, y + q, low + .1)], 'steel')


# ---------------------------------------------------------------- against the walls
def bench(p, w=6.0, peg=True, store=False, seed=1):
    """A workbench 0.9 m high with nine drawers in three cabinets, and over it a lit wall of tools."""
    h, d = w / 2, .8; p.box((-h, h), (-d, 0), (.83, .9), 'wood', skip='n' if p.fine else 'nb'); p.box((-h, h), (-d, 0), (.9, .905), 'wood2', skip='nbews')
    for i, c in enumerate((-h + .68, h * .17, h - .68)):
        p.box((c - .6, c + .6), (-d + .06, 0), (.07 if p.fine else 0, .83), 'steel', skip='nbt')
        for k in range(3):
            z0, z1 = .11 + k * .24, .11 + k * .24 + .21; y = -d + .05
            if p.fine: p.face([(c - .55, y, z0), (c + .55, y, z0), (c + .55, y, z1), (c - .55, y, z1)], 'case', shade=1.25)
            p.face([(c - .42, y - .012, z1 - .055), (c + .42, y - .012, z1 - .055), (c + .42, y - .012, z1 - .02), (c - .42, y - .012, z1 - .02)], 'accent2', p.shine('accent'))
    p.face([(-h, -.06, 0), (h, -.06, 0), (h, -.06, .83), (-h, -.06, .83)], 'black')
    if p.fine:
        for x in (-h + .05, h - .05): p.box((x - .05, x + .05), (-d + .03, -d + .13), (0, .83), 'steel', skip='tb')
        # A vice, tins, a tool box and bits and pieces along the back.
        x = h * .52; p.box((x - .1, x + .1), (-.72, -.42), (.9, 1.02), 'steel2'); p.box((x - .13, x + .13), (-.78, -.7), (.98, 1.12), 'duct'); p.box((x - .13, x + .13), (-.62, -.56), (.98, 1.12), 'duct')
        for k in range(9):
            q = (seed * 5 + k * 7) % 11; x = -h + .5 + k * (w - 1) / 8 + .04 * (q - 5)
            if q % 3 == 0: p.beam((x, -.3, .9), (x, -.3, 1.06 + .02 * (q % 4)), .13, 'accent3' if q % 2 else 'duct', n=6, caps=True)
            elif q % 3 == 1: p.box((x - .2, x + .2), (-.42, -.2), (.9, 1.08), 'steel2' if q % 2 else 'wood', skip='bn'); p.box((x - .15, x + .15), (-.33, -.29), (1.08, 1.13), 'black', skip='bn')
            else: [p.beam((x + a, -.28 + b, .9), (x + a, -.28 + b, 1.02 + c), .07, 'amber' if a > 0 else 'duct', n=5, caps=True) for a, b, c in ((-.1, 0, .06), (0, .06, .0), (.1, -.02, .1))]
    if not peg: return
    p.face([(-h, -.03, 1.0), (h, -.03, 1.0), (h, -.03, 2.3), (-h, -.03, 2.3)], 'case')
    if p.fine:
        # 24 hooks, each with a tool: spanners, hammers, pliers and screwdrivers.
        n = 24
        for k in range(n):
            x = -h + .3 + k * (w - .6) / (n - 1); q = (k * 5 + seed) % 7; top, long, y = 2.08 - .05 * (k % 3), .3 + .06 * q, -.045; t = lambda a, b, z0, z1, c, s=1.0: p.face([(x + a, y, z0), (x + b, y, z0), (x + b, y, z1), (x + a, y, z1)], c, shade=s)
            if q in (0, 3, 5): t(-.018, .018, top - long, top, 'accent3' if q else 'tool'); t(-.045, .045, top - .05, top + .05, 'tool'); t(-.04, .04, top - long - .05, top - long + .03, 'tool')
            elif q in (1, 6): t(-.02, .02, top - long, top - .06, 'wood2'); t(-.09, .07, top - .06, top + .03, 'tool')
            else: t(-.045, -.012, top - long * .8, top - .08, 'accent3'); t(.012, .045, top - long * .8, top - .08, 'accent3'); t(-.03, .03, top - .1, top + .03, 'tool')
            if k % 2: t(-.05, .05, 1.36, 1.44 + .03 * (q % 3), 'steel2' if q % 2 else 'accent3')
    else:
        for k in range(9): x = -h + .4 + k * (w - .8) / 8; p.face([(x - .06, -.05, 1.5 - .1 * (k % 2)), (x + .06, -.05, 1.5 - .1 * (k % 2)), (x + .06, -.05, 2.05), (x - .06, -.05, 2.05)], 'accent3' if k % 3 else 'tool')
    e = .62 if store else .42; p.box((-h, h), (-e, 0), (2.34, 2.41), 'steel', skip='n'); p.lamp((-h + .3, h - .3), (-e + .05, -e + .1), (2.3, 2.34), 'warm', .26, (0, .5, -.87), skip='tn', points=5)
    if p.fine:
        for x in (-h + .03, h - .03): p.box((x - .03, x + .03), (-e, 0), (.9, 2.34), 'steel', skip='tbn')
    if store:
        p.crates(-h + .1, h * .3, -.56, -.05, 2.41, seed, .5)
        for k in range(4 if p.fine else 2): p.tyre(h * .42 + k * .3 + (.0 if k < 2 else .12), -.36, 2.75, .34, .24, 'x')


def shelving(p, w=4.0, seed=1):
    """A rack 4.0 m wide, 2.4 m high and 0.6 m deep: five levels of boxes and tyres."""
    h = w / 2; levels = (.12, .68, 1.24, 1.8, 2.36)
    for x in ((-h, 0, h) if p.fine else (-h, h)):
        for y in (-.58, -.04): p.box((x - .035, x + .035), (y - .03, y + .03), (0, 2.4 if x or not p.fine else 2.62), 'steel', skip='tb')
    for k, z in enumerate(levels):
        p.box((-h, h), (-.6, 0), (z - .05, z), 'steel', skip='new' if p.fine else 'newb')
        for a, b in ((-h + .06, -.06), (.06, h - .06)):
            q = (seed + k * 2 + (a > 0)) % 5
            if q == 1 and k < 4:
                if p.fine: [p.tyre(a + .32 + i * .3, -.31, z + .245, .245, .2, 'x') for i in range(4)]
                else: p.box((a + .1, b - .3), (-.55, -.05), (z, z + .42), 'rubber', skip='bn')
            elif p.fine or q != 2: p.crates(a, b, -.55, -.06, z, seed + k * 3 + (a > 0), .42)


def chest(p, w=.95, h=1.35):
    """A tool chest on castors, with a handle on every drawer."""
    p.box((-w / 2, w / 2), (-.55, 0), (.12, h), 'case', skip='nb'); p.box((-w / 2 - .02, w / 2 + .02), (-.57, 0), (h, h + .04), 'steel2', skip='n')
    n = 7 if p.fine else 0
    for k in range(n): z = .2 + k * (h - .25) / n; p.face([(-w / 2 + .05, -.556, z), (w / 2 - .05, -.556, z), (w / 2 - .05, -.556, z + .11), (-w / 2 + .05, -.556, z + .11)], 'steel'); p.face([(-w / 2 + .1, -.565, z + .08), (w / 2 - .1, -.565, z + .08), (w / 2 - .1, -.565, z + .1), (-w / 2 + .1, -.565, z + .1)], 'accent2', p.shine('accent'))
    for x in (-w / 2 + .08, w / 2 - .08) if p.fine else (): p.box((x - .05, x + .05), (-.5, -.05), (0, .12), 'black', skip='tbn')


# ---------------------------------------------------------------- the bays
def lift(p, x, y, up=.0):
    """A two-post lift, 5.5 m to its beam and 3.4 m wide, its arms down or raised."""
    p.put(x, y)
    for q in (-1, 1):
        a, b = sorted((q * 1.7, q * 1.36)); p.box((a, b), (-.2, .2), (0, 5.5), 'steel', skip='tb')
        if p.fine: p.face([(q * 1.355, q * .11, 0), (q * 1.355, -q * .11, 0), (q * 1.355, -q * .11, 5.3), (q * 1.355, q * .11, 5.3)], 'black'); p.box(sorted((q * 1.78, q * 1.2)), (-.55, .55), (0, .035), 'steel2', skip='b')
        c = sorted((q * 1.42, q * 1.2)); p.box(c, (-.24, .24), (up + .1, up + .62), 'accent3', skip='b' if not up else '')
        for e in (-1, 1):
            # An arm in two stages, narrower towards the pad at its end.
            m, n = Vector((q * 1.24, e * .16, up + .2)), Vector((q * .62, e * 1.18, up + .16)); mid = m.lerp(n, .55); p.beam(m, mid, .17, 'amber', caps=p.fine); p.beam(mid, n, .11, 'amber', caps=p.fine)
            if p.fine: p.beam(n + Vector((0, 0, -.05)), n + Vector((0, 0, .13)), .2, 'accent3', n=6, caps=True)
        if p.fine: p.box(sorted((q * 1.7, q * 1.78)), (-.12, .12), (1.25, 1.75), 'accent3' if q > 0 else 'steel2', skip='')
    p.box((-1.7, 1.7), (-.12, .12), (5.36, 5.6), 'steel'); p.box((-1.36, 1.36), (-.16, .16), (0, .05), 'steel2', skip='bew')


def coupe(p, x, y, z, turn=0):
    """A dark coupe of no make, for scale on the lift."""
    p.put(x, y, turn, z)
    #      along   sill  waist  half width at sill, waist; roof height and half width (or none)
    rows = [(-2.25, .32, .55, .70, .74, None), (-2.1, .2, .74, .82, .84, None), (-1.0, .16, .86, .9, .88, (.88, .80)), (-.35, .16, .9, .9, .88, (1.26, .60)), (.55, .16, .92, .91, .9, (1.29, .60)), (1.55, .18, .98, .92, .88, (1.02, .70)), (2.1, .28, .96, .86, .80, None), (2.25, .42, .8, .74, .70, None)]
    line = lambda r: [(-r[3], r[0], r[1]), (-r[4], r[0], r[2] * .62 + r[1] * .38), (-r[4] * .97, r[0], r[2]), (-(r[5] or (0, r[4] * .8))[1], r[0], (r[5] or (r[2] + .03, 0))[0]), ((r[5] or (0, r[4] * .8))[1], r[0], (r[5] or (r[2] + .03, 0))[0]), (r[4] * .97, r[0], r[2]), (r[4], r[0], r[2] * .62 + r[1] * .38), (r[3], r[0], r[1])]
    for i, (a, b) in enumerate(zip(rows, rows[1:])):
        q, r = line(a), line(b)
        for k in range(7): glass = 2 <= i <= 4 and k in (2, 4) or i in (2, 4) and k == 3; p.face([q[k], q[k + 1], r[k + 1], r[k]], 'black' if glass else 'body', shade=1 if glass else .9 + .12 * (k % 2))
        p.face([q[0], r[0], r[7], q[7]], 'black')
    p.face(line(rows[0])[::-1], 'body'); p.face(line(rows[-1]), 'body'); p.face([(.62, 2.252, .66), (-.62, 2.252, .66), (-.62, 2.252, .72), (.62, 2.252, .72)], 'accent2', p.shine('accent'))
    for a in (-1.42, 1.4):
        for q in (-1, 1):
            c = q * .84; p.beam((c - .12, a, .2), (c + .12, a, .2), .68, 'rubber', n=10, caps=True)
            for k in range(5): t = 2 * math.pi * k / 5; u, v = math.cos(t), math.sin(t); s = c + q * .125; p.face([(s, a - v * .04, .2 + u * .04), (s, a + v * .04, .2 - u * .04), (s, a + u * .27 + v * .04, .2 + v * .27 - u * .04), (s, a + u * .27 - v * .04, .2 + v * .27 + u * .04)][::q], 'duct')


def outline(p, text, size, x, z, y=-.03, wide=.026, font=None):
    """Letters drawn as lines of light, centred on x, their feet at z. In the plain room they are filled, which takes fewer faces."""
    t = bpy.data.curves.new('t', 'FONT'); t.body, t.font, t.size, t.align_x, t.fill_mode, t.resolution_u, t.space_character = text, font, size, 'CENTER', 'NONE' if p.fine else 'BOTH', 1, 1.08
    o = bpy.data.objects.new('t', t); bpy.context.collection.objects.link(o); bpy.context.view_layer.update(); me = o.to_mesh()
    if not p.fine: [p.face([(x + me.vertices[i].co.x, y, z + me.vertices[i].co.y) for i in g.vertices], 'accent2', p.shine('accent')) for g in me.polygons]
    for e in me.edges if p.fine else ():
        a, b = (me.vertices[i].co.to_2d() for i in e.vertices); d = b - a
        if d.length < 1e-4: continue
        d.normalize(); n = Vector((-d.y, d.x)) * wide / 2; a, b = a - d * wide / 2, b + d * wide / 2; q = [a - n, b - n, b + n, a + n]
        p.face([(x + c.x, y, z + c.y) for c in q], 'accent', p.shine('accent'))
    bpy.data.objects.remove(o)


def dyno(p, x0, x1, y, wall, f, font):
    """The rolling road, 7.0 x 3.0 m with its ramps, nose to the wall under its sign; the desk with its screens; a console; a fan and an extractor."""
    p.put(); hi, ramp, half = .42, 1.45, 1.5; e = x1 - ramp; tracks = ((y - 1.32, y - .42), (y + .42, y + 1.32)); front, rear = x0 + 1.15, e - .95; pit = .36
    # The bed: a skirt all round, the middle, and each track cut where its rollers lie.
    p.box((x0, e), (y - half, y + half), (0, hi), 'case', skip='tb')
    p.box((x0 - .03, e + .03), (y - half - .03, y - half + .18), (hi - .06, hi), 'steel2', skip='b'); p.box((x0 - .03, e + .03), (y + half - .18, y + half + .03), (hi - .06, hi), 'steel2', skip='b')
    p.face([(x0, y - .42, hi), (e, y - .42, hi), (e, y + .42, hi), (x0, y + .42, hi)], 'steel')
    for a, b in tracks:
        for u, v in ((x0, front - pit), (front + pit, rear - pit), (rear + pit, e)): p.face([(u, a, hi), (v, a, hi), (v, b, hi), (u, b, hi)], 'deck')
        for c in (front, rear):
            p.face([(c - pit, a, hi - .2), (c + pit, a, hi - .2), (c + pit, b, hi - .2), (c - pit, b, hi - .2)], 'black')
            if p.fine:
                for (u, v), (s, t) in (((c - pit, b), (c - pit, a)), ((c + pit, a), (c + pit, b)), ((c - pit, a), (c + pit, a)), ((c + pit, b), (c - pit, b))): p.face([(u, v, hi - .2), (s, t, hi - .2), (s, t, hi), (u, v, hi)][::-1], 'black')
            n = 12 if p.fine else 6; r = .3; q = lambda k: (c + math.cos(math.pi * k / (n // 2)) * r, hi - .14 + math.sin(math.pi * k / (n // 2)) * r)
            for k in range(n // 2):
                (xa, za), (xb, zb) = q(k), q(k + 1); m = .13
                for u, v, col, mat in ((a + .03, a + m, 'duct', 'Room'), (a + m, b - m, 'accent2', p.shine('accent')), (b - m, b - .03, 'duct', 'Room')): p.face([(xa, u, za), (xa, v, za), (xb, v, zb), (xb, u, zb)], col, mat, shade=1 if mat == 'Room' else .45 + .5 * math.sin(math.pi * (k + .5) / (n // 2)))
            end = [q(k) for k in range(n // 2 + 1)]; p.face([(x, a + .03, z) for x, z in end], 'steel2'); p.face([(x, b - .03, z) for x, z in end[::-1]], 'steel2')
            p.light((c, (a + b) / 2, hi + .4), 'accent', .05)
        # The ramp up to this track, ribbed.
        n = 7 if p.fine else 1
        for k in range(n): u, v = e + ramp * k / n, e + ramp * (k + 1) / n; g = lambda x: hi * (x1 - x) / ramp; p.face([(u, a, g(u)), (v, a, g(v)), (v, b, g(v)), (u, b, g(u))], 'deck', shade=1.0 if k % 2 else 1.3)
        for w, s in ((a, 1), (b, -1)): p.face([(e, w, 0), (x1, w, 0), (e, w, hi)][::s], 'steel')
    if p.fine:
        for q in (-.2, .2): p.beam((front + .3, y + q, hi + .015), (rear - .3, y + q * 1.6, hi + .015), .05, 'strap')
        for k in range(1, 5): u = x0 + (e - x0) * k / 5; p.box((u - .03, u + .03), (y + half, y + half + .02), (.03, hi - .06), 'steel', skip='bs')
    # The sign, over the nose.
    p.put(wall, y, 90); outline(p, 'STRAITS RUN', .86, 0, 4.4, font=font); outline(p, 'DYNO', .86, 0, 3.3, font=font); p.lamp((-2.6, 2.6), (-.04, -.02), (4.19, 4.215), 'accent', 0, None, skip='n')
    for x in (-2, 0, 2): p.light((x, -.7, 4.0), 'accent', .2)
    # Desk and screens, on the front wall.
    p.put((x0 + e) / 2 - .4, f, 180); p.box((-1.9, 1.9), (-.75, 0), (.8, .86), 'steel2', skip='n'); p.box((-1.85, -1.1), (-.7, 0), (0, .8), 'case', skip='nbt'); p.box((1.1, 1.85), (-.7, 0), (0, .8), 'case', skip='nbt')
    for k, x in enumerate((-1.2, 0, 1.2)): screen(p, x, -.22, 1.18, 1.1, .66, k + 1); p.light((x, -.7, 1.5), 'accent', .1); screen(p, x, -.5, .9, .42, .24, k + 4) if p.fine else None
    p.face([(-1.9, -.04, .9), (1.9, -.04, .9), (1.9, -.04, 2.05), (-1.9, -.04, 2.05)], 'case')
    # The console beside the bed, its screen towards the driver.
    p.put(x0 + .75, y + half + .75, 180); p.box((-.38, .38), (-.35, .35), (0, 1.0), 'case', skip='b'); p.box((-.38, .38), (.0, .35), (1.0, 1.95), 'case', skip='b'); p.face([(-.38, -.35, 1.0), (.38, -.35, 1.0), (.38, 0, 1.18), (-.38, 0, 1.18)], 'steel2'); [p.face([(x, -.35, 1.0), (x, 0, 1.0), (x, 0, 1.18)][::q], 'case') for x, q in ((.38, 1), (-.38, -1))]; screen(p, 0, -.012, 1.3, .62, .45, 3, stand=False)
    p.put(wall, y + half + 2.0, 90)
    if p.fine:
        for k in range(3): p.tyre(-.45 + k * .3, -.45, .36, .36, .26, 'x')
        for k in range(4): p.tyre(1.0, -.5, k * .25)
    # A fan before the nose, and the duct that takes the fumes to the roof.
    p.put(wall + .42, y, 90); r = .62; p.box((-.7, .7), (-.3, .3), (0, .16), 'steel', skip='b')
    if p.fine:
        n = 12; at = lambda k, q, d: (math.cos(2 * math.pi * k / n) * q, d, 1.0 + math.sin(2 * math.pi * k / n) * q)
        for k in range(n): p.face([at(k, r, .15), at(k + 1, r, .15), at(k + 1, r, -.2), at(k, r, -.2)], 'steel2'); p.face([at(k, r, -.2), at(k + 1, r, -.2), at(k + 1, r * .88, -.2), at(k, r * .88, -.2)], 'steel2'); p.face([at(k + 1, r * .88, .1), at(k, r * .88, .1), at(k, r * .88, -.2), at(k + 1, r * .88, -.2)], 'steel')
        p.face([at(k, r * .88, .1) for k in range(n)], 'black')
        for k in range(5): t = 2 * math.pi * k / 5; u = [(math.cos(t + a) * q, d, 1 + math.sin(t + a) * q) for a, q, d in ((0, .1, -.06), (-.1, .5, -.1), (.45, .5, .0), (.6, .1, .02))]; p.sheet(u[:3], 'duct'); p.sheet([u[0], *u[2:]], 'duct')
    p.put(); c = (wall + .55, f + .55); path = [(*c, .9), (*c, 3.1), (c[0] + .7, c[1] + .35, 4.0), (c[0] + .7, c[1] + .35, 5.3), (*c, 6.2), (*c, 8.6)]
    for a, b in zip(path, path[1:]): p.beam(a, b, .5, 'duct', n=8 if p.fine else 5, caps=p.fine)
    p.box((wall + .15, wall + .95), (f + .15, f + .95), (0, .95), 'steel', skip='b')
    if p.fine:
        for (a, b, z) in path[1:-1]: p.beam((a, b, z - .07), (a, b, z + .07), .6, 'steel2', n=8, caps=True)


def screen(p, x, y, z, w, h, seed, stand=True):
    """A monitor facing out of the wall, showing curves."""
    a, b = x - w / 2, x + w / 2; p.box((a, b), (y, y + .05), (z, z + h), 'black', skip='' if p.fine else 'nb'); g = .03; q = y - .006
    p.face([(a + g, q, z + g), (b - g, q, z + g), (b - g, q, z + h - g), (a + g, q, z + h - g)], 'screen2', p.shine('accent') if p.fine else 'Room')
    if stand: p.box((x - .04, x + .04), (y + .01, y + .05), (z - .3, z), 'steel', skip='tb')
    if not p.fine: return
    q -= .006; W, H = w - 4 * g, h - 4 * g; pts = [(a + 2 * g + W * k / 6, z + 2 * g + H * (.15 + .7 * abs(math.sin(k * .55 + seed)))) for k in range(7)]
    for (x0, z0), (x1, z1) in zip(pts, pts[1:]): p.face([(x0, q, z0 - .008), (x1, q, z1 - .008), (x1, q, z1 + .008), (x0, q, z0 + .008)], 'accent', p.shine('accent'))
    for k in range(2): p.face([(a + 2 * g, q, z + h * (.3 + k * .35)), (b - 2 * g, q, z + h * (.3 + k * .35)), (b - 2 * g, q, z + h * (.3 + k * .35) + .005), (a + 2 * g, q, z + h * (.3 + k * .35) + .005)], 'accent3', p.shine('accent'))


# ---------------------------------------------------------------- the office and the corner under it
def chair(p, x, y, turn, z):
    p.put(x, y, turn, z); p.box((-.25, .25), (-.24, .24), (.42, .5), 'leather', skip=''); p.box((-.23, .23), (.2, .27), (.5, .98), 'leather', skip='b')
    if p.fine: p.box((-.03, .03), (-.03, .03), (.08, .42), 'steel', skip='tb'); p.box((-.26, .26), (-.03, .03), (.02, .08), 'steel', skip='b'); p.box((-.03, .03), (-.26, .26), (.02, .08), 'steel', skip='b'); [p.box((s - .02, s + .02), (-.18, .2), (.64, .68), 'steel') for s in (-.27, .27)]


def plant(p, x, y, z, high=1.5):
    p.put(x, y, 0, z); p.beam((0, 0, 0), (0, 0, .42), .4, 'case', n=6); n = 11 if p.fine else 4
    if p.fine: p.face([(math.cos(t) * .2, math.sin(t) * .2, .38) for t in (math.pi / 3 * k for k in range(6))], 'black')
    for k in range(n):
        t = 2.4 * k; u, v = math.cos(t), math.sin(t); r = .3 + .25 * ((k * 3) % 5) / 4; h = high * (1 - .42 * (k % 4) / 3); a = Vector((u * .05, v * .05, .38)); m = Vector((u * r * .65, v * r * .65, h * .85)); e = Vector((u * r * 1.35, v * r * 1.35, h * .8)); s = Vector((-v, u, 0)) * .085
        [p.sheet(q, 'leaf', shade=.75 + .1 * (k % 4)) for q in ([a, m + s, e], [a, e, m - s])]


def sofa(p, w=2.3):
    p.box((-w / 2, w / 2), (-.92, 0), (.1, .42), 'leather', skip='nb'); p.box((-w / 2, w / 2), (-.26, 0), (.42, .86), 'leather', skip='nb'); [p.box((x - .11, x + .11), (-.92, 0), (.42, .62), 'leather', skip='nb') for x in (-w / 2 + .11, w / 2 - .11)]
    if p.fine:
        for k in range(3): a = -w / 2 + .24 + k * (w - .48) / 3; p.box((a + .01, a + (w - .48) / 3 - .01), (-.95, -.24), (.42, .53), 'leather2', skip='n'); p.box((a + .01, a + (w - .48) / 3 - .01), (-.38, -.24), (.53, .92), 'leather2', skip='b')


def table(p, w, d, h, top='wood'):
    p.box((-w / 2, w / 2), (-d / 2, d / 2), (h - .05, h), top)
    for a in (-1, 1):
        for b in (-1, 1): p.box(sorted((a * w / 2 - a * .06, a * w / 2)), sorted((b * d / 2 - b * .06, b * d / 2)), (0, h - .05), 'black', skip='tb' if p.fine else 'tbn' if b > 0 else 'tbs')


def desk(p, w=2.6, screens=2):
    p.box((-w / 2, w / 2), (-.8, 0), (.7, .76), 'wood', skip='n'); p.box((-w / 2, -w / 2 + .5), (-.75, 0), (0, .7), 'case', skip='nbt'); p.box((w / 2 - .06, w / 2), (-.75, 0), (0, .7), 'case', skip='nbt')
    for k in range(screens): x = (k - (screens - 1) / 2) * .82; screen(p, x, -.25, .98, .74, .44, k + 5); p.light((x, -.6, 1.2), 'accent', .06)


def mezzanine(p, M, s, b, st, roof_lights=True):
    """A glass office 12 x 10 m on a deck 5 m up in the back corner, hung from the roof so that nothing stands under its edge; a walkway with a railing round it, and stairs along the back wall."""
    p.put(); x0, y0, F, up, D = M['x0'], M['y0'], M['floor'], M['ceiling'], M['deck']; gx, gy, z0, z1 = x0 + M['walk'], y0 + M['walk'], F, F + up; low = F - D
    # The deck: steel round the edge, joists under it, cyan along the bottom.
    n = 4 if p.fine else 1; X, Y = [x0 + (s - x0) * k / n for k in range(n + 1)], [y0 + (b - y0) * k / n for k in range(n + 1)]
    for i in range(n):
        for j in range(n): p.face([(X[i], Y[j + 1], low), (X[i + 1], Y[j + 1], low), (X[i + 1], Y[j], low), (X[i], Y[j], low)], 'steel2'); p.face([(X[i], Y[j], F), (X[i + 1], Y[j], F), (X[i + 1], Y[j + 1], F), (X[i], Y[j + 1], F)], 'deck', shade=1.4)
    p.box((x0 - .06, s), (y0 - .06, y0 + .02), (low - .08, F + .03), 'steel', skip='e'); p.box((x0 - .06, x0 + .02), (y0 - .06, b), (low - .08, F + .03), 'steel', skip='n' if p.fine else 'nes')
    p.lamp((x0 - .1, s), (y0 - .1, y0 - .06), (low - .06, low + .02), 'accent', .12, None, skip='ne', off=(0, -.4, -.3)); p.lamp((x0 - .1, x0 - .06), (y0 - .06, st['y0'] if p.fine else b), (low - .06, low + .02), 'accent', .12, None, skip='ne', off=(-.4, 0, -.3))
    if p.fine: [p.box((x0, s), (y - .06, y + .06), (low - .14, low), 'steel', skip='tew') for y in every(y0, b, 2.5)]
    for x in (x0 + 2.3, x0 + 6, x0 + 9.7):
        for y in ((y0 + 2.6, y0 + 7) if p.fine else (y0 + 4.6,)): p.lamp((x - 1.1, x + 1.1), (y - .06, y + .06), (low - .2, low - .15), 'panel', .75 if p.fine else 1.3, skip='t')
    # The office: steel frame, glass, a flat roof with cyan along its edge.
    p.box((gx - .12, s), (gy - .12, b), (z1, z1 + .25), 'steel', skip='ne'); p.lamp((gx - .16, s), (gy - .16, gy - .12), (z1 + .19, z1 + .23), 'accent', .05, None, skip='ne', off=(0, -.3, .3)); p.lamp((gx - .16, gx - .12), (gy - .12, b), (z1 + .19, z1 + .23), 'accent', .05, None, skip='ne', off=(-.3, 0, .3))
    m = .09 if p.fine else .11
    p.box((gx, s), (gy, gy + m), (z0, z0 + .12), 'steel', skip='be'); p.box((gx, gx + m), (gy, b), (z0, z0 + .12), 'steel', skip='bn')
    for x in [gx + m / 2, *every(gx, s, 1.55 if p.fine else 2.2)]: p.box((x - m / 2, x + m / 2), (gy, gy + m), (z0, z1), 'steel', skip='tb' if p.fine else 'tbn')
    for y in every(gy, b, 1.55 if p.fine else 2.2): p.box((gx, gx + m), (y - m / 2, y + m / 2), (z0, z1), 'steel', skip='tb' if p.fine else 'tbe')
    p.sheet([(gx, gy + .03, z0), (s, gy + .03, z0), (s, gy + .03, z1), (gx, gy + .03, z1)], 'pane', 'Pane'); p.sheet([(gx + .03, b, z0), (gx + .03, gy, z0), (gx + .03, gy, z1), (gx + .03, b, z1)], 'pane', 'Pane')
    for x in ((gx + 2.6, gx + 5.6, gx + 8.8) if p.fine else (gx + 3, gx + 8)): p.lamp((x - .06, x + .06), (gy + 1, b - 1.2), (z1 - .1, z1 - .05), 'panel', 1.1, skip='t', points=4)
    # In it: a table to meet at, a desk, a sofa round a low table, plants and a cupboard. The plain room leaves out what can't be seen from down there.
    p.put(gx + 3.2, gy + 2.7, 0, F); table(p, 2.6, 1.15, .76)
    for x, y, t in ((-.7, -1.0, 180), (.7, -1.0, 180), (-.7, 1.0, 0), (.7, 1.0, 0), (-1.8, 0, 90), (1.8, 0, -90)) if p.fine else (): chair(p, gx + 3.2 + x, gy + 2.7 + y, t, F)
    if p.fine:
        p.put(gx + 7.3, b, 0, F); desk(p, 2.8, 2); chair(p, gx + 7.3, b - 1.35, 180, F); p.put(s, gy + 2.7, -90, F); sofa(p)
        p.put(s - 1.9, gy + 2.7, 90, F); table(p, 1.3, .75, .4); p.put(0, 0, 0, F); p.face([(s - 3.1, gy + 1.2, .015), (s - .3, gy + 1.2, .015), (s - .3, gy + 4.2, .015), (s - 3.1, gy + 4.2, .015)], 'rug')
        p.put(gx + 3.1, b, 0, F); p.box((-1.6, 1.6), (-.45, 0), (0, 1.9), 'case', skip='nb'); [p.face([(-1.55 + k * .78, -.456, .06), (-.82 + k * .78, -.456, .06), (-.82 + k * .78, -.456, 1.84), (-1.55 + k * .78, -.456, 1.84)], 'steel') for k in range(4)]
        plant(p, s - .6, gy + .7, F); plant(p, s - .6, b - .7, F)
    plant(p, gx + .75, gy + .75, F, 1.7)
    # The railing: posts, a top rail and two more, open where the stairs arrive.
    p.put(); end = st['y0'] + .05; rail = lambda a, b_: [p.beam((*a, F + h), (*b_, F + h), w, 'steel') for h, w in (((1.05, .06), (.7, .03), (.35, .03)) if p.fine else ((1.05, .07),))]
    rail((x0, y0), (s, y0)); rail((x0, y0), (x0, end))
    for x in [x0, *every(x0, s, 1.5 if p.fine else 3)]: p.box((x - .025, x + .025), (y0 - .025, y0 + .025), (F, F + 1.05), 'steel', skip='tb')
    for y in [*every(y0, end, 1.5 if p.fine else 3), end]: p.box((x0 - .025, x0 + .025), (y - .025, y + .025), (F, F + 1.05), 'steel', skip='tb')
    # Hangers up to the trusses at the free corner and along the edges, and a bracket on the walls.
    for x, y in ((gx, gy), (gx + 5.4, gy), (gx, gy + 4.4)): p.box((x, x + .1), (y, y + .1), (z1 + .25, M['hang']), 'steel', skip='tb')
    stairs(p, st['x0'], x0, st['y0'], b - .1, F)


def stairs(p, x0, x1, y0, y1, high):
    """Open treads between two strings, up to the walkway, with a rail on the open side."""
    p.put(); n = 24 if p.fine else 12; run, rise = (x1 - x0) / n, high / n
    for k in range(n - 1): x, z = x0 + k * run, (k + 1) * rise; p.box((x, x + run + .03), (y0 + .05, y1 - .05), (z - .05, z), 'deck', skip='wn') if p.fine else p.face([(x, y0, z), (x + run + .1, y0, z), (x + run + .1, y1, z), (x, y1, z)], 'deck'); p.face([(x, y0 + .05, z - .05), (x, y0 + .05, z), (x, y1 - .05, z), (x, y1 - .05, z - .05)], 'steel2')
    for y in (y0, y1 - .05):
        a, b = (x0 - .1, 0), (x1, high); q = [(x0 - .12, 0), (x0 + .3, 0), (x1, high - .32), (x1, high)]
        for d, t in ((0, 1), (.05, -1)): p.face([(x, y + d, z) for x, z in q][::t], 'steel')
        p.face([(q[0][0], y, 0), (q[3][0], y, high), (q[3][0], y + .05, high), (q[0][0], y + .05, 0)], 'steel')
        if p.fine: p.face([(q[1][0], y + .05, 0), (q[2][0], y + .05, q[2][1]), (q[2][0], y, q[2][1]), (q[1][0], y, 0)], 'steel')
    for h, w in ((1.0, .06), (.55, .03)) if p.fine else ((1.0, .07),): p.beam((x0, y0, h), (x1, y0, high + h), w, 'steel')
    for k in range(0, n + 1, 4 if p.fine else 6): x = x0 + k * run; p.box((x - .02, x + .02), (y0 - .02, y0 + .02), (k * rise, k * rise + 1.0), 'steel', skip='tb')
    if p.fine: p.lamp((x0 - .1, x0 + .2), (y0 - .03, y0), (.02, .06), 'accent', 0, None)


def lounge(p, s, b, L):
    """Under the office: a sofa, a low table on a rug, a desk with screens, plants, and a line of light on the floor round it."""
    p.put(); x0, y0, x1, y1 = L; p.face([(x0 + .7, y0 + .7, .012), (s - .4, y0 + .7, .012), (s - .4, y1 - .3, .012), (x0 + .7, y1 - .3, .012)], 'rug')
    if p.fine: p.face([(x0 + .95, y0 + .95, .018), (s - .65, y0 + .95, .018), (s - .65, y1 - .55, .018), (x0 + .95, y1 - .55, .018)], 'rug2')
    p.lamp((x0, x1), (y0, y0 + .07), (.0, .012), 'accent', .05, None, skip='bnsew'); p.lamp((x0, x0 + .07), (y0 + .07, y1), (.0, .012), 'accent', .05, None, skip='bnsew')
    mid = (y0 + y1) / 2 + .2; p.put(s, mid, -90); sofa(p, 2.5); p.put(s - 2.05, mid, 90); table(p, 1.5, .85, .42)
    if p.fine: p.box((-.18, .1), (-.12, .1), (.42, .46), 'case', skip='b')
    p.put(s - 2.75, b); desk(p, 3.0, 3 if p.fine else 1); plant(p, s - .6, y0 + .1, 0); plant(p, s - .55, b - .6, 0, 1.7)
    if p.fine: chair(p, s - 3.3, b - 1.35, 170, 0); chair(p, s - 2.1, b - 1.4, 195, 0)


BENCH, OFFICE, SIDE, RACK, RACK2 = 6.9, -10.4, -3.4, 1.9, -1.4  # along the back wall, the right one and the left one: the middles of the benches and the racks


def foot(plan):
    """Where the columns of walls() start, over the benches, the racks and the sign."""
    sign = plan['inside']['dyno']['y']; near = lambda at, mid, half: abs(at - mid) < half + .2
    return lambda side, at: (2.42 if near(at, BENCH, 3) else .92 if near(at, OFFICE, 3) else 0) if side == 'n' else (2.42 if near(at, SIDE, 3) else 2.9 if near(at, RACK, 2) else 0) if side == 'e' else (None if near(at, sign, 3) else 2.9 if near(at, RACK2, 2) else 0)


def fit_out(p, plan, s, f, b, low, font):
    """Everything on the floor and up in the corner, in the places plan.json gives."""
    I = plan['inside']; M = dict(I['mezzanine'], hang=low + .05); D = I['dyno']
    mezzanine(p, M, s, b, I['stairs']); lounge(p, s, b, I['lounge'])
    for k, x in enumerate(I['lifts']['x']): lift(p, x, I['lifts']['y'], 1.75 if k == 0 else 0)
    if p.fine: coupe(p, I['lifts']['x'][0], I['lifts']['y'], 1.86, 180)
    dyno(p, D['x0'] - 15 + s, D['x1'], D['y'], -s, f, font)
    p.put(BENCH, b); bench(p, seed=1)
    p.put(s, SIDE, -90); bench(p, seed=4, store=True); p.put(s, RACK, -90); shelving(p, seed=2)
    p.put(OFFICE, b); bench(p, peg=False, seed=3) if p.fine else p.box((-3, 3), (-.8, 0), (0, .9), 'steel', skip='nb')
    p.put(-s, RACK2, 90); shelving(p, seed=5); p.put(-s, 2.0, 90); chest(p); p.put(s, -7.4, -90); chest(p)
    if p.fine:
        p.put(-s, 3.2, 90); chest(p, .8, 1.0); p.put(-s, 0, 90)
        for k in range(5): p.tyre(4.6, -.45, k * .25)
        for k in range(3): p.tyre(5.35, -.5, k * .25)
        for x, c in ((6.3, 'accent3'), (6.75, 'strap')): p.beam((x, -.35, 0), (x, -.35, 1.35), .3, c, n=8, caps=True); p.beam((x, -.35, 1.35), (x, -.35, 1.5), .1, 'duct', n=5, caps=True)
        for x in (-6.6, 6.65): p.put(x, f, 180); p.box((-.35, .35), (-.2, 0), (1.2, 2.0), 'steel2', skip='n'); p.beam((0, -.1, 2.0), (0, -.1, low), .06, 'steel', n=5)
        p.put(s, -11.5, -90); [p.beam((x, -.45, 0), (x, -.45, .88), .58, c, n=10, caps=True) for x, c in ((-.35, 'steel2'), (.35, 'accent3'))]

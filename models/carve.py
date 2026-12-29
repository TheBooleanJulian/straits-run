"""Builds a vehicle as one plain shell and cuts everything else out of it: windows, lamps, bumpers, wheel arches.

The service vehicles, lorries and buses use this; ../models/lowpoly.py explains the axes and does the mesh building. A cut follows every facet it
crosses, so nothing floats above the skin or dips under it, and what is cut out can move to another part or take another material.
"""
import math
import os
import sys

import bpy
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.dont_write_bytecode = True
import lowpoly
from lowpoly import SWATCHES, TEX, Part, Vector, image, material, plate_image

SWATCHES.update(blue='2E7BFF', lampred='E0252B', white='F2F4F7', amber='F2A33A', silver='9EA3A8', yellow='FFD600', olive='4B5A4A', dark='1F232B', green='128A4A')
NAVY, RED, YELLOW, WHITE, DARK, GREEN, LIME, BLUE = '0B2E6D', 'D71921', 'FFD600', 'F2F4F7', '1F232B', '128A4A', 'D3E021', '2E7BFF'
AXES = {'side': (1, 2), 'front': (0, 2), 'rear': (0, 2), 'top': (0, 1)}


def rgb(h): return np.array([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)])


def along(line, y):
    """A height or width read off a line of (y, value, ...) points, straight between them."""
    if y <= line[0][0]: return line[0][1:] if len(line[0]) > 2 else line[0][1]
    for a, b in zip(line, line[1:]):
        if y <= b[0]:
            t = (y - a[0]) / (b[0] - a[0])
            v = tuple(p + (q - p) * t for p, q in zip(a[1:], b[1:]))
            return v if len(v) > 1 else v[0]
    return line[-1][1:] if len(line[-1]) > 2 else line[-1][1]


# ---------------------------------------------------------------- the texture: both sides, the top and both ends, so writing reads the right way round
GLYPHS = {'A': '0002 0212 1210 0111', 'B': '0002 0282 8211 0111 1110 0080', 'C': '1202 0200 0010', 'E': '1202 0200 0010 0181', 'F': '1202 0200 0181', 'G': '1202 0200 0010 1011 1151',
          'I': '5052', 'L': '0200 0010', 'M': '0002 0251 5112 1210', 'N': '0002 0210 1012', 'O': '0002 0212 1210 1000', 'P': '0002 0212 1211 1101', 'R': '0002 0212 1211 1101 5110',
          'S': '1202 0201 0111 1110 1000', 'T': '0212 5250', 'U': '0200 0010 1012', 'Y': '0251 1251 5150', '1': '5052', '5': '1202 0201 0111 1110 1000', '9': '1101 0102 0212 1210'}


class Atlas:
    """Paint for the shell. Sides are drawn at S pixels a metre, the ends at three quarters of that and the top at two fifths."""
    def __init__(self, tail, nose, half, tall, base):
        self.tail, self.nose, self.half, self.tall = tail, nose, half, tall
        self.S = S = min(1000 / (nose - tail), 950 / (2.75 * tall))
        low, wide = 8 + 2 * tall * S + 8, 2 * half * S * .75 + 6
        self.at = {'right': (8, 4), 'left': (8, 8 + tall * S), 'front': (8, low), 'rear': (8 + wide, low), 'top': (8 + 2 * wide, low)}
        self.px = np.ones((TEX, TEX, 3)) * rgb(base)

    def pixel(self, view, a, b):
        """a, b: y and z on the sides, x and z on the ends, y and x on the top."""
        (ox, oy), S = self.at[view], self.S
        if view == 'right': return ox + (a - self.tail) * S, oy + (self.tall - b) * S
        if view == 'left': return ox + (self.nose - a) * S, oy + (self.tall - b) * S
        if view == 'front': return ox + (self.half - a) * S * .75, oy + (self.tall - b) * S * .75
        if view == 'rear': return ox + (self.half + a) * S * .75, oy + (self.tall - b) * S * .75
        return ox + (a - self.tail) * S * .4, oy + (self.half + b) * S * .4

    def uv(self, co, n):
        ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
        view = ('right' if n.x > 0 else 'left') if ax >= max(ay, az) else 'top' if az > ay * 1.3 else 'front' if n.y > 0 else 'rear'
        u, v = self.pixel(view, *((co.y, co.z) if view in ('right', 'left') else (co.y, co.x) if view == 'top' else (co.x, co.z)))
        return u / TEX, 1 - v / TEX

    def _fill(self, q, colour, dist):
        x0, x1 = (int(max(0, min(TEX, f))) for f in (min(p[0] for p in q) - 6, max(p[0] for p in q) + 7))
        y0, y1 = (int(max(0, min(980, f))) for f in (min(p[1] for p in q) - 6, max(p[1] for p in q) + 7))
        if x1 <= x0 or y1 <= y0: return
        gy, gx = np.mgrid[y0:y1, x0:x1] + .5
        a = np.clip(.5 - dist(gx, gy), 0, 1)[..., None]
        self.px[y0:y1, x0:x1] = self.px[y0:y1, x0:x1] * (1 - a) + rgb(colour) * a

    def poly(self, view, pts, colour):
        """A filled convex shape. view 'sides' paints both sides alike."""
        if view == 'sides': self.poly('right', pts, colour); self.poly('left', pts, colour); return
        q = [self.pixel(view, *p) for p in pts]
        if sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(q, q[1:] + q[:1])) < 0: q.reverse()

        def dist(gx, gy):
            d = np.full(gx.shape, -1e9)
            for a, b in zip(q, q[1:] + q[:1]):
                ex, ey = b[0] - a[0], b[1] - a[1]
                size = math.hypot(ex, ey)
                if size > 1e-6: d = np.maximum(d, -((gy - a[1]) * ex - (gx - a[0]) * ey) / size)
            return d
        self._fill(q, colour, dist)

    def rect(self, view, a0, a1, b0, b1, colour): self.poly(view, [(a0, b0), (a1, b0), (a1, b1), (a0, b1)], colour)

    def line(self, view, pts, colour='9AA0A8', width=1.6):
        for v in (('right', 'left') if view == 'sides' else (view,)):
            for a, b in zip(pts, pts[1:]): self._stroke(self.pixel(v, *a), self.pixel(v, *b), colour, width)

    def _stroke(self, a, b, colour, width):
        dx, dy = b[0] - a[0], b[1] - a[1]

        def dist(gx, gy):
            t = np.clip(((gx - a[0]) * dx + (gy - a[1]) * dy) / max(1e-9, dx * dx + dy * dy), 0, 1)
            return np.hypot(gx - a[0] - t * dx, gy - a[1] - t * dy) - width / 2
        self._fill([a, b, (a[0] - width, a[1] - width), (b[0] + width, b[1] + width)], colour, dist)

    def text(self, view, words, a, b, height, colour, wide=.62):
        """Plain block letters, centred on a, standing on b, `height` metres tall."""
        if view == 'sides': self.text('right', words, a, b, height, colour, wide); self.text('left', words, a, b, height, colour, wide); return
        x, y = self.pixel(view, a, b)
        h = height * self.S * (1 if view in ('right', 'left') else .75)
        w, step, thick = h * wide, h * (wide + .30), h * .20
        slim = lambda ch: ch in 'I1 '
        x -= (sum(step - (w if slim(ch) else 0) for ch in words) - h * .30) / 2
        for ch in words:
            if slim(ch): x -= w / 2
            for s in GLYPHS.get(ch, '').split():
                p = [{'0': 0, '1': 1, '2': 2, '5': .5, '8': .85}[c] for c in s]
                at = lambda i: (x + p[i] * w, y - thick / 2 - p[i + 1] / 2 * (h - thick))
                self._stroke(at(0), at(2), colour, thick)
            x += step - (w / 2 if slim(ch) else 0)

    def squares(self, view, a0, a1, b0, rows, size, one, two):
        """A band of squares in two colours, `size` high, stretched to end exactly at a1."""
        n = max(1, round((a1 - a0) / size)); w = (a1 - a0) / n
        for i in range(n):
            for j in range(rows): self.rect(view, a0 + i * w, a0 + (i + 1) * w, b0 + j * size, b0 + (j + 1) * size, (one, two)[(i + j) % 2])

    def chevrons(self, view, x0, x1, z0, z1, one, two, step=.22):
        """Slanting stripes that meet in the middle, on an end."""
        self.rect(view, x0, x1, z0, z1, one); self.rect(view, -x1, -x0, z0, z1, one)
        n = int((x1 - x0 + z1 - z0) / step) + 2
        for s in (1, -1):
            for i in range(0, n, 2):
                pts = [(x0 + i * step - (z1 - z0), z0), (x0 + (i + 1) * step - (z1 - z0), z0), (x0 + (i + 1) * step, z1), (x0 + i * step, z1)]
                pts = clip_box(pts, x0, x1)
                if len(pts) > 2: self.poly(view, [(s * x, z) for x, z in pts], two)

    def done(self, name):
        for k, hexa in enumerate(SWATCHES.values()): self.px[984:1020, 40 * k + 2:40 * k + 38] = rgb(hexa)
        lowpoly.uv = self.uv
        return image(name, self.px)


def clip_box(pts, x0, x1):
    for sign, edge in ((1, x0), (-1, x1)):
        out = []
        for a, b in zip(pts, pts[1:] + pts[:1]):
            da, db = sign * (a[0] - edge), sign * (b[0] - edge)
            if da >= 0: out.append(a)
            if da * db < 0: t = da / (da - db); out.append((a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t))
        pts = out
        if not pts: return []
    return pts


# ---------------------------------------------------------------- shells
def normal(pts): return sum((a.cross(b) for a, b in zip(pts, pts[1:] + pts[:1])), Vector())


def skin(part, pts, mat, centre):
    """A face of the shell, and its mirror image. One that isn't flat is split along whichever diagonal stands further out."""
    pts = [Vector(p) for k, p in enumerate(pts) if (Vector(p) - Vector(pts[k - 1])).length > 1e-4]
    if len(pts) < 3 or normal(pts).length < 1e-6: return
    n = normal(pts).normalized()
    flat = max(abs((p - pts[0]).dot(n)) for p in pts) < .004
    if flat: out = [pts]
    elif len(pts) == 4:
        a, b, c, d = pts
        mid = Vector(centre)
        out = [[a, b, c], [a, c, d]] if ((a + c) / 2 - mid).length >= ((b + d) / 2 - mid).length else [[a, b, d], [b, c, d]]
    else: out = [[pts[0], p, q] for p, q in zip(pts[1:], pts[2:])]
    for f in out:
        if normal(f).length < 1e-6: continue
        for s in (1, -1): part.face([(p.x * s, p.y, p.z) for p in f], mat, centre=Vector(centre))


def shell(rings, tail, nose, pick, middle):
    """Skins a body. rings: from tail to nose, each a list of points up the right-hand side ending on the centre line. tail, nose: the (mid, centre)
    columns that close the ends, one point a level, without the ring's last. pick(where, level) gives (part, material): where is the number of the
    ring behind the face, or 'tail' or 'nose'. middle(y) is a point well inside the body there."""
    top = len(rings[0]) - 1
    lay = lambda pts, key: (lambda got: skin(got[0], pts, got[1], middle(sum(p[1] for p in pts) / len(pts))) if got else None)(pick(*key))
    for i, (a, b) in enumerate(zip(rings, rings[1:])):
        for k in range(top):
            if k == top - 1 and i == 0 and tail: lay([b[k], a[k], tail[0][k], tail[1][k], b[top]], (i, k))
            elif k == top - 1 and i == len(rings) - 2 and nose: lay([a[k], b[k], nose[0][k], nose[1][k], a[top]], (i, k))
            else: lay([a[k], a[k + 1], b[k + 1], b[k]], (i, k))
    for ends, ring, key in ((tail, rings[0], 'tail'), (nose, rings[-1], 'nose')):
        if ends:
            for k in range(top - 1):
                lay([ring[k], ring[k + 1], ends[0][k + 1], ends[0][k]], (key, k)); lay([ends[0][k], ends[0][k + 1], ends[1][k + 1], ends[1][k]], (key, k))


# ---------------------------------------------------------------- cutting
def split(pts, dist):
    """Cuts a convex face where dist(point) crosses nought: (inside, outside)."""
    d = [dist(p) for p in pts]
    d = [0 if abs(v) < 1e-5 else v for v in d]
    ins, out = [], []
    for k, p in enumerate(pts):
        q, a, b = pts[(k + 1) % len(pts)], d[k], d[(k + 1) % len(pts)]
        if a >= 0: ins.append(p)
        if a <= 0: out.append(p)
        if a * b < 0:
            m = p.lerp(q, a / (a - b)); ins.append(m); out.append(m)
    return ins, out


def area(pts): return normal(pts).length / 2 if len(pts) > 2 else 0


def carve(source, view, poly, to=None, mat=None, where=None, drop=False, mirror=True):
    """Cuts a convex outline through every face of `source` (a part or several) that `where(normal, middle)` lets through, looking from `view`.
    The piece moves to part `to`, takes material `mat`, or is thrown away. Outlines on the ends and the top are cut on both sides of the car.
    Returns the cut's edges, each a pair of points."""
    i, j = AXES[view]
    if where is None: where = {'side': lambda n, m: abs(n.x) > .25, 'front': lambda n, m: n.y > .12, 'rear': lambda n, m: n.y < -.12, 'top': lambda n, m: n.z > .3}[view]
    edges = []
    for flip in ((1, -1) if mirror and view != 'side' and min(p[0] for p in poly) > -1e-6 else (1,)):
        q = [(p[0] * flip, p[1]) for p in poly]
        if sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(q, q[1:] + q[:1])) < 0: q.reverse()
        tests = [lambda p, a=a, ex=(b[0] - a[0]) / math.dist(a, b), ey=(b[1] - a[1]) / math.dist(a, b): (p[j] - a[1]) * ex - (p[i] - a[0]) * ey for a, b in zip(q, q[1:] + q[:1])]
        for part in (source if isinstance(source, (list, tuple)) else [source]):
            keep, moved = [], []
            for face in part.faces:
                pts, m, uvs = face
                n = normal(pts)
                if uvs or n.length < 1e-9 or not where(n.normalized(), sum(pts, Vector()) / len(pts)): keep.append(face); continue
                rest, left = pts, []
                for t in tests:
                    rest, out = split(rest, t)
                    if area(out) > 1e-6: left.append(out)
                    if area(rest) <= 1e-6: break
                if area(rest) <= 1e-6: keep.append(face); continue
                keep += [(o, m, None) for o in left]
                for t in tests:
                    on = [abs(t(p)) < 1e-4 for p in rest]
                    edges += [(rest[k], rest[(k + 1) % len(rest)]) for k in range(len(rest)) if on[k] and on[(k + 1) % len(rest)]]
                if not drop: moved.append((rest, mat or m, None))
            part.faces = keep if to else keep + moved
            if to: to.faces += moved
    return edges


def rim(part):
    """The loose edges round a panel."""
    seen = {}
    key = lambda p: tuple(round(c, 4) for c in p)
    for pts, _, _ in part.faces:
        for a, b in zip(pts, pts[1:] + pts[:1]):
            k = frozenset((key(a), key(b)))
            seen[k] = None if k in seen else (a, b)
    return [e for e in seen.values() if e]


def lining(part, lid, pull, mat):
    """Walls from the edge of a lid's opening inwards, to where pull() puts each corner. The way the lid's faces wind says which side is seen."""
    for p, q in rim(lid):
        wall = [Vector(p), Vector(q), Vector(pull(q)), Vector(pull(p))]
        wall = [c for k, c in enumerate(wall) if (c - wall[k - 1]).length > 1e-4]
        if len(wall) > 2: part.faces.append((wall, mat, None))


# ---------------------------------------------------------------- things every vehicle wears
def paints(name, atlas, trim='22262C', rim_colour='B0B5BB', glass='1A1F27'):
    pic = atlas.done(f'{name}_atlas')
    return {'paint': material('Body', 'FFFFFF', .42, image=pic), 'trim': material('Trim', trim, .7), 'glass': material('Glass', glass, .16), 'rim': material('Wheels', rim_colour, .5),
            'rubber': material('Tyres', '17191D', .9), 'mech': material('Mechanical', 'FFFFFF', .6, image=pic), 'number': material('Plate', 'FFFFFF', .5, image=plate_image('STR 4175 R')),
            'red': material('Taillights', 'E53935', .4, glow=.8), 'red_dark': material('TaillightHousing', '7E1218', .45), 'white': material('Headlights', 'E8EDEF', .3, glow=.8), 'dark': material('HeadlightHousing', '22262C', .5)}


def arches(sources, wells, axle, r, x_in, foot, points=7, fat=1.0):
    """Cuts a wheel arch out of the sides and lines it: roof of the well from the cut's own edges, and its inner wall."""
    line = [(axle + r * fat * math.cos(t), r_z(r, t)) for t in (math.radians(-4 + 188 * k / (points - 1)) for k in range(points))]
    line = [(line[0][0], foot - .2)] + line + [(line[-1][0], foot - .2)]
    edges = carve(sources, 'side', line, drop=True, where=lambda n, m: abs(n.x) > .2 and abs(m.x) > x_in - .02)
    hub = lambda s: Vector((s * (x_in + .1), axle, ARCH_Z))
    for a, b in edges:
        if max(a.z, b.z) < foot + .002: continue
        s = 1 if a.x > 0 else -1
        wells.face([a, b, (s * x_in, b.y, b.z), (s * x_in, a.y, a.z)], 'well', centre=hub(s), inward=True)
    for s in (1, -1): wells.face([(s * x_in, y, max(z, foot)) for y, z in line], 'well', centre=hub(s), inward=True)


ARCH_Z = .4


def r_z(r, t): return ARCH_Z + r * math.sin(t)


def set_arch(z):
    global ARCH_Z
    ARCH_Z = z


def beacons(add, y, z, half, colours=('blue', 'white', 'lampred'), long=.30, tall=.10):
    """A roof light bar: its base and clear middle, and the two coloured ends as parts of their own, so the game can flash them."""
    base, left, right = add('Lightbar'), add('Beacon_Left'), add('Beacon_Right')
    base.box((-half * .92, half * .92), (y - long * .35, y + long * .35), (z - .06, z + .02), 'dark', skip='btlr')
    base.box((-half * .16, half * .16), (y - long / 2, y + long / 2), (z + .02, z + .02 + tall), colours[1], (1, .75), 'lrb')
    left.box((-half, -half * .16), (y - long / 2, y + long / 2), (z + .02, z + .02 + tall), colours[0], (.96, .75), 'b')
    right.box((half * .16, half), (y - long / 2, y + long / 2), (z + .02, z + .02 + tall), colours[2], (.96, .75), 'b')


def plate(add, tag, owner, y, z, mats, s, lean=0.0, deep=.04):
    q = add(f'Plate_{tag}', (0, y, z), owner)
    w, h, c = .26, .0585, Vector((0, y - s * .1, z))
    at = lambda x, up, d: (-x * s, y + s * d + lean * up, z + up * h)
    f, b = ([at(-w, -1, d), at(w, -1, d), at(w, 1, d), at(-w, 1, d)] for d in (.014, -deep))
    q.face(f[::-1] if s > 0 else f, mats['number'], centre=c, uvs=[(0, 1), (1, 1), (1, 0), (0, 0)] if s > 0 else [(0, 0), (1, 0), (1, 1), (0, 1)])
    for i in range(4): q.face([f[i], f[(i + 1) % 4], b[(i + 1) % 4], b[i]], 'plastic', centre=Vector((0, y, z)))


def mirrors(add, x, y, z, paint, trim, glass, size=(.19, .16, .15), arm=.10):
    """Each a block on a short arm; the glass faces back. x: where the arm leaves the body."""
    w, d, h = size
    for tag, s in (('R', 1), ('L', -1)):
        m = add(f'Mirror_{tag}', (s * x, y, z))
        inn, out = x + arm, x + arm + w
        c = Vector((s * (inn + out) / 2, y, z + h / 2))
        f = lambda pts, mat: m.face([(px * s, py, pz) for px, py, pz in pts], mat, centre=c)
        back, front = [(inn, y - d / 2, z), (out, y - d / 2, z + .02), (out - .01, y - d / 2, z + h - .01), (inn, y - d / 2, z + h)], [(inn, y + d / 2, z + .02), (out - .05, y + d / 4, z + .035), (out - .06, y + d / 4, z + h - .035), (inn, y + d / 2, z + h - .02)]
        f(back, glass); f(front, paint)
        for k, mat in enumerate((trim, paint, paint, trim)): f([back[k], back[(k + 1) % 4], front[(k + 1) % 4], front[k]], mat)
        c = Vector((s * (x + arm / 2), y, z + .03))
        root = [(x - .05, y - .05, z - .03), (x - .05, y + .05, z - .03), (x - .05, y + .05, z + .03), (x - .05, y - .05, z + .03)]
        tip = [(inn + .01, y - .04, z + .01), (inn + .01, y + .04, z + .01), (inn + .01, y + .04, z + .06), (inn + .01, y - .04, z + .06)]
        for k in (0, 1, 2): f([root[k], root[(k + 1) % 4], tip[(k + 1) % 4], tip[k]], trim)


def tyre(name, x, y, mats, spokes):
    """lowpoly's wheel without its inner face, which the wheel well hides."""
    w = lowpoly.wheel(name, x, y, (mats['rubber'], mats['rim']), spokes)
    w.faces = [f for f in w.faces if len(f[0]) < 12 or (sum(p.x for p in f[0]) / 12 - x) * x > 0]
    return w


def lattice(part, runs, rad, col, n=4):
    """Tubes: roof racks, bull bars, roll bars. Each run is a list of points; one with x > 0 throughout is mirrored."""
    for pts in runs:
        part.pipe(pts, rad, col, n, True)
        if min(p[0] for p in pts) > .01: part.pipe([(-x, y, z) for x, y, z in pts], rad, col, n, True)


def start(name):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    root = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(root)
    parts = []

    def add(tag, origin=(0, 0, 0), parent=None):
        parts.append(Part(tag, origin, parent))
        return parts[-1]
    return root, parts, add

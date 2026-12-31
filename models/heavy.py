"""Lorries, fire engines and buses, each put together from a few hulls and boxes and then cut, by a short description. See the build scripts that use it.

Measurements are in metres on the finished vehicle: y runs from the tail (-) to the nose (+) with 0 midway between the first and last axles, z is up from
the road, x is out to the right. The game has no loader for these yet, so nothing here opens or comes off as it does on the cars.
"""
from carve import *  # noqa: F401,F403
from weld import simplify

LEFT = lambda n, m: n.x < -.25


def hull(part, mat, rings, r=.07, floor=False):
    """A body with bevelled roof edges. rings, tail to nose: (y, half width, foot, belt, top[, how far the top edge is drawn in]); y may be three
    figures, one each for foot, belt and top, for an end that leans. Both ends are closed."""
    cross = []
    for y, half, z0, zb, z1, *tuck in rings:
        a, b, c = y if isinstance(y, tuple) else (y,) * 3
        t = tuck[0] if tuck else .02
        cross.append([(half, a, z0), (half, b, zb), (half - t, b + (c - b) * (z1 - r - zb) / (z1 - zb), z1 - r), (half - t - r, c, z1), (0, c, z1)])
    middle = lambda *q: Vector((0, sum(p[1] for p in q) / len(q), (rings[0][2] + rings[0][4]) / 2))
    for p, q in zip(cross, cross[1:]):
        for k in range(4): skin(part, [p[k], q[k], q[k + 1], p[k + 1]], mat, middle(p[k], q[k]))
    inside = Vector((0, (cross[0][0][1] + cross[-1][0][1]) / 2, (rings[0][2] + rings[0][4]) / 2))
    for c in (cross[0], cross[-1]):
        for a, b in zip(c[:3], c[1:4]): skin(part, [a, b, (0, b[1], b[2]), (0, a[1], a[2])], mat, inside)
    if floor:
        for p, q in zip(cross, cross[1:]): part.face([p[0], q[0], (-q[0][0], *q[0][1:]), (-p[0][0], *p[0][1:])], 'floor', centre=inside)


def mirrored(quads): return [[(-x, z) for x, z in q] for q in quads]


def grid(y0, y1, z0, z1, n, gap=.05):
    """n equal panes between y0 and y1."""
    w = (y1 - y0 - gap * (n - 1)) / n
    return [[(y0 + k * (w + gap), z0), (y0 + k * (w + gap) + w, z0), (y0 + k * (w + gap) + w, z1), (y0 + k * (w + gap), z1)] for k in range(n)]


def quad(a0, a1, b0, b1): return [(a0, b0), (a1, b0), (a1, b1), (a0, b1)]


def lorry(here, name, size, axles, tyre_size, base, build, paint, plates, foot, seams=(), trim='22262C', rim='9EA3A8', spokes=8, bar=None, arch=1.14, mirror=None, x_in=None, spread=None, glass='1A1F27', mirror_paint=None, discs=True):
    """build(P, M) puts the body together: P[tag] is the part of that name, M the materials. axles: (y, Wheel_ letter), front first. foot: how high the floor is.
    plates: (y, z) of the front one and the rear one. mirror: (x, y, z, size, arm). bar: arguments for carve.beacons. discs: plain steel wheels; otherwise spokes says how many dark windows a rim has."""
    L, W, H = size
    tr, tw = tyre_size
    lowpoly.TYRE_R, lowpoly.TYRE_W = tr, tw
    lowpoly.spine = lambda c: Vector((0, max(-L / 2 + 1, min(L / 2 - 1, c.y)), H / 2))
    set_arch(tr)
    atlas = Atlas(-L / 2 - .7, L / 2 + .7, W / 2 + .02, H + .05, base)
    paint(atlas)
    for pts in seams: atlas.line('sides', pts, '30343A', 1.6)
    root, parts, add = start(name.upper())
    M = paints(name, atlas, trim, rim, glass)

    class Parts(dict):
        def __missing__(self, tag):
            self[tag] = add(tag)
            return self[tag]
    P = Parts()
    for tag in ('Body', 'Trim', 'Glass', 'Lights_Front', 'Lights_Rear', 'Underside'): P[tag]
    build(P, M)
    x_in = x_in or W / 2 - tw - .14
    cut = [P[t] for t in ('Body', 'Trim', 'Glass')]
    for y, _ in axles: arches(cut, P['Underside'], y, tr * arch, x_in, foot, 6)
    ends = sorted([y + s * tr * arch * .99 for y, _ in axles for s in (1, -1)])
    lo, hi = min(p.y for f in P['Body'].faces for p in f[0]), max(p.y for f in P['Body'].faces for p in f[0])
    marks = [lo + .1] + ends + [hi - .1]
    for k, (y0, y1) in enumerate(zip(marks, marks[1:])):
        x = (W / 2 - .02) if k % 2 == 0 else x_in
        if y1 > y0: P['Underside'].face([(-x, y0, foot), (x, y0, foot), (x, y1, foot), (-x, y1, foot)], 'floor', centre=Vector((0, 0, foot + 1)))
    simplify([p for p in parts if p.name in ('Body', 'Trim', 'Glass', 'Lights_Front', 'Lights_Rear', 'Underside')], slack=.012)
    (yf, zf), (yr, zr) = plates
    plate(add, 'Front', P['Body'], yf, zf, M, 1); plate(add, 'Rear', P['Body'], yr, zr, M, -1)
    if mirror: mirrors(add, *mirror[:3], mirror_paint or M['trim'], M['trim'], M['glass'], *mirror[3:])
    if bar: beacons(add, *bar)
    for y, tag in axles:
        for side, s in (('L', -1), ('R', 1)): parts.append((disc if discs else lambda *a: lowpoly.wheel(*a[:3], (M['rubber'], M['rim']), spokes))(f'Wheel_{tag}{side}', s * (W / 2 - tw / 2 - .03 - (spread or 0)), y, M))
    lowpoly.save(name, [p for p in parts if p.faces], root, M['mech'], here)


def disc(name, x, y, M, slots=6):
    """A lorry's or a bus's wheel: a steel disc with small slots round a hub. Its back is closed, because these stand high enough to be seen under."""
    w = lowpoly.wheel(name, x, y, (M['rubber'], M['rim']), 0)
    s, c, r, out = (1 if x > 0 else -1), Vector((x, y, lowpoly.TYRE_R)), lowpoly.TYRE_R, lowpoly.TYRE_W / 2
    at = lambda rad, a, d: c + Vector((s * (out + d), rad * math.cos(a), rad * math.sin(a)))
    for k in range(slots):
        m = 2 * math.pi * (k + .5) / slots
        w.face([at(r * .47, m - .17, .003), at(r * .60, m - .17, .003), at(r * .60, m + .17, .003), at(r * .47, m + .17, .003)], 'rubber', centre=c)
    w.face([at(r * .27, 2 * math.pi * k / 6, .012) for k in range(6)], 'iron', centre=c)
    return w


def lamps(P, M, quads, bright, rear=False, sources=('Body', 'Trim')):
    """Housings cut into an end, and the lit parts within them: bright is a list of (outline, material)."""
    part, view = (P['Lights_Rear'], 'rear') if rear else (P['Lights_Front'], 'front')
    s = -1 if rear else 1
    tip = max(s * p.y for t in sources for f in P[t].faces for p in f[0])
    outer = lambda n, m: s * n.y > .12 and s * m.y > tip - .5  # not the ends of hulls hidden inside others
    for q in quads: carve([P[t] for t in sources], view, q, part, M['red_dark' if rear else 'dark'], where=outer)
    for q, mat in bright: carve(part, view, q, mat=M.get(mat, mat))

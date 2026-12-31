"""Motorcycles: wheels, a frame, and bodywork from small hulls. Each build script gives the bodywork.

The front wheel and everything that turns with the bars are parts of their own (Fork, Wheel_F), with the Fork's origin on the steering head, so the game can steer them.
"""
from heavy import *  # noqa: F401,F403


def bike_wheel(name, x, y, r, wide, M, spokes=5, brake=False):
    """A tyre with a rim on both sides, and a pale brake disc if asked."""
    c = Vector((x, y, r))
    p, n, half = Part(name, c), 12, wide / 2
    turn = [2 * math.pi * (k + .5) / n for k in range(n)]
    at = lambda rad, a, out: c + Vector((out, rad * math.cos(a), rad * math.sin(a)))
    big, bead = r / math.cos(math.pi / n) ** .5, r * .74
    for a, b in zip(turn, turn[1:] + turn[:1]):
        p.face([at(big, a, -half * .55), at(big, b, -half * .55), at(big, b, half * .55), at(big, a, half * .55)], M['rubber'], centre=c)
        for s in (1, -1): p.face([at(big, a, s * half * .55), at(big, b, s * half * .55), at(bead, b, s * half), at(bead, a, s * half)], M['rubber'], centre=c)
    for s in (1, -1):
        p.face([at(bead, a, s * half) for a in turn], M['rim'], centre=c)
        for k in range(spokes):
            m, w = 2 * math.pi * k / spokes, math.pi / spokes
            p.face([at(r * .22, m - w * .45, s * (half + .003)), at(r * .64, m - w * .74, s * (half + .003)), at(r * .64, m + w * .74, s * (half + .003)), at(r * .22, m + w * .45, s * (half + .003))], M['rubber'], centre=c)
        if brake: p.face([at(r * .44, 2 * math.pi * k / 8, s * (half + .008)) for k in range(8)], 'silver', centre=c); p.face([at(r * .20, 2 * math.pi * k / 6, s * (half + .012)) for k in range(6)], 'iron', centre=c)
    return p


def screen(P, M, pts):
    """The windscreen: points (half width, y, z) from foot to top, seen from both sides."""
    g = P['Glass']
    for (a, y0, z0), (b, y1, z1) in zip(pts, pts[1:]):
        for s in (1, -1):
            quads = [(0, y0 + .05, z0), (s * a, y0 - .05, z0), (s * b, y1 - .05, z1), (0, y1 + .02, z1)]
            g.face(quads, M['glass'], centre=Vector((0, -5, 0))); g.face(quads, M['glass'], centre=Vector((0, -5, 0)), inward=True)


def bike(here, name, size, wheels, head, base, build, paint, plate_at, trim='1F232B', rim='9EA3A8', spokes=5, brake=False):
    """wheels: (part, x, y, radius, width). head: where the steering turns (y, z). build(P, M) adds the bodywork."""
    L, W, H = size
    lowpoly.spine = lambda c: Vector((0, max(-L / 4, min(L / 4, c.y)), .55))
    atlas = Atlas(-L / 2 - .1, L / 2 + .1, W / 2 + .05, H + .05, base)
    paint(atlas)
    root, parts, add = start(name.upper())
    M = paints(name, atlas, trim, rim)

    class Parts(dict):
        def __missing__(self, tag):
            self[tag] = add(tag, (0, *head) if tag == 'Fork' else (0, 0, 0))
            return self[tag]
    P = Parts()
    build(P, M)
    simplify([P['Body'], P['Lights_Front'], P['Lights_Rear'], P['Trim']], slack=.005)
    y, z = plate_at
    q = add('Plate_Rear')
    q.box((-.11, .11), (y - .012, y + .012), (z - .06, z + .06), 'plastic', skip='k')
    q.face([(-.11, y - .012, z - .06), (.11, y - .012, z - .06), (.11, y - .012, z + .06), (-.11, y - .012, z + .06)], M['number'], centre=Vector((0, y, z)), uvs=[(0, 0), (1, 0), (1, 1), (0, 1)])
    for w in wheels: parts.append(bike_wheel(*w, M, spokes, brake))
    lowpoly.save(name, [p for p in parts if p.faces], root, M['mech'], here)


def bars(P, y, z, half, up=.10):
    """Handlebars, grips and mirrors: they turn with the fork."""
    f = P['Fork']
    f.pipe([(-half, y - .14, z + up), (-half * .45, y, z + up), (half * .45, y, z + up), (half, y - .14, z + up)], .016, 'plastic', 4, True)
    for s in (1, -1):
        f.pipe([(s * half * .72, y - .06, z + up), (s * half * .95, y + .02, z + up + .16)], .010, 'plastic', 3)
        f.box((s * half * 1.0 - .075, s * half * 1.0 + .075), (y - .01, y + .04), (z + up + .13, z + up + .24), 'plastic', (.8, .8)); f.box((s * half - .06, s * half + .06), (y - .014, y - .011), (z + up + .15, z + up + .22), 'steel', skip='fblrt')


def strobe(P, x, y, z0, z1):
    """The blue lamp on its pole at the back."""
    P['Trim'].pipe([(x, y, z0), (x, y, z1 - .08)], .018, 'plastic', 4)
    P['Beacon_Left'].box((x - .07, x + .07), (y - .055, y + .055), (z1 - .09, z1), 'blue', (.85, .85))

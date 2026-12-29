"""Things bolted on to more than one of the service vehicles. Each gives a function for `extra` in service.py; measurements are in metres."""
import math

from carve import Vector, lattice


def several(*fits):
    def add_all(*a):
        for f in fits: f(*a)
    return add_all


def spare(x, z, r, wide, cover='white'):
    """A spare wheel on the tailgate, under a plain cover. It goes with the lid."""
    def fit(d, add, parts, M, Y, Z, out):
        y = max(out((x, -9, z), (0, 1, 0)).y, out((x, -9, z + r * .9), (0, 1, 0)).y if out((x, -9, z + r * .9), (0, 1, 0)) else -9)
        lid, n = parts['Boot_Lid'], 10
        ring = lambda q, rad: [(x + rad * math.cos(t), q, z + rad * math.sin(t)) for t in (2 * math.pi * (k + .5) / n for k in range(n))]
        a, b, c = ring(y + .06, r), ring(y - wide * .75, r), ring(y - wide, r * .72)
        mid = Vector((x, y - wide / 2, z))
        for k in range(n):
            j = (k + 1) % n
            lid.face([a[k], a[j], b[j], b[k]], 'rubber', centre=mid); lid.face([b[k], b[j], c[j], c[k]], cover, centre=mid)
        lid.face(c, cover, centre=mid)
    return fit


def rack(y0, y1, half, z, up=.16, col='plastic', bars=3):
    """A roof rack: a raised rim on feet, and slats across it."""
    def fit(d, add, parts, M, Y, Z, out):
        p = add('Roof_Rack')
        lattice(p, [[(half, y0, z + up), (half, y1, z + up)], [(half * .97, y0 + .25, z - .03), (half, y0 + .25, z + up)], [(half * .97, y1 - .25, z - .03), (half, y1 - .25, z + up)]], .018, col, 3)
        for k in range(bars + 2):
            y = y0 + (y1 - y0) * k / (bars + 1)
            p.box((-half, half), (y - .02, y + .02), (z + up - .05, z + up - .02), col, skip='lr')
    return fit


def snorkel(pts, rad=.045):
    """The raised air intake up the right-hand windscreen pillar."""
    def fit(d, add, parts, M, Y, Z, out):
        p = add('Snorkel')
        p.pipe(pts, rad, 'plastic', 3, True)
        x, y, z = pts[-1]
        p.box((x - .06, x + .06), (y - .05, y + .13), (z - .04, z + .07), 'plastic')
    return fit


def bullbar(y, half, low, high, col='plastic', inner=.36, back=.16):
    """Tubes across the nose. They leave with the front bumper."""
    def fit(d, add, parts, M, Y, Z, out):
        p = parts['Bumper_Front']
        lattice(p, [[(-half, y - back, high - .03), (-half * .82, y, high), (half * .82, y, high), (half, y - back, high - .03)], [(inner, y, low), (inner, y, high)],
                    [(half, y - back, low), (half, y - back, high - .03)], [(-half, y - back, (low + high) / 2), (-half * .82, y, (low + high) / 2), (half * .82, y, (low + high) / 2), (half, y - back, (low + high) / 2)]], .026, col, 3)
    return fit


def pods(at, size, col):
    """Small lamps or boxes on the roof: at is a list of (x, y, z) for the middle of each foot."""
    def fit(d, add, parts, M, Y, Z, out):
        p = add('Roof_Kit')
        w, l, h = size
        for x, y, z in at:
            for s in ((1, -1) if x > .01 else (1,)): p.box((s * x - w / 2, s * x + w / 2), (y - l / 2, y + l / 2), (z, z + h), col, (.88, .88), 'b')
    return fit

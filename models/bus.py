"""City buses. They share a shape, so each build script gives only what differs: lengths, doors, roof boxes and lamps.

Doors are on the left, the kerb side in Singapore. Distances called `from the nose` are metres back from the front of the bus. The colour is plain
paint in the texture, and the destination panel is blank, so routes and operators can be added later.
"""
from heavy import *  # noqa: F401,F403

LIME_PAINT = '7EDC3A'


def bus(here, name, length, wb, rear, height, doors, boxes, head, tail_lamps, roof=2.92, tall=False, tyre_size=(.48, .30), vents=False):
    """rear: the overhang behind the back axle. doors: (from the nose, width). boxes: on the roof (middle from the nose, half length, half width, height).
    head: 'row' for lamps in a dark band across the front, 'stack' for a column at each corner. tail_lamps: 'bars', 'dots' or 'hook'."""
    W, half = 2.55, 1.275
    tail, nose = -wb / 2 - rear, length - wb / 2 - rear
    at = lambda d: nose - d
    foot, line, top = .30, 1.20, 2.62

    def build(P, M):
        body, trim, glass = P['Body'], P['Trim'], P['Glass']
        hull(body, M['paint'], [((tail, tail, tail + .06), half - .12, foot, line, roof - .02, .03), (tail + .14, half, foot, line, roof, .03), (nose - .40, half, foot, line, roof, .03),
                                ((nose - .10, nose - .10, nose - .22), half - .06, foot, line, roof - .02, .04), ((nose, nose, nose - .16), half - .30, foot, line, roof - .06, .04)], r=.13)
        front, back = (lambda n, m: n.y > .3), (lambda n, m: n.y < -.3)
        # The dark band of windows, the panes in it, and the doors through it.
        ahead = [(at(1.75), line + .04), (at(.30), line - .16), (at(.30), top), (at(1.75), top)]
        carve(body, 'side', quad(tail + .42, at(1.75), line + .04, top), trim, M['trim'])
        carve(body, 'side', ahead, trim, M['trim'])
        spans = sorted((at(d + w), at(d)) for d, w in doors)
        for a, b in spans: carve([body, trim], 'side', quad(a, b, foot + .07, top), trim, M['trim'], where=LEFT)
        lo, hi = tail + .55, at(1.80)
        right = grid(lo, hi, line + .14, top - .12, max(3, round((hi - lo) / 1.45)))
        gaps, left, y = [s for s in spans if s[0] < hi], [], lo
        for a, b in gaps + [(hi, hi)]:
            if a - y > .5: left += grid(y, a - (.06 if a < hi else 0), line + .14, top - .12, max(1, round((a - y) / 1.45)))
            y = b + .06
        for q in right: carve(trim, 'side', q, glass, M['glass'], where=lambda n, m: n.x > .25)
        for q in left: carve(trim, 'side', q, glass, M['glass'], where=LEFT)
        carve(trim, 'side', [(at(1.66), line + .10), (at(.40), line - .02), (at(.40), top - .12), (at(1.66), top - .12)], glass, M['glass'], where=lambda n, m: n.x > .25)
        for a, b in spans:
            mid = (a + b) / 2
            for q in (quad(a + .07, mid - .03, foot + .20, top - .14), quad(mid + .03, b - .07, foot + .20, top - .14)): carve(trim, 'side', q, glass, M['glass'], where=LEFT)
            carve([body, trim], 'side', quad(a, b, foot, foot + .07), mat='yellow', where=LEFT)
        # Front: one deep windscreen in a dark surround, with a blank destination panel over it.
        carve(body, 'front', [(0, 1.06), (.70, 1.10), (half - .03, 1.16), (half - .06, top + .10), (0, top + .10)], trim, M['trim'], where=front)
        carve(trim, 'front', [(0, 1.14), (.70, 1.18), (half - .13, 1.24), (half - .15, 2.30), (0, 2.30)], glass, M['glass'], where=front)
        carve(trim, 'front', quad(0, .86, 2.38, 2.62), mat='well', where=front)
        if head == 'row':
            lamps(P, M, [[(.50, .62), (half - .02, .74), (half - .02, .98), (.50, .82)]], [([(x - .06, z - .06), (x + .06, z - .05), (x + .06, z + .06), (x - .06, z + .05)], 'white') for x, z in ((.66, .74), (.86, .79), (1.06, .84))], sources=('Body',))
            carve(body, 'front', [(0, .60), (.50, .62), (.50, .82), (0, .80)], trim, M['trim'], where=front)
            carve(body, 'front', quad(0, .80, .34, .44), trim, M['trim'], where=front)
        else:
            cols = ('white', 'white', 'white') if head == 'stack3' else ('white', 'white', 'amber')
            lamps(P, M, [[(half - .30, .50), (half - .06, .54), (half - .04, 1.06), (half - .26, 1.02)]], [(quad(half - .23, half - .10, z, z + .12), c) for z, c in zip((.57, .73, .89), cols)], sources=('Body', 'Trim'))
            carve(body, 'front', quad(0, .70, .34, .42), trim, M['trim'], where=front)
        carve(body, 'rear', quad(0, half - .22, 1.86, 2.58), trim, M['trim'], where=back)
        carve(trim, 'rear', quad(0, half - .30, 1.94, 2.50), glass, M['glass'], where=back)
        x = half - .17
        if tail_lamps == 'bars': lamps(P, M, [[(x - .30, .76), (x - .08, .76), (x, 1.44), (x - .22, 1.44)]], [([(x - .27 + k * .026, z), (x - .08 + k * .026, z), (x - .06 + k * .026, z + .16), (x - .25 + k * .026, z + .16)], 'red') for k, z in enumerate((.80, 1.02, 1.24))], rear=True, sources=('Body',))
        elif tail_lamps == 'dots': lamps(P, M, [quad(x - .24, x - .02, .78, 1.42)], [(quad(x - .20, x - .06, z, z + .15), c) for z, c in ((1.23, 'red'), (1.03, 'amber'), (.83, 'white'))], rear=True, sources=('Body',))
        else: lamps(P, M, [[(x - .26, .62), (x - .02, .74), (x, 1.46), (x - .16, 1.46)]], [([(x - .12, .84), (x - .04, .86), (x - .03, 1.42), (x - .12, 1.42)], 'red'), ([(x - .22, .68), (x - .06, .76), (x - .05, .86), (x - .22, .78)], 'red')], rear=True, sources=('Body',))
        carve(body, 'side', quad(tail + .75, tail + 1.35, .62, .92), mat='dark', where=lambda n, m: n.x > .25 or vents and n.x < -.25)  # the air grille, on both sides with `vents`
        pods = P['Roof_Boxes']
        for d, l, w, h in boxes: pods.box((-w, w), (at(d) - l, at(d) + l), (roof - .02, roof - .02 + h), M['paint'], (.90, .93), 'b')
        # Mirrors on arms that reach forward over the windscreen.
        for s in (1, -1):
            arm = P['Mirrors']
            arm.pipe([(s * (half - .22), nose - .30, 2.72), (s * (half + .04), nose + .10, 2.68), (s * (half + .10), nose + .12, 2.44)], .028, 'plastic', 3, True)
            arm.box((s * (half + .10) - .09, s * (half + .10) + .09), (nose + .06, nose + .17), (2.06, 2.46), 'plastic', (.9, .9))

    def paint(at_):
        w = 'F2F4F7'
        at_.poly('sides', [(tail, line - .05), (at(1.75), line - .05), (at(1.75), line + .04), (tail, line + .04)], w)
        at_.poly('sides', [(at(1.75), line - .05), (at(0), line - .30), (at(0), line - .20), (at(1.75), line + .04)], w)
        for s in (1, -1): at_.poly('front', [(0, .98), (s * .70, 1.02), (s * half, 1.08), (s * half, 1.17), (s * .70, 1.11), (0, 1.07)], w)
        for y in (tail + 1.5, -wb / 2 + 1.0, 0, wb / 2 - 1.0): at_.line('sides', [(y, .34), (y, line - .06)], '5FB02A', 1.2)
        for y in (-wb / 2 + .75, wb / 2 - .75): at_.rect('sides', y - .05, y + .05, .52, .57, 'F2A33A')
        for d, l, w_, h in boxes[1:2]:
            for k in range(6): at_.rect('top', at(d) - l * .6 + k * l * .2, at(d) - l * .6 + k * l * .2 + l * .1, -w_ * .5, w_ * .5, '202832')
    lorry(here, name, (length, W, height), [(wb / 2, 'F'), (-wb / 2, 'R')], tyre_size, LIME_PAINT, build, paint, ((nose, .50), (tail, .60)), foot, trim='14191F', glass='34505F', rim='A0A4A8', arch=1.12)

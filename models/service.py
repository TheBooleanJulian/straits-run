"""Cars and vans in uniform, each from a short description measured off its reference sheet. See SPEC below, and police_*/build_*.py for examples.

A description gives its measurements as read off the sheet's side view ("raw"); fit() stretches them to the stated length, wheelbase and height,
because the sheets are drawn a little out of proportion. Part names are those of aldis/README.md, plus Lightbar, Beacon_Left and Beacon_Right.
"""
import json

from carve import *  # noqa: F401,F403
from weld import simplify


SPEC = {  # what a description may leave out
    'plan': [(0, .80), (.10, .955), (.22, 1), (.80, 1), (.92, .965), (1, .86)],  # width along the car, tail to nose, as a share of the full width
    'inset': .035, 'low': .42, 'crease': .72, 'clad': False, 'guard': 1.17, 'arch': 1.20, 'spokes': 5, 'rim': 'B0B5BB', 'trim': '22262C',
    'nose': dict(mid=(.09, .07, .06, .08, .12), corner=(.34, .30, .30, .34, .40), lean=(.06, 0, 0, .05, .10)),
    'tail': dict(mid=(.04, .03, .03, .04, .04), corner=(.20, .16, .16, .18, .16), lean=(.06, 0, 0, .02, .36)),
    'base': WHITE, 'saloon': False, 'bed': None, 'tall': 0, 'pillars': (), 'handles': (), 'mirror': None, 'spare': None, 'bar': None, 'glasstop': .05, 'white_z': None, 'fold': None, 'wrap': (.60, .36),
}


def fit(d):
    """Turns a point read off the sheet into metres on the car: y and z separately."""
    (rear, front, tail, nose), wb, long = d['raw'], d['wb'], d['size'][0]
    over = (long - wb) / ((nose - front) + (rear - tail))

    def y(v):
        if v > front: return wb / 2 + (v - front) * over
        if v < rear: return -wb / 2 - (rear - v) * over
        return -wb / 2 + (v - rear) * wb / (front - rear)
    return y, lambda v: v * d['kz']


def rings_of(d):
    """The cross-sections, tail to nose, and the columns that close both ends."""
    Y, Z = fit(d)
    (_, W, _), h = d['size'], d['size'][1] / 2
    a, b = Y(d['raw'][2]), Y(d['raw'][3])
    line = lambda key: [(Y(p[0]), *(p[1:-1]), Z(p[-1])) for p in d[key]]
    sill, belt, rail, top = line('sill'), line('belt'), line('rail'), line('top')
    plan = lambda y: along(d['plan'], (y - a) / (b - a)) * h

    def ring(y, at=None):
        at = at or (y,) * 5
        w = [plan(q) for q in at]
        rx, rz = along(rail, at[4])
        return [(w[0] - .045, at[0], along(sill, at[0])), (w[1], at[1], Z(d['low'])), (w[2], at[2], Z(d['crease'])), (w[3] - d['inset'], at[3], along(belt, at[3])),
                (min(rx, w[4] - d['inset'] - .02), at[4], rz), (0, at[4], along(top, at[4]))]

    def end(y, s, e):
        corner = ring(y, [y - s * (c + l) for c, l in zip(e['corner'], e['lean'])])
        mid, centre = [], []
        for k in range(5):
            x, _, z = corner[k]
            m, c = y - s * (e['mid'][k] + e['lean'][k]), y - s * e['lean'][k]
            zc = z if k < 4 else along(top, c)
            mid.append((x * .62, m, z if k < 4 else z + (zc - z) * .5)); centre.append((0, c, zc))
        corner[5] = centre[4]
        return corner, (mid, centre)
    tail, tcols = end(a, -1, d['tail'])
    nose, ncols = end(b, 1, d['nose'])
    ys = [Y(v) for v in d['stations']]
    return [tail] + [ring(y) for y in ys] + [nose], tcols, ncols


def car(here, **given):
    d = {**SPEC, **given}
    name, (L, W, H), wb, (tr, tw) = d['name'], d['size'], d['wb'], d['tyre']
    Y, Z = fit(d)
    a, b, ax = Y(d['raw'][2]), Y(d['raw'][3]), wb / 2
    lowpoly.AXLE, lowpoly.TYRE_R, lowpoly.TYRE_W = ax, tr, tw
    set_arch(tr)
    lowpoly.spine = lambda c: Vector((0, max(-1.3, min(1.3, c.y)), .62))
    atlas = Atlas(a - .02, b + .02, W / 2 + .02, H + .05, d['base'])
    seam = '9AA0A8' if d['base'] == WHITE else '101216' if d['base'] != '0B0D12' else '2A2F37'
    for pts in d.get('seams', ()): atlas.line('sides', [(Y(y), Z(z)) for y, z in pts], seam, 1.8)
    d['paint'](atlas, Y, Z)
    if d.get('late_seams', True):
        for pts in d.get('seams', ()): atlas.line('sides', [(Y(y), Z(z)) for y, z in pts], seam, 1.2)
    root, parts, add = start(name.upper())
    M = paints(name, atlas, d['trim'], d['rim'])
    body, bonnet, lid, front, rear = (add(n) for n in ('Body', 'Bonnet', 'Boot_Lid', 'Bumper_Front', 'Bumper_Rear'))
    nose, heads, tails, glazing, under = (add(n) for n in ('Trim', 'Lights_Front', 'Lights_Rear', 'Glass', 'Underside'))
    rings, tcols, ncols = rings_of(d)
    ys = [r[4][1] for r in rings]
    cowl, roof_f = Y(d['cowl']), Y(d['roof'][1])
    deck = Y(d['deck']) if d['saloon'] else None  # the front edge of a saloon's boot lid
    roof_r = Y(d['roof'][0])
    lid_z = Z(d['lid'])
    near = lambda u, v: abs(u - v) < .02

    def pick(where, k):
        if where == 'nose' or where == 'tail': return (body, M['paint'])
        y0 = ys[where]
        if k == 4 and d['bed'] and ys[where + 1] < Y(d['roof'][0]) - .005: return None  # the open bed
        if k == 4 and y0 > cowl - .02: return bonnet, M['paint']
        if k == 4 and d['saloon'] and ys[where + 1] < deck + .02: return lid, M['paint']
        return body, M['paint']
    shell(rings, tcols, ncols, pick, lambda y: Vector((0, max(a + 1.0, min(b - 1.0, y)), .55 if y > cowl or d['saloon'] and y < deck else .85 * H / 1.68)))
    shape = [body, bonnet, lid, front, rear]
    end_y = lambda n, m: m.y < (deck - .005 if d['saloon'] else a + .75) and n.y < -.12

    # The lid takes the tail between the lamps, and a tailgate its window; the bumpers take everything ahead of and behind the arches, below a line.
    x1 = d['lid_x']
    if d['bed'] is None:
        carve(body, 'rear', [(0, lid_z), (x1, lid_z), (x1, H * .7 if not d['saloon'] else H), (0, H * .7 if not d['saloon'] else H)], lid, where=end_y)
        if not d['saloon']: carve(body, 'rear', [(0, H * .7), (x1, H * .7), (min(x1, along([(Y(p[0]), p[1], p[2]) for p in d['rail']], a)[0]), H - .05), (0, H + .05)], lid, where=end_y)
    else: carve(body, 'rear', [(0, lid_z), (x1, lid_z), (x1, H), (0, H)], lid, where=end_y)
    if d['clad']:  # dark guards round the arches and dark sills
        for s in (1, -1):
            r = tr * d['arch'] * d['guard']
            carve(body, 'side', [(s * ax + r * math.cos(t), tr + r * math.sin(t)) for t in (math.pi * k / 5 for k in range(6))] + [(s * ax - r, 0), (s * ax + r, 0)], mat=M['trim'])
        carve(body, 'side', [(-ax, 0), (ax, 0), (ax, Z(d['clad'])), (-ax, Z(d['clad']))], mat=M['trim'])
    bf, br = Z(d['bumper'][0]), Z(d['bumper'][1])
    cut_f, cut_r = ax + tr * .80, -ax - tr * .80
    every = lambda n, m: True
    carve([body, lid], 'side', [(cut_f, 0), (b + 1, 0), (b + 1, bf), (cut_f, bf)], front, where=every)
    carve([body, lid], 'side', [(cut_r, 0), (a - 1, 0), (a - 1, br), (cut_r, br)], rear, where=every)
    if d.get('chin'): carve(front, 'side', [(0, 0), (b + 1, 0), (b + 1, Z(d['chin'][0])), (0, Z(d['chin'][0]))], mat=M['trim'], where=every)
    if d.get('chin'): carve(rear, 'side', [(0, 0), (a - 1, 0), (a - 1, Z(d['chin'][1])), (0, Z(d['chin'][1]))], mat=M['trim'], where=every)
    x_in = W / 2 - .33
    for s in (1, -1): arches([body, front, rear], under, s * ax, tr * d['arch'], x_in, along([(Y(p[0]), Z(p[-1])) for p in d['sill']], s * ax), 5)

    # Glass.
    rl, tp = [(Y(p[0]), p[1], Z(p[2])) for p in d['rail']], [(Y(p[0]), Z(p[1])) for p in d['top']]
    foot, head, gt = along(rl, cowl), along(rl, roof_f), d['glasstop']
    carve(body, 'front', [(0, along(tp, cowl) + .022), (foot[0] - .05, foot[1] + .022), (head[0] - .055, head[1] - gt * .55), (0, along(tp, roof_f) - gt * .55)], glazing, M['glass'],
          where=lambda n, m: n.y > .2 and n.z > .05 and roof_f - .02 < m.y < cowl + .02)
    if d['saloon']:
        foot, head = along(rl, deck), along(rl, roof_r)
        carve(body, 'rear', [(0, along(tp, deck) + .025), (foot[0] - .07, foot[1] + .025), (head[0] - .05, head[1] - gt * .6), (0, along(tp, roof_r) - gt * .6)], glazing, M['glass'],
              where=lambda n, m: n.y < -.15 and n.z > .05 and deck - .02 < m.y < roof_r + .02)
    for q in d.get('rear_glass', ()): carve([lid, body], 'rear', [(x, Z(z)) for x, z in q], *((None,) if d['bed'] is None else (glazing,)), mat=M['glass'], where=(lambda n, m: n.y < -.12) if d['bed'] is None else (lambda n, m: n.y < -.5 and m.z > lid_z))
    for q in d['windows']: carve(body, 'side', [(Y(y), Z(z)) for y, z in q], glazing, M['glass'], where=lambda n, m: abs(n.x) > .4 and m.z > H * .45)
    for q in d['pillars']: carve(glazing, 'side', [(Y(y), Z(z)) for y, z in q], nose, M['trim'], where=lambda n, m: abs(n.x) > .4)

    # Lamps and grille, drawn on the front and back views. Each entry: outline, what to cut it from and into.
    for q in d['grille']:  # what is cut out of the bumper stays with it
        carve([body, bonnet], 'front', [(x, Z(z)) for x, z in q], nose, M['trim']); carve(front, 'front', [(x, Z(z)) for x, z in q], mat=M['trim'])
    for q in d.get('slats', ()): carve([nose, front], 'front', [(x, Z(z)) for x, z in q], mat='silver')
    for q, bright in d['head']:
        carve([body, bonnet, front], 'front', [(x, Z(z)) for x, z in q], heads, M['dark'], where=lambda n, m: n.y > .08 and m.y > ax)
        for r in bright: carve(heads, 'front', [(x, Z(z)) for x, z in r], mat=M['white'], where=lambda n, m: True)
    for q in d.get('amber', ()): carve(heads, 'front', [(x, Z(z)) for x, z in q], mat='amber', where=lambda n, m: True)
    for q, bright in d['rear_lamp']:
        carve([body, lid, rear], 'rear', [(x, Z(z)) for x, z in q], tails, M['red_dark'], where=lambda n, m: n.y < -.08 and m.y < -ax)
        for r, mat in bright: carve(tails, 'rear', [(x, Z(z)) for x, z in r], mat=M.get(mat, mat), where=lambda n, m: True)
    for lamps, edge, back in ((heads, b - d['wrap'][0], 10), (tails, a + d['wrap'][1], -10)):  # how far each reaches along the flank
        carve(lamps, 'side', [(edge, 0), (edge, 5), (-back, 5), (-back, 0)], body, M['paint'], where=lambda n, m: True)
    for q, view, mat in d.get('patches', ()): carve([front, rear, body, lid], view, [(x if view != 'side' else Y(x), Z(z)) for x, z in q], mat=M.get(mat, mat))

    # Floor: across the car between the arches, narrower between the wheels; the ends leave with their bumpers.
    lows = [(Vector(r[0])) for r in rings]
    foot_z = lambda y: along([(Y(p[0]), Z(p[-1])) for p in d['sill']], y)
    r = tr * d['arch'] * 1.0
    r_low = r * .98 + .001
    spans = [(cut_r, -ax - r_low), (-ax - r_low, -ax + r_low), (-ax + r_low, ax - r_low), (ax - r_low, ax + r_low), (ax + r_low, cut_f)]
    wide = lambda y: min(along([(q.y, q.x) for q in lows], y), W / 2)
    for y0, y1 in ((-ax - r_low, -ax + r_low), (-ax + r_low, ax - r_low), (ax - r_low, ax + r_low)):
        narrow = abs(abs((y0 + y1) / 2) - ax) < .1
        x0, x2 = (x_in, x_in) if narrow else (wide(y0), wide(y1))
        under.face([(-x0, y0, foot_z(y0)), (x0, y0, foot_z(y0)), (x2, y1, foot_z(y1)), (-x2, y1, foot_z(y1))], 'floor', centre=Vector((0, 0, 1)))
    for owner, cols, ring, y0 in ((front, ncols, rings[-1], ax + r_low), (rear, tcols, rings[0], -ax - r_low)):
        half = [Vector((wide(y0), y0, foot_z(y0))), Vector(ring[0]), Vector(cols[0][0]), Vector(cols[1][0])]
        owner.face(half + [(-p.x, p.y, p.z) for p in half[2::-1]], 'floor', centre=Vector((0, y0, 1)))

    simplify(shape + [glazing, nose, heads, tails, under])
    if d['bed'] is None: hidden(d, add, bonnet, lid, body, b, a, ax, H, W, cowl, bf, br, lid_z)
    else: d['bed'](d, add, bonnet, lid, body, M, Y, Z, rings); hidden(d, add, bonnet, lid, body, b, a, ax, H, W, cowl, bf, br, lid_z)
    bonnet.lined(); lid.lined()
    bonnet.origin = Vector((0, cowl, along(rl, cowl)[1]))
    lid.origin = Vector((0, a + .02, lid_z)) if d['bed'] else Vector((0, deck if d['saloon'] else a + d['tail']['lean'][4], along(rl, deck)[1] if d['saloon'] else H - .06))

    pf, pr = d['plates']
    out = lowpoly.cast(*[p for p in parts if p.name in ('Body', 'Boot_Lid', 'Bumper_Front', 'Bumper_Rear', 'Trim')])
    hit = lambda s, z: out((0, s * 9, Z(z)), (0, -s, 0)).y
    plate(add, 'Front', front, hit(1, pf), Z(pf), M, 1)
    plate(add, 'Rear', rear if Z(pr) < br else lid, hit(-1, pr), Z(pr), M, -1)
    my, mz = d['mirror'] or (d['cowl'] - .32, along([(p[0], p[-1]) for p in d['belt']], d['cowl'] - .32) + .06)
    face = out((3, Y(my), Z(mz)), (-1, 0, 0))
    mirrors(add, face.x if face else W / 2 - .12, Y(my), Z(mz), M['paint'] if not d.get('dark_mirrors') else M['trim'], M['trim'], M['glass'], d.get('mirror_size', (.19, .16, .15)), max(.05, W / 2 - (face.x if face else W / 2 - .12) - .02))
    for y, z in d['handles']:
        x = out((3, Y(y), Z(z)), (-1, 0, 0)).x
        for s in (1, -1): nose.box((s * (x + .008) - .012, s * (x + .008) + .012), (Y(y) - .10, Y(y) + .10), (Z(z) - .018, Z(z) + .018), d.get('handle', 'silver'), (.4, .9), skip='lfkb' if s > 0 else 'rfkb')
    if d['bar']:
        y, half, cols = d['bar'][:3]; beacons(add, Y(y), Z(d['bar'][3]) if len(d['bar']) > 3 else H, half, cols, tall=.07)  # low, so that nothing stands 10 cm above the roof
    if d.get('extra'): d['extra'](d, add, {p.name: p for p in parts}, M, Y, Z, out)

    track = W / 2 - tw / 2 - .025
    for tag, x, y in (('FL', -1, 1), ('FR', 1, 1), ('RL', -1, -1), ('RR', 1, -1)): parts.append(tyre(f'Wheel_{tag}', x * track, y * ax, M, d['spokes']))
    lowpoly.save(name, [p for p in parts if p.faces], root, M['mech'], here)
    fits(d, here)


def fits(d, here):
    """fit.json, which check.ts reads."""
    Z = d['kz']
    f = d['fits']
    json.dump({'size': [round(d.get('long', d['size'][0]), 3), d['size'][1], d['size'][2]], 'wheelbase': d['wb'], 'wheelRadius': d['tyre'][0], 'tall': d['tall'], 'front': [f[0], round(f[1] * Z, 3)], 'rear': [f[2], round(f[3] * Z, 3)],
               'white': [f[4], round(f[5] * Z, 3)], 'lamps': round(f[1] * Z - .625, 3), 'fold': round(f[1] * Z - .06, 3)}, open(os.path.join(here, 'fit.json'), 'w', newline='\n'))


def hidden(d, add, bonnet, lid, body, b, a, ax, H, W, cowl, bf, br, lid_z):
    """What shows once a panel opens or a bumper has gone."""
    bay, x = add('Engine_Bay'), W / 2 - .36
    Y, _ = fit(d)
    foot = lambda y: along([(Y(p[0]), p[-1] * d['kz']) for p in d['sill']], y)
    low = max(.26, foot(ax) + .03)
    mid = Vector((0, (cowl + b) / 2, low + .34))
    pull = lambda p: Vector((max(-x, min(x, p.x)), max(cowl + .02, min(b - .30, p.y)), low))
    lining(bay, bonnet, pull, 'bay')
    bay.face([(-x, cowl + .02, low), (x, cowl + .02, low), (x, b - .30, low), (-x, b - .30, low)], 'well', centre=mid, inward=True)
    scale = min(1, (b - .34 - cowl - .05) / .95)
    top = min(q.z for f in bonnet.faces for q in f[0]) - .05
    move = lambda p: Vector((p.x, cowl + .08 + (p.y - 1.04) * scale, low + (p.z - .25) * min(1.25, (top - low) / .55)))
    for tag, make in (('Engine', lowpoly.engine), ('Engine_Hybrid', lowpoly.engine_hybrid)):
        p = add(tag); make(p); p.faces = [([move(q) for q in pts], m, u) for pts, m, u in p.faces]
    boot = add('Boot_Bay')
    if d['saloon'] or not d['bed']:
        floor, depth = max(lid_z - .02, .40), (.75 if d['saloon'] else .95)
        mid = Vector((0, a + .5, floor + .35))
        if d['saloon']:
            depth = Y(d['deck']) - a - .14
            mid.y = a + .14 + depth / 2
            pull = lambda p: Vector((max(-x, min(x, p.x)), max(a + .14, min(a + .14 + depth, p.y)), floor))
            lining(boot, lid, pull, 'carpet')
            boot.face([(-x, a + .14, floor), (x, a + .14, floor), (x, a + .14 + depth, floor), (-x, a + .14 + depth, floor)], 'bay', centre=mid, inward=True)
        else:
            pull = lambda p: Vector((max(-x, min(x, p.x)), a + .14 + depth, max(floor, min(H - .16, p.z))))
            lining(boot, lid, pull, 'carpet')
            boot.face([(-x, a + .14 + depth, floor), (x, a + .14 + depth, floor), (x, a + .14 + depth, H - .16), (-x, a + .14 + depth, H - .16)], 'cover', centre=mid, inward=True)
    else: boot.box((-x, x), (a + .10, a + .5), (lid_z - .05, lid_z - .005), 'bay', skip='b')
    back, tail = add('Behind_Front'), add('Behind_Rear')
    r = lowpoly.TYRE_R * d['arch'] * .9
    lowpoly.behind(back, 1, nose=(max(ax + r, b - .62), b - .24, W / 2 - .30, bf - .005)); lowpoly.behind(tail, -1, tail=(max(ax + r, -a - .55), -a - .25, W / 2 - .30, br - .005))
    for p, top, under in ((back, bf - .004, foot(ax) - .02), (tail, br - .004, foot(-ax) - .02)):  # fitted between the floor and the top of the bumper
        zs = [q.z for f in p.faces for q in f[0]]
        for pts, _, _ in p.faces:
            for q in pts: q.z = under + (q.z - min(zs)) * (top - under) / (max(zs) - min(zs)); q.x = max(-W / 2 + .16, min(W / 2 - .16, q.x))
    detail = add('Underside_Detail'); lowpoly.underside(detail)
    lift = along([(p[0], p[-1] * d['kz']) for p in d['sill']], 0) - .18
    ky = min((b - .25) / 2.06, (-a - .1) / 2.27)
    for pts, _, _ in detail.faces:
        for q in pts: q.y *= ky; q.z += lift

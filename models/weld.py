"""Tidies a body after it has been cut up: welds all its parts into one surface, takes out the corners it can do without, and hands the parts back.

Working on the whole surface at once keeps neighbouring parts meeting corner to corner. A corner goes only if the surface stays within `slack` of
where it was and no facet turns by more than `turn` degrees, so nothing folds.
"""
import math

import bmesh
from mathutils import Vector
from mathutils.geometry import closest_point_on_tri


def triangles(pts):
    """Splits a convex outline into triangles, best shaped first, leaving out slivers with no area."""
    pts = [p for k, p in enumerate(pts) if (p - pts[k - 1]).length > 1e-5]
    out = []
    while len(pts) > 3:
        def worth(k):
            a, p, b = pts[k - 1], pts[k], pts[(k + 1) % len(pts)]
            area = (p - a).cross(b - p).length
            return -1 if area < 1e-9 else area / max((p - a).length, (b - p).length, (a - b).length) ** 2
        k = max(range(len(pts)), key=worth)
        out.append([pts[k - 1], pts[k], pts[(k + 1) % len(pts)]])
        pts.pop(k)
    return out + ([pts] if len(pts) == 3 else [])


def simplify(parts, slack=.011, turn=16, near=2e-4):
    labels, bm, cells = [], bmesh.new(), {}

    def vert(p):
        base = tuple(math.floor(c / near) for c in p)
        for d in ((x, y, z) for x in (0, -1, 1) for y in (0, -1, 1) for z in (0, -1, 1)):
            for v in cells.get((base[0] + d[0], base[1] + d[1], base[2] + d[2]), ()):
                if (v.co - p).length < near: return v
        v = bm.verts.new(p)
        cells.setdefault(base, []).append(v)
        return v

    outlines = []
    for n, part in enumerate(parts):
        for pts, m, uvs in part.faces:
            if uvs: continue
            if (n, m) not in labels: labels.append((n, m))
            ring = [vert(p) for p in pts]
            outlines.append(([v for k, v in enumerate(ring) if v is not ring[k - 1]], labels.index((n, m))))
    spots = [(v, v.co.copy()) for v in bm.verts]
    used = {}
    for ring, _ in outlines:
        for k, v in enumerate(ring): used[frozenset((ring[k - 1], v))] = used.get(frozenset((ring[k - 1], v)), 0) + 1
    for ring, label in outlines:  # corners of one piece lying along the edge of its neighbour
        full = []
        for k, a in enumerate(ring):
            b = ring[(k + 1) % len(ring)]
            full.append(a)
            if used[frozenset((a, b))] > 1: continue
            d = b.co - a.co
            size = d.length
            if size < 1e-6: continue
            on = [(t, i) for i, (v, p) in enumerate(spots) if 1e-4 < (t := (p - a.co).dot(d) / size ** 2) < .9999 and ((p - a.co) - d * t).length < near and v is not a and v is not b]
            full += [spots[i][0] for _, i in sorted(on)]
        by_place = {tuple(v.co): v for v in full}
        for tri in triangles([v.co.copy() for v in full]):
            vs = [by_place[tuple(p)] for p in tri]
            if len(set(vs)) == 3 and not bm.faces.get(vs): bm.faces.new(vs).material_index = label
    bm.normal_update()

    border = lambda e: len(e.link_faces) != 2 or e.link_faces[0].material_index != e.link_faces[1].material_index
    limit = math.cos(math.radians(turn))

    def cost(v, u, edges):
        """How far the surface moves if v slides on to u, or None if it must not."""
        if edges:
            if len(edges) != 2: return None
            other = next(e.other_vert(v) for e in edges if u not in e.verts) if any(u in e.verts for e in edges) else None
            if other is None: return None
            d = other.co - u.co
            if d.length < 1e-6: return None
            t = (v.co - u.co).dot(d) / d.length_squared
            off = ((v.co - u.co) - d * t).length
            if not 0 < t < 1 or off > slack: return None
        else: off = 0
        shared = {w for e in u.link_edges for w in e.verts} & {w for e in v.link_edges for w in e.verts} - {u, v}
        if len(shared) != sum(1 for f in v.link_faces if u in f.verts): return None
        fresh = []
        around = sum((f.normal * f.calc_area() for f in v.link_faces), Vector())
        if around.length < 1e-12: return None
        around.normalize()
        for f in v.link_faces:
            if u in f.verts: continue
            tri = [u.co if w is v else w.co for w in f.verts]
            n = (tri[1] - tri[0]).cross(tri[2] - tri[0])
            longest = max((tri[k] - tri[k - 1]).length for k in range(3))
            if n.length < longest ** 2 * .012 or n.normalized().dot(f.normal if f.calc_area() > 2e-6 else around) < limit: return None  # a sliver's own normal means nothing
            fresh.append(tri)
        if not fresh: return None
        return max(off, min((closest_point_on_tri(v.co, *t) - v.co).length for t in fresh))

    while True:
        best, touched = [], set()
        for v in bm.verts:
            edges = [e for e in v.link_edges if border(e)]
            for e in v.link_edges:
                u = e.other_vert(v)
                c = cost(v, u, edges)
                if c is not None and c < slack: best.append((round(c, 4), round(e.calc_length(), 4), v, u))
        if not best: break
        done = 0
        for c, _, v, u in sorted(best, key=lambda b: b[:2]):
            if v in touched or u in touched: continue
            ring = [([u if w is v else w for w in f.verts], f.material_index) for f in v.link_faces if u not in f.verts]
            touched.update(w for e in v.link_edges for w in e.verts)
            faces = list(v.link_faces)
            if any(bm.faces.get(vs) for vs, _ in ring): continue
            bmesh.ops.delete(bm, geom=faces, context='FACES_ONLY')
            for vs, m in ring:
                f = bm.faces.new(vs); f.material_index = m; f.normal_update()
            for e in list(v.link_edges):
                if not e.link_faces: bm.edges.remove(e)
            bm.verts.remove(v)
            touched.discard(v)
            done += 1
        if not done: break
    for part in parts: part.faces = [f for f in part.faces if f[2]]
    for f in bm.faces:
        n, m = labels[f.material_index]
        parts[n].faces.append(([v.co.copy() for v in f.verts], m, None))
    bm.free()

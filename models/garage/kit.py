"""What the garage's scripts share: colours, materials, and Part, which gathers flat faces into one object of a .glb."""
import math

import bpy

PLINTH, BAND = 1.1, 8.6  # heights where the walls change colour

COLOURS = dict(charcoal='1A202B', charcoal2='222935', light='D3D7DC', mid='8A94A6', plinth='5D636D', joint='8E949C', dark='11151C', slat='7E858F', frame='2B3442',
               yellow='FFC400', black='14161A', white='E6EAF0', cable='15171B', concrete='6A6E74', seam='54585E', screen='0E2A33', unit='9AA1AA',
               cyan='00D8E8',
               # Inside: the interior sheet's palette (charcoal, steel, concrete, panel, accent), and what stands about in its pictures.
               wall='8A949E', floor='767C84', steel='4E5A6A', steel2='677485', case='3E4957', deck='4C535D', duct='A4ACB5', panel='E6EDF3', accent='00C3DB', accent2='008FA8', accent3='2C86A0', screen2='06303C', pane='9FD8EA', warm='FFD9A8',
               wood='85776A', wood2='9A8B7B', card='9C8F7F', card2='7C746B', rubber='2D3136', rubber2='3A3F46', leather='5C636C', leather2='6C747E', rug='5C5F64', rug2='74777B', leaf='4C9361', body='5F6A78', tool='A9C3CC', amber='E0A21C', strap='A5622E')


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
                elif colour in ('light', 'wall'): shade = 1 - .05 * ((sum(m > q for q in cuts) * 5 + sum(k > q for q in rows) * 3) % 4) / 3
                self.face([put(a, c), put(b, c), put(b, d), put(a, d)], colour, mat, shade=shade)

    def build(self):
        me = bpy.data.meshes.new(self.name); me.from_pydata(self.v, [], [list(f[0]) for f in self.f])
        used = list(dict.fromkeys(f[1] for f in self.f))
        for m in used: me.materials.append(MATS[m])
        uv = 'Sign' in used and me.uv_layers.new(name='UVMap'); col = me.color_attributes.new('Color', 'BYTE_COLOR', 'CORNER')
        for poly, (_, m, c, uvs) in zip(me.polygons, self.f):
            poly.material_index = used.index(m)
            for i, u, q in zip(poly.loop_indices, uvs, c):
                col.data[i].color = q
                if uv: uv.data[i].uv = u
        me.update(); o = bpy.data.objects.new(self.name, me); o.location = self.o; bpy.context.collection.objects.link(o)
        print(f'{self.name}: {sum(len(p.vertices) - 2 for p in me.polygons)} triangles in {len(used)} materials')
        return o


def save(path):
    """Saves the .blend without the folder of whoever built it, which Blender keeps in its file browsers."""
    for s in bpy.data.screens:
        for space in (space for a in s.areas for space in a.spaces if space.type == 'FILE_BROWSER' and space.params):
            for text in (b'/' * 1000, b'//'): space.params.directory = text  # the long one wipes what the short one would leave behind it
    bpy.ops.file.pack_all(); bpy.ops.wm.save_as_mainfile(filepath=path)


def every(a, b, step): n = max(1, round((b - a) / step)); return [a + (b - a) * k / n for k in range(1, n)]


def grid(p, x, y, z, colour, mat, step=2.0, seams=None):
    """A flat piece cut into squares small enough to bend."""
    cut = lambda a, b: [a + (b - a) * k / max(1, math.ceil((b - a) / step - 1e-6)) for k in range(max(1, math.ceil((b - a) / step - 1e-6)) + 1)]
    xs, ys = cut(*x), cut(*y)
    if seams: xs, ys = (sorted({q for v in (vs[1:-1]) for q in (v - .02, v + .02)} | {vs[0], vs[-1]}) for vs in (cut(*x), cut(*y)))
    for i, (a, b) in enumerate(zip(xs, xs[1:])):
        for j, (c, d) in enumerate(zip(ys, ys[1:])): p.face([(a, c, z), (b, c, z), (b, d, z), (a, d, z)], 'seam' if seams and (i % 2 or j % 2) else colour, mat, shade=1 - .06 * ((i * 3 + j) % 5) / 4 if seams else 1)

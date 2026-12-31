import { readFileSync } from 'node:fs';

export type V = [number, number, number];
export interface Tri { name: string; mat: string; p: V[] }
export const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** The triangles of a model in models/garage, by object and material, in the measure it was built in: x along the front, y into the building, z up. */
export function trisOf(file: string): { tris: Tri[]; bytes: number; images: number } {
  const f = readFileSync(new URL(`../models/garage/${file}`, import.meta.url)), n = f.readUInt32LE(12), j = JSON.parse(f.subarray(20, 20 + n).toString()), bin = f.subarray(28 + n), tris: Tri[] = [];
  const read = (k: number) => { const a = j.accessors[k], b = j.bufferViews[a.bufferView], at = (b.byteOffset ?? 0) + (a.byteOffset ?? 0), wide = a.type === 'VEC3' ? 3 : 1, size = a.componentType === 5123 ? 2 : 4; return Array.from({ length: a.count * wide }, (_, i) => { const o = at + i * size; return a.componentType === 5126 ? bin.readFloatLE(o) : a.componentType === 5125 ? bin.readUInt32LE(o) : bin.readUInt16LE(o); }); };
  for (const o of j.nodes) { const [x, y, z] = o.translation ?? [0, 0, 0]; for (const p of j.meshes[o.mesh].primitives) { const q = read(p.attributes.POSITION), i = read(p.indices); for (let k = 0; k < i.length; k += 3) tris.push({ name: o.name, mat: j.materials[p.material].name, p: [0, 1, 2].map(e => { const v = i[k + e] * 3; return [q[v] + x, -(q[v + 2] + z), q[v + 1] + y] as V; }) }); } }
  return { tris, bytes: f.length, images: (j.images ?? []).length };
}

/** The first triangles a ray meets: how far off the nearest is, and all that lie as near as that. Made once for many rays: the triangles are sorted into boxes within boxes. */
export function caster(tris: Tri[]) {
  interface Box { lo: V; hi: V; kids?: [Box, Box]; own?: Tri[] }
  const box = (own: Tri[]): Box => {
    const lo: V = [Infinity, Infinity, Infinity], hi: V = [-Infinity, -Infinity, -Infinity]; for (const t of own) for (const p of t.p) for (const k of [0, 1, 2]) { lo[k] = Math.min(lo[k], p[k]); hi[k] = Math.max(hi[k], p[k]); }
    if (own.length <= 6) return { lo, hi, own }; const k = [0, 1, 2].reduce((a, b) => (hi[b] - lo[b] > hi[a] - lo[a] ? b : a)), sorted = own.map(t => ({ t, c: t.p[0][k] + t.p[1][k] + t.p[2][k] })).sort((a, b) => a.c - b.c).map(o => o.t), half = sorted.length >> 1; return { lo, hi, kids: [box(sorted.slice(0, half)), box(sorted.slice(half))] };
  }, root = box(tris);
  return (from: V, way: V): { far: number; at: Tri[] } => {
    let far = Infinity, at: { t: Tri; d: number }[] = []; const todo = [root];
    for (let b = todo.pop(); b; b = todo.pop()) {
      let t0 = 0, t1 = far + 0.006; for (let k = 0; k < 3; k++) { const p = (b.lo[k] - 1e-6 - from[k]) / way[k], q = (b.hi[k] + 1e-6 - from[k]) / way[k]; t0 = Math.max(t0, Math.min(p, q)); t1 = Math.min(t1, Math.max(p, q)); } if (t0 > t1) continue;
      if (b.kids) { todo.push(...b.kids); continue; }
      for (const t of b.own!) { const e = sub(t.p[1], t.p[0]), g = sub(t.p[2], t.p[0]), h = cross(way, g), det = dot(e, h); if (Math.abs(det) < 1e-12) continue; const s = sub(from, t.p[0]), u = dot(s, h) / det; if (u < -1e-6 || u > 1 + 1e-6) continue; const w = cross(s, e), v = dot(way, w) / det, d = dot(g, w) / det; if (v < -1e-6 || u + v > 1 + 1e-6 || d < 1e-4 || d > far + 0.006) continue; far = Math.min(far, d); at.push({ t, d }); }
    }
    return { far, at: at.filter(o => o.d < far + 0.006).map(o => o.t) };
  };
}

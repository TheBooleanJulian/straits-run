import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

type Pt = [number, number, number];
/** Splits a polygon by a plane (axis at a value): the part below it, and the part above. */
function slice(poly: Pt[], axis: 0 | 1 | 2, at: number): [Pt[], Pt[]] {
  const low: Pt[] = [], high: Pt[] = [];
  poly.forEach((p, i) => { const q = poly[(i + 1) % poly.length], a = p[axis] - at, b = q[axis] - at; if (a <= 0) low.push(p); if (a >= 0) high.push(p);
    if (a * b < 0) { const t = a / (a - b), m: Pt = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t]; low.push(m); high.push(m); } });
  return [low, high];
}
function solid(polys: Pt[][]): THREE.BufferGeometry {
  const v: number[] = []; for (const p of polys) for (let i = 1; i + 1 < p.length; i++) v.push(...p[0], ...p[i], ...p[i + 1]);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); const out = v.length ? mergeVertices(g, 1e-4) : g; out.computeVertexNormals(); return out;
}
/**
 * Cuts the corner of a body off cleanly: the bumper is everything beyond z (towards the nose if end is -1, the tail if 1) and below y.
 * Returns the bumper and, for each material group of the mesh, what is left. The faces keep their winding.
 */
export function cutBumper(g: THREE.BufferGeometry, end: -1 | 1, z: number, y: number): { bumper: THREE.BufferGeometry; rest: THREE.BufferGeometry[] } {
  const p = g.attributes.position, idx = g.index, n = idx ? idx.count : p.count, at = (i: number): Pt => { const k = idx ? idx.getX(i) : i; return [p.getX(k), p.getY(k), p.getZ(k)]; };
  const off: Pt[][] = [], groups = g.groups.length ? g.groups : [{ start: 0, count: n, materialIndex: 0 }], rest = groups.map(({ start, count }) => { const left: Pt[][] = [];
    for (let i = start; i < start + count; i += 3) { const [fore, aft] = slice([at(i), at(i + 1), at(i + 2)], 2, z), [beyond, kept] = end < 0 ? [fore, aft] : [aft, fore], [low, high] = slice(beyond, 1, y); if (low.length > 2) off.push(low); if (high.length > 2) left.push(high); if (kept.length > 2) left.push(kept); }
    return solid(left); });
  return { bumper: solid(off), rest };
}

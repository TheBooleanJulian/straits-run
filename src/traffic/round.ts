import * as THREE from 'three';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import type { P } from '../vehicle/shape.ts';

/** Rounded building blocks for vehicles and riders. Every shape comes back without texture coordinates, facing outwards. */
type G = THREE.BufferGeometry;
/** A place along a tube: where its middle is, half its width (across the vehicle) and half its height. */
export interface Station { p: P; w: number; h: number }
export const at = (x: number, y: number, z: number, w: number, h = w): Station => ({ p: [x, y, z], w, h });

/**
 * A smooth tube through its stations with rounded ends: limbs, tanks, seats, fairings. around: corners in a ring; steps: rings between two
 * stations; square: 2 is an ellipse, more is boxier; blunt: how far the ends bulge out, against their thickness.
 */
export function tube(list: Station[], around = 12, steps = 3, square = 2, blunt = 0.7): G {
  const path = new THREE.CatmullRomCurve3(list.map(s => new THREE.Vector3(...s.p)), false, 'centripetal'), last = list.length - 1, n = last * steps, rings: { c: THREE.Vector3; t: THREE.Vector3; w: number; h: number }[] = [];
  for (let i = 0; i <= n; i++) { const f = i / steps, k = Math.min(last - 1, Math.floor(f)), u = f - k, e = u * u * (3 - 2 * u), a = list[k], b = list[k + 1]; rings.push({ c: path.getPoint(i / n), t: path.getTangent(i / n), w: a.w + (b.w - a.w) * e, h: a.h + (b.h - a.h) * e }); }
  const end = (r: (typeof rings)[number], way: 1 | -1) => (blunt < 0.25 ? [] : around < 8 ? [0.8] : [0.55, 0.93]).map(q => { const s = Math.sqrt(1 - q * q), out = Math.min(r.w, r.h) * blunt * q * way; return { c: r.c.clone().addScaledVector(r.t, out), t: r.t, w: r.w * s, h: r.h * s }; });
  const all = [...end(rings[0], -1).reverse(), ...rings, ...end(rings[n], 1)], pos: number[] = [], idx: number[] = [], side = new THREE.Vector3(), up = new THREE.Vector3(), q = new THREE.Vector3(), pw = 2 / square;
  for (const r of all) { side.set(1, 0, 0).addScaledVector(r.t, -r.t.x); if (side.lengthSq() < 0.01) side.set(0, 0, 1); side.normalize(); up.crossVectors(r.t, side).normalize();
    for (let k = 0; k < around; k++) { const a = (k / around) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); q.copy(r.c).addScaledVector(side, Math.sign(c) * Math.abs(c) ** pw * r.w).addScaledVector(up, Math.sign(s) * Math.abs(s) ** pw * r.h); pos.push(q.x, q.y, q.z); } }
  for (let i = 0; i + 1 < all.length; i++) for (let k = 0; k < around; k++) { const a = i * around + k, b = i * around + ((k + 1) % around), c = a + around, d = b + around; idx.push(a, b, c, b, d, c); }
  for (const [ring, flip] of [[0, true], [all.length - 1, false]] as const) for (let k = 1; k + 1 < around; k++) { const o = ring * around; idx.push(o, o + (flip ? k + 1 : k), o + (flip ? k : k + 1)); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
/** A stretched ball. */
export const egg = (w: number, h: number, d: number, x: number, y: number, z: number, seg = 14): G => new THREE.SphereGeometry(1, seg, Math.ceil(seg * 0.7)).scale(w, h, d).translate(x, y, z);
/** Shades edges sharper than about 35 degrees as edges, and everything gentler as one smooth surface. */
export const eased = (g: G, angle = 0.62): G => toCreasedNormals(g, angle);
/** A tyre standing on edge, axle along x: a rounded tread and bulging walls down to the rim. */
export function tyre(r: number, width: number, bead: number, seg: number, round = 0.3): G {
  const w = width / 2, s = Math.min(w, r - bead) * round, pts: [number, number][] = [[bead, -w * 0.86], [(bead + r) / 2, -w], [r - s, -w]];
  for (const a of [0.5]) pts.push([r - s + s * Math.sin((a * Math.PI) / 2), -w + s - s * Math.cos((a * Math.PI) / 2)]);
  pts.push([r, -w + s]); const all = [...pts, ...pts.map(([a, b]): [number, number] => [a, -b]).reverse()]; return new THREE.LatheGeometry(all.map(([a, b]) => new THREE.Vector2(a, b)), seg).rotateZ(Math.PI / 2);
}
/** Anything turned on a lathe about the axle: [radius, distance out along x] pairs. side: 1 right, -1 left. */
export function turned(pts: [number, number][], seg: number, side: number): G { const g = new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(a, -b * side)), seg); return g.rotateZ(Math.PI / 2); }

/** A panel seen from the end of a vehicle, as in bodies.ts. */
interface Face { x: [number, number]; y: [number, number]; d?: number }
/**
 * A lamp or grille with rounded corners that lies on the bodywork and bulges like a lens. corner: 0 square to 1 fully round; open: leave the
 * outer end square, where the lamp carries on round the corner of the car.
 */
export function lens(p: Face, end: -1 | 1, faceAt: (x: number, y: number) => number, bulge = 0.008, corner = 0.8, open = false, fine = true): G[] {
  const one = p.x[0] < 0, x0 = one ? -p.x[1] : p.x[0], x1 = p.x[1], hx = (x1 - x0) / 2, cx = (x1 + x0) / 2, hy = (p.y[1] - p.y[0]) / 2, cy = (p.y[0] + p.y[1]) / 2, rc = Math.min(hx, hy) * corner, d = p.d ?? 0.012;
  const near = rc / hx, ks = fine ? [0, 0.06, 0.25, 0.6, 1] : [0, 0.08, 0.4, 1], us = [...ks.map(k => -1 + near * k), ...(fine ? [-0.5, 0, 0.5].map(u => u * (1 - near)) : []), ...ks.map(k => 1 - near * k).reverse()], vs = fine ? [-1, -0.94, -0.5, 0, 0.5, 0.94, 1] : [-1, -0.9, 0, 0.9, 1];
  return (one ? [1] : [-1, 1]).map(side => { const pos: number[] = [], idx: number[] = [];
    for (const u of us) { const e = hx * (1 - Math.abs(u)), tall = (open && u > 0) || e >= rc ? 1 : (hy - rc + Math.sqrt(Math.max(0, rc * rc - (rc - e) ** 2))) / hy, rim = Math.abs(u) === 1;
      for (const v of vs) { const x = cx + hx * u, y = cy + hy * v * Math.max(0.02, tall), out = rim || Math.abs(v) === 1 ? -0.02 : d + bulge * (1 - v * v) * Math.min(1, e / (rc + 1e-6)); pos.push(side * x, y, faceAt(Math.abs(x), y) + end * out); } }
    const m = vs.length; for (let i = 0; i + 1 < us.length; i++) for (let j = 0; j + 1 < m; j++) { const a = i * m + j, b = a + m; if (side * end > 0) idx.push(a, b, a + 1, b, b + 1, a + 1); else idx.push(a, a + 1, b, b, a + 1, b + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g; });
}

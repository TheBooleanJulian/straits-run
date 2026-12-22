import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { curve, mirror, skin, type P } from '../vehicle/shape.ts';
import { KINDS, type Kind, type Vehicle } from './traffic.ts';

type G = THREE.BufferGeometry;
interface Shape { paint: G; trim: G; tail: G; head: G }
const DARK = 0x101214, GLASS = 0x0c1218, GREY = 0x8d9297, PALE = 0xd9dad6;

function bare(g: G, hex?: number): G {
  const out = g.index ? g.toNonIndexed() : g; out.deleteAttribute('uv'); out.clearGroups();
  if (hex !== undefined) { const c = new THREE.Color(hex), n = out.attributes.position.count; out.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).map((_, i) => [c.r, c.g, c.b][i % 3]), 3)); }
  return out;
}
/** One material's faces out of a skinned surface. */
function part(m: THREE.Mesh, k: number, hex?: number): G { const g = m.geometry, r = g.groups[k], o = new THREE.BufferGeometry(); o.setAttribute('position', g.attributes.position); o.setAttribute('normal', g.attributes.normal); o.setIndex(Array.from(g.index!.array.slice(r.start, r.start + r.count))); return bare(o, hex); }
const box = (w: number, h: number, d: number, x: number, y: number, z: number, hex?: number) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); return bare(g, hex); };
function wheels(k: Kind, r: number, at: number[]): G[] {
  return at.flatMap(z => [-1, 1].flatMap(s => { const make = (rad: number, w: number, x: number, hex: number) => { const g = new THREE.CylinderGeometry(rad, rad, w, 18); g.rotateZ(Math.PI / 2); g.translate(s * x, 0, z); return g.translate(0, r, 0) && bare(g, hex); };
    const x = k.width / 2; return [make(r + 0.06, 0.2, x - 0.093, DARK), make(r, 0.22, x - 0.09, 0x1b1c1e), make(r * 0.62, 0.02, x + 0.022, GREY)]; }));
}
const none = new THREE.MeshBasicMaterial();

function car(k: Kind): Shape {
  const h = k.length / 2, W = k.width / 2, tall = k.height, van = k.id === 'van', suv = k.id === 'suv', belt = tall * (van ? 0.52 : 0.61), nose = van ? 0.17 : 0.3;
  const zs = [-h, -h + 0.06, -h + 0.22, -h + 0.7, -0.6, 0.4, h - 0.6, h - 0.15, h - 0.03, h], deck = (z: number) => curve([[-h, belt * 0.74], [-h + 0.25, belt * 0.88], [-h + k.length * nose, belt], [h - 0.1, belt * 1.04], [h, belt * 0.97]], z), wide = (z: number) => W * curve([[-h, 0.82], [-h + 0.3, 0.95], [0, 1], [h - 0.3, 0.98], [h, 0.88]], z);
  const rows = zs.map((z): P[] => { const w = wide(z), t = deck(z), s = curve([[-h, 0.3], [-h + 0.3, 0.2], [h - 0.3, 0.22], [h, 0.36]], z); return mirror([[w * 0.95, s], [w, s + 0.14], [w, t - 0.14], [w * 0.96, t - 0.03], [w * 0.86, t], [0, t + 0.03]], z); });
  const lower = part(skin(rows, () => 0, [none]), 0), cap = (row: P[], front: boolean) => { const v: number[] = [], mid = [0, 0.55, row[0][2]]; row.forEach((a, i) => { const b = row[(i + 1) % row.length]; v.push(...mid, ...(front ? b : a), ...(front ? a : b)); }); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); return g; };
  const a = -h + k.length * (van ? 0.1 : suv ? 0.24 : 0.25), e = van || suv ? h - 0.06 : h - 0.42, roofA = a + (van ? 0.75 : 0.8), roofB = van || suv ? e - 0.22 : e - 0.95, cz = [a, (a + roofA) / 2, roofA, roofA + 0.12, (roofA + roofB) / 2 - 0.06, (roofA + roofB) / 2 + 0.06, roofB - 0.1, roofB, (roofB + e) / 2, e];
  const top = (z: number) => curve([[a, belt], [roofA, tall - 0.03], [(roofA + roofB) / 2, tall], [roofB, tall - 0.02], [e, belt + 0.03]], z);
  const cab = cz.map((z): P[] => { const t = top(z), q = (t - belt) / (tall - belt), foot = W - 0.05, wt = foot - 0.17 * q; return mirror([[foot, belt - 0.06], [wt + 0.02, t - 0.05 * q], [wt - 0.05, t], [0, t + 0.02]], z); });
  const s = skin(cab, (i, j) => { const col = Math.min(j, 5 - j), z = cz[i]; if (col === 0) return i === 4 || z >= (van ? 0 : roofB) - 0.001 ? 0 : 1; if (col === 1) return 0; return z < roofA - 0.001 || (z >= roofB - 0.001 && !van) ? 1 : 0; }, [none, none]);
  return {
    paint: mergeGeometries([lower, cap(rows[0], true), cap(rows[rows.length - 1], false), part(s, 0), box(0.17, 0.1, 0.12, -W - 0.04, belt + 0.05, a + 0.45), box(0.17, 0.1, 0.12, W + 0.04, belt + 0.05, a + 0.45)]),
    trim: mergeGeometries([part(s, 1, GLASS), box(W * 1.7, 0.08, k.length - 0.5, 0, 0.21, 0, DARK), box(W * 1.1, 0.16, 0.05, 0, 0.45, -h - 0.01, DARK), box(W * 1.2, 0.12, 0.05, 0, 0.4, h + 0.0, DARK), box(0.5, 0.11, 0.03, 0, belt * 0.72, h + 0.02, 0xd8d8d2), ...wheels(k, 0.32, [-h + k.length * 0.19, h - k.length * 0.2])]),
    tail: mergeGeometries([-1, 1].map(x => box(van ? 0.13 : 0.34, van ? 0.42 : 0.12, 0.06, x * (W * 0.86 - (van ? 0.08 : 0.17)), belt * (van ? 0.98 : 0.86), h + 0.005))),
    head: mergeGeometries([-1, 1].map(x => box(0.34, 0.11, 0.06, x * (W * 0.8 - 0.17), belt * 0.7, -h + 0.005))),
  };
}
function lorry(k: Kind): Shape {
  const h = k.length / 2, w = k.width;
  return {
    paint: mergeGeometries([box(w - 0.1, 1.55, 1.6, 0, 1.3, -h + 0.82), box(w - 0.24, 0.28, 1.3, 0, 2.16, -h + 0.95)]),
    trim: mergeGeometries([box(w, k.height - 0.95, k.length - 1.85, 0, 0.95 + (k.height - 0.95) / 2, 0.92, PALE), box(w * 0.5, 0.3, k.length - 0.4, 0, 0.62, 0.1, DARK), box(w - 0.3, 0.7, 0.04, 0, 1.62, -h + 0.01, GLASS), box(w - 0.06, 0.6, 0.8, 0, 1.66, -h + 0.7, GLASS), box(w - 0.1, 0.22, 0.12, 0, 0.5, -h + 0.02, DARK), box(w - 0.1, 0.16, 0.1, 0, 0.55, h - 0.04, DARK), ...wheels(k, 0.42, [-h + 1, h - 1.5])]),
    tail: mergeGeometries([-1, 1].map(x => box(0.3, 0.13, 0.05, x * (w / 2 - 0.25), 0.72, h + 0.02))), head: mergeGeometries([-1, 1].map(x => box(0.3, 0.17, 0.05, x * (w / 2 - 0.32), 0.78, -h + 0.01))),
  };
}
function bus(k: Kind): Shape {
  const h = k.length / 2, w = k.width, H = k.height, band = (y: number, t: number) => [box(w + 0.02, t, k.length - 0.7, 0, y, 0.1, GLASS), box(w - 0.24, t, k.length + 0.02, 0, y, 0, GLASS)];
  const posts = [-3, -1, 1, 3].flatMap(i => [-1, 1].map(s => box(0.03, H - 1.2, 0.1, s * (w / 2 + 0.012), 0.6 + H / 2, i * 1.35)));
  return {
    paint: mergeGeometries([box(w, H - 0.32, k.length, 0, 0.32 + (H - 0.32) / 2, 0), ...posts]),
    trim: mergeGeometries([...band(1.72, 0.88), ...band(3.35, 0.86), box(w - 0.3, 0.9, 0.03, 0, 1.55, -h - 0.02, GLASS), box(w - 0.7, 0.3, 0.05, 0, 2.52, -h - 0.02, DARK), box(w - 0.1, 0.1, k.length - 0.3, 0, 0.3, 0, DARK), ...wheels(k, 0.48, [-h + 2.4, h - 3.2, h - 1.9])]),
    tail: mergeGeometries([-1, 1].map(x => box(0.16, 0.5, 0.05, x * (w / 2 - 0.16), 0.95, h + 0.02))), head: mergeGeometries([-1, 1].map(x => box(0.34, 0.2, 0.05, x * (w / 2 - 0.32), 0.75, -h - 0.02))),
  };
}
const COMMON = [0xe8e9e8, 0xe8e9e8, 0xaeb3b8, 0xaeb3b8, 0x55595e, 0x1a1c1f, 0x1a1c1f, 0x7d1518, 0x24416e, 0x5b4a3a], TINTS: Record<Kind['id'], number[]> = { saloon: COMMON, suv: COMMON, van: [0xeeeeea, 0xeeeeea, 0xeeeeea, 0xb9bdc0], lorry: [0xeeeeea, 0x2f5d94, 0xd1a02a, 0x3d7a55], bus: [0x4f9a45, 0x8d2027, 0xe3e3de] };

function pool(inner: string, outer: string): THREE.Texture { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d')!, r = g.createRadialGradient(32, 32, 2, 32, 32, 31); r.addColorStop(0, inner); r.addColorStop(1, outer); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); }

/** Draws every traffic vehicle with a handful of instanced meshes. */
export class Fleet {
  readonly group = new THREE.Group();
  private sets: { kind: Kind; meshes: THREE.InstancedMesh[]; paint: THREE.InstancedMesh; tail: THREE.InstancedMesh; tints: THREE.Color[] }[];
  private shade: THREE.InstancedMesh; private beam: THREE.InstancedMesh; private blink: THREE.InstancedMesh; private headMat = new THREE.MeshBasicMaterial({ color: 0xffffff }); private dark = 0;

  constructor(most: number) {
    const paint = new THREE.MeshStandardMaterial({ metalness: 0.35, roughness: 0.35 }), trim = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.1, roughness: 0.45 }), tail = new THREE.MeshBasicMaterial();
    const inst = (g: G, m: THREE.Material, shadow: boolean, room = most) => { const o = new THREE.InstancedMesh(g, m, room); o.frustumCulled = false; o.castShadow = shadow; o.count = 0; o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.group.add(o); return o; };
    this.sets = KINDS.map(kind => { const s = kind.id === 'lorry' ? lorry(kind) : kind.id === 'bus' ? bus(kind) : car(kind), p = inst(s.paint, paint, true), t = inst(s.tail, tail, false); for (const o of [p, t]) o.setColorAt(0, new THREE.Color());
      return { kind, paint: p, tail: t, meshes: [p, inst(s.trim, trim, true), t, inst(s.head, this.headMat, false)], tints: TINTS[kind.id].map(c => new THREE.Color(c)) }; });
    const flat = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), ground = { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 };
    this.shade = inst(flat, new THREE.MeshBasicMaterial({ ...ground, color: 0x000000, map: pool('rgba(0,0,0,.75)', 'rgba(0,0,0,0)') }), false); this.beam = inst(flat, new THREE.MeshBasicMaterial({ ...ground, map: pool('rgba(255,235,200,.32)', 'rgba(255,235,200,0)'), blending: THREE.AdditiveBlending, fog: false }), false);
    this.blink = inst(bare(new THREE.BoxGeometry(0.16, 0.12, 0.07)), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 0.9, 0.05) }), false, most * 4);
    this.shade.renderOrder = this.beam.renderOrder = 1;
  }
  night(n: number) { this.dark = n; this.headMat.color.setScalar(0.8 + n * 3); }
  /** back: seconds between the last physics step and the picture being drawn. */
  update(cars: Vehicle[], back: number) {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), s = new THREE.Vector3(), c = new THREE.Color(), on = performance.now() % 760 < 400; let all = 0, lit = 0, blinks = 0;
    for (const o of this.sets) { let n = 0; for (const a of cars) { if (a.kind !== o.kind) continue; e.set(a.pitch, a.yaw, 0); q.setFromEuler(e); const x = a.x - a.vx * back, z = a.z - a.vz * back, fx = -Math.sin(a.yaw), fz = -Math.cos(a.yaw);
        m.compose(v.set(x, a.y, z), q, one); for (const g of o.meshes) g.setMatrixAt(n, m); o.paint.setColorAt(n, a.racer ? c.setHex(a.racer.paint) : o.tints[Math.floor(a.tint * o.tints.length)]);
        o.tail.setColorAt(n, a.braking ? c.setRGB(1.7, 0.02, 0.03) : c.setRGB(0.22 + this.dark * 0.8, 0.01, 0.015)); n++;
        this.shade.setMatrixAt(all++, m.compose(v.set(x, a.y + 0.03, z), q, s.set(a.width * 1.45, 1, a.length * 1.25)));
        if (on && (a.signal || a.loose)) for (const side of a.loose ? [-1, 1] : [a.signal]) for (const end of [-1, 1]) { const r = side * (a.width / 2 - 0.14), d = end * (a.length / 2 + 0.03), y = a.y + (a.kind.slow ? 0.95 : 0.74); this.blink.setMatrixAt(blinks++, m.compose(v.set(x - fz * r - fx * d, y - Math.sin(a.pitch) * d, z + fx * r - fz * d), q, one)); }
        if (this.dark > 0) { const d = a.length / 2 + 7; this.beam.setMatrixAt(lit++, m.compose(v.set(x + fx * d, a.y + 0.04 + Math.sin(a.pitch) * d, z + fz * d), q, s.set(6, 1, 17))); } }
      for (const g of o.meshes) { g.count = n; g.instanceMatrix.needsUpdate = true; if (g.instanceColor) g.instanceColor.needsUpdate = true; } }
    this.blink.count = blinks; this.blink.instanceMatrix.needsUpdate = true; this.shade.count = all; this.beam.count = lit; this.shade.instanceMatrix.needsUpdate = this.beam.instanceMatrix.needsUpdate = true;
  }
}

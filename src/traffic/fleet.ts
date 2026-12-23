import * as THREE from 'three';
import { build } from './bodies.ts';
import { DESIGNS, type Design, type Group } from './designs.ts';
import type { Vehicle } from './traffic.ts';

const COMMON = [0xe8e9e8, 0xe8e9e8, 0xe8e9e8, 0xaeb3b8, 0xaeb3b8, 0x55595e, 0x1a1c1f, 0x1a1c1f, 0x7d1518, 0x24416e, 0x5b4a3a], WORK = [0xeeeeea, 0xeeeeea, 0xeeeeea, 0xb9bdc0];
const TINTS: Record<Group, number[]> = { saloon: COMMON, suv: COMMON, mpv: COMMON, van: WORK, lorry: WORK, bus: [0x4a9e3c] };

function pool(inner: string, outer: string): THREE.Texture { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d')!, r = g.createRadialGradient(32, 32, 2, 32, 32, 31); r.addColorStop(0, inner); r.addColorStop(1, outer); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); }

/** Draws every traffic vehicle: each of the sixty models has a handful of instanced meshes, hidden while none of it is on the road. */
export class Fleet {
  readonly group = new THREE.Group();
  private sets = new Map<Design, { meshes: THREE.InstancedMesh[]; paint: THREE.InstancedMesh; tail: THREE.InstancedMesh; tints: THREE.Color[] }>();
  private shade: THREE.InstancedMesh; private beam: THREE.InstancedMesh; private blink: THREE.InstancedMesh; private headMat = new THREE.MeshBasicMaterial({ color: 0xffffff }); private dark = 0;

  constructor(most: number) {
    // Double-sided, so a panel built facing the wrong way still shows; the models are small enough that it costs little.
    const side = THREE.DoubleSide, paint = new THREE.MeshStandardMaterial({ metalness: 0.35, roughness: 0.35, side }), trim = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.1, roughness: 0.45, side }), tail = new THREE.MeshBasicMaterial({ side });
    this.headMat.side = side;
    const inst = (g: THREE.BufferGeometry, m: THREE.Material, shadow: boolean, room = most) => { const o = new THREE.InstancedMesh(g, m, room); o.frustumCulled = false; o.castShadow = shadow; o.count = 0; o.visible = false; o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.group.add(o); return o; };
    for (const d of DESIGNS) { const s = build(d.body), room = d.group === 'lorry' || d.group === 'bus' ? Math.ceil(most / 2) : most, p = inst(s.paint, paint, true, room), t = inst(s.tail, tail, false, room); for (const o of [p, t]) o.setColorAt(0, new THREE.Color());
      this.sets.set(d, { paint: p, tail: t, meshes: [p, inst(s.trim, trim, true, room), t, inst(s.head, this.headMat, false, room)], tints: (d.tints ?? TINTS[d.group]).map(c => new THREE.Color(c)) }); }
    const flat = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), ground = { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 };
    this.shade = inst(flat, new THREE.MeshBasicMaterial({ ...ground, color: 0x000000, map: pool('rgba(0,0,0,.75)', 'rgba(0,0,0,0)') }), false); this.beam = inst(flat, new THREE.MeshBasicMaterial({ ...ground, map: pool('rgba(255,235,200,.32)', 'rgba(255,235,200,0)'), blending: THREE.AdditiveBlending, fog: false }), false);
    this.blink = inst(new THREE.BoxGeometry(0.16, 0.12, 0.07), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 0.9, 0.05) }), false, most * 4);
    this.shade.renderOrder = this.beam.renderOrder = 1;
  }
  night(n: number) { this.dark = n; this.headMat.color.setScalar(0.8 + n * 3); }
  /** back: seconds between the last physics step and the picture being drawn. */
  update(cars: Vehicle[], back: number) {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), s = new THREE.Vector3(), c = new THREE.Color(), on = performance.now() % 760 < 400; let all = 0, lit = 0, blinks = 0;
    const used = new Map<Design, number>();
    for (const a of cars) {
      const o = this.sets.get(a.model); if (!o) continue; const n = used.get(a.model) ?? 0; if (n >= o.paint.instanceMatrix.count) continue; used.set(a.model, n + 1);
      e.set(a.pitch, a.yaw, 0); q.setFromEuler(e); const x = a.x - a.vx * back, z = a.z - a.vz * back, fx = -Math.sin(a.yaw), fz = -Math.cos(a.yaw);
      m.compose(v.set(x, a.y, z), q, one); for (const g of o.meshes) g.setMatrixAt(n, m);
      // The model was picked from the first digits of tint; the paint comes from later ones, so the two do not go together.
      o.paint.setColorAt(n, a.racer ? c.setHex(a.racer.paint) : o.tints[Math.floor(((a.tint * 9973) % 1) * o.tints.length)]);
      o.tail.setColorAt(n, a.braking ? c.setRGB(1.7, 0.02, 0.03) : c.setRGB(0.22 + this.dark * 0.8, 0.01, 0.015));
      this.shade.setMatrixAt(all++, m.compose(v.set(x, a.y + 0.03, z), q, s.set(a.width * 1.45, 1, a.length * 1.25)));
      if (on && (a.signal || a.loose)) for (const side of a.loose ? [-1, 1] : [a.signal]) for (const end of [-1, 1]) { const r = side * (a.width / 2 - 0.14), d = end * (a.length / 2 + 0.03), y = a.y + (a.kind.slow ? 0.95 : 0.74); this.blink.setMatrixAt(blinks++, m.compose(v.set(x - fz * r - fx * d, y - Math.sin(a.pitch) * d, z + fx * r - fz * d), q, one)); }
      if (this.dark > 0) { const d = a.length / 2 + 7; this.beam.setMatrixAt(lit++, m.compose(v.set(x + fx * d, a.y + 0.04 + Math.sin(a.pitch) * d, z + fz * d), q, s.set(6, 1, 17))); }
    }
    for (const [d, o] of this.sets) { const n = used.get(d) ?? 0; for (const g of o.meshes) { g.count = n; g.visible = n > 0; if (n) { g.instanceMatrix.needsUpdate = true; if (g.instanceColor) g.instanceColor.needsUpdate = true; } } }
    for (const g of [this.blink, this.shade, this.beam]) g.visible = true;
    this.blink.count = blinks; this.blink.instanceMatrix.needsUpdate = true; this.shade.count = all; this.beam.count = lit; this.shade.instanceMatrix.needsUpdate = this.beam.instanceMatrix.needsUpdate = true;
  }
}

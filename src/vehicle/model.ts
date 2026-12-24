import * as THREE from 'three';
import { curve, mirror, skin, type P } from './shape.ts';
import type { VehicleSpec } from './spec.ts';

/**
 * An original compact saloon, modelled in code, with the proportions of a current Corolla-class saloon (about 4.6 m long, 1.8 m wide,
 * 1.43 m tall, 2.7 m between the axles): a low bonnet, a steep windscreen, the roof's highest point over the front seats, a sloping
 * rear screen and a short boot. Its lamps, grille and badges are our own, so it is no particular maker's car.
 * The nose points along -z and the origin is the centre of mass.
 */
export class CarModel {
  readonly group = new THREE.Group();
  readonly wheels: THREE.Group[] = [];
  private tail = new THREE.MeshBasicMaterial({ color: 0x5a0a12 });
  private head = new THREE.MeshBasicMaterial({ color: 0xe8eef5 });
  private beam = new THREE.SpotLight(0xfff1d8, 0, 120, 0.52, 0.75, 1.6);
  private amber = [0, 1].map(() => new THREE.MeshBasicMaterial({ color: 0x4a2a08 }));
  private white = new THREE.MeshBasicMaterial({ color: 0x8a8f94 });
  private spin = 0;
  private dark = 0;
  private spec: VehicleSpec;
  /** For dents: the body panels' first shapes and how far each point has been pushed in, and the small parts' first places. */
  private panels: { g: THREE.BufferGeometry; first: Float32Array; push: Float32Array }[] = [];
  private bits: { m: THREE.Object3D; first: THREE.Vector3 }[] = [];
  /** Lamps broken in a crash: front, back. */
  private broken = [false, false];

  constructor(spec: VehicleSpec, paint = 0x1c56a6) {
    this.spec = spec;
    const { width: W, length: L } = spec.body, h = L / 2, base = -spec.cgHeight, wb = spec.wheelbase / 2, R = spec.wheelRadius + 0.045, axle = base + spec.wheelRadius;
    const body = new THREE.MeshPhysicalMaterial({ color: paint, metalness: 0.55, roughness: 0.38, clearcoat: 1, clearcoatRoughness: 0.06 });
    const glass = new THREE.MeshStandardMaterial({ color: 0x0a0f14, metalness: 0.2, roughness: 0.05 }), dark = new THREE.MeshStandardMaterial({ color: 0x0d0e10, roughness: 0.75 });
    const rim = new THREE.MeshStandardMaterial({ color: 0xa9afb6, metalness: 0.9, roughness: 0.28 }), rubber = new THREE.MeshStandardMaterial({ color: 0x141517, roughness: 0.92 });

    // Lower body. Heights are above the ground; stations bunch up round the wheels so the arches are round.
    const zs = [-h, -h + 0.03, -h + 0.08, -h + 0.16, -h + 0.28, -0.62, -0.3, 0, 0.3, 0.6, h - 0.32, h - 0.18, h - 0.08, h - 0.02, h];
    for (const c of [-wb, wb]) { zs.push(c - R - 0.004, c + R + 0.004); for (let k = 0; k <= 12; k++) zs.push(c - R * Math.cos((k / 12) * Math.PI) * 0.9995); }
    zs.sort((a, b) => a - b);
    // Bonnet rising to the scuttle, a waistline that climbs gently to the boot, and a boot lid that stays high before the tail drops.
    const belt = (z: number) => curve([[-h, 0.56], [-h + 0.08, 0.7], [-h + 0.45, 0.78], [-wb, 0.82], [-0.98, 0.9], [-0.6, 0.93], [0.6, 0.96], [wb, 0.99], [h - 0.28, 1.0], [h - 0.06, 0.96], [h, 0.9]], z) + base;
    const wide = (z: number) => (W / 2) * curve([[-h, 0.8], [-h + 0.1, 0.9], [-h + 0.4, 0.965], [-wb, 0.99], [0, 0.965], [wb, 1], [h - 0.35, 0.975], [h - 0.06, 0.92], [h, 0.87]], z);
    const rows = zs.map(z => {
      const w = wide(z), t = belt(z), near = Math.min(Math.abs(z + wb), Math.abs(z - wb)), flare = 0.028 * Math.exp(-((near / 0.45) ** 2));
      const arch = near < R ? axle + Math.sqrt(R * R - near * near) : -9, sill = base + curve([[-h, 0.24], [-h + 0.2, 0.17], [h - 0.35, 0.18], [h, 0.34]], z), y = (v: number) => Math.max(v, arch);
      const deck = t + curve([[-h, 0.005], [-h + 0.5, 0.035], [-0.6, 0.06], [h - 0.3, 0.03], [h, 0.01]], z);
      return mirror([[w * 0.95 + flare, y(sill)], [w + flare, y(sill + 0.1)], [w + flare, y(sill + (t - sill) * 0.55)], [w * 0.985 + flare, y(t - 0.09)], [w * 0.955 + flare * 0.6, Math.max(t - 0.025, arch + 0.012)], [w * 0.88, t + 0.006], [w * 0.62, deck], [w * 0.3, deck + 0.012], [0, deck + 0.015]], z);
    });
    const cap = (row: P[], front: boolean) => { const mid: P = [0, (row[0][1] + row[8][1]) / 2, row[0][2] + (front ? -0.035 : 0.03)], g = new THREE.BufferGeometry(), v: number[] = []; for (let i = 0; i < row.length; i++) { const a = row[i], b = row[(i + 1) % row.length]; v.push(...mid, ...(front ? b : a), ...(front ? a : b)); } g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); const m = new THREE.Mesh(g, body); m.castShadow = true; this.group.add(m); };
    this.group.add(skin(rows, () => 0, [body])); cap(rows[0], true); cap(rows[rows.length - 1], false);

    // Cabin: windscreen, roof, side glass and rear screen in one skin, with painted pillars.
    // Windscreen from the scuttle to just ahead of the driver, roof at its highest over the front seats, then a long rear screen down to a short boot.
    const cz = [-0.98, -0.84, -0.6, -0.36, -0.12, 0.08, 0.2, 0.28, 0.5, 0.72, 0.92, 1.12, 1.3, 1.46], roofline = (z: number) => base + curve([[-0.98, 0.92], [-0.12, 1.42], [0.3, 1.435], [0.66, 1.41], [1.46, 1.0]], z);
    const cabin = cz.map(z => { const top = roofline(z), sill = belt(z) - 0.012, k = Math.min(1, Math.max(0, (top - sill) / 0.5)), foot = W / 2 - 0.11 - 0.05 * Math.max(0, z - 0.6), wt = foot - 0.19 * k - 0.02; return mirror([[foot, sill], [wt + 0.02, top - 0.035], [wt - 0.05, top], [wt * 0.5, top + 0.02], [0, top + 0.026]], z); });
    this.group.add(skin(cabin, (i, j) => { const z = cz[i], col = Math.min(j, 7 - j); if (col === 0) return z >= -0.84 && z < 1.12 && z !== 0.2 ? 1 : 0; if (col === 1) return 0; return z < -0.12 || (z >= 0.72 && z < 1.46) ? 1 : 0; }, [body, glass]));

    const box = (w: number, hh: number, d: number, x: number, y: number, z: number, mat: THREE.Material, yaw = 0, roll = 0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, hh, d), mat); m.position.set(x, base + y, z); m.rotation.set(0, yaw, roll); this.group.add(m); return m; };
    box(1.18, 0.34, L - 0.36, 0, 0.34, 0, dark); box(W - 0.2, 0.05, L - 0.5, 0, 0.19, 0, dark);
    box(1.12, 0.2, 0.06, 0, 0.36, -h - 0.02, dark); box(1.02, 0.05, 0.05, 0, 0.6, -h - 0.022, dark); for (const y of [0.31, 0.37, 0.43]) box(1.08, 0.012, 0.02, 0, y, -h - 0.05, rim); box(1.3, 0.035, 0.24, 0, 0.2, -h + 0.06, dark); // grille and splitter
    box(1.24, 0.17, 0.08, 0, 0.38, h - 0.0, dark); for (const x of [-0.35, -0.12, 0.12, 0.35]) box(0.025, 0.14, 0.14, x, 0.3, h, dark);
    box(0.5, 0.115, 0.02, 0, 0.7, h + 0.035, new THREE.MeshStandardMaterial({ map: plate(), roughness: 0.5 }));
    box(1.36, 0.025, 0.12, 0, 1.012, h - 0.12, body); box(1.1, 0.02, 0.03, 0, 0.84, h + 0.02, dark); // lip on the boot and boot trim
    const pipe = new THREE.CylinderGeometry(0.05, 0.05, 0.16, 16); pipe.rotateX(Math.PI / 2);
    for (const x of [-1, 1]) {
      box(0.4, 0.12, 0.1, x * 0.61, 0.6, -h + 0.05, dark, x * -0.32); box(0.3, 0.045, 0.1, x * 0.6, 0.585, -h + 0.035, this.head, x * -0.32); box(0.36, 0.016, 0.1, x * 0.61, 0.652, -h + 0.038, this.head, x * -0.32); // slim lamps under a light bar
      box(0.15, 0.04, 0.09, x * 0.7, 0.36, -h + 0.04, this.amber[x < 0 ? 0 : 1], x * -0.3);
      box(0.4, 0.15, 0.06, x * 0.55, 0.85, h - 0.008, dark, x * 0.16); box(0.38, 0.028, 0.07, x * 0.55, 0.912, h + 0.0, this.tail, x * 0.16); box(0.38, 0.028, 0.07, x * 0.55, 0.79, h + 0.0, this.tail, x * 0.16); box(0.05, 0.13, 0.07, x * 0.71, 0.85, h - 0.02, this.tail, x * 0.16); // C-shaped tail lamps
      box(0.15, 0.06, 0.07, x * 0.59, 0.85, h + 0.0, this.amber[x < 0 ? 0 : 1], x * 0.16); box(0.1, 0.06, 0.07, x * 0.43, 0.85, h + 0.012, this.white, x * 0.16);
      const mirrorArm = box(0.2, 0.1, 0.13, x * (W / 2 + 0.05), 1.02, -0.8, body); mirrorArm.castShadow = true; box(0.17, 0.075, 0.01, x * (W / 2 + 0.05), 1.02, -0.73, glass);
      box(0.03, 0.05, 1.7, x * (W / 2 - 0.02), 0.2, 0, dark); for (const z of [0.12, 1.0]) box(0.03, 0.022, 0.17, x * (W / 2 - 0.018), 0.82, z, body); for (const z of [-0.86, 0.2, 1.08]) box(0.012, 0.5, 0.012, x * (W / 2 - 0.022), 0.57, z, dark); // handles and door gaps
      const p = new THREE.Mesh(pipe, rim); p.position.set(x * 0.5, base + 0.29, h); this.group.add(p);
    }
    const r = spec.wheelRadius, pts = [[r * 0.66, -0.115], [r * 0.93, -0.115], [r, -0.085], [r, 0.085], [r * 0.93, 0.115], [r * 0.66, 0.115]].map(([a, b]) => new THREE.Vector2(a, b));
    const tyre = new THREE.LatheGeometry(pts, 36), ring = new THREE.TorusGeometry(r * 0.67, 0.016, 8, 32), barrel = new THREE.CylinderGeometry(r * 0.66, r * 0.66, 0.2, 28, 1, true), disc = new THREE.CylinderGeometry(r * 0.52, r * 0.52, 0.03, 24), hub = new THREE.CylinderGeometry(0.045, 0.055, 0.05, 12), spoke = new THREE.BoxGeometry(0.03, 0.034, r * 0.62);
    for (const g of [tyre, barrel, disc, hub]) g.rotateZ(Math.PI / 2); ring.rotateY(Math.PI / 2);
    const inside = new THREE.MeshStandardMaterial({ color: 0x24262a, metalness: 0.6, roughness: 0.5, side: THREE.DoubleSide }), steel = new THREE.MeshStandardMaterial({ color: 0x5c6066, metalness: 0.8, roughness: 0.45 });
    for (let i = 0; i < 4; i++) {
      const steer = new THREE.Group(), roll = new THREE.Group(), out = i % 2 ? 1 : -1; steer.add(roll); const put = (g: THREE.BufferGeometry, m: THREE.Material, x = 0) => { const o = new THREE.Mesh(g, m); o.position.x = x; roll.add(o); return o; };
      put(tyre, rubber).castShadow = true; put(barrel, inside); put(disc, steel, out * 0.02); for (const x of [-0.1, 0.1]) put(ring, rim, x); for (const x of [-1, 1]) put(hub, rim, x * 0.075);
      for (let k = 0; k < 10; k++) for (const x of [-1, 1]) { const s = put(spoke, rim, x * 0.082), a = (k * Math.PI) / 5 + (k % 2 ? 0.13 : -0.13); s.rotation.x = a; s.position.y = -Math.sin(a) * r * 0.34; s.position.z = Math.cos(a) * r * 0.34; }
      this.group.add(steer); this.wheels.push(steer);
    }
    // Soft contact shadow, so the car sits on the road even with shadows turned off.
    const blob = new THREE.Mesh(new THREE.PlaneGeometry(W + 0.9, L + 0.9).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: contact(), transparent: true, depthWrite: false, color: 0x000000, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); blob.position.y = base + 0.035; blob.renderOrder = 1; this.group.add(blob);
    this.beam.position.set(0, base + 0.7, -h + 0.1); this.beam.target.position.set(0, base - 0.4, -h - 22); this.beam.visible = false; this.group.add(this.beam, this.beam.target);
    // Remember the shapes a dent can change: skinned panels are in the car's own axes; boxes, lamps and pipes move as a whole.
    for (const o of this.group.children) { if (!(o instanceof THREE.Mesh) || o === blob) continue; const p = o.geometry.attributes.position as THREE.BufferAttribute;
      if (o.position.lengthSq() === 0 && !(o.geometry instanceof THREE.BoxGeometry)) { o.geometry = o.geometry.clone(); const g = o.geometry; this.panels.push({ g, first: Float32Array.from((g.attributes.position as THREE.BufferAttribute).array), push: new Float32Array(p.count * 3) }); }
      else this.bits.push({ m: o, first: o.position.clone() }); }
  }

  /** Pushes the body in round a point, in the car's own axes. Nothing moves more than a hand's width from where it was built. */
  dent(at: { x: number; y: number; z: number }, dir: { x: number; y: number; z: number }, depth: number, reach = 0.75) {
    const most = 0.24, near = (x: number, y: number, z: number) => { const d = Math.hypot(x - at.x, (y - at.y) * 1.4, z - at.z); return d < reach ? (1 - d / reach) ** 2 : 0; };
    for (const p of this.panels) { const pos = p.g.attributes.position as THREE.BufferAttribute, a = pos.array as Float32Array; let moved = false;
      for (let i = 0; i < pos.count; i++) { const k = i * 3, w = near(p.first[k], p.first[k + 1], p.first[k + 2]); if (!w) continue; moved = true;
        for (const [j, d] of [[0, dir.x], [1, dir.y], [2, dir.z]] as const) p.push[k + j] = Math.max(-most, Math.min(most, p.push[k + j] + d * depth * w)); a[k] = p.first[k] + p.push[k]; a[k + 1] = p.first[k + 1] + p.push[k + 1]; a[k + 2] = p.first[k + 2] + p.push[k + 2]; }
      if (moved) { pos.needsUpdate = true; p.g.computeVertexNormals(); } }
    for (const b of this.bits) { const w = near(b.first.x, b.first.y, b.first.z); if (!w) continue; const m = b.m.position; m.set(Math.max(b.first.x - most, Math.min(b.first.x + most, m.x + dir.x * depth * w)), m.y, Math.max(b.first.z - most, Math.min(b.first.z + most, m.z + dir.z * depth * w))); }
  }
  /** Lamps at the front or back go dark once that end is badly damaged. */
  smash(front: boolean, rear: boolean) { this.broken = [front, rear]; this.night(this.dark); }
  /** As new: every dent out and every lamp working. */
  repair() { for (const p of this.panels) { (p.g.attributes.position as THREE.BufferAttribute).array.set(p.first); p.push.fill(0); p.g.attributes.position.needsUpdate = true; p.g.computeVertexNormals(); } for (const b of this.bits) b.m.position.copy(b.first); this.smash(false, false); }

  /** n: 0 by day, 1 at night. */
  night(n: number) { this.dark = n; this.beam.visible = n > 0 && !this.broken[0]; this.beam.intensity = n * 900; this.head.color.setScalar(this.broken[0] ? 0.15 : 0.85 + n * 3); }

  update(anchors: { x: number; y: number; z: number }[], compression: number[], steer: number, forward: number, braking: boolean, dt: number, lamps = { left: false, right: false, reverse: false }) {
    [lamps.left, lamps.right].forEach((on, i) => on ? this.amber[i].color.setRGB(2.3, 0.85, 0.04) : this.amber[i].color.setRGB(0.22, 0.1, 0.02));
    if (lamps.reverse) this.white.color.setScalar(1.9); else this.white.color.setScalar(0.32 + this.dark * 0.1);
    this.spin -= (forward * dt) / this.spec.wheelRadius;
    this.wheels.forEach((w, i) => {
      const a = anchors[i]; w.position.set(a.x * 0.985, a.y - this.spec.travel + compression[i], a.z);
      w.rotation.y = i < 2 ? -steer : 0; w.children[0].rotation.x = this.spin;
    });
    if (this.broken[1]) this.tail.color.setRGB(0.12, 0.01, 0.01); else if (braking) this.tail.color.setRGB(1.9, 0.03, 0.05); else this.tail.color.setRGB(0.2 + this.dark * 0.8, 0.008, 0.015);
  }
}
function plate() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 116; const g = c.getContext('2d')!; g.fillStyle = '#0c0c0c'; g.fillRect(0, 0, 512, 116);
  g.fillStyle = '#f2f2f2'; g.font = '700 88px "IBM Plex Sans", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('STRAITS', 256, 62); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function contact() {
  const c = document.createElement('canvas'); c.width = 64; c.height = 128; const g = c.getContext('2d')!; g.filter = 'blur(7px)'; g.fillStyle = 'rgba(0,0,0,.8)'; g.beginPath(); g.roundRect(13, 14, 38, 100, 10); g.fill(); return new THREE.CanvasTexture(c);
}

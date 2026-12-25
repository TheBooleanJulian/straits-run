import { Wipers } from './wipers.ts';
import * as THREE from 'three';
import { curve, mirror, skin, type P } from './shape.ts';
import type { VehicleSpec } from './spec.ts';
import { indoors as matt } from '../core/surface.ts';
import { Interior } from './interior.ts';
import { pool } from '../core/glow.ts';
import { cutBumper } from './cut.ts';
import { spline } from '../traffic/bodies.ts';
import { tube, tyre as roundTyre, turned, at as station } from '../traffic/round.ts';

/**
 * An original compact saloon, modelled in code, with the proportions of a current Corolla-class saloon (about 4.6 m long, 1.8 m wide,
 * 1.43 m tall, 2.7 m between the axles): a low bonnet, a steep windscreen, the roof's highest point over the front seats, a sloping
 * rear screen and a short boot. The front and back follow the Corolla Altis (E210): slim swept headlamps, a wide trapezoid lower grille,
 * and long tail lamps joined by a chrome strip. It carries no maker's badge or name, only the game's own.
 * The nose points along -z and the origin is the centre of mass.
 */
export class CarModel {
  readonly group = new THREE.Group();
  readonly wheels: THREE.Group[] = [];
  private tail = new THREE.MeshBasicMaterial({ color: 0x5a0a12 });
  private head = new THREE.MeshBasicMaterial({ color: 0xe8eef5 });
  private beam = new THREE.SpotLight(0xfff1d8, 0, 120, 0.52, 0.75, 1.6);
  /** The high beams: a glare at each headlamp and a long bright pool on the road, shown while they are flashed. */
  private high = new THREE.Group();
  private amber = [0, 1].map(() => new THREE.MeshBasicMaterial({ color: 0x4a2a08 }));
  private white = new THREE.MeshBasicMaterial({ color: 0x8a8f94 });
  private spin = 0;
  private dark = 0;
  private spec: VehicleSpec;
  /** Seen only from the driver's seat. */
  readonly interior: Interior;
  private glass!: THREE.Material;
  private under!: THREE.Material;
  /** For dents: the body panels' first shapes and how far each point has been pushed in, and the small parts' first places. */
  private panels: { g: THREE.BufferGeometry; first: Float32Array; push: Float32Array; deep: boolean }[] = [];
  private bits: { m: THREE.Object3D; first: THREE.Vector3; push: THREE.Vector3 }[] = [];
  /** Crumple zones: how far the nose and the tail have been crushed in, in metres, and which side took more of it (-1 left to 1 right). */
  private crush = [0, 0]; private lean = [0, 0]; private size = { h: 0, w: 0, top: 0 };
  /** The bumpers, front and back: the parts that come away with each, and what shows behind once it has gone. */
  private bumpers: { parts: THREE.Mesh[]; behind: THREE.Mesh[]; off: boolean }[] = [];
  /** The door mirrors, left and right: their parts, and the glass that main.ts shows the view behind on. */
  wipers!: Wipers;
  readonly mirrors: { parts: THREE.Mesh[]; glass: THREE.Mesh; at: THREE.Vector3; off: boolean }[] = [];
  /** Lamps broken in a crash: front, back. */
  private broken = [false, false];

  /** paint: pearl white by default. number: what the plates front and back read (STR for Straits Run). */
  constructor(spec: VehicleSpec, paint = 0xf1f1ec, number = 'STR 4175 R') {
    this.spec = spec;
    const { width: W, length: L } = spec.body, h = L / 2, base = -spec.cgHeight, wb = spec.wheelbase / 2, R = spec.wheelRadius + 0.045, axle = base + spec.wheelRadius;
    const pale = new THREE.Color(paint).getHSL({ h: 0, s: 0, l: 0 }).l > 0.75; // white and silver-white read as pearl, not as polished metal
    const body = new THREE.MeshPhysicalMaterial({ color: paint, metalness: pale ? 0.12 : 0.55, roughness: pale ? 0.3 : 0.38, clearcoat: 1, clearcoatRoughness: 0.06 }); this.coat = body;
    const glass = this.glass = new THREE.MeshStandardMaterial({ color: 0x0a0f14, metalness: 0.2, roughness: 0.05 }), dark = new THREE.MeshStandardMaterial({ color: 0x0d0e10, roughness: 0.75 });
    const rim = new THREE.MeshStandardMaterial({ color: 0xa9afb6, metalness: 0.9, roughness: 0.28 }), rubber = new THREE.MeshStandardMaterial({ color: 0x141517, roughness: 0.92 });

    // Lower body. Heights are above the ground; stations bunch up at the nose and tail, where the skin curves fastest, and round the wheels so the arches are round.
    const zs = [-h, -h + 0.02, -h + 0.05, -h + 0.09, -h + 0.14, -h + 0.21, -h + 0.3, -h + 0.42, -0.85, -0.74, -0.62, -0.5, -0.38, -0.26, -0.13, 0, 0.13, 0.26, 0.38, 0.5, 0.6, 0.72, 0.84, h - 0.42, h - 0.3, h - 0.2, h - 0.12, h - 0.06, h - 0.025, h];
    for (const c of [-wb, wb]) { zs.push(c - R - 0.004, c + R + 0.004); for (let k = 0; k <= 18; k++) zs.push(c - R * Math.cos((k / 18) * Math.PI) * 0.9995); }
    zs.sort((a, b) => a - b);
    // A blunt nose rising to a long bonnet, a waistline that climbs gently to the boot, and a squared-off boot lid that drops sharply to the tail, as on the Corolla Altis.
    const belt = (z: number) => spline([[-h, 0.62], [-h + 0.07, 0.715], [-h + 0.22, 0.758], [-h + 0.5, 0.803], [-wb, 0.858], [-0.98, 0.9], [-0.6, 0.93], [0.6, 0.96], [wb, 0.99], [h - 0.3, 1.0], [h - 0.09, 0.995], [h - 0.025, 0.965], [h, 0.93]], z) + base;
    const wide = (z: number) => (W / 2) * spline([[-h, 0.79], [-h + 0.05, 0.86], [-h + 0.14, 0.925], [-h + 0.42, 0.97], [-wb, 0.99], [0, 0.965], [wb, 1], [h - 0.35, 0.98], [h - 0.12, 0.95], [h - 0.03, 0.91], [h, 0.88]], z);
    /** Half a cross-section of the lower body at z, from the sill up and over to the centre of the bonnet or boot. */
    const coarse = (z: number): { pts: [number, number][]; arch: number } => {
      const w = wide(z), t = belt(z), near = Math.min(Math.abs(z + wb), Math.abs(z - wb)), flare = 0.028 * Math.exp(-((near / 0.45) ** 2));
      const arch = near < R ? axle + Math.sqrt(R * R - near * near) : -9, sill = base + spline([[-h, 0.24], [-h + 0.2, 0.17], [h - 0.35, 0.18], [h, 0.34]], z), y = (v: number) => Math.max(v, arch);
      const deck = t + spline([[-h, 0.005], [-h + 0.5, 0.035], [-0.6, 0.06], [h - 0.3, 0.03], [h, 0.01]], z);
      return { arch, pts: [[w * 0.95 + flare, y(sill)], [w + flare, y(sill + 0.1)], [w + flare, y(sill + (t - sill) * 0.55)], [w * 0.985 + flare, y(t - 0.09)], [w * 0.955 + flare * 0.6, Math.max(t - 0.025, arch + 0.012)], [w * 0.88, t + 0.006], [w * 0.62, deck], [w * 0.3, deck + 0.012], [0, deck + 0.015]] };
    };
    /** The same with SUB points for each one, on a smooth curve through them, so the sides and the shoulder are rounded and not folded. */
    const SUB = 3, known = new Map<number, [number, number][]>();
    const prof = (z: number): [number, number][] => { let out = known.get(z); if (out) return out; const { pts: q, arch } = coarse(z), n = q.length; out = [];
      for (let i = 0; i < n - 1; i++) for (let k = 0; k < SUB; k++) { const t = k / SUB, a = q[Math.max(0, i - 1)], b = q[i], c = q[i + 1], d = i + 2 < n ? q[i + 2] : [-q[n - 2][0], q[n - 2][1]];
        const on = (m: 0 | 1) => { const v = 0.5 * (2 * b[m] + (c[m] - a[m]) * t + (2 * a[m] - 5 * b[m] + 4 * c[m] - d[m]) * t * t + (3 * b[m] - a[m] - 3 * c[m] + d[m]) * t * t * t), slack = m ? 0.004 : 0.012; return Math.max(Math.min(b[m], c[m]) - (m ? 0 : slack), Math.min(Math.max(b[m], c[m]) + slack, v)); }; out.push(k ? [on(0), Math.max(on(1), arch)] : b); }
      out.push(q[n - 1]); known.set(z, out); return out; };
    const rows = zs.map(z => mirror(prof(z), z));
    /** The very front and back: rings closing in on the middle, bulging a little, shaded as one smooth face. */
    const BULGE = [0.035, 0.03], dome = (wm: number) => 1 - (1 - wm) ** 2;
    const cap = (row: P[], front: boolean) => { const my = (row[0][1] + row[(row.length - 1) / 2][1]) / 2, g = new THREE.BufferGeometry(), v: number[] = [], idx: number[] = [], m2 = row.length, N = 6; for (let k = 0; k <= N; k++) { const t = k / N; for (const [x, yy, z] of row) v.push(x * (1 - t), yy + (my - yy) * t, z + (front ? -BULGE[0] : BULGE[1]) * dome(t)); }
      for (let k = 0; k < N; k++) for (let i = 0; i < m2; i++) { const a = k * m2 + i, b = k * m2 + ((i + 1) % m2), c = a + m2, d = b + m2; if (front) idx.push(a, c, b, b, c, d); else idx.push(a, b, c, b, d, c); } g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(idx); g.computeVertexNormals(); const m = new THREE.Mesh(g, body); m.castShadow = true; this.group.add(m); };
    this.group.add(skin(rows, (i, j) => zs[i] > -0.97 && zs[i + 1] < 1.45 && j >= 5 * SUB && j < 11 * SUB ? 1 : 0, [body, this.under = body.clone()])); cap(rows[0], true); cap(rows[rows.length - 1], false); // the top of the lower body under the cabin is hidden from the driver's seat

    // Where the skin is, so lamps and grilles can lie on it: how far out it is at a height (on the sides), and how far forward or back it reaches at a point seen from the front or back.
    const outAt = (z: number, yy: number) => { const p = prof(z); let best = 0; for (let i = 0; i < p.length - 1; i++) { const [ax, ay] = p[i], [bx, by] = p[i + 1]; if ((yy - ay) * (yy - by) <= 0 && ay !== by) best = Math.max(best, ax + ((bx - ax) * (yy - ay)) / (by - ay)); } return best; };
    const within = (z: number, x: number, yy: number) => { const p = mirror(prof(z), z); let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [xi, yi] = p[i], [xj, yj] = p[j]; if (yi > yy !== yj > yy && x < ((xj - xi) * (yy - yi)) / (yj - yi) + xi) c = !c; } return c; };
    const faceZ = (front: boolean, x: number, yy: number) => { // on the end cap, which bulges a little in the middle
      const e = front ? -h : h, p = mirror(prof(e), e), mx = 0, my = (p[0][1] + p[(p.length - 1) / 2][1]) / 2;
      for (let i = 0; i < p.length; i++) { const [ax, ay] = p[i], [bx, by] = p[(i + 1) % p.length], d = (bx - ax) * (my - ay) - (mx - ax) * (by - ay); if (!d) continue;
        const wa = ((bx - x) * (my - yy) - (mx - x) * (by - yy)) / d, wbb = ((mx - x) * (ay - yy) - (ax - x) * (my - yy)) / d, wm = 1 - wa - wbb; if (wa >= -1e-6 && wbb >= -1e-6 && wm >= -1e-6) return e + (front ? -BULGE[0] : BULGE[1]) * dome(wm); }
      return e; };
    const skinZ = (front: boolean, x: number, yy: number) => { const e = front ? -h : h, s = front ? 1 : -1; if (within(e, x, yy)) return faceZ(front, x, yy); let a = e, b = e + s * 0.45; /* short of the wheel arch */ if (!within(b, x, yy)) return b; for (let k = 0; k < 22; k++) { const m = (a + b) / 2; if (within(m, x, yy)) b = m; else a = m; } return b; };
    /** A thin panel lying on the skin, for one side (sign 1 right, -1 left): at each (u, v) in 0..1 the point gives a place seen from the end ([x, y]) or from the side ([z, y], with side true). */
    const patch = (at: (u: number, v: number) => { x?: number; z?: number; y: number }, front: boolean, mat: THREE.Material, sign: number, lift = 0.01, nu = 18, nv = 3) => {
      const v3: number[] = [], idx: number[] = [];
      for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const q = at(i / nu, j / nv), y = q.y;
        if (q.z !== undefined) v3.push(sign * (outAt(q.z, y) + lift), y, q.z); else v3.push(sign * q.x!, y, skinZ(front, Math.abs(q.x!), y) + (front ? -lift : lift)); }
      for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * (nv + 1) + j, c = a + nv + 1; idx.push(a, c, a + 1, a + 1, c, c + 1); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v3, 3)); g.setIndex(idx); g.computeVertexNormals(); const m = new THREE.Mesh(g, mat); this.group.add(m); return m; };
    /** A lamp-shaped band that runs across an end from x0 to the corner (s from 0 to split) and then back along the side for len metres (s from split to 1). */
    const band = (front: boolean, x0: number, xe: number, len: number, mid: (s: number) => number, thick: (s: number) => number, mat: THREE.Material, sign: number, lift: number, s0 = 0, s1 = 1, split = 0.6) => {
      const zc = skinZ(front, xe, mid(split)), dz = front ? len : -len;
      return patch((u, v) => { const s = s0 + (s1 - s0) * u, y = mid(s) + (v - 0.5) * thick(s); return s <= split ? { x: x0 + ((xe - x0) * s) / split, y } : { z: zc + (dz * (s - split)) / (1 - split), y }; }, front, mat, sign, lift, 24); };
    const trim = new THREE.MeshStandardMaterial({ color: 0x0d0e10, roughness: 0.6, side: THREE.DoubleSide }), chrome = new THREE.MeshStandardMaterial({ color: 0xc4c9cf, metalness: 0.95, roughness: 0.2, side: THREE.DoubleSide });
    const mesh = new THREE.MeshStandardMaterial({ color: 0x1e2024, roughness: 0.85, side: THREE.DoubleSide }), reflector = new THREE.MeshStandardMaterial({ color: 0x9aa2ab, metalness: 0.85, roughness: 0.25, side: THREE.DoubleSide });
    const redGlass = new THREE.MeshStandardMaterial({ color: 0x3c060c, metalness: 0.3, roughness: 0.15, side: THREE.DoubleSide }), catseye = new THREE.MeshStandardMaterial({ color: 0x6a0e14, roughness: 0.4, side: THREE.DoubleSide });
    for (const m of [this.head, this.tail, this.white, ...this.amber]) m.side = THREE.DoubleSide;

    // Cabin: windscreen, roof, side glass and rear screen in one skin, with painted pillars.
    // Windscreen from the scuttle to just ahead of the driver, roof at its highest over the front seats, then a long rear screen down to a short boot.
    const cz = [-0.98, -0.91, -0.84, -0.72, -0.6, -0.48, -0.36, -0.24, -0.12, -0.02, 0.08, 0.2, 0.28, 0.39, 0.5, 0.61, 0.72, 0.82, 0.92, 1.02, 1.12, 1.21, 1.3, 1.38, 1.46], roofline = (z: number) => base + spline([[-0.98, 0.92], [-0.12, 1.42], [0.3, 1.435], [0.66, 1.41], [1.46, 1.0]], z);
    const cabin = cz.map(z => { const top = roofline(z), sill = belt(z) - 0.012, k = Math.min(1, Math.max(0, (top - sill) / 0.5)), foot = W / 2 - 0.11 - 0.05 * Math.max(0, z - 0.6), wt = foot - 0.19 * k - 0.02; return mirror([[foot, sill], [wt + 0.02, top - 0.035], [wt - 0.05, top], [wt * 0.5, top + 0.02], [0, top + 0.026]], z); });
    this.group.add(skin(cabin, (i, j) => { const z = cz[i], col = Math.min(j, 7 - j); if (col === 0) return z >= -0.84 && z < 1.12 && z !== 0.2 ? 1 : 0; if (col === 1) return 0; return z < -0.12 || (z >= 0.72 && z < 1.46) ? 1 : 0; }, [body, glass]));
    // The windscreen's own surface, for the wipers and the rain on it: x metres right of the middle, up metres from its foot.
    { const z0 = -0.965, z1 = -0.15, tall = Math.hypot(z1 - z0, roofline(z1) - roofline(z0)), zAt = (up: number) => z0 + ((z1 - z0) * up) / tall, half = (up: number) => { const z = zAt(up), top = roofline(z), k = Math.min(1, Math.max(0, (top - belt(z) + 0.012) / 0.5)); return W / 2 - 0.11 - 0.19 * k - 0.02; };
      this.wipers = new Wipers((x, up) => { const wt = half(up), a = Math.min(1, Math.abs(x) / wt), rise = a < 0.5 ? 0.026 - 0.012 * a : 0.02 - ((a - 0.5) / 0.5) * 0.034; return new THREE.Vector3(x, roofline(zAt(up)) + rise + 0.006, zAt(up)); }, tall, up => half(up) - 0.07); this.group.add(this.wipers.group); }
    // The cabin from inside, for the driver's-seat view: trimmed A, B and C pillars and a roof lining, a little inside the outer skin, open where the glass is.
    const inner = cz.map(z => { const top = roofline(z), sill = belt(z) - 0.012, k = Math.min(1, Math.max(0, (top - sill) / 0.5)), foot = W / 2 - 0.11 - 0.05 * Math.max(0, z - 0.6) - 0.035, wt = foot - 0.19 * k - 0.02;
      return mirror([[foot, sill - 0.01], [wt + 0.015, top - 0.06], [wt - 0.06, top - 0.03], [wt * 0.5, top - 0.012], [0, top - 0.008]], z); });
    const pillarTrim = matt({ color: 0x3a3b3f, side: THREE.DoubleSide }), roofLining = matt({ color: 0xc4c0b8, side: THREE.DoubleSide }), open = new THREE.MeshBasicMaterial({ visible: false });
    const shell = skin(inner, (i, j) => { const z = cz[i], col = Math.min(j, 7 - j), glassAt = z < -0.12 || (z >= 0.72 && z < 1.46); if (col === 0) return z >= -0.84 && z < 1.12 && z !== 0.2 ? 2 : 0; if (col === 1) return z < -0.12 || z >= 0.72 ? 0 : 1; return glassAt ? 2 : 1; }, [pillarTrim, roofLining, open]);
    shell.castShadow = false;

    const box = (w: number, hh: number, d: number, x: number, y: number, z: number, mat: THREE.Material, yaw = 0, roll = 0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, hh, d), mat); m.position.set(x, base + y, z); m.rotation.set(0, yaw, roll); this.group.add(m); return m; };
/** A part inside the body, cut into small faces so it crushes with the skin round it; `deep` parts give more than the skin, so they never come through. */
    const inside0 = (w: number, hh: number, d: number, x: number, y: number, z: number, mat: THREE.Material) => { const g = new THREE.BufferGeometry().copy(new THREE.BoxGeometry(w, hh, d, 6, 2, Math.max(2, Math.round(d / 0.16))) as THREE.BufferGeometry).translate(x, base + y, z), o = new THREE.Mesh(g, mat); o.userData.deep = o.userData.keep = true; this.group.add(o); return o; };
    const pan = new THREE.MeshStandardMaterial({ color: 0x2a2c30, roughness: 0.8 }); inside0(1.1, 0.22, L - 0.5, 0, 0.4, 0, dark); inside0(W - 0.24, 0.04, L - 0.6, 0, 0.27, 0, pan); box(1.2, 0.03, 0.2, 0, 0.235, -h + 0.08, dark); // underbody and the black lip under the nose
    // Underneath, seen when the car is on its side or roof: sills, engine sump and gearbox, suspension arms and springs, the fuel tank, and the exhaust from the engine to its box at the back.
    const metal = new THREE.MeshStandardMaterial({ color: 0x6d737a, metalness: 0.7, roughness: 0.5 }), rust = new THREE.MeshStandardMaterial({ color: 0x6a5648, metalness: 0.5, roughness: 0.7 }), under = (g: THREE.BufferGeometry, mat: THREE.Material) => { const o = new THREE.Mesh(g.translate(0, base, 0), mat); o.userData.deep = o.userData.keep = true; this.group.add(o); };
    under(tube([station(0, 0.2, -wb - 0.25, 0.22, 0.07), station(0.02, 0.18, -wb + 0.15, 0.2, 0.08), station(0.05, 0.2, -wb + 0.65, 0.09, 0.06)], 12, 2, 4, 0.3), metal);
    under(tube([station(0.1, 0.19, -wb + 0.2, 0.03), station(0.16, 0.16, -0.4, 0.03), station(0.16, 0.16, 0.6, 0.03), station(0.24, 0.19, wb - 0.35, 0.03), station(0.3, 0.27, wb, 0.03), station(0.42, 0.22, wb + 0.4, 0.03)], 10, 4), rust); under(tube([station(0.42, 0.23, wb + 0.36, 0.09, 0.07), station(0.42, 0.23, h - 0.42, 0.09, 0.07)], 12, 1, 3, 0.4), metal); under(tube([station(0.46, 0.24, h - 0.4, 0.028), station(0.5, 0.24, h - 0.14, 0.03)], 10, 1, 2, 0.1), metal);
    under(tube([station(-0.12, 0.2, wb - 0.75, 0.38, 0.06), station(-0.12, 0.2, wb - 0.35, 0.36, 0.06)], 12, 1, 4, 0.3), dark);
    for (const sd of [-1, 1]) { for (const z of [-wb, wb]) { under(tube([station(sd * 0.25, 0.24, z + 0.16, 0.022), station(sd * 0.62, 0.25, z, 0.026), station(sd * 0.25, 0.24, z - 0.16, 0.022)], 8, 2), metal); const coil = Array.from({ length: 40 }, (_, k) => new THREE.Vector3(sd * 0.6 + Math.cos(k * 0.95) * 0.055, 0.3 + k * 0.0058, z + Math.sin(k * 0.95) * 0.055)); under(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(coil), 80, 0.008, 5), rust); } under(tube([station(sd * 0.82, 0.2, -wb + 0.45, 0.05, 0.05), station(sd * 0.82, 0.2, wb - 0.45, 0.05, 0.05)], 8, 6, 5, 0.2), dark); }

    { const z = 0.79, d = 0.03, hi = box(0.36, 0.024, 0.03, 0, roofline(z) - base + 0.036, z, this.tail); hi.rotation.x = -Math.atan2(roofline(z + d) - roofline(z - d), 2 * d); hi.userData.keep = true; } // the high brake light at the top of the rear window
    for (const z of [-wb, wb]) inside0(1.12, 0.16, R * 2 - 0.04, 0, 0.58, z, dark); // wheel wells, so the far side doesn't show through the arches

    // Front: slim headlamps that start beside a thin upper grille and sweep up and back round the corners, a light bar along their top edge,
    // a wide trapezoid lower grille, and black C-shaped intakes in the lower corners. No badge.
    const lampMid = (s: number) => base + curve([[0, 0.655], [0.6, 0.69], [1, 0.725]], s), lampThick = (s: number) => curve([[0, 0.045], [0.32, 0.105], [0.62, 0.095], [0.88, 0.045], [1, 0.01]], s);
    const lowWidth = (yy: number) => 0.6 - ((yy - base - 0.27) / 0.23) * 0.17;
    patch((u, v) => ({ x: (u - 0.5) * 0.7, y: lampMid(0) + (v - 0.5) * 0.05 }), true, trim, 1, 0.008); // upper grille between the lamps
    patch((u, v) => ({ x: (u - 0.5) * 0.74, y: lampMid(0) + 0.02 + v * 0.012 }), true, chrome, 1, 0.011); // chrome bar along its top
    patch((u, v) => { const yy = base + 0.27 + v * 0.23; return { x: (u * 2 - 1) * lowWidth(yy), y: yy }; }, true, trim, 1, 0.008, 18, 4); // lower grille
    for (const y of [0.31, 0.355, 0.4, 0.445]) patch((u, v) => { const yy = base + y + v * 0.014; return { x: (u * 2 - 1) * (lowWidth(yy) - 0.03), y: yy }; }, true, mesh, 1, 0.011);
    box(0.5, 0.115, 0.02, 0, 0.385, faceZ(true, 0, base + 0.385) - 0.02, new THREE.MeshStandardMaterial({ map: plate(number), roughness: 0.5 })); // front number plate on the lower grille
    // Back: long tail lamps that wrap round onto the wings, joined across the boot lid by a chrome strip, the plate below it, and a black strip and reflectors low on the bumper.
    const tailMid = (s: number) => base + curve([[0, 0.878], [0.6, 0.872], [1, 0.888]], s), tailThick = (s: number) => curve([[0, 0.06], [0.3, 0.076], [0.62, 0.1], [0.86, 0.06], [1, 0.014]], s);
    patch((u, v) => ({ x: (u - 0.5) * 0.62, y: tailMid(0) + (v - 0.5) * 0.02 }), false, chrome, 1, 0.011);
    box(0.58, 0.15, 0.02, 0, 0.74, faceZ(false, 0, base + 0.74) + 0.002, dark); box(0.5, 0.115, 0.02, 0, 0.74, faceZ(false, 0, base + 0.74) + 0.012, new THREE.MeshStandardMaterial({ map: plate(number), roughness: 0.5 }));
    patch((u, v) => ({ x: (u - 0.5) * 1.2, y: base + 0.36 + v * 0.06 }), false, trim, 1, 0.008);
    for (const x of [-1, 1]) {
      const amber = this.amber[x < 0 ? 0 : 1];
      band(true, 0.33, 0.7, 0.3, lampMid, s => lampThick(s) + 0.02, trim, x, 0.008); band(true, 0.33, 0.7, 0.3, lampMid, lampThick, reflector, x, 0.012, 0.02, 0.98);
      band(true, 0.33, 0.7, 0.3, s => lampMid(s) + lampThick(s) / 2 - 0.01, () => 0.012, this.head, x, 0.015, 0.06, 0.92); // light bar
      band(true, 0.33, 0.7, 0.3, s => lampMid(s) - 0.006, () => 0.04, this.head, x, 0.016, 0.3, 0.44); // projector
      band(true, 0.33, 0.7, 0.3, s => lampMid(s) - lampThick(s) / 2 + 0.01, () => 0.012, amber, x, 0.016, 0.5, 0.82); // indicator
      band(true, 0.5, 0.72, 0.12, () => base + 0.41, s => curve([[0, 0.14], [0.5, 0.22], [1, 0.13]], s), trim, x, 0.008, 0, 1, 0.65); // corner intake
      band(false, 0.31, 0.72, 0.3, tailMid, s => tailThick(s) + 0.016, trim, x, 0.008); band(false, 0.31, 0.72, 0.3, tailMid, tailThick, redGlass, x, 0.012, 0.01, 0.99);
      band(false, 0.31, 0.72, 0.3, s => tailMid(s) + tailThick(s) / 2 - 0.01, () => 0.014, this.tail, x, 0.016, 0.04, 0.95); // lit strip along the top
      band(false, 0.31, 0.72, 0.3, tailMid, s => tailThick(s) - 0.02, this.tail, x, 0.016, 0.52, 0.78); // lit block round the corner
      band(false, 0.31, 0.72, 0.3, s => tailMid(s) - tailThick(s) / 2 + 0.013, () => 0.016, amber, x, 0.016, 0.22, 0.46); // indicator
      band(false, 0.31, 0.72, 0.3, s => tailMid(s) - tailThick(s) / 2 + 0.013, () => 0.016, this.white, x, 0.016, 0.03, 0.2); // reversing lamp
      band(false, 0.58, 0.68, 0.01, () => base + 0.44, () => 0.03, catseye, x, 0.01, 0, 1, 0.99); // reflector
this.sideMirror(x, base, W, body, trim, dark, amber);
      box(0.03, 0.05, 1.7, x * (W / 2 - 0.02), 0.2, 0, dark); for (const z of [0.12, 1.0]) box(0.03, 0.022, 0.17, x * (W / 2 - 0.018), 0.82, z, body); for (const z of [-0.86, 0.2, 1.08]) box(0.012, 0.5, 0.012, x * (W / 2 - 0.022), 0.57, z, dark); // handles and door gaps
    }
    // Wheels: a tyre with rounded shoulders and tread grooves, a rim with a lip, five pairs of tapered spokes, a brake disc and a centre cap.
    const r = spec.wheelRadius, bead = r * 0.69, rubberRing = roundTyre(r, 0.23, bead, 40), groove = turned([[r + 0.0012, -0.004], [r + 0.0012, 0.004]], 40, 1), barrel = turned([[bead * 0.97, -0.1], [bead * 0.88, 0], [bead * 0.95, 0.08]], 36, 1), lip = turned([[bead * 0.93, 0.07], [bead * 0.95, 0.1], [bead * 1.03, 0.104]], 40, 1), back = turned([[bead * 0.9, 0], [0.01, 0]], 28, 1);
    const disc = turned([[r * 0.18, 0.02], [r * 0.53, 0.02], [r * 0.53, 0.0]], 32, 1), hub = turned([[r * 0.19, 0.055], [r * 0.185, 0.088], [r * 0.11, 0.095], [0.002, 0.097]], 24, 1), nut = new THREE.CylinderGeometry(0.009, 0.009, 0.012, 6).rotateZ(Math.PI / 2);
    const spoke = (k: number) => { const mid = (Math.floor(k / 2) / 5) * Math.PI * 2, sg = k % 2 ? 1 : -1, on = (a: number, q: number, x: number, w: number, t: number) => station(x, Math.sin(a) * q, Math.cos(a) * q, t, w); return tube([on(mid + sg * 0.12, r * 0.13, 0.07, 0.022, 0.018), on(mid + sg * 0.13, r * 0.4, 0.083, 0.017, 0.015), on(mid + sg * 0.17, bead * 0.97, 0.09, 0.02, 0.013)], 8, 3, 3, 0); };
    const spokes = Array.from({ length: 10 }, (_, k) => spoke(k)), inside = new THREE.MeshStandardMaterial({ color: 0x24262a, metalness: 0.6, roughness: 0.5, side: THREE.DoubleSide }), steel = new THREE.MeshStandardMaterial({ color: 0x5c6066, metalness: 0.8, roughness: 0.45, side: THREE.DoubleSide }), black = new THREE.MeshStandardMaterial({ color: 0x0c0d0f, roughness: 0.9, side: THREE.DoubleSide }); rim.side = THREE.DoubleSide;
    for (let i = 0; i < 4; i++) {
      const steer = new THREE.Group(), roll = new THREE.Group(), face = new THREE.Group(); face.rotation.y = i % 2 ? 0 : Math.PI; roll.add(face); steer.add(roll); const put = (g: THREE.BufferGeometry, m: THREE.Material, x = 0) => { const o = new THREE.Mesh(g, m); o.position.x = x; face.add(o); return o; };
      put(rubberRing, rubber).castShadow = true; for (const x of [-0.045, 0, 0.045]) put(groove, black, x); put(barrel, inside); put(lip, rim); put(back, black); put(disc, steel); put(hub, rim); for (const g of spokes) put(g, rim);
      for (let k = 0; k < 5; k++) { const a = ((k + 0.5) / 5) * Math.PI * 2, o = put(nut, steel, 0.09); o.position.y = Math.sin(a) * r * 0.145; o.position.z = Math.cos(a) * r * 0.145; }
      this.group.add(steer); this.wheels.push(steer);
    }
    // Soft contact shadow, so the car sits on the road even with shadows turned off.
    const blob = new THREE.Mesh(new THREE.PlaneGeometry(W + 0.9, L + 0.9).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: contact(), transparent: true, depthWrite: false, color: 0x000000, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); blob.position.y = base + 0.035; blob.renderOrder = 1; this.group.add(blob);
    this.beam.position.set(0, base + 0.7, -h + 0.1); this.beam.target.position.set(0, base - 0.4, -h - 22); this.beam.visible = false; this.group.add(this.beam, this.beam.target);
    this.interior = new Interior(spec); this.interior.shell = shell; this.interior.group.add(shell); this.group.add(this.interior.group);
    // Cut the bumpers free of the body, below the lamps, so a hard knock can tear them off. Behind each is a steel beam in a dark hollow.
    for (const end of [-1, 1] as const) {
      const zc = end * (h - 0.4), yc = base + (end < 0 ? 0.6 : 0.63), parts: THREE.Mesh[] = [], beyond = (z: number) => (end < 0 ? z < zc : z > zc);
      for (const o of [...this.group.children]) { if (!(o instanceof THREE.Mesh) || o === blob || o.userData.keep) continue; o.geometry.computeBoundingBox(); const b = o.geometry.boundingBox!, mid = b.getCenter(new THREE.Vector3()).add(o.position);
        const painted = o.material === body || (Array.isArray(o.material) && o.material[0] === body && b.max.y < base + 1.1);
        if (painted && o.position.lengthSq() === 0) { if (!(beyond(b.min.z) || beyond(b.max.z)) || b.min.y > yc) continue; const { bumper, rest } = cutBumper(o.geometry, end, zc, yc); if (!bumper.attributes.position.count) continue;
          const mats = [o.material].flat(); this.group.remove(o); rest.forEach((g, k) => { if (!g.attributes.position.count) return; const m = new THREE.Mesh(g, mats[k]); m.castShadow = true; this.group.add(m); }); const m = new THREE.Mesh(bumper, body); m.castShadow = true; this.group.add(m); parts.push(m); }
        else if (beyond(mid.z) && mid.y < yc) parts.push(o); }
      const steel = new THREE.MeshStandardMaterial({ color: 0x7d838a, metalness: 0.7, roughness: 0.5 }), behind = [box(W * 0.76, 0.1, 0.06, 0, 0.47, end * (h - 0.13), steel), box(W * 0.84, 0.36, 0.02, 0, 0.42, end * (h - 0.36), dark), ...[-1, 1].map(s => box(0.08, 0.09, 0.16, s * 0.48, 0.47, end * (h - 0.2), steel))];
      for (const m of behind) m.visible = false; this.bumpers.push({ parts, behind, off: false });
    }
    // Remember the shapes a dent can change: skinned panels are in the car's own axes; boxes, lamps and pipes move as a whole.
    for (const o of this.group.children) { if (!(o instanceof THREE.Mesh) || o === blob) continue; const p = o.geometry.attributes.position as THREE.BufferAttribute;
      if (o.position.lengthSq() === 0 && !(o.geometry instanceof THREE.BoxGeometry)) { o.geometry = o.geometry.clone(); const g = o.geometry; this.panels.push({ g, first: Float32Array.from((g.attributes.position as THREE.BufferAttribute).array), push: new Float32Array(p.count * 3), deep: !!o.userData.deep }); }
      else this.bits.push({ m: o, first: o.position.clone(), push: new THREE.Vector3() }); }
    this.size = { h, w: W / 2, top: base + 0.62 };
    // Added after the dents' list, so they never bend. The glare is hidden behind the body from the back, as a real lamp would be.
    const add = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }, glare = new THREE.SpriteMaterial({ ...add, map: pool('rgba(255,255,250,1)', 'rgba(255,250,235,0)'), toneMapped: false });
    for (const x of [-0.62, 0.62]) { const s = new THREE.Sprite(glare); s.position.set(x, base + 0.69, -h - 0.04); s.renderOrder = 3; this.high.add(s); }
    const road = new THREE.Mesh(new THREE.PlaneGeometry(7, 26).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ ...add, map: pool('rgba(255,240,212,.5)', 'rgba(255,240,212,0)'), polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); road.position.set(0, base + 0.06, -h - 12.5); road.renderOrder = 1;
    this.high.add(road); this.high.visible = false; this.group.add(this.high);
  }

  /**
   * A door mirror, as on the Corolla Altis: a rounded shell in the body colour with a black underside, standing off the door on a black
   * foot, an indicator strip round its outer front edge and the glass facing back. Mirror to mirror the car is 2.09 m wide, like the real one.
   */
  private sideMirror(x: number, base: number, W: number, body: THREE.Material, trim: THREE.Material, dark: THREE.Material, amber: THREE.Material) {
    const before = this.group.children.length; const half = [0.115, 0.078, 0.085], at = [x * (1.045 - half[0]), base + 1.015, -0.8] as const, out = x > 0 ? Math.PI : 1.5 * Math.PI;
    /** Part of the shell: a squared-off ball, cut flat at the back where the glass sits, lower towards the door. k makes it a little larger, to lie on top. */
    const shell = (theta0: number, theta1: number, phi0: number, phi1: number, mat: THREE.Material, k = 1) => {
      const g = new THREE.SphereGeometry(1, 28, 14, phi0, phi1, theta0 * Math.PI, (theta1 - theta0) * Math.PI), p = g.attributes.position as THREE.BufferAttribute, soft = (v: number) => Math.sign(v) * Math.abs(v) ** 0.62;
      for (let i = 0; i < p.count; i++) { const u = soft(p.getX(i)), v = soft(p.getY(i)), w = p.getZ(i), narrow = 1 - 0.16 * (1 - u * x) / 2; p.setXYZ(i, u * half[0] * k, v * half[1] * narrow * k, Math.min(0.035, w * half[2] * (1 - 0.12 * v) * k) + 0.02 * (1 - u * x) / 2); }
      g.computeVertexNormals(); const m = new THREE.Mesh(g, mat); m.position.set(...at); m.castShadow = true; this.group.add(m); return m;
    };
    shell(0, 0.6, 0, Math.PI * 2, body); shell(0.6, 1, 0, Math.PI * 2, trim); shell(0.535, 0.585, out, Math.PI / 2, amber, 1.025);
    const pane = new THREE.CircleGeometry(1, 32), q = pane.attributes.position as THREE.BufferAttribute; for (let i = 0; i < q.count; i++) q.setXY(i, Math.sign(q.getX(i)) * Math.abs(q.getX(i)) ** 0.62 * half[0] * 0.8, Math.sign(q.getY(i)) * Math.abs(q.getY(i)) ** 0.62 * half[1] * 0.74);
    const glass = new THREE.Mesh(pane, new THREE.MeshBasicMaterial({ color: 0x5a6670 })); glass.position.set(at[0] + x * 0.002, at[1], at[2] + 0.052); this.group.add(glass);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.028, 0.07), dark); foot.position.set(x * (W / 2 - 0.03), base + 0.945, at[2] + 0.005); foot.rotation.z = x * 0.18; this.group.add(foot);
    const parts = this.group.children.slice(before) as THREE.Mesh[]; for (const o of parts) o.userData.keep = true; this.mirrors.push({ parts, glass, at: new THREE.Vector3(at[0], at[1], at[2]), off: false });
  }

  /**
   * Pushes the body in round a point, in the car's own axes; nothing moves more than a hand's width from where it was built. A knock to the
   * nose or the tail also crushes that end's crumple zone as a whole: the last metre shortens, most on the side that was hit, the bonnet or
   * boot lid folds up in the middle, and the wings ripple. A crushed end goes in by up to half a metre.
   */
  dent(at: { x: number; y: number; z: number }, dir: { x: number; y: number; z: number }, depth: number, reach = 0.75) {
    const most = 0.24, near = (x: number, y: number, z: number) => { const d = Math.hypot(x - at.x, (y - at.y) * 1.4, z - at.z); return d < reach ? (1 - d / reach) ** 2 : 0; };
    const { h, w: half } = this.size;
    if (Math.abs(dir.z) > 0.55 && Math.abs(at.z) > h * 0.55) { const k = at.z < 0 ? 0 : 1, lean = Math.max(-1, Math.min(1, at.x / half)); this.crush[k] = Math.min(0.5, this.crush[k] + depth * 2.2 * Math.abs(dir.z)); this.lean[k] = this.lean[k] * 0.6 + lean * 0.4; }
    for (const p of this.panels) { const pos = p.g.attributes.position as THREE.BufferAttribute, a = pos.array as Float32Array;
      const more = p.deep ? 1.5 : 1, lim = most * more; for (let i = 0; i < pos.count; i++) { const k = i * 3, w = near(p.first[k], p.first[k + 1], p.first[k + 2]) * more;
        if (w) for (const [j, d] of [[0, dir.x], [1, dir.y], [2, dir.z]] as const) p.push[k + j] = Math.max(-lim, Math.min(lim, p.push[k + j] + d * depth * w));
        const c = this.crumple(p.first[k], p.first[k + 1], p.first[k + 2]); if (p.deep) { c[2] *= 1.12; c[1] = Math.min(0, c[1]) * 1.2; } a[k] = p.first[k] + p.push[k] + c[0]; a[k + 1] = p.first[k + 1] + p.push[k + 1] + c[1]; a[k + 2] = p.first[k + 2] + p.push[k + 2] + c[2]; }
      pos.needsUpdate = true; p.g.computeVertexNormals(); }
    for (const b of this.bits) { const w = near(b.first.x, b.first.y, b.first.z), q = b.push; if (w) q.set(Math.max(-most, Math.min(most, q.x + dir.x * depth * w)), 0, Math.max(-most, Math.min(most, q.z + dir.z * depth * w)));
      const c = this.crumple(b.first.x, b.first.y, b.first.z); b.m.position.set(b.first.x + q.x + c[0], b.first.y + c[1] * 0.5, b.first.z + q.z + c[2]); }
  }
  /** How far the nose and the tail are crushed in (metres), and which side took more of each (-1 left to 1 right). */
  get ends() { return { crush: this.crush as readonly number[], lean: this.lean as readonly number[] }; }
  /** Where the crumple zones move a point of the body built at (x, y, z). */
  private crumple(x: number, y: number, z: number): [number, number, number] {
    const { h, w: half, top } = this.size, out: [number, number, number] = [0, 0, 0], zone = 1.05;
    for (const k of [0, 1]) { const c = this.crush[k]; if (!c) continue; const d = k ? h - z : z + h; if (d >= zone) continue;
      const t = d / zone, side = Math.max(0.35, Math.min(1.65, 1 + this.lean[k] * (x / half) * 0.65)), w = (1 - t) ** 1.3 * side, dir = k ? -1 : 1;
      out[2] += dir * c * w; // the end shortens
      const across = 1 - Math.min(1, (x / half) ** 2);
      if (y > top) out[1] += c * 0.42 * Math.sin(Math.PI * Math.min(1, t * 1.15)) * across * side; // bonnet or boot lid folds up
      out[0] += -Math.sign(x) * c * 0.1 * w + Math.sign(x) * c * 0.05 * Math.sin(t * 19) * (1 - t) * (1 - across); // wings pinch in and ripple
      out[1] -= y <= top ? c * 0.08 * w * (1 - across) : 0; }
    return out;
  }
  /**
   * Tears a bumper off (0 front, 1 back), as dented as it is now. Returns the loose piece, centred on its own middle, with that middle in the
   * car's own axes and its size; or null if it has already gone.
   */
  shed(k: 0 | 1): { look: THREE.Group; middle: THREE.Vector3; size: THREE.Vector3 } | null {
    const b = this.bumpers[k]; if (b.off) return null; b.off = true; const look = new THREE.Group(), box = new THREE.Box3();
    for (const m of b.parts) { const g = m.geometry.clone(); m.updateMatrix(); g.applyMatrix4(m.matrix); g.computeBoundingBox(); box.union(g.boundingBox!); const o = new THREE.Mesh(g, m.material === this.amber[0] || m.material === this.amber[1] ? this.amber[0].clone() : m.material); o.castShadow = true; look.add(o); m.visible = false; }
    for (const m of b.behind) m.visible = true; const middle = box.getCenter(new THREE.Vector3()); for (const o of look.children) (o as THREE.Mesh).geometry.translate(-middle.x, -middle.y, -middle.z);
    return { look, middle, size: box.getSize(new THREE.Vector3()) };
  }
  /** Knocks a door mirror off (0 left, 1 right). Returns the loose piece as shed() does, or null if it has already gone. */
  shedMirror(k: 0 | 1): { look: THREE.Group; middle: THREE.Vector3; size: THREE.Vector3 } | null {
    const m = this.mirrors[k]; if (m.off) return null; m.off = true; const look = new THREE.Group(); for (const o of m.parts) { const c = new THREE.Mesh(o.geometry, o === m.glass ? new THREE.MeshStandardMaterial({ color: 0x9fb2c0, metalness: 0.9, roughness: 0.1 }) : o.material === this.amber[k] ? this.amber[k].clone() : o.material); c.position.copy(o.position).sub(m.at); c.rotation.copy(o.rotation); c.castShadow = true; look.add(c); o.visible = false; }
    return { look, middle: m.at.clone(), size: new THREE.Vector3(0.23, 0.16, 0.15) };
  }
  /** Lamps at the front or back go dark once that end is badly damaged. */
  smash(front: boolean, rear: boolean) { this.broken = [front, rear]; this.night(this.dark); }
  /** As new: every dent out and every lamp working. */
  repair() { for (const m of this.mirrors) { m.off = false; for (const o of m.parts) o.visible = true; } for (const b of this.bumpers) { b.off = false; for (const m of b.parts) m.visible = true; for (const m of b.behind) m.visible = false; } this.crush = [0, 0]; this.lean = [0, 0]; for (const b of this.bits) b.push.set(0, 0, 0); for (const p of this.panels) { (p.g.attributes.position as THREE.BufferAttribute).array.set(p.first); p.push.fill(0); p.g.attributes.position.needsUpdate = true; p.g.computeVertexNormals(); } for (const b of this.bits) b.m.position.copy(b.first); this.interior.bags.pack(); this.smash(false, false); }

  /** n: 0 by day, 1 at night. */
  night(n: number) { this.dark = n; this.beam.visible = n > 0 && !this.broken[0]; this.lamps(); }
  /** Flashes the high beams while on; broken headlamps stay dark. By day only the glare and the pool show, because switching the spotlight itself on would rebuild every shader and stutter. */
  highBeam(on: boolean) { on &&= !this.broken[0]; this.high.position.z = this.crush[0]; if (on === this.high.visible) return; this.high.visible = on; this.lamps(); }
  private lamps() { const on = this.high.visible; this.beam.intensity = this.dark * (on ? 2600 : 900); this.head.color.setScalar(this.broken[0] ? 0.15 : on ? 5 : 0.85 + this.dark * 3); }

  /** Paints the car. colour -1: its usual pearl white. finish: an index into FINISHES. */
  paint(colour: number, finish: number) { const m = this.coat; m.color.setHex(colour < 0 ? 0xf1f1ec : colour); const usual = colour < 0 && !finish; m.metalness = usual ? 0.12 : [0.2, 0.85, 0, 0.1][finish]; m.roughness = usual ? 0.3 : [0.34, 0.27, 0.92, 0.28][finish]; m.clearcoat = finish === 2 ? 0 : 1; const pearl = finish === 3 ? 1 : 0; if ((m.iridescence > 0) !== !!pearl) m.needsUpdate = true; m.iridescence = pearl; m.iridescenceIOR = 1.9; m.iridescenceThicknessRange = [180, 520]; }
  private coat!: THREE.MeshPhysicalMaterial;
  /** Another vehicle is being driven: this car's body is not drawn, but its lights and its interior still serve. */
  bare(on: boolean) { const mine = new Set<THREE.Object3D>(); this.interior.group.traverse(o => mine.add(o)); this.group.traverse(o => { if (!mine.has(o)) o.layers.set(on ? 31 : 0); }); for (const l of [this.beam]) l.layers.set(0); }
  /** From the driver's seat: the interior shows, and the dark glass goes so the road shows through the windows. */
  cockpit(on: boolean) { this.interior.group.visible = on; this.glass.visible = !on; this.under.visible = !on; }

  /** How the body leans on its springs, against the wheels: set by settle(). */
  private readonly rock = new THREE.Quaternion(); private readonly level = new THREE.Quaternion(); private nod = 0; private tip = 0; private nodV = 0; private tipV = 0;
  /**
   * Suspension you can see: the nose dives under braking and lifts under power, and the body rolls out of a bend, each on its own soft spring
   * so it settles after a bob or two. ahead and across: acceleration in m/s2 (forward, right); jolt: how much the springs just moved, in metres.
   * Turns the group; update() then holds the wheels level. Only the picture moves, never the physics.
   */
  settle(dt: number, ahead: number, across: number, jolt: number) {
    const h = Math.min(dt, 0.05), step = (x: number, v: number, to: number): [number, number] => { v += ((to - x) * 95 - v * 9) * h; return [x + v * h, v]; };
    [this.nod, this.nodV] = step(this.nod, this.nodV + jolt * 0.5, Math.max(-0.05, Math.min(0.04, ahead * 0.0042))); [this.tip, this.tipV] = step(this.tip, this.tipV, Math.max(-0.06, Math.min(0.06, across * 0.0052)));
    this.rock.setFromEuler(new THREE.Euler(this.nod, 0, this.tip)); this.level.copy(this.rock).invert(); this.group.quaternion.multiply(this.rock);
  }
  update(anchors: { x: number; y: number; z: number }[], compression: number[], steer: number, forward: number, braking: boolean, dt: number, lamps = { left: false, right: false, reverse: false }) {
    [lamps.left, lamps.right].forEach((on, i) => on ? this.amber[i].color.setRGB(2.3, 0.85, 0.04) : this.amber[i].color.setRGB(0.22, 0.1, 0.02));
    if (lamps.reverse) this.white.color.setScalar(1.9); else this.white.color.setScalar(0.32 + this.dark * 0.1);
    if (this.interior.group.visible) this.interior.update(steer);
    this.spin -= (forward * dt) / this.spec.wheelRadius;
    this.wheels.forEach((w, i) => {
      const a = anchors[i]; w.position.set(a.x * 0.985, a.y - this.spec.travel + compression[i], a.z); w.position.applyQuaternion(this.level);
      w.rotation.set(0, i < 2 ? -steer : 0, 0); w.quaternion.premultiply(this.level); w.children[0].rotation.x = this.spin;
    });
    if (this.broken[1]) this.tail.color.setRGB(0.12, 0.01, 0.01); else if (braking) this.tail.color.setRGB(1.9, 0.03, 0.05); else this.tail.color.setRGB(0.2 + this.dark * 0.8, 0.008, 0.015);
  }
}
/** A Singapore number plate: white letters on black, shrunk to fit the plate's width. */
function plate(text: string) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 116; const g = c.getContext('2d')!; g.fillStyle = '#0c0c0c'; g.fillRect(0, 0, 512, 116);
  g.fillStyle = '#f2f2f2'; g.font = '700 84px "IBM Plex Sans", Arial, sans-serif'; const wide = g.measureText?.(text)?.width ?? 0; if (wide > 476) g.font = `700 ${Math.floor((84 * 476) / wide)}px "IBM Plex Sans", Arial, sans-serif`;
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 256, 62); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function contact() {
  const c = document.createElement('canvas'); c.width = 64; c.height = 128; const g = c.getContext('2d')!; g.filter = 'blur(7px)'; g.fillStyle = 'rgba(0,0,0,.8)'; g.beginPath(); g.roundRect(13, 14, 38, 100, 10); g.fill(); return new THREE.CanvasTexture(c);
}

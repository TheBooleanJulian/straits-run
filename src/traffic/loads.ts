import * as THREE from 'three';
import { bare, box, cyl, slab, TONES, type G, type LorryBody } from './bodies.ts';
import { at, eased, egg, tube, type Station } from './round.ts';

/** What a lorry carries. zc: back of the cab; deck: top of the chassis floor. `paint` parts take the vehicle's own colour. */
export interface Loaded { grey: { g: G; hex: number }[]; paint: G[]; amber: G[]; blue: G[] }
/** Turned about the vehicle's length: [radius, z] pairs, nose to tail. */
const round = (pts: [number, number][], seg: number) => new THREE.LatheGeometry(pts.map(([r, z]) => new THREE.Vector2(r, z)), seg).rotateX(Math.PI / 2);
const RED = 0xb3222a, STEEL = 0x9aa0a4, DARK = 0x24272b, YELLOW = 0xe0a81c;

export function loadOf(b: LorryBody, zc: number, deck: number, fine: boolean): Loaded {
  const out: Loaded = { grey: [], paint: [], amber: [], blue: [] }, h = b.L / 2, W = b.W, z0 = zc + 0.15, z1 = h - 0.05, len = z1 - z0, mid = (z0 + z1) / 2, t = b.loadTone, seg = fine ? 28 : 14, R = fine ? 12 : 6;
  const put = (g: G, hex: number) => out.grey.push({ g: bare(g), hex }), B = (w: number, hh: number, d: number, x: number, y: number, z: number, hex: number, pitch = 0) => put(box(w, hh, d, x, y, z, undefined, 0, pitch), hex);
  /** A square steel section or a round pipe through points. */
  const beam = (list: Station[], hex: number, square = 6) => put(tube(list, square > 3 ? (fine ? 12 : 8) : fine ? 10 : 5, 1, square, 0.1), hex), pipe = (list: Station[], hex: number) => put(tube(list, fine ? 8 : 5, fine ? 2 : 1, 2, 0.2), hex);
  const floorOf = () => B(W, 0.14, len, 0, deck, mid, DARK);
  /** A beacon bar across the top of the cab. */
  const beacons = (kind: 'amber' | 'blue') => { const y = b.cab.H + 0.06, z = zc - b.cab.L * 0.45; B(1.3, 0.05, 0.24, 0, y - 0.03, z, TONES.black); for (const s of [-1, 1]) out[kind].push(bare(tube([at(s * 0.2, y + 0.04, z, 0.09, 0.05), at(s * 0.62, y + 0.04, z, 0.09, 0.05)].map(q => ({ ...q })), R, 1, 3, 0.3))); };

  if (b.load === 'crane' || b.load === 'flat') { floorOf(); for (const s of [-1, 1]) B(0.05, 0.42, len - (b.load === 'crane' ? 1.1 : 0), s * (W / 2 - 0.025), deck + 0.28, mid + (b.load === 'crane' ? 0.55 : 0), STEEL); B(W, 0.42, 0.05, 0, deck + 0.28, z1, STEEL); B(W, b.load === 'crane' ? 0.42 : 0.9, 0.05, 0, deck + (b.load === 'crane' ? 0.28 : 0.5), z0 + (b.load === 'crane' ? 1.1 : 0), STEEL); }
  if (b.load === 'crane') {
    // A folding loader crane behind the cab: a base bolted across the chassis with outriggers, a turning column, then two booms folded over each other and a hook.
    const z = z0 + 0.5, y = deck + 0.07; B(W - 0.1, 0.34, 0.55, 0, y + 0.12, z, DARK); for (const s of [-1, 1]) { beam([at(s * (W / 2 - 0.12), y + 0.1, z, 0.09), at(s * (W / 2 - 0.12), deck - 0.62, z, 0.07)], t); B(0.3, 0.05, 0.3, s * (W / 2 - 0.12), deck - 0.64, z, TONES.black); }
    put(new THREE.CylinderGeometry(0.27, 0.31, 0.3, seg).translate(0, y + 0.42, z), DARK); beam([at(0, y + 0.45, z, 0.2, 0.19), at(0, y + 1.45, z, 0.15, 0.15)], t); // turntable and column
    beam([at(0.02, y + 1.42, z - 0.02, 0.13, 0.13), at(0.85, y + 1.62, z - 0.06, 0.11, 0.12)], t); beam([at(0.86, y + 1.68, z + 0.16, 0.1, 0.11), at(-0.1, y + 1.62, z + 0.18, 0.09, 0.1), at(-0.95, y + 1.5, z + 0.18, 0.075, 0.085)], t); // inner and outer booms, folded across the lorry
    for (const [x, yy, zz] of [[0.02, y + 1.42, z], [0.86, y + 1.65, z + 0.05]] as const) put(cyl(0.12, 0.44, x, yy, zz + 0.04, 0, 'z', seg), DARK); // knuckles
    pipe([at(0.2, y + 0.8, z + 0.02, 0.055), at(0.62, y + 1.46, z - 0.04, 0.05)], STEEL); pipe([at(0.55, y + 1.8, z + 0.2, 0.045), at(-0.3, y + 1.76, z + 0.2, 0.04)], STEEL); // rams
    beam([at(-0.95, y + 1.5, z + 0.18, 0.055), at(-1.0, y + 1.2, z + 0.18, 0.05)], STEEL); put(new THREE.TorusGeometry(0.07, 0.02, fine ? 8 : 5, fine ? 16 : 8, Math.PI * 1.5).translate(-1.0, y + 1.08, z + 0.18), TONES.black); // hook
    if (fine) for (const x of [-0.06, 0.06]) pipe([at(x, y + 0.6, z + 0.2, 0.012), at(x + 0.1, y + 1.3, z + 0.24, 0.012), at(x + 0.6, y + 1.8, z + 0.26, 0.012)], TONES.black);
  }
  if (b.load === 'dump' || b.load === 'tipper') {
    // A steel tub: sides that lean out a little, ribs, a sloping tailgate, a canopy over the cab, and earth inside.
    const big = b.load === 'dump', top = deck + 0.1 + b.loadH, y0 = deck + 0.12; floorOf(); put(slab([[z0, y0], [z1 - 0.1, y0], [z1 + 0.05, top], [z0 - 0.06, top + 0.12]], W, 0.04), t);
    B(W - 0.24, 0.06, len - 0.3, 0, top + 0.02, mid, 0x4a3a28); put(egg(W * 0.4, 0.22, len * 0.4, 0, top, mid, fine ? 18 : 10), 0x5b4732); for (const s of [-1, 1]) B(0.1, 0.12, len + 0.05, s * (W / 2 + 0.01), top - 0.02, mid, t);
    const n = big ? 7 : 5; for (let k = 0; k <= n; k++) for (const s of [-1, 1]) B(0.07, b.loadH - 0.05, 0.11, s * (W / 2 + 0.02), y0 + b.loadH / 2, z0 + 0.12 + (k * (len - 0.24)) / n, t); if (big) { B(W - 0.1, 0.06, 0.9, 0, top + 0.16, z0 - 0.42, t); beam([at(0, y0 - 0.05, z0 + 0.3, 0.12), at(0, top - 0.1, z0 + 0.08, 0.12)], STEEL, 2); }
    for (const s of [-1, 1]) B(0.08, b.loadH * 0.9, 0.06, s * (W / 2 - 0.2), y0 + b.loadH / 2, z1 + 0.02, DARK); B(W + 0.02, 0.05, 0.05, 0, y0 + 0.1, z1 - 0.02, STEEL);
  }
  if (b.load === 'mixer') {
    // A pear-shaped drum on two pedestals: a blunt front cone at the gearbox, the widest part a third of the way back, then a long cone rising to the open mouth.
    const L = len * 0.9, r = Math.min(1.16, W / 2 - 0.06), tilt = 0.19, cy = deck + 1.42, shape: [number, number][] = [[0.02, 0], [0.34, 0.01], [0.42, 0.06], [0.74, 0.115], [0.94, 0.19], [0.995, 0.27], [1, 0.36], [0.985, 0.45], [0.9, 0.6], [0.74, 0.78], [0.58, 0.93], [0.55, 0.985], [0.5, 1], [0.44, 0.985], [0.02, 0.86]].map(([a, q]) => [a * r, (q - 0.46) * L]);
    const lay = (g: G) => g.rotateX(-tilt).translate(0, cy, mid); put(lay(round(shape, fine ? 40 : 18)), t);
    const rad = (q: number) => { for (let i = 1; i < 12; i++) { const [r0, a] = shape[i - 1], [r1, c] = shape[i]; if (q <= c && c > a) return r0 + ((r1 - r0) * (q - a)) / (c - a); } return r * 0.55; };
    if (fine) for (const turn of [0, Math.PI]) { const pts = Array.from({ length: 34 }, (_, i) => { const q = (0.13 + 0.8 * (i / 33) - 0.46) * L, a = turn + i * 0.27, rr = rad(q) + 0.008; return new THREE.Vector3(Math.cos(a) * rr, Math.sin(a) * rr, q); }); put(lay(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 60, 0.022, 4)), 0xb8bcc0); } // the weld lines of the mixing blades
    for (const [q, w] of [[0.2, 0.05], [0.7, 0.07]]) { const z = (q - 0.46) * L; put(lay(round([[rad(z) - 0.02, z - w], [rad(z) + 0.035, z - w], [rad(z + w) + 0.035, z + w], [rad(z + w) - 0.02, z + w]], seg)), RED); }
    B(1.0, 0.95, 0.4, 0, deck + 0.45, z0 + 0.24, DARK); for (const s of [-1, 1]) { beam([at(s * 0.85, deck, z1 - 0.95, 0.09), at(s * 0.55, deck + 1.2, z1 - 0.8, 0.08)], DARK); B(0.2, 0.2, len, s * 0.45, deck - 0.02, mid, DARK); B(0.42, 0.05, 1.5, s * (W / 2 - 0.22), deck - 0.05, z1 - 1.9, TONES.black); }
    const my = cy + Math.sin(tilt) * 0.54 * L, mz = mid + Math.cos(tilt) * 0.54 * L; put(new THREE.CylinderGeometry(0.48, 0.24, 0.55, seg, 1, true).translate(0, my + 0.42, mz - 0.1), STEEL); for (const s of [-1, 1]) pipe([at(s * 0.7, deck, mz - 0.2, 0.035), at(s * 0.52, my + 0.35, mz - 0.1, 0.03)], DARK); // hopper
    put(eased(slab([[mz - 0.15, my - 0.55], [mz + 0.1, my - 0.5], [mz + 0.28, deck - 0.2], [mz + 0.12, deck - 0.25]], 0.42, 0.03)), STEEL); put(cyl(0.24, 0.95, 0.0, deck + 1.05, z0 + 0.02, 0, 'x', seg), 0xe7e7e2); // chute and water tank
    if (fine) for (let k = 0; k < 6; k++) B(0.36, 0.025, 0.03, -W / 2 + 0.24, deck + 0.15 + k * 0.28, z1 - 0.35, STEEL); for (const s of [-1, 1]) pipe([at(-W / 2 + 0.24 + s * 0.18, deck - 0.1, z1 - 0.35, 0.018), at(-W / 2 + 0.24 + s * 0.18, deck + 1.7, z1 - 0.35, 0.018)], STEEL);
  }
  if (b.load === 'refuse') {
    // A rear-loading compactor: a smooth body, a rounded tailgate that hangs over the back, and a hopper.
    const top = deck + b.loadH; out.paint.push(eased(slab([[z0, deck], [z1 - 1.5, deck], [z1 - 1.3, top], [z0 + 0.25, top], [z0, top - 0.25]], W, 0.08))); put(eased(slab([[z1 - 1.42, deck - 0.2], [z1 - 0.25, deck - 0.25], [z1, deck + 0.35], [z1 - 0.12, deck + 1.1], [z1 - 0.65, top + 0.02], [z1 - 1.28, top + 0.04]], W, 0.08)), t);
    B(W - 0.3, 0.75, 0.05, 0, deck + 0.42, z1 - 0.04, TONES.black); for (const s of [-1, 1]) { pipe([at(s * (W / 2 + 0.03), top - 0.15, z1 - 1.5, 0.04), at(s * (W / 2 + 0.03), deck + 0.7, z1 - 0.55, 0.04)], STEEL); B(0.35, 0.04, 0.3, s * (W / 2 - 0.2), deck - 0.3, z1 - 0.12, TONES.black); } for (let k = 1; k < 5; k++) for (const s of [-1, 1]) B(0.04, b.loadH - 0.3, 0.09, s * (W / 2 + 0.01), deck + b.loadH / 2, z0 + 0.2 + k * (len - 1.9) / 5, t); beacons('amber');
  }
  if (b.load === 'tanker') {
    // A fuel tanker: an oval steel barrel with domed ends, a walkway and hatches along the top, a ladder and hoses.
    const rr = b.loadH / 2, y = deck + 0.12 + rr; put(tube([at(0, y, z0 + 0.22, W / 2 - 0.05, rr), at(0, y, mid, W / 2 - 0.02, rr), at(0, y, z1 - 0.22, W / 2 - 0.05, rr)], fine ? 28 : 14, 2, 2.3, 0.22), t); for (const q of [0.25, 0.5, 0.75]) put(tube([at(0, y, z0 + len * q - 0.03, W / 2, rr + 0.02), at(0, y, z0 + len * q + 0.03, W / 2, rr + 0.02)], fine ? 28 : 14, 1, 2.3, 0), STEEL);
    B(0.6, 0.05, len - 1.0, 0, y + rr + 0.05, mid, DARK); for (const q of [0.2, 0.45, 0.7]) put(new THREE.CylinderGeometry(0.22, 0.24, 0.14, seg).translate(0, y + rr + 0.1, z0 + len * q), STEEL); for (const s of [-1, 1]) { B(0.12, 0.3, len, s * 0.5, deck - 0.02, mid, DARK); B(0.4, 0.4, 1.0, s * (W / 2 - 0.2), deck - 0.35, mid + 0.6, STEEL); pipe([at(s * 0.18, deck, z1 + 0.02, 0.02), at(s * 0.18, y + rr + 0.05, z1 - 0.02, 0.02)], STEEL); }
    if (fine) for (let k = 0; k < 7; k++) B(0.36, 0.025, 0.03, 0, deck + 0.15 + k * 0.28, z1 + 0.01, STEEL); B(0.55, 0.3, 0.02, 0.75, deck - 0.12, z1 + 0.04, 0xe87a1c); beacons('amber');
  }
  if (b.load === 'fire') {
    // A fire engine: a crew cab in front, roller-shuttered lockers, a ladder on the roof and blue beacons.
    const top = deck + b.loadH; out.paint.push(eased(slab([[z0 - 0.12, deck - 0.45], [z1, deck - 0.45], [z1, top], [z0 - 0.12, top]], W, 0.06))); for (const s of [-1, 1]) { B(0.02, 0.6, 0.85, s * (W / 2 + 0.004), top - 0.5, z0 + 0.45, TONES.glass); for (let k = 0; k < 3; k++) { const z = z0 + 1.55 + (k * (len - 1.6)) / 3; B(0.02, b.loadH + 0.05, (len - 1.6) / 3 - 0.14, s * (W / 2 + 0.004), top - b.loadH / 2 - 0.12, z + 0.25, 0xc3c8cc); if (fine) for (let q = 0; q < 9; q++) B(0.03, 0.012, (len - 1.6) / 3 - 0.16, s * (W / 2 + 0.006), deck - 0.05 + q * 0.18, z + 0.25, 0x8a9096); } B(0.016, 0.16, len + 0.1, s * (W / 2 + 0.003), deck - 0.3, mid, 0xf2e24a); }
    for (const s of [-1, 1]) beam([at(s * 0.28 + 0.4, top + 0.2, z0 + 0.4, 0.03, 0.05), at(s * 0.28 + 0.4, top + 0.28, z1 - 0.1, 0.03, 0.05)], STEEL); for (let k = 0; k < (fine ? 14 : 6); k++) B(0.56, 0.03, 0.035, 0.4, top + 0.21 + (k / (fine ? 14 : 6)) * 0.07, z0 + 0.5 + (k * (len - 0.7)) / (fine ? 14 : 6), STEEL); B(0.7, 0.2, len * 0.5, -0.55, top + 0.12, mid, DARK); B(W - 0.5, 1.2, 0.03, 0, deck + 0.35, z1 + 0.01, 0xc3c8cc); beacons('blue');
  }
  if (b.load === 'tow') {
    // A recovery lorry: a flat bed sloping to the back, a headboard with beacons, a winch and rails, sometimes carrying nothing.
    const g = slab([[z0, deck], [z1 + 0.05, deck - 0.12], [z1 + 0.05, deck - 0.02], [z0, deck + 0.14]], W, 0.02); put(g, STEEL); for (const s of [-1, 1]) { beam([at(s * (W / 2 - 0.04), deck + 0.2, z0, 0.04, 0.07), at(s * (W / 2 - 0.04), deck + 0.06, z1, 0.04, 0.07)], t); beam([at(s * (W / 2 - 0.2), deck + 0.1, z0 + 0.08, 0.05), at(s * (W / 2 - 0.2), deck + 1.25, z0 + 0.08, 0.05)], t); }
    beam([at(-W / 2 + 0.15, deck + 1.25, z0 + 0.08, 0.05), at(W / 2 - 0.15, deck + 1.25, z0 + 0.08, 0.05)], t); B(W - 0.5, 0.6, 0.03, 0, deck + 0.8, z0 + 0.08, DARK); put(cyl(0.16, 0.6, 0, deck + 0.34, z0 + 0.35, 0, 'x', seg), DARK); pipe([at(0, deck + 0.36, z0 + 0.5, 0.012), at(0, deck + 0.08, z1 - 0.3, 0.012)], TONES.black); for (const s of [-1, 1]) B(0.5, 0.05, 0.55, s * 0.6, deck - 0.1, z1 - 0.1, YELLOW, 0.22); beacons('amber');
  }
  if (b.load === 'bucket') {
    // A lorry with a work platform: a turntable behind the cab, two booms folded back along the bed, and a basket at the end.
    floorOf(); const y = deck + 0.07, z = z0 + 0.6; for (const s of [-1, 1]) { B(0.45, 0.5, len - 1.4, s * (W / 2 - 0.23), y + 0.25, mid + 0.65, 0xe8e8e4); for (const q of [z0 + 0.35, z1 - 0.35]) beam([at(s * (W / 2 - 0.1), y, q, 0.07), at(s * (W / 2 - 0.1), deck - 0.55, q, 0.06)], DARK); }
    put(new THREE.CylinderGeometry(0.42, 0.46, 0.35, seg).translate(0, y + 0.18, z), DARK); beam([at(0, y + 0.35, z, 0.22), at(0, y + 1.0, z, 0.17)], t); beam([at(0, y + 0.98, z, 0.13, 0.15), at(0, y + 1.05, z1 - 0.7, 0.11, 0.13)], t); beam([at(0, y + 1.32, z1 - 0.65, 0.1, 0.12), at(0, y + 1.36, z0 + 0.1, 0.085, 0.1)], t); put(cyl(0.14, 0.34, 0, y + 1.2, z1 - 0.66, 0, 'x', seg), DARK); beam([at(0, y + 1.05, z1 - 0.68, 0.08), at(0, y + 1.33, z1 - 0.66, 0.08)], DARK); pipe([at(0, y + 0.6, z + 0.1, 0.05), at(0, y + 0.95, z + 1.0, 0.045)], STEEL);
    put(eased(slab([[z0 - 0.75, y + 1.1], [z0 + 0.05, y + 1.1], [z0 + 0.05, y + 2.0], [z0 - 0.75, y + 2.0]], 0.85, 0.05)), 0xe8e8e4); B(0.88, 0.06, 0.84, 0, y + 2.0, z0 - 0.35, TONES.black); beacons('amber');
  }
  if (b.load === 'stake') {
    // A flat bed with slatted sides and a load of crates.
    floorOf(); const n = 5; for (const s of [-1, 1]) { for (let k = 0; k <= n; k++) B(0.07, b.loadH, 0.07, s * (W / 2 - 0.04), deck + b.loadH / 2, z0 + 0.05 + (k * (len - 0.1)) / n, DARK); for (let k = 0; k < 5; k++) B(0.03, b.loadH / 7, len, s * (W / 2 - 0.0), deck + 0.2 + (k * b.loadH) / 5, mid, t); }
    for (const z of [z0, z1]) for (let k = 0; k < 5; k++) B(W - 0.1, b.loadH / 7, 0.03, 0, deck + 0.2 + (k * b.loadH) / 5, z, t); for (let k = 0; k < 4; k++) for (const s of [-1, 1]) B(W / 2 - 0.2, b.loadH * (0.6 + 0.09 * ((k * 3 + (s > 0 ? 1 : 0)) % 4)), len / 4 - 0.1, s * (W / 4 - 0.04), deck + b.loadH * 0.35, z0 + (k + 0.5) * (len / 4), [0xa9793f, 0x6b7f8f, 0x9a6a38, 0x87664a][(k + (s > 0 ? 2 : 0)) % 4]);
  }
  if (b.load === 'ambulance') {
    const top = deck + b.loadH; out.paint.push(eased(slab([[z0 - 0.15, deck - 0.4], [z1, deck - 0.4], [z1, top], [z0 + 0.15, top], [z0 - 0.15, top - 0.4]], W, 0.09))); for (const s of [-1, 1]) { B(0.016, 0.34, len, s * (W / 2 + 0.003), deck + 0.25, mid, RED); B(0.02, 0.5, 0.9, s * (W / 2 + 0.004), top - 0.65, mid - 0.4, TONES.glass); B(0.02, 0.62, 0.17, s * (W / 2 + 0.008), deck + 1.05, z1 - 0.65, 0x1f8a4c); B(0.02, 0.17, 0.62, s * (W / 2 + 0.008), deck + 1.05, z1 - 0.65, 0x1f8a4c); out.blue.push(box(0.06, 0.12, 0.34, s * (W / 2 - 0.0), top - 0.16, z1 - 0.4)); }
    for (const s of [-1, 1]) B(0.6, 0.55, 0.02, s * 0.45, top - 0.62, z1 + 0.004, TONES.glass); B(0.015, b.loadH, 0.02, 0, deck + b.loadH / 2 - 0.2, z1 + 0.005, 0x0a0b0d); B(W - 0.1, 0.1, 0.3, 0, deck - 0.45, z1 + 0.1, TONES.black); beacons('blue');
  }
  // A bar across the back carries the lamps and stops a car from running underneath.
  B(W - 0.04, 0.2, 0.1, 0, b.r + 0.32, h - 0.09, DARK); for (const s of [-1, 1]) B(0.09, deck - b.r - 0.2, 0.09, s * 0.5, (deck + b.r + 0.2) / 2, h - 0.12, DARK);
  return out;
}
/** Loads built here; bodies.ts builds the plain ones. */
export const FITTED = new Set<LorryBody['load']>(['crane', 'flat', 'dump', 'tipper', 'mixer', 'refuse', 'tanker', 'fire', 'tow', 'bucket', 'stake', 'ambulance']);

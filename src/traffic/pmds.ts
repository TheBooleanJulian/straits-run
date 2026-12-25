import type { P } from '../vehicle/shape.ts';
import { bare, box, cyl, onHub, slab, sort, TONES, type G, type RiderBody, type Shape, type Tone } from './bodies.ts';
import { at, eased, egg, tube, tyre, type Station } from './round.ts';

const SHIRTS = 0x7a4a4a, POLO = 0x4f6f86, TROUSERS = 0x3a3d44, SKIN = 0xb98a68, HAIR = 0x8d8d8c, SHOE = 0x141517;

/** Personal mobility devices ridden sitting down: the four-wheeled mobility scooter with an armchair seat and a basket, and the small-wheeled e-scooter with a saddle. */
export function seatedShape(b: RiderBody, fine = false): Shape {
  const parts: { g: G; c: Tone }[] = [], R = fine ? 12 : 5, K = fine ? 3 : 1, ES = fine ? 14 : 6, chair = b.seated === 'mobility', fz = -b.wb / 2, rz = b.wb / 2, r = b.r;
  const put = (g: G | G[], c: Tone, hex?: number) => { for (const x of [g].flat()) parts.push({ g: bare(x, hex ?? (c === 'paint' || c === 'head' || c === 'tail' ? undefined : TONES[c as keyof typeof TONES])), c }); };
  const pipe = (list: Station[], c: Tone, hex?: number, square = 2, blunt = 0.7) => put(tube(list, R, K, square, blunt), c, hex), rod = (a: P, z: P, w: number, c: Tone = 'grey', hex?: number) => put(tube([at(...a, w), at(...z, w)], fine ? 8 : 4, 1, 2, 0.2), c, hex);
  const wheel = (x: number, z: number, wide: number) => { const from = parts.length; put(tyre(r, wide, r * 0.62, fine ? 24 : 12, 0.9).translate(x, r, z), 'dark', 0x161719); put(cyl(r * 0.62, wide * 0.7, x, r, z, TONES.silver, 'x', fine ? 20 : 10), 'silver'); for (const k of [0, 1]) put(box(wide * 0.76, k ? r * 0.2 : r * 1.05, k ? r * 1.05 : r * 0.2, x, r, z, TONES.dark), 'dark'); for (const p of parts.slice(from)) onHub(p.g, r, z); };
  const block = (p: [number, number][], w: number, round: number, c: Tone, x = 0, hex?: number) => put(eased(slab(p, w, round, x)), c, hex);
  let hip: P, knees: [number, number], feet: [number, number], hands: P;
  if (chair) {
    const w = b.W / 2; for (const s of [-1, 1]) { wheel(s * (w - 0.07), fz, 0.09); wheel(s * (w - 0.06), rz, 0.11); }
    // Floor, the cover over the motor, the front shield with its lamp, and bumpers.
    pipe([at(0, r + 0.05, fz + 0.02, w - 0.12, 0.05), at(0, r + 0.03, -0.05, w - 0.06, 0.035), at(0, r + 0.04, rz - 0.1, w - 0.06, 0.05)], 'dark', undefined, 5, 0.3);
    pipe([at(0, r + 0.14, rz - 0.3, w - 0.12, 0.1), at(0, r + 0.18, rz - 0.02, w - 0.08, 0.13), at(0, r + 0.12, rz + 0.17, w - 0.12, 0.08)], 'paint', undefined, 4); pipe([at(0, r + 0.08, fz - 0.16, w - 0.14, 0.05), at(0, r + 0.12, fz, w - 0.08, 0.09), at(0, r + 0.1, fz + 0.16, w - 0.12, 0.05)], 'paint', undefined, 4);
    pipe([at(0, r + 0.12, fz - 0.02, 0.13, 0.05), at(0, 0.58, fz + 0.04, 0.09, 0.045), at(0, 0.86, fz + 0.13, 0.06, 0.04)], 'paint', undefined, 3); put(egg(0.055, 0.04, 0.03, 0, 0.62, fz - 0.01, ES), 'head'); for (const s of [-1, 1]) put(egg(0.04, 0.028, 0.02, s * (w - 0.17), r + 0.18, rz + 0.17, ES), 'tail');
    // The control panel and its loop of a handlebar.
    pipe([at(0, 0.88, fz + 0.08, 0.1, 0.035), at(0, 0.93, fz + 0.2, 0.12, 0.03)], 'black', undefined, 4); pipe([at(-0.25, 0.9, fz + 0.27, 0.016), at(-0.13, 0.94, fz + 0.16, 0.016), at(0.13, 0.94, fz + 0.16, 0.016), at(0.25, 0.9, fz + 0.27, 0.016)], 'black');
    // The wire basket.
    const x = 0.17, y0 = 0.62, y1 = 0.84, z0 = fz - 0.27, z1 = fz - 0.05, n = fine ? 6 : 2; for (const y of [y0, y1]) { rod([-x, y, z0], [x, y, z0], 0.007, 'black'); rod([-x, y, z1], [x, y, z1], 0.007, 'black'); for (const s of [-1, 1]) rod([s * x, y, z0], [s * x, y, z1], 0.007, 'black'); }
    for (let k = 0; k <= n; k++) { const q = -x + (2 * x * k) / n; for (const z of [z0, z1]) rod([q, y0, z], [q, y1, z], 0.004, 'black'); if (fine) rod([q, y0, z0], [q, y0, z1], 0.004, 'black'); } if (fine) for (let k = 1; k < 4; k++) for (const s of [-1, 1]) { const z = z0 + ((z1 - z0) * k) / 4; rod([s * x, y0, z], [s * x, y1, z], 0.004, 'black'); }
    // The armchair on its post.
    const s = b.seat; rod([0, r + 0.2, rz - 0.18], [0, s - 0.04, rz - 0.18], 0.045, 'dark'); pipe([at(0, s, rz - 0.42, 0.2, 0.045), at(0, s + 0.01, rz - 0.2, 0.23, 0.055), at(0, s, rz - 0.0, 0.21, 0.05)], 'black', undefined, 4); pipe([at(0, s + 0.06, rz + 0.03, 0.21, 0.045), at(0, s + 0.28, rz + 0.08, 0.22, 0.05), at(0, s + 0.5, rz + 0.13, 0.17, 0.04)], 'black', undefined, 4);
    for (const q of [-1, 1]) { rod([q * 0.27, s + 0.02, rz - 0.02], [q * 0.27, s + 0.2, rz - 0.02], 0.014, 'dark'); pipe([at(q * 0.27, s + 0.22, rz - 0.32, 0.03, 0.02), at(q * 0.27, s + 0.22, rz + 0.02, 0.03, 0.02)], 'black', undefined, 4); }
    hip = [0, s + 0.13, rz - 0.1]; knees = [s + 0.12, rz - 0.5]; feet = [r + 0.11, fz + 0.24]; hands = [0.22, 0.92, fz + 0.26];
  } else {
    // A saddle on a post behind a low step-through frame, a long stem with a lamp, mudguards, and a box on the rack.
    wheel(0, fz, 0.07); wheel(0, rz, 0.07); const s = b.seat, bars = s + 0.27;
    pipe([at(0, r + 0.02, rz - 0.05, 0.05, 0.05), at(0, r + 0.05, 0.02, 0.085, 0.045), at(0, r + 0.07, fz + 0.24, 0.07, 0.04)], 'paint', undefined, 4, 0.5); pipe([at(0, r + 0.07, fz + 0.26, 0.035), at(0, r + 0.3, fz + 0.15, 0.032), at(0, r + 0.42, fz + 0.12, 0.034)], 'paint');
    for (const q of [-1, 1]) { rod([q * 0.055, r, fz], [q * 0.055, r + 0.24, fz + 0.09], 0.014, 'dark'); rod([q * 0.055, r, rz], [q * 0.05, r + 0.05, rz - 0.18], 0.016, 'dark'); } rod([-0.055, r + 0.24, fz + 0.09], [0.055, r + 0.24, fz + 0.09], 0.02, 'dark'); rod([0, r + 0.22, fz + 0.09], [0, bars, fz + 0.2], 0.02, 'black');
    pipe([at(-b.W / 2 + 0.03, bars, fz + 0.27, 0.013), at(-0.1, bars + 0.02, fz + 0.2, 0.013), at(0.1, bars + 0.02, fz + 0.2, 0.013), at(b.W / 2 - 0.03, bars, fz + 0.27, 0.013)], 'black'); put(egg(0.05, 0.05, 0.04, 0, bars - 0.18, fz + 0.1, ES), 'head');
    rod([0, r + 0.05, rz - 0.26], [0, s - 0.03, rz - 0.18], 0.02, 'silver'); pipe([at(0, s - 0.005, rz - 0.34, 0.05, 0.03), at(0, s, rz - 0.18, 0.12, 0.045), at(0, s + 0.005, rz - 0.06, 0.12, 0.04)], 'black', undefined, 2.4);
    for (const z of [fz, rz]) pipe([25, 80, 140].map(a => { const t = (a * Math.PI) / 180; return at(0, r + Math.sin(t) * (r + 0.03), z + Math.cos(t) * (r + 0.03), 0.045, 0.008); }), 'black', undefined, 3, 0.3);
    for (const q of [-1, 1]) rod([q * 0.09, r * 2 + 0.12, rz - 0.12], [q * 0.09, r * 2 + 0.12, rz + 0.2], 0.009, 'black'); rod([0, r * 2 + 0.12, rz + 0.05], [0, r, rz], 0.012, 'black'); block([[rz - 0.06, r * 2 + 0.13], [rz - 0.06, r * 2 + 0.36], [rz + 0.24, r * 2 + 0.36], [rz + 0.24, r * 2 + 0.13]], 0.3, 0.03, 'dark'); put(egg(0.045, 0.018, 0.014, 0, r * 2 + 0.07, rz + 0.2, ES), 'tail');
    for (const q of [-1, 1]) put(box(0.12, 0.02, 0.2, q * 0.12, r + 0.1, fz + 0.28, TONES.dark), 'dark'); hip = [0, s + 0.1, rz - 0.18]; knees = [s + 0.05, rz - 0.6]; feet = [r + 0.12, fz + 0.3]; hands = [b.W / 2 - 0.06, bars + 0.02, fz + 0.28];
  }
  // The rider, upright, both feet on the floor. Bare-headed on the mobility scooter, in a helmet on the other.
  const lean = chair ? -0.08 : 0.06, up = (f: number): P => [0, hip[1] + Math.cos(lean) * 0.5 * f, hip[2] - Math.sin(lean) * 0.5 * f], coat = chair ? SHIRTS : POLO, sh = up(1), hy = sh[1] + 0.18, hz = sh[2] - 0.03, wide = chair ? 1.04 : 0.92;
  pipe([[-0.14, 0.16, 0.13], [0.15, 0.17, 0.14], [0.45, 0.165, 0.13], [0.78, 0.185, 0.12], [0.98, 0.16, 0.09], [1.1, 0.07, 0.06]].map(([f, w, h]) => ({ p: up(f), w: w * wide, h: h * wide })), 'grey', coat, 2.3, 0.4); rod(up(1.04), [0, hy - 0.05, hz + 0.01], 0.05, 'grey', SKIN); put(egg(0.078, 0.108, 0.095, 0, hy, hz, ES), 'grey', SKIN);
  if (chair) put(egg(0.086, 0.085, 0.1, 0, hy + 0.04, hz + 0.022, ES), 'grey', HAIR); else put(egg(0.098, 0.082, 0.125, 0, hy + 0.05, hz + 0.01, ES), 'paint');
  for (const q of [-1, 1]) { const a: P = [q * 0.175 * wide, sh[1] - 0.05, sh[2] + 0.01], h: P = [q * hands[0], hands[1], hands[2]], e: P = [(a[0] + h[0]) / 2 + q * 0.06, Math.min(a[1], h[1]) + (a[1] - h[1]) * 0.25 - 0.04, (a[2] + h[2]) / 2 + 0.05];
    pipe([at(...a, 0.064), at(...e, 0.046)], 'grey', coat); pipe([at(...e, 0.044), at(...h, 0.031)], 'grey', SKIN); put(egg(0.042, 0.034, 0.048, ...h, ES), 'grey', SKIN);
    const kx = q * (chair ? 0.13 : 0.15), k: P = [kx, knees[0], knees[1]], f: P = [q * 0.12, feet[0] + 0.05, feet[1] + 0.04]; pipe([at(q * 0.09, hip[1] - 0.02, hip[2], 0.092, 0.09), at((q * 0.09 + kx) / 2, (hip[1] + k[1]) / 2, (hip[2] + k[2]) / 2, 0.08), at(...k, 0.06)], 'grey', TROUSERS); pipe([at(...k, 0.06), at((k[0] + f[0]) / 2, (k[1] + f[1]) / 2, (k[2] + f[2]) / 2 + 0.02, 0.055), at(...f, 0.043)], 'grey', TROUSERS);
    pipe([at(f[0], f[1], f[2] + 0.02, 0.042, 0.045), at(f[0], f[1] - 0.02, f[2] - 0.07, 0.045, 0.034), at(f[0], f[1] - 0.03, f[2] - 0.15, 0.038, 0.022)], 'black', SHOE); }
  return sort(parts);
}

import * as THREE from 'three';
import type { P } from '../vehicle/shape.ts';
import { bare, box, cyl, onHub, plateQuad, slab, sort, TONES, type G, type RiderBody, type Shape, type Tone } from './bodies.ts';
import { ankle, AXLE_Z, CRANK, knee, onLeg, PART, shank } from './pedals.ts';
import { at, eased, egg, tube, tyre, type Station } from './round.ts';

const JACKET = 0x2a2d33, JEANS = 0x2f3e5c, SKIN = 0xb98a68, SHIRT = 0x5f7f9f, SHOE = 0x141517;

/**
 * Two wheels and a rider. Every style shares the same rounded parts (tyres, forks, mudguards, lamps, a jointed rider) and differs in its
 * bodywork: a tank and tail, a fairing, a step-through spine or a scooter's apron. fine: rounder tubes and small parts, for close up.
 */
export function riderShape(b: RiderBody, fine = false): Shape {
  const parts: { g: G; c: Tone }[] = [], plates: G[] = [], R = fine ? 10 : 5, K = fine ? 2 : 1, ES = fine ? 12 : 6;
  const put = (g: G | G[], c: Tone, hex?: number) => { for (const x of [g].flat()) parts.push({ g: bare(x, hex ?? (c === 'paint' || c === 'head' || c === 'tail' ? undefined : TONES[c as keyof typeof TONES])), c }); };
  const pipe = (list: Station[], c: Tone, hex?: number, square = 2, blunt = 0.7) => put(tube(list, R, K, square, blunt), c, hex), rod = (a: P, z: P, w: number, c: Tone = 'grey', hex?: number) => put(tube([at(...a, w), at(...z, w)], fine ? 7 : 4, 1, 2, 0.2), c, hex);
  const fz = -b.wb / 2, rz = b.wb / 2, r = b.r, st = b.style, pedal = st === 'bicycle', stand = st === 'pmd', scoot = st === 'scooter', moped = st === 'moped', sport = st === 'sport', tall = st === 'adventure', thin = pedal ? 0.035 : stand ? 0.07 : scoot ? 0.12 : 0.14;

  // Wheels. A bicycle's are a rim and wire spokes; the others have cast spokes and a brake disc.
  for (const z of [fz, rz]) { const from = parts.length, seg = fine ? 26 : 14, bead = r * (pedal ? 0.9 : stand ? 0.5 : scoot ? 0.66 : 0.74), n = pedal ? 14 : 5;
    put(tyre(r, thin, bead, seg, 0.9).translate(0, r, z), 'dark', 0x161719); put(new THREE.TorusGeometry(bead, pedal ? 0.012 : 0.018, fine ? 6 : 4, seg).rotateY(Math.PI / 2).translate(0, r, z), pedal ? 'silver' : 'grey');
    put(cyl(pedal ? 0.025 : r * 0.14, thin + 0.03, 0, r, z, TONES.dark, 'x', fine ? 12 : 8), 'dark');
    if (!stand) for (let k = 0; k < (fine ? n : pedal ? 6 : 3); k++) { const a = (k / (fine ? n : pedal ? 6 : 3)) * Math.PI * 2, dy = Math.sin(a), dz = Math.cos(a); if (pedal) rod([(k % 2 ? 1 : -1) * 0.02, r, z], [0, r + dy * bead, z + dz * bead], 0.0025, 'silver'); else put(tube([at(0, r + dy * r * 0.1, z + dz * r * 0.1, 0.03, 0.02), at(0, r + dy * bead, z + dz * bead, 0.022, 0.014)], fine ? 8 : 4, 1, 3, 0), 'grey'); }
    else put(cyl(bead, thin * 0.7, 0, r, z, TONES.grey, 'x', 16), 'grey');
    if (fine && !pedal && !stand) { const g = new THREE.RingGeometry(r * 0.3, r * 0.52, 24).rotateY(Math.PI / 2).translate(thin / 2 + 0.018, r, z); put(g, 'silver'); }
    for (const p of parts.slice(from)) onHub(p.g, r, z); }

  // Bars, grips and forks.
  const bars = stand ? 1.0 : b.seat + (sport ? 0.12 : pedal ? 0.06 : 0.25), barZ = fz + (stand ? 0.05 : pedal ? 0.08 : 0.2), hw = b.W / 2 - 0.04;
  pipe([at(-hw, bars, barZ + 0.05, 0.012), at(-hw * 0.45, bars + (pedal || stand || sport ? 0 : 0.03), barZ, 0.012), at(hw * 0.45, bars + (pedal || stand || sport ? 0 : 0.03), barZ, 0.012), at(hw, bars, barZ + 0.05, 0.012)], 'black');
  for (const s of [-1, 1]) { rod([s * (hw + 0.02), bars, barZ + 0.055], [s * (hw - 0.09), bars, barZ + 0.04], 0.019, 'black');
    if (!stand) rod([s * (thin / 2 + 0.025), r, fz], [s * (pedal ? 0.035 : 0.075), bars - 0.03, barZ + 0.03], pedal ? 0.011 : 0.022, pedal ? 'silver' : 'grey'); }
  /** A mudguard: a thin strip following the tyre from one angle to another (0 is backwards, 90 is up). */
  const guard = (z: number, a0: number, a1: number, c: Tone, w = thin / 2 + 0.015) => { const n = fine ? 5 : 3; pipe(Array.from({ length: n }, (_, i) => { const a = ((a0 + ((a1 - a0) * i) / (n - 1)) * Math.PI) / 180, q = r + 0.035; return at(0, r + Math.sin(a) * q, z + Math.cos(a) * q, w, 0.008); }), c, undefined, 3, 0.3); };
  const lamp = (w: number, h: number, y: number, z: number) => { put(egg(w + 0.012, h + 0.012, 0.05, 0, y, z + 0.012, ES), 'black'); put(egg(w, h, 0.045, 0, y, z, ES), 'head'); };

  if (pedal) {
    // Frame: top tube, down tube, seat tube and stays in the bike's colour; a shaped saddle; a chain, pedals and lamps.
    const bb: P = [0, r, 0.02], head: P = [0, bars - 0.12, barZ + 0.06], top: P = [0, b.seat - 0.06, rz - 0.42];
    for (const [p, q, w] of [[head, top, 0.016], [head, bb, 0.021], [top, bb, 0.017]] as [P, P, number][]) rod(p, q, w, 'paint'); for (const s of [-1, 1]) { rod(bb, [s * 0.05, r, rz], 0.009, 'paint'); rod(top, [s * 0.05, r, rz], 0.008, 'paint'); }
    rod([0, bars - 0.14, barZ + 0.065], [0, bars, barZ + 0.02], 0.017, 'black'); rod(top, [0, b.seat, rz - 0.44], 0.013, 'silver');
    pipe([at(0, b.seat, rz - 0.64, 0.02, 0.016), at(0, b.seat + 0.005, rz - 0.5, 0.045, 0.022), at(0, b.seat + 0.012, rz - 0.36, 0.075, 0.028)], 'black');
    put(egg(0.03, 0.026, 0.035, 0, bars - 0.07, barZ - 0.05, ES), 'head'); put(egg(0.026, 0.02, 0.018, 0, b.seat - 0.12, rz - 0.36, ES), 'tail');
    const from = parts.length; put(cyl(0.085, 0.008, 0.055, r, AXLE_Z, TONES.silver, 'x', fine ? 20 : 10), 'silver'); if (fine) for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2; put(cyl(0.02, 0.012, 0.055, r + Math.sin(a) * 0.05, AXLE_Z + Math.cos(a) * 0.05, TONES.dark, 'x', 8), 'dark'); }
    for (const s of [-1, 1]) rod([s * 0.07, r, AXLE_Z], [s * 0.08, r + s * CRANK, AXLE_Z], 0.009, 'silver'); for (const p of parts.slice(from)) onLeg(p.g, PART.crank, 1, r, [1, 0]);
    for (const s of [-1, 1]) { put(box(0.08, 0.018, 0.06, s * 0.12, r + s * CRANK, AXLE_Z, TONES.black), 'black'); onLeg(parts[parts.length - 1].g, PART.foot, s, r, [b.seat + 0.09, rz - 0.42]); }
    if (fine) for (const dy of [-0.03, 0.07]) rod([0.055, r + (dy < 0 ? -0.03 : 0.03), rz], [0.055, r + (dy < 0 ? -0.08 : 0.08), 0.02], 0.004, 'dark');
  } else if (stand) {
    // E-scooter: a low deck, a stem up to the bars, a lamp on the stem and one under the back of the deck.
    pipe([at(0, 0.17, fz + 0.12, 0.05, 0.025), at(0, 0.165, -0.1, 0.085, 0.032), at(0, 0.165, rz - 0.14, 0.085, 0.032)], 'paint', undefined, 4, 0.4); rod([0, r, fz], [0, 0.24, fz + 0.01], 0.03, 'black'); rod([0, 0.18, fz + 0.12], [0, 0.26, fz + 0.02], 0.025, 'paint'); rod([0, 0.22, fz + 0.01], [0, bars, barZ], 0.022, 'paint');
    guard(rz, 20, 130, 'black'); guard(fz, 40, 140, 'black'); lamp(0.03, 0.024, 0.66, fz - 0.005); put(egg(0.04, 0.014, 0.014, 0, 0.19, rz - 0.06, ES), 'tail');
  } else {
    const s = b.seat;
    // Engine: a crankcase, a cylinder leaning forward with cooling fins, and an exhaust sweeping back to its silencer.
    pipe([at(0, r + 0.02, -0.24, 0.1, 0.09), at(0, r + 0.03, -0.05, 0.13, 0.13), at(0, r + 0.02, 0.16, 0.1, 0.09)], 'grey', undefined, 3); put(cyl(0.085, 0.3, 0, r + 0.03, 0.0, TONES.dark, 'x', fine ? 18 : 10), 'dark');
    if (!scoot) { pipe([at(0, r + 0.12, -0.13, 0.085, 0.075), at(0, r + 0.32, -0.22, 0.08, 0.07)], 'grey', undefined, 4, 0.2); if (fine) for (let k = 0; k < 5; k++) { const g = new THREE.BoxGeometry(0.2, 0.008, 0.18).rotateX(-0.42).translate(0, r + 0.15 + k * 0.034, -0.145 - k * 0.0155); put(g, 'dark'); } }
    const mz = Math.min(rz + 0.12, rz + r * 0.5); pipe([at(0.05, r + 0.24, -0.29, 0.02), at(0.08, r - 0.02, -0.32, 0.022), at(0.14, r - 0.12, -0.05, 0.022), at(0.16, r - 0.02, 0.26, 0.026)], 'silver'); pipe([at(0.17, r, 0.28, 0.034, 0.04), at(0.18, r + 0.06, mz - 0.12, 0.048, 0.056), at(0.185, r + 0.1, mz, 0.042, 0.048)], tall || sport ? 'grey' : 'silver');
    rod([0.12, r + 0.02, 0.12], [0.1, r, rz], 0.024, 'grey'); rod([-0.12, r + 0.02, 0.12], [-0.1, r, rz], 0.024, 'grey'); for (const q of [-1, 1]) { rod([q * 0.12, r + 0.05, rz - 0.04], [q * 0.11, s - 0.06, rz - 0.16], 0.016, 'black'); if (fine) put(new THREE.TorusGeometry(0.03, 0.006, 4, 12).rotateX(Math.PI / 2 - 0.3).translate(q * 0.115, r + 0.2, rz - 0.09), 'silver'); }
    guard(fz, 50, 165, 'paint'); guard(rz, 10, 80, 'black');
    // Seat: narrow at the front, wide where the rider sits, stepped up for a passenger.
    pipe([at(0, s - 0.01, -0.06, 0.07, 0.035), at(0, s, 0.16, 0.135, 0.045), at(0, s + 0.02, 0.36, 0.13, 0.045), at(0, s + 0.075, 0.44, 0.115, 0.04), at(0, s + 0.085, rz - 0.02, 0.09, 0.03)], 'black', undefined, 2.6);
    if (st === 'naked' || tall) {
      pipe([at(0, s + 0.05, -0.55, 0.07, 0.05), at(0, s + 0.13, -0.4, 0.165, 0.105), at(0, s + 0.12, -0.22, 0.155, 0.1), at(0, s + 0.015, 0.0, 0.085, 0.045)], 'paint', undefined, 2.4); // tank
      pipe([at(0, s - 0.05, 0.2, 0.09, 0.05), at(0, s, 0.42, 0.1, 0.05), at(0, s + 0.06, rz + 0.12, 0.05, 0.03)], 'paint'); // tail
      for (const q of [-1, 1]) pipe([at(q * 0.15, s + 0.04, -0.52, 0.018, 0.07), at(q * 0.17, s - 0.02, -0.36, 0.02, 0.1), at(q * 0.13, s - 0.05, -0.14, 0.014, 0.05)], 'paint'); // shrouds beside the tank
      rod([0, s - 0.02, -0.45], [0, r + 0.1, 0.12], 0.03, 'black');
      if (tall) { pipe([at(0, s + 0.12, fz - 0.24, 0.05, 0.012), at(0, s + 0.2, fz - 0.02, 0.11, 0.04), at(0, s + 0.2, fz + 0.2, 0.13, 0.08)], 'paint'); lamp(0.11, 0.06, s + 0.31, fz - 0.04); pipe([at(0, s + 0.4, fz, 0.15, 0.008), at(0, s + 0.62, fz + 0.14, 0.11, 0.006)], 'glass', undefined, 3, 0.3);
        for (const q of [-1, 1]) put(eased(slab([[rz - 0.38, s - 0.2], [rz - 0.38, s + 0.1], [rz + 0.08, s + 0.1], [rz + 0.08, s - 0.2]], 0.19, 0.035, q * 0.32)), 'grey'); }
      else { lamp(0.085, 0.085, s + 0.13, fz - 0.03); put(egg(0.06, 0.03, 0.025, 0, s + 0.25, fz + 0.06, ES), 'black'); }
    }
    if (sport) {
      pipe([at(0, s + 0.06, -0.42, 0.1, 0.07), at(0, s + 0.12, -0.28, 0.155, 0.1), at(0, s + 0.02, 0.0, 0.08, 0.045)], 'paint'); pipe([at(0, s - 0.02, 0.24, 0.09, 0.04), at(0, s + 0.05, 0.48, 0.1, 0.05), at(0, s + 0.13, rz + 0.13, 0.04, 0.025)], 'paint');
      pipe([at(0, s + 0.08, fz - 0.15, 0.05, 0.035), at(0, s + 0.12, fz - 0.04, 0.15, 0.09), at(0, s + 0.08, fz + 0.14, 0.2, 0.15), at(0, s - 0.06, fz + 0.32, 0.2, 0.2)], 'paint', undefined, 2.3); // nose fairing
      for (const q of [-1, 1]) { pipe([at(q * 0.18, s + 0.02, fz + 0.2, 0.02, 0.12), at(q * 0.2, r + 0.28, -0.26, 0.025, 0.2), at(q * 0.15, r + 0.06, 0.02, 0.02, 0.09)], 'paint'); } lamp(0.085, 0.034, s + 0.11, fz - 0.145);
      pipe([at(0, s + 0.2, fz + 0.02, 0.12, 0.01), at(0, s + 0.32, fz + 0.2, 0.09, 0.006)], 'glass', undefined, 2.4, 0.3); pipe([at(0, r - 0.02, -0.3, 0.09, 0.06), at(0, r - 0.05, 0.1, 0.08, 0.05)], 'paint');
    }
    if (scoot) {
      pipe([at(0, bars + 0.03, barZ - 0.03, 0.12, 0.05), at(0, bars - 0.16, fz + 0.06, 0.17, 0.09), at(0, r + 0.3, fz + 0.16, 0.19, 0.07), at(0, r + 0.02, fz + 0.36, 0.15, 0.03)], 'paint', undefined, 2.4); // apron
      pipe([at(0, r + 0.0, fz + 0.34, 0.15, 0.035), at(0, r - 0.02, -0.12, 0.17, 0.035), at(0, r + 0.02, 0.1, 0.16, 0.05)], 'black', undefined, 4); // footboard
      pipe([at(0, s - 0.24, -0.02, 0.12, 0.16), at(0, s - 0.2, 0.24, 0.175, 0.15), at(0, s - 0.1, rz - 0.06, 0.13, 0.09), at(0, s - 0.02, rz + 0.2, 0.05, 0.03)], 'paint', undefined, 2.5); // body under the seat
      lamp(0.09, 0.045, bars - 0.12, fz - 0.03); pipe([at(0, bars + 0.04, barZ - 0.07, 0.1, 0.008), at(0, bars + 0.24, barZ + 0.0, 0.075, 0.006)], 'glass', undefined, 3, 0.3);
    }
    if (moped) {
      pipe([at(0, bars - 0.1, barZ + 0.02, 0.05, 0.05), at(0, s - 0.1, -0.3, 0.055, 0.06), at(0, r + 0.26, -0.06, 0.07, 0.07), at(0, s - 0.14, 0.2, 0.09, 0.09)], 'paint'); // spine
      for (const q of [-1, 1]) pipe([at(q * 0.1, bars - 0.16, barZ + 0.02, 0.015, 0.06), at(q * 0.16, s - 0.16, -0.32, 0.02, 0.12), at(q * 0.14, r + 0.12, -0.2, 0.014, 0.07)], 'paint'); // leg shields
      pipe([at(0, s - 0.1, 0.1, 0.1, 0.08), at(0, s - 0.06, 0.4, 0.12, 0.08), at(0, s + 0.03, rz + 0.15, 0.05, 0.03)], 'paint'); pipe([at(0, bars + 0.02, barZ + 0.02, 0.1, 0.045), at(0, bars, barZ - 0.05, 0.08, 0.04)], 'paint'); lamp(0.075, 0.042, bars, barZ - 0.09);
    }
    put(egg(0.07, 0.022, 0.025, 0, s + 0.07, rz + 0.17, ES), 'tail');
    if (b.box !== undefined) { put(eased(slab([[rz - 0.2, s + 0.16], [rz - 0.2, s + 0.55], [rz + 0.24, s + 0.55], [rz + 0.24, s + 0.16]], 0.44, 0.035)), 'grey', b.box); put(box(0.445, 0.012, 0.445, 0, s + 0.46, rz + 0.02, TONES.dark), 'dark'); }
    if (fine) { for (const q of [-1, 1]) { const x = q * (b.W / 2 - 0.06); pipe([at(q * (hw - 0.12), bars + 0.02, barZ + 0.02, 0.007), at(x, bars + 0.17, barZ - 0.02, 0.006)], 'black'); put(egg(0.06, 0.038, 0.022, x, bars + 0.2, barZ - 0.03), 'black'); put(egg(0.052, 0.031, 0.006, x, bars + 0.2, barZ - 0.009), 'glass');
        for (const [y, z] of [[s + 0.02, rz + 0.13], [bars - 0.12, fz + 0.04]]) { rod([q * 0.06, y, z], [q * 0.12, y, z], 0.007, 'black'); put(egg(0.028, 0.016, 0.02, q * 0.14, y, z, 10), 'amber'); } }
      plates.push(plateQuad({ x: [-0.11, 0.11], y: [s - 0.2, s - 0.1], c: 'plate', d: 0 }, 1, () => rz + 0.16)); put(box(0.25, 0.13, 0.01, 0, s - 0.15, rz + 0.155, TONES.black), 'black'); rod([0, s - 0.1, rz + 0.15], [0, s + 0.04, rz + 0.06], 0.02, 'black'); }
  }

  // The rider: seated on the motorcycle or bicycle, standing on the e-scooter. Helmet in the bike's colour.
  const lean = sport ? 0.75 : pedal ? 0.6 : st === 'naked' ? 0.3 : tall ? 0.12 : 0.08, coat = pedal || stand ? SHIRT : JACKET, bulk = pedal || stand ? 0.88 : 1;
  const hip: P = stand ? [0, 0.98, 0.05] : [0, b.seat + 0.1, pedal ? rz - 0.42 : 0.18], sh: P = [0, hip[1] + Math.cos(lean) * 0.5, hip[2] - Math.sin(lean) * 0.5];
  const up = (f: number, back = 0): P => [0, hip[1] + (sh[1] - hip[1]) * f + Math.sin(lean) * back, hip[2] + (sh[2] - hip[2]) * f + Math.cos(lean) * back], torso = (f: number, w: number, h: number, back = 0): Station => ({ p: up(f, back), w: w * bulk, h: h * bulk });
  pipe([torso(-0.12, 0.155, 0.12), torso(0.12, 0.16, 0.12, 0.01), torso(0.42, 0.155, 0.11, 0.025), torso(0.75, 0.185, 0.125, 0.02), torso(0.97, 0.165, 0.095, 0.01), torso(1.1, 0.07, 0.06)], 'grey', coat, 2.3, 0.4);
  const hy = sh[1] + 0.17, hzz = sh[2] - 0.045; rod(up(1.05), [0, hy - 0.05, hzz + 0.01], 0.052, 'grey', pedal || stand ? SKIN : coat);
  if (pedal || stand) { // an open cycling helmet over a bare face
    put(egg(0.078, 0.108, 0.095, 0, hy - 0.02, hzz, ES), 'grey', SKIN); put(new THREE.SphereGeometry(1, fine ? 18 : 10, fine ? 8 : 5, 0, Math.PI * 2, 0, Math.PI * 0.52).scale(0.105, 0.105, 0.14).rotateX(-0.12).translate(0, hy + 0.015, hzz + 0.01), 'paint');
    if (fine) for (const x of [-0.045, 0, 0.045]) put(tube([at(x, hy + 0.085, hzz - 0.085, 0.009, 0.006), at(x, hy + 0.121 - Math.abs(x) * 0.25, hzz, 0.01, 0.006), at(x, hy + 0.09, hzz + 0.1, 0.009, 0.006)], 6, 3), 'black');
  } else { // a full-face helmet: shell, dark visor, chin bar
    put(egg(0.125, 0.142, 0.15, 0, hy, hzz, fine ? 18 : 10), 'paint'); const g = new THREE.SphereGeometry(1, fine ? 18 : 8, fine ? 6 : 3, Math.PI * 1.13, Math.PI * 0.74, Math.PI * 0.38, Math.PI * 0.21).scale(0.129, 0.146, 0.156).translate(0, hy, hzz); put(g, 'glass');
    if (fine) { put(egg(0.05, 0.018, 0.015, 0, hy - 0.085, hzz - 0.12, 10), 'black'); put(tube([at(0, hy - 0.12, hzz + 0.02, 0.095, 0.02), at(0, hy - 0.125, hzz - 0.06, 0.08, 0.018)], 12, 1), 'black'); }
  }
  for (const q of [-1, 1]) {
    // Arms bend out and down at the elbow; gloves close round the grips.
    const a: P = [q * 0.175 * bulk, sh[1] - 0.045, sh[2] + 0.01], h: P = [q * hw * 0.92, bars + 0.02, barZ + 0.06], e: P = [(a[0] + h[0]) / 2 + q * 0.055, (a[1] + h[1]) / 2 - 0.055, (a[2] + h[2]) / 2 + 0.03], bare2 = pedal || stand;
    pipe([at(...a, 0.068 * bulk), at((a[0] + e[0]) / 2, (a[1] + e[1]) / 2, (a[2] + e[2]) / 2, 0.058 * bulk), at(...e, 0.05 * bulk)], 'grey', coat); pipe([at(...e, 0.05 * bulk), at((h[0] * 2 + e[0]) / 3, (h[1] * 2 + e[1]) / 3, (h[2] * 2 + e[2]) / 3, 0.04 * bulk), at(...h, 0.032)], 'grey', bare2 ? SKIN : coat);
    put(egg(0.045, 0.034, 0.05, h[0], h[1] - 0.005, h[2] - 0.02, ES), 'black', bare2 ? SKIN : TONES.black);
    if (stand) { const f = q > 0 ? -0.12 : 0.1; pipe([at(q * 0.085, hip[1] + 0.02, hip[2], 0.085, 0.1), at(q * 0.095, 0.72, hip[2] - 0.02 + f * 0.4, 0.075, 0.082), at(q * 0.075, 0.55, 0.0 + f * 0.8, 0.058), at(q * 0.07, 0.4, 0.02 + f, 0.055), at(q * 0.065, 0.24, 0.02 + f, 0.04)], 'grey', JEANS); pipe([at(q * 0.065, 0.235, 0.06 + f, 0.036, 0.032), at(q * 0.07, 0.225, -0.06 + f, 0.042, 0.028), at(q * 0.072, 0.215, -0.13 + f, 0.036, 0.018)], 'black', SHOE); }
    else if (pedal) { // legs that turn the pedals: see pedals.ts
      const H: [number, number] = [hip[1] - 0.01, hip[2]], half = shank(H, r), F = ankle(r, q), k = knee(H, F, half), leg = (from: number, part: number) => { for (const p of parts.slice(from)) onLeg(p.g, part, q, r, H); }, x = q * 0.11, a = parts.length;
      pipe([at(q * 0.085, H[0], H[1], 0.09, 0.093), at(q * 0.1, (H[0] + k[0]) / 2, (H[1] + k[1]) / 2, 0.076, 0.078), at(x, ...k, 0.058)], 'grey', JEANS); leg(a, PART.thigh); const c = parts.length; pipe([at(x, ...k, 0.058), at(x, (k[0] * 2 + F[0]) / 3, (k[1] * 2 + F[1]) / 3 + 0.02, 0.056), at(q * 0.12, F[0] + 0.02, F[1], 0.04)], 'grey', JEANS); leg(c, PART.shin);
      const d = parts.length; pipe([at(q * 0.12, F[0] - 0.01, F[1] + 0.025, 0.04, 0.043), at(q * 0.12, F[0] - 0.035, F[1] - 0.06, 0.044, 0.032), at(q * 0.12, F[0] - 0.045, F[1] - 0.14, 0.037, 0.02)], 'black', SHOE); leg(d, PART.foot); }
    else { const knee: P = [q * (scoot ? 0.15 : 0.2), b.seat + (scoot ? 0.08 : 0.03), hip[2] - 0.4], foot: P = [q * (scoot ? 0.13 : 0.18), scoot ? r + 0.07 : r + 0.09, hip[2] - (scoot ? 0.42 : 0.24)];
      pipe([at(q * 0.085, hip[1] - 0.01, hip[2], 0.092, 0.095), at((q * 0.085 + knee[0]) / 2 + q * 0.01, (hip[1] + knee[1]) / 2 + 0.01, (hip[2] + knee[2]) / 2, 0.08, 0.082), at(...knee, 0.06)], 'grey', JEANS); pipe([at(...knee, 0.06), at((knee[0] + foot[0]) / 2, (knee[1] + foot[1]) / 2, (knee[2] + foot[2]) / 2 + 0.035, 0.057), at(foot[0], foot[1] + 0.05, foot[2] + 0.02, 0.043)], 'grey', JEANS);
      pipe([at(foot[0], foot[1] + 0.03, foot[2] + 0.04, 0.042, 0.045), at(foot[0], foot[1], foot[2] - 0.05, 0.045, 0.034), at(foot[0], foot[1] - 0.008, foot[2] - 0.14, 0.038, 0.022)], 'black', SHOE); }
  }
  return sort(parts, plates);
}

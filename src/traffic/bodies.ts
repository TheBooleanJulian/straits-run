import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mirror, skin, type P } from '../vehicle/shape.ts';

/**
 * Traffic bodies built from numbers, so a new model is a few lines in designs.ts and not a new file. No browser APIs here, so the
 * tests and tools/render-fleet.ts can build every body in Node. The nose points along -z and y = 0 is the road.
 */
export type G = THREE.BufferGeometry;
/** paint takes each vehicle's colour; trim carries its own colours; tail and head light up. */
export interface Shape { paint: G; trim: G; tail: G; head: G;
  /** Number plates with texture coordinates, in the detailed version only: each vehicle shows one plate from a shared sheet. */
  plate?: G }

/** A lamp, grille, plate or trim panel on the front or back. x: outer edges in metres from the centre line; an x that starts below 0
 * is one panel across the middle, any other is a pair. It follows the body's curve round the corners. */
export interface Panel { x: [number, number]; y: [number, number]; c: Tone; d?: number }
export type Tone = 'head' | 'tail' | 'dark' | 'black' | 'chrome' | 'glass' | 'plate' | 'amber' | 'paint' | 'grey' | 'silver' | 'white' | 'orange';
export const TONES: Record<Exclude<Tone, 'head' | 'tail' | 'paint'>, number> = { dark: 0x15171a, black: 0x07080a, chrome: 0xc4c9ce, glass: 0x0b1118, plate: 0x151515, amber: 0x8a4a0a, grey: 0x5a5e63, silver: 0xb4bac0, white: 0xe6e6e1, orange: 0xffa030 };

/** Cars, SUVs, MPVs, vans and pick-ups. Lengths along the car are fractions from the nose (0) to the tail (1); heights are metres. */
export interface CarBody {
  type: 'car';
  L: number; W: number; H: number;
  /** Wheelbase, front overhang (nose to front axle) and tyre radius. */
  wb: number; fo: number; r: number;
  /** Height of the bottom of the body sides. */
  low?: number;
  /** Top line of the lower body: bumper, bonnet, waist, boot or tailgate. */
  top: [number, number][];
  /** Roof line from the bottom of the windscreen to the bottom of the rear screen; s and e: where the roof starts and ends. */
  roof: [number, number][]; s: number; e: number;
  /** Side glass openings, as fractions; whatever is between them is a pillar. */
  windows: [number, number][];
  pillars?: 'paint' | 'black'; roofTone?: 'paint' | 'black' | 'glass';
  /** How far the side glass leans in at the top, in metres. */
  tumble?: number;
  /** Width along the car, as a fraction of W. */
  plan?: [number, number][];
  front: Panel[]; rear: Panel[];
  /** Pick-up: where the load bed starts. */
  bed?: number;
  slide?: boolean; rails?: boolean; cladding?: boolean;
  /** Extra trim along the sides: [from, to, height, tone]. */
  strips?: [number, number, number, Tone][];
  rim?: Tone;
  /** Spokes in each wheel, in the close-up version. ev: no tailpipe. */
  spokes?: number; ev?: boolean;
}
/** Lorries and prime movers: a cab, a chassis and something on the back. */
export interface LorryBody {
  type: 'lorry';
  L: number; W: number; r: number;
  cab: { L: number; W: number; H: number; screen: number; slope: number; pod?: number; round?: number };
  axles: number[];
  /** fifth: a prime mover's coupling, for a trailer drawn on its own (TrailerBody). */
  load: 'box' | 'canvas' | 'flat' | 'crane' | 'tipper' | 'mixer' | 'container' | 'fifth';
  loadH: number; loadTone: number;
  front: Panel[]; rear: Panel[];
  stripe?: number;
}
/** Buses and coaches. */
export interface BusBody {
  type: 'bus';
  L: number; W: number; H: number; r: number;
  axles: number[];
  /** Two decks, an engine pod on the roof at the back or front, a coach's high floor. */
  decks: 1 | 2; pod?: [number, number, number]; coach?: boolean;
  /** How far back the windscreen leans at the top, and how round the corners are. */
  rake: number; round: number;
  doors: [number, number][];
  front: Panel[]; rear: Panel[];
  skirt?: number; band?: number;
}
/** Two wheels and a rider: motorcycles, scooters, bicycles, and an e-scooter with its rider standing. Lengths are metres; the wheels
 * sit wb apart, centred on the origin. seat: height of the saddle. box: a delivery box on the back, in this colour. */
export interface RiderBody {
  type: 'rider'; style: 'naked' | 'sport' | 'scooter' | 'moped' | 'adventure' | 'bicycle' | 'pmd';
  L: number; W: number; H: number; wb: number; r: number; seat: number; box?: number;
}
/** A semi-trailer for a prime mover, drawn and moved on its own so it can bend. kingpin: from its front to the coupling; axles: from its
 * front. box: the container it carries, in feet. */
export interface TrailerBody { type: 'trailer'; L: number; W: number; r: number; kingpin: number; axles: number[]; box: 20 | 40 }
export type Body = CarBody | LorryBody | BusBody | RiderBody;

/** Smooth curve through [x, y] keys that never overshoots them (monotone cubic). */
export function spline(keys: [number, number][], x: number): number {
  const n = keys.length; if (x <= keys[0][0]) return keys[0][1]; if (x >= keys[n - 1][0]) return keys[n - 1][1];
  let i = 1; while (keys[i][0] < x) i++;
  const [x0, y0] = keys[i - 1], [x1, y1] = keys[i], h = x1 - x0, t = (x - x0) / h;
  const slope = (k: number) => { if (k <= 0 || k >= n - 1) return k <= 0 ? (keys[1][1] - keys[0][1]) / (keys[1][0] - keys[0][0]) : (keys[n - 1][1] - keys[n - 2][1]) / (keys[n - 1][0] - keys[n - 2][0]);
    const a = (keys[k][1] - keys[k - 1][1]) / (keys[k][0] - keys[k - 1][0]), b = (keys[k + 1][1] - keys[k][1]) / (keys[k + 1][0] - keys[k][0]); return a * b <= 0 ? 0 : (2 * a * b) / (a + b); };
  const m0 = slope(i - 1) * h, m1 = slope(i) * h, t2 = t * t, t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * y0 + (t3 - 2 * t2 + t) * m0 + (-2 * t3 + 3 * t2) * y1 + (t3 - t2) * m1;
}

function bare(g: G, hex?: number): G {
  const out = g.index ? g.toNonIndexed() : g; if (out.attributes.uv) out.deleteAttribute('uv'); out.clearGroups(); if (!out.attributes.normal) out.computeVertexNormals();
  if (hex !== undefined) { const c = new THREE.Color(hex), n = out.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3); out.setAttribute('color', new THREE.BufferAttribute(a, 3)); }
  return out;
}
/** One material's faces out of a skinned surface. */
function part(m: THREE.Mesh, k: number, hex?: number): G | null { const g = m.geometry, r = g.groups[k]; if (!r || !r.count) return null; const o = new THREE.BufferGeometry(); o.setAttribute('position', g.attributes.position); o.setAttribute('normal', g.attributes.normal); o.setIndex(Array.from(g.index!.array.slice(r.start, r.start + r.count))); return bare(o, hex); }
const box = (w: number, h: number, d: number, x: number, y: number, z: number, hex?: number, yaw = 0, pitch = 0) => { const g = new THREE.BoxGeometry(w, h, d); if (pitch) g.rotateX(pitch); if (yaw) g.rotateY(yaw); g.translate(x, y, z); return bare(g, hex); };
const cyl = (r: number, len: number, x: number, y: number, z: number, hex: number, axis: 'x' | 'z' = 'x', seg = 16) => { const g = new THREE.CylinderGeometry(r, r, len, seg); if (axis === 'x') g.rotateZ(Math.PI / 2); else g.rotateX(Math.PI / 2); g.translate(x, y, z); return bare(g, hex); };
const merge = (gs: (G | null)[]) => { const ok = gs.filter((g): g is G => !!g && g.attributes.position.count > 0); return ok.length ? mergeGeometries(ok) : bare(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([], 3)).setAttribute('normal', new THREE.Float32BufferAttribute([], 3)), 0); };

/** Marks a part as turning with a wheel whose axle is at height y, z along the body: the fleet's shader spins it (HUB in fleet.ts). Everything else has a hub of 0, 0. */
function onHub(g: G, y: number, z: number): G { const n = g.attributes.position.count, a = new Float32Array(n * 2); for (let i = 0; i < n; i++) a.set([y, z], i * 2); g.setAttribute('hub', new THREE.BufferAttribute(a, 2)); return g; }
function wheels(xOut: number, r: number, at: number[], rim: Tone = 'silver', width = 0.22, twin: number[] = []): G[] {
  return at.flatMap(z => [-1, 1].flatMap(s => { const x = s * (xOut - width / 2), out = [cyl(r, width, x, r, z, 0x161719, 'x', 20), cyl(r * 0.64, 0.02, x + s * (width / 2 + 0.004), r, z, TONES[rim as keyof typeof TONES] ?? TONES.grey, 'x', 14), cyl(r * 0.22, 0.03, x + s * (width / 2 + 0.012), r, z, TONES.dark, 'x', 8),
    ...[0, 1].map(k => box(0.008, k ? r * 0.17 : r * 1.12, k ? r * 1.12 : r * 0.17, x + s * (width / 2 + 0.015), r, z, TONES.dark))]; // gaps between spokes, so it can be seen turning
    if (twin.includes(z)) out.push(cyl(r, width, x - s * (width + 0.03), r, z, 0x161719, 'x', 16)); return out.map(g => onHub(g, r, z)); }));
}
/** Wheels for the close-up version: a rounded tyre, a dark barrel, a rim with spokes and a centre cap. They are merged with the rest of the trim and turned by the shader. */
function fineWheels(xOut: number, r: number, at: number[], rim: Tone = 'silver', width = 0.22, spokes = 5, twin: number[] = []): { g: G; c: Tone }[] {
  const out: { g: G; c: Tone }[] = [], rc = TONES[rim as keyof typeof TONES] ?? TONES.grey;
  const tyre = (x: number) => { const pts = [[r * 0.68, -width / 2], [r * 0.93, -width / 2], [r, -width / 2 + 0.035], [r, width / 2 - 0.035], [r * 0.93, width / 2], [r * 0.68, width / 2]].map(([a, b]) => new THREE.Vector2(a, b)); const g = new THREE.LatheGeometry(pts, 22); g.rotateZ(Math.PI / 2); return g; };
  for (const z of at) for (const s of [-1, 1]) {
    const x = s * (xOut - width / 2), face = x + s * (width / 2 - 0.01), put = (g: G, hex: number, c: Tone = 'dark') => { g.translate(0, r, z); out.push({ g: onHub(bare(g, hex), r, z), c }); };
    put(tyre(x).translate(x, 0, 0), 0x161719);
    put(new THREE.CylinderGeometry(r * 0.67, r * 0.67, width - 0.03, 18, 1, true).rotateZ(Math.PI / 2).translate(x, 0, 0), 0x202226);
    put(new THREE.CylinderGeometry(r * 0.66, r * 0.66, 0.012, 18).rotateZ(Math.PI / 2).translate(face - s * (spokes ? 0.05 : 0.02), 0, 0), spokes ? 0x2a2c30 : rc, spokes ? 'dark' : 'silver');
    if (!spokes) for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; put(new THREE.CylinderGeometry(0.018, 0.018, 0.03, 6).rotateZ(Math.PI / 2).translate(face, Math.sin(a) * r * 0.3, Math.cos(a) * r * 0.3), 0x8a8f94, 'silver'); }
    put(new THREE.TorusGeometry(r * 0.66, 0.014, 5, 22).rotateY(Math.PI / 2).translate(face, 0, 0), rc, 'silver');
    for (let k = 0; k < spokes; k++) { const a = (k / spokes) * Math.PI * 2, g = new THREE.BoxGeometry(0.022, 0.05, r * 0.58); g.translate(0, 0, r * 0.32); g.rotateX(a); put(g.translate(face - s * 0.012, 0, 0), rc, 'silver'); }
    put(new THREE.CylinderGeometry(r * 0.16, r * 0.18, 0.04, 10).rotateZ(Math.PI / 2).translate(face, 0, 0), rc, 'silver');
    if (twin.includes(z)) put(tyre(x).translate(-s * (width + 0.03), 0, 0), 0x161719);
  }
  return out;
}
/** A flat plate across the middle of an end, with texture coordinates for the plate sheet. */
function plateQuad(p: Panel, end: -1 | 1, faceAt: (x: number, y: number) => number): G {
  const [x0, x1] = [-p.x[1], p.x[1]], [y0, y1] = p.y, at = [faceAt(p.x[1], y0), faceAt(p.x[1], y1), faceAt(0, (y0 + y1) / 2)], z = (end < 0 ? Math.min(...at) : Math.max(...at)) + end * ((p.d ?? 0.012) + 0.004);
  const g = new THREE.BufferGeometry(), a = end < 0 ? [x1, x0] : [x0, x1];
  g.setAttribute('position', new THREE.Float32BufferAttribute([a[0], y0, z, a[1], y0, z, a[1], y1, z, a[0], y0, z, a[1], y1, z, a[0], y1, z], 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1], 2)); g.computeVertexNormals(); return g;
}
/** A strip lying on the side of the body, from z0 to z1 and y0 to y1, `out(z, y)` metres from the centre line. */
function sideStrip(z0: number, z1: number, y0: number, y1: number, side: number, out: (z: number, y: number) => number, lift = 0.006, nu = 6): G {
  const v: number[] = [], pt = (z: number, y: number): P => [side * (out(z, y) + lift), y, z];
  for (let i = 0; i < nu; i++) { const a = z0 + ((z1 - z0) * i) / nu, b = z0 + ((z1 - z0) * (i + 1)) / nu; for (const [p, q, r2] of [[pt(a, y0), pt(b, y0), pt(b, y1)], [pt(a, y0), pt(b, y1), pt(a, y1)]]) v.push(...p, ...q, ...r2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); return g;
}
/** The close-up extras for a lamp, grille or plate panel on a car's front (end -1) or back (end 1). */
function finePanel(p: Panel, end: -1 | 1, faceAt: (x: number, y: number) => number, edge: number, tip: number, out: (z: number, y: number) => number, add: (g: G | G[] | null, c: Tone, hex?: number) => void, plates: G[]) {
  const d = p.d ?? 0.012, sub = (x0: number, x1: number, y0: number, y1: number, c: Tone, dd: number) => panel({ x: [x0, x1], y: [y0, y1], c, d: dd }, end, faceAt);
  const [x0, x1] = p.x, [y0, y1] = p.y, hgt = y1 - y0, wid = x1 - x0;
  if (p.c === 'plate') { add(panel({ ...p, x: [p.x[0] - 0.012, p.x[1] + 0.012], y: [y0 - 0.012, y1 + 0.012], c: 'black', d: Math.max(0.004, d - 0.004) }, end, faceAt), 'black'); plates.push(plateQuad(p, end, faceAt)); return; }
  if (p.c === 'head' || p.c === 'tail') {
    add(panel({ ...p, x: [x0 < 0 ? x0 - 0.015 : x0 - 0.015, x1 + 0.015], y: [y0 - 0.014, y1 + 0.014], c: 'black', d: Math.max(0.004, d - 0.005) }, end, faceAt), 'black');
    add(panel(p, end, faceAt), p.c);
    const inner = x0 < 0 ? 0 : x0;
    if (p.c === 'head') { add(sub(inner + wid * 0.12, inner + wid * 0.42, y0 + hgt * 0.22, y1 - hgt * 0.22, 'chrome', d + 0.004), 'chrome'); add(sub(x1 - wid * 0.38, x1 - 0.01, y0 + 0.004, y0 + Math.max(0.014, hgt * 0.28), 'amber', d + 0.004), 'amber'); }
    else { add(sub(x0 < 0 ? x0 : inner, x1, y0 + hgt * 0.46, y0 + hgt * 0.54, 'black', d + 0.003), 'black'); if (x0 >= 0) add(sub(inner + 0.01, inner + wid * 0.3, y0 + 0.004, y0 + hgt * 0.4, 'white', d + 0.004), 'white'); }
    // Lamps at the corners wrap round onto the sides, as on a real car.
    if (x0 >= 0 && x1 > edge * 0.8 && hgt < 0.2) { const ym = (y0 + y1) / 2, near = tip - end * 0.012, far = faceAt(x1, ym) - end * (0.06 + hgt * 0.8); for (const s of [-1, 1]) { add(sideStrip(far + end * 0.015, near, y0 - 0.012, y1 + 0.012, s, out, 0.004), 'black'); add(sideStrip(far, near, y0, y1, s, out, 0.009), p.c); } }
    return;
  }
  add(panel(p, end, faceAt), p.c);
  // A grille gets slats across it.
  if (p.c === 'black' && hgt >= 0.08 && wid >= 0.2 && end < 0) for (let y = y0 + 0.022; y < y1 - 0.015; y += 0.036) add(sub(x0 < 0 ? x0 + 0.02 : x0 + 0.015, x1 - 0.02, y, y + 0.011, 'dark', d + 0.005), 'dark', 0x2c3036);
}
/** A panel that hugs the front (end -1) or back (end 1) of a body whose width along the car is `wide(z)`. */
function panel(p: Panel, end: -1 | 1, faceAt: (x: number, y: number) => number): G[] {
  const one = p.x[0] < 0, sides = one ? [1] : [-1, 1], d = p.d ?? 0.012, segs = 6, out: G[] = [];
  for (const side of sides) {
    const v: number[] = [], xs = Array.from({ length: segs + 1 }, (_, i) => p.x[0] + ((p.x[1] - p.x[0]) * i) / segs), [y0, y1] = p.y;
    const pt = (x: number, y: number, outer: boolean): P => { const z = faceAt(Math.abs(x), y); return [side * x, y, z + end * (outer ? d : -0.03)]; };
    for (let i = 0; i < segs; i++) {
      const a = xs[i], b = xs[i + 1], q = [pt(a, y0, true), pt(b, y0, true), pt(b, y1, true), pt(a, y1, true)], r = [pt(a, y0, false), pt(b, y0, false), pt(b, y1, false), pt(a, y1, false)];
      const quad = (A: P, B: P, C: P, D: P, flip: boolean) => { if ((side * end > 0) !== flip) v.push(...A, ...C, ...B, ...A, ...D, ...C); else v.push(...A, ...B, ...C, ...A, ...C, ...D); };
      quad(q[0], q[1], q[2], q[3], false); quad(r[3], r[2], q[2], q[3], false); quad(r[0], q[0], q[1], r[1], false);
      if (i === 0) quad(r[0], r[3], q[3], q[0], false); if (i === segs - 1) quad(q[1], q[2], r[2], r[1], false);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); out.push(g);
  }
  return out;
}
/** Lamps and paint take their colour from the material, so drop any vertex colours they were built with. */
function stripColour(g: G, strip: boolean): G { if (strip && g.attributes.color) g.deleteAttribute('color'); return g; }
function sort(parts: { g: G; c: Tone }[], plates: G[] = []): Shape {
  const pick = (want: (c: Tone) => boolean, colour: boolean) => merge(parts.filter(p => want(p.c)).map(p => colour && !p.g.attributes.color ? bare(p.g, TONES[p.c as keyof typeof TONES]) : stripColour(bare(p.g), !colour)));
  const out: Shape = { paint: pick(c => c === 'paint', false), trim: (parts.filter(p => p.c !== 'paint' && p.c !== 'head' && p.c !== 'tail' && !p.g.attributes.hub).forEach(p => { p.g = onHub(bare(p.g), 0, 0); }), pick(c => c !== 'paint' && c !== 'head' && c !== 'tail', true)), tail: pick(c => c === 'tail', false), head: pick(c => c === 'head', false) };
  if (plates.length) out.plate = mergeGeometries(plates); return out;
}

function carShape(b: CarBody, fine = false): Shape {
  const { L, W, r } = b, h = L / 2, Z = (f: number) => -h + f * L, F = (z: number) => (z + h) / L;
  const plan = b.plan ?? [[0, 0.8], [0.02, 0.9], [0.06, 0.965], [0.16, 0.995], [0.5, 1], [0.86, 0.995], [0.95, 0.96], [0.985, 0.9], [1, 0.84]];
  // The nose and tail are tall enough to carry their lamps on an upright face, as on a real car, not on the slope of the bonnet.
  const lampTop = (ps: Panel[]) => Math.max(0, ...ps.filter(p => p.c !== 'plate').map(p => p.y[1])) + 0.025, nose = lampTop(b.front), tail = lampTop(b.rear);
  const tops = b.top.map(([f, y]): [number, number] => [f, f <= 0.05 ? Math.max(y, nose - (f / 0.05) * 0.01) : f >= 0.95 ? Math.max(y, tail - ((1 - f) / 0.05) * 0.01) : y]);
  const wide = (z: number) => (W / 2) * spline(plan, F(z)), deck = (z: number) => spline(tops, F(z)), low = b.low ?? 0.24;
  const fa = Z(0) + b.fo, ra = fa + b.wb, R = r + 0.05, arch = (z: number) => { const n = Math.min(Math.abs(z - fa), Math.abs(z - ra)); return n < R ? r + Math.sqrt(R * R - n * n) : -9; };
  const parts: { g: G; c: Tone }[] = [], add = (g: G | G[] | null, c: Tone, hex?: number) => { for (const x of [g].flat()) if (x) parts.push({ g: hex === undefined ? x : bare(x, hex), c }); }, plates: G[] = [];

  // Lower body: rows nose to tail, closer together round the wheels so the arches are round.
  const zs = new Set<number>([Z(0), Z(0) + 0.025, Z(0) + 0.07, Z(0) + 0.15, Z(1) - 0.15, Z(1) - 0.07, Z(1) - 0.025, Z(1)]);
  for (let z = Z(0) + 0.3; z < Z(1) - 0.25; z += fine ? 0.14 : 0.28) zs.add(z);
  if (fine) for (const f of [0.012, 0.045, 0.1, 0.9, 0.955, 0.988]) zs.add(Z(f));
  const ak = fine ? 16 : 12; for (const c of [fa, ra]) { zs.add(c - R - 0.01); zs.add(c + R + 0.01); for (let k = 0; k <= ak; k++) zs.add(c - R * Math.cos((k / ak) * Math.PI) * 0.999); }
  if (b.bed) zs.add(Z(b.bed));
  /** Half a cross-section at z, from the sill up and over to the middle of the bonnet, roof line or boot. The close-up version bulges over the wheels and has a crease along the shoulder. */
  const half = (z: number): [number, number][] => {
    const w = wide(z), t = deck(z), a = arch(z), y = (v: number) => Math.max(v, a), s = low + 0.05 * Math.max(0, Math.abs(F(z) - 0.5) - 0.38) / 0.12;
    if (!fine) return [[w * 0.96, y(s)], [w, y(s + 0.12)], [w, y(Math.min(t - 0.13, s + (t - s) * 0.62))], [w * 0.985, Math.max(t - 0.07, a + 0.01)], [w * 0.93, t - 0.012], [w * 0.55, t + 0.02], [0, t + 0.03]];
    const fl = 0.022 * Math.exp(-((Math.min(Math.abs(z - fa), Math.abs(z - ra)) / 0.5) ** 2)), mid = Math.min(t - 0.13, s + (t - s) * 0.62);
    return [[w * 0.955, y(s)], [w * 0.995 + fl * 0.6, y(s + 0.07)], [w + fl, y(s + 0.16)], [w + fl, y(s + (mid - s) * 0.6)], [w + fl * 0.6, y(mid)], [w * 0.992 + fl * 0.3, Math.max(t - 0.07, a + 0.01)], [w * 0.95, t - 0.016], [w * 0.78, t + 0.008], [w * 0.42, t + 0.024], [0, t + 0.03]];
  };
  /** How far out the body's side is at z and height y. */
  const out = (z: number, yy: number) => { const p = half(z); let best = 0; for (let i = 0; i < p.length - 1; i++) { const [ax, ay] = p[i], [bx, by] = p[i + 1]; if ((yy - ay) * (yy - by) <= 0 && ay !== by) best = Math.max(best, ax + ((bx - ax) * (yy - ay)) / (by - ay)); } return best || wide(z); };
  const rows = [...zs].sort((p, q) => p - q).map(z => mirror(half(z), z));
  const lowerSkin = skin(rows, () => 0, [new THREE.MeshBasicMaterial()]);
  add(part(lowerSkin, 0), 'paint');
  const cap = (row: P[], front: boolean) => { const v: number[] = [], mid: P = [0, (row[0][1] + row[(row.length - 1) / 2][1]) / 2, row[0][2] + (front ? -0.008 : 0.008)]; row.forEach((p, i) => { const q = row[(i + 1) % row.length]; v.push(...mid, ...(front ? q : p), ...(front ? p : q)); }); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); return g; };
  add(cap(rows[0], true), 'paint'); add(cap(rows[rows.length - 1], false), 'paint');

  // Cabin: windscreen, roof, side glass and rear screen in one skin.
  const r0 = b.roof[0][0], r1 = b.roof[b.roof.length - 1][0], keys = b.roof.map(([f, y], i): [number, number] => [f, i === 0 ? deck(Z(r0)) - 0.01 : i === b.roof.length - 1 ? deck(Z(r1)) - 0.01 : y]);
  const roofY = (z: number) => spline(keys, F(z)), cut = new Set<number>([r0, r1, b.s, b.e, ...b.windows.flat()]);
  for (let f = r0; f < r1; f += 0.035) cut.add(f);
  const cz = [...cut].filter(f => f >= r0 && f <= r1).sort((p, q) => p - q).map(Z), tumble = b.tumble ?? 0.16, top = Math.max(...keys.map(k => k[1]));
  const cabin = cz.map(z => { const y = roofY(z), sill = deck(z) - 0.012, q = Math.min(1, Math.max(0, (y - sill) / Math.max(0.3, top - sill))), foot = wide(z) - 0.035, wt = foot - tumble * q - 0.015;
    return mirror([[foot, sill], [wt + 0.015, y - 0.045 * q], [wt - 0.05 * q, y], [wt * 0.5, y + 0.02 * q], [0, y + 0.026 * q]], z); });
  const pillar = b.pillars === 'black' ? 2 : 0, roofT = b.roofTone === 'black' ? 2 : b.roofTone === 'glass' ? 1 : 0;
  const inWindow = (f: number) => b.windows.some(([p, q]) => f > p + 1e-4 && f < q - 1e-4);
  const cab = skin(cabin, (i, j) => { const f = (F(cz[i]) + F(cz[i + 1])) / 2, col = Math.min(j, 7 - j); if (col === 0) return inWindow(f) ? 1 : pillar; if (col === 1) return f < b.s || f > b.e ? pillar : roofT === 1 ? 2 : roofT; return f < b.s || f > b.e ? 1 : roofT; }, [new THREE.MeshBasicMaterial(), new THREE.MeshBasicMaterial(), new THREE.MeshBasicMaterial()]);
  add(part(cab, 0), 'paint'); add(part(cab, 1), 'glass'); add(part(cab, 2), 'black');

  // The front and back faces, for the lamps and grilles to sit on. A panel wider than the body stops at its widest point rather than wandering down the side.
  const face = (end: -1 | 1) => (x: number, y: number) => { x = Math.min(x, W / 2 - 0.012); let z = end < 0 ? Z(0) : Z(1); for (let k = 0; k < 200 && (wide(z) < x + 0.01 || deck(z) < y + 0.01); k++) z -= end * 0.01; return z + end * 0.006; };
  const edge = wide(Z(0.06));
  for (const p of b.front) if (fine) finePanel(p, -1, face(-1), edge, Z(0), out, add, plates); else add(panel(p, -1, face(-1)), p.c);
  for (const p of b.rear) if (fine) finePanel(p, 1, face(1), wide(Z(0.94)), Z(1), out, add, plates); else add(panel(p, 1, face(1)), p.c);
  // Bumpers, mirrors, the black underside and wheels.
  add(box(W * 0.9, 0.12, L - 0.4, 0, low + 0.02, 0, TONES.black), 'black');
  // Behind each bumper, out of sight until it comes off: a steel beam on a dark bulkhead.
  if (fine) for (const e of [-1, 1]) { const z = e < 0 ? Z(0) : Z(1); add(box(W * 0.82, 0.34, 0.02, 0, low + 0.2, z - e * 0.42, TONES.black), 'black'); add(box(W * 0.7, 0.09, 0.05, 0, low + 0.24, z - e * 0.375, TONES.grey), 'grey'); }
  const mz = Z(r0) + 0.28; if (!fine) for (const s of [-1, 1]) { add(box(0.15, 0.11, 0.2, s * (wide(mz) + 0.03), deck(mz) + 0.1, mz), 'paint'); add(box(0.13, 0.085, 0.01, s * (wide(mz) + 0.03), deck(mz) + 0.1, mz + 0.1, TONES.black), 'black'); }
  if (b.cladding) for (const s of [-1, 1]) { add(box(0.03, 0.12, L * 0.6, s * (W / 2 + 0.005), low + 0.08, (fa + ra) / 2, TONES.black), 'black'); }
  for (const [p, q, y, c] of b.strips ?? []) for (const s of [-1, 1]) { const z0 = Z(p), z1 = Z(q); add(box(0.02, 0.035, z1 - z0, s * (wide((z0 + z1) / 2) + 0.004), y, (z0 + z1) / 2, TONES[c as keyof typeof TONES]), c); }
  if (b.slide) for (const s of [-1, 1]) { const z0 = Z(b.windows[1]?.[0] ?? 0.5), z1 = Z(b.windows[b.windows.length - 1][1]); add(box(0.02, 0.03, z1 - z0, s * (wide((z0 + z1) / 2) + 0.004), deck((z0 + z1) / 2) - 0.05, (z0 + z1) / 2, TONES.black), 'black'); }
  if (b.rails) for (const s of [-1, 1]) { const z0 = Z(b.s) + 0.1, z1 = Z(b.e) - 0.05; add(box(0.035, 0.04, z1 - z0, s * (wide((z0 + z1) / 2) - tumble - 0.12), roofY((z0 + z1) / 2) + 0.02, (z0 + z1) / 2, TONES.black), 'black'); }
  if (b.bed) { const z0 = Z(b.bed) + 0.05, z1 = Z(1) - 0.06, w = wide((z0 + z1) / 2) * 2 - 0.16; add(box(w, 0.04, z1 - z0, 0, deck(z0) + 0.01, (z0 + z1) / 2, TONES.black), 'black'); add(box(w + 0.1, 0.06, 0.05, 0, deck(z0) + 0.03, z0 - 0.02, TONES.black), 'black'); }
  if (!fine) { add(wheels(W / 2 - 0.015, r, [fa, ra], b.rim ?? 'silver'), 'dark'); return sort(parts); }
  for (const x of fineWheels(W / 2 - 0.015, r, [fa, ra], b.rim ?? 'silver', 0.22, b.spokes ?? 5)) parts.push(x);
  // Close up: dark wheel arches, door shut lines and handles, mirrors with glass and a repeater, wipers, a high brake lamp, an aerial and a tailpipe.
  for (const c of [fa, ra]) for (const s of [-1, 1]) { const g = new THREE.CylinderGeometry(R + 0.005, R + 0.005, 0.34, 14, 1, true, 0, Math.PI); g.rotateZ(Math.PI / 2); g.translate(s * (W / 2 - 0.2), r, c); add(g, 'black', TONES.black); }
  const belt = (z: number) => deck(z) - 0.1, doors: number[] = [];
  if (b.windows.length) { doors.push(Z(b.windows[0][0]) - 0.04); if (b.windows.length > 1) doors.push((Z(b.windows[0][1]) + Z(b.windows[1][0])) / 2); if (b.windows.length > 1 && !b.slide && !b.bed && b.windows[1][1] < b.e + 0.12) doors.push(Z(b.windows[1][1]) + 0.03); }
  for (const z of doors) for (const s of [-1, 1]) { const top = deck(z) - 0.02, bot = Math.max(low + 0.14, arch(z) + 0.02); add(sideStrip(z - 0.006, z + 0.006, bot, top, s, out, 0.003, 1), 'black', 0x0a0b0d); }
  for (let i = 1; i < doors.length; i++) for (const s of [-1, 1]) { const z = doors[i] - 0.14, y = belt(z); add(sideStrip(z - 0.12, z, y - 0.02, y + 0.012, s, out, 0.009, 2), 'paint'); add(sideStrip(z - 0.11, z - 0.01, y - 0.014, y + 0.004, s, out, 0.004, 1), 'black', 0x0a0b0d); }
  // Door mirrors: a rounded shell cut flat at the back for the glass.
  for (const s of [-1, 1]) { const g = new THREE.SphereGeometry(1, 16, 10), p = g.attributes.position as THREE.BufferAttribute, soft = (v: number) => Math.sign(v) * Math.abs(v) ** 0.65; for (let i = 0; i < p.count; i++) p.setXYZ(i, soft(p.getX(i)) * 0.095, soft(p.getY(i)) * 0.065, Math.min(0.04, p.getZ(i) * 0.09)); g.computeVertexNormals(); add(bare(g.translate(s * (wide(mz) + 0.05), deck(mz) + 0.1, mz + 0.06)), 'paint'); }
  // The gap where each bumper meets the wing.
  for (const end of [-1, 1]) { const z = end < 0 ? Z(0) + 0.34 : Z(1) - 0.34, list = (end < 0 ? b.front : b.rear).filter(p => p.c === (end < 0 ? 'head' : 'tail')).map(p => p.y[0]), up = Math.min(0.7, ...list) - 0.03; if (up > low + 0.15) for (const s of [-1, 1]) add(sideStrip(z - 0.004, z + 0.004, Math.max(low + 0.08, arch(z) + 0.02), up, s, out, 0.003, 1), 'black', 0x0a0b0d); }
  for (const s of [-1, 1]) { add(box(0.15, 0.095, 0.006, s * (wide(mz) + 0.05), deck(mz) + 0.1, mz + 0.102, TONES.glass), 'glass'); add(box(0.05, 0.03, 0.1, s * (wide(mz) - 0.02), deck(mz) + 0.06, mz + 0.02, TONES.black), 'black'); add(box(0.02, 0.025, 0.08, s * (wide(mz) + 0.106), deck(mz) + 0.08, mz - 0.02), 'amber'); }
  const sw = Z(r0) + 0.06; for (const x of [-0.32, 0.18]) add(box(0.6, 0.015, 0.03, x, deck(sw) + 0.02, sw, TONES.black, 0.12), 'black');
  if (r1 > b.e) { const z = Z(b.e) + 0.06; add(box(0.42, 0.03, 0.03, 0, roofY(z) - 0.03, z + 0.01), 'tail'); }
  if (b.roofTone !== 'glass') { const z = Z(b.e) - 0.12; add(box(0.05, 0.05, 0.16, 0, roofY(z) + 0.045, z, TONES.black), 'black'); }
  if (!b.ev) add(cyl(0.035, 0.18, 0, 0, 0, TONES.chrome, 'z', 10).translate(W * 0.28, low + 0.06, Z(1) - 0.04), 'chrome');
  return sort(parts, plates);
}

/** A side profile (z, y) extruded across the vehicle with rounded edges. */
function slab(profile: [number, number][], width: number, round: number, x = 0): G {
  // The bevel grows the outline by `round` all round, so shrink it by as much first.
  const zs = profile.map(p => p[0]), ys = profile.map(p => p[1]), z0 = Math.min(...zs), z1 = Math.max(...zs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const fit = (v: number, a: number, b: number) => (a + b) / 2 + (v - (a + b) / 2) * Math.max(0.1, (b - a - 2 * round) / (b - a));
  const s = new THREE.Shape(); profile.forEach(([z, y], i) => { const p: [number, number] = [fit(z, z0, z1), fit(y, y0, y1)]; if (i) s.lineTo(...p); else s.moveTo(...p); });
  const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(0.01, width - 2 * round), bevelEnabled: round > 0, bevelThickness: round, bevelSize: round, bevelSegments: 3, curveSegments: 4 });
  g.translate(0, 0, -(width - 2 * round) / 2); g.rotateY(Math.PI / 2); g.translate(x, 0, 0);
  // rotateY(+90°) turns +z into +x and the profile's z into -z, so flip it back so the nose stays at -z.
  g.scale(1, 1, -1); const out = bare(g); out.computeVertexNormals(); return flip(out);
}
/** Mirroring with a negative scale turns faces inside out; swap two corners of every triangle back. */
function flip(g: G): G { const p = g.attributes.position.array as Float32Array; for (let i = 0; i < p.length; i += 9) for (let k = 0; k < 3; k++) { const t = p[i + 3 + k]; p[i + 3 + k] = p[i + 6 + k]; p[i + 6 + k] = t; } g.computeVertexNormals(); return g; }

function lorryShape(b: LorryBody, fine = false): Shape {
  const { L, W, r } = b, h = L / 2, c = b.cab, zf = -h, zc = -h + c.L, parts: { g: G; c: Tone }[] = [], add = (g: G | G[] | null, t: Tone, hex?: number) => { for (const x of [g].flat()) if (x) parts.push({ g: hex === undefined ? x : bare(x, hex), c: t }); }, plates: G[] = [];
  const floor = r + 0.38, sc = c.screen, top = c.H;
  // Cab: a flat face below the windscreen, the screen leaning back by `slope`, a roof and a flat back.
  add(slab([[zf, floor - 0.12], [zf, sc], [zf + c.slope, top - 0.06], [zf + c.slope + 0.12, top], [zc, top], [zc, floor - 0.12]], c.W, c.round ?? 0.07), 'paint');
  if (c.pod) add(slab([[zf + c.slope + 0.35, top], [zf + c.slope + 0.75, top + c.pod], [zc - 0.05, top + c.pod], [zc - 0.05, top]], c.W - 0.2, 0.05), 'paint');
  const lean = Math.atan2(c.slope, top - sc);
  add(box(c.W - 0.18, top - sc - 0.12, 0.02, 0, (sc + top) / 2 - 0.02, zf + c.slope / 2 - 0.02, TONES.glass, 0, lean), 'glass');
  for (const s of [-1, 1]) { add(box(0.02, top - sc - 0.2, Math.min(0.9, c.L - c.slope - 0.4), s * (c.W / 2 + 0.002), (sc + top) / 2 - 0.05, zf + c.slope + 0.55, TONES.glass), 'glass'); add(box(0.05, 0.3, 0.06, s * (c.W / 2 + 0.16), sc + 0.25, zf + 0.15, TONES.black), 'black'); add(box(0.16, 0.025, 0.03, s * (c.W / 2 + 0.08), sc + 0.45, zf + 0.15, TONES.black), 'black'); }
  const face = () => zf - 0.005;
  for (const p of b.front) if (fine) finePanel(p, -1, () => face(), c.W / 2, zf, () => c.W / 2, add, plates); else add(panel(p, -1, () => face()), p.c);
  if (b.stripe) for (const s of [-1, 1]) add(box(0.015, 0.1, c.L - 0.3, s * (c.W / 2 + 0.001), floor + 0.35, zf + c.L / 2 + 0.1, b.stripe), 'grey');
  // Chassis, fuel tank, wheels.
  add(box(1.0, 0.25, L - 0.6, 0, r + 0.12, 0.2, TONES.black), 'black'); add(box(0.5, 0.45, 0.9, -(W / 2 - 0.45), r + 0.05, zc + 0.6, TONES.grey), 'grey');
  add(box(c.W, 0.25, 0.25, 0, r - 0.02, zf + 0.08, TONES.dark), 'dark');
  const twin = b.axles.slice(1), zr = b.axles.map(a => -h + a);
  if (fine) { for (const x of fineWheels(Math.min(W, c.W) / 2 - 0.02, r, zr, 'silver', 0.26, 0, twin.map(a => -h + a))) parts.push(x);
    // Close up: wipers, a step and a door shut line on each side of the cab, mud flaps, side marker lamps and a sun visor.
    const lean2 = Math.atan2(c.slope, top - sc); for (const x of [-0.45, 0.35]) add(box(0.7, 0.02, 0.035, x, sc + 0.06, zf + c.slope * 0.06 - 0.03, TONES.black, 0.1, lean2), 'black');
    add(box(c.W - 0.16, 0.04, 0.16, 0, top - 0.05, zf + c.slope - 0.05, TONES.black, 0, 0.12), 'black');
    for (const s of [-1, 1]) { add(box(0.3, 0.035, 0.28, s * (c.W / 2 - 0.12), floor - 0.18, zf + c.slope + 0.55, TONES.black), 'black'); for (const z of [zf + 0.25, zf + c.L - 0.3]) add(box(0.012, top - floor - 0.1, 0.014, s * (c.W / 2 + 0.003), (top + floor) / 2 - 0.05, z, 0x0a0b0d), 'black');
      add(box(0.012, 0.03, 0.12, s * (c.W / 2 + 0.003), sc - 0.1, zf + c.L - 0.42, 0x0a0b0d), 'black');
      for (const z of zr.slice(1)) add(box(0.5, 0.5, 0.02, s * (W / 2 - 0.27), r * 0.75, z + r + 0.14, TONES.black), 'black');
      for (let z = zc + 0.5; z < h - 0.5; z += 1.6) add(box(0.03, 0.05, 0.09, s * (W / 2 + 0.01), floor - 0.05, z, TONES.amber), 'amber'); } }
  else add(wheels(Math.min(W, c.W) / 2 - 0.02, r, zr, 'grey', 0.26, twin.map(a => -h + a)), 'dark');
  // What it carries.
  const z0 = zc + 0.15, z1 = h - 0.05, mid = (z0 + z1) / 2, len = z1 - z0, deck = floor + 0.05, t = b.loadTone;
  const lg = (g: G) => parts.push({ g: bare(g, t), c: 'grey' }), colour = (g: G, hex: number) => parts.push({ g: bare(g, hex), c: 'grey' });
  if (b.load === 'fifth') { colour(box(1.0, 0.1, 0.95, 0, r + 0.78, h - 1.45), TONES.black); colour(box(1.1, 0.25, 0.08, 0, r + 0.62, h - 0.9), TONES.dark); for (const s of [-1, 1]) colour(box(0.3, 0.06, 0.75, s * (W / 2 - 0.15), r + 0.62, h - 0.55), TONES.black); }
  if (b.load !== 'container' && b.load !== 'mixer' && b.load !== 'fifth') colour(box(W, 0.14, len, 0, deck, mid), TONES.dark);
  if (b.load === 'box') { lg(box(W, b.loadH, len, 0, deck + b.loadH / 2 + 0.07, mid)); colour(box(W - 0.1, b.loadH - 0.1, 0.02, 0, deck + b.loadH / 2 + 0.07, z1 + 0.005), 0xb8bcbf); for (const s of [-1, 1]) colour(box(0.015, 0.08, len, s * W / 2, deck + 0.25, mid), TONES.grey); }
  if (b.load === 'canvas') { lg(box(W - 0.04, b.loadH - 0.25, len, 0, deck + (b.loadH - 0.25) / 2 + 0.07, mid)); lg(cyl(W / 2 - 0.02, len, 0, deck + b.loadH - 0.25, mid, t, 'z', 12).scale(1, 0.25 / (W / 2), 1).translate(0, (deck + b.loadH - 0.25) * (1 - 0.25 / (W / 2)), 0)); for (let k = 1; k < 5; k++) colour(box(W + 0.01, 0.05, 0.04, 0, deck + b.loadH / 2, z0 + (len * k) / 5), TONES.dark); }
  if (b.load === 'flat' || b.load === 'crane') { for (const s of [-1, 1]) colour(box(0.05, 0.45, len, s * (W / 2 - 0.025), deck + 0.3, mid), 0x9aa0a4); colour(box(W, 0.45, 0.05, 0, deck + 0.3, z1), 0x9aa0a4); colour(box(W, 0.45, 0.05, 0, deck + 0.3, z0), 0x9aa0a4); }
  if (b.load === 'crane') { colour(box(0.45, 0.9, 0.5, 0, deck + 0.6, z0 + 0.35), t); colour(box(0.28, 0.28, len * 0.82, 0, deck + 1.2, z0 + len * 0.41 + 0.2), t); colour(box(0.2, 0.2, 0.6, 0, deck + 1.05, z1 - 0.3), TONES.black); for (const s of [-1, 1]) colour(box(0.1, 0.1, 0.8, s * (W / 2 + 0.1), floor - 0.15, z0 + 0.3), 0xd8a020); }
  if (b.load === 'tipper') { const tub = slab([[z0, deck + 0.07], [z1, deck + 0.07], [z1 + 0.05, deck + b.loadH], [z0 - 0.05, deck + b.loadH + 0.25]], W, 0.04); parts.push({ g: bare(tub, t), c: 'grey' }); colour(box(W - 0.2, 0.05, len - 0.2, 0, deck + b.loadH + 0.02, mid), 0x3a3530); }
  if (b.load === 'mixer') { const drum = new THREE.CylinderGeometry(0.95, 1.15, len * 0.86, 18, 1); drum.rotateX(Math.PI / 2 - 0.15); drum.translate(0, deck + 1.0, mid); parts.push({ g: bare(drum, t), c: 'grey' }); for (let k = 0; k < 4; k++) { const ring = new THREE.TorusGeometry(1.02 + k * 0.03, 0.035, 6, 20); ring.rotateX(-0.15); ring.translate(0, deck + 1.0 + (k - 1.5) * len * 0.2 * 0.15, mid + (k - 1.5) * len * 0.2); parts.push({ g: bare(ring, 0xd04020), c: 'grey' }); }
    colour(box(0.7, 0.2, 0.6, 0, deck + 1.8, z1 - 0.3), TONES.grey); colour(box(0.3, 0.12, 0.8, 0, deck + 1.0, z1 - 0.3, undefined, 0, -0.5), TONES.grey); colour(box(W - 0.2, 0.2, len, 0, deck - 0.05, mid), TONES.dark); }
  if (b.load === 'container') { colour(box(W - 0.15, 0.18, len + 0.1, 0, r + 0.5, mid + 0.05), TONES.black); const ch = 2.59, cl = Math.min(6.06, len); lg(box(2.44, ch, cl, 0, r + 0.62 + ch / 2, z1 - cl / 2)); for (let k = 0; k <= 22; k++) for (const s of [-1, 1]) colour(box(0.03, ch - 0.12, 0.05, s * 1.225, r + 0.62 + ch / 2, z1 - cl + 0.15 + (k * (cl - 0.3)) / 22), new THREE.Color(t).multiplyScalar(0.72).getHex()); colour(box(2.3, ch - 0.15, 0.02, 0, r + 0.62 + ch / 2, z1 + 0.01), new THREE.Color(t).multiplyScalar(0.8).getHex()); }
  for (const p of b.rear) if (fine) finePanel(p, 1, () => h - 0.02, W / 2, h, () => W / 2, add, plates); else add(panel(p, 1, () => h - 0.02), p.c);
  return sort(parts, plates);
}

function busShape(b: BusBody, fine = false): Shape {
  const { L, W, H, r } = b, h = L / 2, parts: { g: G; c: Tone }[] = [], add = (g: G | G[] | null, t: Tone, hex?: number) => { for (const x of [g].flat()) if (x) parts.push({ g: hex === undefined ? x : bare(x, hex), c: t }); }, plates: G[] = [];
  const floor = b.coach ? 0.55 : 0.3, R = b.round;
  add(slab([[-h, floor], [-h, 1.0], [-h + b.rake * (H - 1.15) / (H - 1.0), H - 0.15], [-h + b.rake + 0.25, H], [h - 0.2, H], [h, H - 0.2], [h, floor]], W, R), 'paint');
  if (b.pod) add(box(W - 0.4, b.pod[2], b.pod[1] - b.pod[0], 0, H + b.pod[2] / 2, -h + (b.pod[0] + b.pod[1]) / 2), 'paint');
  const lean = Math.atan2(b.rake, H - 1.0), dz = (y: number) => -h + b.rake * Math.max(0, (y - 1.0) / (H - 1.0)) - 0.02;
  // Windscreens and the destination sign.
  const scr = (y0: number, y1: number) => add(box(W - 2 * R - 0.06, y1 - y0, 0.03, 0, (y0 + y1) / 2, dz((y0 + y1) / 2), TONES.glass, 0, lean), 'glass');
  if (b.decks === 2) { scr(1.05, 2.25); scr(2.55, H - 0.45); add(box(W - 0.6, 0.24, 0.03, 0, 2.4, dz(2.4) - 0.01, TONES.orange, 0, lean), 'orange'); }
  else { scr(1.0, H - 0.45); add(box(W - 0.8, 0.24, 0.03, 0, H - 0.3, dz(H - 0.3) - 0.01, TONES.orange, 0, lean), 'orange'); }
  // Side windows in bands, broken by pillars and doors.
  const band = (y0: number, y1: number, from: number) => { for (const s of [-1, 1]) { add(box(0.02, y1 - y0, L - from - 0.5, s * (W / 2 + 0.003), (y0 + y1) / 2, (-h + from + h - 0.3) / 2, TONES.glass), 'glass'); for (let z = -h + from + 1.3; z < h - 0.6; z += 1.45) add(box(0.025, y1 - y0 + 0.02, 0.1, s * (W / 2 + 0.006), (y0 + y1) / 2, z), 'paint'); } };
  if (b.decks === 2) { band(1.15, 2.2, 0.9); band(2.65, H - 0.35, 0.5); } else band(b.coach ? 1.6 : 1.1, H - 0.35, 0.9);
  for (const [d0, d1] of b.doors) add(box(0.025, (b.coach ? 2.6 : 2.25) - floor, d1 - d0, -(W / 2 + 0.008), (floor + (b.coach ? 2.6 : 2.25)) / 2 + 0.02, -h + (d0 + d1) / 2, TONES.glass), 'glass');
  if (b.skirt) for (const s of [-1, 1]) add(box(0.015, 0.5, L - 0.2, s * (W / 2 + 0.002), floor + 0.25, 0, b.skirt), 'grey');
  if (b.band) for (const s of [-1, 1]) add(box(0.016, 0.16, L - 1.0, s * (W / 2 + 0.002), b.decks === 2 ? 2.42 : 1.0, 0.3, b.band), 'grey');
  for (const p of b.front) if (fine) finePanel(p, -1, (_x, y) => dz(Math.max(0, y)), W / 2, -h, () => W / 2, add, plates); else add(panel(p, -1, (_x, y) => dz(Math.max(0, y)) - 0.0), p.c);
  for (const p of b.rear) if (fine) finePanel(p, 1, () => h - 0.01, W / 2, h, () => W / 2, add, plates); else add(panel(p, 1, () => h - 0.01), p.c);
  for (const s of [-1, 1]) add(box(0.05, 0.42, 0.05, s * (W / 2 + 0.28), 2.0, -h + 0.25, TONES.black), 'black');
  add(box(W - 0.4, 0.2, L - 1, 0, r, 0, TONES.black), 'black');
  if (!fine) { add(wheels(W / 2 - 0.03, r, b.axles.map(a => -h + a), 'grey', 0.3, b.axles.slice(1).map(a => -h + a)), 'dark'); return sort(parts); }
  for (const x of fineWheels(W / 2 - 0.03, r, b.axles.map(a => -h + a), 'silver', 0.3, 0, b.axles.slice(1).map(a => -h + a))) parts.push(x);
  // Close up: wipers, door frames and seams, black wheel arches, side marker lamps and a grille over the engine at the back.
  for (const x of [-0.55, 0.45]) add(box(0.9, 0.025, 0.04, x, 1.08, dz(1.08) - 0.03, TONES.black, 0.08, lean), 'black');
  const top = b.coach ? 2.6 : 2.25;
  for (const [d0, d1] of b.doors) { for (const z of [d0, d1, (d0 + d1) / 2]) add(box(0.02, top - floor, 0.035, -(W / 2 + 0.012), (floor + top) / 2 + 0.02, -h + z, z === (d0 + d1) / 2 ? 0x0a0b0d : TONES.black), 'black'); add(box(0.02, 0.05, d1 - d0 + 0.04, -(W / 2 + 0.012), top + 0.03, -h + (d0 + d1) / 2, TONES.black), 'black'); }
  for (const a of b.axles) for (const s of [-1, 1]) { const g = new THREE.CylinderGeometry(r + 0.06, r + 0.06, 0.36, 14, 1, true, 0, Math.PI); g.rotateZ(Math.PI / 2); g.translate(s * (W / 2 - 0.2), r, -h + a); add(g, 'black', TONES.black); }
  for (const s of [-1, 1]) for (let z = -h + 1.5; z < h - 1; z += 2.4) add(box(0.03, 0.05, 0.1, s * (W / 2 + 0.008), floor + 0.1, z, TONES.amber), 'amber');
  for (let y = floor + 0.25; y < floor + 0.85; y += 0.06) add(box(W - 0.7, 0.02, 0.02, 0, y, h + 0.01, 0x2c3036), 'dark');
  return sort(parts, plates);
}

/** A box from a to b, w thick: an arm, a leg or a tube. */
function limb(a: P, b: P, w: number, hex: number, d = w): G {
  const dir = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), len = dir.length(), g = new THREE.BoxGeometry(w, d, len);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir.normalize())); g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); return bare(g, hex);
}
const ball = (r: number, x: number, y: number, z: number, hex?: number) => { const g = new THREE.SphereGeometry(r, 14, 10); g.translate(x, y, z); return bare(g, hex); };
const JACKET = 0x2a2d33, JEANS = 0x2f3e5c, SKIN = 0xb98a68, SHIRT = 0x5f7f9f;

function riderShape(b: RiderBody, fine = false): Shape {
  const parts: { g: G; c: Tone }[] = [], add = (g: G | G[] | null, t: Tone) => { for (const x of [g].flat()) if (x) parts.push({ g: x, c: t }); }, plates: G[] = [];
  const fz = -b.wb / 2, rz = b.wb / 2, r = b.r, st = b.style, pedal = st === 'bicycle', stand = st === 'pmd', scoot = st === 'scooter', thin = pedal ? 0.035 : stand ? 0.07 : scoot ? 0.12 : 0.15;
  // Wheels: a tyre and a hub on each. Close up, a bicycle's wheels are a rim and spokes, and a motorcycle's have spokes and a brake disc.
  const turn = (from: number, z: number) => { for (const p of parts.slice(from)) onHub(p.g, r, z); };
  if (!fine) for (const z of [fz, rz]) { const from = parts.length; add(cyl(r, thin, 0, r, z, 0x161719, 'x', 24), 'dark'); add(cyl(r * (pedal ? 0.9 : 0.6), thin + 0.01, 0, r, z, pedal ? 0x8a8f94 : TONES.grey, 'x', 16), 'grey'); add(cyl(r * 0.15, thin + 0.03, 0, r, z, TONES.dark, 'x', 8), 'dark'); if (!pedal) add(box(thin + 0.016, r * 1.1, r * 0.16, 0, r, z, TONES.dark), 'dark'); turn(from, z); }
  else for (const z of [fz, rz]) { const from = parts.length;
    add(pedal ? bare(new THREE.TorusGeometry(r - 0.02, 0.022, 6, 28).rotateY(Math.PI / 2).translate(0, r, z), 0x161719) : cyl(r, thin, 0, r, z, 0x161719, 'x', 24), 'dark'); add(cyl(r * (pedal ? 0.06 : 0.15), thin + 0.03, 0, r, z, TONES.dark, 'x', 8), 'dark');
    if (pedal) { add(bare(new THREE.TorusGeometry(r * 0.9, 0.012, 4, 24).rotateY(Math.PI / 2).translate(0, r, z), 0x8a8f94), 'grey'); for (let k = 0; k < 16; k++) { const a = (k / 16) * Math.PI * 2; add(limb([(k % 2 ? 1 : -1) * 0.02, r, z], [0, r + Math.sin(a) * r * 0.88, z + Math.cos(a) * r * 0.88], 0.004, 0xb4bac0), 'silver'); } }
    else { add(cyl(r * 0.6, thin + 0.005, 0, r, z, TONES.dark, 'x', 16), 'dark'); for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2; for (const sd of [-1, 1]) add(limb([sd * (thin / 2 + 0.006), r, z], [sd * (thin / 2 + 0.006), r + Math.sin(a) * r * 0.58, z + Math.cos(a) * r * 0.58], 0.025, TONES.grey), 'grey'); }
      if (!stand) add(cyl(r * 0.45, 0.008, thin / 2 + 0.03, r, z, TONES.silver, 'x', 18), 'silver'); }
    turn(from, z); }
  const bars = stand ? 1.0 : b.seat + (st === 'sport' ? 0.12 : pedal ? 0.06 : 0.25), barZ = fz + (stand ? 0.05 : pedal ? 0.08 : 0.2), hw = b.W / 2 - 0.04;
  add(box(b.W - 0.08, 0.03, 0.03, 0, bars, barZ, TONES.black), 'black'); for (const s of [-1, 1]) add(box(0.04, 0.05, 0.12, s * hw, bars, barZ, TONES.black), 'black');
  // Forks from the front axle up to the bars.
  for (const s of [-1, 1]) add(limb([s * (thin / 2 + 0.02), r, fz], [s * 0.06, bars - 0.02, barZ + 0.02], pedal ? 0.025 : 0.05, pedal ? TONES.silver : TONES.grey), 'grey');
  if (pedal) {
    // Frame: top tube, down tube, seat tube and stays, in the bike's colour; a saddle and a lamp front and back.
    const bb: P = [0, r, 0.02], head: P = [0, bars - 0.12, barZ + 0.06], seatTop: P = [0, b.seat - 0.06, rz - 0.42];
    for (const [a, c] of [[head, seatTop], [head, bb], [seatTop, bb], [bb, [0, r, rz]], [seatTop, [0, r, rz]]] as [P, P][]) add(limb(a, c, 0.035, 0), 'paint');
    add(box(0.14, 0.05, 0.26, 0, b.seat, rz - 0.45, TONES.black), 'black'); add(box(0.06, 0.05, 0.05, 0, bars - 0.08, barZ - 0.06), 'head'); add(box(0.06, 0.04, 0.03, 0, b.seat - 0.12, rz - 0.62), 'tail');
  } else if (stand) {
    // E-scooter: a low deck, a stem up to the bars, a lamp on the stem and one under the back of the deck.
    add(box(0.17, 0.06, b.wb - 0.1, 0, 0.17, 0), 'paint'); add(limb([0, 0.2, fz + 0.06], [0, bars - 0.02, barZ], 0.05, 0), 'paint'); add(box(0.2, 0.03, 0.18, 0, r + 0.05, rz - 0.05, TONES.black), 'black');
    add(box(0.06, 0.05, 0.04, 0, 0.62, fz - 0.03), 'head'); add(box(0.08, 0.03, 0.02, 0, 0.2, rz - 0.01), 'tail');
  } else {
    // A motorcycle or scooter: engine, frame or panels in the bike's colour, seat, lamps and an exhaust.
    const seatZ = scoot ? 0.18 : 0.22;
    add(box(0.3, 0.3, 0.45, 0, r + 0.06, -0.05, TONES.grey), 'grey'); add(cyl(0.045, 0.75, 0.18, r - 0.02, rz - 0.15, TONES.silver, 'z', 10), 'silver');
    add(box(0.28, 0.09, 0.62, 0, b.seat, seatZ, TONES.black), 'black');
    if (st === 'naked' || st === 'adventure') { add(slab([[-0.62, b.seat + 0.02], [-0.5, b.seat + 0.2], [-0.08, b.seat + 0.16], [-0.02, b.seat - 0.02]], 0.36, 0.05), 'paint'); add(slab([[0.45, b.seat], [0.55, b.seat + 0.1], [rz + 0.1, b.seat + 0.14], [rz + 0.12, b.seat - 0.06]], 0.2, 0.03), 'paint');
      add(ball(0.09, 0, b.seat + 0.13, fz - 0.02), 'head'); if (st === 'adventure') { add(slab([[fz - 0.18, b.seat + 0.25], [fz + 0.05, b.seat + 0.62], [fz + 0.25, b.seat + 0.3]], 0.36, 0.04), 'paint'); for (const s of [-1, 1]) add(box(0.18, 0.32, 0.45, s * 0.33, b.seat - 0.05, rz - 0.15, TONES.dark), 'dark'); } }
    if (st === 'sport') add(slab([[fz + 0.02, r + 0.12], [fz - 0.1, b.seat + 0.05], [fz + 0.05, b.seat + 0.42], [fz + 0.32, b.seat + 0.3], [0.05, b.seat + 0.05], [0.12, r + 0.05]], 0.6, 0.06), 'paint');
    if (st === 'sport') { add(box(0.2, 0.06, 0.05, 0, b.seat + 0.12, fz - 0.12), 'head'); add(slab([[0.45, b.seat], [rz + 0.12, b.seat + 0.18], [rz + 0.15, b.seat + 0.08], [0.5, b.seat - 0.1]], 0.22, 0.03), 'paint'); }
    if (scoot) { add(box(0.36, 0.06, 0.6, 0, r + 0.02, -0.2), 'paint'); add(slab([[fz + 0.05, r + 0.05], [fz - 0.08, bars - 0.05], [fz + 0.12, bars + 0.1], [fz + 0.2, r + 0.1]], 0.46, 0.06), 'paint');
      add(slab([[0.0, r + 0.02], [-0.05, b.seat - 0.04], [rz + 0.18, b.seat - 0.02], [rz + 0.15, r + 0.2]], 0.4, 0.08), 'paint'); add(box(0.22, 0.07, 0.04, 0, bars - 0.1, fz - 0.1), 'head'); }
    if (st === 'moped') { add(limb([0, bars - 0.1, barZ + 0.05], [0, r + 0.1, 0.05], 0.12, 0, 0.18), 'paint'); add(slab([[0.05, b.seat - 0.02], [0.1, b.seat + 0.06], [rz + 0.12, b.seat + 0.1], [rz + 0.14, r + 0.25], [0.2, r + 0.15]], 0.3, 0.05), 'paint'); add(box(0.18, 0.08, 0.05, 0, bars + 0.02, barZ - 0.06), 'head'); }
    add(box(0.16, 0.05, 0.04, 0, b.seat + 0.08, rz + 0.17), 'tail');
    if (b.box !== undefined) { add(box(0.44, 0.4, 0.44, 0, b.seat + 0.36, rz + 0.02, b.box), 'grey'); add(box(0.46, 0.03, 0.46, 0, b.seat + 0.57, rz + 0.02, TONES.dark), 'dark'); }
  }
  if (fine && pedal) { add(limb([0.05, r, 0.02], [0.05, r, rz], 0.015, 0x2a2c30), 'dark'); add(cyl(0.09, 0.01, 0.06, r, 0.02, TONES.silver, 'x', 14), 'silver'); for (const sd of [-1, 1]) add(box(0.09, 0.02, 0.05, sd * 0.13, r + sd * 0.12, 0.02 + sd * 0.04, TONES.black), 'black'); }
  if (fine && !pedal && !stand) { const bz = fz + 0.2; for (const sd of [-1, 1]) { add(limb([sd * (b.W / 2 - 0.12), (stand ? 1.0 : b.seat + (st === 'sport' ? 0.12 : 0.25)), bz], [sd * (b.W / 2 - 0.05), (stand ? 1.0 : b.seat + (st === 'sport' ? 0.12 : 0.25)) + 0.2, bz - 0.04], 0.012, TONES.black), 'black'); add(box(0.1, 0.06, 0.02, sd * (b.W / 2 - 0.04), (st === 'sport' ? b.seat + 0.12 : b.seat + 0.25) + 0.22, bz - 0.05, TONES.glass), 'glass'); add(box(0.05, 0.03, 0.04, sd * 0.1, b.seat + 0.02, rz + 0.17), 'amber'); }
    plates.push(plateQuad({ x: [-0.11, 0.11], y: [b.seat - 0.2, b.seat - 0.1], c: 'plate', d: 0 }, 1, () => rz + 0.16)); add(box(0.25, 0.13, 0.01, 0, b.seat - 0.15, rz + 0.155, TONES.black), 'black'); }
  // The rider: seated on the motorcycle or bicycle, standing on the e-scooter. Helmet in the bike's colour.
  const lean = st === 'sport' ? 0.75 : pedal ? 0.6 : st === 'naked' ? 0.3 : st === 'adventure' ? 0.12 : 0.08, top = pedal ? SHIRT : JACKET;
  const hip: P = stand ? [0, 0.98, 0.05] : [0, b.seat + 0.1, pedal ? rz - 0.42 : 0.18], torso = stand ? 0.5 : 0.5, sh: P = [0, hip[1] + Math.cos(lean) * torso, hip[2] - Math.sin(lean) * torso];
  add(limb(hip, sh, 0.36, top, 0.24), 'grey'); add(ball(0.135, 0, sh[1] + 0.16, sh[2] - 0.04), 'paint'); add(box(0.2, 0.05, 0.06, 0, sh[1] + 0.13, sh[2] - 0.17, TONES.dark), 'dark');
  for (const s of [-1, 1]) {
    add(limb([s * 0.2, sh[1] - 0.04, sh[2]], [s * hw * 0.9, bars + 0.02, barZ + 0.06], 0.1, top), 'grey'); add(ball(0.05, s * hw * 0.9, bars + 0.02, barZ + 0.03, pedal ? SKIN : TONES.black), 'black');
    if (stand) { add(limb([s * 0.1, hip[1], hip[2]], [s * 0.1, 0.5, 0.02], 0.13, JEANS), 'grey'); add(limb([s * 0.1, 0.5, 0.02], [s * 0.1, 0.22, 0], 0.11, JEANS), 'grey'); add(box(0.1, 0.08, 0.26, s * 0.1, 0.24, -0.04, TONES.black), 'black'); }
    else { const knee: P = [s * (scoot ? 0.17 : 0.2), b.seat + (scoot ? 0.08 : 0.02), hip[2] - (pedal ? 0.42 : 0.38)], foot: P = [s * (scoot ? 0.15 : 0.17), pedal ? r + 0.05 : scoot ? r + 0.08 : r + 0.1, hip[2] - (pedal ? 0.32 : scoot ? 0.42 : 0.22)];
      add(limb([s * 0.12, hip[1], hip[2]], knee, 0.14, JEANS), 'grey'); add(limb(knee, foot, 0.11, JEANS), 'grey'); add(box(0.1, 0.08, 0.24, foot[0], foot[1], foot[2] - 0.05, TONES.black), 'black'); }
  }
  return sort(parts, plates);
}

/** A skeletal trailer with its container: rails, a gooseneck at the front, wheels at the back, lamps on the rear bar. The container takes
 * the paint, so each one can be its own colour. The nose is at -z; the origin is the middle of the trailer. */
export function buildTrailer(b: TrailerBody): Shape {
  const { L, W, r } = b, h = L / 2, parts: { g: G; c: Tone }[] = [], add = (g: G | G[] | null, t: Tone) => { for (const x of [g].flat()) if (x) parts.push({ g: x, c: t }); }, deck = r + 0.88;
  for (const s of [-1, 1]) add(box(0.14, 0.3, L - 0.2, s * 0.5, deck - 0.15, 0.1, TONES.black), 'black');
  add(box(1.3, 0.16, 1.6, 0, deck + 0.02, -h + 0.8, TONES.black), 'black'); for (let z = -h + 1.6; z < h - 0.3; z += 2.2) add(box(W - 0.1, 0.12, 0.12, 0, deck - 0.05, z, TONES.black), 'black');
  add(box(W - 0.1, 0.16, 0.12, 0, r + 0.3, h - 0.06, TONES.dark), 'dark'); for (const s of [-1, 1]) { add(box(0.28, 0.12, 0.04, s * (W / 2 - 0.25), r + 0.42, h - 0.03), 'tail'); add(box(0.08, 0.06, 0.03, s * (W / 2 - 0.05), deck - 0.1, -h + 0.05), 'head'); }
  for (const s of [-1, 1]) add(box(0.06, 0.1, 0.24, s * (W / 2 - 0.05), r + 0.55, -h + 2.4, TONES.amber), 'amber');
  add(box(0.08, 0.9, 0.08, 0.7, r + 0.1, -h + 2.2, TONES.grey), 'grey'); add(box(0.08, 0.9, 0.08, -0.7, r + 0.1, -h + 2.2, TONES.grey), 'grey');
  add(wheels(W / 2 - 0.02, r, b.axles.map(a => -h + a), 'grey', 0.26, b.axles.map(a => -h + a)), 'dark');
  // The container: 20 or 40 feet long, 2.44 m wide and 2.59 m tall, with ribs along its sides and doors at the back.
  const cl = b.box === 40 ? 12.19 : 6.06, ch = 2.59, cz = h - 0.1 - cl / 2, cy = deck + 0.12 + ch / 2;
  add(box(2.44, ch, cl, 0, cy, cz), 'paint');
  for (let k = 0, n = Math.round(cl / 0.27); k <= n; k++) for (const s of [-1, 1]) add(box(0.03, ch - 0.14, 0.05, s * 1.225, cy, cz - cl / 2 + 0.12 + (k * (cl - 0.24)) / n, 0x3a3d40), 'grey');
  for (const s of [-1, 1]) add(box(0.03, ch - 0.2, 0.03, s * 0.3, cy, cz + cl / 2 + 0.02, 0x3a3d40), 'grey'); for (const s of [-1, 1]) add(box(0.08, 0.08, cl, s * 1.18, deck + 0.13 + ch, cz, 0x3a3d40), 'grey');
  return sort(parts);
}

/** fine: the close-up version, drawn for the few vehicles nearest the camera. */
export function build(b: Body, fine = false): Shape { return b.type === 'car' ? carShape(b, fine) : b.type === 'lorry' ? lorryShape(b, fine) : b.type === 'rider' ? riderShape(b, fine) : busShape(b, fine); }

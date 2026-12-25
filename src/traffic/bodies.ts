import { busShape } from './buses.ts';
import { FITTED, loadOf } from './loads.ts';
import { riderShape } from './riders.ts';
import { seatedShape } from './pmds.ts';
import { eased, egg, lens, tube, turned, tyre, at as stationAt } from './round.ts';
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
  plate?: G;
  /** Buses: the service number and destination, as pieces of the sign sheet (services.ts). */
  sign?: G;
  /** Vans and box lorries: where an advertisement can go on each side, shown only on some of them. */
  ad?: G }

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
  /** An ambulance: light bars, a roof unit, a chequered band and green crosses. */
  rescue?: boolean;
  /** A race rival's kit. */
  race?: RaceKit;
}
/** Lorries and prime movers: a cab, a chassis and something on the back. */
export interface LorryBody {
  type: 'lorry';
  L: number; W: number; r: number;
  cab: { L: number; W: number; H: number; screen: number; slope: number; pod?: number; round?: number };
  axles: number[];
  /** fifth: a prime mover's coupling, for a trailer drawn on its own (TrailerBody). */
  load: 'box' | 'canvas' | 'flat' | 'crane' | 'tipper' | 'mixer' | 'container' | 'fifth' | 'dump' | 'refuse' | 'tanker' | 'fire' | 'tow' | 'bucket' | 'stake';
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
  /** Which sign it shows when it is on no public service. */
  school?: boolean; hire?: boolean;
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
  /** A personal mobility device ridden sitting down (see pmds.ts). */ seated?: 'mobility' | 'saddle';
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

export function bare(g: G, hex?: number): G {
  const out = g.index ? g.toNonIndexed() : g; if (out.attributes.uv) out.deleteAttribute('uv'); out.clearGroups(); if (!out.attributes.normal) out.computeVertexNormals();
  if (hex !== undefined) { const c = new THREE.Color(hex), n = out.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3); out.setAttribute('color', new THREE.BufferAttribute(a, 3)); }
  return out;
}
/** One material's faces out of a skinned surface. */
function part(m: THREE.Mesh, k: number, hex?: number): G | null { const g = m.geometry, r = g.groups[k]; if (!r || !r.count) return null; const o = new THREE.BufferGeometry(); o.setAttribute('position', g.attributes.position); o.setAttribute('normal', g.attributes.normal); o.setIndex(Array.from(g.index!.array.slice(r.start, r.start + r.count))); return bare(o, hex); }
export const box = (w: number, h: number, d: number, x: number, y: number, z: number, hex?: number, yaw = 0, pitch = 0) => { const g = new THREE.BoxGeometry(w, h, d); if (pitch) g.rotateX(pitch); if (yaw) g.rotateY(yaw); g.translate(x, y, z); return bare(g, hex); };
export const cyl = (r: number, len: number, x: number, y: number, z: number, hex: number, axis: 'x' | 'z' = 'x', seg = 16) => { const g = new THREE.CylinderGeometry(r, r, len, seg); if (axis === 'x') g.rotateZ(Math.PI / 2); else g.rotateX(Math.PI / 2); g.translate(x, y, z); return bare(g, hex); };
const merge = (gs: (G | null)[]) => { const ok = gs.filter((g): g is G => !!g && g.attributes.position.count > 0); return ok.length ? mergeGeometries(ok) : bare(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([], 3)).setAttribute('normal', new THREE.Float32BufferAttribute([], 3)), 0); };

/** Marks a part as turning with a wheel whose axle is at height y, z along the body: the fleet's shader spins it (HUB in fleet.ts). Everything else has a hub of 0, 0. */
export function onHub(g: G, y: number, z: number): G { const n = g.attributes.position.count, a = new Float32Array(n * 2); for (let i = 0; i < n; i++) a.set([y, z], i * 2); g.setAttribute('hub', new THREE.BufferAttribute(a, 2)); return g; }
export function wheels(xOut: number, r: number, at: number[], rim: Tone = 'silver', width = 0.22, twin: number[] = []): G[] {
  return at.flatMap(z => [-1, 1].flatMap(s => { const x = s * (xOut - width / 2), out = [cyl(r, width, x, r, z, 0x161719, 'x', 20), cyl(r * 0.64, 0.02, x + s * (width / 2 + 0.004), r, z, TONES[rim as keyof typeof TONES] ?? TONES.grey, 'x', 14), cyl(r * 0.22, 0.03, x + s * (width / 2 + 0.012), r, z, TONES.dark, 'x', 8),
    ...[0, 1].map(k => box(0.008, k ? r * 0.17 : r * 1.12, k ? r * 1.12 : r * 0.17, x + s * (width / 2 + 0.015), r, z, TONES.dark))]; // gaps between spokes, so it can be seen turning
    if (twin.includes(z)) out.push(cyl(r, width, x - s * (width + 0.03), r, z, 0x161719, 'x', 16)); return out.map(g => onHub(g, r, z)); }));
}
/**
 * Wheels for the close-up version: a tyre with rounded shoulders, then either a cast rim with shaped spokes over a brake disc
 * (cars), or a dished steel disc with hand holes, nuts and a hub (spokes 0: lorries and buses, whose front hubs stand out and whose back
 * ones sit deep). They are merged with the rest of the trim and turned by the shader.
 */
export function fineWheels(xOut: number, r: number, places: number[], rim: Tone = 'silver', width = 0.22, spokes = 5, twin: number[] = []): { g: G; c: Tone }[] {
  const out: { g: G; c: Tone }[] = [], rc = TONES[rim as keyof typeof TONES] ?? TONES.grey, bead = r * 0.69, seg = spokes ? 24 : 20;
  for (const z of places) for (const s of [-1, 1]) {
    const x = s * (xOut - width / 2), h = width / 2, put = (g: G, hex: number, c: Tone = 'dark') => { g.translate(x, r, z); out.push({ g: onHub(bare(g, hex), r, z), c }); };
    put(tyre(r, width, bead, seg), 0x17181a);
    if (spokes) {
      put(turned([[bead * 0.96, -h * 0.8], [bead * 0.9, 0], [bead * 0.95, h * 0.72]], seg, s), 0x202226); put(turned([[bead * 0.94, h * 0.66], [bead * 0.96, h * 0.88], [bead * 1.03, h * 0.9]], seg, s), rc, 'silver'); // barrel and lip
      put(turned([[r * 0.16, h * 0.18], [r * 0.5, h * 0.18], [r * 0.5, h * 0.05]], 20, s), 0x6d7278, 'silver'); put(turned([[bead * 0.92, 0.0], [0.01, 0.0]], 18, s), 0x101113); // brake disc, dark behind it
      const twinSpoke = spokes <= 5, n = twinSpoke ? spokes * 2 : spokes; for (let k = 0; k < n; k++) { const a = twinSpoke ? (Math.floor(k / 2) / spokes) * Math.PI * 2 + (k % 2 ? 0.15 : -0.15) : (k / n) * Math.PI * 2, a0 = twinSpoke ? (Math.floor(k / 2) / spokes) * Math.PI * 2 + (k % 2 ? 0.1 : -0.1) : a, w = twinSpoke ? 0.017 : Math.min(0.028, 0.19 / n);
        put(tube([stationAt(s * h * 0.62, Math.sin(a0) * r * 0.12, Math.cos(a0) * r * 0.12, 0.016, w * 1.25), stationAt(s * h * 0.74, Math.sin(a) * r * 0.4, Math.cos(a) * r * 0.4, 0.014, w), stationAt(s * h * 0.8, Math.sin(a) * bead * 0.96, Math.cos(a) * bead * 0.96, 0.012, w * 1.15)], 6, 1, 3, 0), rc, 'silver'); }
      put(turned([[r * 0.17, h * 0.5], [r * 0.165, h * 0.78], [r * 0.1, h * 0.84], [0.002, h * 0.86]], 14, s), rc, 'silver');
    } else {
      const rear = twin.includes(z), face = rear ? -0.15 : 0.45, hub = rear ? 0.75 : 1.02, paint = 0xb9bec2;
      put(turned([[bead * 1.04, h * 0.92], [bead * 0.96, h * 0.9], [bead * 0.9, h * 0.55], [bead * 0.84, h * face], [r * 0.36, h * (face + 0.16)], [r * 0.27, h * (face + 0.16)]], seg, s), paint, 'silver'); put(turned([[r * 0.27, h * (face + 0.1)], [r * 0.2, h * hub], [r * 0.12, h * (hub + 0.08)], [0.002, h * (hub + 0.08)]], 14, s), 0x83898e, 'silver');
      for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; put(egg(0.012, r * 0.055, r * 0.055, s * h * (face + 0.06), Math.sin(a) * r * 0.49, Math.cos(a) * r * 0.49, 8), 0x0e0f10); } for (let k = 0; k < 10; k++) { const a = (k / 10) * Math.PI * 2; put(new THREE.CylinderGeometry(0.014, 0.014, 0.035, 6).rotateZ(Math.PI / 2).translate(s * h * (face + 0.22), Math.sin(a) * r * 0.315, Math.cos(a) * r * 0.315), 0x6a6f74, 'silver'); }
      if (rear) { const g = turned([[bead, -h * 0.9], [r * 0.95, -h], [r, -h * 0.8], [r, h * 0.8], [r * 0.95, h], [bead, h * 0.9]], 16, 1); g.translate(-s * (width + 0.03), 0, 0); put(g, 0x161719); }
    }
  }
  return out;
}
/** A flat plate across the middle of an end, with texture coordinates for the plate sheet. */
export function plateQuad(p: Panel, end: -1 | 1, faceAt: (x: number, y: number) => number): G {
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
/** The part of a corner lamp on the side of the body, from the end of the car (z0) back to a rounded tip (z1). */
function lampWrap(z0: number, z1: number, y0: number, y1: number, side: number, out: (z: number, y: number) => number, lift: number): G {
  const nu = 10, nv = 4, pos: number[] = [], idx: number[] = [], ym = (y0 + y1) / 2, hy = (y1 - y0) / 2;
  for (let i = 0; i <= nu; i++) { const u = i / nu, tall = Math.sqrt(Math.max(0.0004, 1 - u ** 3)), z = z0 + (z1 - z0) * u; for (let j = 0; j <= nv; j++) { const y = ym + hy * tall * ((2 * j) / nv - 1); pos.push(side * (out(z, y) + lift), y, z); } }
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * (nv + 1) + j, b = a + nv + 1; if (side * (z1 - z0) < 0) idx.push(a, b, a + 1, b, b + 1, a + 1); else idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
/** The close-up extras for a lamp, grille or plate panel on a car's front (end -1) or back (end 1). */
export function finePanel(p: Panel, end: -1 | 1, faceAt0: (x: number, y: number) => number, edge: number, tip: number, out: (z: number, y: number) => number, add: (g: G | G[] | null, c: Tone, hex?: number) => void, plates: G[]) {
  let faceAt = faceAt0; const d = p.d ?? 0.012, sub = (x0: number, x1: number, y0: number, y1: number, c: Tone, dd: number) => panel({ x: [x0, x1], y: [y0, y1], c, d: dd }, end, faceAt);
  const [x0, x1] = p.x, [y0, y1] = p.y, hgt = y1 - y0, wid = x1 - x0;
  if (p.c === 'plate') { add(panel({ ...p, x: [p.x[0] - 0.012, p.x[1] + 0.012], y: [y0 - 0.012, y1 + 0.012], c: 'black', d: Math.max(0.004, d - 0.004) }, end, faceAt), 'black'); plates.push(plateQuad(p, end, faceAt)); return; }
  if (p.c === 'head' || p.c === 'tail') {
    // A rounded lens in a black surround, with the parts of the lamp showing through it. Lamps at the corners wrap round onto the sides.
    // The lens stays on the end of the car: it stops where the corner turns away, and its surround never climbs onto the bonnet or boot.
    const ends = faceAt, wraps = x0 >= 0 && p.x[1] > edge * 0.8 && hgt < 0.2; let x1 = p.x[1]; while (x1 > Math.max(0, x0) + 0.08 && Math.abs(ends(x1, (y0 + y1) / 2) - ends(Math.max(0, x0), (y0 + y1) / 2)) > 0.11) x1 -= 0.005;
    { const top = y1 - 0.012, base = ends(Math.max(0, x0), y0); faceAt = (x, y) => { const z = ends(Math.min(x, x1), Math.min(top, Math.max(y0, y))); return end < 0 ? Math.min(z, base + 0.13) : Math.max(z, base - 0.13); }; }
    const inner = x0 < 0 ? 0 : x0, ym = (y0 + y1) / 2, rnd = (a: number, b: number, c0: number, c1: number, dd: number, corner = 1, bulge = 0.004) => lens({ x: [a, b], y: [c0, c1], d: dd }, end, faceAt, bulge, corner, false, false);
    add(lens({ x: [x0 - 0.015, x1 + (wraps ? 0 : 0.015)], y: [y0 - 0.014, y1 + 0.014], d: Math.max(0.004, d - 0.006) }, end, faceAt, 0, 0.8, wraps), 'black'); add(lens({ x: [x0 < 0 ? -x1 : x0, x1], y: p.y, d }, end, faceAt, 0.009, 0.8, wraps), p.c);
    if (p.c === 'head') { const n = wid > hgt * 2.6 ? 2 : 1, q = hgt * 0.29; for (let k = 0; k < n; k++) { const c = inner + (x1 - inner) * (n === 1 ? 0.42 : 0.24 + k * 0.27); add(rnd(c - q, c + q, ym - q, ym + q, d + 0.007), 'dark'); add(rnd(c - q * 0.72, c + q * 0.72, ym - q * 0.72, ym + q * 0.72, d + 0.01, 1, 0.012), 'chrome'); }
      add(rnd(x1 - wid * 0.34, x1 - 0.015, y0 + hgt * 0.1, y0 + hgt * 0.1 + Math.max(0.012, hgt * 0.2), d + 0.008), 'amber'); }
    else if (hgt > (x1 - inner) * 1.3) { // a tall lamp: brake light above, then an amber and a white segment
      for (const [a, c, hex] of [[0.3, 'amber', 0x6a3408], [0.08, 'white', undefined]] as const) add(lens({ x: [inner + 0.014, x1 - 0.014], y: [y0 + hgt * a, y0 + hgt * (a + 0.17)], d: d + 0.012 }, end, faceAt, 0.003, 0.7), c, hex); }
    else { add(rnd(inner + 0.012, x1 - 0.012, ym - hgt * 0.04, ym + hgt * 0.04, d + 0.009), 'black'); if (x0 >= 0) { add(rnd(inner + 0.015, inner + wid * 0.3, y0 + hgt * 0.1, y0 + hgt * 0.38, d + 0.006), 'white'); add(rnd(inner + wid * 0.36, inner + wid * 0.72, y0 + hgt * 0.1, y0 + hgt * 0.38, d + 0.006), 'amber', 0x6a3408); } }
    if (wraps) { const near = tip - end * 0.012, far = faceAt(x1, ym) - end * (0.06 + hgt * 0.8); for (const s of [-1, 1]) { add(lampWrap(near, far - end * 0.015, y0 - 0.012, y1 + 0.012, s, out, 0.004), 'black'); add(lampWrap(near, far, y0, y1, s, out, 0.009), p.c); } }
    return;
  }
  if ((p.c === 'black' || p.c === 'dark') && hgt > 0.05) add(lens({ x: p.x, y: p.y, d }, end, faceAt, 0, 0.45), p.c); else add(panel(p, end, faceAt), p.c);
  // A grille gets slats across it.
  if (p.c === 'black' && hgt >= 0.08 && wid >= 0.2 && end < 0) for (let y = y0 + 0.022; y < y1 - 0.015; y += 0.036) add(sub(x0 < 0 ? x0 + 0.02 : x0 + 0.015, x1 - 0.02, y, y + 0.011, 'dark', d + 0.005), 'dark', 0x2c3036);
}
/** A panel that hugs the front (end -1) or back (end 1) of a body whose width along the car is `wide(z)`. */
export function panel(p: Panel, end: -1 | 1, faceAt: (x: number, y: number) => number): G[] {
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
/** Where one piece is part of a cyclist's leg, the others are marked as not. */
function legs(parts: { g: G; c: Tone }[]) { if (parts.some(p => p.g.attributes.limb)) for (const p of parts) if (!p.g.attributes.limb && p.c !== 'paint' && p.c !== 'head' && p.c !== 'tail') p.g.setAttribute('limb', new THREE.BufferAttribute(new Float32Array(p.g.attributes.position.count * 4), 4)); }
export function sort(parts: { g: G; c: Tone }[], plates: G[] = []): Shape {
  const pick = (want: (c: Tone) => boolean, colour: boolean) => merge(parts.filter(p => want(p.c)).map(p => colour && !p.g.attributes.color ? bare(p.g, TONES[p.c as keyof typeof TONES]) : stripColour(bare(p.g), !colour)));
  const out: Shape = { paint: pick(c => c === 'paint', false), trim: (parts.filter(p => p.c !== 'paint' && p.c !== 'head' && p.c !== 'tail' && !p.g.attributes.hub).forEach(p => { p.g = onHub(bare(p.g), 0, 0); }), legs(parts), pick(c => c !== 'paint' && c !== 'head' && c !== 'tail', true)), tail: pick(c => c === 'tail', false), head: pick(c => c === 'head', false) };
  if (plates.length) out.plate = mergeGeometries(plates); return out;
}

/** A race rival's body kit and livery. ink: the stripes and the number; trim: the kit's accents; glow: the light under the car. */
export interface RaceKit { number: string; wing: 'gt' | 'tall' | 'duck'; stripe: 'twin' | 'wide' | 'offset'; ink: number; trim: number; glow: number; rim: Tone; scoop: boolean }
/** What the race parts need to know about the body they go on. */
interface Skin { fine: boolean; Z(f: number): number; deck(z: number): number; roofY(z: number): number; out(z: number, y: number): number; wide(z: number): number; low: number; fa: number; ra: number; R: number; r0: number; r1: number; tumble: number }
/** Which of a figure's seven bars are lit: top, upper right, lower right, bottom, lower left, upper left, middle. */
const BARS: Record<string, string> = { 0: '1111110', 1: '0110000', 2: '1101101', 3: '1111001', 4: '0110011', 5: '1011011', 6: '1011111', 7: '1110000', 8: '1111111', 9: '1111011' };
/** Each lit bar as a box in a figure one unit tall and 0.56 wide: x0, x1, y0, y1. */
function figure(ch: string): [number, number, number, number][] { const w = 0.56, t = 0.16, all: [number, number, number, number][] = [[0, w, 1 - t, 1], [w - t, w, 0.5, 1], [w - t, w, 0, 0.5], [0, w, 0, t], [0, t, 0, 0.5], [0, t, 0.5, 1], [0, w, 0.5 - t / 2, 0.5 + t / 2]]; return all.filter((_, i) => BARS[ch][i] === '1'); }
/** Race parts: a wing, a splitter, skirts, flared arches, a diffuser, big exhausts, stripes and numbers. The stripes and numbers follow the body's own curves. */
function raceParts(b: CarBody, k: RaceKit, s: Skin, add: (g: G | G[] | null, c: Tone, hex?: number) => void) {
  const { W } = b, { Z, deck, roofY, out, wide, low, fa, ra, R, r0, r1, fine } = s, coal = 0x17191c, lift = fine ? 0.012 : 0.022, crown = (x: number, w: number) => 0.03 - 0.022 * Math.min(1, Math.abs(x) / (w * 0.78));
  /** A piece of livery lying on the bonnet, roof or boot. */
  const flat = (x0: number, x1: number, z0: number, z1: number, up: number, hex: number, roof = false) => { const v: number[] = [], n = Math.max(1, Math.ceil((z1 - z0) / 0.09)), m = Math.max(1, Math.ceil((x1 - x0) / 0.2)), pt = (i: number, j: number): P => { const x = x0 + ((x1 - x0) * i) / m, z = z0 + ((z1 - z0) * j) / n; return [x, (roof ? roofY(z) + 0.026 - 0.008 * Math.min(1, Math.abs(x) / 0.35) : deck(z) + crown(x, wide(z))) + up, z]; };
    for (let j = 0; j < n; j++) for (let i = 0; i < m; i++) { const a = pt(i, j), c = pt(i + 1, j), d = pt(i + 1, j + 1), e = pt(i, j + 1); v.push(...a, ...e, ...c, ...c, ...e, ...d); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); add(g, 'white', hex); };
  const bands: [number, number][] = k.stripe === 'twin' ? [[-0.3, -0.09], [0.09, 0.3]] : k.stripe === 'wide' ? [[-0.24, 0.24]] : [[0.16, 0.46], [0.5, 0.55]];
  for (const [x0, x1] of bands) { flat(x0, x1, Z(0.05), Z(r0) - 0.03, lift, k.ink); flat(x0, x1, Z(b.s) + 0.03, Z(b.e) - 0.05, lift, k.ink, true); if (Z(1) - Z(r1) > 0.25) flat(x0, x1, Z(r1) + 0.03, Z(1) - 0.1, lift, k.ink); }
  // Numbers: on a pale patch on each front door and on the roof.
  const door = (fa + ra) / 2 - 0.18, tall = 0.3, y0 = low + (deck(door) - low) * 0.42, y1 = y0 + tall, wideN = k.number.length * 0.56 * tall + (k.number.length - 1) * 0.06, lay = (put: (x0: number, x1: number, y0: number, y1: number) => void, size: number) => { let x = -(k.number.length * 0.56 * size + (k.number.length - 1) * size * 0.2) / 2; for (const ch of k.number) { for (const [p, q, u, v] of figure(ch)) put(x + p * size, x + q * size, u * size, v * size); x += size * 0.76; } };
  /** A piece on the side, in rows, so it follows the curve of the doors. */
  const side0 = (z0: number, z1: number, lo: number, hi: number, side: number, up: number, hex: number, across = 4) => { const n = Math.max(1, Math.ceil((hi - lo) / 0.05)); for (let i = 0; i < n; i++) add(sideStrip(z0, z1, lo + ((hi - lo) * i) / n, lo + ((hi - lo) * (i + 1)) / n, side, out, up, across), 'white', hex); };
  for (const side of [-1, 1]) { side0(door - wideN / 2 - 0.08, door + wideN / 2 + 0.08, y0 - 0.05, y1 + 0.05, side, lift * 0.8, 0xf4f4f0); lay((x0, x1, a, c) => { const z0 = door - side * x0, z1 = door - side * x1; side0(Math.min(z0, z1), Math.max(z0, z1), y0 + a, y0 + c, side, lift * 1.5, 0x0c0d10, 1); }, tall);
    // A band along the sill, rising to the back.
    for (const [u, w2, hex] of [[0.1, 0.09, k.trim], [0.21, 0.035, k.ink]] as const) side0(fa + R + 0.06, ra - R - 0.06, low + u, low + u + w2, side, lift * 0.6, hex, 8); }
  if (b.e - b.s > 0.14) { const zc = (Z(b.s) + Z(b.e)) / 2, size = Math.min(0.5, (Z(b.e) - Z(b.s)) * 0.62); flat(-size * 0.8, size * 0.8, zc - size * 0.62, zc + size * 0.62, lift * 1.6, 0xf4f4f0, true); lay((x0, x1, a, c) => flat(x0, x1, zc + size / 2 - c, zc + size / 2 - a, lift * 2.4, 0x0c0d10, true), size); }
  // The kit: splitter, skirts, canards, flared arches, diffuser, tow strap and exhausts.
  add(box(W * 0.95, 0.03, 0.3, 0, low - 0.05, Z(0) + 0.1), 'black', coal); add(box(W * 0.9, 0.012, 0.03, 0, low - 0.03, Z(0) - 0.045), 'white', k.trim); for (const x of [-0.45, 0.45]) add(box(0.015, 0.14, 0.015, x, low + 0.03, Z(0) - 0.03), 'grey', 0x5a5e63);
  for (const side of [-1, 1]) { const long = ra - fa - 2 * R - 0.06; add(box(0.12, 0.06, long, side * (W / 2 - 0.01), low - 0.05, (fa + ra) / 2), 'black', coal); add(box(0.012, 0.02, long, side * (W / 2 + 0.052), low - 0.04, (fa + ra) / 2), 'white', k.trim);
    for (const c of [fa, ra]) { const g = new THREE.TorusGeometry(R + 0.03, 0.045, fine ? 8 : 5, fine ? 24 : 12, Math.PI); g.scale(1, 1, 1.5); g.rotateY(Math.PI / 2); g.translate(side * (W / 2 - 0.02), b.r, c); add(bare(g), 'paint'); }
    if (fine) for (const y of [0.16, 0.27]) add(box(0.13, 0.012, 0.2, side * (wide(Z(0.05)) + 0.02), low + y, Z(0.055), undefined, 0, 0.2), 'black', coal);
    const x = side * W * 0.29; add(cyl(0.055, 0.2, 0, 0, 0, 0xc4c9ce, 'z', 14).translate(x, low + 0.02, Z(1)), 'chrome'); add(cyl(0.044, 0.01, 0, 0, 0, 0x050506, 'z', 14).translate(x, low + 0.02, Z(1) + 0.101), 'black'); }
  add(box(W * 0.78, 0.03, 0.34, 0, low - 0.04, Z(1) - 0.08), 'black', coal); for (let i = -2; i <= 2; i++) add(box(0.018, 0.13, 0.32, i * 0.19, low - 0.01, Z(1) - 0.05), 'black', coal);
  add(box(0.05, 0.1, 0.02, -W * 0.3, low + 0.07, Z(0) - 0.03), 'orange', 0xd01818);
  if (k.scoop) { const z = Z(r0 * 0.62), w = 0.42, y = deck(z) + 0.05, slope = Math.atan2(deck(z + 0.2) - deck(z - 0.2), 0.4); add(box(w, 0.07, 0.44, 0, y, z, undefined, 0, -slope - 0.06), 'paint'); add(box(w - 0.05, 0.045, 0.02, 0, y - Math.sin(slope) * 0.22 + 0.016, z - 0.222), 'black', 0x050506); }
  if (fine) for (const side of [-1, 1]) for (let i = 0; i < 3; i++) flat(side * 0.55 - 0.11, side * 0.55 + 0.11, Z(r0 * 0.5) + i * 0.09, Z(r0 * 0.5) + i * 0.09 + 0.045, lift, 0x0b0c0e);
  // The wing.
  const zb = Z(1) - 0.16, boot = deck(zb) + 0.02; if (k.wing === 'duck') { add(box(W * 0.8, 0.07, 0.24, 0, boot + 0.055, zb + 0.02, undefined, 0, 0.42), 'paint'); add(box(W * 0.8, 0.014, 0.03, 0, boot + 0.115, zb + 0.135), 'white', k.trim); }
  else { const up = k.wing === 'gt' ? 0.34 : 0.22, span = k.wing === 'gt' ? W * 0.98 : W * 0.86; add(box(span, 0.03, 0.3, 0, boot + up, zb + 0.06, undefined, 0, 0.14), 'black', coal); if (k.wing === 'gt') add(box(span * 0.98, 0.022, 0.12, 0, boot + up + 0.055, zb + 0.24, undefined, 0, 0.5), 'white', k.trim);
    for (const side of [-1, 1]) { add(box(0.018, 0.19, 0.38, side * span / 2, boot + up + 0.01, zb + 0.08), 'white', k.trim); add(box(0.022, up, 0.15, side * 0.42, boot + up / 2, zb + 0.02), 'black', coal); } }
}

/** The top line as built. The nose and tail are tall enough to carry their lamps on an upright face, as on a real car, not on the slope of the bonnet.
 * From the nose the bonnet rises to the windscreen, steepest at the front and flatter towards the glass: it never dips behind the lamps or curls up. */
export function topLine(b: CarBody): [number, number][] {
  const lampTop = (ps: Panel[]) => Math.max(0, ...ps.filter(p => p.c !== 'plate').map(p => p.y[1])) + 0.025, nose = Math.max(b.top[0][1], lampTop(b.front)), tail = lampTop(b.rear), glass = b.roof[0][0], cowl = Math.max(spline(b.top, glass), nose + 0.035);
  const over: [number, number][] = []; for (const p of [[0, nose], ...b.top.filter(([f]) => f > 0.05 && f < glass - 0.02), [glass, cowl]] as [number, number][]) { const slope = (m: [number, number], n: [number, number]) => (n[1] - m[1]) / (n[0] - m[0]); while (over.length > 1 && slope(over[over.length - 2], over[over.length - 1]) <= slope(over[over.length - 1], p)) over.pop(); over.push(p); }
  // Even steps along that line, so the curve drawn through them can't overshoot.
  const at = (f: number) => { let i = 0; while (i < over.length - 2 && over[i + 1][0] < f) i++; const [p, q] = [over[i], over[i + 1]]; return p[1] + ((q[1] - p[1]) * (f - p[0])) / (q[0] - p[0]); }, bonnet = Array.from({ length: 9 }, (_, k): [number, number] => [(glass * k) / 8, at((glass * k) / 8)]);
  return [...bonnet, ...b.top.filter(([f]) => f > glass + 0.02).map(([f, y]): [number, number] => [f, f >= 0.95 ? Math.max(y, tail - ((1 - f) / 0.05) * 0.01) : Math.max(y, f < 0.6 ? cowl : 0)])];
}
function carShape(b: CarBody, fine = false): Shape {
  const { L, W, r } = b, h = L / 2, Z = (f: number) => -h + f * L, F = (z: number) => (z + h) / L;
  const plan = b.plan ?? [[0, 0.8], [0.02, 0.9], [0.06, 0.965], [0.16, 0.995], [0.5, 1], [0.86, 0.995], [0.95, 0.96], [0.985, 0.9], [1, 0.84]];
  const tops = topLine(b);
  const wide = (z: number) => (W / 2) * spline(plan, F(z)), deck = (z: number) => spline(tops, F(z)), low = b.low ?? 0.24;
  const fa = Z(0) + b.fo, ra = fa + b.wb, R = r + 0.05, arch = (z: number) => { const n = Math.min(Math.abs(z - fa), Math.abs(z - ra)); return n < R ? r + Math.sqrt(R * R - n * n) : -9; };
  const parts: { g: G; c: Tone }[] = [], add = (g: G | G[] | null, c: Tone, hex?: number) => { for (const x of [g].flat()) if (x) parts.push({ g: hex === undefined ? x : bare(x, hex), c }); }, plates: G[] = [];

  // Lower body: rows nose to tail, closer together round the wheels so the arches are round.
  const zs = new Set<number>([Z(0), Z(0) + 0.025, Z(0) + 0.07, Z(0) + 0.15, Z(1) - 0.15, Z(1) - 0.07, Z(1) - 0.025, Z(1)]);
  for (let z = Z(0) + 0.3; z < Z(1) - 0.25; z += fine ? 0.1 : 0.28) zs.add(z);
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
  // On a tall van the side glass stops at the driver's eye line and the windscreen at a painted header, as nobody needs to see out higher than that.
  const roomy = Math.max(...keys.map(k => k[1])) - deck(Z(0.4)) > 0.68, screenTop = deck(Z(r0)) + 0.82; if (roomy) { let f = r0; while (f < b.s && spline(keys, f) < screenTop) f += 0.002; cut.add(f); f = r1; while (f > b.e && spline(keys, f) < deck(Z(r1)) + 0.72) f -= 0.002; cut.add(f); }
  const cz = [...cut].filter(f => f >= r0 && f <= r1).sort((p, q) => p - q).map(Z), tumble = b.tumble ?? 0.16, top = Math.max(...keys.map(k => k[1]));
  const cabin = cz.map(z => { const y = roofY(z), sill = deck(z) - 0.012, q = Math.min(1, Math.max(0, (y - sill) / Math.max(0.3, top - sill))), foot = wide(z) - 0.035, wt = foot - tumble * q - 0.015;
    const hi = y - 0.045 * q, lit = roomy ? Math.min(hi - 0.002 * q, sill + 0.6) : sill + (hi - sill) * 0.6, k = hi - sill > 1e-6 ? (lit - sill) / (hi - sill) : 0;
    return mirror([[foot, sill], [foot + (wt + 0.015 - foot) * k, lit], [wt + 0.015, hi], [wt - 0.05 * q, y], [wt * 0.5, y + 0.02 * q], [0, y + 0.026 * q]], z); });
  const pillar = b.pillars === 'black' ? 2 : 0, roofT = b.roofTone === 'black' ? 2 : b.roofTone === 'glass' ? 1 : 0;
  const inWindow = (f: number) => b.windows.some(([p, q]) => f > p + 1e-4 && f < q - 1e-4);
  const cab = skin(cabin, (i, j) => { const f = (F(cz[i]) + F(cz[i + 1])) / 2, col = Math.min(j, 9 - j), yy = roofY((cz[i] + cz[i + 1]) / 2), header = roomy && (f < b.s ? yy > screenTop : f > b.e && yy > deck(Z(r1)) + 0.72);
    if (col === 0) return inWindow(f) ? 1 : pillar; if (col === 1) return !roomy && inWindow(f) ? 1 : pillar; if (header) return pillar; if (col === 2) return f < b.s || f > b.e ? pillar : roofT === 1 ? 2 : roofT; return f < b.s || f > b.e ? 1 : roofT; }, [new THREE.MeshBasicMaterial(), new THREE.MeshBasicMaterial(), new THREE.MeshBasicMaterial()]);
  add(part(cab, 0), 'paint'); add(part(cab, 1), 'glass'); add(part(cab, 2), 'black');

  // The front and back faces, for the lamps and grilles to sit on. A panel wider than the body stops at its widest point rather than wandering down the side.
  const face = (end: -1 | 1) => (x: number, y: number) => { x = Math.min(x, W / 2 - 0.012); let z = end < 0 ? Z(0) : Z(1); for (let k = 0; k < 200 && (wide(z) < x + 0.01 || deck(z) < y + 0.01); k++) z -= end * 0.01; const fits = (q: number) => wide(q) >= x + 0.01 && deck(q) >= y + 0.01; let a = z, b = z + end * 0.01; if (fits(a) && !fits(b)) for (let k = 0; k < 7; k++) { const m = (a + b) / 2; if (fits(m)) a = m; else b = m; } /* to a tenth of a millimetre, so lamps lie smoothly */ return a + end * 0.006; };
  const edge = wide(Z(0.06));
  for (const p of b.front) if (fine) finePanel(p, -1, face(-1), edge, Z(0), out, add, plates); else add(panel(p, -1, face(-1)), p.c);
  for (const p of b.rear) if (fine) finePanel(p, 1, face(1), wide(Z(0.94)), Z(1), out, add, plates); else add(panel(p, 1, face(1)), p.c);
  // Bumpers, mirrors, the black underside and wheels.
  add(box(W * 0.9, 0.12, L - 0.4, 0, low + 0.02, 0, TONES.black), 'black');
  // Behind each bumper, out of sight until it comes off: a steel beam on a dark bulkhead.
  if (fine) for (const e of [-1, 1]) { const z = e < 0 ? Z(0) : Z(1); add(box(W * 0.82, 0.34, 0.02, 0, low + 0.2, z - e * 0.42, TONES.black), 'black'); add(box(W * 0.7, 0.09, 0.05, 0, low + 0.24, z - e * 0.375, TONES.grey), 'grey'); }
  const mz = Z(r0) + 0.28; if (!fine) for (const s of [-1, 1]) { add(box(0.15, 0.11, 0.2, s * (wide(mz) + 0.03), deck(mz) + 0.1, mz), 'paint'); add(box(0.13, 0.085, 0.01, s * (wide(mz) + 0.03), deck(mz) + 0.1, mz + 0.1, TONES.black), 'black'); }
  if (b.cladding) for (const s of [-1, 1]) { add(box(0.03, 0.12, ra - fa - 2 * R - 0.04, s * (W / 2 + 0.005), low + 0.08, (fa + ra) / 2, TONES.black), 'black'); }
  for (const [p, q, y, c] of b.strips ?? []) for (const s of [-1, 1]) { const z0 = Z(p), z1 = Z(q); add(box(0.02, 0.035, z1 - z0, s * (wide((z0 + z1) / 2) + 0.004), y, (z0 + z1) / 2, TONES[c as keyof typeof TONES]), c); }
  if (b.slide) for (const s of [-1, 1]) { const z0 = Z(b.windows[1]?.[0] ?? 0.5), z1 = Z(b.windows[b.windows.length - 1][1]); add(box(0.02, 0.03, z1 - z0, s * (wide((z0 + z1) / 2) + 0.004), deck((z0 + z1) / 2) - 0.05, (z0 + z1) / 2, TONES.black), 'black'); }
  if (b.rails) for (const s of [-1, 1]) { const z0 = Z(b.s) + 0.1, z1 = Z(b.e) - 0.05; add(box(0.035, 0.04, z1 - z0, s * (wide((z0 + z1) / 2) - tumble - 0.12), roofY((z0 + z1) / 2) + 0.02, (z0 + z1) / 2, TONES.black), 'black'); }
  if (b.bed) { const z0 = Z(b.bed) + 0.05, z1 = Z(1) - 0.06, w = wide((z0 + z1) / 2) * 2 - 0.16; add(box(w, 0.04, z1 - z0, 0, deck(z0) + 0.01, (z0 + z1) / 2, TONES.black), 'black'); add(box(w + 0.1, 0.06, 0.05, 0, deck(z0) + 0.03, z0 - 0.02, TONES.black), 'black'); }
  // The high brake light, at the top of the rear window, lying on the glass.
  { const f = Math.min(b.e + 0.018, (b.e + r1) / 2), z = Z(f), dz = 0.02, slope = Math.atan2(roofY(z + dz) - roofY(z - dz), 2 * dz), steep = Math.abs(slope) > 1.1, y = roomy ? Math.min(roofY(z), deck(Z(r1)) + 0.8) : roofY(z); add(box(0.36, 0.032, 0.03, 0, steep ? y - 0.02 : y + 0.026 + 0.012, steep ? Z(1) - (1 - r1) * L + 0.005 : z, undefined, 0, -slope), 'tail'); }
  // Underneath: a floor pan, the exhaust and its box, the fuel tank or battery, and the axles.
  if (fine) { add(box(W * 0.62, 0.04, b.wb * 0.86, 0, low - 0.02, (fa + ra) / 2, 0x1b1d20), 'dark'); for (const c of [fa, ra]) add(cyl(0.04, W - 0.45, 0, r, c, TONES.grey, 'x', 8), 'grey'); if (b.ev) add(box(W * 0.7, 0.09, b.wb * 0.7, 0, low - 0.05, (fa + ra) / 2, TONES.grey), 'grey'); else { add(cyl(0.032, ra + h - 0.9, 0.18, low - 0.03, (fa + Z(1)) / 2 + 0.1, TONES.grey, 'z', 8), 'grey'); add(box(0.42, 0.13, 0.5, 0.1, low - 0.03, Math.min(Z(1) - 0.4, ra + 0.6), TONES.silver), 'silver'); } }
  if (b.race) raceParts(b, b.race, { fine, Z, deck, roofY, out, wide, low, fa, ra, R, r0, r1, tumble }, add);
  if (b.rescue) {
    const BLUE = 0x3f8cff, GREEN = 0x128a4a, LIME = 0xd3e021, skinAt = (z: number, y: number) => { if (y <= deck(z)) return out(z, y); const sill = deck(z) - 0.012, foot = wide(z) - 0.035, hi = roofY(z) - 0.045; return foot - tumble * Math.min(1, (y - sill) / Math.max(0.1, hi - sill)); };
    const a = Z(0.31), e = Z(0.965), n = fine ? 17 : 9, w = (e - a) / n; for (const s of [-1, 1]) {
      // Two rows of squares below the waist, a green line at the roof, and a cross behind the window.
      for (let k = 0; k < n; k++) for (const row of [0, 1]) if (fine || (k + row) % 2 === 0) add(sideStrip(a + k * w, a + (k + 1) * w, 0.795 + row * 0.12, 0.915 + row * 0.12, s, out, 0.008, fine ? 2 : 1), 'white', (k + row) % 2 ? GREEN : LIME);
      if (!fine) add(sideStrip(a, e, 0.795, 1.035, s, out, 0.005, 4), 'white', GREEN); /* far away: a green band with yellow squares on it */
      add(sideStrip(Z(0.4), Z(0.97), 2.28, 2.36, s, skinAt, 0.014, fine ? 6 : 2), 'white', GREEN); const c = Z(0.8); add(sideStrip(c - 0.1, c + 0.1, 1.44, 2.04, s, skinAt, 0.016, 1), 'white', GREEN); add(sideStrip(c - 0.3, c + 0.3, 1.64, 1.84, s, skinAt, 0.018, 1), 'white', GREEN);
      if (fine) { add(box(0.05, 0.09, 0.3, s * (skinAt(Z(0.93), 2.44) + 0.015), 2.44, Z(0.93)), 'white', BLUE); add(box(0.03, 0.06, 0.14, s * (out(Z(0.075), 0.8) + 0.004), 0.8, Z(0.075)), 'white', BLUE); add(box(0.13, 0.05, 0.03, s * 0.2, 0.79, Z(0) - 0.022), 'white', BLUE); } }
    // A yellow bonnet panel, lying on the curve of the metal.
    const v: number[] = [], pt = (i: number, j: number): P => { const z = Z(0.03 + (0.115 * j) / 6), x = (i / 4 - 0.5) * 2 * wide(z) * 0.8; return [x, deck(z) + 0.034 - 0.026 * (Math.abs(x) / (wide(z) * 0.8)) ** 2, z]; }; const step = fine ? 1 : 2; for (let i = 0; i < 4; i += step) for (let j = 0; j < 6; j += step) for (const [p, q] of [[i, j], [i, j + step], [i + step, j + step], [i, j], [i + step, j + step], [i + step, j]]) v.push(...pt(p, q)); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); add(g, 'white', LIME);
    // On the roof: the main light bar over the cab, a cooling unit, and two lamps at the back.
    const bar = Z(0.365), up = roofY(bar); add(!fine ? box(W * 0.72, 0.13, 0.4, 0, up + 0.05, bar + 0.1) : eased(slab([[bar - 0.16, up - 0.12], [bar + 0.3, up + 0.02], [bar + 0.3, up + 0.13], [bar - 0.05, up + 0.13], [bar - 0.16, up + 0.03]], W * 0.72, 0.03)), 'white', 0xe6e6e1); for (const x of [-0.48, 0.48]) add(box(0.42, 0.1, 0.08, x, up + 0.045, bar - 0.13), 'white', BLUE); if (fine) add(box(0.42, 0.07, 0.06, 0, up + 0.04, bar - 0.13), 'white', 0xf4f7ff);
    add(!fine ? box(W * 0.62, 0.15, Z(0.75) - Z(0.49), 0, b.H + 0.07, Z(0.62)) : eased(slab([[Z(0.47), b.H - 0.02], [Z(0.76), b.H - 0.02], [Z(0.75), b.H + 0.14], [Z(0.5), b.H + 0.16]], W * 0.62, 0.05)), 'white', 0xdfe1df); for (const x of [-0.6, 0.6]) add(box(0.3, 0.09, 0.14, x, b.H + 0.05, Z(0.95)), 'white', BLUE);
    // The back doors: the gap between them, and a cross on each.
    if (fine) for (const x of [-0.42, 0.42]) { add(box(0.1, 0.32, 0.012, x, 0.93, Z(1) + 0.008), 'white', GREEN); add(box(0.32, 0.1, 0.012, x, 0.93, Z(1) + 0.01), 'white', GREEN); } if (fine) add(box(0.014, 1.5, 0.012, 0, 1.35, Z(1) + 0.008), 'black', 0x0a0b0d);
  }
  // A van without rear side windows has room for an advertisement on each side.
  const flat = b.slide && !b.rescue && b.windows[b.windows.length - 1][1] < 0.6 && !b.bed, ad = flat ? (() => { const a = Z(b.windows[b.windows.length - 1][1] + 0.05), e = Z(1) - 0.12, z = (a + e) / 2, long = Math.min(e - a, 2.6), y = deck(z) + Math.max(0.3, (roofY(z) - deck(z)) * 0.48), q = 1, foot = wide(z) - 0.035, wt = foot - tumble * q - 0.015, at = (v: number) => foot + (wt + 0.015 - foot) * Math.min(1, Math.max(0, (v - deck(z)) / (roofY(z) - 0.045 - deck(z)))) + 0.012; return advert(z, long, y, at(y - long / 8), at(y + long / 8)); })() : undefined;
  if (!fine) { add(wheels(W / 2 - 0.015, r, [fa, ra], b.rim ?? 'silver'), 'dark'); return { ...sort(parts), ad }; }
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
  if (b.roofTone !== 'glass') { const z = Z(b.e) - 0.12; add(box(0.05, 0.05, 0.16, 0, roofY(z) + 0.045, z, TONES.black), 'black'); }
  if (!b.ev) add(cyl(0.035, 0.18, 0, 0, 0, TONES.chrome, 'z', 10).translate(W * 0.28, low + 0.06, Z(1) - 0.04), 'chrome');
  return { ...sort(parts, plates), ad };
}

/** A side profile (z, y) extruded across the vehicle with rounded edges. */
export function slab(profile: [number, number][], width: number, round: number, x = 0): G {
  // The bevel grows the outline by `round` all round, so shrink it by as much first.
  const zs = profile.map(p => p[0]), ys = profile.map(p => p[1]), z0 = Math.min(...zs), z1 = Math.max(...zs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const fit = (v: number, a: number, b: number) => (a + b) / 2 + (v - (a + b) / 2) * Math.max(0.1, (b - a - 2 * round) / (b - a));
  const s = new THREE.Shape(); profile.forEach(([z, y], i) => { const p: [number, number] = [fit(z, z0, z1), fit(y, y0, y1)]; if (i) s.lineTo(...p); else s.moveTo(...p); });
  const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(0.01, width - 2 * round), bevelEnabled: round > 0, bevelThickness: round, bevelSize: round, bevelSegments: 4, curveSegments: 4 });
  g.translate(0, 0, -(width - 2 * round) / 2); g.rotateY(Math.PI / 2); g.translate(x, 0, 0);
  // rotateY(+90°) turns +z into +x and the profile's z into -z, so flip it back so the nose stays at -z.
  g.scale(1, 1, -1); return eased(flip(bare(g)));
}
/** Mirroring with a negative scale turns faces inside out; swap two corners of every triangle back. */
function flip(g: G): G { const p = g.attributes.position.array as Float32Array; for (let i = 0; i < p.length; i += 9) for (let k = 0; k < 3; k++) { const t = p[i + 3 + k]; p[i + 3 + k] = p[i + 6 + k]; p[i + 6 + k] = t; } g.computeVertexNormals(); return g; }

/** An advertisement panel on each side, four times as long as it is high, `x0` out from the middle at its foot and `x1` at its head. */
function advert(z: number, long: number, y: number, x0: number, x1: number): G {
  const h = long / 8, v: number[] = [], uv: number[] = []; for (const s of [-1, 1]) { const q = (u: number, up: number): [P, [number, number]] => [[s * (up ? x1 : x0), y + (up ? h : -h), z + -s * (u - 0.5) * long], [u, up]]; for (const [u, w] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { const [p, t] = q(u, w); v.push(...p); uv.push(...t); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); return g;
}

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
  add(box(c.W - 0.02, 0.42, 0.42, 0, r + 0.14, zf + 0.2, TONES.dark), 'dark'); add(box(c.W - 0.3, 0.16, 0.2, 0, r - 0.12, zf + 0.16, TONES.dark), 'dark'); for (const a of b.axles) add(cyl(0.08, W - 0.5, 0, r, -h + a, TONES.dark, 'x', fine ? 10 : 6), 'dark'); if (fine) { add(cyl(0.05, L - 3.2, 0, r + 0.02, 0.6, TONES.grey, 'z', 8), 'grey'); add(cyl(0.12, 0.8, W / 2 - 0.4, r + 0.05, zc + 0.6, TONES.grey, 'z', 12), 'grey'); }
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
  if (FITTED.has(b.load)) { const got = loadOf(b, zc, deck, fine); for (const o of got.grey) parts.push({ g: bare(o.g, o.hex), c: 'grey' }); for (const g of got.paint) add(g, 'paint'); for (const g of got.amber) add(g, 'amber', 0xd88210); for (const g of got.blue) add(g, 'grey', 0x1e4fd0); }
  if (b.load === 'box' || b.load === 'canvas') colour(box(W, 0.14, len, 0, deck, mid), TONES.dark);
  if (b.load === 'box') { lg(box(W, b.loadH, len, 0, deck + b.loadH / 2 + 0.07, mid)); colour(box(W - 0.1, b.loadH - 0.1, 0.02, 0, deck + b.loadH / 2 + 0.07, z1 + 0.005), 0xb8bcbf); for (const s of [-1, 1]) colour(box(0.015, 0.08, len, s * W / 2, deck + 0.25, mid), TONES.grey); }
  if (b.load === 'canvas') { lg(box(W - 0.04, b.loadH - 0.25, len, 0, deck + (b.loadH - 0.25) / 2 + 0.07, mid)); lg(cyl(W / 2 - 0.02, len, 0, deck + b.loadH - 0.25, mid, t, 'z', 12).scale(1, 0.25 / (W / 2), 1).translate(0, (deck + b.loadH - 0.25) * (1 - 0.25 / (W / 2)), 0)); for (let k = 1; k < 5; k++) colour(box(W + 0.01, 0.05, 0.04, 0, deck + b.loadH / 2, z0 + (len * k) / 5), TONES.dark); }
  if (b.load === 'container') { colour(box(W - 0.15, 0.18, len + 0.1, 0, r + 0.5, mid + 0.05), TONES.black); const ch = 2.59, cl = Math.min(6.06, len); lg(box(2.44, ch, cl, 0, r + 0.62 + ch / 2, z1 - cl / 2)); for (let k = 0; k <= 22; k++) for (const s of [-1, 1]) colour(box(0.03, ch - 0.12, 0.05, s * 1.225, r + 0.62 + ch / 2, z1 - cl + 0.15 + (k * (cl - 0.3)) / 22), new THREE.Color(t).multiplyScalar(0.72).getHex()); colour(box(2.3, ch - 0.15, 0.02, 0, r + 0.62 + ch / 2, z1 + 0.01), new THREE.Color(t).multiplyScalar(0.8).getHex()); }
  for (const p of b.rear) if (fine) finePanel(p, 1, () => h - 0.02, W / 2, h, () => W / 2, add, plates); else add(panel(p, 1, () => h - 0.02), p.c);
  const done = sort(parts, plates); if (b.load === 'box' || b.load === 'canvas') done.ad = advert(z0 + len / 2, Math.min(len * 0.82, 4.8), deck + b.loadH * 0.55, W / 2 + 0.012, W / 2 + 0.012);
  return done;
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
  const done = sort(parts); done.paint = finer(done.paint, 1.2); done.trim = finer(done.trim, 1.6); return done;
}

/** Splits every edge longer than `most`, so a big flat panel has points in it for a dent to move. Edges are split by length alone, so neighbours always agree. */
export function finer(g: G, most: number): G {
  const names = Object.keys(g.attributes), size = names.map(n => g.attributes[n].itemSize), src = g.index ? g.toNonIndexed() : g, at = names.map(n => src.attributes[n]), pi = names.indexOf('position'), stack: number[][][] = [], out: number[][] = names.map(() => []);
  for (let i = 0; i < src.attributes.position.count; i += 3) stack.push([0, 1, 2].map(k => at.flatMap((a, m) => Array.from({ length: size[m] }, (_, c) => a.getComponent(i + k, c)))));
  const off = size.slice(0, pi).reduce((a, b) => a + b, 0), dist = (a: number[], b: number[]) => Math.hypot(a[off] - b[off], a[off + 1] - b[off + 1], a[off + 2] - b[off + 2]), half = (a: number[], b: number[]) => a.map((v, i) => (v + b[i]) / 2);
  while (stack.length) { const [a, b, c] = stack.pop()!, long = [dist(a, b), dist(b, c), dist(c, a)].map(d => d > most), n = long.filter(Boolean).length;
    if (!n) { for (const v of [a, b, c]) { let q = 0; size.forEach((w, m) => { for (let k = 0; k < w; k++) out[m].push(v[q++]); }); } continue; }
    if (n === 3) { const x = half(a, b), y = half(b, c), z = half(c, a); stack.push([a, x, z], [x, b, y], [z, y, c], [x, y, z]); continue; }
    const t = [[a, b, c], [b, c, a], [c, a, b]][n === 1 ? long.indexOf(true) : (long.indexOf(false) + 1) % 3], [p, q, r] = t, m = half(p, q); if (n === 1) stack.push([p, m, r], [m, q, r]); else { const w = half(q, r); stack.push([p, m, r], [m, w, r], [m, q, w]); } }
  const g2 = new THREE.BufferGeometry(); names.forEach((n, m) => g2.setAttribute(n, new THREE.Float32BufferAttribute(out[m], size[m]))); return g2;
}
/** fine: the close-up version, drawn for the few vehicles nearest the camera. Heavy vehicles are cut finer, as their panels are large and flat. */
export function build(b: Body, fine = false): Shape {
  if (b.type === 'car') return carShape(b, fine); if (b.type === 'rider') return b.seated ? seatedShape(b, fine) : riderShape(b, fine); const s = b.type === 'lorry' ? lorryShape(b, fine) : busShape(b, fine), most = fine ? 1.0 : 2.2;
  s.paint = finer(s.paint, most); s.trim = finer(s.trim, most); for (const k of ['sign', 'ad'] as const) if (s[k]) s[k] = finer(s[k]!, 0.8); return s;
}

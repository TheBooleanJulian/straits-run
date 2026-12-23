import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mirror, skin, type P } from '../vehicle/shape.ts';

/**
 * Traffic bodies built from numbers, so a new model is a few lines in designs.ts and not a new file. No browser APIs here, so the
 * tests and tools/render-fleet.ts can build every body in Node. The nose points along -z and y = 0 is the road.
 */
export type G = THREE.BufferGeometry;
/** paint takes each vehicle's colour; trim carries its own colours; tail and head light up. */
export interface Shape { paint: G; trim: G; tail: G; head: G }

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
}
/** Lorries and prime movers: a cab, a chassis and something on the back. */
export interface LorryBody {
  type: 'lorry';
  L: number; W: number; r: number;
  cab: { L: number; W: number; H: number; screen: number; slope: number; pod?: number; round?: number };
  axles: number[];
  load: 'box' | 'canvas' | 'flat' | 'crane' | 'tipper' | 'mixer' | 'container';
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
export type Body = CarBody | LorryBody | BusBody;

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

function wheels(xOut: number, r: number, at: number[], rim: Tone = 'silver', width = 0.22, twin: number[] = []): G[] {
  return at.flatMap(z => [-1, 1].flatMap(s => { const x = s * (xOut - width / 2), out = [cyl(r, width, x, r, z, 0x161719, 'x', 20), cyl(r * 0.64, 0.02, x + s * (width / 2 + 0.004), r, z, TONES[rim as keyof typeof TONES] ?? TONES.grey, 'x', 14), cyl(r * 0.22, 0.03, x + s * (width / 2 + 0.012), r, z, TONES.dark, 'x', 8)];
    if (twin.includes(z)) out.push(cyl(r, width, x - s * (width + 0.03), r, z, 0x161719, 'x', 16)); return out; }));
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
function sort(parts: { g: G; c: Tone }[]): Shape {
  const pick = (want: (c: Tone) => boolean, colour: boolean) => merge(parts.filter(p => want(p.c)).map(p => colour && !p.g.attributes.color ? bare(p.g, TONES[p.c as keyof typeof TONES]) : stripColour(bare(p.g), !colour)));
  return { paint: pick(c => c === 'paint', false), trim: pick(c => c !== 'paint' && c !== 'head' && c !== 'tail', true), tail: pick(c => c === 'tail', false), head: pick(c => c === 'head', false) };
}

function carShape(b: CarBody): Shape {
  const { L, W, r } = b, h = L / 2, Z = (f: number) => -h + f * L, F = (z: number) => (z + h) / L;
  const plan = b.plan ?? [[0, 0.8], [0.02, 0.9], [0.06, 0.965], [0.16, 0.995], [0.5, 1], [0.86, 0.995], [0.95, 0.96], [0.985, 0.9], [1, 0.84]];
  // The nose and tail are tall enough to carry their lamps on an upright face, as on a real car, not on the slope of the bonnet.
  const lampTop = (ps: Panel[]) => Math.max(0, ...ps.filter(p => p.c !== 'plate').map(p => p.y[1])) + 0.025, nose = lampTop(b.front), tail = lampTop(b.rear);
  const tops = b.top.map(([f, y]): [number, number] => [f, f <= 0.05 ? Math.max(y, nose - (f / 0.05) * 0.01) : f >= 0.95 ? Math.max(y, tail - ((1 - f) / 0.05) * 0.01) : y]);
  const wide = (z: number) => (W / 2) * spline(plan, F(z)), deck = (z: number) => spline(tops, F(z)), low = b.low ?? 0.24;
  const fa = Z(0) + b.fo, ra = fa + b.wb, R = r + 0.05, arch = (z: number) => { const n = Math.min(Math.abs(z - fa), Math.abs(z - ra)); return n < R ? r + Math.sqrt(R * R - n * n) : -9; };
  const parts: { g: G; c: Tone }[] = [], add = (g: G | G[] | null, c: Tone) => { for (const x of [g].flat()) if (x) parts.push({ g: x, c }); };

  // Lower body: rows nose to tail, closer together round the wheels so the arches are round.
  const zs = new Set<number>([Z(0), Z(0) + 0.025, Z(0) + 0.07, Z(0) + 0.15, Z(1) - 0.15, Z(1) - 0.07, Z(1) - 0.025, Z(1)]);
  for (let z = Z(0) + 0.3; z < Z(1) - 0.25; z += 0.28) zs.add(z);
  for (const c of [fa, ra]) { zs.add(c - R - 0.01); zs.add(c + R + 0.01); for (let k = 0; k <= 12; k++) zs.add(c - R * Math.cos((k / 12) * Math.PI) * 0.999); }
  if (b.bed) zs.add(Z(b.bed));
  const rows = [...zs].sort((p, q) => p - q).map(z => {
    const w = wide(z), t = deck(z), a = arch(z), y = (v: number) => Math.max(v, a), s = low + 0.05 * Math.max(0, Math.abs(F(z) - 0.5) - 0.38) / 0.12;
    return mirror([[w * 0.96, y(s)], [w, y(s + 0.12)], [w, y(Math.min(t - 0.13, s + (t - s) * 0.62))], [w * 0.985, Math.max(t - 0.07, a + 0.01)], [w * 0.93, t - 0.012], [w * 0.55, t + 0.02], [0, t + 0.03]], z);
  });
  const lowerSkin = skin(rows, () => 0, [new THREE.MeshBasicMaterial()]);
  add(part(lowerSkin, 0), 'paint');
  const cap = (row: P[], front: boolean) => { const v: number[] = [], mid: P = [0, (row[0][1] + row[6][1]) / 2, row[0][2] + (front ? -0.008 : 0.008)]; row.forEach((p, i) => { const q = row[(i + 1) % row.length]; v.push(...mid, ...(front ? q : p), ...(front ? p : q)); }); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); return g; };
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

  // The front and back faces, for the lamps and grilles to sit on.
  const face = (end: -1 | 1) => (x: number, y: number) => { let z = end < 0 ? Z(0) : Z(1); for (let k = 0; k < 200 && (wide(z) < x + 0.01 || deck(z) < y + 0.01); k++) z -= end * 0.01; return z + end * 0.006; };
  for (const p of b.front) add(panel(p, -1, face(-1)), p.c);
  for (const p of b.rear) add(panel(p, 1, face(1)), p.c);
  // Bumpers, mirrors, the black underside and wheels.
  add(box(W * 0.9, 0.12, L - 0.4, 0, low + 0.02, 0, TONES.black), 'black');
  const mz = Z(r0) + 0.28; for (const s of [-1, 1]) { add(box(0.15, 0.11, 0.2, s * (wide(mz) + 0.03), deck(mz) + 0.1, mz), 'paint'); add(box(0.13, 0.085, 0.01, s * (wide(mz) + 0.03), deck(mz) + 0.1, mz + 0.1, TONES.black), 'black'); }
  if (b.cladding) for (const s of [-1, 1]) { add(box(0.03, 0.12, L * 0.6, s * (W / 2 + 0.005), low + 0.08, (fa + ra) / 2, TONES.black), 'black'); }
  for (const [p, q, y, c] of b.strips ?? []) for (const s of [-1, 1]) { const z0 = Z(p), z1 = Z(q); add(box(0.02, 0.035, z1 - z0, s * (wide((z0 + z1) / 2) + 0.004), y, (z0 + z1) / 2, TONES[c as keyof typeof TONES]), c); }
  if (b.slide) for (const s of [-1, 1]) { const z0 = Z(b.windows[1]?.[0] ?? 0.5), z1 = Z(b.windows[b.windows.length - 1][1]); add(box(0.02, 0.03, z1 - z0, s * (wide((z0 + z1) / 2) + 0.004), deck((z0 + z1) / 2) - 0.05, (z0 + z1) / 2, TONES.black), 'black'); }
  if (b.rails) for (const s of [-1, 1]) { const z0 = Z(b.s) + 0.1, z1 = Z(b.e) - 0.05; add(box(0.035, 0.04, z1 - z0, s * (wide((z0 + z1) / 2) - tumble - 0.12), roofY((z0 + z1) / 2) + 0.02, (z0 + z1) / 2, TONES.black), 'black'); }
  if (b.bed) { const z0 = Z(b.bed) + 0.05, z1 = Z(1) - 0.06, w = wide((z0 + z1) / 2) * 2 - 0.16; add(box(w, 0.04, z1 - z0, 0, deck(z0) + 0.01, (z0 + z1) / 2, TONES.black), 'black'); add(box(w + 0.1, 0.06, 0.05, 0, deck(z0) + 0.03, z0 - 0.02, TONES.black), 'black'); }
  add(wheels(W / 2 - 0.015, r, [fa, ra], b.rim ?? 'silver'), 'dark');
  return sort(parts);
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

function lorryShape(b: LorryBody): Shape {
  const { L, W, r } = b, h = L / 2, c = b.cab, zf = -h, zc = -h + c.L, parts: { g: G; c: Tone }[] = [], add = (g: G | G[] | null, t: Tone) => { for (const x of [g].flat()) if (x) parts.push({ g: x, c: t }); };
  const floor = r + 0.38, sc = c.screen, top = c.H;
  // Cab: a flat face below the windscreen, the screen leaning back by `slope`, a roof and a flat back.
  add(slab([[zf, floor - 0.12], [zf, sc], [zf + c.slope, top - 0.06], [zf + c.slope + 0.12, top], [zc, top], [zc, floor - 0.12]], c.W, c.round ?? 0.07), 'paint');
  if (c.pod) add(slab([[zf + c.slope + 0.35, top], [zf + c.slope + 0.75, top + c.pod], [zc - 0.05, top + c.pod], [zc - 0.05, top]], c.W - 0.2, 0.05), 'paint');
  const lean = Math.atan2(c.slope, top - sc);
  add(box(c.W - 0.18, top - sc - 0.12, 0.02, 0, (sc + top) / 2 - 0.02, zf + c.slope / 2 - 0.02, TONES.glass, 0, -lean), 'glass');
  for (const s of [-1, 1]) { add(box(0.02, top - sc - 0.2, Math.min(0.9, c.L - c.slope - 0.4), s * (c.W / 2 + 0.002), (sc + top) / 2 - 0.05, zf + c.slope + 0.55, TONES.glass), 'glass'); add(box(0.05, 0.3, 0.06, s * (c.W / 2 + 0.16), sc + 0.25, zf + 0.15, TONES.black), 'black'); add(box(0.16, 0.025, 0.03, s * (c.W / 2 + 0.08), sc + 0.45, zf + 0.15, TONES.black), 'black'); }
  const face = () => zf - 0.005;
  for (const p of b.front) add(panel(p, -1, () => face()), p.c);
  if (b.stripe) for (const s of [-1, 1]) add(box(0.015, 0.1, c.L - 0.3, s * (c.W / 2 + 0.001), floor + 0.35, zf + c.L / 2 + 0.1, b.stripe), 'grey');
  // Chassis, fuel tank, wheels.
  add(box(1.0, 0.25, L - 0.6, 0, r + 0.12, 0.2, TONES.black), 'black'); add(box(0.5, 0.45, 0.9, -(W / 2 - 0.45), r + 0.05, zc + 0.6, TONES.grey), 'grey');
  add(box(c.W, 0.25, 0.25, 0, r - 0.02, zf + 0.08, TONES.dark), 'dark');
  const twin = b.axles.slice(1), zr = b.axles.map(a => -h + a);
  add(wheels(Math.min(W, c.W) / 2 - 0.02, r, zr, 'grey', 0.26, twin.map(a => -h + a)), 'dark');
  // What it carries.
  const z0 = zc + 0.15, z1 = h - 0.05, mid = (z0 + z1) / 2, len = z1 - z0, deck = floor + 0.05, t = b.loadTone;
  const lg = (g: G) => parts.push({ g: bare(g, t), c: 'grey' }), colour = (g: G, hex: number) => parts.push({ g: bare(g, hex), c: 'grey' });
  if (b.load !== 'container' && b.load !== 'mixer') colour(box(W, 0.14, len, 0, deck, mid), TONES.dark);
  if (b.load === 'box') { lg(box(W, b.loadH, len, 0, deck + b.loadH / 2 + 0.07, mid)); colour(box(W - 0.1, b.loadH - 0.1, 0.02, 0, deck + b.loadH / 2 + 0.07, z1 + 0.005), 0xb8bcbf); for (const s of [-1, 1]) colour(box(0.015, 0.08, len, s * W / 2, deck + 0.25, mid), TONES.grey); }
  if (b.load === 'canvas') { lg(box(W - 0.04, b.loadH - 0.25, len, 0, deck + (b.loadH - 0.25) / 2 + 0.07, mid)); lg(cyl(W / 2 - 0.02, len, 0, deck + b.loadH - 0.25, mid, t, 'z', 12).scale(1, 0.25 / (W / 2), 1).translate(0, (deck + b.loadH - 0.25) * (1 - 0.25 / (W / 2)), 0)); for (let k = 1; k < 5; k++) colour(box(W + 0.01, 0.05, 0.04, 0, deck + b.loadH / 2, z0 + (len * k) / 5), TONES.dark); }
  if (b.load === 'flat' || b.load === 'crane') { for (const s of [-1, 1]) colour(box(0.05, 0.45, len, s * (W / 2 - 0.025), deck + 0.3, mid), 0x9aa0a4); colour(box(W, 0.45, 0.05, 0, deck + 0.3, z1), 0x9aa0a4); colour(box(W, 0.45, 0.05, 0, deck + 0.3, z0), 0x9aa0a4); }
  if (b.load === 'crane') { colour(box(0.45, 0.9, 0.5, 0, deck + 0.6, z0 + 0.35), t); colour(box(0.28, 0.28, len * 0.82, 0, deck + 1.2, z0 + len * 0.41 + 0.2), t); colour(box(0.2, 0.2, 0.6, 0, deck + 1.05, z1 - 0.3), TONES.black); for (const s of [-1, 1]) colour(box(0.1, 0.1, 0.8, s * (W / 2 + 0.1), floor - 0.15, z0 + 0.3), 0xd8a020); }
  if (b.load === 'tipper') { const tub = slab([[z0, deck + 0.07], [z1, deck + 0.07], [z1 + 0.05, deck + b.loadH], [z0 - 0.05, deck + b.loadH + 0.25]], W, 0.04); parts.push({ g: bare(tub, t), c: 'grey' }); colour(box(W - 0.2, 0.05, len - 0.2, 0, deck + b.loadH + 0.02, mid), 0x3a3530); }
  if (b.load === 'mixer') { const drum = new THREE.CylinderGeometry(0.95, 1.15, len * 0.86, 18, 1); drum.rotateX(Math.PI / 2 - 0.15); drum.translate(0, deck + 1.0, mid); parts.push({ g: bare(drum, t), c: 'grey' }); for (let k = 0; k < 4; k++) { const ring = new THREE.TorusGeometry(1.02 + k * 0.03, 0.035, 6, 20); ring.rotateX(-0.15); ring.translate(0, deck + 1.0 + (k - 1.5) * len * 0.2 * 0.15, mid + (k - 1.5) * len * 0.2); parts.push({ g: bare(ring, 0xd04020), c: 'grey' }); }
    colour(box(0.7, 0.2, 0.6, 0, deck + 1.8, z1 - 0.3), TONES.grey); colour(box(0.3, 0.12, 0.8, 0, deck + 1.0, z1 - 0.3, undefined, 0, -0.5), TONES.grey); colour(box(W - 0.2, 0.2, len, 0, deck - 0.05, mid), TONES.dark); }
  if (b.load === 'container') { colour(box(W - 0.15, 0.18, len + 0.1, 0, r + 0.5, mid + 0.05), TONES.black); const ch = 2.59, cl = Math.min(6.06, len); lg(box(2.44, ch, cl, 0, r + 0.62 + ch / 2, z1 - cl / 2)); for (let k = 0; k <= 22; k++) for (const s of [-1, 1]) colour(box(0.03, ch - 0.12, 0.05, s * 1.225, r + 0.62 + ch / 2, z1 - cl + 0.15 + (k * (cl - 0.3)) / 22), new THREE.Color(t).multiplyScalar(0.72).getHex()); colour(box(2.3, ch - 0.15, 0.02, 0, r + 0.62 + ch / 2, z1 + 0.01), new THREE.Color(t).multiplyScalar(0.8).getHex()); }
  for (const p of b.rear) add(panel(p, 1, () => h - 0.02), p.c);
  return sort(parts);
}

function busShape(b: BusBody): Shape {
  const { L, W, H, r } = b, h = L / 2, parts: { g: G; c: Tone }[] = [], add = (g: G | G[] | null, t: Tone) => { for (const x of [g].flat()) if (x) parts.push({ g: x, c: t }); };
  const floor = b.coach ? 0.55 : 0.3, R = b.round;
  add(slab([[-h, floor], [-h, 1.0], [-h + b.rake * (H - 1.15) / (H - 1.0), H - 0.15], [-h + b.rake + 0.25, H], [h - 0.2, H], [h, H - 0.2], [h, floor]], W, R), 'paint');
  if (b.pod) add(box(W - 0.4, b.pod[2], b.pod[1] - b.pod[0], 0, H + b.pod[2] / 2, -h + (b.pod[0] + b.pod[1]) / 2), 'paint');
  const lean = Math.atan2(b.rake, H - 1.0), dz = (y: number) => -h + b.rake * Math.max(0, (y - 1.0) / (H - 1.0)) - 0.02;
  // Windscreens and the destination sign.
  const scr = (y0: number, y1: number) => add(box(W - 2 * R - 0.06, y1 - y0, 0.03, 0, (y0 + y1) / 2, dz((y0 + y1) / 2), TONES.glass, 0, -lean), 'glass');
  if (b.decks === 2) { scr(1.05, 2.25); scr(2.55, H - 0.45); add(box(W - 0.6, 0.24, 0.03, 0, 2.4, dz(2.4) - 0.01, TONES.orange, 0, -lean), 'orange'); }
  else { scr(1.0, H - 0.45); add(box(W - 0.8, 0.24, 0.03, 0, H - 0.3, dz(H - 0.3) - 0.01, TONES.orange, 0, -lean), 'orange'); }
  // Side windows in bands, broken by pillars and doors.
  const band = (y0: number, y1: number, from: number) => { for (const s of [-1, 1]) { add(box(0.02, y1 - y0, L - from - 0.5, s * (W / 2 + 0.003), (y0 + y1) / 2, (-h + from + h - 0.3) / 2, TONES.glass), 'glass'); for (let z = -h + from + 1.3; z < h - 0.6; z += 1.45) add(box(0.025, y1 - y0 + 0.02, 0.1, s * (W / 2 + 0.006), (y0 + y1) / 2, z), 'paint'); } };
  if (b.decks === 2) { band(1.15, 2.2, 0.9); band(2.65, H - 0.35, 0.5); } else band(b.coach ? 1.6 : 1.1, H - 0.35, 0.9);
  for (const [d0, d1] of b.doors) add(box(0.025, (b.coach ? 2.6 : 2.25) - floor, d1 - d0, -(W / 2 + 0.008), (floor + (b.coach ? 2.6 : 2.25)) / 2 + 0.02, -h + (d0 + d1) / 2, TONES.glass), 'glass');
  if (b.skirt) for (const s of [-1, 1]) add(box(0.015, 0.5, L - 0.2, s * (W / 2 + 0.002), floor + 0.25, 0, b.skirt), 'grey');
  if (b.band) for (const s of [-1, 1]) add(box(0.016, 0.16, L - 1.0, s * (W / 2 + 0.002), b.decks === 2 ? 2.42 : 1.0, 0.3, b.band), 'grey');
  for (const p of b.front) add(panel(p, -1, (_x, y) => dz(Math.max(0, y)) - 0.0), p.c);
  for (const p of b.rear) add(panel(p, 1, () => h - 0.01), p.c);
  for (const s of [-1, 1]) add(box(0.05, 0.42, 0.05, s * (W / 2 + 0.28), 2.0, -h + 0.25, TONES.black), 'black');
  add(box(W - 0.4, 0.2, L - 1, 0, r, 0, TONES.black), 'black');
  add(wheels(W / 2 - 0.03, r, b.axles.map(a => -h + a), 'grey', 0.3, b.axles.slice(1).map(a => -h + a)), 'dark');
  return sort(parts);
}

export function build(b: Body): Shape { return b.type === 'car' ? carShape(b) : b.type === 'lorry' ? lorryShape(b) : busShape(b); }

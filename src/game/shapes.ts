// The shapes of roofs, as triangles: what tools/build-parts.ts found on the map, plus a few that only one or two landmarks have.

/** round: a barrel. ring: a glass ring round an open eye (Jewel). wheel: a big wheel standing over its outline. shell: a glasshouse dome that leans to one side.
 * lotus: petals that rise from the middle, highest towards `way`. tree: branches of steel that open from a trunk. legs: two leaning slabs that meet higher up; `way`: where, in hundredths across the outline. */
export const ROOF = { flat: 0, gabled: 1, hipped: 2, pyramid: 3, slope: 4, dome: 5, onion: 6, round: 7, gambrel: 8, mansard: 9, ring: 10, wheel: 11, shell: 12, lotus: 13, tree: 14, legs: 15 };
/** height: of the roof alone, part of the building's own height. way: the compass bearing a slope falls towards, in degrees. across: the ridge runs along the short side. */
export interface Roof { shape: number; height: number; way?: number; across?: boolean }
type P = [x: number, y: number, z: number];
/** v: corners of triangles. n: their normals. t: a place on the surface in metres, for patterns: round it (or along it) and up it. */
export interface Skin { v: number[]; n: number[]; t: number[] }

const DOME = Array.from({ length: 9 }, (_, i) => { const a = (i / 8) * (Math.PI / 2); return [Math.cos(a), Math.sin(a)] as [number, number]; });
/** Shapes that close in on the middle: how far out (1: the outline) and how far up. */
const CLOSING: Record<number, [number, number][]> = {
  [ROOF.pyramid]: [[1, 0], [0, 1]], [ROOF.dome]: DOME, [ROOF.shell]: DOME, [ROOF.mansard]: [[1, 0], [0.86, 0.8], [0.6, 1], [0, 1]],
  [ROOF.onion]: [[0.8, 0], [0.97, 0.12], [1, 0.25], [0.93, 0.4], [0.76, 0.54], [0.5, 0.67], [0.27, 0.78], [0.12, 0.88], [0, 1]],
  [ROOF.ring]: [[1, 0], [1.012, 0.14], [1, 0.32], [0.96, 0.52], [0.89, 0.7], [0.79, 0.85], [0.67, 0.95], [0.54, 1], [0.41, 0.985], [0.3, 0.93], [0.2, 0.83], [0.12, 0.68], [0.07, 0.5]],
};
/** Shapes that run straight along one line: how far across, and how far up. */
const RUNNING: Record<number, [number, number][]> = {
  [ROOF.gabled]: [[0, 0], [0.5, 1], [1, 0]], [ROOF.hipped]: [[0, 0], [0.5, 1], [1, 0]], [ROOF.slope]: [[0, 1], [1, 0]], [ROOF.gambrel]: [[0, 0], [0.2, 0.65], [0.5, 1], [0.8, 0.65], [1, 0]],
  [ROOF.round]: Array.from({ length: 11 }, (_, i) => [i / 10, Math.sin((i / 10) * Math.PI) ** 0.75] as [number, number]),
};
const SMOOTH = new Set([ROOF.dome, ROOF.onion, ROOF.round, ROOF.ring, ROOF.shell]);

/** The narrowest box round an outline: its middle, the direction of its long side, and half its length and width. */
export function boxOf(r: number[]): { x: number; z: number; ux: number; uz: number; long: number; wide: number } {
  let best = { x: 0, z: 0, ux: 1, uz: 0, long: 0, wide: 0 }, least = Infinity; for (let i = 0; i < r.length; i += 2) { const j = (i + 2) % r.length, dx = r[j] - r[i], dz = r[j + 1] - r[i + 1], d = Math.hypot(dx, dz); if (d < 1) continue; const ux = dx / d, uz = dz / d; let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
    for (let k = 0; k < r.length; k += 2) { const a = r[k] * ux + r[k + 1] * uz, b = -r[k] * uz + r[k + 1] * ux; a0 = Math.min(a0, a); a1 = Math.max(a1, a); b0 = Math.min(b0, b); b1 = Math.max(b1, b); }
    const area = (a1 - a0) * (b1 - b0); if (area < least - 0.01) { least = area; const a = (a0 + a1) / 2, b = (b0 + b1) / 2, x = a * ux - b * uz, z = a * uz + b * ux, turn = a1 - a0 < b1 - b0; best = { x, z, ux: turn ? -uz : ux, uz: turn ? ux : uz, long: Math.max(a1 - a0, b1 - b0) / 2, wide: Math.min(a1 - a0, b1 - b0) / 2 }; } } return best;
}
export const areaOf = (r: number[]) => { let a = 0; for (let i = 0; i < r.length; i += 2) { const j = (i + 2) % r.length; a += r[i] * r[j + 1] - r[j] * r[i + 1]; } return a / 2; };
export function middleOf(r: number[]): [number, number] { let x = 0, z = 0; const a = areaOf(r); for (let i = 0; i < r.length; i += 2) { const j = (i + 2) % r.length, c = (r[i] - r[0]) * (r[j + 1] - r[1]) - (r[j] - r[0]) * (r[i + 1] - r[1]); x += (r[i] + r[j] + r[0]) * c; z += (r[i + 1] + r[j + 1] + r[1]) * c; } return Math.abs(a) < 0.01 ? [r[0], r[1]] : [x / (6 * a), z / (6 * a)]; }
/** Whether every corner can be seen from the middle, so that a dome or a pyramid can stand on it. */
export function opens(r: number[]): boolean { const [x, z] = middleOf(r); for (let i = 0; i < r.length; i += 2) { const j = (i + 2) % r.length; if ((r[i] - x) * (r[j + 1] - z) - (r[j] - x) * (r[i + 1] - z) < -0.3) return false; } return true; }

/** Which way a running roof goes over an outline: the direction across it, and the place of its first and last edge. */
function lie(r: number[], roof: Roof): { ax: number; az: number; lo: number; hi: number } {
  let ax: number, az: number; if (roof.shape === ROOF.slope && roof.way !== undefined) { const a = (roof.way * Math.PI) / 180; ax = Math.sin(a); az = -Math.cos(a); } else { const b = boxOf(r); ax = roof.across ? b.ux : -b.uz; az = roof.across ? b.uz : b.ux; }
  let lo = Infinity, hi = -Infinity; for (let i = 0; i < r.length; i += 2) { const d = r[i] * ax + r[i + 1] * az; lo = Math.min(lo, d); hi = Math.max(hi, d); } return { ax, az, lo, hi };
}
/** The outline again with a corner wherever the roof over it bends, and how high the wall goes at each corner above the lowest edge of the roof. */
export function wallTops(r: number[], roof: Roof): { ring: number[]; up: number[] } {
  const run = RUNNING[roof.shape]; if (!run || (roof.shape === ROOF.hipped && r.length === 8)) return { ring: r, up: new Array(r.length / 2).fill(0) }; const { ax, az, lo, hi } = lie(r, roof), w = hi - lo || 1, ring: number[] = [], up: number[] = [], at = (x: number, z: number) => (x * ax + z * az - lo) / w;
  const rise = (t: number) => { for (let k = 1; k < run.length; k++) if (t <= run[k][0] + 1e-9) { const [a, b] = [run[k - 1], run[k]]; return (a[1] + ((b[1] - a[1]) * (t - a[0])) / (b[0] - a[0])) * roof.height; } return run[run.length - 1][1] * roof.height; };
  for (let i = 0; i < r.length; i += 2) { const j = (i + 2) % r.length, a = at(r[i], r[i + 1]), b = at(r[j], r[j + 1]); ring.push(r[i], r[i + 1]); up.push(rise(Math.max(0, a))); for (const [t] of a < b ? run : [...run].reverse()) if ((t - a) * (t - b) < -1e-9) { const k = (t - a) / (b - a); ring.push(r[i] + (r[j] - r[i]) * k, r[i + 1] + (r[j + 1] - r[i + 1]) * k); up.push(rise(t)); } } return { ring, up };
}

/** A roof other than a flat one. ring: clockwise from above. eave: the height of its lowest edge. flat: cuts an outline into triangles, three numbers of corners each. */
export function roofOver(ring: number[], roof: Roof, eave: number, flat: (r: number[]) => number[][]): Skin {
  const s: Skin = { v: [], n: [], t: [] }, H = roof.height, smooth = SMOOTH.has(roof.shape), sum = new Map<string, P>(), key = (p: P) => `${p[0].toFixed(2)},${p[1].toFixed(2)},${p[2].toFixed(2)}`;
  // Faces are turned to look up and out: away from `core`.
  const tri = (a: P, b: P, c: P, ta: number[], tb: number[], tc: number[], core: P) => { const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2]; let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz); if (l < 1e-4) return; nx /= l; ny /= l; nz /= l;
    if (nx * (a[0] - core[0]) + ny * (a[1] - core[1]) + nz * (a[2] - core[2]) < 0) { [b, c] = [c, b]; [tb, tc] = [tc, tb]; nx = -nx; ny = -ny; nz = -nz; }
    for (const [p, t] of [[a, ta], [b, tb], [c, tc]] as [P, number[]][]) { s.v.push(...p); s.n.push(nx, ny, nz); s.t.push(t[0], t[1]); if (smooth) { const k = key(p), q = sum.get(k) ?? [0, 0, 0]; sum.set(k, [q[0] + nx * l, q[1] + ny * l, q[2] + nz * l]); } } };
  if (roof.shape === ROOF.wheel) return wheel(ring, eave, H); if (roof.shape === ROOF.lotus) return lotus(ring, eave, H, roof.way ?? 0); if (roof.shape === ROOF.tree) return tree(ring, eave, H); if (roof.shape === ROOF.legs) return legs(ring, eave, H, (roof.way ?? 50) / 100);
  const close = CLOSING[roof.shape], run = RUNNING[roof.shape];
  if (close) { let [mx, mz] = middleOf(ring); const n = ring.length / 2, round = [0]; if (roof.shape === ROOF.shell) { const b = boxOf(ring); mx -= b.uz * b.wide * 0.25; mz += b.ux * b.wide * 0.25; } for (let i = 0; i < n; i++) { const j = (i + 1) % n; round.push(round[i] + Math.hypot(ring[j * 2] - ring[i * 2], ring[j * 2 + 1] - ring[i * 2 + 1])); }
    const at = (i: number, k: number): P => { const [f, h] = close[k]; return [mx + (ring[(i % n) * 2] - mx) * f, eave + h * H, mz + (ring[(i % n) * 2 + 1] - mz) * f]; }, size = Math.sqrt(Math.abs(areaOf(ring)) / Math.PI), along = [0]; for (let k = 1; k < close.length; k++) along.push(along[k - 1] + Math.hypot((close[k][0] - close[k - 1][0]) * size, (close[k][1] - close[k - 1][1]) * H));
    for (let k = 1; k < close.length; k++) for (let i = 0; i < n; i++) { const a = at(i, k - 1), b = at(i + 1, k - 1), c = at(i + 1, k), d = at(i, k), t = (q: number, w: number) => [round[q], along[w]];
      // Inside the eye of a ring the surface looks towards the middle: its core is under the crest.
      const f = roof.shape === ROOF.ring ? 0.54 : 0, core: P = [mx + ((a[0] + b[0]) / 2 - mx) * (f / Math.max(0.01, close[k - 1][0])), eave + (roof.shape === ROOF.ring ? H * 0.35 : roof.shape === ROOF.onion ? H * 0.25 : -1), mz + ((a[2] + b[2]) / 2 - mz) * (f / Math.max(0.01, close[k - 1][0]))]; tri(a, b, c, t(i, k - 1), t(i + 1, k - 1), t(i + 1, k), core); tri(a, c, d, t(i, k - 1), t(i + 1, k), t(i, k), core); } }
  else if (roof.shape === ROOF.hipped && ring.length === 8) { const b = boxOf(ring), half = Math.max(0, b.long - b.wide), e: P[] = [-1, 1].map(q => [b.x + b.ux * half * q, eave + H, b.z + b.uz * half * q]), core: P = [b.x, eave - 5, b.z], c = Array.from({ length: 4 }, (_, i): P => [ring[i * 2], eave, ring[i * 2 + 1]]), side = c.map(p => (p[0] - b.x) * b.ux + (p[2] - b.z) * b.uz > 0 ? 1 : 0);
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4, t = [[c[i][0], c[i][2]], [c[j][0], c[j][2]]]; tri(c[i], c[j], e[side[j]], t[0], t[1], [e[side[j]][0], e[side[j]][2]], core); if (side[i] !== side[j]) tri(c[i], e[side[j]], e[side[i]], t[0], [e[side[j]][0], e[side[j]][2]], [e[side[i]][0], e[side[i]][2]], core); } }
  else if (run) { const { ax, az, lo, hi } = lie(ring, roof), w = hi - lo || 1; for (let k = 1; k < run.length; k++) { const [t0, h0] = run[k - 1], [t1, h1] = run[k], piece = cut(cut(ring, ax, az, lo + t0 * w), -ax, -az, -(lo + t1 * w)); if (piece.length < 6) continue;
    const p = Array.from({ length: piece.length / 2 }, (_, i): P => { const x = piece[i * 2], z = piece[i * 2 + 1], t = ((x * ax + z * az - lo) / w - t0) / (t1 - t0); return [x, eave + (h0 + (h1 - h0) * t) * H, z]; }); for (const [a, b, c] of flat(piece)) { const q = (i: number) => [p[i][0] * -az + p[i][2] * ax, p[i][0] * ax + p[i][2] * az]; tri(p[a], p[b], p[c], q(a), q(b), q(c), [p[a][0], p[a][1] - 50, p[a][2]]); } } }
  if (smooth) for (let i = 0; i < s.v.length; i += 3) { const q = sum.get(key([s.v[i], s.v[i + 1], s.v[i + 2]]))!, l = Math.hypot(...q) || 1; if ((q[0] * s.n[i] + q[1] * s.n[i + 1] + q[2] * s.n[i + 2]) / l > 0.4) for (let k = 0; k < 3; k++) s.n[i + k] = q[k] / l; }
  return s;
}
/** The part of an outline on the far side of a line: where x * ax + z * az is at least d. */
function cut(r: number[], ax: number, az: number, d: number): number[] { const out: number[] = []; for (let i = 0; i < r.length; i += 2) { const j = (i + 2) % r.length, a = r[i] * ax + r[i + 1] * az - d, b = r[j] * ax + r[j + 1] * az - d; if (a >= -1e-6) out.push(r[i], r[i + 1]); if ((a > 1e-6 && b < -1e-6) || (a < -1e-6 && b > 1e-6)) { const k = a / (a - b); out.push(r[i] + (r[j] - r[i]) * k, r[i + 1] + (r[j + 1] - r[i + 1]) * k); } } return out; }

/** Something to put flat faces into. out: the way a face should look. */
function maker() {
  const s: Skin = { v: [], n: [], t: [] };
  const quad = (f: P[], out: number[], t: number[][] = [[0, 0], [0, 0], [0, 0], [0, 0]]) => { const [a, b, c, d] = f, u = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], v = [d[0] - b[0], d[1] - b[1], d[2] - b[2]]; let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const l = Math.hypot(n[0], n[1], n[2]); if (l < 1e-6) return; const face = n[0] * out[0] + n[1] * out[1] + n[2] * out[2] > 0; n = n.map(k => (face ? k : -k) / l); for (const i of face ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]) { s.v.push(...f[i]); s.n.push(n[0], n[1], n[2]); s.t.push(t[i][0], t[i][1]); } };
  /** A bar from p to q, w thick and h thick along the level direction o. */
  const bar = (p: P, q: P, w: number, h: number, o: number[]) => { const dx = q[0] - p[0], dy = q[1] - p[1], dz = q[2] - p[2], l = Math.hypot(dx, dy, dz) || 1, d = [dx / l, dy / l, dz / l], c = [d[1] * o[2] - d[2] * o[1], d[2] * o[0] - d[0] * o[2], d[0] * o[1] - d[1] * o[0]], m = Math.hypot(c[0], c[1], c[2]) || 1, e = c.map(k => k / m), corner = (k: P, i: number, j: number): P => [k[0] + (e[0] * i * w + o[0] * j * h) / 2, k[1] + (e[1] * i * w + o[1] * j * h) / 2, k[2] + (e[2] * i * w + o[2] * j * h) / 2];
    for (const i of [-1, 1]) { quad([corner(p, i, -1), corner(q, i, -1), corner(q, i, 1), corner(p, i, 1)], e.map(k => k * i)); quad([corner(p, -1, i), corner(q, -1, i), corner(q, 1, i), corner(p, 1, i)], o.map(k => k * i)); } quad([corner(p, 1, 1), corner(p, 1, -1), corner(p, -1, -1), corner(p, -1, 1)], d.map(k => -k)); quad([corner(q, 1, 1), corner(q, 1, -1), corner(q, -1, -1), corner(q, -1, 1)], d); };
  return { s, quad, bar };
}
/** A big wheel over the long side of its outline: a double rim, spokes, a hub on legs, and cabins round the outside. top: its height above `foot`. */
function wheel(ring: number[], foot: number, top: number): Skin {
  const { s, bar } = maker(), b = boxOf(ring), R = b.long, cy = foot + top - R, N = 28, W = 2.4, o = [-b.uz, 0, b.ux];
  const at = (a: number, r: number, out: number): P => [b.x + b.ux * Math.cos(a) * r - b.uz * out, cy + Math.sin(a) * r, b.z + b.uz * Math.cos(a) * r + b.ux * out], rim = R - 4;
  for (let i = 0; i < N * 2; i++) { const a = (i / N) * Math.PI, c = ((i + 1) / N) * Math.PI; for (const k of [-W, W]) bar(at(a, rim, k), at(c, rim, k), 0.9, 0.9, o); bar(at(a, rim, -W), at(a, rim, W), 0.4, 0.4, [Math.cos(a) * b.ux, Math.sin(a), Math.cos(a) * b.uz]); }
  for (let i = 0; i < N; i++) { const a = (i / N) * Math.PI * 2; bar(at(a, 1.5, i % 2 ? W : -W), at(a, rim, i % 2 ? -W : W), 0.22, 0.22, o); bar(at(a, R - 3.6, 0), at(a, R + 0.2, 0), 4, 6.6, o); }
  bar(at(0, -2.5, 0), at(0, 2.5, 0), 5, 14, o); for (const k of [-1, 1]) for (const j of [-1, 1]) bar(at(0, 0, k * 6), [b.x + b.ux * j * 27 - b.uz * k * 16, foot - 1, b.z + b.uz * j * 27 + b.ux * k * 16], 2.6, 2.6, o); return s;
}
/** Ten petals with a keel below and a slanted glass end, longer and higher towards one side. */
function lotus(ring: number[], foot: number, top: number, way: number): Skin {
  const { s, quad } = maker(), [mx, mz] = middleOf(ring), b = boxOf(ring), N = 10, K = 8, main = (way * Math.PI) / 180;
  for (let i = 0; i < N; i++) { const a = main + ((i + 0.5) / N) * Math.PI * 2, tall = (1 + Math.cos(a - main)) / 2, dx = Math.sin(a), dz = -Math.cos(a), H = top * (0.36 + 0.64 * tall ** 1.3), L = b.wide * (0.84 + 0.3 * (1 - tall));
    const cross = (k: number): [P, P, P] => { const f = k / K, r = 5 + (L - 5) * Math.sin(f * Math.PI * 0.5) ** 0.9, y = foot + 5 + (H - 5) * f ** 1.7, w = 1.6 + r * 0.235, deep = 1.5 + 5.5 * Math.sin(Math.min(1, f * 1.25) * Math.PI * 0.5) * (1 - 0.35 * f), lean = 0.35 + 0.65 * f; return [[mx + dx * r - dz * w, y, mz + dz * r + dx * w], [mx + dx * r + dz * w, y, mz + dz * r - dx * w], [mx + dx * (r + deep * lean), y - deep, mz + dz * (r + deep * lean)]]; };
    for (let k = 1; k <= K; k++) { const [l0, r0, m0] = cross(k - 1), [l1, r1, m1] = cross(k); quad([l0, r0, r1, l1], [-dx, 1.2, -dz]); quad([l0, l1, m1, m0], [-dz + dx, -0.5, dx + dz]); quad([r0, r1, m1, m0], [dz + dx, -0.5, -dx + dz]); } const [l, r, m] = cross(K); quad([l, r, m, m], [dx, 0.6, dz]); }
  for (let i = 0; i < 10; i++) { const a = ((i + 0.5) / 10) * Math.PI * 2, c = ((i + 1.5) / 10) * Math.PI * 2, p = (q: number, r: number, y: number): P => [mx + Math.sin(q) * r, foot + y, mz - Math.cos(q) * r]; quad([p(a, 8, -1), p(c, 8, -1), p(c, 12, 6), p(a, 12, 6)], [Math.sin(a), 0, -Math.cos(a)]); } return s;
}
/** Steel branches that open like a funnel from the top of a trunk, joined by hoops. */
function tree(ring: number[], foot: number, tall: number): Skin {
  const { s, bar } = maker(), [mx, mz] = middleOf(ring), R = boxOf(ring).long, N = 20, line = [[0.36, 0], [0.4, 0.3], [0.55, 0.62], [0.78, 0.86], [1, 1]], at = (a: number, k: number): P => [mx + Math.cos(a) * R * line[k][0], foot + tall * line[k][1], mz + Math.sin(a) * R * line[k][0]], w = 0.12 + R * 0.014;
  for (let i = 0; i < N; i++) { const a = (i / N) * Math.PI * 2, c = ((i + 1) / N) * Math.PI * 2, o = [-Math.sin(a), 0, Math.cos(a)]; for (let k = 1; k < line.length; k++) bar(at(a, k - 1), at(a, k), w, w, o); for (const k of [2, 3, 4]) bar(at(a, k), at(c, k), w * 0.8, w * 0.8, [0, 1, 0]); bar(at(a, 3), at(c, 4), w * 0.7, w * 0.7, o); } return s;
}
/** Two slabs along the outline that start at its two sides; the one on the right of the first corner's side curves in until they stand against each other. */
function legs(ring: number[], foot: number, H: number, meet: number): Skin {
  const { s, quad } = maker(), A: P = [ring[0], 0, ring[1]], len = Math.hypot(ring[2] - ring[0], ring[3] - ring[1]), wide = Math.hypot(ring[4] - ring[2], ring[5] - ring[3]), ux = (ring[2] - ring[0]) / len, uz = (ring[3] - ring[1]) / len, vx = (ring[4] - ring[2]) / wide, vz = (ring[5] - ring[3]) / wide, T = Math.min(13.5, wide * 0.3), c = Math.min(wide - T, Math.max(T, meet * wide)), K = 24;
  const at = (a: number, b: number, y: number): P => [A[0] + ux * a + vx * b, foot + y, A[2] + uz * a + vz * b], first = (y: number) => (c - T) * (y / H), second = (y: number) => c + (wide - T - c) * Math.max(0, 1 - y / (H * 0.6)) ** 2;
  for (let k = 0; k < K; k++) { const y0 = (H * k) / K, y1 = (H * (k + 1)) / K; for (const [f, side] of [[first, -1], [second, 1]] as [(y: number) => number, number][]) for (const e of [0, 1]) { quad([at(0, f(y0) + e * T, y0), at(len, f(y0) + e * T, y0), at(len, f(y1) + e * T, y1), at(0, f(y1) + e * T, y1)], [vx * (e ? 1 : -1), 0, vz * (e ? 1 : -1)], [[-len / 2, y0], [len / 2, y0], [len / 2, y1], [-len / 2, y1]]); quad([at(e * len, f(y0), y0), at(e * len, f(y0) + T, y0), at(e * len, f(y1) + T, y1), at(e * len, f(y1), y1)], [ux * (e ? 1 : -1), 0, uz * (e ? 1 : -1)], [[0, y0], [T, y0], [T, y1], [0, y1]]); if (side > 0 && second(y0) - first(y0) - T > 0.4) quad([at(e ? len - 2 : 2, first(y0) + T, y0), at(e ? len - 2 : 2, second(y0), y0), at(e ? len - 2 : 2, second(y1), y1), at(e ? len - 2 : 2, first(y1) + T, y1)], [ux * (e ? 1 : -1), 0, uz * (e ? 1 : -1)], [[0, y0], [second(y0) - first(y0), y0], [second(y1) - first(y1), y1], [0, y1]]); } }
  quad([at(0, first(H), H), at(len, first(H), H), at(len, second(H) + T, H), at(0, second(H) + T, H)], [0, 1, 0], [[0, H], [0, H], [0, H], [0, H]]); return s;
}

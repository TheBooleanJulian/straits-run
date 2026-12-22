import { clamp, lerp, type XZ } from './line.ts';
import { frameAt, LANE, makeStrip, MARGIN, StripIndex, widthFor, type Sample, type Strip } from './strip.ts';

/** [x, z, lanes, level]. Lanes and level (1 bridge, 0 ground, -1 tunnel) describe the section that starts at the point. */
export type RawPoint = number[];
const STEP = 4, GROUND = 1.2, LIFT = 7, DEPTH = 9.6, LEAD = 48, UNDER = 0.015;

/** Moving average with a triangular window; the ends stay put. */
function soften(v: number[], w: number, passes = 2): number[] {
  for (let p = 0; p < passes; p++) v = v.map((_, i) => { const r = Math.min(w, i, v.length - 1 - i); let sum = 0, t = 0; for (let k = -r; k <= r; k++) { const g = r + 1 - Math.abs(k); sum += v[i + k] * g; t += g; } return sum / t; });
  return v;
}
/** Even spacing. Columns in `held` keep the value of the section they start; the rest are blended. */
function respace(pts: number[][], held: number[] = []): number[][] {
  const s = [0]; for (let i = 1; i < pts.length; i++) s.push(s[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const total = s[s.length - 1], n = Math.max(2, Math.round(total / STEP)), out: number[][] = []; let j = 0;
  for (let k = 0; k <= n; k++) { const d = (total * k) / n; while (j < pts.length - 2 && s[j + 1] <= d) j++; const t = clamp((d - s[j]) / (s[j + 1] - s[j] || 1), 0, 1); out.push(pts[j].map((v, c) => held.includes(c) ? v : lerp(v, pts[j + 1][c], t))); }
  return out;
}
const normals = (p: number[][]): XZ[] => p.map((_, i) => { const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], d = Math.hypot(dx, dz) || 1; return [-dz / d, dx / d]; });

export interface Plan { x: number[]; z: number[]; half: number[]; level: number[] }
/** Smooth centre and width. The median side runs straight on; lanes come and go on the left, as they do at real merges. */
export function plan(raw: RawPoint[], bend = 9): Plan {
  const p = respace(raw, [2, 3]), n = p.length, lanes = p.map((_, i) => { const w = p.slice(Math.max(0, i - 8), i + 9).map(q => q[2]).sort((a, b) => a - b); return w[w.length >> 1]; }); // ignores blips under about 30 m
  const nr = normals(p), ex = soften(p.map((q, i) => q[0] + (nr[i][0] * q[2] * LANE) / 2), bend), ez = soften(p.map((q, i) => q[1] + (nr[i][1] * q[2] * LANE) / 2), bend);
  const half = soften(lanes.map(l => widthFor(l) / 2), 8), edge = normals(ex.map((x, i) => [x, ez[i]]));
  return { x: ex.map((x, i) => x + edge[i][0] * (MARGIN - half[i])), z: ez.map((z, i) => z + edge[i][1] * (MARGIN - half[i])), half, level: p.map(q => q[3]).slice(0, n) };
}
/** Spreads each peak outwards so that nothing is steeper than `slope`. */
function ramped(v: number[], slope: number): number[] {
  const o = [...v], d = slope * STEP; for (let i = 1; i < o.length; i++) o[i] = Math.max(o[i], o[i - 1] - d); for (let i = o.length - 2; i >= 0; i--) o[i] = Math.max(o[i], o[i + 1] - d); return o;
}
/** Heights are not mapped: a bridge is taken as 7 m up and a tunnel as 9.6 m down, reached at a believable slope. */
function heights(level: number[], slope: number): number[] {
  const up = ramped(level.map(l => l > 0 ? LIFT : 0), slope), down = ramped(level.map(l => l < 0 ? DEPTH : 0), slope); return soften(up.map((u, i) => GROUND + u - down[i]), 10);
}
function tunnelOf(st: Strip, level: number[]) { const a = level.indexOf(-1); if (a >= 0) st.tunnel = [a, Math.min(st.n - 1, level.lastIndexOf(-1) + 1)]; return st; }

/** Moves the two directions of a road apart where the mapped lines leave no room for a barrier between them. */
export function partOpposites(strips: Strip[], gap = 0.9): void {
  const ix = new StripIndex(strips), shifts = strips.map(st => {
    const need = Array.from({ length: st.n }, (_, i) => { let most = 0; for (const h of ix.at(st.x[i], st.z[i], st.half[i] + gap)) { if (h.strip === st || Math.abs(h.y - st.y[i]) > 3 || st.tx[i] * h.strip.tx[h.i] + st.tz[i] * h.strip.tz[h.i] > -0.8) continue; most = Math.max(most, (st.half[i] + h.strip.half[h.i] + gap - Math.abs(h.lateral)) / 2); } return most; });
    const wide = need.map((_, i) => { let m = 0; for (let k = -12; k <= 12; k++) m = Math.max(m, need[i + k] ?? 0); return m; }); return soften(wide, 12); // full width where it matters, eased in over about 50 m
  });
  strips.forEach((st, k) => { const v = shifts[k]; for (let i = 0; i < st.n; i++) { st.x[i] += st.tz[i] * v[i]; st.z[i] -= st.tx[i] * v[i]; }
    const again = makeStrip(st.id, st.road, st.kind, st.lanes, Array.from({ length: st.n }, (_, i) => ({ x: st.x[i], y: st.y[i], z: st.z[i], half: st.half[i] }))); st.tx.set(again.tx); st.tz.set(again.tz); st.s.set(again.s); });
}
export function carriageway(id: string, road: string, raw: RawPoint[]): Strip {
  const p = plan(raw), y = heights(p.level, 0.045), max = Math.max(...p.half.map(h => Math.floor((2 * h) / LANE) - 1));
  return tunnelOf(makeStrip(id, road, 'carriageway', max, p.x.map((x, i): Sample => ({ x, y: y[i], z: p.z[i], half: p.half[i] }))), p.level);
}

const radius = (a: number[], b: number[], c: number[]) => { const ax = b[0] - a[0], az = b[1] - a[1], bx = c[0] - b[0], bz = c[1] - b[1]; return Math.hypot(ax, az) / (Math.abs(Math.atan2(ax * bz - az * bx, ax * bx + az * bz)) || 1e-9); };
/** `climb` is the steepest slope allowed, for a flyover with little room to rise. */
export interface Slip { id: string; road: string; from: Strip; to: Strip; raw: RawPoint[]; climb?: number }
interface Laid { pts: number[][]; slip: Slip }
/** Lays a slip road so it slides out from under one road's edge lane and in under the other's. */
function lay(slip: Slip): Laid {
  const p = plan(slip.raw, 7); let pts = p.x.map((x, i) => [x, p.z[i], p.half[i], p.level[i]]);
  const tuck = (list: number[][], st: Strip, dir: 1 | -1) => { // dir 1: list runs away from st
    const ix = new StripIndex([st]), hits = list.map(q => ix.at(q[0], q[1], 30)[0]), apart = hits.findIndex((h, i) => !h || Math.abs(h.lateral) > frameAt(st, h.s).half + list[i][2]);
    const side = Math.sign(hits.slice(0, apart < 0 ? undefined : Math.max(2, apart + 1)).reduce((v, h) => h ? h.lateral : v, 0)) || -1;
    const put = (s: number, half: number, lat: number, level: number) => { const f = frameAt(st, s); let full = f.half; for (let d = -72; d <= 72; d += 12) full = Math.max(full, frameAt(st, s + d).half);
      // Hold the edge lane's line even where the main road is already narrowing beside it.
      const left = Math.min(0, f.half - 2 * full + half), right = Math.max(0, f.half - half), l = side < 0 ? Math.min(lat, left) : Math.max(lat, right); return [f.x - f.tz * l, f.z + f.tx * l, half, level]; };
    const first = hits[0]?.s ?? (dir > 0 ? st.s[st.n - 1] : 0), laid = list.map((q, i) => (i < apart || apart < 0) && hits[i] && (hits[i].s > 2 && hits[i].s < st.s[st.n - 1] - 2) ? put(hits[i].s, q[2], hits[i].lateral, q[3]) : q);
    const lead: number[][] = []; for (let d = LEAD; d >= STEP; d -= STEP) { const s = first - dir * d; if (s >= 0 && s <= st.s[st.n - 1]) lead.push(put(s, list[0][2], 0, 0)); }
    return [...lead, ...laid];
  };
  pts = tuck(pts, slip.from, 1).reverse(); pts = tuck(pts, slip.to, -1).reverse();
  const ease = (list: number[][], w: number) => { const sx = soften(list.map(q => q[0]), w), sz = soften(list.map(q => q[1]), w); return respace(list.map((q, i) => [sx[i], sz[i], q[2], q[3]]), [3]); };
  pts = ease(respace(pts, [3]), 7);
  // Streets can meet at an angle no slip road has: round off just those corners.
  for (let pass = 0; pass < 12; pass++) {
    const tight = pts.map((_, i) => i > 0 && i < pts.length - 1 && radius(pts[i - 1], pts[i], pts[i + 1]) < 48); if (!tight.includes(true)) break;
    const near = pts.map((_, i) => { for (let d = 0; d <= 14; d++) if (tight[i - d] || tight[i + d]) return 1 - d / 15; return 0; }), sx = soften(pts.map(q => q[0]), 9), sz = soften(pts.map(q => q[1]), 9);
    pts = respace(pts.map((q, i) => [lerp(q[0], sx[i], near[i]), lerp(q[1], sz[i], near[i]), q[2], q[3]]), [3]);
  }
  return { slip, pts };
}
/** Builds slip roads together, because two that share a start or an end must stay level until they have parted. */
export function slipRoads(slips: Slip[], built: Strip[] = []): Strip[] {
  const laid = slips.map(lay), flat = laid.map(l => makeStrip(l.slip.id, l.slip.road, 'ramp', Math.max(...l.pts.map(p => Math.floor((2 * p[2]) / LANE) - 1)), l.pts.map(p => ({ x: p[0], y: 0, z: p[1], half: p[2] }))));
  return flat.map((st, k) => {
    const me = laid[k].slip, n = st.n, y = heights(laid[k].pts.map(p => p[3]), 0.05), lock = new Float64Array(n).fill(NaN);
    const hold = (main: Strip, list: number[], mates: Strip[], endY: number) => { const ix = new StripIndex([main, ...mates]); let last = endY;
      for (const i of list) { const near = [-1, 0, 1].flatMap(u => { const o = (st.half[i] + 1.2) * u; return ix.at(st.x[i] - st.tz[i] * o, st.z[i] + st.tx[i] * o, 0.8); }), on = near.find(h => h.strip === main); if (!near.length) break; if (on) last = on.y; lock[i] = last - UNDER; } };
    const order = Array.from({ length: n }, (_, i) => i);
    hold(me.from, order, [...built.filter(b => b !== me.from), ...flat.filter((_, j) => j !== k && slips[j].from === me.from)], me.from.y[me.from.n - 1]);
    hold(me.to, [...order].reverse(), [...built.filter(b => b !== me.to), ...flat.filter((_, j) => j !== k && slips[j].to === me.to)], me.to.y[0]);
    let a = lock.findIndex(v => Number.isNaN(v)), b = n - 1; while (b > a && !Number.isNaN(lock[b])) b--; if (a < 1) a = 1;
    // Stay within a cone from each level end: the slope builds up over 40 m, then holds.
    const ya = lock[a - 1], yb = lock[Math.min(n - 1, b + 1)], reach = (k: number) => (me.climb ?? 0.062) * STEP * (k < 10 ? (k * k) / 20 : k - 5);
    const fit = (t: number, i: number) => i < a || i > b ? lock[i] : clamp(t, Math.max(ya - reach(i - a + 1), yb - reach(b + 1 - i)), Math.min(ya + reach(i - a + 1), yb + reach(b + 1 - i)));
    let v = y.map(fit); for (let pass = 0; pass < 4; pass++) v = soften(v, 6, 1).map(fit);
    v.forEach((t, i) => { st.y[i] = t; }); return st;
  });
}
/** Cuts a raw line to the part between two plan positions (whole line where a position is missing). */
export function between(raw: RawPoint[], from: XZ | null, to: XZ | null): RawPoint[] {
  const spot = (q: XZ) => { let best = Infinity, at = 0, pt: RawPoint = raw[0]; for (let i = 1; i < raw.length; i++) { const a = raw[i - 1], bx = raw[i][0] - a[0], bz = raw[i][1] - a[1], t = clamp(((q[0] - a[0]) * bx + (q[1] - a[1]) * bz) / (bx * bx + bz * bz || 1), 0, 1), x = a[0] + bx * t, z = a[1] + bz * t, d = Math.hypot(q[0] - x, q[1] - z); if (d < best) { best = d; at = i - 1; pt = [x, z, a[2], a[3]]; } } return { at, pt }; };
  const a = from && spot(from), b = to && spot(to), mid = raw.slice(a ? a.at + 1 : 0, b ? b.at + 1 : undefined); return [...(a ? [a.pt] : []), ...mid, ...(b ? [b.pt] : [])];
}

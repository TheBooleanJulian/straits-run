import { clamp, lerp, type XZ } from './line.ts';
import { frameAt, LANE, makeStrip, MARGIN, StripIndex, widthFor, type Strip } from './strip.ts';

/** [x, z, lanes, level]. Lanes and level (1 bridge, 0 ground, -1 tunnel) describe the section that starts at the point. */
export type RawPoint = number[];
export const STEP = 4;
const LEAD = 48;

/** Moving average with a triangular window; the ends stay put. */
export function soften(v: number[], w: number, passes = 2): number[] {
  for (let p = 0; p < passes; p++) v = v.map((_, i) => { const r = Math.min(w, i, v.length - 1 - i); let sum = 0, t = 0; for (let k = -r; k <= r; k++) { const g = r + 1 - Math.abs(k); sum += v[i + k] * g; t += g; } return sum / t; });
  return v;
}
/** Smooths without pulling loops inward, which plain averaging does. */
const round = (v: number[], w: number) => { const a = soften(v, w), b = soften(a, w); return a.map((q, i) => 2 * q - b[i]); };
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
  const nr = normals(p), ex = round(p.map((q, i) => q[0] + (nr[i][0] * q[2] * LANE) / 2), bend), ez = round(p.map((q, i) => q[1] + (nr[i][1] * q[2] * LANE) / 2), bend);
  const half = soften(lanes.map(l => widthFor(l) / 2), 8), edge = normals(ex.map((x, i) => [x, ez[i]]));
  return { x: ex.map((x, i) => x + edge[i][0] * (MARGIN - half[i])), z: ez.map((z, i) => z + edge[i][1] * (MARGIN - half[i])), half, level: p.map(q => q[3]).slice(0, n) };
}
/** Moves the two directions of a road apart where the mapped lines leave no room for a barrier between them. */
export function partOpposites(strips: Strip[], gap = 0.9): void {
  const ix = new StripIndex(strips), shifts = strips.map(st => {
    const need = Array.from({ length: st.n }, (_, i) => { let most = 0; for (const h of ix.at(st.x[i], st.z[i], st.half[i] + gap)) { if (h.strip === st || Math.abs(h.y - st.y[i]) > 3 || st.tx[i] * h.strip.tx[h.i] + st.tz[i] * h.strip.tz[h.i] > -0.8) continue; most = Math.max(most, (st.half[i] + h.strip.half[h.i] + gap - Math.abs(h.lateral)) / 2); } return most; });
    const wide = need.map((_, i) => { let m = 0; for (let k = -12; k <= 12; k++) m = Math.max(m, need[i + k] ?? 0); return m; }); return soften(wide, 12); // full width where it matters, eased in over about 50 m
  });
  strips.forEach((st, k) => { const v = shifts[k]; for (let i = 0; i < st.n; i++) { st.x[i] += st.tz[i] * v[i]; st.z[i] -= st.tx[i] * v[i]; }
    const again = makeStrip(st.id, st.road, st.kind, st.lanes, Array.from({ length: st.n }, (_, i) => ({ x: st.x[i], y: st.y[i], z: st.z[i], half: st.half[i] }))); st.tx.set(again.tx); st.tz.set(again.tz); st.s.set(again.s); });
}
const radius = (a: number[], b: number[], c: number[]) => { const ax = b[0] - a[0], az = b[1] - a[1], bx = c[0] - b[0], bz = c[1] - b[1]; return Math.hypot(ax, az) / (Math.abs(Math.atan2(ax * bz - az * bx, ax * bx + az * bz)) || 1e-9); };
/** Each row is x, z, half width, level. */
export type Laid = number[][];
const cache = new WeakMap<Strip, StripIndex>(), only = (st: Strip) => { let ix = cache.get(st); if (!ix) cache.set(st, (ix = new StripIndex([st]))); return ix; };
/** Slides the ends of a road out from under the edge lane of the road it leaves, and in under the one it joins. */
export function lay(rows: Laid, from: Strip | null, to: Strip | null, slip = true): Laid {
  let pts = rows;
  const tuck = (list: Laid, st: Strip, dir: 1 | -1) => { // dir 1: list runs away from st
    const ix = only(st), hits: (ReturnType<StripIndex['at']>[0] | undefined)[] = []; let apart = -1;
    for (let i = 0; i < list.length && i < 400; i++) { const q = list[i], was = hits[i - 1], all = ix.at(q[0], q[1], 30), h = was ? all.filter(k => Math.abs(k.s - was.s) < 60)[0] : all.sort((a, b) => Math.abs(a.lateral) - Math.abs(b.lateral))[0]; hits.push(h); if (!h || Math.abs(h.lateral) > frameAt(st, h.s).half + q[2]) { apart = i; break; } }
    const side = Math.sign(hits.slice(0, apart < 0 ? undefined : Math.max(2, apart + 1)).reduce((v, h) => h ? h.lateral : v, 0)) || -1;
    const put = (s: number, half: number, lat: number, level: number, lim = 1e9) => { const f = frameAt(st, s); let full = f.half; for (let d = -72; d <= 72; d += 12) full = Math.max(full, frameAt(st, s + d).half);
      // Hold the edge lane's line even where the main road is already narrowing beside it.
      const left = Math.min(0, f.half - 2 * full + half), right = Math.max(0, f.half - half), l = clamp(side < 0 ? Math.min(lat, left) : Math.max(lat, right), -f.half - lim, f.half + lim); return [f.x - f.tz * l, f.z + f.tx * l, half, level]; };
    const first = hits[0]?.s ?? (dir > 0 ? st.s[st.n - 1] : 0), laid = list.map((q, i) => (i < apart || apart < 0) && hits[i] && (hits[i]!.s > 2 && hits[i]!.s < st.s[st.n - 1] - 2) ? put(hits[i]!.s, q[2], hits[i]!.lateral, q[3]) : q);
    const lead: Laid = []; for (let d = LEAD; d >= STEP; d -= STEP) { const s = first - dir * d; if (s >= 0 && s <= st.s[st.n - 1]) lead.push(put(s, list[0][2], 0, list[0][3], slip ? (LEAD - d) * 0.1 - 1.8 : undefined)); // the tip lies on the road even where its lanes are still coming or going
    }
    return [...lead, ...laid];
  };
  if (from) pts = tuck(pts, from, 1); if (to) pts = tuck([...pts].reverse(), to, -1).reverse();
  const near = (i: number, n: number) => clamp((110 - Math.min(from ? i : 1e9, to ? n - 1 - i : 1e9)) / 40, 0, 1); // only the ends moved: fade out, or the cut-off is a kink
  const ease = (list: Laid, w: number) => { const sx = soften(list.map(q => q[0]), w), sz = soften(list.map(q => q[1]), w); return respace(list.map((q, i) => { const w = near(i, list.length); return [lerp(q[0], sx[i], w), lerp(q[1], sz[i], w), q[2], q[3]]; }), [3]); };
  pts = ease(respace(pts, [3]), 7);
  // Streets can meet at an angle no slip road has: round off just those corners.
  for (let pass = 0; pass < 24; pass++) {
    const tight = pts.map((_, i) => i > 0 && i < pts.length - 1 && radius(pts[i - 1], pts[i], pts[i + 1]) < 24); if (!tight.includes(true)) break;
    const by = pts.map((_, i) => { for (let d = 0; d <= 14; d++) if (tight[i - d] || tight[i + d]) return 1 - d / 15; return 0; }), sx = round(pts.map(q => q[0]), 9), sz = round(pts.map(q => q[1]), 9);
    pts = respace(pts.map((q, i) => [lerp(q[0], sx[i], by[i]), lerp(q[1], sz[i], by[i]), q[2], q[3]]), [3]);
  }
  return pts;
}
export const toStrip = (id: string, road: string, kind: Strip['kind'], pts: Laid): Strip => makeStrip(id, road, kind, Math.max(...pts.map(p => Math.floor((2 * p[2]) / LANE) - 1)), pts.map(p => ({ x: p[0], y: 0, z: p[1], half: p[2] })));

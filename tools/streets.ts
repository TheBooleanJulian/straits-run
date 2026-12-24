// Streets between an exit and the way back up. Where a slip road stops at a street, this finds the way a driver would take along the
// mapped streets to the slip roads that go back onto the expressway, and lays those streets as one-lane strips: long stretches, and a
// short turn for each movement at a junction. Streets used by several exits are laid once. Used by tools/build-network.ts.
import { makeStrip, StripIndex, widthFor, type Hit, type Strip } from '../src/roads/strip.ts';
import { soften } from '../src/roads/real.ts';

export interface StreetFile { names: string[]; nodes: [number, number][]; ways: number[][] }
/** An end of the road network at a street: strip number and the map's node there. */
export interface Tip { k: number; node: [number, number] }
/** Where a piece begins or ends: a strip of the road network, or another piece. */
export type Ref = { fixed: number } | { piece: number };
/** wheres: the expressway directions it leads to. used: how many ways use it. over: samples that stand above another road. */
export interface Piece { strip: Strip; from: Ref; to: Ref; turn: boolean; name: string; wheres: string[]; used: number; over: number[] }
/** Expressways that meet but have no slip road for this one movement: the shortest way between them by street is laid as well. */
export const BY_STREET = [['AYE-W', 'CTE-N'], ['MCE-W', 'CTE-N'], ['ECP-W', 'PIE-E'], ['ECP-E', 'PIE-E'], ['PIE-W', 'TPE-E']];
export interface Way { from: number; to: number; where: string; kind: 'U-turn' | 'rejoin' | 'onward'; metres: number }

const STEP = 4, TRIM = 14, LONG = 45, KEEP_LEFT = 4.2, HALF = widthFor(1) / 2, FAR = 3200, FARTHEST = 6500, CLEAR = 6.4, LEAST = 4.9, SLOPE = 0.085, STEEP = 0.14;
type P = number[]; // x, z, level
const gap = (a: P, b: P) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const turnOf = (ax: number, az: number, bx: number, bz: number) => Math.abs(Math.atan2(ax * bz - az * bx, ax * bx + az * bz)) * 180 / Math.PI;

function respace(pts: P[]): P[] {
  const s = [0]; for (let i = 1; i < pts.length; i++) s.push(s[i - 1] + gap(pts[i - 1], pts[i])); const total = s[s.length - 1], n = Math.max(2, Math.round(total / STEP)), out: P[] = []; let j = 0;
  for (let k = 0; k <= n; k++) { const d = (total * k) / n; while (j < pts.length - 2 && s[j + 1] <= d) j++; const t = Math.max(0, Math.min(1, (d - s[j]) / (s[j + 1] - s[j] || 1))); out.push([pts[j][0] + (pts[j + 1][0] - pts[j][0]) * t, pts[j][1] + (pts[j + 1][1] - pts[j][1]) * t, pts[j][2]]); }
  return out;
}
function cut(pts: P[], a: number, b: number): P[] { // drops a metres from the start and b from the end
  const out: P[] = []; let s = 0, total = 0; for (let i = 1; i < pts.length; i++) total += gap(pts[i - 1], pts[i]);
  for (let i = 1; i < pts.length; i++) { const d = gap(pts[i - 1], pts[i]), at = (v: number): P => { const t = d ? (v - s) / d : 0; return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * t, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * t, pts[i - 1][2]]; };
    const lo = Math.max(a, s), hi = Math.min(total - b, s + d); if (lo < hi) { if (!out.length) out.push(at(lo)); const q = at(hi); if (hi === s + d && i < pts.length - 1) q[2] = pts[i][2]; /* a level counts from its point on */ out.push(q); } s += d; }
  return out;
}
const radius = (a: P, b: P, c: P) => { const t = turnOf(b[0] - a[0], b[1] - a[1], c[0] - b[0], c[1] - b[1]) * Math.PI / 180; return t < 1e-6 ? 1e9 : gap(a, b) / t; };
/** Rounds off corners tighter than `least`, keeping both ends and their direction. */
function relax(raw: P[], least: number): { pts: P[]; tightest: number } {
  let pts = respace(raw); const worst = () => { let r = 1e9; for (let i = 1; i < pts.length - 1; i++) r = Math.min(r, radius(pts[i - 1], pts[i], pts[i + 1])); return r; };
  for (let pass = 0; pass < 240; pass++) { const n = pts.length, tight = pts.map((_, i) => i > 0 && i < n - 1 && radius(pts[i - 1], pts[i], pts[i + 1]) < least); if (!tight.includes(true)) break;
    pts = pts.map((q, i) => { if (i < 2 || i > n - 3) return q; let near = false; for (let d = -4; d <= 4; d++) near ||= !!tight[i + d]; return near ? [q[0] / 2 + (pts[i - 1][0] + pts[i + 1][0]) / 4, q[1] / 2 + (pts[i - 1][1] + pts[i + 1][1]) / 4, q[2]] : q; });
    if (pass % 12 === 11) pts = respace(pts); }
  return { pts: respace(pts), tightest: worst() };
}
/** The shortest line from one place and direction to another that never turns tighter than r (a Dubins path). */
export function dubins(x0: number, z0: number, h0: number, x1: number, z1: number, h1: number, r: number): [number, number][] {
  const TAU = 2 * Math.PI, mod = (a: number) => ((a % TAU) + TAU) % TAU, D = Math.hypot(x1 - x0, z1 - z0) / r, th = Math.atan2(z1 - z0, x1 - x0), a = mod(h0 - th), b = mod(h1 - th), sa = Math.sin(a), sb = Math.sin(b), ca = Math.cos(a), cb = Math.cos(b), cab = Math.cos(a - b);
  const words: [string, number, number, number][] = [], add = (w: string, u: number, p: number, q: number) => { if ([u, p, q].every(Number.isFinite)) words.push([w, mod(u), w[1] === 'S' ? p : mod(p), mod(q)]); };
  { const p = 2 + D * D - 2 * cab + 2 * D * (sa - sb); if (p >= 0) { const v = Math.atan2(cb - ca, D + sa - sb); add('LSL', v - a, Math.sqrt(p), b - v); } }
  { const p = 2 + D * D - 2 * cab + 2 * D * (sb - sa); if (p >= 0) { const v = Math.atan2(ca - cb, D - sa + sb); add('RSR', a - v, Math.sqrt(p), v - b); } }
  { const p = -2 + D * D + 2 * cab + 2 * D * (sa + sb); if (p >= 0) { const l = Math.sqrt(p), v = Math.atan2(-ca - cb, D + sa + sb) - Math.atan2(-2, l); add('LSR', v - a, l, v - b); } }
  { const p = D * D - 2 + 2 * cab - 2 * D * (sa + sb); if (p >= 0) { const l = Math.sqrt(p), v = Math.atan2(ca + cb, D - sa - sb) - Math.atan2(2, l); add('RSL', a - v, l, b - v); } }
  { const c = (6 - D * D + 2 * cab + 2 * D * (sa - sb)) / 8; if (Math.abs(c) <= 1) { const p = mod(TAU - Math.acos(c)), v = mod(a - Math.atan2(ca - cb, D - sa + sb) + p / 2); add('RLR', v, p, a - b - v + p); } }
  { const c = (6 - D * D + 2 * cab + 2 * D * (sb - sa)) / 8; if (Math.abs(c) <= 1) { const p = mod(TAU - Math.acos(c)), v = mod(-a - Math.atan2(ca - cb, D + sa - sb) + p / 2); add('LRL', v, p, mod(b) - a - v + p); } }
  const lay = ([w, ...len]: [string, number, number, number]) => { const out: [number, number][] = [[x0, z0]]; let x = x0, z = z0, h = h0; for (let k = 0; k < 3; k++) { const n = Math.max(1, Math.ceil((len[k] * r) / 1)), d = len[k] / n; for (let i = 0; i < n; i++) { const turn = w[k] === 'L' ? d : w[k] === 'R' ? -d : 0; x += Math.cos(h + turn / 2) * d * r; z += Math.sin(h + turn / 2) * d * r; h += turn; out.push([x, z]); } } return out; };
  for (const w of words.sort((p, q) => p[1] + p[2] + p[3] - q[1] - q[2] - q[3])) { const out = lay(w), [x, z] = out[out.length - 1]; if (Math.hypot(x - x1, z - z1) < 0.5) return out; } return [];
}
const strip = (id: string, pts: P[], half: (t: number) => number = () => HALF) => makeStrip(id, '', 'ramp', 1, pts.map((p, i) => ({ x: p[0], y: 0, z: p[1], half: half(i / (pts.length - 1)) })));

export function layStreets(file: StreetFile, all: Strip[], ends: Tip[], starts: Tip[], into: (k: number) => string, back: (k: number) => string, levelAt: (h: Hit) => number, say: (s: string) => void): { pieces: Piece[]; ways: Way[] } {
  // The streets as one-way edges between neighbouring nodes.
  const { nodes, names } = file, A: number[] = [], B: number[] = [], level: number[] = [], name: number[] = [], two: boolean[] = [], size: number[] = [], dx: number[] = [], dz: number[] = [], out: number[][] = nodes.map(() => []);
  const edge = (a: number, b: number, w: number[], both: boolean) => { const d = gap(nodes[a], nodes[b]); if (d < 0.01) return; out[a].push(A.length); A.push(a); B.push(b); name.push(w[0]); level.push(w[2]); two.push(both); size.push(d); dx.push((nodes[b][0] - nodes[a][0]) / d); dz.push((nodes[b][1] - nodes[a][1]) / d); };
  for (const w of file.ways) for (let i = 4; i < w.length; i++) { edge(w[i - 1], w[i], w, !w[1]); if (!w[1]) edge(w[i], w[i - 1], w, true); }
  const number = new Map(nodes.map((p, i) => [`${p[0]},${p[1]}`, i])), nodeOf = (t: Tip) => number.get(`${t.node[0]},${t.node[1]}`) ?? -1, opposite = (d: string) => d.slice(0, -1) + ({ N: 'S', S: 'N', E: 'W', W: 'E' } as Record<string, string>)[d.slice(-1)];
  const goes = new Map(starts.map(t => [t.k, into(t.k)])), startsAt = new Map<number, number[]>(); for (const t of starts) { const n = nodeOf(t); if (!goes.get(t.k)) continue; startsAt.set(n, [...(startsAt.get(n) ?? []), t.k]); if (n < 0) startsAt.delete(n); }
  // A slip road that only leads to another street is one more stretch a way may take.
  const slip = new Map<number, string>(), ex = dx.slice(), ez = dz.slice(), tok = (g: number) => slip.get(g) ?? g;
  for (const t of starts) { const e = ends.find(o => o.k === t.k), a = nodeOf(t), b = e ? nodeOf(e) : -1, st = all[t.k]; if (goes.get(t.k) || a < 0 || b < 0 || a === b) continue; const g = A.length; out[a].push(g); A.push(a); B.push(b); name.push(0); level.push(0); two.push(false); size.push(st.s[st.n - 1]); dx.push(st.tx[0]); dz.push(st.tz[0]); ex.push(st.tx[st.n - 1]); ez.push(st.tz[st.n - 1]); slip.set(g, `D${t.k}`); }
  const shut = new Set<number>(), noTurn = new Set<string>(), index = new StripIndex(all);

  /** The shortest ways from the end of a slip road: back the other way, back the same way, and to other expressways close by. */
  const find = (t: Tip) => { const near = search(t, FAR, 125); return near.length ? near : search(t, FARTHEST, 175); };
  /** far: how long a way may be. sharp: the sharpest turn, in degrees; an exit without any other way may turn right round. */
  const search = (t: Tip, far: number, sharp: number, every = false) => {
    const n0 = nodeOf(t), road = back(t.k), st = all[t.k], e = st.n - 1, X = `X${t.k}`, found: { tokens: (number | string)[]; k: number; where: string; metres: number }[] = [], got = new Set<string>(); if (n0 < 0 || !road) return found;
    const prev = new Map<number, number>(), cost = new Map<number, number>(), done = new Set<number>(), heap: [number, number][] = [];
    const arrive = (n: number, from: number | string, x: number, z: number, d: number) => { for (const k of startsAt.get(n) ?? []) { const where = goes.get(k)!, s = all[k]; if (got.has(where) || turnOf(x, z, s.tx[0], s.tz[0]) > sharp || noTurn.has(`${typeof from === 'number' ? tok(from) : from}>S${k}`) || Math.abs(s.y[0] - st.y[e]) > 40) continue; got.add(where); const tokens: (number | string)[] = [`S${k}`]; for (let q = from; typeof q === 'number'; q = prev.get(q) ?? X) tokens.push(tok(q)); tokens.push(X); found.push({ tokens: tokens.reverse(), k, where, metres: d }); } };
    const step = (n: number, from: number | string, x: number, z: number, d: number) => { for (const g of out[n]) { if (shut.has(g) || done.has(g) || noTurn.has(`${typeof from === 'number' ? tok(from) : from}>${tok(g)}`)) continue; const a = turnOf(x, z, dx[g], dz[g]); if (a > sharp) continue; const c = d + size[g] + (a > 125 ? 200 : a > 40 ? 20 : 0); if (c < (cost.get(g) ?? far)) { cost.set(g, c); if (typeof from === 'number') prev.set(g, from); else prev.delete(g); heap.push([c, g]); } } };
    arrive(n0, X, st.tx[e], st.tz[e], 0); step(n0, X, st.tx[e], st.tz[e], 0);
    while (heap.length) { let b = 0; for (let i = 1; i < heap.length; i++) if (heap[i][0] < heap[b][0]) b = i; const [c, g] = heap[b]; heap[b] = heap[heap.length - 1]; heap.pop(); if (done.has(g)) continue; done.add(g); arrive(B[g], g, ex[g], ez[g], c); step(B[g], g, ex[g], ez[g], c); }
    if (every) return found; const other = found.filter(f => f.where !== road && f.where !== opposite(road) && f.metres < (far > FAR ? far : 2000)).slice(0, 2); return found.filter(f => f.where === road || f.where === opposite(road) || other.includes(f));
  };

  const why: Record<string, number> = {}; let pieces: Piece[] = [], ways: Way[] = [];
  for (let pass = 0; pass < 150; pass++) {
    const paths = ends.flatMap(t => find(t).map(f => ({ ...f, end: t.k })));
    for (const [a, b] of BY_STREET) { if (paths.some(p => back(p.end) === a && p.where === b)) continue; const best = ends.filter(t => back(t.k) === a).flatMap(t => search(t, FARTHEST, 125, true).filter(f => f.where === b).map(f => ({ ...f, end: t.k }))).sort((p, q) => p.metres - q.metres)[0]; if (best) paths.push(best); }
    ways = paths.map(p => ({ from: p.end, to: p.k, where: p.where, kind: p.where === back(p.end) ? 'rejoin' : p.where === opposite(back(p.end)) ? 'U-turn' : 'onward', metres: Math.round(p.metres) }));
    if (!pass) say(`the map has a way back for ${new Set(ways.map(w => w.from)).size} of ${ends.length} exits, ${ways.filter(w => w.kind === 'U-turn').length} with a U-turn`);
    // Runs of edges that are always driven one after another make one stretch.
    const next = new Map<number | string, Set<number | string>>(), last = new Map<number | string, Set<number | string>>(), put = <K, V>(m: Map<K, Set<V>>, k: K, v: V) => { const s = m.get(k); if (s) s.add(v); else m.set(k, new Set([v])); };
    for (const p of paths) for (let i = 1; i < p.tokens.length; i++) { put(next, p.tokens[i - 1], p.tokens[i]); put(last, p.tokens[i], p.tokens[i - 1]); }
    const bends = (a: number, b: number) => turnOf(dx[a], dz[a], dx[b], dz[b]) > 55, only = (m: typeof next, k: number | string) => { const s = m.get(k); return s?.size === 1 ? [...s][0] : undefined; }, runOf = new Map<number | string, number>(), runs: (number | string)[][] = [];
    for (const p of paths) for (const t of p.tokens) { if (runOf.has(t)) continue; let a = t; if (typeof t === 'number') for (let q = only(last, a); typeof q === 'number' && only(next, q) === a && q !== t && !bends(q, a as number); q = only(last, a)) a = q; const run = [a]; if (typeof a === 'number') for (let q = only(next, a); typeof q === 'number' && only(last, q) === run[run.length - 1] && q !== a && !bends(run[run.length - 1] as number, q); q = only(next, q)) run.push(q); run.forEach(q => runOf.set(q, runs.length)); runs.push(run); }
    /** The line driven along some edges: the map's own on a one-way street, left of it on a two-way one. */
    const line = (run: number[]): P[] => { const side = (g: number) => two[g] ? KEEP_LEFT : 0, pts: P[] = []; for (let i = 0; i <= run.length; i++) { const e = run[Math.max(0, i - 1)], f = run[Math.min(run.length - 1, i)], n = nodes[i < run.length ? A[f] : B[e]]; let nx = dz[e] + dz[f], nz = -dx[e] - dx[f]; const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l; const o = (side(e) + side(f)) / 2 / Math.max(0.6, nx * dz[e] - nz * dx[e]); pts.push([n[0] + nx * o, n[1] + nz * o, level[f]]); } return pts; };
    // The game follows one place per strip, so a stretch that comes back beside itself is cut in two between the places that meet.
    for (let q = 0; q < runs.length; q++) { const run = runs[q] as number[]; if (run.length < 2 || typeof run[0] === 'string') continue; const pts = respace(line(run)); let mid = -1;
      for (let i = 0; i < pts.length && mid < 0; i += 2) for (let j = i + 15; j < pts.length; j += 2) if (gap(pts[i], pts[j]) < 16) { let k = j; while (k + 1 < pts.length && gap(pts[i], pts[k + 1]) < gap(pts[i], pts[k])) k++; mid = ((i + k) / 2) * STEP; break; }
      if (mid < 0) continue; let d = 0, best = 1, bd = 1e9; for (let i = 0; i < run.length - 1; i++) { d += size[run[i]]; if (Math.abs(d - mid) < bd) { bd = Math.abs(d - mid); best = i + 1; } }
      const rest = run.splice(best); rest.forEach(g => runOf.set(g, runs.length)); runs.push(rest); q--; }
    const length = runs.map(r => typeof r[0] === 'string' ? 1e9 : (r as number[]).reduce((s, g) => s + size[g], 0));
    pieces = []; const lastTurn = new Map<number, string>(), tokensOf: number[][] = [], lines: P[][] = [], pieceOf = new Map<number, number>();
    const bad = new Set<number>(), badTurn = new Set<string>(), fail = (reason: string) => { why[reason] = (why[reason] ?? 0) + 1; }, faults: { i: number; reason: string; by: number; x: number; z: number }[] = [];
    runs.forEach((r, q) => { if (length[q] < LONG || typeof r[0] === 'string') return; let { pts, tightest } = relax(cut(line(r as number[]), TRIM, TRIM), 10); for (const [a, b] of [[26, TRIM], [TRIM, 26], [26, 26], [40, 40]]) if (tightest < 6.5 && length[q] > a + b + 30) ({ pts, tightest } = relax(cut(line(r as number[]), a, b), 10)); /* a corner right at the junction belongs to the turn */ if (tightest < 6.5) { fail('tight street'); (r as number[]).forEach((g, i) => { if (i) badTurn.add(`${r[i - 1]}>${g}`); }); }
      pieceOf.set(q, pieces.length); tokensOf.push(r as number[]); lines.push(pts); pieces.push({ strip: strip('', pts), from: { piece: -1 }, to: { piece: -1 }, turn: false, name: names[name[r[Math.floor(r.length / 2)] as number]], wheres: [], used: 0, over: [] }); });
    // Keep a stretch off the road beside it: the game's roads are a little wider than the map's.
    for (let round = 0; round < 3; round++) { const own = new StripIndex(pieces.map(p => p.strip)), moved = pieces.map((p, q) => { const st = p.strip, push = Array.from({ length: st.n }, (_, i) => { let most = 0; const l = lines[q][i][2];
        for (const [ix, share] of [[index, 1], [own, 0.5]] as const) for (const h of ix.at(st.x[i], st.z[i], HALF + 0.9)) { if (h.strip === st) continue; const dot = st.tx[i] * h.strip.tx[h.i] + st.tz[i] * h.strip.tz[h.i], lat = (h.strip.x[h.i] - st.x[i]) * -st.tz[i] + (h.strip.z[h.i] - st.z[i]) * st.tx[i], over = HALF + h.strip.half[h.i] + 0.9 - Math.abs(lat);
          if (Math.abs(dot) < 0.8 || over < 0 || over > 9.5 || (share === 0.5 && dot > 0) || (share === 1 ? levelAt(h) !== l : false)) continue; const v = -Math.sign(lat) * over * share; if (Math.abs(v) > Math.abs(most)) most = v; }
        return most; }); if (!push.some(v => v)) return lines[q];
      const wide = push.map((_, i) => { let m = 0; for (let d = -7; d <= 7; d++) { const v = push[i + d] ?? 0; if (Math.abs(v) > Math.abs(m)) m = v; } return m; }), s = soften(wide, 6); return relax(lines[q].map((o, i) => [st.x[i] - st.tz[i] * s[i], st.z[i] + st.tx[i] * s[i], o[2]]), 10).pts; });
      moved.forEach((m, q) => { lines[q] = m; pieces[q].strip = strip('', m); }); }
    // One turn for every movement between two stretches, through whatever short bits lie between.
    const ref = (r: number): Ref => { const t = runs[r][0]; return typeof t === 'string' ? { fixed: Number(t.slice(1)) } : { piece: pieceOf.get(r)! }; }, body = (r: Ref) => 'fixed' in r ? all[r.fixed] : pieces[r.piece].strip, turns = new Map<string, number>();
    for (const p of paths) { const seq: number[] = []; for (const t of p.tokens) { const r = runOf.get(t)!; if (seq[seq.length - 1] !== r) seq.push(r); }
      const stops = seq.flatMap((r, i) => length[r] >= LONG ? [i] : []); for (const i of stops) { const r = ref(seq[i]); if ('piece' in r) { const q = pieces[r.piece]; q.used++; if (!q.wheres.includes(p.where)) q.wheres.push(p.where); } }
      for (let j = 1; j < stops.length; j++) { const a = seq[stops[j - 1]], b = seq[stops[j]], key = `${a}>${b}`; let q = turns.get(key);
        if (q === undefined) { const from = ref(a), to = ref(b), sa = body(from), sb = body(to), e = sa.n - 1, via = seq.slice(stops[j - 1] + 1, stops[j]).flatMap(r => runs[r] as number[]), ra = runs[a], rb = runs[b], tail = ra[ra.length - 1], head = rb[0], lvA = typeof tail === 'number' ? level[tail] : undefined, lvB = typeof head === 'number' ? level[head] : undefined, lv0 = lvA ?? lvB ?? 0;
          const mid: P[] = []; if (typeof tail === 'number') mid.push(line(ra as number[]).at(-1)!); if (via.length) mid.push(...line(via)); if (typeof head === 'number') mid.push(line(rb as number[])[0]); if (!mid.length) mid.push([...ends.find(t => t.k === (from as { fixed: number }).fixed)!.node, lv0]);
          const p0: P = [sa.x[e], sa.z[e], lv0], p1: P = [sb.x[0], sb.z[0], lvB ?? lv0], raw: P[] = [p0, [p0[0] + sa.tx[e] * 4, p0[1] + sa.tz[e] * 4, lv0]]; for (const m of mid) if (gap(m, raw[raw.length - 1]) > 2.5 && gap(m, p1) > 5) raw.push([m[0], m[1], m[2] ?? lv0]); raw.push([p1[0] - sb.tx[0] * 4, p1[1] - sb.tz[0] * 4, p1[2]], p1);
          let { pts, tightest } = relax(raw, 7.8); const turning = (l: P[]) => { let v = 0; for (let i = 2; i < l.length; i++) v += turnOf(l[i - 1][0] - l[i - 2][0], l[i - 1][1] - l[i - 2][1], l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1]); return v; }, straight = gap(p0, p1), off = (l: P[]) => { const n = l.length - 1; return Math.max(turnOf(sa.tx[e], sa.tz[e], l[1][0] - l[0][0], l[1][1] - l[0][1]), turnOf(sb.tx[0], sb.tz[0], l[n][0] - l[n - 1][0], l[n][1] - l[n - 1][1])); };
          if (off(pts) > 25) tightest = 0; // it must leave and arrive in the direction of the road
          if ((tightest < 7 || turning(pts) > 200) && via.reduce((s, g) => s + size[g], 0) < 70) for (const r of [12, 10, 8.4]) { const l = dubins(p0[0], p0[1], Math.atan2(sa.tz[e], sa.tx[e]), p1[0], p1[1], Math.atan2(sb.tz[0], sb.tx[0]), r).map((q): P => [q[0], q[1], lv0]); if (l.length < 3) continue; const smooth = respace(l), n = smooth.length; let tight = 1e9; for (let i = 1; i < n - 1; i++) tight = Math.min(tight, radius(smooth[i - 1], smooth[i], smooth[i + 1])); if (tight > 6.6 && (turning(smooth) < 280 || r === 8.4) && n * STEP < straight * 1.6 + 75) { pts = smooth; tightest = tight; break; } }
          const ha = sa.half[e], hb = sb.half[0], fade = (t: number) => { const v = Math.max(0, 1 - 3 * t); return v * v * (3 - 2 * v); };
          const chain = [tail, ...via, head]; const sharp = turning(pts);
          if (tightest < 6.3 || sharp > 400) { fail('tight turn'); badTurn.add(`${chain[chain.length - 2]}>${head}`); }
          q = pieces.length; turns.set(key, q); lastTurn.set(q, `${chain[chain.length - 2]}>${head}`); tokensOf.push(chain.filter(t => typeof t === 'number') as number[]); lines.push(pts); const label = typeof head === 'number' ? names[name[rb[Math.floor(rb.length / 2)] as number]] : '';
          pieces.push({ strip: strip('', pts, t => Math.max(HALF + (ha - HALF) * fade(t), HALF + (hb - HALF) * fade(1 - t))), from, to, turn: true, name: label, wheres: [], used: 0, over: [] }); }
        const c = pieces[q]; c.used++; if (!c.wheres.includes(p.where)) c.wheres.push(p.where); } }
    pieces.forEach((c, q) => { if (!c.turn) return; if ('piece' in c.from) { const a = pieces[c.from.piece]; if ('piece' in a.to && a.to.piece < 0) a.to = { piece: q }; } if ('piece' in c.to) { const b = pieces[c.to.piece]; if ('piece' in b.from && b.from.piece < 0) b.from = { piece: q }; } });

    // Heights: level with what they join, clear of what they cross, and gentle.
    const first: number[] = []; let n = 0; for (const p of pieces) { first.push(n); n += p.strip.n; } const own = new StripIndex(pieces.map(p => p.strip)), num = new Map(pieces.map((p, q) => [p.strip, q])), lv = new Int8Array(n), want = new Float64Array(n), lo = new Float64Array(n).fill(-1e9), hi = new Float64Array(n).fill(1e9), pin = new Float64Array(n).fill(NaN), at = (i: number) => { let q = 0, r = pieces.length - 1; while (q < r) { const m = (q + r + 1) >> 1; if (first[m] <= i) q = m; else r = m - 1; } return q; };
    const ties: [number, number][] = [], over: [number, number][] = [], same = (a: Ref, b: Ref) => 'fixed' in a ? 'fixed' in b && a.fixed === b.fixed : 'piece' in b && a.piece === b.piece;
    const blame = (i: number, reason: string, by: number) => { const q = at(i), st = pieces[q].strip; faults.push({ i, reason, by, x: st.x[i - first[q]], z: st.z[i - first[q]] }); }, act = (i: number, reason: string) => { fail(reason); const q = at(i), p = pieces[q], toks = tokensOf[q]; if (p.turn) { badTurn.add(lastTurn.get(q)!); return; }
      const s = p.strip.s[i - first[q]] + TRIM; let d = 0; for (const g of toks) { if (d + size[g] > s - 8 && d < s + 8) bad.add(g); d += size[g]; } };
    pieces.forEach((p, q) => { const st = p.strip, f = first[q]; for (let i = 0; i < st.n; i++) { const a = f + i, mine = lines[q]; let l = mine[Math.min(i, mine.length - 1)][2]; for (let d = 1; !l && d <= 4; d++) l = mine[i - d]?.[2] || mine[i + d]?.[2] || 0; /* bridge tags stop a little short */ lv[a] = l; want[a] = l > 0 ? 8.4 + 3 * (l - 1) : l < 0 ? -5.5 : 1.2; } });
    /** The slip road a piece starts from or leads to, and any other that shares its surface there, is no obstacle close to the join. */
    const pave = new Map<number, Set<Strip>>(), joins = (p: Piece, o: Strip, i: number, st: Strip) => { for (const [r, near, head] of [[p.from, st.s[i], true], [p.to, st.s[st.n - 1] - st.s[i], false]] as [Ref, number, boolean][]) { if (!('fixed' in r) || near > 32) continue; let s = pave.get(r.fixed); if (!s) { const f = all[r.fixed], e = head ? f.n - 1 : 0; pave.set(r.fixed, (s = new Set(index.at(f.x[e], f.z[e], 2).filter(h => h.strip.kind === 'ramp' && Math.abs(h.y - f.y[e]) < 1).map(h => h.strip)))); } if (s.has(o)) return true; } return false; };
    /** Whether the slip road at this end of a piece still touches an expressway itself; then the street may too, for a little longer. */
    const touch = (p: Piece, i: number, o: Strip) => { const st = p.strip; for (const [r, near, head] of [[p.from, st.s[i], true], [p.to, st.s[st.n - 1] - st.s[i], false]] as [Ref, number, boolean][]) { if (!('fixed' in r) || near > 40) continue; const f = all[r.fixed], e = head ? f.n - 1 : 0; if (index.at(f.x[e], f.z[e], f.half[e] + 0.6).some(h => h.strip === o && Math.abs(h.y - f.y[e]) < 0.6)) return true; } return false; };
    pieces.forEach((p, q) => { const st = p.strip, f = first[q], ends2: [Ref, number, number][] = [[p.from, 0, 1], [p.to, st.n - 1, 0]];
      for (const [r, i, head] of ends2) { if ('fixed' in r) pin[f + i] = head ? all[r.fixed].y[all[r.fixed].n - 1] : all[r.fixed].y[0]; else if (p.turn) ties.push([f + i, first[r.piece] + (head ? pieces[r.piece].strip.n - 1 : 0)]); }
      for (let i = 0; i < st.n; i++) { const a = f + i;
        for (const h of index.at(st.x[i], st.z[i], HALF + 0.3)) { if (joins(p, h.strip, i, st)) continue; let l = levelAt(h), mine = lv[a]; if (l === mine && h.strip.kind !== 'ramp') { /* one of them is a bridge whose tag stops short of here */ for (let d = 1; d <= 14 && l === mine; d++) { mine = lines[q][i - d]?.[2] || lines[q][i + d]?.[2] || mine; for (const e of [h.i - d, h.i + d]) if (l === lv[a] && e >= 0 && e < h.strip.n) l = levelAt({ ...h, i: e }) || l; } }
          // A bridge tag may also run a few metres on, to where the street is already level with the slip road beside it.
          if (l !== mine && h.strip.kind === 'ramp' && st.tx[i] * h.strip.tx[h.i] + st.tz[i] * h.strip.tz[h.i] > 0.9) for (let d = -3; d <= 3; d++) if (i + d >= 0 && i + d < st.n && lv[a + d] === l) mine = l;
          // Side by side at different heights, with no more than the edges touching, is neither over nor under.
          if (l !== mine && h.strip.kind === 'ramp' && st.tx[i] * h.strip.tx[h.i] + st.tz[i] * h.strip.tz[h.i] > 0.9 && Math.abs(h.lateral) > h.strip.half[h.i] + HALF - 0.6) continue;
          if (l === mine) { if (h.strip.kind === 'carriageway') { if (h.y > 5.6) hi[a] = Math.min(hi[a], h.y - CLEAR); else if (h.y < -5) lo[a] = Math.max(lo[a], h.y + CLEAR); else if (touch(p, i, h.strip)) { if (Number.isNaN(pin[a])) pin[a] = h.y - 0.02; } else blame(a, 'expressway on the level', 50); } else if (Number.isNaN(pin[a])) pin[a] = h.y - 0.02; } else if (mine > l) lo[a] = Math.max(lo[a], h.y + CLEAR); else hi[a] = Math.min(hi[a], h.y - CLEAR); }
        for (const h of own.at(st.x[i], st.z[i], HALF + 1)) { const m = num.get(h.strip)!; if (m === q) continue; const o = pieces[m], b = first[m] + h.i, near = same(p.from, o.from) || same(p.to, o.to) || same(p.from, { piece: m }) || same(p.to, { piece: m }) || same(o.from, { piece: q }) || same(o.to, { piece: q }); if (lv[a] === lv[b] || near) ties.push([a, b]); else if (lv[a] > lv[b]) over.push([a, b]); } } });
    const y = Float64Array.from(want); for (let i = 0; i < n; i++) if (!Number.isNaN(pin[i])) y[i] = pin[i];
    for (let r = 0; r < 600; r++) { const settle = r >= 450, pull = settle ? 0 : 0.02 * (1 - r / 450); // the last rounds only make the rules agree
      for (let i = 0; i < n; i++) y[i] += (want[i] - y[i]) * pull;
      if (!settle || r % 10 === 0) pieces.forEach((p, q) => { const f = first[q], st = p.strip; for (let i = 1; i < st.n - 1; i++) y[f + i] += ((y[f + i - 1] + y[f + i + 1]) / 2 - y[f + i]) * 0.5; });
      for (const [a, b] of over) { const lack = CLEAR - (y[a] - y[b]); if (lack > 0) { y[a] += lack / 2; y[b] -= lack / 2; } }
      for (let i = 0; i < n; i++) { if (y[i] < lo[i]) y[i] = lo[i]; if (y[i] > hi[i]) y[i] = hi[i]; }
      for (const [a, b] of ties) y[a] = y[b] = (y[a] + y[b]) / 2;
      for (let i = 0; i < n; i++) if (!Number.isNaN(pin[i])) y[i] = pin[i];
      pieces.forEach((p, q) => { const f = first[q], st = p.strip; for (const dir of [1, -1]) for (let k = 1; k < st.n; k++) { const i = dir > 0 ? k : st.n - k, lim = SLOPE * (st.s[i] - st.s[i - 1]), e = y[f + i] - y[f + i - 1], o = Math.abs(e) - lim; if (o > 0) { const m = Math.sign(e) * o / 2; y[f + i - 1] += m; y[f + i] -= m; } } }); }
    // Ends meet exactly.
    pieces.forEach((p, q) => { if (!p.turn) return; for (const [r, head] of [[p.from, 1], [p.to, 0]] as [Ref, number][]) { const goal = 'fixed' in r ? pin[first[q] + (head ? 0 : p.strip.n - 1)] : y[first[r.piece] + (head ? pieces[r.piece].strip.n - 1 : 0)], f = first[q], e = goal - y[f + (head ? 0 : p.strip.n - 1)], m = Math.min(8, p.strip.n - 1); for (let d = 0; d < m; d++) y[f + (head ? d : p.strip.n - 1 - d)] += e * (1 - d / m); } });
    pieces.forEach((p, q) => { const st = p.strip, f = first[q]; for (let i = 0; i < st.n; i++) { st.y[i] = y[f + i]; if (i && Math.abs(y[f + i] - y[f + i - 1]) > STEEP * (st.s[i] - st.s[i - 1])) blame(f + i, 'steep', 60 * (Math.abs(y[f + i] - y[f + i - 1]) / (st.s[i] - st.s[i - 1]) - STEEP)); if (lo[f + i] > -1e8 && y[f + i] < lo[f + i] - CLEAR + LEAST || hi[f + i] < 1e8 && y[f + i] > hi[f + i] + CLEAR - LEAST) blame(f + i, 'no headroom', 1 + Math.max(lo[f + i] - y[f + i], y[f + i] - hi[f + i])); if (lo[f + i] > -1e8) p.over.push(i); if (!Number.isNaN(pin[f + i]) && Math.abs(pin[f + i] - y[f + i]) > 0.3) blame(f + i, 'slip road height', Math.abs(pin[f + i] - y[f + i])); } });
    for (const [a, b] of over) { if (y[a] - y[b] < LEAST) blame(pieces[at(a)].used < pieces[at(b)].used ? a : b, 'streets too close', LEAST - y[a] + y[b]); else pieces[at(a)].over.push(a - first[at(a)]); } for (const [a, b] of ties) if (Math.abs(y[a] - y[b]) > 0.6) blame(pieces[at(a)].used < pieces[at(b)].used ? a : b, 'streets not level', Math.abs(y[a] - y[b]));
    // One contradiction pulls everything near it out of shape, so only the worst of each neighbourhood goes before trying again.
    faults.sort((a, b) => b.by - a.by); const acted: typeof faults = []; for (const f of faults) if (!acted.some(o => Math.hypot(o.x - f.x, o.z - f.z) < 700)) { acted.push(f); act(f.i, f.reason); }
    if (!bad.size && !badTurn.size) { say(`streets settled after ${pass + 1} passes; turned down on the way: ${JSON.stringify(why)}`); return { pieces, ways }; }
    for (const g of bad) shut.add(g); for (const t of badTurn) noTurn.add(t);
  }
  throw new Error(`The streets did not settle: ${JSON.stringify(why)}`);
}

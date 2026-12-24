// Street junctions for tools/build-network.ts. Where a slip road leaves the expressway for the streets, the map stops. These short
// links take the player from the end of that slip road to the slip roads nearby that go back up, so that an exit leads to a
// junction where you can U-turn to the other side or rejoin the way you came. A game device: the streets between are not drawn.
import { buildRamp } from '../src/roads/ramp.ts';
import { StripIndex, type Strip } from '../src/roads/strip.ts';
import type { XZ } from '../src/roads/line.ts';

/** Outlines of buildings in plan, as x, z pairs. */
export type Ring = number[];
export interface Ends { strip: Strip; k: number }
/** strip is null where the exit already ends where the slip road starts, going the same way: they join directly. */
export interface Link { strip: Strip | null; from: number; to: number; uTurn: boolean }

/** Furthest apart the end of an exit and the start of a slip road back up may be. */
export const REACH = 320;
/** Tightest bend on a link, in metres: a U-turn across a street is taken slowly. */
export const TIGHT = 6;
const STEEP = 0.11, CLEAR = 7, SPARE = 20;

function inside(r: Ring, x: number, z: number) { let c = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) { const ax = r[i], az = r[i + 1], bx = r[j], bz = r[j + 1]; if ((az > z) !== (bz > z) && x < ((bx - ax) * (z - az)) / (bz - az) + ax) c = !c; } return c; }

/** Building outlines by 50 m cell, so a link can be kept out of them. */
export class Blocks {
  private cells = new Map<string, Ring[]>();
  constructor(rings: Ring[]) { for (const r of rings) { const seen = new Set<string>(); for (let i = 0; i < r.length; i += 2) { const k = `${Math.floor(r[i] / 50)},${Math.floor(r[i + 1] / 50)}`; if (seen.has(k)) continue; seen.add(k); const l = this.cells.get(k); if (l) l.push(r); else this.cells.set(k, [r]); } } }
  hits(st: Strip): boolean {
    const own = new StripIndex([st]);
    for (let i = 0; i < st.n; i++) for (const u of [-1, 0, 1]) { const x = st.x[i] - st.tz[i] * st.half[i] * u, z = st.z[i] + st.tx[i] * st.half[i] * u; for (const dx of [-1, 0, 1]) for (const dz of [-1, 0, 1]) for (const r of this.cells.get(`${Math.floor(x / 50) + dx},${Math.floor(z / 50) + dz}`) ?? []) { if (inside(r, x, z)) return true; } }
    for (let i = 0; i < st.n; i += 6) for (const r of this.cells.get(`${Math.floor(st.x[i] / 50)},${Math.floor(st.z[i] / 50)}`) ?? []) for (let q = 0; q < r.length; q += 2) if (own.at(r[q], r[q + 1], 0.6).length) return true;
    return false;
  }
}

/** The shapes to try, from the plainest. */
function shapes(id: string, a: Strip, b: Strip): Strip[] {
  const e = a.n - 1, ex = a.x[e], ez = a.z[e], tx = a.tx[e], tz = a.tz[e], sx = b.x[0], sz = b.z[0], ux = b.tx[0], uz = b.tz[0], out: Strip[] = [];
  // Level for the first and last stretch, so that links sharing an end share its height until they part.
  const flat = Math.hypot(sx - ex, sz - ez) > 90 ? 0.25 : 0, ramp = (via: XZ[], pull: [number, number]) => buildRamp({ id, road: '', lanes: 1, from: { strip: a, how: 'end' }, to: { strip: b, how: 'end' }, via, pull, heights: flat ? [[flat, a.y[e]], [1 - flat, b.y[0]]] : [] });
  for (const p of [0.6, 0.9, 1.2]) out.push(ramp([], [p, p]));
  for (const run of [12, 24, 40, 60]) for (const run2 of [12, 24, 40, 60]) { const ahead: XZ = [ex + tx * run, ez + tz * run], back: XZ = [sx - ux * run2, sz - uz * run2]; for (const p of [0.5, 0.8]) out.push(ramp([ahead, back], [p, p])); }
  // A turn across the street to the slip road on the other side, as at a real junction.
  const rx = -tz, rz = tx, gap = (sx - ex) * rx + (sz - ez) * rz, fwd = (sx - ex) * tx + (sz - ez) * tz;
  if (Math.abs(gap) >= 2 * TIGHT && ux * tx + uz * tz < -0.85) for (const extra of [4, 10, 20]) { const run = Math.max(0, fwd) + extra, r = gap / 2, at = (f: number, right: number): XZ => [ex + tx * f + rx * right, ez + tz * f + rz * right];
    const via: XZ[] = [at(run, 0)]; for (let k = 1; k <= 3; k++) { const q = (Math.PI * k) / 4; via.push(at(run + Math.sin(q) * Math.abs(r), r - Math.cos(q) * r)); } via.push(at(run, gap)); out.push(ramp(via, [0.5, 0.5])); }
  for (const run of [16, 30, 50]) for (const flare of [6, 14]) { const s = Math.sign(gap) || 1, r = Math.abs(gap) / 2 + flare, at = (f: number, right: number): XZ => [ex + tx * f + rx * right, ez + tz * f + rz * right];
    const via: XZ[] = [at(run, -flare * s)]; for (let k = 1; k <= 3; k++) { const q = (Math.PI * k) / 4; via.push(at(run + Math.sin(q) * r, s * (Math.abs(gap) / 2 - Math.cos(q) * r))); } out.push(ramp(via, [1, 1])); }
  return out;
}

/** Fair to drive: no tight bends or steep slopes, and clear of other roads, other links and buildings. */
export const WHY: Record<string, number> = {};
const no = (why: string) => { WHY[why] = (WHY[why] ?? 0) + 1; return false; };
function fits(c: Strip, index: StripIndex, taken: Link[], blocks: Blocks, from: number, to: number): boolean {
  const len = c.s[c.n - 1], a = index.strips[from], b = index.strips[to], e = a.n - 1, l = c.n - 1; if (c.n < 3 || len < 8 || len > 1400) return no('length');
  if (c.tx[0] * a.tx[e] + c.tz[0] * a.tz[e] < 0.97 || c.tx[l] * b.tx[0] + c.tz[l] * b.tz[0] < 0.97) return no('kink'); // carries straight on from the exit and into the slip road
  for (let i = 1; i < c.n; i++) { const d = c.s[i] - c.s[i - 1]; if (d < 1 || d > 7) return no('spacing'); if (Math.abs(c.y[i] - c.y[i - 1]) / d > STEEP) return no('steep');
    const turn = Math.abs(Math.atan2(c.tx[i - 1] * c.tz[i] - c.tz[i - 1] * c.tx[i], c.tx[i - 1] * c.tx[i] + c.tz[i - 1] * c.tz[i])); if (turn > 1e-9 && d / turn < TIGHT) return no('tight'); }
  // Near its ends a link may lie on the two roads it joins, and nothing else; between them it must be clear of every road.
  const pave = new Set([a, b, ...index.at(a.x[a.n - 1], a.z[a.n - 1], 2).map(h => h.strip), ...index.at(b.x[0], b.z[0], 2).map(h => h.strip)]), own = (h: { strip: Strip }) => pave.has(h.strip); // the roads that share the junction's surface
  for (let i = 0; i < c.n; i++) { const end = c.s[i] < SPARE || c.s[i] > len - SPARE;
    for (const u of [-1, 0, 1]) { const o = (c.half[i] + 0.8) * u, x = c.x[i] - c.tz[i] * o, z = c.z[i] + c.tx[i] * o; if (index.at(x, z, 0.8).some(h => Math.abs(h.y - c.y[i]) < CLEAR && !(end && own(h)))) return no(end ? 'road near end' : 'road'); } }
  // Nor may it come back close to itself, as a loop drawn too tight would.
  for (let i = 0; i < c.n; i += 2) for (let j = i + 2; j < c.n; j += 2) if (c.s[j] - c.s[i] > 30 && Math.hypot(c.x[j] - c.x[i], c.z[j] - c.z[i]) < c.half[i] + c.half[j] + 1.5) return no('itself');
  // Other links: none may cross it, and one that shares an end must stay level with it while they overlap.
  for (const l of taken) { if (!l.strip) continue; const o = l.strip, twin = l.from === from || l.to === to; for (let i = 0; i < c.n; i += 2) for (let j = 0; j < o.n; j += 2) { const dy = Math.abs(o.y[j] - c.y[i]); if (dy > CLEAR) continue; const d = Math.hypot(o.x[j] - c.x[i], o.z[j] - c.z[i]);
    if (twin ? d < o.half[j] + c.half[i] && dy > 0.25 : d < o.half[j] + c.half[i] + 1.5) return no(twin ? 'twin height' : 'link'); } }
  return blocks.hits(c) ? no('building') : true;
}

/**
 * Links from each dead end to the slip roads that start nearby, at most one for each road they lead to.
 * ends: slip roads that stop at a street. starts: strips that begin at a street. into: what each start leads to, so that two
 * links from one exit never go the same way. back: the road each end left, to tell a U-turn from a way back on.
 */
export function joinStreets(strips: Strip[], ends: number[], starts: number[], into: (k: number) => string, back: (k: number) => string, blocks: Blocks, skip: (k: number, where: string) => boolean = () => false): Link[] {
  const index = new StripIndex(strips), links: Link[] = [];
  for (const k of ends) { const a = strips[k], e = a.n - 1, made = new Set<string>();
    const near = starts.filter(m => m !== k && Math.hypot(strips[m].x[0] - a.x[e], strips[m].z[0] - a.z[e]) < REACH && Math.abs(strips[m].y[0] - a.y[e]) < 8).sort((p, q) => Math.hypot(strips[p].x[0] - a.x[e], strips[p].z[0] - a.z[e]) - Math.hypot(strips[q].x[0] - a.x[e], strips[q].z[0] - a.z[e]));
    for (const m of near) { const where = into(m); if (!where || skip(k, where) || made.has(where) || made.size >= 3) continue; const b = strips[m], from = back(k), uTurn = !!from && where.slice(0, -1) === from.slice(0, -1) && where !== from;
      if (Math.hypot(b.x[0] - a.x[e], b.z[0] - a.z[e]) < 1.5 && Math.abs(b.y[0] - a.y[e]) < 0.3 && a.tx[e] * b.tx[0] + a.tz[e] * b.tz[0] > 0.97) { links.push({ strip: null, from: k, to: m, uTurn }); made.add(where); continue; }
      const id = `${uTurn ? 'U-turn' : 'junction'}>${where} ${links.length + 1}`, c = shapes(id, a, b).find(s => fits(s, index, links, blocks, k, m)); if (!c) continue;
      links.push({ strip: c, from: k, to: m, uTurn }); made.add(where); } }
  return links;
}

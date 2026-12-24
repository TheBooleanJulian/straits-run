// Turns data/roads/island.json into public/roads/network.bin: finished road shapes, heights, lamps and signs for the game.
// The road lines come from OpenStreetMap. Widths, heights and markings are worked out here. Usage: npm run build:network
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { lay, partOpposites, plan, soften, STEP, toStrip, type Laid, type RawPoint } from '../src/roads/real.ts';
import { buildTurnaround } from '../src/roads/ramp.ts';
import { frameAt, LAMP_EVERY, LANE, lanesAt, MARGIN, SHOULDER, StripIndex, type Strip } from '../src/roads/strip.ts';
import { FLAG, pack, type Columns, type Exit, type Source, type StripHead } from '../src/game/netfile.ts';
import { unpackCity } from '../src/game/cityfile.ts';
import { gunzipSync } from 'node:zlib';
import { Blocks, joinStreets, WHY } from './junctions.ts';
import { layStreets, type Ref, type StreetFile } from './streets.ts';

interface Part { id: string; road: string; at: number; exit?: string; dest?: string[]; refs?: string[] }
interface Chain { parts: Part[]; from: { strip: string } | null; to: { strip: string } | null; points: number[][] }
const file = JSON.parse(readFileSync(new URL('../data/roads/island.json', import.meta.url), 'utf8')) as { source: Source; turns: string[]; gantries: [number, number][]; chains: Chain[] };
const GROUND = 1.2, LIFT = 7, DEPTH = 9.6, CLEAR = 6.1, MAIN = 0.045, SLIP = 0.062;
const chains = file.chains, isMain = chains.map(c => c.parts.some(p => p.road && !/ \d+$/.test(p.id))), holder = new Map<string, number>(); chains.forEach((c, k) => c.parts.forEach(p => holder.set(p.id, k)));
// Two places where the mapped centre lines need a hand. Both stop the build if the map data changes under them.
const byEnd = (what: string, x: number, z: number) => { const c = chains.find(q => !q.parts[0].road && Math.hypot(q.points[0][0] - x, q.points[0][1] - z) < 6); if (!c) throw new Error(`${what} has moved in the map data`); return c; };
// Braddell Road's westbound surface lanes are drawn so close to the underpass ramp that the two would become one road.
{ const c = byEnd('Braddell Road, westbound', -6270, 4262); for (const p of c.points) if (p[0] > -6530 && p[0] < -6300 && p[1] > 4400) p[1] += 6; }
// The last slip road of the BKE, to Woodlands Road, ends before it runs through the game's own turnaround.
{ const c = byEnd('the last BKE slip road', -16558, -6551); c.points = c.points.filter(p => p[1] > -6600); }
// A slip road that meets a street stops short of the middle of the junction, which leaves room to turn. The map's node is kept for tools/streets.ts.
const tipEnd = new Map<number, [number, number]>(), tipStart = new Map<number, [number, number]>();
{ const trim = (pts: number[][]) => { const size = pts.reduce((s, p, i) => i ? s + Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) : 0, 0); let left = Math.min(14, size * 0.25); while (left > 0 && pts.length > 2) { const a = pts[pts.length - 1], b = pts[pts.length - 2], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (d > left) { a[0] += ((b[0] - a[0]) * left) / d; a[1] += ((b[1] - a[1]) * left) / d; break; } left -= d; pts.pop(); } };
  // Not where another slip road leaves or joins right at the tip.
  const shared = (k: number, p: number[]) => chains.some(o => (o.from && holder.get(o.from.strip) === k && Math.hypot(o.points[0][0] - p[0], o.points[0][1] - p[1]) < 40) || (o.to && holder.get(o.to.strip) === k && Math.hypot(o.points.at(-1)![0] - p[0], o.points.at(-1)![1] - p[1]) < 40));
  const tipE = chains.map((c, k) => shared(k, c.points.at(-1)!)), tipS = chains.map((c, k) => shared(k, c.points[0]));
  chains.forEach((c, k) => { if (isMain[k]) return; if (!c.to) { const e = c.points.at(-1)!; tipEnd.set(k, [e[0], e[1]]); c.points[c.points.length - 1] = [...e]; if (!tipE[k]) trim(c.points); }
    if (!c.from) { const s = c.points[0], was = c.points.length; tipStart.set(k, [s[0], s[1]]); /* each point describes the section after it, so the first one keeps its lanes and level */ c.points.reverse(); c.points[was - 1] = [...s]; if (!tipS[k]) trim(c.points); c.points.reverse(); const gone = was - c.points.length; c.parts.forEach(p => { p.at = Math.max(0, p.at - gone); }); } }); }
const SHIFT: [number, number] = [-11500, 5000];
const time = Date.now(), note = (s: string) => console.log(`${((Date.now() - time) / 1000).toFixed(1)}s ${s}`);

// 1. Plan shapes. The two directions of a road are moved apart first, then every end is slid under the road it meets.
let rows: Laid[] = chains.map((c, k) => { const p = plan(c.points as RawPoint[], isMain[k] ? 9 : 6); return p.x.map((x, i) => [x, p.z[i], p.half[i], p.level[i]]); });
const nameOf = (c: Chain) => (c.parts.find(p => p.road) ?? c.parts[0]).id;
const strips = () => rows.map((r, k) => toStrip(nameOf(chains[k]), '', isMain[k] ? 'carriageway' : 'ramp', r));
{ const flat = strips(), mains = flat.filter((_, k) => isMain[k]); partOpposites(mains); rows = rows.map((r, k) => isMain[k] ? r.map((q, i) => [flat[k].x[i], flat[k].z[i], q[2], q[3]]) : r); }
const planned = rows; let flat = strips();
for (let pass = 0; pass < 2; pass++) { const by = flat; rows = planned.map((r, k) => { const c = chains[k], f = c.from && holder.get(c.from.strip), t = c.to && holder.get(c.to.strip); return f === null && t === null ? r : lay(r, f === null ? null : by[f!], t === null ? null : by[t!], !isMain[k]); }); flat = strips(); }
const n = flat.reduce((s, r) => s + r.n, 0), start = flat.map((_, k) => flat.slice(0, k).reduce((s, r) => s + r.n, 0)); let idOf = new Map(flat.map((s, k) => [s, k]));
note(`${flat.length} strips, ${n} samples, ${(flat.reduce((s, r) => s + r.s[r.n - 1], 0) / 1000).toFixed(0)} km`);

// 2. Where roads overlap in plan: joined (same height) or crossing (one passes over the other).
let index = new StripIndex(flat); const level = new Float64Array(n), slope = new Float64Array(n); rows.forEach((r, k) => r.forEach((q, i) => { level[start[k] + i] = q[3]; slope[start[k] + i] = isMain[k] ? MAIN : SLIP; }));
/** over: how far the two surfaces really overlap, in metres. */
interface Meet { i: number; j: number; dot: number; over: number; lat: number }
let meets: Map<number, Map<number, Meet[]>>[] = [];
const survey = () => { index = new StripIndex(flat); meets = flat.map(() => new Map()); flat.forEach((st, k) => { for (let i = 0; i < st.n; i++) for (const u of [-1, 0, 1]) { const o = (st.half[i] + 0.6) * u; for (const h of index.at(st.x[i] - st.tz[i] * o, st.z[i] + st.tx[i] * o, 0.6)) { const m = idOf.get(h.strip)!; if (m === k && Math.abs(h.i - i) < 40) continue; let by = meets[k].get(m); if (!by) meets[k].set(m, (by = new Map())); let l = by.get(i); if (!l) by.set(i, (l = [])); l.push({ i, j: h.i, lat: (h.strip.x[h.i] - st.x[i]) * -st.tz[i] + (h.strip.z[h.i] - st.z[i]) * st.tx[i], over: st.half[i] + h.strip.half[h.i] - Math.abs((st.x[i] - h.strip.x[h.i]) * -h.strip.tz[h.i] + (st.z[i] - h.strip.z[h.i]) * h.strip.tx[h.i]), dot: st.tx[i] * h.strip.tx[h.i] + st.tz[i] * h.strip.tz[h.i] }); } } }); };
survey();
const loose: string[] = [], ties: [number, number][] = [], cross = new Map<string, [number, number]>(), locked = flat.map(st => new Int32Array(st.n).fill(-1)); // locked: strip a sample lies on
// These leave a tunnel, viaduct or flyover and hug it all the way to the street. Between these metres they are moved right beside it, let go
// of its height, and (from "down") head for the street's level.
const LETS_GO: Record<string, { from: number; to: number; down?: number }> = { 'KPE>exit 6 2': { from: 84, to: 130 }, 'MCE>exit 1A': { from: 300, to: 500, down: 385 }, 'BKE>exit 10B': { from: 270, to: 390, down: 270 } };
const letsGo = flat.map(st => LETS_GO[st.id]); letsGo.forEach((g, k) => { if (g?.down) for (let i = 0; i < flat[k].n; i++) if (flat[k].s[i] >= g.down) level[start[k] + i] = 0; });
const tieRun = (k: number, m: number, list: number[], siblings = false) => { const by = meets[k].get(m); if (!by) return 0; let c = 0, miss = 0; for (const i of list) { const l = by.get(i)?.filter(x => x.dot > 0.5); if (!l?.length) { if (++miss > 3) break; continue; } if (siblings && l[0].dot < 0.9 && level[start[k] + i] !== level[start[m] + l[0].j]) break; /* one bridges the other */ if (letsGo[k] && isMain[m] && flat[k].s[i] >= letsGo[k].from + 16) break; miss = 0; ties.push([start[k] + i, start[m] + l[0].j]); joined.add(`${k}:${i}:${m}`); if (locked[k][i] < 0) locked[k][i] = m; c++; } return c; }, joined = new Set<string>();
const link = () => { ties.length = loose.length = 0; joined.clear(); locked.forEach(l => l.fill(-1)); chains.forEach((c, k) => { const st = flat[k], up = Array.from({ length: st.n }, (_, i) => i), down = [...up].reverse();
  if (c.from && !tieRun(k, holder.get(c.from.strip)!, up)) loose.push(`${st.id} start`); if (c.to && !tieRun(k, holder.get(c.to.strip)!, down)) loose.push(`${st.id} end`);
  // Two that leave or join at the same place stay level until they have parted.
  chains.forEach((d, m) => { if (m === k) return; if (c.from && d.from && holder.get(c.from.strip) === holder.get(d.from.strip) && meets[k].get(m)?.size) { const first = up.find(i => meets[k].get(m)!.has(i)); if (first !== undefined && locked[k][first] >= 0) tieRun(k, m, up.slice(first), true); } if (c.to && d.to && holder.get(c.to.strip) === holder.get(d.to.strip) && meets[k].get(m)?.size) { const first = down.find(i => meets[k].get(m)!.has(i)); if (first !== undefined && locked[k][first] >= 0) tieRun(k, m, down.slice(down.indexOf(first)), true); } }); }); };
link();
// Two roads drawn side by side at different heights, or running opposite ways, can overlap once they have their full width: move the lesser one aside.
{ const aside = flat.map(st => new Float64Array(st.n)); let moved = 0;
  meets.forEach((by, k) => by.forEach((at, m) => { if (isMain[k] && !isMain[m]) return; const share = isMain[k] === isMain[m] ? 0.5 : 1; at.forEach((l, i) => { for (const x of l) { const d = level[start[k] + i] - level[start[m] + x.j]; if (!d && (x.dot > 0 || isMain[k]) || Math.abs(x.dot) < 0.9 || x.over < -0.6 || x.over > 4.5 || locked[k][i] === m) continue; const by = -Math.sign(x.lat) * (x.over + 0.9) * share; if (Math.abs(by) > Math.abs(aside[k][i])) aside[k][i] = by; } }); }));
  letsGo.forEach((g, k) => { if (g) meets[k].forEach((at, m) => { if (isMain[m]) at.forEach((l, i) => { if (flat[k].s[i] >= g.from && flat[k].s[i] <= g.to) for (const x of l) if (x.dot > 0.8 && x.over > -1) aside[k][i] = -Math.sign(x.lat) * (x.over + 1); }); }); });
  flat = flat.map((st, k) => { const v = aside[k]; if (!v.some(q => q)) return st; moved++;
    const wide = Array.from(v, (_, i) => { let m = 0; for (let d = -8; d <= 8; d++) { const q = v[i + d] ?? 0; if (Math.abs(q) > Math.abs(m)) m = q; } let free = 1; if (!letsGo[k]) for (let d = -14; d <= 14; d++) if ((locked[k][i + d] ?? -1) >= 0) free = Math.min(free, Math.abs(d) / 14); return m * free; }), s = soften(wide, 10);
    rows[k].forEach((q, i) => { q[0] = st.x[i] - st.tz[i] * s[i]; q[1] = st.z[i] + st.tx[i] * s[i]; }); return toStrip(st.id, '', st.kind, rows[k]); });
  idOf = new Map(flat.map((s, k) => [s, k])); survey(); link(); note(`${moved} roads moved aside`); }
/** Metres along strip k from sample i to where it is joined to m; two roads cannot be far apart in height soon after they part. */
const room = (() => { const memo = new Map<string, Int32Array>(); return (k: number, i: number, m: number) => { const key = `${k}:${m}`; let near = memo.get(key); if (!near) { const st = flat[k]; near = new Int32Array(st.n).fill(1e6); for (let q = 0; q < st.n; q++) if (joined.has(`${k}:${q}:${m}`)) near[q] = 0; for (let q = 1; q < st.n; q++) near[q] = Math.min(near[q], near[q - 1] + 1); for (let q = st.n - 2; q >= 0; q--) near[q] = Math.min(near[q], near[q + 1] + 1); memo.set(key, near); } return near[i] * STEP; }; })();
const both = (k: number, i: number, m: number, j: number) => { let d = Math.min(room(k, i, m), room(m, j, k)); const c = chains[k], e = chains[m]; for (const [p, q] of [[c.from, e.from], [c.to, e.to]]) if (p && q && holder.get(p.strip) === holder.get(q.strip)) { const h = holder.get(p.strip)!; d = Math.min(d, room(k, i, h) + room(m, j, h)); } return d; };
const squeezed = new Map<string, number>();
/** Crossings the map puts at one height. Where the same two roads also cross at different heights close by, the bridge is only tagged a little short. */
const onLevel: [number, number, number, number][] = [], bridged = new Map<string, number[]>();
const beside = new Map<string, number>(), level0 = new Map<string, number>();
meets.forEach((by, k) => by.forEach((at, m) => at.forEach((l, i) => { if (joined.has(`${k}:${i}:${m}`)) return; for (const x of l) { const a = start[k] + i, b = start[m] + x.j, d = level[a] - level[b];
  if (Math.abs(x.dot) > 0.85 && d === 0) { if (x.over < 0.3 || x.dot < 0 && x.over < 2) continue; ties.push([a, b]); if (!joined.has(`${m}:${x.j}:${k}`)) { const key = `${flat[k].id} | ${flat[m].id} ${x.dot > 0 ? 'same way' : 'OPPOSITE'}`; beside.set(key, (beside.get(key) ?? 0) + 1); } continue; }
  if (d === 0) { if (x.over > 0) onLevel.push([k, i, m, x.j]); if (k < m) { const key = `${flat[k].id} x ${flat[m].id} lvl ${level[a]} dot ${x.dot.toFixed(1)}`; level0.set(key, (level0.get(key) ?? 0) + 1); } continue; }
  if (Math.abs(x.dot) > 0.85 && x.over < 1.2) continue; // side by side at different heights
  const space = both(k, i, m, x.j) * (slope[a] + slope[b]); if (space < CLEAR + 1.5) { const key = `${flat[k].id} | ${flat[m].id} dot ${x.dot.toFixed(1)}`; squeezed.set(key, (squeezed.get(key) ?? 0) + 1); if (x.dot > 0.5) ties.push([a, b]); continue; }
  for (const [p, q, s] of [[k, m, i], [m, k, x.j]]) { const l = bridged.get(`${p}:${q}`); if (l) l.push(s); else bridged.set(`${p}:${q}`, [s]); }
  cross.set(d > 0 ? `${a}:${b}` : `${b}:${a}`, d > 0 ? [a, b] : [b, a]); } })));
note(`${ties.length} ties, ${cross.size} crossing pairs; ${loose.length} joins that miss: ${loose.slice(0, 12).join(', ')}`);
{ const near = (k: number, i: number, m: number) => bridged.get(`${k}:${m}`)?.some(s => Math.abs(s - i) < 14); let late = 0;
  for (const [k, i, m, j] of onLevel) if (!near(k, i, m)) ties.push([start[k] + i, start[m] + j]); else if (level[start[k] + i] !== undefined) { // carry the bridge or underpass on to here
    const seen = [...cross.values()].filter(([a, b]) => (a >= start[k] && a < start[k] + flat[k].n && b >= start[m] && b < start[m] + flat[m].n && Math.abs(a - start[k] - i) < 14)), a = start[k] + i, b = start[m] + j; if (seen.length) { cross.set(`${a}:${b}`, [a, b]); late++; } }
  note(`${late} crossing samples added beside short bridge tags`); }
const top = (m: Map<string, number>, c = 25) => [...m].sort((a, b) => b[1] - a[1]).slice(0, c).map(([k, v]) => `   ${k} (${v})`).join('\n');
console.log(`no room to separate: ${squeezed.size}\n${top(squeezed, 14)}`);
console.log(`beside but not joined: ${beside.size}\n${top(beside)}\ncrossing at the same mapped level: ${level0.size}\n${top(level0)}`);

// 3. Heights. The map only says which road is on top, so heights are the calmest set that keeps joins level, crossings clear and slopes gentle.
const want = Float64Array.from(level, l => l > 0 ? GROUND + LIFT + 3 * (l - 1) : l < 0 ? -DEPTH + (l + 1) * CLEAR : GROUND), shallow = new Uint8Array(n); // short underpasses need no roof of their own
flat.forEach((st, k) => { const s = start[k]; for (let i = 0; i < st.n;) { let j = i; while (j < st.n && level[s + j] < 0) j++; if (j > i && j - i < 60) for (let q = i; q < j; q++) { shallow[s + q] = 1; want[s + q] = -5; } i = Math.max(j, i + 1); } });
// A slip road that meets a street on a flyover climbs to it, though the map tags only the street as a bridge.
const streetFile = JSON.parse(readFileSync(new URL('../data/roads/streets.json', import.meta.url), 'utf8')) as StreetFile;
{ const decks = streetFile.ways.filter(w => w[2] > 0).flatMap(w => w.slice(3).map(q => streetFile.nodes[q])); // the tag often starts a little way past the junction
  for (const [tips, atEnd] of [[tipEnd, true], [tipStart, false]] as const) for (const [k, node] of tips) if (flat[k].id !== 'BKE>exit 10B' /* it meets the street below the flyover */ && decks.some(d => Math.hypot(d[0] - node[0], d[1] - node[1]) < 40)) for (let i = 0; i < Math.min(16, flat[k].n >> 1); i++) { const q = start[k] + (atEnd ? flat[k].n - 1 - i : i); if (!level[q]) want[q] = GROUND + LIFT; } }
const y = Float64Array.from(want), owner = new Int32Array(n); flat.forEach((st, k) => owner.fill(k, start[k], start[k] + st.n));
let held = ties, pairs = [...cross.values()];
const each = (f: (a: number, b: number, d: number) => void) => flat.forEach((st, k) => { const s = start[k]; for (let i = 1; i < st.n; i++) f(s + i - 1, s + i, st.s[i] - st.s[i - 1]); for (let i = st.n - 1; i > 0; i--) f(s + i - 1, s + i, st.s[i] - st.s[i - 1]); });
/** Most the slope may change over one 4 m step, as a height. */
const BEND = 0.055;
/** Slip roads give way to main roads when heights disagree. */
const ease = Float64Array.from(owner, k => isMain[k] ? 0.12 : 1);
const solve = (ROUNDS: number) => { y.set(want); for (let r = 0; r < ROUNDS; r++) {
  const late = r / ROUNDS, pull = 0.02 * (1 - late) + 0.0005;
  for (let i = 0; i < n; i++) y[i] += (want[i] - y[i]) * pull * (level[i] ? 0.3 : 1);
  if (r % 3 === 0) flat.forEach((st, k) => { const s = start[k]; let before = y[s]; for (let i = 1; i < st.n - 1; i++) { const here = y[s + i]; y[s + i] = here + ((before + y[s + i + 1]) / 2 - here) * 0.6; before = here; } });
  for (const [a, b] of held) { const wa = ease[a], wb = ease[b]; y[a] = y[b] = (y[a] * wb + y[b] * wa) / (wa + wb); }
  for (const [a, b] of pairs) { const lack = CLEAR + (level[b] < 0 && !shallow[b] ? 1.1 : 0.3) - (y[a] - y[b]); if (lack > 0) { let up = level[a] > 0 ? (level[b] < 0 ? 0.5 : 0.85) : 0.15, wa = up * ease[a], wb = (1 - up) * ease[b]; up = wa / (wa + wb); y[a] += lack * up; y[b] -= lack * (1 - up); } }
  flat.forEach((st, k) => { const s = start[k]; for (let i = s + 1; i < s + st.n - 1; i++) { const c = y[i - 1] - 2 * y[i] + y[i + 1], over = Math.abs(c) - BEND; if (over > 0) { const w = Math.sign(c) * over / 6; y[i - 1] -= w; y[i] += 2 * w; y[i + 1] -= w; } } });
  each((a, b, d) => { const lim = slope[a] * d, e = y[b] - y[a], over = Math.abs(e) - lim; if (over > 0) { const m = Math.sign(e) * over / 2; y[a] += m; y[b] -= m; } });
} };
const dropped: string[] = [], freed = new Set<string>();
let long = false; // short solves find the contradictions, long ones settle the result and must stay free of them
for (let pass = 0; pass < 24; pass++) {
  solve(long ? 800 : 300);
  // Neighbours that only seem to touch must not hold each other when the rest of the junction pulls them apart.
  const apart = new Set<string>(); for (const [a, b] of held) if (Math.abs(y[a] - y[b]) > 1 && !joined.has(`${owner[a]}:${a - start[owner[a]]}:${owner[b]}`) && !joined.has(`${owner[b]}:${b - start[owner[b]]}:${owner[a]}`)) apart.add(`${owner[a]}:${owner[b]}`).add(`${owner[b]}:${owner[a]}`);
  if (apart.size && pass > 1) { held = held.filter(([a, b]) => !apart.has(`${owner[a]}:${owner[b]}`)); for (const q of apart) freed.add(q); for (const q of apart) dropped.push(`${pass}: tie ${q.split(':').map(k => flat[+k].id).join(' = ')}`); }
  const worst = new Map<string, [number, number, number]>(); for (const [a, b] of pairs) { const lack = CLEAR - (y[a] - y[b]), key = `${owner[a]}:${owner[b]}`; if (lack > (long ? 1.6 : 3) && lack > (worst.get(key)?.[0] ?? 0)) worst.set(key, [lack, a, b]); }
  // A clash can also show up as a road being dragged away while each rule looks nearly met.
  let far = -1; for (let i = 0; i < n; i++) if (y[i] < -26 || y[i] > 34) if (far < 0 || Math.abs(y[i]) > Math.abs(y[far])) far = i;
  if (!worst.size && far >= 0) { const fx = flat[owner[far]].x[far - start[owner[far]]], fz = flat[owner[far]].z[far - start[owner[far]]]; for (const [a, b] of pairs) { const lack = CLEAR - (y[a] - y[b]), key = `${owner[a]}:${owner[b]}`, st = flat[owner[a]], i = a - start[owner[a]]; if (Math.hypot(st.x[i] - fx, st.z[i] - fz) < 700 && lack > -0.9 && lack > (worst.get(key)?.[0] ?? -1)) worst.set(key, [lack, a, b]); } dropped.push(`${pass}: ${flat[owner[far]].id} dragged to ${y[far].toFixed(0)} m; candidates ${[...worst].sort((p, q) => q[1][0] - p[1][0]).slice(0, 6).map(([k, v]) => `${k.split(':').map(q => flat[+q].id).join(' over ')} ${v[0].toFixed(2)}`).join(', ')}`); }
  if (!worst.size) { if ((apart.size && pass > 1) || pass < 3) continue; if (long) break; long = true; continue; } const most = Math.max(...[...worst.values()].map(w => w[0]));
  for (const [key, [lack, a, b]] of worst) if (lack >= most * (most > 1.6 ? 0.7 : 1)) { const ka = owner[a], kb = owner[b]; dropped.push(`${pass}: ${flat[ka].id} over ${flat[kb].id} lack ${lack.toFixed(1)} at ${flat[ka].x[a - start[ka]].toFixed(0)},${flat[ka].z[a - start[ka]].toFixed(0)} levels ${level[a]}/${level[b]} dot ${(flat[ka].tx[a - start[ka]] * flat[kb].tx[b - start[kb]] + flat[ka].tz[a - start[ka]] * flat[kb].tz[b - start[kb]]).toFixed(1)}`);
    // Two that run side by side here are really merging, so they share a height; others only lose the rule.
    pairs = pairs.filter(([p, q]) => { if (!(owner[p] === ka && owner[q] === kb && Math.abs(p - a) < 60)) return true; if (flat[ka].tx[p - start[ka]] * flat[kb].tx[q - start[kb]] + flat[ka].tz[p - start[ka]] * flat[kb].tz[q - start[kb]] > 0.8 && !freed.has(`${ka}:${kb}`)) held.push([p, q]); return false; }); }
}
console.log(`dropped ${dropped.length}\n   ${dropped.join('\n   ')}`);
note('heights solved');
// Joined stretches take the height of the road they lie on exactly; what is left over fades out beyond the join.
const order = flat.map((_, k) => k).sort((a, b) => Number(isMain[b]) - Number(isMain[a])), heightOn = (m: number, x: number, z: number, near: number) => { const st = flat[m], s = start[m]; let b = near, bd = Infinity; for (let i = Math.max(0, near - 4); i <= Math.min(st.n - 1, near + 4); i++) { const d = (st.x[i] - x) ** 2 + (st.z[i] - z) ** 2; if (d < bd) { bd = d; b = i; } } const u = (x - st.x[b]) * st.tx[b] + (z - st.z[b]) * st.tz[b], c = Math.max(0, Math.min(st.n - 1, b + Math.sign(u))); return y[s + b] + (y[s + c] - y[s + b]) * Math.min(1, Math.abs(u) / STEP); };
for (const k of order) { const st = flat[k], s = start[k], fix = new Float64Array(st.n), lock = locked[k]; let any = false;
  for (let i = 0; i < st.n; i++) if (lock[i] >= 0) { const l = meets[k].get(lock[i])!.get(i)!.find(x => x.dot > 0.5)!; fix[i] = heightOn(lock[i], st.x[i], st.z[i], l.j) - 0.015 - y[s + i]; any = true; }
  if (!any) continue; const FADE = 30; for (let i = 0; i < st.n; i++) if (lock[i] < 0) { let v = 0, w = 0; for (let d = 1; d < FADE; d++) for (const j of [i - d, i + d]) if (j >= 0 && j < st.n && lock[j] >= 0) { const g = 1 - d / FADE; if (g > w) { w = g; v = fix[j] * g; } } fix[i] = v; }
  for (let i = 0; i < st.n; i++) y[s + i] += fix[i]; }
flat.forEach((st, k) => { for (let i = 0; i < st.n; i++) st.y[i] = y[start[k] + i]; });
{ let low = Infinity, bad = 0, where = new Map<string, number>(); const nm = (a: number) => { let k = 0; while (k < flat.length - 1 && start[k + 1] <= a) k++; return flat[k].id; };
  for (const [a, b] of pairs) { const c = y[a] - y[b]; low = Math.min(low, c); if (c < 5) { bad++; const key = `${nm(a)} over ${nm(b)}`; where.set(key, Math.min(where.get(key) ?? 99, c)); } }
  const steep: [string, number][] = [], bump: [string, number][] = []; flat.forEach((st, k) => { let m = 0, c = 0; for (let i = 1; i < st.n; i++) { m = Math.max(m, Math.abs(st.y[i] - st.y[i - 1]) / (st.s[i] - st.s[i - 1])); if (i < st.n - 1) c = Math.max(c, Math.abs(st.y[i + 1] - 2 * st.y[i] + st.y[i - 1])); } if (m > 0.085) steep.push([st.id, m]); if (c > 0.12) bump.push([st.id, c]); });
  let gap = 0; for (const [a, b] of held) gap = Math.max(gap, Math.abs(y[a] - y[b]));
  console.log('highest', flat.map(s => [s.id, Math.max(...s.y)] as [string, number]).sort((a, b) => b[1] - a[1]).slice(0, 12).map(q => `${q[0]} ${q[1].toFixed(0)}`).join(', '));
  { const at: string[] = []; flat.forEach((st, k) => { for (let i = 1; i < st.n; i++) if (isMain[k] && Math.abs(st.y[i] - st.y[i - 1]) > 0.07 * (st.s[i] - st.s[i - 1])) at.push(`${st.id}@${st.x[i].toFixed(0)},${st.z[i].toFixed(0)} ${st.y[i].toFixed(1)}`); }); console.log('steep mains', at.length, at.filter((_, i) => i % 6 === 0).slice(0, 14).join('; ')); }
  const badTies = new Map<string, number>(); for (const [a, b] of held) { const g = Math.abs(y[a] - y[b]); if (g > 0.3) { const key = `${nm(a)} = ${nm(b)}`; badTies.set(key, Math.max(badTies.get(key) ?? 0, g)); } } console.log(`ties off by over 0.3 m: ${[...badTies].sort((a, b) => b[1] - a[1]).slice(0, 25).map(([k, v]) => `${k} ${v.toFixed(1)}`).join('; ')}`);
  const f = (l: [string, number][]) => l.sort((a, b) => b[1] - a[1]).slice(0, 14).map(q => `${q[0]} ${q[1].toFixed(2)}`).join(', ');
  console.log(`clearance: least ${low.toFixed(1)} m, ${bad} of ${pairs.length} below 5 m\n   ${[...where].sort((a, b) => a[1] - b[1]).slice(0, 25).map(([q, v]) => `${q} ${v.toFixed(1)}`).join('\n   ')}\nsteep ${steep.length}: ${f(steep)}\nbumps ${bump.length}: ${f(bump)}\nworst tie ${gap.toFixed(2)} m; heights ${Math.min(...flat.map(s => Math.min(...s.y))).toFixed(1)} to ${Math.max(...flat.map(s => Math.max(...s.y))).toFixed(1)}`); }

// 4. Turnarounds where a main road stops at the edge of the network. A game device, not real roads.
const toward: Record<string, string> = { 'PIE-E': 'Changi Airport', 'PIE-W': 'Tuas', 'AYE-E': 'City', 'AYE-W': 'Tuas', 'CTE-N': 'Yishun', 'CTE-S': 'City', 'ECP-E': 'Changi Airport', 'ECP-W': 'City', 'BKE-N': 'Woodlands', 'BKE-S': 'PIE', 'SLE-E': 'CTE', 'SLE-W': 'Woodlands', 'KJE-E': 'BKE', 'KJE-W': 'Tuas', 'KPE-N': 'TPE', 'KPE-S': 'City', 'MCE-E': 'Changi', 'MCE-W': 'Tuas', 'TPE-E': 'Changi Airport', 'TPE-W': 'Seletar', 'LBR-E': 'CTE', 'LBR-W': 'PIE' };
const heads: StripHead[] = [], all: Strip[] = [...flat], base = (id: string) => id.replace(/ \d+$/, '');
chains.forEach((c, k) => { const st = flat[k], close = (at: number) => { const [x, z] = c.points[Math.min(at, c.points.length - 1)]; let b = 0, bd = Infinity; for (let i = 0; i < st.n; i++) { const d = (st.x[i] - x) ** 2 + (st.z[i] - z) ** 2; if (d < bd) { bd = d; b = i; } } return b; };
  const arrows: number[] = []; if (c.points.some(p => p[4] >= 0)) for (let i = 0; i < c.points.length - 1; i++) { const t = c.points[i][4]; if (t < 0 || (i && c.points[i - 1][4] === t)) continue; let j = i; while (j < c.points.length - 1 && c.points[j][4] === t) j++;
    const lanes = file.turns[t].split('|').map(w => (/through|none|^$/.test(w) ? 1 : 0) | (/left/.test(w) ? 2 : 0) | (/right/.test(w) ? 4 : 0)); if (lanes.every(v => v < 2)) continue;
    for (let q = close(j) - 4; q > close(i) + 2; q -= 15) if (lanesAt(st, st.s[q]) === lanes.length) lanes.forEach((v, a) => arrows.push(q, lanes.length - 1 - a, v || 1)); }
  heads.push({ id: st.id, kind: st.kind, n: st.n, x: st.x[0], z: st.z[0], parts: c.parts.map((p, q) => ({ at: q ? close(p.at) : 0, id: base(p.id), road: p.road })), from: c.from ? holder.get(c.from.strip)! : -1, to: c.to ? holder.get(c.to.strip)! : -1, arrows }); });
flat.forEach((a, k) => { if (!isMain[k] || chains[k].to) return; const ex = a.x[a.n - 1], ez = a.z[a.n - 1], m = flat.map((b, q) => [q, isMain[q] && !chains[q].from ? Math.hypot(b.x[0] - ex, b.z[0] - ez) + (heads[q].parts.some(p => p.road && p.road === heads[k].parts.at(-1)!.road) ? 0 : 5) : Infinity]).sort((p, q) => p[1] - q[1])[0]; if (m[1] > 120 || heads[k].id.startsWith('LBR')) { /* no room for a loop beside the PIE and the CTE */ console.log(`no way back from ${a.id}`); return; }
  const road = heads[k].parts.findLast(p => p.road)!.road, loop = buildTurnaround(`${road}-turn ${k}`, road, a, flat[m[0]]); heads[k].to = heads[m[0]].from = all.length; all.push(loop); heads.push({ id: loop.id, kind: 'turnaround', n: loop.n, x: loop.x[0], z: loop.z[0], parts: [{ at: 0, id: loop.id, road }], from: k, to: m[0], arrows: [] }); });

// 4b. Junctions. An exit that stops at a street gets short links to the slip roads nearby that go back up, so the player can U-turn
// or rejoin the expressway. The streets themselves are not drawn: this is a game device, like the turnarounds.
const street = heads.map(h => h.kind === 'ramp' && h.to < 0), branches: { k: number; to: number; uTurn: boolean; where: string; lines?: [string, string]; ahead?: [string, string] }[] = [];
{ const raw = gunzipSync(readFileSync(new URL('../public/roads/buildings.bin', import.meta.url))), city = unpackCity(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength) as ArrayBuffer), [sx, sz] = SHIFT;
  const blocks = new Blocks(city.list.map(b => b.ring.map((v, i) => v + (i % 2 ? sz : sx)))); // the file is in game space, which is shifted
  const partOn = (t: number, x: number, z: number) => { const st = all[t]; let b = 0, bd = Infinity; for (let i = 0; i < st.n; i++) { const d = (st.x[i] - x) ** 2 + (st.z[i] - z) ** 2; if (d < bd) { bd = d; b = i; } } return heads[t].parts.findLast(p => p.at <= b)!.id; };
  const into = (m: number) => { let t = m, x = all[m].x[0], z = all[m].z[0]; for (let hop = 0; hop < 8 && heads[t].kind === 'ramp'; hop++) { const st = all[t]; x = st.x[st.n - 1]; z = st.z[st.n - 1]; t = heads[t].to; if (t < 0) return ''; } return heads[t].kind === 'carriageway' ? partOn(t, x, z) : ''; };
  const back = (k: number) => { let t = k, x = 0, z = 0; for (let hop = 0; hop < 8 && heads[t].kind === 'ramp'; hop++) { x = all[t].x[0]; z = all[t].z[0]; t = heads[t].from; if (t < 0) return ''; } return heads[t].kind === 'carriageway' ? partOn(t, x, z) : ''; };
  const ends = heads.flatMap((h, k) => street[k] ? [k] : []), starts = heads.flatMap((h, k) => h.from < 0 && h.kind !== 'turnaround' ? [k] : []);
  // First along the real streets; then, for what they do not reach, a plain link between the slip roads.
  const spot = new Map(all.map((s, k) => [s, k]));
  const lay = (skip: Set<number>, extra: Strip[] = []) => layStreets(streetFile, [...all, ...extra], ends.flatMap(k => tipEnd.has(k) && !skip.has(k) ? [{ k, node: tipEnd.get(k)! }] : []), starts.flatMap(k => tipStart.has(k) ? [{ k, node: tipStart.get(k)! }] : []), into, back, h => { const k = spot.get(h.strip) ?? 0; return k < flat.length ? level[start[k] + h.i] : 0; }, note);
  const add = (l: ReturnType<typeof joinStreets>[number]) => { if (!l.strip) { if (heads[l.from].to < 0) heads[l.from].to = l.to; if (heads[l.to].from < 0) heads[l.to].from = l.from; return; } const k = all.length; spot.set(l.strip, k); all.push(l.strip); heads.push({ id: l.strip.id, kind: 'ramp', n: l.strip.n, x: l.strip.x[0], z: l.strip.z[0], parts: [{ at: 0, id: l.strip.id, road: '' }], from: l.from, to: l.to, arrows: [], quiet: true, junction: true });
    if (heads[l.from].to < 0) heads[l.from].to = k; else branches.push({ k: l.from, to: k, uTurn: l.uTurn, where: l.strip.id.split('>')[1].split(' ')[0] }); if (heads[l.to].from < 0) heads[l.to].from = k; };
  // Where the streets would take the room of an exit's only plain link, that link goes in first and the streets are laid again around it.
  // Hand-picked, because every link laid early takes room from the streets.
  const KEEP = ['PIE>exit 16A', 'TPE>exit 3B', 'in>exit 2'];
  const plain = joinStreets(all, ends, starts, into, back, blocks); let laid = lay(new Set());
  { const served = new Set([...laid.ways, ...joinStreets([...all, ...laid.pieces.map(p => p.strip)], ends, starts, into, back, blocks, k => laid.ways.some(w => w.from === k))].map(w => w.from)), early = plain.filter(l => !served.has(l.from) && KEEP.includes(heads[l.from].id)); let first = early;
    first.forEach((l, n) => { if (l.strip) l.strip.id = l.strip.id.replace(/\d+$/, String(900 + n)); });
    // A link that ends up crossing a street with too little room between them goes out again.
    for (let pass = 0; pass < 4 && first.length; pass++) { laid = lay(new Set(first.map(l => l.from)), first.flatMap(l => l.strip ? [l.strip] : [])); const over = new StripIndex(laid.pieces.map(p => p.strip));
      const clash = first.filter(l => l.strip && [...l.strip.x].some((x, i) => over.at(x, l.strip!.z[i], l.strip!.half[i]).some(h => { const d = Math.abs(h.y - l.strip!.y[i]); return d > 0.4 && d < 5; }))); note(`laid again around ${first.length} plain links, ${clash.length} clash: ${[...new Set(first.map(l => heads[l.from].id + (clash.includes(l) ? ' (out)' : '')))].join(', ')}`);
      if (!clash.length) break; first = first.filter(l => !clash.includes(l)); if (!first.length) laid = lay(new Set()); }
    first.forEach(add); }
  const { pieces, ways } = laid, early = new Set(ends.filter(k => heads[k].to >= 0));
  const base0 = all.length, idx = (r: Ref) => 'fixed' in r ? r.fixed : base0 + r.piece;
  pieces.forEach((p, q) => { p.strip.id = `street>${p.wheres.join(',')}>${p.name} ${q + 1}`; all.push(p.strip); heads.push({ id: p.strip.id, kind: 'ramp', n: p.strip.n, x: p.strip.x[0], z: p.strip.z[0], parts: [{ at: 0, id: p.strip.id, road: '' }], from: idx(p.from), to: idx(p.to), arrows: [], quiet: true, junction: true }); });
  const leaving = new Map<number, number[]>(); pieces.forEach((p, q) => { if (!p.turn) return; const a = idx(p.from); leaving.set(a, [...(leaving.get(a) ?? []), base0 + q]); const b = idx(p.to); if (heads[b].from < 0) heads[b].from = base0 + q; });
  const say = (w: string[]): [string, string] => { const by = new Map<string, string[]>(); for (const d of w) { const r = d.split('-')[0], n = r === 'LBR' ? toward[d] : r; by.set(n, [...(by.get(n) ?? []), r === 'LBR' ? '' : toward[d] ?? '']); } return by.size === 1 ? [[...by.keys()][0], [...by.values()][0].filter(Boolean).slice(0, 2).join(', ')] : [[...by.keys()].slice(0, 2).join(', '), '']; };
  for (const [a, list] of leaving) { list.sort((p, q) => pieces[q - base0].used - pieces[p - base0].used); heads[a].to = list[0]; for (const q of list.slice(1)) branches.push({ k: a, to: q, uTurn: false, where: pieces[q - base0].wheres[0], lines: say(pieces[q - base0].wheres), ahead: say(pieces[list[0] - base0].wheres) }); }
  const got = new Set(ways.map(w => `${w.from}>${w.where}`)); note(`${pieces.length} street pieces, ${(pieces.reduce((s, p) => s + p.strip.s[p.strip.n - 1], 0) / 1000).toFixed(1)} km, from ${new Set(ways.map(w => w.from)).size} of ${ends.length} exits that stop at a street: ${['U-turn', 'rejoin', 'onward'].map(k => `${ways.filter(w => w.kind === k).length} ${k}`).join(', ')}`);
  const reached = new Set(ways.map(w => w.from)), links = joinStreets(all, ends, starts, into, back, blocks, (k, where) => early.has(k) || got.has(`${k}>${where}`) || (reached.has(k) && where.split('-')[0] !== back(k).split('-')[0])); // on to another expressway only where no street leads anywhere
  links.forEach(add);
  note(`${links.length} junction links (${links.filter(l => l.uTurn).length} U-turns, ${links.filter(l => !l.strip).length} direct) from ${new Set(links.map(l => l.from)).size} of ${ends.length} exits that stop at a street; turned down: ${JSON.stringify(WHY)}`); }

// 5. Barriers, markings, roofs, decks and lamps.
const total = all.reduce((s, r) => s + r.n, 0), first: number[] = []; { let s = 0; for (const r of all) { first.push(s); s += r.n; } }
const map = new StripIndex(all), number = new Map(all.map((s, k) => [s, k])), rank = (k: number) => heads[k].kind === 'carriageway' ? 2 : heads[k].kind === 'turnaround' ? 1 : 0;
/** Which of two overlapping roads gives up its edge line: the lesser road, or the one that leaves or joins the other. */
const yields = (k: number, m: number) => rank(k) !== rank(m) ? rank(k) < rank(m) : heads[k].to === m || heads[k].from === m ? true : heads[m].to === k || heads[m].from === k ? false : k > m;
const blank = () => new Float64Array(total), col: Columns = { x: blank(), z: blank(), y: blank(), half: blank(), flags: new Uint16Array(total), phase: blank(), median: new Uint8Array(total) };
all.forEach((st, k) => { const s = first[k]; col.x.set(st.x, s); col.z.set(st.z, s); col.y.set(st.y, s); col.half.set(st.half, s);
  for (let i = 0; i < st.n; i++) for (const side of [-1, 1]) {
    // An edge line that would run across the lanes of another road it joins or leaves is left to that road: one line, not two.
    const e = side < 0 ? -(st.half[i] - SHOULDER) : st.half[i] - MARGIN, under = map.at(st.x[i] - st.tz[i] * e, st.z[i] + st.tx[i] * e).filter(q => q.strip !== st && Math.abs(q.y - st.y[i]) < 0.5 && Math.abs(q.lateral) < q.strip.half[q.i] - 1 && q.strip.tx[q.i] * st.tx[i] + q.strip.tz[q.i] * st.tz[i] > 0.5 && yields(k, number.get(q.strip)!));
    if (under.length) col.flags[s + i] |= side < 0 ? FLAG.bareL : FLAG.bareR;
    const d = (st.half[i] + 0.4) * side, h = map.at(st.x[i] - st.tz[i] * d, st.z[i] + st.tx[i] * d).filter(q => q.strip !== st && Math.abs(q.y - st.y[i]) < 0.5 && (q.strip.tx[q.i] * st.tx[i] + q.strip.tz[q.i] * st.tz[i] > -0.8 || heads[k].kind === 'ramp' && q.strip.kind === 'ramp' && Math.abs(q.lateral) < q.strip.half[q.i] - 1.6 || (heads[k].junction || heads[number.get(q.strip)!].junction) && rank(k) + rank(number.get(q.strip)!) === 0 && Math.abs(q.lateral) < q.strip.half[q.i])); // a street junction is open wherever its surfaces meet; otherwise open to roads going the same way and to level crossings, never to oncoming traffic
    if (!h.length) { col.flags[s + i] |= side < 0 ? FLAG.wallL : FLAG.wallR; continue; }
    // No lines across the middle of a street junction.
    if (h.every(q => heads[k].junction || heads[number.get(q.strip)!].junction)) { col.flags[s + i] |= side < 0 ? FLAG.bareL : FLAG.bareR; continue; }
    if (heads[k].kind === 'ramp' && h.some(q => Math.abs(q.strip.tx[q.i] * st.tx[i] + q.strip.tz[q.i] * st.tz[i]) < 0.75)) heads[k].quiet = true;
    // How far this road's edge line is from the neighbour's: broken while traffic can cross, hatched once they part.
    const apart = Math.max(...h.map(q => { const lat = (q.strip.x[q.i] - st.x[i]) * -st.tz[i] + (q.strip.z[q.i] - st.z[i]) * st.tx[i], o = q.strip.half[q.i]; return side < 0 ? -(st.half[i] - SHOULDER) - (lat + o - MARGIN) : lat - o + SHOULDER - (st.half[i] - MARGIN); }));
    col.flags[s + i] |= side < 0 ? (apart < 0.7 ? FLAG.dashL : FLAG.goreL) : (apart < 0.7 ? FLAG.dashR : FLAG.goreR); }
  const roof = Array.from(st.y, v => v < -6.6), runs = (value: boolean, least: number) => { for (let i = 0; i < st.n;) { let j = i; while (j < st.n && roof[j] === roof[i]) j++; if (roof[i] === value && j - i < least && i > 0 && j < st.n) roof.fill(!value, i, j); i = j; } }; runs(false, 5); runs(true, 8); roof.forEach((v, i) => { if (v) col.flags[s + i] |= FLAG.roof; }); });
// Streets that pass over or under a road: whichever is on top is a bridge there.
{ const mark = (k: number, i: number) => { for (let d = -4; d <= 4; d++) if (i + d >= 0 && i + d < all[k].n) col.flags[first[k] + i + d] |= FLAG.deck; }; all.forEach((st, k) => { if (!heads[k].junction) return; for (let i = 0; i < st.n; i++) for (const h of map.at(st.x[i], st.z[i], st.half[i])) if (h.y > st.y[i] + 4) mark(number.get(h.strip)!, h.i); else if (h.y < st.y[i] - 4) mark(k, i); }); }
// Arrows only where the whole arrow fits inside a lane of this road, and not where another road is drawn over it.
{ let gone = 0; all.forEach((st, k) => { const h = heads[k], keep: number[] = []; for (let q = 0; q < h.arrows.length; q += 3) { const i = h.arrows[q], lane = h.arrows[q + 1];
    const fits = [i - 1, i, i + 1, i + 2].every(j => { if (j < 0 || j >= st.n) return false; const mid = st.half[j] - MARGIN - (lane + 0.5) * LANE; return mid - 1.6 > -st.half[j] + SHOULDER && mid + 1.6 < st.half[j] - MARGIN && lanesAt(st, st.s[j]) > lane; });
    const mid = st.half[i] - MARGIN - (lane + 0.5) * LANE, over = map.at(st.x[i] - st.tz[i] * mid, st.z[i] + st.tx[i] * mid).some(o => o.strip !== st && Math.abs(o.y - st.y[i]) < 0.5 && yields(k, number.get(o.strip)!));
    if (fits && !over) keep.push(i, lane, h.arrows[q + 2]); else gone++; } h.arrows = keep; }); note(`${gone} arrows left out where they would not fit a lane`); }
for (const [a] of pairs) for (let d = -4; d <= 4; d++) if (owner[a + d] === owner[a]) col.flags[a + d] |= FLAG.deck;
all.forEach((st, k) => { const s = first[k]; for (let i = 0; i < st.n; i++) { col.phase[s + i] = i / LAMP_EVERY; col.median[s + i] = 255; }
  if (heads[k].kind !== 'carriageway') return; for (let i = 0; i < st.n; i++) { // shared lamps stand in the median and follow the spacing of whichever strip has the lower number
    const o = map.at(st.x[i] - st.tz[i] * (st.half[i] + 6), st.z[i] + st.tx[i] * (st.half[i] + 6), 9).filter(q => heads[number.get(q.strip)!].kind === 'carriageway' && q.strip.tx[q.i] * st.tx[i] + q.strip.tz[q.i] * st.tz[i] < -0.9 && Math.abs(q.y - st.y[i]) < 1.5).sort((p, q) => Math.abs(p.lateral) - Math.abs(q.lateral))[0]; if (!o) continue;
    const m = number.get(o.strip)!, lat = (o.strip.x[o.i] - st.x[i]) * -st.tz[i] + (o.strip.z[o.i] - st.z[i]) * st.tx[i]; col.median[s + i] = Math.max(0, Math.min(250, Math.round((lat - o.strip.half[o.i] - st.half[i]) * 10)));
    if (m < k) col.phase[s + i] = (o.i + (o.s - o.strip.s[o.i]) / (o.strip.s[o.i + 1] - o.strip.s[o.i] || 1)) / LAMP_EVERY; else col.flags[s + i] |= FLAG.median; } });

// 6. Exits and what their signs say. Exit numbers and places are mapped; the layout is ours.
const roads = new Set(chains.flatMap(c => c.parts.map(p => p.road)).filter(Boolean)), partAt = (k: number, i: number) => heads[k].parts.findLast(p => p.at <= i)!;
/** A slip road is dead when every way on from it, straight on or by a slip road that leaves it, only reaches a street. */
const leaves = heads.map(() => [] as number[]); chains.forEach((c, k) => { if (c.from && heads[k].kind === 'ramp') leaves[holder.get(c.from.strip)!].push(k); }); for (const b of branches) leaves[b.k].push(b.to);
const dead = heads.map(h => h.kind === 'ramp'); for (let again = true; again;) { again = false; heads.forEach((h, k) => { if (dead[k] && ((h.to >= 0 && !dead[h.to]) || leaves[k].some(m => !dead[m]))) { dead[k] = false; again = true; } }); }
const plain = (v: string[]) => v.filter(w => /^[\x20-\x7e]+$/.test(w)).map(w => w.replace(/ Expressway$/, '').trim()), exits: Exit[] = [];
chains.forEach((c, k) => { if (!c.from || heads[k].kind !== 'ramp') return; const m = holder.get(c.from.strip)!, on = flat[m], st = flat[k], solo = new StripIndex([on]); let s = -1, side: -1 | 1 = -1; for (let i = 0; i < st.n; i++) { const h = solo.at(st.x[i], st.z[i], 20)[0]; if (!h) break; s = h.s; side = h.lateral < 0 ? -1 : 1; if (Math.abs(h.lateral) > frameAt(on, h.s).half) break; } if (s < 0) return;
  const refs = plain(c.parts.flatMap(p => p.refs ?? [])).filter(q => roads.has(q)), dest = plain(c.parts.flatMap(p => p.dest ?? [])), lines = [...new Set([...refs, ...dest])]; let t = k; for (let hop = 0; hop < 6 && heads[t].kind === 'ramp' && heads[t].to >= 0 && !heads[heads[t].to].junction; hop++) t = heads[t].to;
  if (!lines.length && heads[t].kind === 'carriageway') { const e = map.at(flat[k].x[st.n - 1], flat[k].z[st.n - 1], 6).find(h => h.strip === flat[t]), q = partAt(t, e?.i ?? 0); if (q.road) lines.push(q.road, toward[q.id] ?? ''); }
  const i = on.s.findIndex(v => v >= s), here = partAt(m, i); if (!lines.length) lines.push(street[t] || street[k] ? 'Local roads' : 'Slip road');
  exits.push({ strip: m, to: k, s: Math.round(s), side, num: c.parts[0].exit ?? '', lines: [lines[0], lines[1] ?? ''], ahead: here.road ? [here.road === 'LBR' ? toward[here.id] : here.road, here.road === 'LBR' ? '' : toward[here.id] ?? ''] : ['', ''], closed: dead[k] }); });

// Second and third ways out of a junction leave from the end of the exit.
for (const b of branches) { const a = all[b.k], c = all[b.to], j = Math.min(c.n - 1, 5), lat = (c.x[j] - a.x[a.n - 1]) * -a.tz[a.n - 1] + (c.z[j] - a.z[a.n - 1]) * a.tx[a.n - 1], road = b.where.split('-')[0];
  exits.push({ strip: b.k, to: b.to, s: Math.round(a.s[a.n - 1] - 2), side: lat < 0 ? -1 : 1, num: '', lines: b.lines ?? [b.uTurn ? 'U-turn' : road, b.uTurn ? road : toward[b.where] ?? ''], ahead: b.ahead ?? ['', ''], closed: dead[b.to] }); }
const shift = SHIFT; for (let i = 0; i < total; i++) { col.x[i] -= shift[0]; col.z[i] -= shift[1]; } for (const h of heads) { h.x -= shift[0]; h.z -= shift[1]; }
const bytes = pack({ version: 2, source: file.source, shift, strips: heads, exits, gantries: file.gantries.map(([x, z]) => [Math.round((x - shift[0]) * 10) / 10, Math.round((z - shift[1]) * 10) / 10]) }, col), zipped = gzipSync(bytes, { level: 9 });
mkdirSync(new URL('../public/roads/', import.meta.url), { recursive: true }); writeFileSync(new URL('../public/roads/network.bin', import.meta.url), zipped);
const count = (f: number) => col.flags.reduce((s, v) => s + (v & f ? 1 : 0), 0) * STEP / 1000;
note(`wrote ${(zipped.length / 1024).toFixed(0)} KB; ${exits.length} exits (${exits.filter(e => e.closed).length} closed), ${heads.filter(h => h.kind === "turnaround").length} turnarounds, ${count(FLAG.roof).toFixed(0)} km of tunnel lanes, ${count(FLAG.goreL).toFixed(1)} km of hatching, ${heads.reduce((q, h) => q + h.arrows.length / 3, 0)} arrows`);
console.log(exits.filter((_, i) => i % 23 === 0).map(e => `${heads[e.strip].id} ${e.num || '-'} ${e.lines.join(' / ')} | ${e.ahead.join(' ')}${e.closed ? ' closed' : ''}${e.side > 0 ? ' RIGHT' : ''}`).join('\n'));

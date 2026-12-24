// Which ways through each interchange the road network allows, without a browser: `npm run audit:roads` (MD=1 for Markdown tables).
// For every exit off an expressway it follows slip roads and junction links only (no driving on along another expressway) and lists
// the expressway directions it can reach: on to another expressway, back the way it came (rejoin), or the other way (U-turn).
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { pathToFileURL } from 'node:url';
import { buildNetwork, partAt, type Network, type Turnoff } from '../src/game/network.ts';
import type { Strip } from '../src/roads/strip.ts';

export const ROADS = ['PIE', 'AYE', 'CTE', 'ECP', 'BKE', 'SLE', 'KJE', 'KPE', 'MCE', 'TPE'];
const FLIP: Record<string, string> = { E: 'W', W: 'E', N: 'S', S: 'N' };
export const opposite = (dir: string) => dir.slice(0, -1) + FLIP[dir.slice(-1)];
export const isExpressway = (id: string) => ROADS.includes(id.split('-')[0]) && /^[A-Z]+-[NSEW]$/.test(id);

const landing = (net: Network, st: Strip, on: Strip) => net.index.at(st.x[st.n - 1], st.z[st.n - 1], 6).filter(h => h.strip === on && Math.abs(h.y - st.y[st.n - 1]) < 2)[0];
/** The expressway directions reachable from the start of a slip road by slip roads, junction links and turnarounds only. */
export function reach(net: Network, first: Strip): Set<string> {
  const got = new Set<string>(), seen = new Set<string>(), queue: [Strip, number, number][] = [[first, 0, 0]];
  while (queue.length) { const [st, at, depth] = queue.shift()!, key = `${st.id}@${Math.round(at / 20)}`; if (seen.has(key) || depth > 80) continue; seen.add(key);
    // A carriageway can start with a stretch of slip road (its part is named like in>PIE): drive on to the first expressway part, taking turn-offs before it.
    let until = Infinity; if (st.kind === 'carriageway') { const i = Math.max(0, st.s.findIndex(v => v >= at)), here = partAt(st, i), next = isExpressway(here.id) ? here : st.parts.find(q => q.at > i && isExpressway(q.id));
      if (next) { got.add(next.id); until = next === here ? at : st.s[next.at]; } }
    for (const o of net.exits) if (o.strip === st && o.s > at && o.s < until && !o.closed) queue.push([o.to, 0, depth + 1]);
    if (until < Infinity) continue;
    const t = st.to; if (!t) continue; if (t.kind === 'carriageway') { const h = landing(net, st, t); queue.push([t, h?.s ?? 0, depth + 1]); } else queue.push([t, t.kind === 'turnaround' ? 0 : landing(net, st, t)?.s ?? 0, depth + 1]); }
  return got;
}
export interface Row { road: string; s: number; num: string; lines: string; open: boolean; reach: string[]; rejoin: boolean; uTurn: boolean; onward: string[] }
/** The expressway a point of a carriageway belongs to: past its last named part (a slip road at the very end) it is still that expressway. */
export function roadAt(st: Strip, i: number): string { const here = partAt(st, i).id; return isExpressway(here) ? here : st.parts.filter(p => p.at <= i && isExpressway(p.id)).at(-1)?.id ?? here; }
/** The expressway an exit belongs to: one in the first 100 m after the name changes is still an exit of the road before (exit 1A of the MCE, not of the AYE). */
export const exitRoad = (st: Strip, i: number): string => { const j = Math.max(0, st.s.findIndex(v => v >= st.s[i] - 100)), before = partAt(st, j).id; return isExpressway(before) ? before : roadAt(st, i); };
/** One row for every exit off an expressway, in order along each direction. */
export function audit(net: Network): Row[] {
  const rows: Row[] = [];
  for (const e of net.exits) { if (e.strip.kind !== 'carriageway') continue; const i = Math.max(0, e.strip.s.findIndex(v => v >= e.s)), road = exitRoad(e.strip, i); if (!isExpressway(road)) continue;
    const got = e.closed ? new Set<string>() : reach(net, e.to), list = [...got].sort();
    rows.push({ road, s: Math.round(e.s - e.strip.s[e.strip.parts.find(p => p.id === road)?.at ?? 0]), num: e.num, lines: e.lines.filter(Boolean).join(' / '), open: !e.closed, reach: list, rejoin: got.has(road), uTurn: got.has(opposite(road)), onward: list.filter(r => r.split('-')[0] !== road.split('-')[0]) }); }
  return rows.sort((a, b) => a.road.localeCompare(b.road) || a.s - b.s);
}
/** Where one expressway runs on into another without a slip road, as the CTE becomes the SLE: [from, to] pairs. */
export function runOn(net: Network): [string, string][] {
  const out: [string, string][] = [];
  for (const st of net.strips) { if (st.kind !== 'carriageway') continue; const ids = st.parts.map(p => p.id).filter(isExpressway);
    for (let k = 0; k + 1 < ids.length; k++) out.push([ids[k], ids[k + 1]]);
    // and on into the next carriageway, past any stretch of slip road at the end of this one or the start of that one
    const last = ids.at(-1), t = st.to; if (last && t?.kind === 'carriageway') { const h = landing(net, st, t), here = h ? partAt(t, h.i).id : t.parts[0].id, first = isExpressway(here) ? here : t.parts.find(p => p.at > (h?.i ?? 0) && isExpressway(p.id))?.id; if (first && first !== last) out.push([last, first]); } }
  return out;
}
/** Where one expressway splits off another without a slip road, as the TPE leaves the SLE: the strip left, how far along, and the strip taken. */
export function forks(net: Network): { from: string; to: string; strip: Strip; s: number; into: Strip }[] {
  const out: { from: string; to: string; strip: Strip; s: number; into: Strip }[] = [];
  for (const t of net.strips) { if (t.kind !== 'carriageway' || t.shut[0]) continue; const to = t.parts.map(p => p.id).find(isExpressway); if (!to) continue;
    for (const h of net.index.at(t.x[0], t.z[0], 0)) { const q = h.strip; if (q === t || q.kind !== 'carriageway' || Math.abs(h.y - t.y[0]) > 0.5 || q.tx[h.i] * t.tx[0] + q.tz[h.i] * t.tz[0] < 0.9) continue; const from = roadAt(q, h.i); if (isExpressway(from)) out.push({ from, to, strip: q, s: h.s, into: t }); } }
  return out;
}
/** Which direction of one expressway reaches which direction of another: by a slip road from an exit, or running straight on. */
export function links(rows: Row[], on: [string, string][] = []): Map<string, Set<string>> { const m = new Map<string, Set<string>>(), add = (a: string, b: string) => { let s = m.get(a); if (!s) m.set(a, (s = new Set())); s.add(b); };
  for (const r of rows) for (const to of r.onward) add(r.road, to); for (const [a, b] of on) if (a.split('-')[0] !== b.split('-')[0]) add(a, b); return m; }

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const packed = gunzipSync(readFileSync(new URL('../public/roads/network.bin', import.meta.url)));
  const net = buildNetwork(packed.buffer.slice(packed.byteOffset, packed.byteOffset + packed.byteLength) as ArrayBuffer), rows = audit(net), md = !!process.env.MD;
  const total = rows.length, open = rows.filter(r => r.open).length, uTurn = rows.filter(r => r.uTurn).length, rejoin = rows.filter(r => r.rejoin).length;
  console.log(`${total} exits off expressways: ${open} open, ${uTurn} with a U-turn back the other way, ${rejoin} with a way back on the same way, ${rows.filter(r => !r.uTurn && !r.rejoin).length} with neither.`);
  const m = links(rows, [...runOn(net), ...forks(net).map(f => [f.from, f.to] as [string, string])]), pairs = new Set<string>(); for (const [a, s] of m) for (const b of s) pairs.add([a.split('-')[0], b.split('-')[0]].sort().join('|'));
  const dirsOf = (R: string) => [...new Set(rows.filter(r => r.road.startsWith(R + '-')).map(r => r.road))];
  const foundFor = (A: string, B: string) => { const f: string[] = []; for (const a of dirsOf(A)) for (const b of dirsOf(B)) { if (m.get(a)?.has(b)) f.push(`${a}→${b}`); if (m.get(b)?.has(a)) f.push(`${b}→${a}`); } return f; };
  const missingFor = (A: string, B: string) => { const f = foundFor(A, B); return [...new Set(f.map(x => { const [a, b] = x.split('→'); return `${opposite(b)}→${opposite(a)}`; }).filter(x => !f.includes(x)))]; };
  console.log(md ? '\n| Expressways | Movements found | Missing one way |\n|---|---|---|' : '\nExpressway links:');
  for (const p of [...pairs].sort()) { const [A, B] = p.split('|'), dirs = (R: string) => [...new Set(rows.filter(r => r.road.startsWith(R + '-')).map(r => r.road))];
    const found = foundFor(A, B), missing = missingFor(A, B);
    console.log(md ? `| ${A} and ${B} | ${found.join(', ')} | ${missing.join(', ') || 'none'} |` : `  ${A}/${B}: ${found.join(', ')}${missing.length ? `   MISSING: ${missing.join(', ')}` : ''}`); }
  // Expressways that come close but have no link either way at all.
  const near = new Set<string>(), mains = net.strips.filter(st => st.kind === 'carriageway');
  for (const a of mains) for (let i = 0; i < a.n; i += 10) { const pa = partAt(a, i).id; if (!isExpressway(pa)) continue; for (const h of net.index.at(a.x[i], a.z[i], 120)) { if (h.strip.kind !== 'carriageway') continue; const pb = partAt(h.strip, h.i).id; if (!isExpressway(pb)) continue; const A = pa.split('-')[0], B = pb.split('-')[0]; if (A !== B) near.add([A, B].sort().join('|')); } }
  const none = [...near].filter(p => !pairs.has(p)).sort().map(p => p.replace('|', ' and '));
  console.log(md ? `\nExpressways that pass within 120 m of each other with no link either way: ${none.join(', ') || 'none'}.` : `\nNo link at all, though they pass close: ${none.join(', ') || 'none'}`);
  if (process.env.DIAGRAM) { // a Mermaid diagram: solid arrows for links that exist, dashed red for the way back that is missing
    console.log('\n```mermaid\nflowchart LR'); let n = 0; const bad: number[] = [];
    for (const p of [...pairs].sort()) { const [A, B] = p.split('|'), ab = [...(m.get(`${A}-N`) ?? []), ...(m.get(`${A}-S`) ?? []), ...(m.get(`${A}-E`) ?? []), ...(m.get(`${A}-W`) ?? [])].some(x => x.startsWith(B + '-')), ba = [...['N', 'S', 'E', 'W'].flatMap(d => [...(m.get(`${B}-${d}`) ?? [])])].some(x => x.startsWith(A + '-'));
      const miss = missingFor(A, B); console.log(`  ${A} ${ab && ba ? '<-->' : ab ? '-->' : '<--'} ${B}`); n++; if (miss.length) { console.log(`  ${A} -. ${miss.length} missing .- ${B}`); bad.push(n); n++; } }
    for (const p of none) { const [A, B] = p.split(' and '); console.log(`  ${A} -. no link .- ${B}`); bad.push(n); n++; }
    if (bad.length) console.log(`  linkStyle ${bad.join(',')} stroke:#d33,stroke-dasharray:4`); console.log('```'); }
  console.log(md ? '\n| Exit | Way out | Open | Onward | Rejoin | U-turn |\n|---|---|---|---|---|---|' : '\nExits:');
  for (const r of rows) console.log(md ? `| ${r.road} ${r.num || '-'} (${r.s} m) | ${r.lines} | ${r.open ? 'yes' : 'no'} | ${r.onward.join(', ') || '-'} | ${r.rejoin ? 'yes' : 'no'} | ${r.uTurn ? 'yes' : 'no'} |` : `  ${r.road.padEnd(6)} ${(r.num || '-').padEnd(5)} ${String(r.s).padStart(6)} m ${r.open ? 'open  ' : 'CLOSED'} rejoin ${r.rejoin ? 'y' : '-'} uturn ${r.uTurn ? 'y' : '-'} onward ${r.onward.join(',') || '-'}  (${r.lines})`);
}

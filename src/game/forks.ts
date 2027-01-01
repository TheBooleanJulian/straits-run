import { FLAG } from '@thebooleanjulian/world/game/netfile.ts';
import { frameAt, type Hit, type Strip } from '@thebooleanjulian/world/roads/strip.ts';
import { spotAt } from '@thebooleanjulian/world/roads/route.ts';
import { NAMES, partAt, type Network, type Turnoff } from '@thebooleanjulian/world/game/network.ts';
import type { Route } from './route.ts';

/** A place where the road splits during a race. at: metres into the route where the two roads have come apart. take: the route leaves here.
 * wall: where the wrong road is closed off; it stops a car (wall-blocks.ts). left, right: how far it reaches from the
 * middle of that road (m), over anything open beside it, so there is no way round. way: which side the right road is on. */
export interface Fork { at: number; take: boolean; way: -1 | 1; exit: Turnoff; wall: Wall | null }
export interface Wall { strip: Strip; s: number; left: number; right: number }

/** Follows a slip road until it no longer touches the road it leaves, and gives the place on both. */
function apart(net: Network, main: Strip, slip: Strip): { main: number; slip: number } | null {
  let on: number | null = null;
  for (let i = 0; i < slip.n && slip.s[i] < 1200; i++) { const h = net.index.at(slip.x[i], slip.z[i], slip.half[i] + 0.4).find(o => o.strip === main && Math.abs(o.y - slip.y[i]) < 3); if (h) on = h.s; else if (on !== null) return { main: on, slip: slip.s[i] }; else if (i === 0) on = main.s[main.x.reduce((b, x, k) => (Math.hypot(x - slip.x[0], main.z[k] - slip.z[0]) < Math.hypot(main.x[b] - slip.x[0], main.z[b] - slip.z[0]) ? k : b), 0)]; }
  // A short slip road that runs beside the main road all the way: close it at its far end.
  return on === null ? null : { main: on, slip: Math.max(0, Math.min(1200, slip.s[slip.n - 1]) - 8) };
}
/** A wall reaches this far past a road's edge; over a street beside the road, whose width the network doesn't know, this far. */
const PAST = 0.2, STREET = 7.2, WIDEST = 16;
/** What lies beside a road at sample i, going out from its edge over whatever is open to it: how far that goes, and whether it comes to the route. */
function beside(net: Network, r: Route, st: Strip, i: number, side: -1 | 1): { far: number; route: boolean } {
  const half = st.half[i], mine = (h: Hit) => r.legs.some(l => l.strip === h.strip && h.s > l.a - 5 && h.s < l.b + 5); if (st.flags[i] & (side < 0 ? FLAG.wallL : FLAG.wallR)) return { far: half + PAST, route: false };
  for (let x = half; x < half + WIDEST; x += 0.5) { const at = net.index.at(st.x[i] - st.tz[i] * (x + 0.5) * side, st.z[i] + st.tx[i] * (x + 0.5) * side).filter(h => h.strip !== st && Math.abs(h.y - st.y[i]) < 1.5); if (at.some(mine)) return { far: x, route: true }; if (!at.length) return { far: x === half ? half + STREET : x + PAST, route: false }; }
  return { far: half + WIDEST, route: false };
}
/** Where to close a road that leaves the route: the first place from s on where neither it nor anything open beside it touches the route. */
function clear(net: Network, r: Route, st: Strip, s: number, side: -1 | 1): number {
  let free = 0; for (let i = Math.max(0, st.s.findIndex(v => v >= s)); i < st.n && st.s[i] < s + 200; i++) { free = beside(net, r, st, i, side).route ? 0 : free + 1; if (free === 5) return st.s[i - 4]; } return s;
}
const across = (net: Network, r: Route, strip: Strip, s: number): Wall => { const i = Math.max(0, strip.s.findIndex(v => v >= s)), half = frameAt(strip, s).half - strip.half[i]; return { strip, s, left: beside(net, r, strip, i, -1).far + half, right: beside(net, r, strip, i, 1).far + half }; };
/** Every split along a race route, in order. */
export function forks(net: Network, r: Route): Fork[] {
  const out: Fork[] = [];
  for (const l of r.legs) for (const e of net.exits) {
    if (e.strip !== l.strip || e.closed) continue; const take = l.exit === e; if (!take && (e.s < l.a || e.s > l.b)) continue;
    const gap = apart(net, l.strip, e.to), end = l.strip.s[l.strip.n - 1], main = gap?.main ?? e.s; if (!take && main > l.b) continue;
    const way = take ? e.side : e.side < 0 ? 1 : -1, wall = take ? (main + 12 < end ? across(net, r, l.strip, main + 6) : null) : gap ? across(net, r, e.to, clear(net, r, e.to, gap.slip, way) + 2) : null;
    out.push({ at: l.at + Math.max(0, main - l.a), take, way, exit: e, wall });
  }
  return out.sort((a, b) => a.at - b.at);
}

/** What the in-vehicle unit says next. turn: -1 left, 1 right, 0 straight on. */
export interface Cue { turn: -1 | 0 | 1; title: string; text: string; left: number; soon: boolean }
export function cue(r: Route, list: Fork[], d: number): Cue {
  const next = list.find(f => f.at > d + 5), turn = list.find(f => f.take && f.at > d + 5), here = spotAt(r, d), i = here.strip.s.findIndex(s => s >= here.s), road = partAt(here.strip, Math.max(0, i)).road, name = NAMES[road] ? road : '';
  if (turn) { const left = turn.at - d; if (left < 1500 && (next === turn || left < 600)) return { turn: turn.exit.side, title: turn.exit.num ? `Exit ${turn.exit.num}` : turn.exit.side < 0 ? 'Keep left' : 'Keep right', text: turn.exit.lines[0] || turn.exit.lines[1], left, soon: left < 600 }; }
  if (next && !next.take && next.at - d < 500) return { turn: 0, title: name ? `Stay on ${name}` : 'Straight on', text: next.exit.num ? `Not exit ${next.exit.num}` : 'Not this exit', left: next.at - d, soon: false };
  const left = (turn ? turn.at : r.length) - d; return { turn: 0, title: name ? `Stay on ${name}` : 'Straight on', text: turn ? 'to the next turn' : 'to the finish', left: Math.max(0, left), soon: false };
}
/** The next thing to do for the race panel, measured to the same place as the OBU's directions. */
export function ahead(r: Route, list: Fork[], d: number): { text: string; left: number } {
  const f = list.find(o => o.take && o.at > d); if (!f) return { text: 'Finish', left: Math.max(0, r.length - d) };
  return { text: `Keep ${f.exit.side < 0 ? 'left' : 'right'}: ${[f.exit.num && `Exit ${f.exit.num}`, f.exit.lines[0] || f.exit.lines[1]].filter(Boolean).join(', ')}`, left: f.at - d };
}

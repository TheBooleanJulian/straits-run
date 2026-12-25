import type { Strip } from '@thebooleanjulian/world/roads/strip.ts';
import { spotAt } from '@thebooleanjulian/world/roads/route.ts';
import { NAMES, partAt, type Network, type Turnoff } from '@thebooleanjulian/world/game/network.ts';
import type { Route } from './route.ts';

/** A place where the road splits during a race. at: metres into the route where the two roads have come apart. take: the route leaves here.
 * wall: where the wrong road is closed off, to look at only: cars go straight through it. way: which side the right road is on. */
export interface Fork { at: number; take: boolean; way: -1 | 1; exit: Turnoff; wall: { strip: Strip; s: number } | null }

/** Follows a slip road until it no longer touches the road it leaves, and gives the place on both. */
function apart(net: Network, main: Strip, slip: Strip): { main: number; slip: number } | null {
  let on: number | null = null;
  for (let i = 0; i < slip.n && slip.s[i] < 1200; i++) { const h = net.index.at(slip.x[i], slip.z[i], slip.half[i] + 0.4).find(o => o.strip === main && Math.abs(o.y - slip.y[i]) < 3); if (h) on = h.s; else if (on !== null) return { main: on, slip: slip.s[i] }; else if (i === 0) on = main.s[main.x.reduce((b, x, k) => (Math.hypot(x - slip.x[0], main.z[k] - slip.z[0]) < Math.hypot(main.x[b] - slip.x[0], main.z[b] - slip.z[0]) ? k : b), 0)]; }
  // A short slip road that runs beside the main road all the way: close it at its far end.
  return on === null ? null : { main: on, slip: Math.max(0, Math.min(1200, slip.s[slip.n - 1]) - 8) };
}
/** Every split along a race route, in order. */
export function forks(net: Network, r: Route): Fork[] {
  const out: Fork[] = [];
  for (const l of r.legs) for (const e of net.exits) {
    if (e.strip !== l.strip || e.closed) continue; const take = l.exit === e; if (!take && (e.s < l.a || e.s > l.b)) continue;
    const gap = apart(net, l.strip, e.to), end = l.strip.s[l.strip.n - 1], main = gap?.main ?? e.s; if (!take && main > l.b) continue;
    const wall = take ? (main + 12 < end ? { strip: l.strip, s: main + 6 } : null) : gap ? { strip: e.to, s: gap.slip + 2 } : null;
    out.push({ at: l.at + Math.max(0, main - l.a), take, way: take ? e.side : e.side < 0 ? 1 : -1, exit: e, wall });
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

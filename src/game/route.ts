import { spotAt, type Leg as AnyLeg, type Route as AnyRoute } from '@thebooleanjulian/world/roads/route.ts';
import type { Strip } from '@thebooleanjulian/world/roads/strip.ts';
import { find, type Network, type Turnoff } from '@thebooleanjulian/world/game/network.ts';

export type Leg = AnyLeg<Turnoff>;
export type Route = AnyRoute<Turnoff>;
export type Place = [road: string, metres: number];

const landing = (net: Network, st: Strip, i: number, on: Strip) => net.index.at(st.x[i], st.z[i], 6).filter(h => h.strip === on && Math.abs(h.y - st.y[i]) < 2).sort((p, q) => Math.abs(p.lateral) - Math.abs(q.lateral))[0]?.s;
/** The shortest way between two places that stays on open expressways and the links between them. */
export function plan(net: Network, from: Place, to: Place): Route {
  const start = find(net, ...from), goal = find(net, ...to); if (!start || !goal) throw new Error(`No such place: ${start ? to : from}`);
  interface Step { strip: Strip; a: number; cost: number; back?: Step; left?: number; exit?: Turnoff }
  const open: Step[] = [{ strip: start.strip, a: start.s, cost: 0 }], best = new Map<string, number>();
  const push = (from: Step, left: number, strip: Strip, a: number | undefined, exit?: Turnoff) => { if (a === undefined || strip.dead || strip.junction /* races keep to the expressways and the links between them */ || left < from.a) return; const cost = from.cost + left - from.a, k = `${strip.id}@${Math.round(a)}`; if (cost < (best.get(k) ?? Infinity)) { best.set(k, cost); open.push({ strip, a, cost, back: from, left, exit }); } };
  let done: Step | undefined; while (open.length) { open.sort((p, q) => q.cost - p.cost); const p = open.pop()!, st = p.strip; if (st === goal.strip && p.a < 0) { done = p; break; }
    if (st === goal.strip && goal.s > p.a) open.push({ strip: st, a: -1, cost: p.cost + goal.s - p.a, back: p, left: goal.s });
    for (const e of net.exits) if (e.strip === st && !e.closed) push(p, landing(net, e.to, 0, st) ?? e.s, e.to, 0, e);
    if (st.to) push(p, st.s[st.n - 1], st.to, landing(net, st, st.n - 1, st.to)); }
  if (!done) throw new Error(`No way from ${from.join(' ')} to ${to.join(' ')}`);
  const legs: Leg[] = []; for (let p = done; p.back; p = p.back) legs.unshift({ strip: p.back.strip, a: p.back.a, b: p.left!, at: 0, exit: p.exit });
  let at = 0; for (const l of legs) { l.at = at; at += l.b - l.a; } return { legs, length: at };
}
/** What to do next on the way. */
export function guide(r: Route, d: number): { text: string; left: number } {
  for (const l of r.legs.slice(spotAt(r, d).leg)) if (l.exit && l.at + l.b - l.a > d) { const e = l.exit, side = e.side < 0 ? 'left' : 'right', to = e.lines[0] || e.lines[1]; return { text: `Keep ${side}: ${[e.num && `Exit ${e.num}`, to].filter(Boolean).join(', ')}`, left: l.at + l.b - l.a - d }; }
  return { text: 'Finish', left: Math.max(0, r.length - d) };
}

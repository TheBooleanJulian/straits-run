// The ways from one expressway to another: each starts at an exit and follows open slip roads until it reaches a carriageway.
import type { Strip } from '@thebooleanjulian/world/roads/strip.ts';
import { partAt, type Network, type Turnoff } from '@thebooleanjulian/world/game/network.ts';

/** One movement through an interchange. path: the slip roads in order, then the expressway it joins. */
export interface Move { from: string; to: string; exit: Turnoff; path: Strip[] }

const landing = (net: Network, st: Strip, on: Strip) => net.index.at(st.x[st.n - 1], st.z[st.n - 1], 6).filter(h => h.strip === on && Math.abs(h.y - st.y[st.n - 1]) < 2)[0];
/** Every movement from an expressway to a different one, or to the same one the other way, that keeps to open slip roads. Street junction links are left out. */
export function moves(net: Network): Move[] {
  const out: Move[] = [], seen = new Set<string>();
  for (const e of net.exits) { if (e.strip.kind !== 'carriageway' || e.closed || e.to.junction) continue; const from = partAt(e.strip, e.strip.s.findIndex(v => v >= e.s)).id;
    // at: how far along the last strip the path came onto it. Only turn-offs further along can be taken: a path never runs backwards.
    const walk = (path: Strip[], at: number) => { const st = path[path.length - 1]; if (path.length > 8) return;
      for (const o of net.exits) if (o.strip === st && o.s > at && !o.closed && !o.to.junction && !path.includes(o.to)) walk([...path, o.to], 0);
      const t = st.to; if (!t || t.junction || path.includes(t)) return; if (t.kind !== 'carriageway') { if (!t.dead) walk([...path, t], landing(net, st, t)?.s ?? 0); return; }
      const h = landing(net, st, t), to = partAt(t, h?.i ?? 0).id, key = `${from}>${to}>${path.map(p => p.id).join('|')}`; if (to === from || seen.has(key)) return; seen.add(key); out.push({ from, to, exit: e, path: [...path, t] }); };
    walk([e.to], 0); }
  return out;
}

// Places for Julian to go and look at after a change: things the tests can't judge, such as how a junction looks or sounds.
// A temporary tool for while the game is being built. Each piece of work adds its own file in src/game/checks/, so two pull requests
// never edit the same list; delete a file, or a line, once the spot has been looked at.
import { frameAt, type Strip } from '../roads/strip.ts';
import { find, type Network } from './network.ts';

/** at: a road and metres along it, as in the address (?road=TPE-E&s=7300). look: what to look at there, in a sentence. */
export interface Check { id: string; at: [road: string, metres: number]; look: string }
export interface Spot extends Check { strip: Strip; s: number; x: number; z: number; n: number }

/** Puts each check on the map, numbered from 1. A check whose road isn't on the map is left out. */
export function placeChecks(net: Network, list: Check[]): Spot[] {
  const out: Spot[] = [];
  for (const c of list) { const p = find(net, ...c.at); if (!p) { console.warn(`Check ${c.id}: no road ${c.at[0]}`); continue; } const f = frameAt(p.strip, p.s); out.push({ ...c, strip: p.strip, s: p.s, x: f.x, z: f.z, n: out.length + 1 }); }
  return out;
}
/** The nearest spot within reach of a point, for the note on the driving display. */
export function nearSpot(spots: Spot[], x: number, z: number, reach = 300): Spot | null {
  let best: Spot | null = null, d = reach; for (const s of spots) { const e = Math.hypot(s.x - x, s.z - z); if (e < d) { d = e; best = s; } } return best;
}

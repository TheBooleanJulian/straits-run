// Electronic Road Pricing. OpenStreetMap maps 32 gantries, and LTA's list of the ones that charge adds a few more (erp-rates.ts).
// Each gantry that charges has its own car rates by half-hour; one that LTA doesn't list stands idle, as the ones being removed do.
// The game shows the charge and beeps; it never takes anything.
import type { Time } from '@thebooleanjulian/world/core/quality.ts';
import { frameAt, type Strip } from '@thebooleanjulian/world/roads/strip.ts';
import { GROUPS, rate, type Group } from './erp-rates.ts';
import { find, partAt, type Network } from '@thebooleanjulian/world/game/network.ts';

export interface Gantry { strip: Strip; s: number; x: number; y: number; z: number; tx: number; tz: number; half: number; road: string;
  /** LTA's group for a gantry that charges; none for one that stands idle. */
  group?: Group }

/** What the clock reads in each of the game's times of day, in minutes after midnight on a weekday. */
export const CLOCK: Record<Time, number> = { morning: 8 * 60 + 30, day: 13 * 60, sunset: 18 * 60 + 30, night: 22 * 60 };

/** The charge in dollars for a car passing this gantry at this time. Weekends and public holidays are free; the game is always a weekday. */
export function charge(g: Gantry, minutes: number): number { return g.group ? rate(g.group, minutes) : 0; }
export const dollars = (v: number) => `$${v.toFixed(2)}`;
/** OpenStreetMap's spots are copied into erp-rates.ts to the metre; two gantries on neighbouring slip roads can be a few metres apart. */
const near = (g: Gantry, [x, z]: [number, number]) => Math.hypot(g.x - x, g.z - z) < 4;

/** Puts each mapped gantry on the expressway it spans. Where roads cross, the one whose centre line is nearest wins; slip roads only when no expressway is there. */
export function placeGantries(net: Network): Gantry[] {
  const out: Gantry[] = [];
  for (const [x, z] of net.gantries) {
    const hits = net.index.at(x, z, 6).filter(h => h.strip.kind !== 'turnaround' && !h.strip.junction).sort((a, b) => (a.strip.kind === 'carriageway' ? 0 : 1) - (b.strip.kind === 'carriageway' ? 0 : 1) || Math.abs(a.lateral) / a.strip.half[a.i] - Math.abs(b.lateral) / b.strip.half[b.i]);
    const h = hits[0]; if (!h || out.some(g => g.strip === h.strip && Math.abs(g.s - h.s) < 30)) continue;
    const f = frameAt(h.strip, h.s), g: Gantry = { strip: h.strip, s: h.s, x: f.x, y: f.y, z: f.z, tx: f.tx, tz: f.tz, half: f.half, road: h.strip.kind === 'carriageway' ? partAt(h.strip, h.i).id : joins(net, h.strip) };
    g.group = GROUPS.find(q => q.places.some(p => 'osm' in p && near(g, p.osm))); out.push(g);
  }
  return out;
}
/** The charging gantries OpenStreetMap doesn't map, placed where erp-rates.ts says. */
export function addedGantries(net: Network): Gantry[] {
  const out: Gantry[] = [];
  for (const q of GROUPS) for (const p of q.places) { if (!('road' in p)) continue; const at = find(net, p.road, p.m); if (!at) continue; const f = frameAt(at.strip, at.s); out.push({ strip: at.strip, s: at.s, x: f.x, y: f.y, z: f.z, tx: f.tx, tz: f.tz, half: f.half, road: p.road, group: q }); }
  return out;
}

/** The expressway, and direction, that a slip road leads on to. */
function joins(net: Network, st: Strip): string {
  for (let k = 0, q: Strip | undefined = st; q && k < 8; k++) { const next: Strip | undefined = q.to; if (!next) break; if (next.kind === 'carriageway') { const i = q.n - 1, h = net.index.at(q.x[i], q.z[i], 6).find(o => o.strip === next); return partAt(next, h?.i ?? 0).id; } q = next; }
  return '';
}

/** Watches the car's progress along its road and reports each gantry it passes under. */
export class Toll {
  readonly gantries: Gantry[]; total = 0; count = 0;
  private last: { strip: Strip; s: number } | null = null;
  constructor(gantries: Gantry[]) { this.gantries = gantries; }
  /** Call with where the car is now. Returns the gantry just passed, if any. */
  pass(strip: Strip, s: number, minutes: number): { gantry: Gantry; amount: number } | null {
    const was = this.last; this.last = { strip, s }; if (!was || was.strip !== strip || s <= was.s || s - was.s > 60) return null;
    const g = this.gantries.find(q => q.group && q.strip === strip && q.s > was.s && q.s <= s); if (!g) return null; // an idle gantry reads nothing
    const amount = charge(g, minutes); this.total += amount; this.count++; return { gantry: g, amount };
  }
  reset() { this.last = null; }
}

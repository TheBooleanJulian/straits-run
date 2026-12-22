// Electronic Road Pricing. The 32 gantry positions come from OpenStreetMap; the charges are a simplified schedule in the range
// LTA publishes for cars, not each gantry's own rates. The game shows the charge and beeps; it never takes anything.
// Rates checked against LTA's "Revised ERP Rates from 23 November 2026" news release:
// https://www.lta.gov.sg/content/ltagov/en/newsroom/2026/11/news-releases/revised-erp-rates-from-23-nov-26.html
import type { Time } from '../core/quality.ts';
import { frameAt, type Strip } from '../roads/strip.ts';
import { partAt, type Network } from './network.ts';

export interface Gantry { strip: Strip; s: number; x: number; y: number; z: number; tx: number; tz: number; half: number; road: string }

/** What the clock reads in each of the game's times of day, in minutes after midnight on a weekday. */
export const CLOCK: Record<Time, number> = { morning: 8 * 60 + 30, day: 13 * 60, sunset: 18 * 60 + 30, night: 22 * 60 };
/** Car rates in half-hour slots, peak direction first. Morning charges fall on traffic heading into the city, evening ones on traffic heading out. */
const SLOTS: { from: number; to: number; peak: number; other: number }[] = [
  { from: 7 * 60, to: 7 * 60 + 30, peak: 1, other: 0 }, { from: 7 * 60 + 30, to: 8 * 60, peak: 3, other: 0 }, { from: 8 * 60, to: 8 * 60 + 30, peak: 4, other: 1 },
  { from: 8 * 60 + 30, to: 9 * 60, peak: 4, other: 1 }, { from: 9 * 60, to: 9 * 60 + 30, peak: 2, other: 0 }, { from: 9 * 60 + 30, to: 10 * 60, peak: 1, other: 0 },
  { from: 17 * 60 + 30, to: 18 * 60, peak: 1, other: 0 }, { from: 18 * 60, to: 18 * 60 + 30, peak: 3, other: 0 }, { from: 18 * 60 + 30, to: 19 * 60, peak: 3, other: 1 },
  { from: 19 * 60, to: 19 * 60 + 30, peak: 2, other: 0 }, { from: 19 * 60 + 30, to: 20 * 60, peak: 1, other: 0 },
];
/** Directions that carry the morning rush into the city; in the evening the other way is the busy one. */
const INBOUND = new Set(['KPE-S', 'CTE-S', 'AYE-E', 'ECP-W', 'BKE-S', 'PIE-E', 'PIE-W', 'TPE-W', 'SLE-E', 'KJE-E', 'MCE-W', 'LBR-E']);

/** The charge in dollars for a car passing this gantry at this time. Weekends and public holidays are free; the game is always a weekday. */
export function charge(g: Gantry, minutes: number): number {
  const slot = SLOTS.find(q => minutes >= q.from && minutes < q.to); if (!slot) return 0;
  const busy = minutes < 12 * 60 ? INBOUND.has(g.road) : !INBOUND.has(g.road);
  return busy ? slot.peak : slot.other;
}
export const dollars = (v: number) => `$${v.toFixed(2)}`;

/** Puts each mapped gantry on the expressway it spans. Where roads cross, the one whose centre line is nearest wins; slip roads only when no expressway is there. */
export function placeGantries(net: Network): Gantry[] {
  const out: Gantry[] = [];
  for (const [x, z] of net.gantries) {
    const hits = net.index.at(x, z, 6).filter(h => h.strip.kind !== 'turnaround' && !h.strip.junction).sort((a, b) => (a.strip.kind === 'carriageway' ? 0 : 1) - (b.strip.kind === 'carriageway' ? 0 : 1) || Math.abs(a.lateral) / a.strip.half[a.i] - Math.abs(b.lateral) / b.strip.half[b.i]);
    const h = hits[0]; if (!h || out.some(g => g.strip === h.strip && Math.abs(g.s - h.s) < 30)) continue;
    const f = frameAt(h.strip, h.s); out.push({ strip: h.strip, s: h.s, x: f.x, y: f.y, z: f.z, tx: f.tx, tz: f.tz, half: f.half, road: h.strip.kind === 'carriageway' ? partAt(h.strip, h.i).id : joins(net, h.strip) });
  }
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
    const g = this.gantries.find(q => q.strip === strip && q.s > was.s && q.s <= s); if (!g) return null;
    const amount = charge(g, minutes); this.total += amount; this.count++; return { gantry: g, amount };
  }
  reset() { this.last = null; }
}

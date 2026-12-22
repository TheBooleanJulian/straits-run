import type { Hit, Strip } from './strip.ts';

/** What a driver needs to know about a turn-off: which side it leaves on. */
export interface Turn { side: -1 | 1 }
/** One road of a route, driven from a to b. at: how far into the route it starts. exit: the turn-off that leads to the next leg, if it is one. */
export interface Leg<Exit extends Turn = Turn> { strip: Strip; a: number; b: number; at: number; exit?: Exit }
export interface Route<Exit extends Turn = Turn> { legs: Leg<Exit>[]; length: number }
/** The road and position this far into the route. */
export function spotAt(r: Route, d: number): { strip: Strip; s: number; leg: number } { let k = 0; while (k < r.legs.length - 1 && r.legs[k + 1].at <= d) k++; const l = r.legs[k]; return { strip: l.strip, s: Math.max(l.a, Math.min(l.strip.s[l.strip.n - 1], l.a + d - l.at)), leg: k }; }
/** How far into the route these road positions are, closest to where the car was before. Null when it has left the route. */
export function progress(r: Route, hits: Hit[], before: number): number | null {
  let best: number | null = null; for (const h of hits) for (const l of r.legs) { if (l.strip !== h.strip || h.s < l.a - 60 || h.s > l.b + 60) continue; const d = l.at + h.s - l.a; if (Math.abs(d - before) < 300 && (best === null || Math.abs(d - before) < Math.abs(best - before))) best = d; } return best;
}

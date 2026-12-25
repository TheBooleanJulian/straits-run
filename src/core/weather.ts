/** The weather to drive in: dry, a light rain, a thunderstorm, and snow, which Singapore has never had. Nothing here knows about drawing, so it can be tested. */
import type { Sky } from '../../shared/online.ts';
export type Weather = 'clear' | 'light' | 'storm' | 'snow';
/** rain: how much is falling, 0 to 1. snow: the same for snow, which also lies on everything. gloom: how far the cloud has closed in. murk: how much of the clear-day view is lost.
 * wet: how wet the road gets. sweep: seconds for one stroke of the wipers up and down; rest: seconds they wait between strokes. gale: wind in m/s. */
export interface Rain { label: string; rain: number; snow: number; gloom: number; murk: number; wet: number; sweep: number; rest: number; gale: number; thunder: boolean }
export const WEATHER: Record<Weather, Rain> = {
  clear: { label: 'Clear', rain: 0, snow: 0, gloom: 0, murk: 0, wet: 0, sweep: 0, rest: 0, gale: 0, thunder: false },
  light: { label: 'Light rain', rain: 0.35, snow: 0, gloom: 0.65, murk: 0.28, wet: 0.65, sweep: 1.4, rest: 1.5, gale: 1.5, thunder: false },
  storm: { label: 'Thunderstorm', rain: 1, snow: 0, gloom: 1, murk: 0.7, wet: 1, sweep: 0.75, rest: 0, gale: 7, thunder: true },
  snow: { label: 'Snow', rain: 0, snow: 1, gloom: 0.55, murk: 0.42, wet: 0, sweep: 1.4, rest: 2.5, gale: 1.2, thunder: false },
};
/** From dry to the wettest. */
export const WEATHERS: Weather[] = ['clear', 'light', 'storm'];
/** Everything on the menu. */
export const SKIES: Weather[] = [...WEATHERS, 'snow'];
/** A saved or shared choice from when there were more kinds of rain. */
export const asWeather = (v: unknown): Weather | null => SKIES.includes(v as Weather) ? v as Weather : v === 'drizzle' || v === 'moderate' ? 'light' : v === 'heavy' ? 'storm' : null;

/** How the leaderboards mark the weather. */
export const skyOf = (w: Weather): Sky => w === 'snow' ? 'S' : w === 'clear' ? 'D' : 'W';
/** The easier of two to race in. A time counts as set in the easiest weather of its race, so changing it on the way can't make a dry run look wet. */
export const easier = (a: Sky | null, b: Sky): Sky => a === null ? b : 'DWS'.indexOf(a) <= 'DWS'.indexOf(b) ? a : b;

/** How far over the wipers go, in radians. */
export const SWEEP = 1.72;
/** The wipers' angle now: 0 lying along the foot of the glass. clock: seconds they have been running. */
export function wiperAngle(w: Rain, clock: number): number { if (!w.sweep) return 0; const t = clock % (w.sweep + w.rest); return t >= w.sweep ? 0 : SWEEP * (0.5 - 0.5 * Math.cos((t / w.sweep) * 2 * Math.PI)); }

/** Lightning: when the next bolt comes, how bright the sky is from the last one, and how long its thunder takes to arrive. */
export class Lightning {
  /** 0 to 1. */ flash = 0; private next = 4; private since = 99; private rnd: () => number;
  constructor(rnd: () => number = Math.random) { this.rnd = rnd; }
  /** Returns the thunder to play when a bolt strikes: seconds away and how loud, 0 to 1. */
  step(dt: number, on: boolean): { delay: number; level: number } | null {
    if (!on) { this.flash = 0; this.next = 4; this.since = 99; return null; }
    this.since += dt; this.next -= dt; let bolt = null;
    if (this.next <= 0) { const km = 0.3 + this.rnd() * 3.5; this.next = 6 + this.rnd() * 13; this.since = 0; bolt = { delay: km * 2.9, level: Math.max(0.25, 1 - km / 4.5) }; }
    // One long flicker and an echo of it, as a real flash looks; at most three brightenings in a second.
    const t = this.since; this.flash = t < 0.09 ? 1 : t < 0.2 ? 0.25 : t < 0.3 ? 0.8 : Math.max(0, 0.8 * Math.exp(-(t - 0.3) * 7)); if (this.flash < 0.01) this.flash = 0; return bolt;
  }
}

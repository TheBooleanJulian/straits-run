/** The weather to drive in. Singapore's rain runs from a drizzle to a thunderstorm; nothing here knows about drawing, so it can be tested. */
export type Weather = 'clear' | 'drizzle' | 'light' | 'moderate' | 'heavy' | 'storm';
/** rain: how much is falling, 0 to 1. gloom: how far the cloud has closed in. murk: how much of the clear-day view is lost. wet: how wet the road gets.
 * sweep: seconds for one stroke of the wipers up and down; rest: seconds they wait between strokes. gale: wind in m/s. */
export interface Rain { label: string; rain: number; gloom: number; murk: number; wet: number; sweep: number; rest: number; gale: number; thunder: boolean }
export const WEATHER: Record<Weather, Rain> = {
  clear: { label: 'Clear', rain: 0, gloom: 0, murk: 0, wet: 0, sweep: 0, rest: 0, gale: 0, thunder: false },
  drizzle: { label: 'Drizzle', rain: 0.12, gloom: 0.45, murk: 0.12, wet: 0.35, sweep: 1.5, rest: 4.5, gale: 1, thunder: false },
  light: { label: 'Light rain', rain: 0.3, gloom: 0.65, murk: 0.28, wet: 0.6, sweep: 1.4, rest: 1.8, gale: 1.5, thunder: false },
  moderate: { label: 'Moderate rain', rain: 0.55, gloom: 0.82, murk: 0.45, wet: 0.82, sweep: 1.25, rest: 0, gale: 2.5, thunder: false },
  heavy: { label: 'Heavy rain', rain: 0.85, gloom: 0.94, murk: 0.64, wet: 1, sweep: 0.85, rest: 0, gale: 4, thunder: false },
  storm: { label: 'Thunderstorm', rain: 1, gloom: 1, murk: 0.7, wet: 1, sweep: 0.75, rest: 0, gale: 7, thunder: true },
};
export const WEATHERS = Object.keys(WEATHER) as Weather[];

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

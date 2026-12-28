/** The on-board unit's own workings: which page its screen shows, its settings, the ERP charges of this drive and a trip meter. ui/obu.ts draws it. */
export type Page = 'home' | 'menu' | 'charges' | 'trip' | 'settings';
export interface ObuSettings { /** Beeps for a gantry or a camera. */ sound: boolean; /** The speed limit shown on the way to a camera. */ cameras: boolean; /** A dark screen. */ night: boolean }
export interface Passed { where: string; amount: number; at: string }
export const FRESH: ObuSettings = { sound: true, cameras: true, night: false };
const KEY = 'straits-run.obu.v1', KEPT = 20;

export class Obu {
  page: Page = 'home'; settings: ObuSettings; /** Newest first. */ readonly charges: Passed[] = []; /** All of them, in dollars. */ spent = 0;
  trip = { metres: 0, seconds: 0, top: 0 };
  constructor(saved: Partial<ObuSettings> = load()) { this.settings = { ...FRESH }; for (const k of Object.keys(FRESH) as (keyof ObuSettings)[]) if (typeof saved?.[k] === 'boolean') this.settings[k] = saved[k]!; }
  /** The menu button: opens the menu, or shuts whatever page is open. */
  menu() { this.page = this.page === 'home' ? 'menu' : 'home'; }
  go(page: Page) { this.page = page; }
  flip(k: keyof ObuSettings) { this.settings[k] = !this.settings[k]; try { localStorage.setItem(KEY, JSON.stringify(this.settings)); } catch { /* not essential */ } }
  charge(where: string, amount: number, at: string) { this.spent += amount; this.charges.unshift({ where, amount, at }); this.charges.length = Math.min(this.charges.length, KEPT); }
  /** speed: m/s. Standing still doesn't count towards the time. */
  drive(speed: number, dt: number) { if (speed > 0.5) { this.trip.metres += speed * dt; this.trip.seconds += dt; } this.trip.top = Math.max(this.trip.top, speed); }
  resetTrip() { this.trip = { metres: 0, seconds: 0, top: 0 }; }
}
function load(): Partial<ObuSettings> { try { return JSON.parse(localStorage.getItem(KEY) ?? '{}') ?? {}; } catch { return {}; } }

/** The next gantry that charges on this road, and how far off it is; null when there is none within reach. */
export function nextGantry<S, G extends { strip: S; s: number; group?: unknown }>(all: readonly G[], strip: S, s: number, reach = 5000): { gantry: G; far: number } | null {
  let best: G | null = null; for (const g of all) if (g.group && g.strip === strip && g.s > s && g.s - s <= reach && (!best || g.s < best.s)) best = g; return best && { gantry: best, far: best.s - s };
}

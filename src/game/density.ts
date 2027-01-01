// How much traffic there is: that of the hour, and in a versus room as much of it as the host asks for.
import { densityOf, MOST_CARS, RUSH, TRAFFIC, type Busy, type Density, type Time } from '@thebooleanjulian/world/core/quality.ts';
export const BUSY_NAMES: Record<Busy, string> = { off: 'No traffic', light: 'Light', normal: 'Normal for the hour', high: 'High', max: 'Max' };
export const isBusy = (b: unknown): b is Busy => typeof b === 'string' && Object.hasOwn(TRAFFIC, b);
/** Normal is what a player driving alone at that hour has around them. */
export function trafficOf(time: Time, busy: Busy = 'normal'): Density {
  const usual = densityOf(time); if (busy === 'normal') return usual; const b = TRAFFIC[busy], cars = Math.min(MOST_CARS, Math.round(Math.max(b.least, RUSH[time].cars * b.times)));
  return { ...usual, cars, town: cars ? Math.round(62 * (0.55 + cars / 200)) : 0, space: Math.min(usual.space, b.space), pace: usual.pace * b.pace };
}
/** How many vehicles to keep around the player. Against the game's own racers the roads are kept clearer; in a versus race they are as full as when driving alone. */
export const around = (d: Density, race: { versus: unknown } | null) => race && !race.versus ? { cars: Math.min(d.cars, 60) * 0.7, town: 0.4 } : { cars: d.cars, town: 1 };
/** Whether this page fills the road around the player at once, and not only out of sight. Driving alone, when play has not begun. At the start of a versus race everyone is put on the same empty piece of road, so the first on the grid fills it for all: traffic is shared, and each filling it would put vehicles inside one another. */
export const fills = (versus: { slot: number } | null, paused: boolean) => (versus ? versus.slot === 0 : paused);

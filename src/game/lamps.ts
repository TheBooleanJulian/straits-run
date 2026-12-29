/**
 * The warning lamps tell how badly the car is damaged: dark, yellow, red, then blinking red. Each follows the part it stands for (the
 * damage is kept by corner, front left, front right, rear left, rear right), and two of them follow the whole car, so that all of them
 * blink when the car is totalled and at no other time.
 */
import { AIRBAG, LAMPS, type Lamp } from '@thebooleanjulian/world/vehicle/damage.ts';
import type { Power } from '@thebooleanjulian/world/traffic/designs.ts';

/** 0 dark, 1 yellow, 2 red, 3 blinking red. */
export type Level = 0 | 1 | 2 | 3;
export type Lamps = Partial<Record<Lamp, Level>>;
interface Harm { zones: readonly number[]; hardest: number; parts: { wheels: readonly boolean[] } }

/** From here a corner counts as 100% gone, as it does once rounded to a whole percentage (shared/damage.ts). */
export const GONE = 0.995;
/** Every corner is gone: the car can't be driven. */
export const totalled = (zones: readonly number[]) => zones.length > 0 && zones.every(z => z >= GONE);

const at = (v: number, yellow: number, red: number): Level => v >= GONE ? 3 : v >= red ? 2 : v >= yellow ? 1 : 0;
const least = (a: Level, b: Level): Level => a > b ? a : b;

/** The lamps a vehicle has. A battery car has no oil or engine lamp, a motorcycle no airbag or power steering, and a bicycle or a scooter only what it could have. */
export function fitted(power: Power, two: boolean): Lamp[] {
  if (power === 'none') return ['abs', 'steering', 'tyre'];
  return LAMPS.filter(k => !(power === 'ev' && (k === 'engine' || k === 'oil')) && !(two && (k === 'airbag' || k === 'steering')));
}

export function levels(d: Harm, on: readonly Lamp[], stalled = false): Lamps {
  const [fl, fr] = d.zones, front = (fl + fr) / 2, worst = Math.max(...d.zones), all = totalled(d.zones), mean = d.zones.reduce((a, b) => a + b, 0) / d.zones.length;
  /** For the whole car: never blinks before every corner is gone. */
  const whole = (yellow: number, red: number): Level => all ? 3 : Math.min(2, at(mean, yellow, red)) as Level;
  const every: Record<Lamp, Level> = {
    engine: at(front, 0.2, 0.5), temp: at(front, 0.35, 0.65), battery: least(at(fl, 0.4, 0.7), stalled ? 2 : 0), oil: least(at(fr, 0.5, 0.8), stalled ? 2 : 0),
    steering: at(Math.max(fl, fr), 0.3, 0.6), tyre: least(at(worst, 0.3, 0.6), d.parts.wheels.some(Boolean) ? 2 : 0),
    abs: whole(0.2, 0.55), airbag: least(whole(0.5, 0.8), d.hardest >= AIRBAG ? 2 : 0),
  };
  return Object.fromEntries(on.map(k => [k, every[k]]));
}

const SAY = ['', 'yellow', 'red', 'blinking red'];
/** The same in words, for screen readers. */
export function inWords(l: Lamps, name: (k: Lamp) => string): string {
  const lit = (Object.keys(l) as Lamp[]).filter(k => l[k]); if (!lit.length) return 'No warning lamps';
  if (lit.length === Object.keys(l).length && lit.every(k => l[k] === 3)) return 'All warning lamps blinking red. The vehicle is totalled';
  return `Warning lamps: ${lit.map(k => `${name(k)} ${SAY[l[k]!]}`).join(', ')}`;
}
// A player's progress as an account keeps it: what is in it, the check both sides make, and how two devices' saves become one.
import { clean as cleanStats, EMPTY, type Stats } from '../src/game/stats.ts';
import { FINISHES, LENGTHS, RIDE, type Coat } from './online.ts';

export interface Save {
  stats: Stats;
  /** Best time on each race, in seconds. */
  best: Record<string, number>;
  bottles: number;
  /** The tutorial is behind them. */
  taught: boolean;
  /** The vehicle chosen ('' for the first one), and the paint of each that has been painted. */
  ride: string; coats: Record<string, Coat>;
}
/** What the server answers about whoever is signed in. tag: tells this browser one account from another, and nothing else. name: null until one is chosen. */
export interface Kept { tag: string; name: string | null; save: Save; rev: number }

/** In characters of JSON. The database allows a little more. */
export const SAVE_MOST = 30_000;
const MOST = 1e12, LIST = 100, COATS = 400;
const sorted = <V>(o: Record<string, V>): Record<string, V> => Object.fromEntries(Object.entries(o).sort(([a], [b]) => (a < b ? -1 : 1)));
const entries = (o: unknown) => (o && typeof o === 'object' && !Array.isArray(o) ? Object.entries(o) : []);
const whole = (n: unknown, most: number): n is number => Number.isInteger(n) && (n as number) >= 0 && (n as number) <= most;

/** Whatever was sent or stored, checked and always in the same order, so that equal saves are equal as text. Anything odd is left out. */
export function cleanSave(raw: unknown): Save {
  const o = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>, s = cleanStats(o.stats), n = (v: number) => Math.min(v, MOST), list = (l: string[]) => l.slice(0, LIST).sort();
  const coats: Record<string, Coat> = {}; for (const [id, c] of entries(o.coats).slice(0, COATS)) { const { colour, finish } = (c ?? {}) as Partial<Coat>; if (RIDE.test(id) && (colour === -1 || whole(colour, 0xffffff)) && whole(finish, FINISHES.length - 1)) coats[id] = { colour, finish }; }
  return {
    stats: { metres: n(s.metres), seconds: n(s.seconds), topKmh: n(s.topKmh), crashes: n(s.crashes), races: n(s.races), wins: n(s.wins), podiums: n(s.podiums), versusWins: n(s.versusWins), courses: list(s.courses), unlocked: list(s.unlocked) },
    best: sorted(Object.fromEntries(entries(o.best).filter(([id, t]) => Object.hasOwn(LENGTHS, id) && typeof t === 'number' && t > 0 && t < 1e6))) as Record<string, number>,
    bottles: whole(o.bottles, MOST) ? o.bottles : 0, taught: o.taught === true, ride: typeof o.ride === 'string' && RIDE.test(o.ride) ? o.ride : '', coats: sorted(coats),
  };
}
export const NEW_SAVE: Save = cleanSave({ stats: EMPTY });
export const same = (a: Save, b: Save) => JSON.stringify(cleanSave(a)) === JSON.stringify(cleanSave(b));

/** Two saves that both went on from `base`: theirs, with what happened here since added to it. For a browser that was never signed in, base is a new save, so all it has is added. */
export function combine(mine: Save, base: Save, theirs: Save): Save {
  const m = mine.stats, b = base.stats, t = theirs.stats, add = (k: 'metres' | 'seconds' | 'crashes' | 'races' | 'wins' | 'podiums' | 'versusWins') => t[k] + Math.max(0, m[k] - b[k]), both = (x: string[], y: string[]) => [...new Set([...x, ...y])];
  // Distance only ever goes up, unless the player has reset their stats here.
  const stats: Stats = m.metres < b.metres ? m : { metres: add('metres'), seconds: add('seconds'), topKmh: Math.max(t.topKmh, m.topKmh), crashes: add('crashes'), races: add('races'), wins: add('wins'), podiums: add('podiums'), versusWins: add('versusWins'), courses: both(t.courses, m.courses), unlocked: both(t.unlocked, m.unlocked) };
  const best = { ...theirs.best }; for (const [id, s] of Object.entries(mine.best)) best[id] = Math.min(s, best[id] ?? Infinity);
  const coats = { ...theirs.coats }; for (const id of new Set([...Object.keys(mine.coats), ...Object.keys(base.coats)])) { const now = mine.coats[id], was = base.coats[id]; if (now?.colour === was?.colour && now?.finish === was?.finish) continue; if (now) coats[id] = now; else delete coats[id]; }
  return cleanSave({ stats, best, bottles: Math.max(0, theirs.bottles + mine.bottles - base.bottles), taught: theirs.taught || mine.taught, ride: mine.ride !== base.ride ? mine.ride : theirs.ride, coats });
}

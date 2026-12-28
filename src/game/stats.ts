// Driving stats and achievements, kept in this browser. Pure logic: each change returns the new stats and any achievements it has just earned.

export interface Stats {
  /** Metres driven, and seconds at the wheel (not paused, not in the garage). */
  metres: number; seconds: number;
  /** The fastest speed reached, in km/h. */
  topKmh: number;
  /** Crashes hard enough to fire the airbags. */
  crashes: number;
  /** Races finished, and how many were won or placed in the top three. */
  races: number; wins: number; podiums: number;
  /** Versus races won. */
  versusWins: number;
  /** Ids of the routes finished at least once. */
  courses: string[];
  /** Ids of the achievements earned. */
  unlocked: string[];
}

export const EMPTY: Stats = { metres: 0, seconds: 0, topKmh: 0, crashes: 0, races: 0, wins: 0, podiums: 0, versusWins: 0, courses: [], unlocked: [] };

const count = (v: unknown) => typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : 0;
const names = (v: unknown) => Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === 'string' && x.length > 0 && x.length < 40))] : [];

/** Whatever was stored, checked: a damaged or old save gives zeros rather than an error. */
export function clean(raw: unknown): Stats {
  const o = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  return { metres: count(o.metres), seconds: count(o.seconds), topKmh: count(o.topKmh), crashes: count(o.crashes), races: count(o.races), wins: count(o.wins), podiums: count(o.podiums), versusWins: count(o.versusWins), courses: names(o.courses), unlocked: names(o.unlocked) };
}

export interface Achievement { id: string; name: string; about: string; met: (s: Stats) => boolean }

export const ACHIEVEMENTS: Achievement[] = [
  { id: 'drive-1km', name: 'Out for a Drive', about: 'Drive 1 km.', met: s => s.metres >= 1_000 },
  { id: 'drive-100km', name: 'Century Run', about: 'Drive 100 km in total.', met: s => s.metres >= 100_000 },
  { id: 'drive-1000km', name: 'Island Hopper', about: 'Drive 1,000 km in total.', met: s => s.metres >= 1_000_000 },
  { id: 'hour', name: 'An Hour at the Wheel', about: 'Spend an hour driving.', met: s => s.seconds >= 3_600 },
  { id: 'speed-100', name: 'Triple Digits', about: 'Reach 100 km/h.', met: s => s.topKmh >= 100 },
  { id: 'speed-150', name: 'Flat Out', about: 'Reach 150 km/h.', met: s => s.topKmh >= 150 },
  { id: 'crash-10', name: 'Accident Prone', about: 'Crash hard enough for the airbags 10 times.', met: s => s.crashes >= 10 },
  { id: 'finish-1', name: 'Chequered Flag', about: 'Finish a race.', met: s => s.races >= 1 },
  { id: 'win-1', name: 'First Place', about: 'Win a race.', met: s => s.wins >= 1 },
  { id: 'win-3', name: 'Hat Trick', about: 'Win three races.', met: s => s.wins >= 3 },
  { id: 'podium-3', name: 'On the Podium', about: 'Finish in the top three three times.', met: s => s.podiums >= 3 },
  { id: 'versus-1', name: 'Head to Head', about: 'Win a versus race.', met: s => s.versusWins >= 1 },
  { id: 'routes-5', name: 'Five Routes', about: 'Finish five different routes.', met: s => s.courses.length >= 5 },
];

export interface Change { stats: Stats; won: Achievement[] }

/** Adds any achievement the stats now meet, and reports the ones that are new since `before`. */
function settle(before: Stats, next: Stats): Change {
  const ids = ACHIEVEMENTS.filter(a => a.met(next)).map(a => a.id), unlocked = [...new Set([...next.unlocked, ...ids])], stats = { ...next, unlocked };
  return { stats, won: ACHIEVEMENTS.filter(a => unlocked.includes(a.id) && !before.unlocked.includes(a.id)) };
}

/** Distance and time as they are driven, and the top speed. Ignores a jump too big to be driving (a respawn). */
export function drive(s: Stats, metres: number, seconds: number, kmh: number): Change {
  const m = Math.max(0, Math.min(metres, 2)), t = Math.max(0, Math.min(seconds, 0.5)), top = Math.max(s.topKmh, Number.isFinite(kmh) ? kmh : 0);
  return settle(s, { ...s, metres: s.metres + m, seconds: s.seconds + t, topKmh: top });
}

/** A race that has ended, placed `place` out of the cars in it. */
export function finish(s: Stats, place: number, course: string, versus: boolean): Change {
  const won = place === 1, next = { ...s, races: s.races + 1, wins: s.wins + (won ? 1 : 0), podiums: s.podiums + (place >= 1 && place <= 3 ? 1 : 0), versusWins: s.versusWins + (versus && won ? 1 : 0), courses: s.courses.includes(course) ? s.courses : [...s.courses, course] };
  return settle(s, next);
}

/** A hard crash: one that fires the airbags. */
export function crash(s: Stats): Change { return settle(s, { ...s, crashes: s.crashes + 1 }); }

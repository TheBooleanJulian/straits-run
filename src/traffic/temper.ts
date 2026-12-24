// How traffic reacts to the player: a driver who is cut up, held up, sat on in the fast lane or hit shows it the way Singapore drivers
// do, with a flash of the high beams or the horn, from a polite double tap to leaning on it. Each driver has a temper that rises with
// what the player does and cools with time, and a pause between outbursts. Pure logic, so it can be tested without a road.

/** What one driver sees of the player this tick. ahead: metres from the driver's nose to the player's tail along its way (negative when
 * the player is behind); across: metres sideways, right positive; mine and theirs: speeds along the driver's way (m/s); lane: the driver's
 * lane (0 is the fast lane by the median). hit: the player has just hit this driver. */
export interface Seen { ahead: number; across: number; mine: number; theirs: number; lane: number; night: boolean; hit: boolean }
/** A driver's mood: temper rises and cools; cool is seconds before it will react again; the timers say how long something has gone on. */
export interface Temper { temper: number; cool: number; inFront: boolean; heldFor: number; hogFor: number; flashed: number }
export const calm = (): Temper => ({ temper: 0, cool: 0, inFront: false, heldFor: 0, hogFor: 0, flashed: 0 });

/** What the driver does: a horn pattern (seconds on, off, on...), a high-beam flash pattern, and how hard. */
export interface Outburst { horn?: number[]; flash?: number[]; level: number; why: string }
/** Horn patterns, from polite to furious. */
export const HONK = {
  tap2: [0.08, 0.09, 0.08], // a gentle double tap: "hello, I'm here"
  tap: [0.28], // one firm press
  double: [0.22, 0.12, 0.3], // two firm ones: "come on"
  long: [1.2], // a long blast
  lean: [2.8], // leaning on it
};
export const FLASH = { once: [0.25], twice: [0.18, 0.16, 0.18], many: [0.15, 0.12, 0.15, 0.12, 0.15, 0.12, 0.3] };

const LANE = 1.8;

/**
 * One tick (dt seconds) of a driver's reaction. eager: how pushy the driver is (about 0.85 to 1.2; taxis are pushier).
 * rnd: a random number source. Returns what it does, if anything.
 */
export function react(m: Temper, s: Seen, dt: number, eager: number, rnd: () => number): Outburst | null {
  const inFront = Math.abs(s.across) < LANE && s.ahead > -1 && s.ahead < 45, closing = s.mine - s.theirs, ttc = closing > 0.5 ? Math.max(0, s.ahead) / closing : 99;
  // Cut up: the player has just moved in ahead, close, and the driver has to brake for it.
  if (inFront && !m.inFront && s.ahead < 16 && s.mine > 6) m.temper += (Math.max(0, (16 - s.ahead) / 16) * 1.3 + (ttc < 1.2 ? 1.1 : ttc < 2.5 ? 0.4 : 0)) * eager;
  // Braked on hard, close ahead.
  if (inFront && s.ahead < 18 && ttc < 1.1 && s.mine > 5) m.temper += 2.2 * dt * eager;
  // Held up: the player sits still in front with the way clear (after four seconds of it).
  m.heldFor = inFront && s.ahead < 14 && s.theirs < 1 && s.mine < 1 ? m.heldFor + dt : 0; if (m.heldFor > 4) m.temper += 0.45 * dt * eager;
  // Sat on in the fast lane: the player dawdles ahead in lane 0. Here drivers flash their lights first.
  m.hogFor = s.lane === 0 && inFront && s.ahead < 35 && s.theirs > 3 && s.theirs < 22 && s.mine >= s.theirs - 1 ? m.hogFor + dt : Math.max(0, m.hogFor - dt * 2);
  m.inFront = inFront;
  if (s.hit) m.temper += 3.2;
  m.temper = Math.max(0, m.temper - 0.16 * dt); m.cool = Math.max(0, m.cool - dt);
  if (m.cool > 0) return null;
  const done = (o: Outburst, rest: number) => { m.cool = rest + rnd() * 3; m.temper *= 0.35; return o; };
  if (m.temper >= 3) return done({ horn: rnd() < 0.5 ? HONK.lean : [2 + rnd() * 1.5], flash: FLASH.many, level: 1, why: s.hit ? 'hit' : 'furious' }, 6);
  if (m.temper >= 1.8) return done({ horn: rnd() < 0.6 ? HONK.long : [0.9 + rnd() * 0.6], flash: s.night ? FLASH.twice : undefined, level: 0.95, why: 'angry' }, 5);
  if (m.temper >= 1) return done({ horn: rnd() < 0.5 ? HONK.double : HONK.tap, level: 0.85, why: 'annoyed' }, 4);
  if (m.temper >= 0.5) return done(s.night && rnd() < 0.5 ? { flash: FLASH.twice, level: 0.6, why: 'polite' } : { horn: HONK.tap2, level: 0.6, why: 'polite' }, 4);
  if (m.hogFor > 3 && m.flashed < 2) { m.flashed++; m.hogFor = 0; m.cool = 5; return { flash: m.flashed > 1 ? FLASH.many : FLASH.twice, horn: m.flashed > 1 && eager > 1.02 ? HONK.tap2 : undefined, level: 0.7, why: 'fast lane' }; }
  if (!inFront) m.flashed = Math.max(0, m.flashed - dt * 0.05);
  return null;
}

/** Whether a pattern (seconds on, off, on...) is on t seconds after it started. */
export function isOn(pattern: number[], t: number): boolean { if (t < 0) return false; for (let k = 0; k < pattern.length; k++) { if (t < pattern[k]) return k % 2 === 0; t -= pattern[k]; } return false; }

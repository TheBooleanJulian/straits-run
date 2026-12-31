/**
 * The glue between the pure rules (score.ts, items.ts) and the game loop. It holds one drive's state
 * and returns new state on every change, so the rules themselves stay in their modules.
 * For now the only powerup is refillable nitro. Items (shells, oil, shields) are planned, not built.
 */
import { addEvent, endCombo, newScore, type ComboEnd, type ScoreEvent, type ScoreState } from './score.ts';
import { NITRO_BOOST, NITRO_HOLD } from './items.ts';

/** Nitro added by opening one loot box. */
export const BOX_REFILL = 40;

export interface Gamify {
  readonly score: ScoreState;
  /** Loot boxes earned and not yet opened. */
  readonly boxesHeld: number;
  /** A timed nitro burst runs until this time (ms on the game clock), or null when idle. */
  readonly nitroUntil: number | null;
  /** The boost button or key is held down and nitro is still draining. */
  readonly hold: boolean;
  /** The last thing the player did that the HUD should say, and when it stops showing. */
  readonly note: string;
  readonly noteUntil: number;
}

/** The time played, in ms: it stands still while the game is paused, so a pause uses up nothing. */
export class GameClock { now = 0; step(dt: number, paused: boolean) { if (!paused) this.now += dt * 1000; } }

export const newGamify = (): Gamify => ({ score: newScore(), boxesHeld: 0, nitroUntil: null, hold: false, note: '', noteUntil: 0 });

const withNote = (g: Gamify, note: string, now: number): Gamify => ({ ...g, note, noteUntil: now + 2200 });

/** Applies a scoring event: the score, nitro and any new loot boxes. */
export function scoreEvent(g: Gamify, e: ScoreEvent): Gamify {
  const r = addEvent(g.score, e);
  return { ...g, score: r.state, boxesHeld: g.boxesHeld + r.boxes };
}

/** Ends the open drift combo; a clean end banks its points and any boxes they earn. */
export function endDrift(g: Gamify, reason: ComboEnd): Gamify {
  const r = endCombo(g.score, reason);
  return { ...g, score: r.state, boxesHeld: g.boxesHeld + r.boxes };
}

/** Opens one loot box. The only reward for now is a nitro refill. */
export function openBox(g: Gamify, now: number): Gamify {
  if (g.boxesHeld <= 0) return withNote(g, 'No loot box yet. Build your score.', now);
  const nitro = g.score.nitro.add(BOX_REFILL);
  return withNote({ ...g, score: { ...g.score, nitro }, boxesHeld: g.boxesHeld - 1 }, 'Nitro refilled.', now);
}

/** Spends part of the nitro meter for a short boost. Refused when nitro is empty or a boost is already running. */
export function useNitro(g: Gamify, now: number): Gamify {
  if (g.hold || (g.nitroUntil !== null && now < g.nitroUntil)) return g;
  const cost = g.score.nitro.level * NITRO_BOOST.cost;
  if (cost <= 0) return withNote(g, 'No nitro yet. Drive clean to fill it.', now);
  const spent = g.score.nitro.spend(cost);
  if (!spent.ok) return g;
  return { ...g, score: { ...g.score, nitro: spent.meter }, nitroUntil: now + NITRO_BOOST.duration };
}

/** Hold-to-boost: while held and allowed, drains the nitro meter by the time elapsed and boosts; releasing stops at once. */
export function holdNitro(g: Gamify, now: number, dt: number, held: boolean, allowed = true): Gamify {
  if (!held || !allowed) return g.hold ? { ...g, hold: false } : g;
  const level = g.score.nitro.level;
  if (level <= 0) return withNote(g.hold ? { ...g, hold: false } : g, 'No nitro yet. Drive clean to fill it.', now);
  const drain = Math.min(level, NITRO_HOLD.drainPerSecond * Math.max(0, dt));
  const spent = g.score.nitro.spend(drain);
  const left = spent.ok ? spent.meter.level : level;
  return { ...g, hold: left > 0, score: { ...g.score, nitro: spent.ok ? spent.meter : g.score.nitro } };
}

/** Can a boost start now? Not before the engine runs, on the roof or side, or in a totalled car. */
export const mayBoost = (c: { starting: boolean; upright: boolean; gone: boolean }) => !c.starting && c.upright && !c.gone;

/** Ends a boost at once, as when the car is put back on the road. What it cost stays spent. */
export const stopBoost = (g: Gamify): Gamify => (g.nitroUntil === null && !g.hold ? g : { ...g, nitroUntil: null, hold: false });

/** Drops a boost that has run out. Call every frame. */
export function tick(g: Gamify, now: number): Gamify {
  let out = g;
  if (g.nitroUntil !== null && now >= g.nitroUntil) out = { ...out, nitroUntil: null };
  if (out.hold && out.score.nitro.level <= 0) out = { ...out, hold: false };
  return out;
}

/** The speed multiplier right now: 1 when no boost is running. */
export function speedFactor(g: Gamify, now: number): number {
  return g.hold || (g.nitroUntil !== null && now < g.nitroUntil) ? NITRO_HOLD.factor : 1;
}

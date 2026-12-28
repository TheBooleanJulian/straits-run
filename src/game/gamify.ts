/**
 * The glue between the pure rules (score.ts, items.ts) and the game loop. It holds one drive's state
 * and returns new state on every change, so the rules themselves stay in their modules.
 * Local to this player for now: items and nitro are not yet synced in shared races.
 */
import { addEvent, endCombo, newScore, type ComboEnd, type ScoreEvent, type ScoreState } from './score.ts';
import { NITRO_BOOST, NO_ITEMS, boostFactor, holdItem, rollItem, tickEffects, useItem, type ItemId, type ItemState } from './items.ts';

export interface Gamify {
  readonly score: ScoreState;
  readonly items: ItemState;
  /** Loot boxes earned and not yet opened. */
  readonly boxesHeld: number;
  /** Nitro boost runs until this time (ms on the race clock), or null when idle. */
  readonly nitroUntil: number | null;
  /** The last thing the player did that the HUD should say, and when it stops showing. */
  readonly note: string;
  readonly noteUntil: number;
}

export const newGamify = (): Gamify => ({ score: newScore(), items: NO_ITEMS, boxesHeld: 0, nitroUntil: null, note: '', noteUntil: 0 });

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

/** Opens one loot box: rolls an item into the hold slot. Refused when a box is not held or an item already is. */
export function openBox(g: Gamify, random: () => number, now: number): Gamify {
  if (g.boxesHeld <= 0) return withNote(g, 'No loot box yet. Build your score.', now);
  if (g.items.held) return withNote(g, 'Use your item first.', now);
  const next = holdItem(g.items, rollItem(random));
  if (!next) return g;
  return withNote({ ...g, items: next, boxesHeld: g.boxesHeld - 1 }, `Got ${next.held}.`, now);
}

/** Spends part of the nitro meter for a short boost. Refused when idle nitro is empty or already running. */
export function useNitro(g: Gamify, now: number): Gamify {
  if (g.nitroUntil !== null && now < g.nitroUntil) return g;
  const cost = g.score.nitro.level * NITRO_BOOST.cost;
  if (cost <= 0) return withNote(g, 'No nitro yet. Drive clean to fill it.', now);
  const spent = g.score.nitro.spend(cost);
  if (!spent.ok) return g;
  return { ...g, score: { ...g.score, nitro: spent.meter }, nitroUntil: now + NITRO_BOOST.duration };
}

/** Uses the held item. Only the boost acts on the player's own car for now; the others say so. */
export function useHeld(g: Gamify, now: number): Gamify {
  const r = useItem(g.items, now);
  if (!r) return withNote(g, 'No item held.', now);
  if (r.effect.item !== 'boost') return withNote(g, 'Shells, oil and shields come in the next update.', now);
  return withNote({ ...g, items: r.state }, 'Boost!', now);
}

/** Drops effects that have run out. Call every frame. */
export function tick(g: Gamify, now: number): Gamify {
  const items = tickEffects(g.items, now);
  const nitroUntil = g.nitroUntil !== null && now < g.nitroUntil ? g.nitroUntil : null;
  return items === g.items && nitroUntil === g.nitroUntil ? g : { ...g, items, nitroUntil };
}

/** The speed multiplier right now: nitro and a boost item both push the car forward. */
export function speedFactor(g: Gamify, now: number): number {
  const nitro = g.nitroUntil !== null && now < g.nitroUntil ? NITRO_BOOST.factor : 1;
  return Math.max(nitro, boostFactor(g.items, now));
}

/** The item name for the HUD, or an empty string. */
export const heldName = (g: Gamify): string => (g.items.held ? (g.items.held as ItemId) : '');

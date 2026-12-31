// Race items: one table of item data and the pure rules for holding, using and being hit by them.
// No DOM, three.js or rapier here, so course item boxes, loot boxes and the tests all read the same rules.
//
// Multiplayer: every function is deterministic given its inputs. `now` is a race-clock time in milliseconds
// and all randomness is passed in as `random`, so the server and every client compute the same result from
// the same inputs, and no item state has to be trusted from a client.

/** The items a box can give. */
export const ITEM_IDS = ['shell', 'oil', 'boost', 'shield'] as const;
export type ItemId = (typeof ITEM_IDS)[number];

/** Named numbers behind the table. */
export const SHELL = { range: 160, homing: true, spinout: 1800 } as const;
export const OIL = { duration: 4000, range: 3.2, grip: 0.35 } as const;
export const BOOST = { duration: 2500, factor: 1.35 } as const;
export const SHIELD = { blocks: 1 } as const;

/** A short boost paid for with nitro, not bottles. The nitro meter itself lives in score.ts. */
export const NITRO_BOOST = { cost: 0.5, duration: 2000, factor: 1.3 } as const;
/** Hold-to-boost: charge drained each second while held (a full 100 lasts four seconds), at the same speed factor. */
export const NITRO_HOLD = { drainPerSecond: (NITRO_BOOST.cost * 100) / (NITRO_BOOST.duration / 1000), factor: NITRO_BOOST.factor } as const;

export interface Item {
  id: ItemId;
  name: string;
  /** How the item acts when used. */
  kind: 'projectile' | 'slick' | 'speed' | 'block';
  /** How long the effect lasts once used (ms). Zero for a shell in flight and for a shield, which lasts until it takes a hit. */
  duration: number;
  /** Reach in metres: how far a shell travels, or the radius of the oil slick. Zero where distance does not apply. */
  range: number;
  /** Effect strength: spin-out time on hit (shell, ms), grip multiplier on the slick (oil), speed multiplier (boost) or hits absorbed (shield). */
  effect: number;
  /** Relative chance of rolling this item. Weights sum to 100. */
  weight: number;
  /** Shell only: whether it homes on the car ahead. */
  homing?: boolean;
}

/** The only item table: loot boxes and course item boxes both roll from it. */
export const ITEMS: Record<ItemId, Item> = {
  shell: { id: 'shell', name: 'Shell', kind: 'projectile', duration: 0, range: SHELL.range, effect: SHELL.spinout, weight: 30, homing: SHELL.homing },
  oil: { id: 'oil', name: 'Oil', kind: 'slick', duration: OIL.duration, range: OIL.range, effect: OIL.grip, weight: 25 },
  boost: { id: 'boost', name: 'Boost', kind: 'speed', duration: BOOST.duration, range: 0, effect: BOOST.factor, weight: 25 },
  shield: { id: 'shield', name: 'Shield', kind: 'block', duration: 0, range: 0, effect: SHIELD.blocks, weight: 20 },
};

/** What a driver is carrying and what is affecting them. Timestamps are race-clock ms, or null when inactive. */
export interface ItemState {
  /** The one item being held, if any. */
  held: ItemId | null;
  /** When the active boost ends. */
  boostUntil: number | null;
  /** When the active oil slick on this car ends. */
  oilUntil: number | null;
  /** Whether a shield is up. It blocks the next hit, whenever it lands. */
  shield: boolean;
}

export const NO_ITEMS: ItemState = { held: null, boostUntil: null, oilUntil: null, shield: false };

/** What using an item does. `until` is when a timed effect ends, or null for a shell in flight and for a shield. */
export interface Effect {
  item: ItemId;
  kind: Item['kind'];
  until: number | null;
  duration: number;
  range: number;
  effect: number;
  homing: boolean;
}

/** The outcome of a hit: whether it landed, and the state after it (a shield is consumed when one is up). */
export interface HitResult { landed: boolean; state: ItemState }

/** Roll one item from the table by weight. `random` returns a number in [0, 1), like Math.random. */
export function rollItem(random: () => number): ItemId {
  const total = ITEM_IDS.reduce((sum, id) => sum + ITEMS[id].weight, 0);
  let pick = random() * total;
  for (const id of ITEM_IDS) {
    pick -= ITEMS[id].weight;
    if (pick < 0) return id;
  }
  return ITEM_IDS[ITEM_IDS.length - 1];
}

/** Hold an item. Refuses (returns null) when one is already held: at most one item at a time. */
export function holdItem(state: ItemState, item: ItemId): ItemState | null {
  if (state.held !== null) return null;
  return { ...state, held: item };
}

/**
 * Use the held item at race time `now`. Returns the effect to spawn and the new state, or null when nothing is held
 * (in which case the caller keeps its state). A boost or slick replaces any boost or slick already running.
 */
export function useItem(state: ItemState, now: number): { effect: Effect; state: ItemState } | null {
  const id = state.held;
  if (id === null) return null;
  const item = ITEMS[id];
  const timed = item.duration > 0 ? now + item.duration : null;
  const next: ItemState = { ...state, held: null };
  if (id === 'boost') next.boostUntil = timed;
  if (id === 'oil') next.oilUntil = timed;
  if (id === 'shield') next.shield = true;
  const effect: Effect = { item: id, kind: item.kind, until: timed, duration: item.duration, range: item.range, effect: item.effect, homing: item.homing === true };
  return { effect, state: next };
}

/** Apply a hit at race time `now`. A shield absorbs it and is used up; otherwise the hit lands. */
export function applyHit(state: ItemState, _now: number): HitResult {
  if (state.shield) return { landed: false, state: { ...state, shield: false } };
  return { landed: true, state };
}

/** Speed multiplier at race time `now`: exactly 1 when not boosting, the boost multiplier while active. */
export function boostFactor(state: ItemState, now: number): number {
  return state.boostUntil !== null && now < state.boostUntil ? ITEMS.boost.effect : 1;
}

/** Expire timed effects at race time `now`. Held items and shields do not expire on a clock. */
export function tickEffects(state: ItemState, now: number): ItemState {
  const boost = state.boostUntil !== null && now >= state.boostUntil ? null : state.boostUntil;
  const oil = state.oilUntil !== null && now >= state.oilUntil ? null : state.oilUntil;
  if (boost === state.boostUntil && oil === state.oilUntil) return state;
  return { ...state, boostUntil: boost, oilUntil: oil };
}

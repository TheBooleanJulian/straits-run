// Drive score rules, pure and free of DOM, three.js, rapier, bottles or leaderboard code.
// The game loop detects events and calls these functions; the score never leaves this module's state.

export const POINTS = {
  /** A race finished without a crash. */
  cleanRaceFinish: 500,
  /** Per second riding in a slipstream. */
  slipstreamPerSecond: 10,
  /** Per km/h of new top speed over the previous best. */
  maxSpeedPerKmh: 2,
  /** Passing another car closely without contact. */
  nearMiss: 50,
} as const;

export const NITRO_MAX = 100;

/** Nitro refilled by each scoring event. Drift nitro is paid when a combo banks. */
export const NITRO_GAIN = {
  cleanRaceFinish: 50,
  slipstreamPerSecond: 2,
  maxSpeedPerKmh: 0.5,
  nearMiss: 10,
  driftPerPoint: 0.25,
} as const;

export interface Tier {
  /** 1-based tier number. */
  readonly tier: number;
  /** Score at which the tier is reached. */
  readonly at: number;
  /** Loot boxes granted when the tier is first reached. */
  readonly boxes: number;
}

/** Score tiers and the loot boxes each one grants, once per drive. */
export const TIERS: readonly Tier[] = [
  { tier: 1, at: 500, boxes: 1 },
  { tier: 2, at: 1_500, boxes: 2 },
  { tier: 3, at: 3_000, boxes: 3 },
  { tier: 4, at: 6_000, boxes: 4 },
  { tier: 5, at: 10_000, boxes: 5 },
];

export interface NitroSpend {
  readonly meter: NitroMeter;
  /** True when there was enough charge and it was spent. */
  readonly ok: boolean;
}

/** Immutable nitro meter, always kept between 0 and NITRO_MAX. */
export interface NitroMeter {
  readonly level: number;
  /** Adds charge, capped at NITRO_MAX. Negative or non-finite amounts do nothing. */
  add(amount: number): NitroMeter;
  /** Spends charge if there is enough; otherwise the meter is unchanged and ok is false. */
  spend(amount: number): NitroSpend;
}

const clampNitro = (n: number) => (Number.isFinite(n) ? Math.min(NITRO_MAX, Math.max(0, n)) : 0);
const gain = (n: number) => (Number.isFinite(n) && n > 0 ? n : 0);

function makeNitro(level: number): NitroMeter {
  return {
    level,
    add(amount) { return makeNitro(clampNitro(level + gain(amount))); },
    spend(amount) {
      if (!Number.isFinite(amount) || amount < 0 || level < amount) return { meter: makeNitro(level), ok: false };
      return { meter: makeNitro(clampNitro(level - amount)), ok: true };
    },
  };
}

/** A new nitro meter, empty unless a starting level is given (clamped to 0..NITRO_MAX). */
export function newNitro(level = 0): NitroMeter { return makeNitro(clampNitro(level)); }

export type ScoreEvent =
  | { readonly kind: 'race-finish'; readonly clean: boolean }
  | { readonly kind: 'slipstream'; readonly seconds: number }
  | { readonly kind: 'max-speed'; readonly kmh: number }
  | { readonly kind: 'near-miss' }
  | { readonly kind: 'drift'; readonly points: number };

/** Why a drift combo ended. Only 'clean' banks the combo; the rest lose it. */
export type ComboEnd = 'clean' | 'crash' | 'stop' | 'wall';

export interface ScoreState {
  /** Banked score. Pending drift points are not included until the combo banks. */
  readonly score: number;
  /** Highest tier reached so far, 0 before the first tier. */
  readonly tier: number;
  /** Unbanked drift points in the open combo. */
  readonly combo: number;
  /** Fastest speed seen so far, in km/h. */
  readonly topKmh: number;
  readonly nitro: NitroMeter;
  /** Total loot boxes earned this drive. */
  readonly boxes: number;
}

export interface ScoreResult {
  readonly state: ScoreState;
  /** Loot boxes earned by this call (0 unless a new tier was reached). */
  readonly boxes: number;
}

export function newScore(): ScoreState {
  return { score: 0, tier: 0, combo: 0, topKmh: 0, nitro: newNitro(), boxes: 0 };
}

function claimTiers(score: number, reached: number): { tier: number; boxes: number } {
  let tier = reached, boxes = 0;
  for (const t of TIERS) if (t.tier > reached && score >= t.at) { tier = t.tier; boxes += t.boxes; }
  return { tier, boxes };
}

function bank(state: ScoreState, points: number, nitro: number): ScoreResult {
  const score = state.score + points;
  const { tier, boxes } = claimTiers(score, state.tier);
  return {
    state: { ...state, score, tier, nitro: state.nitro.add(nitro), boxes: state.boxes + boxes },
    boxes,
  };
}

/** Applies one scoring event, returning the new state and any loot boxes earned. Never mutates state. */
export function addEvent(state: ScoreState, event: ScoreEvent): ScoreResult {
  switch (event.kind) {
    case 'race-finish':
      return event.clean
        ? bank(state, POINTS.cleanRaceFinish, NITRO_GAIN.cleanRaceFinish)
        : { state, boxes: 0 };
    case 'slipstream': {
      const seconds = gain(event.seconds);
      return seconds > 0
        ? bank(state, seconds * POINTS.slipstreamPerSecond, seconds * NITRO_GAIN.slipstreamPerSecond)
        : { state, boxes: 0 };
    }
    case 'max-speed': {
      const kmh = Number.isFinite(event.kmh) ? event.kmh : 0;
      if (kmh <= state.topKmh) return { state, boxes: 0 };
      const delta = kmh - state.topKmh;
      const r = bank(state, delta * POINTS.maxSpeedPerKmh, delta * NITRO_GAIN.maxSpeedPerKmh);
      return { state: { ...r.state, topKmh: kmh }, boxes: r.boxes };
    }
    case 'near-miss':
      return bank(state, POINTS.nearMiss, NITRO_GAIN.nearMiss);
    case 'drift': {
      const points = gain(event.points);
      return points > 0
        ? { state: { ...state, combo: state.combo + points }, boxes: 0 }
        : { state, boxes: 0 };
    }
  }
}

/**
 * Ends the open drift combo. A 'clean' end banks the pending points (and refills nitro);
 * 'crash', 'stop' and 'wall' lose the pending points. Returns any boxes earned by banking.
 */
export function endCombo(state: ScoreState, reason: ComboEnd): ScoreResult {
  if (state.combo <= 0) return { state, boxes: 0 };
  if (reason !== 'clean') return { state: { ...state, combo: 0 }, boxes: 0 };
  const points = state.combo;
  const r = bank({ ...state, combo: 0 }, points, points * NITRO_GAIN.driftPerPoint);
  return r;
}

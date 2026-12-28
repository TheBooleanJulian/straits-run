// Garage upgrades, paid for in bottles. Pure rules only: no storage, no DOM.
// Upgrades change driving stats only. They never change scores or leaderboard times.
// The balance is a plain number here so this module stays pure; the caller reads and
// spends it through the bottles balance API (src/game/bottles.ts) and passes the result back.

export type UpgradeId = 'nitro-capacity' | 'slipstream-range' | 'box-luck' | 'top-speed-trim';

export interface Upgrade {
  id: UpgradeId;
  /** Name shown on the garage card. */
  name: string;
  /** One plain sentence for the garage card. */
  about: string;
  /** Most levels that can be owned. */
  max: number;
  /** Price in bottles for each level, starting at level 1. */
  prices: readonly number[];
  /** Stat added per owned level, in the stat's own unit. */
  step: number;
  /** Unit shown after the effect, for display. */
  unit: string;
}

// All tuning lives here: prices, per-level modifiers and level caps.
// One race pays 100 bottles for finishing plus 40 for each rival beaten
// (six-car field: 100 last, 220 mid-pack, 300 for the win), so the first
// level of every upgrade is one to two good races away.
export const UPGRADES: readonly Upgrade[] = [
  { id: 'nitro-capacity', name: 'Longer Nitro', about: 'Each level adds half a second to the nitro bar.', max: 3, prices: [300, 800, 1800], step: 0.5, unit: 's' },
  { id: 'slipstream-range', name: 'Slipstream Reach', about: 'Each level lets slipstream build from 3 metres further back.', max: 3, prices: [250, 700, 1600], step: 3, unit: 'm' },
  { id: 'box-luck', name: 'Box Luck', about: 'Each level adds a 10% better chance of a strong item from a box.', max: 3, prices: [350, 900, 2000], step: 0.1, unit: 'odds' },
  { id: 'top-speed-trim', name: 'Top-Speed Trim', about: 'Each level raises top speed by 5 km/h.', max: 3, prices: [400, 1000, 2200], step: 5, unit: 'km/h' },
];

const BY_ID = new Map<string, Upgrade>(UPGRADES.map(u => [u.id, u]));

export function getUpgrade(id: string): Upgrade | undefined {
  return BY_ID.get(id);
}

/** Levels owned per upgrade. A save is just this plain object; missing or bad entries count as 0. */
export type UpgradeState = Readonly<Partial<Record<UpgradeId, number>>>;

/** Level owned of an upgrade: 0 when unowned, clamped between 0 and its max. */
export function owned(state: UpgradeState, id: UpgradeId): number {
  const u = getUpgrade(id);
  if (!u) return 0;
  const raw = state[id];
  const level = typeof raw === 'number' && Number.isFinite(raw) ? Math.floor(raw) : 0;
  return Math.max(0, Math.min(u.max, level));
}

/** Bottles needed for the next level, or null when the upgrade is unknown or already at max. */
export function priceOf(state: UpgradeState, id: UpgradeId): number | null {
  const u = getUpgrade(id);
  if (!u) return null;
  const level = owned(state, id);
  return level >= u.max ? null : u.prices[level];
}

/** Null when the next level can be bought, otherwise why not. */
export function canBuy(state: UpgradeState, id: UpgradeId, balance: number): string | null {
  const u = getUpgrade(id);
  if (!u) return 'unknown upgrade';
  const level = owned(state, id);
  if (level >= u.max) return 'max level reached';
  const price = u.prices[level];
  if (!(balance >= price)) return 'not enough bottles';
  return null;
}

export type BuyResult =
  | { ok: true; state: UpgradeState; balance: number }
  | { ok: false; reason: string };

/** Buys one level if allowed. Never throws: a refusal returns the reason and leaves the balance as it was. */
export function buy(state: UpgradeState, id: UpgradeId, balance: number): BuyResult {
  const reason = canBuy(state, id, balance);
  if (reason) return { ok: false, reason };
  const price = priceOf(state, id)!;
  return { ok: true, state: { ...state, [id]: owned(state, id) + 1 }, balance: balance - price };
}

/** The modifier the current level adds to its stat: 0 when unowned, rising by one step per level. */
export function effectOf(state: UpgradeState, id: UpgradeId): number {
  const u = getUpgrade(id);
  return u ? owned(state, id) * u.step : 0;
}

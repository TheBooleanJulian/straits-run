// Shared damage: the four corners of a player's car (front left, front right, rear left, rear right), sent so other players see the dents.
// Pure, so the game and the server use the same rules. The driver's own page works out the damage (world: vehicle/damage.ts);
// the server can only check the shape of what it is told, not the physics behind it.

/** Each corner as a whole percentage, 0 (as new) to 100 (wrecked). */
export type Corners = [number, number, number, number];

/** A player's damage as sent: gen counts repairs, so a clean car after a repair is not mistaken for damage going backwards. */
export interface Shown { gen: number; corners: Corners }

export const toCorners = (zones: readonly number[]): Corners => {
  const c = [0, 1, 2, 3].map(i => Math.max(0, Math.min(100, Math.round((zones[i] ?? 0) * 100))));
  return [c[0], c[1], c[2], c[3]];
};

/** Why a report is refused, or null if it is fine. prev is the last accepted report, or null for the first. */
export function refuse(prev: Shown | null, next: Shown): string | null {
  if (!Number.isSafeInteger(next.gen) || next.gen < 0) return 'gen';
  if (next.corners.some(v => !Number.isSafeInteger(v) || v < 0 || v > 100)) return 'corner';
  if (!prev) return null;
  if (next.gen === prev.gen) return next.corners.some((v, i) => v < prev.corners[i]) ? 'backwards' : null;
  // A new generation is a repair: one step on, and the car starts clean.
  if (next.gen !== prev.gen + 1) return 'gen';
  return next.corners.every(v => v === 0) ? null : 'repair';
}

/** How much a car shows, as a number between 0 and 1: the mean of its corners. */
export const shownTotal = (c: Corners) => (c[0] + c[1] + c[2] + c[3]) / 400;

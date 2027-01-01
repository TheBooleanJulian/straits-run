import type { Check } from '@thebooleanjulian/world/game/checks.ts';
/** Boost shove: hard to judge from a test, needs a foot on the boost. */
export const CHECKS: Check[] = [
  { id: 'shove-tpe', at: ['TPE-E', 3000], look: 'Boost traffic on the TPE: a boosted hit should shove cars, vans, lorries and buses off their path, roll or spin them with dents and sparks, and afterwards they drive on or stay where they stopped.' },
];

import type { Check } from '@thebooleanjulian/world/game/checks.ts';
/** Release 0.7.0: horns, high beams and the roadside. */
export const CHECKS: Check[] = [
  { id: 'horn-fast-lane', at: ['PIE-W', 24000], look: 'Drive slowly in the fast lane (far right): the car behind should flash its lights, then honk. Hold H behind a slow car: it should move over one lane.' },
  { id: 'horn-pass', at: ['AYE-E', 17500], look: 'Listen with headphones as traffic passes: does each car come from the right side, fade with distance and drop in pitch as it goes by?' },
];

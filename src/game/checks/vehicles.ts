import type { Check } from '@thebooleanjulian/world/game/checks.ts';
/** Release 0.10.0: rounder vehicles, a horn for each make and the indicator's tick. */
export const CHECKS: Check[] = [
  { id: 'makes-horns', at: ['PIE-W', 21000], look: 'Hold up traffic for a while: can you tell different makes apart by their horns? Press Q or E: is the tick loud enough, and not annoying?' },
];

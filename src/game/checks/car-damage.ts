import type { Check } from '@thebooleanjulian/world/game/checks.ts';
/** Car damage: the numbers are tested, but the dents and how the car drives afterwards need a person. */
export const CHECKS: Check[] = [
  { id: 'damage-wall', at: ['KPE-S', 4600], look: 'Drive into the glowing screen at the end of KPE exit 6 at about 40 km/h: the front should dent, the damage plate show, and the car pull less. Pause and Repair puts it right.' },
  { id: 'damage-scrape', at: ['TPE-E', 9000], look: 'Scrape along the barrier: the side should dent a little at a time, and a hard knock on one front corner should pull the car that way.' },
];

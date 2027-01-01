import type { Check } from '@thebooleanjulian/world/game/checks.ts';
/** New road users: they look right in tests, but how they look and move needs a person. */
export const CHECKS: Check[] = [
  { id: 'riders-streets', at: ['LBR-E', 1500], look: 'No bicycles, e-scooters or scooters on Lornie Highway; then take an exit: on the streets they ride at the kerb side, with cars slowing and going round them.' },
  { id: 'motos-jam', at: ['CTE-S', 8800], look: 'Motorcycles in the morning peak: weaving within their lane, squeezing between lanes in a jam, and leaning into bends.' },
  { id: 'trailers-bend', at: ['PIE-W', 21200], look: 'Prime movers with 20 and 40 foot containers: the trailer should swing in behind the cab on bends and slip roads.' },
  { id: 'taxis-lbr', at: ['LBR-W', 1500], look: 'Taxis in fleet colours with a TAXI sign, green when free and red when hired. On this road they sometimes stop at the kerb with hazard lights.' },
];

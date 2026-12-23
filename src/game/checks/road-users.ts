import type { Check } from '../checks.ts';
/** New road users: they look right in tests, but how they look and move needs a person. */
export const CHECKS: Check[] = [
  { id: 'riders-lbr', at: ['LBR-E', 1500], look: 'Bicycles and e-scooters on Lornie Highway and Braddell Road: riding at the kerb side, cars slowing and going round them.' },
  { id: 'riders-junction', at: ['BKE-N', 1900], look: 'At the street junction off BKE northbound exit 2, riders on the links across: do they give way to each other where links cross?' },
  { id: 'motos-jam', at: ['CTE-S', 8800], look: 'Motorcycles in the morning peak: weaving within their lane, squeezing between lanes in a jam, and leaning into bends.' },
  { id: 'trailers-bend', at: ['PIE-W', 21200], look: 'Prime movers with 20 and 40 foot containers: the trailer should swing in behind the cab on bends and slip roads.' },
  { id: 'taxis-lbr', at: ['LBR-W', 1500], look: 'Taxis in fleet colours with a TAXI sign, green when free and red when hired. On this road they sometimes stop at the kerb with hazard lights.' },
];

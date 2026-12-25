import type { Check } from '@thebooleanjulian/world/game/checks.ts';
/** Exits that now run onto the real streets: do they look and feel right? */
export const CHECKS: Check[] = [
  { id: 'real-kpe-6', at: ['KPE-S', 4653], look: 'KPE southbound exit 6 climbs out of the tunnel to the real Airport Road. Is any part too steep or low?' },
  { id: 'real-tpe-5', at: ['TPE-E', 9627], look: 'TPE eastbound exit 5 onto Tampines Avenue 10: do the junction, lights and lane lines match the real one?' },
  { id: 'real-pie-31', at: ['PIE-W', 30315], look: 'PIE westbound exit 31: the junction under the flyover. Do the lines and barriers look right?' },
  { id: 'real-pie-8b', at: ['CTE-S', 8468], look: 'The CTE and PIE interchange at Toa Payoh, with its loops. Does every slip road lead where the real one does?' },
  { id: 'real-aye-1a', at: ['AYE-W', 17], look: 'Exit 1A towards Keppel Road beside the viaduct. Does it look right?' },
  { id: 'real-bke-10b', at: ['BKE-N', 9993], look: 'BKE northbound exit 10B stays low and stops by the checkpoint. Is that how the real one runs?' },
];

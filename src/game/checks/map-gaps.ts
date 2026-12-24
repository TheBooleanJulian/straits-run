import type { Check } from '../checks.ts';
/** Exits that now lead along the real streets and back up (see `tools/streets.ts`): do they look and feel right? */
export const CHECKS: Check[] = [
  { id: 'ways-kpe-6', at: ['KPE-S', 4653], look: 'KPE southbound exit 6 now leads onto Airport Road and back up to the KPE. Easy to follow, and no wall in the way?' },
  { id: 'ways-tpe-5', at: ['TPE-E', 9627], look: 'TPE eastbound exit 5: turn at Tampines Avenue 10 and come back up onto the TPE the other way. Is the junction clear enough?' },
  { id: 'ways-pie-31', at: ['PIE-W', 30315], look: 'PIE westbound exit 31: make a U-turn through the junction under the flyover. Do the lines and barriers look right?' },
  { id: 'gap-tpe-pie', at: ['TPE-E', 14394], look: 'TPE eastbound exit 1 now carries on to the PIE. Is the real link here?' },
  { id: 'ways-kpe-6n', at: ['KPE-N', 6140], look: 'KPE northbound exit 6 is open now and climbs out of the tunnel to Airport Road. Does the ramp feel right?' },
  { id: 'ways-aye-1a', at: ['AYE-W', 17], look: 'Exit 1A towards Keppel Road was moved clear of the viaduct so that it can come down beside it. Does it look right?' },
  { id: 'ways-bke-10b', at: ['BKE-N', 9993], look: 'BKE northbound exit 10B now stays low while the flyover climbs beside it. Is that how the real one runs?' },
];

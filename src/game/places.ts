import type { Place } from './route.ts';
/** Where a drive can begin, picked on the main menu. The first is the default. */
export interface StartPlace { id: string; name: string; at: Place }
export const PLACES: StartPlace[] = [
  { id: 'sengkang', name: 'TPE, Sengkang', at: ['TPE-E', 5600] },
  { id: 'changi', name: 'ECP, Changi', at: ['ECP-W', 1500] },
  { id: 'bukit-timah', name: 'PIE, Bukit Timah', at: ['PIE-W', 29000] },
  { id: 'north', name: 'BKE, northbound', at: ['BKE-N', 5200] },
  { id: 'kpe', name: 'KPE, southbound', at: ['KPE-S', 300] },
];
export const placeOf = (id: string | undefined) => PLACES.find(p => p.id === id) ?? PLACES[0];

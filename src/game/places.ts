import { DEPOT } from './depot.ts';
import type { Place } from './route.ts';
/** Where a drive can begin, picked on the main menu. The first is the default. */
/** at: a place on an expressway. street: a spot on a city street instead, with the street's name; `at` is then the expressway nearest to it, used until the street has loaded. */
export interface StartPlace { id: string; name: string; at: Place; street?: { x: number; z: number; name: string } }
export const PLACES: StartPlace[] = [
  { id: 'garage', name: 'Garage, Sengkang East Road', at: ['TPE-E', 4400], street: DEPOT },
  { id: 'sengkang', name: 'TPE, Sengkang', at: ['TPE-E', 5600] },
  { id: 'changi', name: 'ECP, Changi', at: ['ECP-W', 1500] },
  { id: 'bukit-timah', name: 'PIE, Bukit Timah', at: ['PIE-W', 29000] },
  { id: 'north', name: 'BKE, northbound', at: ['BKE-N', 5200] },
  { id: 'orchard', name: 'Orchard Road', at: ['CTE-N', 4461], street: { x: 2741, z: 4015, name: 'Orchard Road' } },
  { id: 'shenton', name: 'Shenton Way', at: ['MCE-E', 300], street: { x: 4125, z: 6433, name: 'Shenton Way' } },
  { id: 'raffles', name: 'Raffles Avenue, Marina Bay', at: ['ECP-E', 400], street: { x: 5130, z: 5346, name: 'Raffles Avenue' } },
  { id: 'little-india', name: 'Serangoon Road, Little India', at: ['CTE-S', 8468], street: { x: 5285, z: 2128, name: 'Serangoon Road' } },
  { id: 'sengkang-town', name: 'Sengkang East Way', at: ['TPE-W', 11621], street: { x: 8098, z: -6261, name: 'Sengkang East Way' } },
  { id: 'kpe', name: 'KPE, southbound', at: ['KPE-S', 300] },
];
export const placeOf = (id: string | undefined) => PLACES.find(p => p.id === id) ?? PLACES[0];

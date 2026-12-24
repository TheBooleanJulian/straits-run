import type { Place } from './route.ts';
/** Our own race routes, kept apart from the map data. Places are a road and metres along it; the way between is worked out from the map. */
export interface Course { id: string; name: string; about: string; from: Place; to: Place }
export const COURSES: Course[] = [
  { id: 'sengkang', name: 'Sengkang Sprint', about: 'TPE past Punggol and Sengkang', from: ['TPE-E', 1500], to: ['TPE-E', 7150] },
  { id: 'coast', name: 'East Coast Dash', about: 'ECP from Changi towards Marina Bay', from: ['ECP-W', 1500], to: ['ECP-W', 12400] },
  { id: 'west', name: 'Go West', about: 'PIE at Bukit Timah to the KJE', from: ['PIE-W', 29000], to: ['KJE-E', 6400] },
  { id: 'north', name: 'Northern Link', about: 'BKE to the SLE and across the north', from: ['BKE-N', 5200], to: ['SLE-E', 9000] },
  { id: 'tunnel', name: 'Under the City', about: 'KPE and MCE tunnels, out onto the AYE', from: ['KPE-S', 300], to: ['AYE-W', 900] },
  { id: 'central', name: 'Heart of the Island', about: 'CTE from the city up to the SLE', from: ['CTE-N', 300], to: ['CTE-N', 14500] },
  { id: 'airport', name: 'Airport Run', about: 'PIE through the east to Changi', from: ['PIE-E', 28000], to: ['PIE-E', 40500] },
  { id: 'tuas', name: 'Tuas Flyer', about: 'AYE from Tuas past Jurong', from: ['AYE-E', 1000], to: ['AYE-E', 14000] },
  { id: 'forest', name: 'Past the Forest', about: 'BKE down to the PIE, towards the city', from: ['BKE-S', 500], to: ['PIE-E', 19000] },
  { id: 'northeast', name: 'Up and Under', about: 'KPE tunnel northbound, out onto the TPE', from: ['KPE-N', 300], to: ['TPE-E', 9000] },
];

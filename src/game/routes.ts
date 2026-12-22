import type { Place } from './route.ts';
/** Our own race routes, kept apart from the map data. Places are a road and metres along it; the way between is worked out from the map. */
export interface Course { id: string; name: string; about: string; from: Place; to: Place }
export const COURSES: Course[] = [
  { id: 'sengkang', name: 'Sengkang Sprint', about: 'TPE past Punggol and Sengkang', from: ['TPE-E', 1500], to: ['TPE-E', 7150] },
  { id: 'coast', name: 'East Coast Dash', about: 'ECP from Changi towards Marina Bay', from: ['ECP-W', 1500], to: ['ECP-W', 12400] },
  { id: 'west', name: 'Go West', about: 'PIE at Bukit Timah to the KJE', from: ['PIE-W', 29000], to: ['KJE-E', 6400] },
  { id: 'north', name: 'Northern Link', about: 'BKE to the SLE and across the north', from: ['BKE-N', 5200], to: ['SLE-E', 9000] },
  { id: 'tunnel', name: 'Under the City', about: 'KPE and MCE tunnels, out onto the AYE', from: ['KPE-S', 300], to: ['AYE-W', 900] },
];

import type { Check } from '../checks.ts';
/** Movements between expressways that the map data cuts short: the slip road stops before it reaches the other expressway. Each needs a fresh OpenStreetMap extract. */
export const CHECKS: Check[] = [
  { id: 'gap-tpe-pie', at: ['TPE-E', 14394], look: 'TPE eastbound exit 1 should lead on to the PIE, but the map data stops the slip road short, so it ends at a screen. Is the real link here?' },
  { id: 'gap-pie-kpe', at: ['PIE-W', 13093], look: 'PIE westbound exit 12 should reach the KPE, but the map data stops the slip road short. Is the real link here?' },
  { id: 'gap-aye-pie', at: ['AYE-E', 3446], look: 'AYE eastbound exit 22 should reach the PIE, but the map data stops the slip road short. Is the real link here?' },
];

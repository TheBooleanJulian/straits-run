import type { Check } from '@thebooleanjulian/world/game/checks.ts';
/** Still to look at from the fixes after the playtest of 2026-12-23 (pull request 21). */
export const CHECKS: Check[] = [
  { id: 'lamps-pie-tpe', at: ['PIE-E', 38550], look: 'Street lamps at the PIE and TPE flyovers: none should stand in a road below or come through a deck.' },
  { id: 'lamps-kje-bke', at: ['BKE-N', 4300], look: 'Street lamps at the BKE and KJE flyovers: none should stand in a road below or come through a deck.' },
  { id: 'bke-kje-west', at: ['BKE-S', 5050], look: 'BKE southbound, exit 5 to the KJE westbound: the map data has no way through. The only route the game found ran backwards along a slip road, so it is now left out. Is there a real link here?' },
  { id: 'merge-tpe-7', at: ['TPE-E', 7250], look: 'Merge markings before TPE exit 7: only one line where the slip road lies inside the lanes, and no arrows outside a lane.' },
  { id: 'merge-kpe-6', at: ['KPE-S', 4400], look: 'Markings before KPE exit 6: only one line where the slip road leaves, and no arrows outside a lane.' },
  { id: 'walls-kpe-6', at: ['KPE-S', 4560], look: 'Walls where KPE exit 6 splits off: the barrier should end where the slip road starts, with a plain end.' },
  { id: 'walls-tpe-kpe', at: ['TPE-E', 7780], look: 'Walls on the slip road to the KPE under the flyover: barriers should stop where the next road begins. This may not be the slip road you meant; say if not.' },
];

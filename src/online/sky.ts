import type { Weather } from '@thebooleanjulian/world/core/weather.ts';
import type { Sky } from '../../shared/online.ts';
/** How the leaderboards mark the weather. */
export const skyOf = (w: Weather): Sky => w === 'snow' ? 'S' : w === 'clear' ? 'D' : 'W';
/** The easier of two to race in. A time counts as set in the easiest weather of its race, so changing it on the way can't make a dry run look wet. */
export const easier = (a: Sky | null, b: Sky): Sky => a === null ? b : 'DWS'.indexOf(a) <= 'DWS'.indexOf(b) ? a : b;

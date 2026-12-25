import type { Roof } from './shapes.ts';
/** One building of the map: what it looks like, how tall it is in metres, and its outline as x, z pairs, clockwise from above. seen: the map gives its height. */
export interface Building { kind: number; height: number; seen: boolean; ring: number[];
  /** Metres above the ground where it starts: a part of a building that hangs over what is below. */ base?: number; roof?: Roof;
  /** Its own colours, red, green and blue in one number: of the walls and of the roof. */ paint?: number; top?: number; /** What the roof is made of: 1 glass on a steel net, 2 metal scales, 3 the same rows of windows as an office's walls. */ skin?: number }
export const KIND = { flats: 0, house: 1, office: 2, works: 3, plain: 4, canopy: 5, bare: 6 };

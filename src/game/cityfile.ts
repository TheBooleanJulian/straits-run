/** One building of the map: what it looks like, how tall it is in metres, and its outline as x, z pairs, clockwise from above. seen: the map gives its height. */
export interface Building { kind: number; height: number; seen: boolean; ring: number[] }
export const KIND = { flats: 0, house: 1, office: 2, works: 3, plain: 4, canopy: 5 };

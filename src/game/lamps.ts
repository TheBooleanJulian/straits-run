// Where the street lamps stand. Kept apart from the drawing so the tests can check every lamp on the map.
import { GRASS } from '../roads/land.ts';
import { LAMP_EVERY, type Strip } from '../roads/strip.ts';
import { FLAG } from './netfile.ts';
import type { Network } from './network.ts';

export const LAMP_H = 10;
/** How far out the head hangs from the pole, and the height of the barrier a lamp can stand on. */
export const REACH = 2.7, PARAPET = 0.95;
/** foot: height of the bottom of the pole. top: height of the arm. double: two arms (no longer used: every lamp is on the left verge). */
export interface Lamp { x: number; z: number; foot: number; top: number; yaw: number; double: boolean; heads: [number, number][] }

/** The lamp at sample i, if there is one. The shader lights the road at whole phases, so the posts stand at the same samples. */
export function lampAt(net: Network, st: Strip, i: number): Lamp | null {
  if (st.flags[i] & FLAG.roof || i % LAMP_EVERY) return null;
  // As on Singapore's expressways, lamps stand on the left verge of each carriageway, not in the central divider.
  const rx = -st.tz[i], rz = st.tx[i], y = st.y[i], shared = false, yaw = Math.atan2(-st.tx[i], -st.tz[i]);
  if (st.flags[i] & (FLAG.dashL | FLAG.goreL)) return null;
  let off = -st.half[i] - 0.8, x = st.x[i] + rx * off, z = st.z[i] + rz * off;
  if ((net.all ?? net.index).at(x, z, 0.3).some(h => h.y > y - 1) || (net.all ?? net.index).at(x, z, 4).some(h => h.y > y + 3)) return null; // under or beside another road
  let foot = Math.min(st.up[i], GRASS) + st.land.at(x, z);
  // An edge lamp on a raised road stands on the ground, unless another road passes below it: then it stands on the barrier.
  if (!shared && foot < y - 0.5 && (net.all ?? net.index).at(x, z, 0.6).some(h => h.y < y - 0.5 && h.y > foot - 2)) {
    if (!(st.flags[i] & FLAG.wallL)) return null;
    off = -st.half[i] - 0.18; x = st.x[i] + rx * off; z = st.z[i] + rz * off; foot = y + PARAPET;
  }
  const heads = (shared ? [-1, 1] : [1]).map(d => [x + rx * d * REACH, z + rz * d * REACH] as [number, number]);
  return { x, z, foot, top: y + LAMP_H, yaw, double: shared, heads };
}

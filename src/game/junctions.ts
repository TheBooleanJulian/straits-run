// The open middles of junctions, and where things stand round them: the same sums for the map tools, the drawing, the physics and the traffic.
import type { Strip } from '../roads/strip.ts';
import type { Box } from './mapfile.ts';

/** From the edge of the junction outwards, in metres: the crossing for people starts and ends, then the line where traffic stops. */
export const WALK_FROM = 0.9, WALK_TO = 4.1, LINE = 5.6, APRON = 6.2;
/** A zebra crossing is this long along the road; one with lights is as wide as those at junctions, with a stop line LINE_OFF from its middle. */
export const ZEBRA = 4, LINE_OFF = 3.4;
export interface Spot { x: number; z: number; tx: number; tz: number; half: number; up: number; i: number; t: number }
/** A place along a street, between its samples. */
export function spotAt(st: Strip, s: number): Spot {
  let a = 0, b = st.n - 1; while (b - a > 1) { const m = (a + b) >> 1; if (st.s[m] <= s) a = m; else b = m; } const t = Math.max(0, Math.min(1, (s - st.s[a]) / (st.s[b] - st.s[a] || 1))), mix = (v: ArrayLike<number>) => v[a] + (v[b] - v[a]) * t, tx = mix(st.tx), tz = mix(st.tz), l = Math.hypot(tx, tz) || 1;
  return { x: mix(st.x), z: mix(st.z), tx: tx / l, tz: tz / l, half: mix(st.half), up: mix(st.up), i: a, t };
}
/** Is this spot inside the junction area? grow: metres beyond its edge. */
export function within(b: Box, x: number, z: number, grow = 0): boolean {
  const r = b.ring; let inside = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [ax, az] = r[i], [bx, bz] = r[j]; if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) inside = !inside;
    if (grow > 0) { const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); if (Math.hypot(x - ax - dx * t, z - az - dz * t) < grow) return true; } } return inside;
}
const CELL = 100;
/** Finds the junction area at a spot. */
export class Boxes {
  private cells = new Map<string, Box[]>();
  private keys(b: Box) { const xs = b.ring.map(p => p[0]), zs = b.ring.map(p => p[1]), out: string[] = []; for (let a = Math.floor((Math.min(...xs) - 3) / CELL); a <= Math.floor((Math.max(...xs) + 3) / CELL); a++) for (let c = Math.floor((Math.min(...zs) - 3) / CELL); c <= Math.floor((Math.max(...zs) + 3) / CELL); c++) out.push(`${a},${c}`); return out; }
  add(b: Box) { for (const k of this.keys(b)) { const l = this.cells.get(k); if (l) l.push(b); else this.cells.set(k, [b]); } }
  remove(b: Box) { for (const k of this.keys(b)) { const l = this.cells.get(k)?.filter(o => o !== b); if (l?.length) this.cells.set(k, l); else this.cells.delete(k); } }
  /** The box here, if its surface is at about this height above the land. */
  at(x: number, z: number, up: number, grow = 0): Box | undefined { return this.cells.get(`${Math.floor(x / CELL)},${Math.floor(z / CELL)}`)?.find(b => Math.abs(b.ring[0][2] - up) < 2.5 && within(b, x, z, grow)); }
}

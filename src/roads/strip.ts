import type { Bay } from '../game/parking.ts';
import { FLAT, type Land } from './land.ts';
import { clamp, lerp } from './line.ts';
import type { Boxes } from '../game/junctions.ts';

export const LAMP_EVERY = 10;
/** Metres between joints in the road surface: drawn by the shader and heard by the player. */
export const JOINT = 38;
export const LANE = 3.6;
export const SHOULDER = 3.0; // left, wide
export const MARGIN = 0.8;   // right, next to the median

/** What only a city street has. f, b: lanes along it and against it at each sample. level: 1 on a bridge, -1 in a tunnel. One-way streets have no lanes against. */
export interface Street { name: string; rank: number; link: boolean; one: boolean; lit: number; f: Uint8Array; b: Uint8Array; level: Int8Array; /** See the map file: where the junction areas at its ends begin, whether it lies inside one, and the crossings along it. */ mouths?: [number, number]; inner?: boolean; cross?: { s: number; zebra: boolean }[]; /** Parking lots beside it (game/parking.ts). */ park?: Bay[] }
/** One drivable ribbon in its direction of travel: a carriageway, ramp or turnaround; or a city street, both ways on one ribbon. */
export interface Strip {
  id: string;
  road: string;
  kind: 'carriageway' | 'ramp' | 'turnaround' | 'street';
  street?: Street;
  /** The most lanes it has anywhere. Use lanesAt for a given place. */
  lanes: number;
  n: number;
  x: Float64Array; y: Float64Array; z: Float64Array;
  /** Height above the lie of the land, which `y` includes: 1.2 for a road on the ground. */
  up: Float64Array; land: Land;
  /** Unit direction of travel in plan. Right of travel is (-tz, tx). */
  tx: Float64Array; tz: Float64Array;
  /** Distance along the strip and half width at each sample. */
  s: Float64Array; half: Float64Array;
  /** Barriers, markings, roofs and decks at each sample: see FLAG in game/netfile.ts. */
  flags: Uint16Array;
  /** Whole at each street lamp. Lamps stand on the left edge of each carriageway, their arms reaching over the road. */
  phase: Float64Array;
  /** Width of the median beside each sample, in tenths of a metre; 255 where there is none. */
  median: Uint8Array;
  /** Named stretches, in order. */
  parts: { at: number; id: string; road: string }[];
  /** Painted arrows: sample, lane from the median, and 1 ahead + 2 left + 4 right. */
  arrows: number[];
  /** Whether each end meets a street outside the network, where an unseen barrier stands. */
  shut: [boolean, boolean];
  /** Only ever leads to a street. */
  dead: boolean;
  /** Other traffic keeps off: it crosses another road on the level, or leads to a street or to a road that does. */
  quiet: boolean;
  /** A link across a street junction, from an exit back up to the expressway. A game device. */
  junction: boolean;
  from?: Strip; to?: Strip;
}

export interface Sample { x: number; y: number; z: number; half: number }

export function widthFor(lanes: number): number { return SHOULDER + lanes * LANE + MARGIN; }

export function makeStrip(id: string, road: string, kind: Strip['kind'], lanes: number, pts: Sample[]): Strip {
  const n = pts.length;
  const make = () => new Float64Array(n);
  const st: Strip = { id, road, kind, lanes, n, x: make(), y: make(), z: make(), up: make(), land: FLAT, tx: make(), tz: make(), s: make(), half: make(),
    flags: new Uint16Array(n), phase: make(), median: new Uint8Array(n).fill(255), parts: [{ at: 0, id, road }], arrows: [], shut: [false, false], dead: false, quiet: false, junction: false };
  pts.forEach((p, i) => { st.x[i] = p.x; st.y[i] = st.up[i] = p.y; st.z[i] = p.z; st.half[i] = p.half; });
  for (let i = 0; i < n; i++) {
    const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1);
    const dx = st.x[b] - st.x[a], dz = st.z[b] - st.z[a], d = Math.hypot(dx, dz) || 1;
    st.tx[i] = dx / d; st.tz[i] = dz / d;
    if (i) st.s[i] = st.s[i - 1] + Math.hypot(st.x[i] - st.x[i - 1], st.z[i] - st.z[i - 1]);
  }
  return st;
}

/** Lays a road on the land. */
export function raise(st: Strip, land: Land) { st.land = land; for (let i = 0; i < st.n; i++) st.y[i] = st.up[i] + land.at(st.x[i], st.z[i]); }
/** Height of the road's surface at a spot beside the middle of frame f: the road leans with the land. */
export const levelAt = (st: Strip, f: Frame, x: number, z: number) => f.y + st.land.at(x, z) - st.land.at(f.x, f.z);

export interface Frame { x: number; y: number; z: number; tx: number; tz: number; half: number }

export function frameAt(st: Strip, s: number): Frame {
  s = clamp(s, 0, st.s[st.n - 1]);
  // Samples are nearly evenly spaced, so start from where this one ought to be and step to where it is.
  const at = st.s, last = st.n - 1; let lo = Math.min(last - 1, Math.floor((s / (at[last] || 1)) * last)); if (!(lo > 0)) lo = 0;
  while (lo > 0 && at[lo] > s) lo--; while (lo < last - 1 && at[lo + 1] <= s) lo++; const hi = Math.min(last, lo + 1);
  const t = (s - st.s[lo]) / (st.s[hi] - st.s[lo] || 1);
  const tx = lerp(st.tx[lo], st.tx[hi], t), tz = lerp(st.tz[lo], st.tz[hi], t), d = Math.hypot(tx, tz) || 1;
  return { x: lerp(st.x[lo], st.x[hi], t), y: lerp(st.y[lo], st.y[hi], t), z: lerp(st.z[lo], st.z[hi], t),
    tx: tx / d, tz: tz / d, half: lerp(st.half[lo], st.half[hi], t) };
}

/** Full lanes at a place. Lanes are counted from the median on the right, and the width decides how many fit. */
export const lanesAt = (st: Strip, s: number) => Math.max(1, Math.floor((2 * frameAt(st, s).half - SHOULDER - MARGIN) / LANE + 0.12));

export interface Hit { strip: Strip; i: number; s: number; lateral: number; y: number }

/** How far above sample i, `right` metres from its middle, the next road up lies; a wall beside this one must stop short of it. */
export function headroom(index: StripIndex, st: Strip, i: number, right: number): number { let low = Infinity; for (const h of index.at(st.x[i] - st.tz[i] * right, st.z[i] + st.tx[i] * right, 0.6)) { const gap = h.strip.up[h.i] - st.up[i]; if (h.strip !== st && gap > 2) low = Math.min(low, gap); } return low; }

/** Grid lookup from a plan position to the strips over or under it. */
export class StripIndex {
  /** The open areas of junctions, where the streets are loaded with them. */ boxes?: Boxes;
  private cells = new Map<number, [Strip, number][]>();
  private key(gx: number, gz: number) { return (gx + 8192) * 16384 + gz + 8192; }
  private size = 24;
  readonly strips: Strip[];
  constructor(strips: Strip[]) {
    this.strips = strips; for (const st of strips) this.add(st);
  }
  /** Streets come and go as the player moves: adding one doesn't list it in `strips`. */
  add(st: Strip) { for (let i = 0; i < st.n - 1; i++) { const key = this.key(Math.floor(st.x[i] / this.size), Math.floor(st.z[i] / this.size)), cell = this.cells.get(key); if (cell) cell.push([st, i]); else this.cells.set(key, [[st, i]]); } }
  remove(st: Strip) { let was = NaN; for (let i = 0; i < st.n - 1; i++) { const key = this.key(Math.floor(st.x[i] / this.size), Math.floor(st.z[i] / this.size)); if (key === was) continue; was = key; const cell = this.cells.get(key)?.filter(c => c[0] !== st); if (cell?.length) this.cells.set(key, cell); else this.cells.delete(key); } }
  /** Is there a strip whose surface covers the position and passes the test? Quicker than `at` when only a yes or no is wanted. */
  some(x: number, z: number, test: (st: Strip, i: number) => boolean): boolean {
    const cx = Math.floor(x / this.size), cz = Math.floor(z / this.size); for (let gx = cx - 1; gx <= cx + 1; gx++) for (let gz = cz - 1; gz <= cz + 1; gz++) { const cell = this.cells.get(this.key(gx, gz)); if (!cell) continue;
      for (const [st, i] of cell) { const ax = st.x[i], az = st.z[i], h = st.half[i] + 1; if (Math.abs(x - ax) > h + 24 || Math.abs(z - az) > h + 24) continue; const bx = st.x[i + 1] - ax, bz = st.z[i + 1] - az, l2 = bx * bx + bz * bz || 1, raw = ((x - ax) * bx + (z - az) * bz) / l2; if ((raw < -0.05 && i === 0) || (raw > 1.05 && i === st.n - 2)) continue;
        const t = raw < 0 ? 0 : raw > 1 ? 1 : raw; if (Math.abs(raw - t) * Math.sqrt(l2) > 1.5) continue; const px = x - ax - bx * t, pz = z - az - bz * t, half = lerp(st.half[i], st.half[i + 1], t); if (px * px + pz * pz <= half * half && test(st, i)) return true; } }
    return false;
  }
  /** The closest point of every strip whose surface (plus margin) covers the position. A loop that passes over itself gives one hit per level. */
  at(x: number, z: number, margin = 0): Hit[] {
    const best = new Map<Strip, (Hit & { d: number })[]>();
    const cx = Math.floor(x / this.size), cz = Math.floor(z / this.size), reach = 1 + Math.ceil(margin / this.size);
    for (let gx = cx - reach; gx <= cx + reach; gx++) for (let gz = cz - reach; gz <= cz + reach; gz++) {
      const cell = this.cells.get(this.key(gx, gz));
      if (!cell) continue;
      for (const [st, i] of cell) {
        const ax = st.x[i], az = st.z[i], bx = st.x[i + 1] - ax, bz = st.z[i + 1] - az;
        const raw = ((x - ax) * bx + (z - az) * bz) / (bx * bx + bz * bz || 1);
        if (raw < -0.05 && i === 0) continue;
        if (raw > 1.05 && i === st.n - 2) continue;
        const t = clamp(raw, 0, 1); if (Math.abs(raw - t) * Math.hypot(bx, bz) > 1.5) continue; // beside another piece, or past the end
        const px = ax + bx * t, pz = az + bz * t, d = Math.hypot(x - px, z - pz);
        if (d > lerp(st.half[i], st.half[i + 1], t) + margin) continue;
        let seen = best.get(st); if (!seen) best.set(st, (seen = []));
        const k = seen.findIndex(h => Math.abs(h.i - i) < 40);
        if (k >= 0 && seen[k].d <= d) continue;
        const side = (x - px) * -st.tz[i] + (z - pz) * st.tx[i];
        seen[k < 0 ? seen.length : k] = { strip: st, i, s: lerp(st.s[i], st.s[i + 1], t), lateral: side < 0 ? -d : d, y: lerp(st.up[i], st.up[i + 1], t), d };
      }
    }
    const out = [...best.values()].flat(); for (const h of out) h.y += h.strip.land.at(x, z); return out;
  }
}

// Roadside parking: which stretches of kerb have lots, from public/map/parking.json (tools/build-parking.ts), and where each lot lies. The same sums for the road
// surface, the kerb, the planting and the parked cars.
import type { Strip } from '../roads/strip.ts';

/** A lot's length along the kerb and how far it reaches from the lane, in metres: along the kerb, and nose in. The sizes are LTA's for cars. */
export const LOT = [{ along: 5.4, deep: 2.4 }, { along: 2.4, deep: 4.8 }] as const;
/** side: -1 on the left of the street as it is drawn, 1 on the right. kind: 0 along the kerb, 1 nose in. from: metres along the street to the first lot; many: how many follow. */
export interface Bay { side: -1 | 1; kind: 0 | 1; from: number; many: number }
/** By street number: side, kind, from and many of each stretch, one after another. */
export type ParkingFile = Record<string, number[]>;
export const bays = (f: ParkingFile | null, id: number): Bay[] | undefined => { const l = f?.[id]; if (!l) return; const out: Bay[] = []; for (let i = 0; i + 3 < l.length; i += 4) out.push({ side: l[i] < 0 ? -1 : 1, kind: l[i + 1] ? 1 : 0, from: l[i + 2], many: l[i + 3] }); return out; };
export const endOf = (b: Bay) => b.from + b.many * LOT[b.kind].along;
/** The stretch of lots beside a street at s metres on one side, if there is one. */
export const bayAt = (st: Strip, s: number, side: number): Bay | undefined => st.street?.park?.find(b => b.side === side && s >= b.from - 0.01 && s <= endOf(b) + 0.01);
/** How much further out the kerb is there. */
export const setback = (st: Strip, s: number, side: number): number => { const b = bayAt(st, s, side); return b ? LOT[b.kind].deep : 0; };

/** One lot, and the car in it if it has one: the middle, which way a car in it faces, and a number from 0 to 1 that picks the car. */
export interface Lot { x: number; z: number; up: number; yaw: number; pick: number; taken: boolean }
/** Most lots are taken. */
export const FULL = 0.86;
/** A number from 0 to 1 that is always the same for the same lot, so that everybody online sees the same cars. */
const dice = (a: number, b: number) => { let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 1, 0xc2b2ae35); h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d); h = Math.imul(h ^ (h >>> 12), 0x297a2d39); return ((h ^ (h >>> 15)) >>> 0) / 4294967296; };
/** Every lot of a street. at: a place along it (spotAt in junctions.ts). */
export function lots(st: Strip, id: number, at: (st: Strip, s: number) => { x: number; z: number; tx: number; tz: number; half: number; up: number }): Lot[] {
  return (st.street?.park ?? []).flatMap((b, k) => Array.from({ length: b.many }, (_, i) => {
    const { along, deep } = LOT[b.kind], p = at(st, b.from + (i + 0.5) * along), pick = dice(id, k * 1000 + i), way = st.street!.one || b.side < 0 ? 1 : -1, wobble = dice(id, k * 1000 + i + 500) - 0.5, r = b.side * (p.half + deep / 2 + wobble * 0.16);
    // Along the kerb a car faces the way its side of the road goes; nose in, most drivers in Singapore back in.
    const nose = b.kind ? (dice(id, k * 1000 + i + 700) < 0.7 ? -b.side : b.side) : 0, hx = b.kind ? -p.tz * nose : p.tx * way, hz = b.kind ? p.tx * nose : p.tz * way, on = b.kind ? 0 : (dice(id, k * 1000 + i + 300) - 0.5) * 0.4;
    return { x: p.x - p.tz * r + p.tx * on, z: p.z + p.tx * r + p.tz * on, up: p.up, yaw: Math.atan2(-hx, -hz) + wobble * 0.035, pick, taken: dice(id, k * 1000 + i + 900) < FULL };
  }));
}

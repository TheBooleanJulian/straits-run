import { frameAt, lanesAt, type Strip } from '@thebooleanjulian/world/roads/strip.ts';
import { EDGE, LANE_W } from '@thebooleanjulian/world/game/streets.ts';
import { TRAILERS } from '@thebooleanjulian/world/traffic/designs.ts';
import { laneAt, type Vehicle } from '@thebooleanjulian/world/traffic/traffic.ts';

/** A vehicle footprint in plan: middle, heading (yaw as world traffic uses it), length and width. */
export interface Box { x: number; z: number; y?: number; yaw: number; length: number; width: number }
interface Fleet { cars: Vehicle[]; clear(x: number, z: number, r: number): void }

/** Lateral position of a lane's middle, right of the strip's middle. Streets count lanes from the kerb; expressways from the median. */
export function spawnLat(strip: Strip, s: number, lane = -1, back = false): number {
  const f = frameAt(strip, s), st = strip.street;
  if (!st) { const n = lanesAt(strip, s), k = lane < 0 ? Math.floor(n / 2) : Math.max(0, Math.min(n - 1, lane)); return laneAt(strip, s, k); }
  const i = Math.min(strip.n - 1, Math.max(0, strip.s.findIndex(v => v >= s))), way = back ? -1 : 1;
  if (st.one) { const n = Math.max(1, st.f[i]), k = lane < 0 ? Math.floor((n - 1) / 2) : Math.max(0, Math.min(n - 1, lane)); return -f.half + EDGE + (k + 0.5) * LANE_W; }
  return -f.half + EDGE + st.f[i] * LANE_W - (way * LANE_W) / 2;
}

/** The boxes a vehicle takes up: its own, and its semi-trailer's when it pulls one. */
export function vehicleBoxes(v: Vehicle): Box[] {
  const out: Box[] = [{ x: v.x, z: v.z, y: v.y, yaw: v.yaw, length: v.length, width: v.width }];
  if (v.trailer) { const t = TRAILERS[v.trailer.box]; out.push({ x: v.trailer.x, z: v.trailer.z, y: v.trailer.y, yaw: v.trailer.yaw, length: t.L, width: t.W }); }
  return out;
}

/** True when two footprints overlap, with `pad` metres added to each side. */
export function boxesOverlap(a: Box, b: Box, pad = 0): boolean {
  if (a.y !== undefined && b.y !== undefined && Math.abs(a.y - b.y) > 2.5) return false;
  const dx = b.x - a.x, dz = b.z - a.z, reach = (c: Box, nx: number, nz: number) => { const fx = -Math.sin(c.yaw), fz = -Math.cos(c.yaw); return Math.abs(fx * nx + fz * nz) * c.length / 2 + Math.abs(-fz * nx + fx * nz) * c.width / 2 + pad; };
  const axes = (c: Box) => { const fx = -Math.sin(c.yaw), fz = -Math.cos(c.yaw); return [[fx, fz], [-fz, fx]]; };
  return [...axes(a), ...axes(b)].every(([nx, nz]) => Math.abs(dx * nx + dz * nz) < reach(a, nx, nz) + reach(b, nx, nz));
}

/** Distance from a point to a footprint (zero inside it). */
function distanceTo(b: Box, x: number, z: number): number {
  const fx = -Math.sin(b.yaw), fz = -Math.cos(b.yaw), dx = x - b.x, dz = z - b.z, along = dx * fx + dz * fz, side = dx * -fz + dz * fx;
  return Math.hypot(Math.max(0, Math.abs(along) - b.length / 2), Math.max(0, Math.abs(side) - b.width / 2));
}

/** Removes traffic whose footprint (trailer included) comes within `r` metres of a point. Rivals stay on their grid. */
export function clearNear(fleet: Fleet, x: number, z: number, r: number): void {
  for (const c of [...fleet.cars]) if (!c.racer && vehicleBoxes(c).some(b => distanceTo(b, x, z) <= r)) fleet.clear(c.x, c.z, 0.01);
}

/** Removes traffic whose footprint (trailer included) overlaps the box, before the player is put there or play resumes. */
export function clearOverlapping(fleet: Fleet, box: Box, pad = 0): void {
  for (const c of [...fleet.cars]) if (!c.racer && vehicleBoxes(c).some(b => boxesOverlap(box, b, pad))) fleet.clear(c.x, c.z, 0.01);
}

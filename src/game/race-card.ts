// What the card at the end of a race tells about the drive, and where a speed camera's picture of the player is taken from.

import { FLAG } from '@thebooleanjulian/world/game/netfile.ts';
import type { Camera } from '@thebooleanjulian/world/game/cameras.ts';
import type { Route } from './route.ts';

/** Speed cameras for a race whose way passes none of the map's under the open sky: two at the left of the road, about a third and three quarters along. They stand only while that race is on. onRoad: whether a place is on any road, where no post may be. */
export function raceCameras(route: Route, mapped: readonly Camera[], onRoad: (x: number, z: number) => boolean): Camera[] {
  const open: { at: number; x: number; z: number; tx: number; tz: number; half: number; easy: boolean }[] = [];
  for (const l of route.legs) { const t = l.strip; for (let i = 1; i < t.n - 1; i++) if (t.s[i] > l.a && t.s[i] < l.b && !(t.flags[i] & FLAG.roof)) open.push({ at: l.at + t.s[i] - l.a, x: t.x[i], z: t.z[i], tx: t.tx[i], tz: t.tz[i], half: t.half[i], /* level ground, a main road, and no join close by */ easy: t.up[i] < 2.5 && t.kind === 'carriageway' && t.s[i] - l.a > 150 && l.b - t.s[i] > 60 }); }
  if (mapped.some(c => open.some(o => { const dx = c.x - o.x, dz = c.z - o.z; return Math.abs(dx * o.tx + dz * o.tz) < 15 && Math.abs(dx * -o.tz + dz * o.tx) < 14; }))) return [];
  const beside = (o: (typeof open)[number]) => { const side = o.half + 0.4; return { x: o.x + o.tz * side, z: o.z - o.tx * side }; }, made: Camera[] = []; let last = -Infinity; for (const part of [0.33, 0.75]) { const want = part * route.length, fit = open.filter(o => o.at - last > 400 && o.at > 300 && route.length - o.at > 150).sort((p, q) => Number(q.easy) - Number(p.easy) || Math.abs(p.at - want) - Math.abs(q.at - want)).find(o => { const p = beside(o); return !onRoad(p.x, p.z); }); if (!fit) break; last = fit.at; made.push({ ...beside(fit), limit: 0, light: false }); }
  return made;
}
/** A speed camera's picture. kmh, limit: how fast, and how fast was allowed. clock: seconds into the race. url: the picture, on this page only. */
export interface Shot { number: number; road: string; kmh: number; limit: number; clock: number; url: string }
/** Pictures kept of one race. */
export const SHOTS = 8;
/** Counts what happens in one race. points: the score when it began. */
export class RaceLog {
  /** Fastest, in m/s, the longest way without a hit and the way off the road, in metres. */ top = 0; clean = 0; off = 0; hits = 0; readonly shots: Shot[] = [];
  private run = 0; private since = Infinity; private seen = new Set<object>(); private points: number;
  constructor(points = 0) { this.points = points; }
  /** Call once per physics step while the race is on. */
  step(dt: number, speed: number, off: boolean) { const d = Math.abs(speed) * dt; this.top = Math.max(this.top, Math.abs(speed)); this.run += d; this.clean = Math.max(this.clean, this.run); if (off) this.off += d; this.since += dt; }
  /** The vehicle was knocked. Knocks within half a second of each other are one hit. */
  hit() { if (this.since > 0.5) this.hits++; this.since = 0; this.run = 0; }
  /** Whether this camera, far metres ahead, takes its picture now: once a race each, close by but not under its nose. */
  snaps(camera: object, far: number): boolean { if (far < 4 || far > 21 || this.seen.has(camera) || this.seen.size >= SHOTS) return false; this.seen.add(camera); return true; }
  /** How many cameras have gone off so far. */ get taken() { return this.seen.size; }
  scored(now: number) { return Math.max(0, Math.round(now - this.points)); }
}
/** Over the limit by this many km/h, or 0. */
export const over = (s: { kmh: number; limit: number }) => Math.max(0, Math.round(s.kmh) - s.limit);
export const caption = (s: { kmh: number; limit: number }) => over(s) ? `${over(s)} km/h over the limit. It's only a game: nothing is charged.` : 'Within the limit. Nothing to see here.';

type P = { x: number; y: number; z: number };
/** Where a camera's picture is taken from and how wide it is: from the box on its post, just clear of it, with the vehicle filling a good part. car: the middle of the vehicle; ground: the road under it; fov: top to bottom, in degrees. */
export function lensAt(post: { x: number; z: number }, car: P, ground: number, length: number): { from: P; to: P; fov: number } {
  const dx = car.x - post.x, dz = car.z - post.z, flat = Math.hypot(dx, dz) || 1, from = { x: post.x + (dx / flat) * 0.6, y: ground + 3.6, z: post.z + (dz / flat) * 0.6 }, to = { x: car.x, y: car.y + 0.25, z: car.z };
  return { from, to, fov: Math.max(8, Math.min(75, (2 * Math.atan((1.25 + length * 0.24) / Math.max(1, Math.hypot(flat - 0.6, from.y - to.y))) * 180) / Math.PI)) };
}

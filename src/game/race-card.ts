// What the card at the end of a race tells about the drive, and where a speed camera's picture of the player is taken from.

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

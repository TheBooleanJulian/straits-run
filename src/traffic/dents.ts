import { tears } from '../vehicle/damage.ts';
// Dents on traffic: the same idea as the player's crumple zones, kept as a few numbers per vehicle so thousands cost nothing. A knock at
// an end shortens that end, most on the side it landed; a knock on a flank pushes the side in around where it struck. The fleet's
// shader bends each instance by these numbers, and the vehicle's collision box is cut to match.

/** front and rear: how far that end is crushed in (metres); frontLean, rearLean: which side took more (-1 left to 1 right).
 * left and right: how far that flank is pushed in (metres), at leftAt and rightAt metres along the body from its middle (negative is forward). */
export interface Dents { front: number; rear: number; frontLean: number; rearLean: number; left: number; leftAt: number; right: number; rightAt: number;
  /** Whether the front or rear bumper has come off. */
  frontOff: boolean; rearOff: boolean }
export const fresh = (): Dents => ({ front: 0, rear: 0, frontLean: 0, rearLean: 0, left: 0, leftAt: 0, right: 0, rightAt: 0, frontOff: false, rearOff: false });

/** Below this change of speed in one step (m/s), a knock leaves no mark. */
export const SOFT = 0.8;

/**
 * Records a knock: (dvx, dvz) is how the body's velocity changed in the step, in the world; yaw is its heading (forward is
 * (-sin yaw, -cos yaw)); length is the body's length. Returns true if it left a mark.
 */
export function knock(d: Dents, dvx: number, dvz: number, yaw: number, length: number, mass = 1500): boolean {
  // A heavy vehicle hardly slows when a car runs into it, but the metal takes the same blow, so its change of speed counts for more.
  const dv = Math.hypot(dvx, dvz), severity = dv * Math.max(1, mass / 1500) ** 0.8 - SOFT; if (severity <= 0) return false;
  const fx = -Math.sin(yaw), fz = -Math.cos(yaw), ix = -dvx / dv, iz = -dvz / dv, along = ix * fx + iz * fz, across = ix * -fz + iz * fx; // where the blow came from: +along the nose, +across the right
  const most = Math.min(mass > 4000 ? 0.75 : 0.55, length * 0.12), depth = Math.min(0.14, 0.016 * severity);
  if (Math.abs(along) > 0.45) { const lean = Math.max(-1, Math.min(1, across * 2));
    if (along > 0) { d.front = Math.min(most, d.front + depth * 2.2 * along); d.frontLean = d.frontLean * 0.6 + lean * 0.4; }
    else { d.rear = Math.min(most, d.rear + depth * 2.2 * -along); d.rearLean = d.rearLean * 0.6 + lean * 0.4; } }
  if (Math.abs(along) > 0.6) { if (along > 0) d.frontOff ||= tears(dv, d.front); else d.rearOff ||= tears(dv, d.rear); }
  if (Math.abs(across) > 0.45) { const at = Math.max(-length / 2, Math.min(length / 2, -along * length * 0.4)), push = Math.min(0.35, depth * 1.6 * Math.abs(across));
    if (across > 0) { d.rightAt = d.right ? (d.rightAt * d.right + at * push) / (d.right + push) : at; d.right = Math.min(0.35, d.right + push); }
    else { d.leftAt = d.left ? (d.leftAt * d.left + at * push) / (d.left + push) : at; d.left = Math.min(0.35, d.left + push); } }
  return true;
}

/** The collision box after the dents: its length and how far its middle has moved back (positive is towards the tail). */
export function boxFor(d: Dents, length: number): { length: number; shift: number } { return { length: Math.max(length * 0.6, length - d.front - d.rear), shift: (d.front - d.rear) / 2 }; }

/** Where the fleet's shader moves a point (x, y, z) of a body with these dents: the same sums as BEND in fleet.ts, for tests and previews. */
export function bendPoint(p: [number, number, number], d: Dents, halfLength: number, halfWidth: number): [number, number, number] {
  let [x, y, z] = p; const hl = Math.max(halfLength, 0.5), hw = Math.max(halfWidth, 0.3), zone = Math.min(1.1, hl * 0.45), dF = z + hl, dR = hl - z, x0 = x;
  const end = (crush: number, lean: number, dd: number, dir: number, rise: number) => { if (crush <= 0 || dd >= zone) return; const t = dd / zone, sd = Math.max(0.35, Math.min(1.65, 1 + lean * Math.sign(x0) * 0.65)), w = (1 - t) ** 1.3 * sd; z += dir * crush * w; x *= 1 + 0.06 * crush * w; if (y >= 0.75) y += rise * crush * Math.sin(t * Math.PI); };
  end(d.front, d.frontLean, dF, 1, 0.18); end(d.rear, d.rearLean, dR, -1, 0.15);
  const nearL = Math.max(0, Math.min(1, 1 - (x + hw) / 0.7)), nearR = Math.max(0, Math.min(1, 1 - (hw - x) / 0.7));
  if (d.left > 0) x += d.left * nearL * Math.exp(-(((z - d.leftAt) / 0.95) ** 2));
  if (d.right > 0) x -= d.right * nearR * Math.exp(-(((z - d.rightAt) / 0.95) ** 2));
  return [x, y, z];
}

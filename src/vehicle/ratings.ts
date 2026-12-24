import type { VehicleSpec } from './spec.ts';
/** What a vehicle is like, each out of 10: worked out from the figures it is driven with, so the bars can't disagree with the road. */
export const RATINGS = ['Power', 'Acceleration', 'Top speed', 'Handling', 'Braking'] as const;
export type Rating = typeof RATINGS[number];
const G = 9.81, out = (v: number, worst: number, best: number) => Math.max(1, Math.min(10, Math.round((1 + 9 * ((v - worst) / (best - worst))) * 2) / 2));
/** The most power it makes, in kW. */
export const kilowatts = (s: VehicleSpec) => Math.max(...s.torque.filter(([rpm]) => rpm <= s.redline).map(([rpm, nm]) => (nm * rpm) / 9549));
/** Top speed (m/s): where the engine runs out of revs in top gear, or out of pull against the air. */
export function topSpeed(s: VehicleSpec): number {
  const geared = (s.redline * s.wheelRadius) / (s.gears[s.gears.length - 1] * s.finalDrive * 9.5493), air = Math.cbrt((kilowatts(s) * 1000 * s.efficiency) / (0.6 * s.dragArea)); return Math.min(geared, air);
}
/** Seconds from standing to 60 km/h, or to 80% of top speed if that is lower, on a flat road: grip, then power, whichever is less. */
export function sprint(s: VehicleSpec): number {
  const goal = Math.min(16.7, topSpeed(s) * 0.8), at = (rpm: number) => { const c = s.torque; if (rpm <= c[0][0]) return c[0][1]; for (let i = 1; i < c.length; i++) if (rpm <= c[i][0]) return c[i - 1][1] + ((c[i][1] - c[i - 1][1]) * (rpm - c[i - 1][0])) / (c[i][0] - c[i - 1][0]); return 0; };
  let v = 0, t = 0; while (v < goal && t < 60) { let push = 0; for (const g of s.gears) { const k = g * s.finalDrive, rpm = Math.max(s.idle, (v / s.wheelRadius) * k * 9.5493); if (rpm <= s.redline) push = Math.max(push, (at(rpm) * k * s.efficiency) / s.wheelRadius); }
    const grip = s.mass * G * Math.min(s.gripFront, s.gripRear) * (s.driveRear > 0.2 && s.driveRear < 0.8 ? 1 : 0.62), a = (Math.min(push, grip) - 0.6 * s.dragArea * v * v) / s.mass; if (a <= 0.01) return 60; v += a * 0.05; t += 0.05; } return t * (16.7 / goal);
}
export function ratings(s: VehicleSpec): Record<Rating, number> {
  // Handling: grip in a bend, a low centre of weight, quick steering, and less weight to throw about.
  const handle = s.gripFront * 10 - s.cgHeight * 5 + s.steerRate * 0.9 - Math.log2(s.mass / 1000) * 1.1;
  return { Power: out(Math.log2(1 + kilowatts(s)), 1.5, 9.1), Acceleration: out(-Math.log2(sprint(s)), -3.5, -0.75), 'Top speed': out(topSpeed(s) * 3.6, 20, 330), Handling: out(handle, 1.5, 13.6), Braking: out(s.brakeForce / s.mass, 4, 13) };
}

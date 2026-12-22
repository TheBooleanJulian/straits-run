import { clamp } from '../roads/line.ts';
import { frameAt, type Strip, type StripIndex } from '../roads/strip.ts';
import { rotate, type Car, type Controls } from './car.ts';

/** Steers a car along a strip. Used by the tests now, and a starting point for AI drivers. */
export function follow(car: Car, strip: Strip, index: StripIndex, targetSpeed: number, offset = 0): Controls & { s: number; lateral: number; done: boolean } {
  const p = car.body.translation(), here = index.at(p.x, p.z, 12).filter(h => h.strip === strip && Math.abs(h.y - p.y) < 3)[0];
  const speed = car.telemetry.forward, controls = { steer: 0, throttle: 0, brake: 0.3, handbrake: false };
  if (!here) return { ...controls, s: -1, lateral: Infinity, done: false };
  const ahead = 7 + speed * 0.55, f = frameAt(strip, here.s + ahead), q = car.body.rotation();
  const right = rotate(q, { x: 1, y: 0, z: 0 }), fwd = rotate(q, { x: 0, y: 0, z: -1 });
  const dx = f.x - f.tz * offset - p.x, dz = f.z + f.tx * offset - p.z, x = dx * right.x + dz * right.z, y = dx * fwd.x + dz * fwd.z;
  const angle = Math.atan((2 * x * car.spec.wheelbase) / (x * x + y * y || 1));
  const v2 = Math.max(speed * speed, 1), limit = Math.min(car.spec.steerMax, Math.atan((car.spec.wheelbase * 9.81 * car.spec.gripFront) / v2) + 0.055);
  // Brake for bends in good time: the limit is about 0.6 g sideways.
  for (let d = 0; d <= 100; d += 10) { const a = frameAt(strip, here.s + d), b = frameAt(strip, here.s + d + 12), turn = Math.abs(Math.atan2(a.tx * b.tz - a.tz * b.tx, a.tx * b.tx + a.tz * b.tz)) / 12; if (turn > 0.002) targetSpeed = Math.min(targetSpeed, Math.sqrt(6 / turn + 2 * 4 * Math.max(0, d - 10))); }
  // Feed the power in only as the bend opens out, or the back steps out.
  const a0 = frameAt(strip, here.s - 10), b0 = frameAt(strip, here.s + 10), side = (speed * speed * Math.abs(Math.atan2(a0.tx * b0.tz - a0.tz * b0.tx, a0.tx * b0.tx + a0.tz * b0.tz))) / 20;
  const diff = targetSpeed - speed, most = clamp(1.15 - side / 6, 0.3, 1) * (1 - 0.7 * clamp(Math.max(...car.telemetry.skid), 0, 1));
  return { steer: clamp((angle * 1.05) / limit, -1, 1), throttle: clamp(diff * 0.4 + 0.15, 0, most), brake: clamp(-diff * 0.25 - 0.2, 0, 1), handbrake: false,
    s: here.s, lateral: here.lateral, done: here.s > strip.s[strip.n - 1] - 6 };
}

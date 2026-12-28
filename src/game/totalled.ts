/** A totalled car: its wheels are gone and the engine is dead, so nothing holds it up or drives it. It slides and tumbles on its own body until friction stops it. */
import type { Car } from '@thebooleanjulian/world/vehicle/car.ts';

/** Stands in for car.update() while the car has no wheels. Call before the physics step. */
export function slide(car: Car, dt: number): void {
  const b = car.body, t = car.telemetry, v = b.linvel(), q = b.rotation(), speed = Math.hypot(v.x, v.y, v.z);
  const fwd = { x: -2 * (q.x * q.z + q.w * q.y), y: -2 * (q.y * q.z - q.w * q.x), z: -(1 - 2 * (q.x * q.x + q.y * q.y)) }, right = { x: 1 - 2 * (q.y * q.y + q.z * q.z), y: 2 * (q.x * q.y + q.w * q.z), z: 2 * (q.x * q.z - q.w * q.y) };
  t.speed = speed; t.forward = v.x * fwd.x + v.y * fwd.y + v.z * fwd.z; t.lateral = v.x * right.x + v.y * right.y + v.z * right.z;
  t.throttle = t.brake = t.slip = t.grounded = t.steer = 0; t.gear = 1; t.rpm *= Math.exp(-dt * 2.2); car.charge = 0;
  t.compression.fill(0); t.skid.fill(0); t.contacts.fill(null); car.water.fill(0);
  const drag = 0.5 * 1.2 * car.spec.dragArea * speed * dt; b.applyImpulse({ x: -v.x * drag, y: -v.y * drag, z: -v.z * drag }, true);
}
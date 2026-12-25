import { test } from 'node:test';
import assert from 'node:assert/strict';
import RAPIER from '@dimforge/rapier3d-compat';
import { buildChunk, chunksOf } from '@thebooleanjulian/world/roads/chunk.ts';
import { addChunkColliders } from '@thebooleanjulian/world/roads/collision.ts';
import { frameAt, makeStrip, StripIndex } from '@thebooleanjulian/world/roads/strip.ts';
import { Car } from '@thebooleanjulian/world/vehicle/car.ts';
import { TUNER } from '@thebooleanjulian/world/vehicle/spec.ts';
import { DT, place, setup, start } from './helpers.ts';

test('sits still when parked', () => {
  const { strip: st, s } = place('TPE-E', 5000), f = frameAt(st, s), at = setup(), { world, car } = at; start(at, st, s);
  for (let i = 0; i < 600; i++) { car.update(DT, { steer: 0, throttle: 0, brake: 0, handbrake: false }); world.step(); }
  const p = car.body.translation();
  assert.ok(Math.hypot(p.x - f.x, p.z - f.z) < 0.2, 'drifted'); assert.ok(Math.abs(p.y - f.y - TUNER.cgHeight) < 0.06, `ride height ${p.y - f.y}`);
});

test('accelerates, reaches a plausible top speed and brakes', t => {
  const pts = Array.from({ length: 1751 }, (_, i) => ({ x: 0, y: 1, z: -4 * i, half: 7 })), st = makeStrip('straight', 'X', 'carriageway', 3, pts), index = new StripIndex([st]);
  const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 }); world.timestep = DT;
  for (const ref of chunksOf([st])) addChunkColliders(world, buildChunk(ref, index));
  world.step(); const car = new Car(world, TUNER), at = { world, car, near() {} }; start(at, st, 5);
  let to100 = 0, time = 0;
  while (time < 80 && car.body.translation().z > -6300) {
    car.update(DT, { steer: 0, throttle: 1, brake: 0, handbrake: false }); world.step(); time += DT;
    if (!to100 && car.telemetry.speed > 27.78) to100 = time;
  }
  const top = car.telemetry.speed * 3.6, drift = Math.abs(car.body.translation().x);
  start(at, st, 100, 27.78); const z0 = car.body.translation().z;
  for (let i = 0; i < 2000 && car.telemetry.gear > 0 && (i < 5 || car.telemetry.forward > 0.6); i++) { car.update(DT, { steer: 0, throttle: 0, brake: 1, handbrake: false }); world.step(); }
  const stop = z0 - car.body.translation().z;
  t.diagnostic(`0-100 km/h ${to100.toFixed(1)} s, top ${top.toFixed(0)} km/h, 100-0 in ${stop.toFixed(0)} m, drift ${drift.toFixed(2)} m`);
  assert.ok(to100 > 7 && to100 < 11.5); assert.ok(top > 200 && top < 300); assert.ok(stop > 28 && stop < 55); assert.ok(drift < 0.5);
});


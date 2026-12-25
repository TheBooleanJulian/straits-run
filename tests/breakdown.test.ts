import { test } from 'node:test';
import assert from 'node:assert/strict';
import RAPIER from '@dimforge/rapier3d-compat';
import { GROUP } from '@thebooleanjulian/world/roads/collision.ts';
import { fill } from '@thebooleanjulian/world/vehicle/airbag.ts';
import { Breakdown, crankTime, stallRate } from '@thebooleanjulian/world/vehicle/breakdown.ts';
import { Car } from '@thebooleanjulian/world/vehicle/car.ts';
import { TUNER } from '@thebooleanjulian/world/vehicle/spec.ts';
await RAPIER.init();
const STEP = 1 / 120;

test('a sound engine never cuts out, and a hurt one does so more often the worse it is', () => {
  assert.equal(stallRate(0.2), 0); assert.ok(stallRate(0.5) > 0 && stallRate(0.5) < stallRate(1)); assert.ok(1 / stallRate(1) > 5, 'never more than about every five seconds');
  const e = new Breakdown(() => 0); for (let k = 0; k < 6000; k++) assert.equal(e.step(STEP, 0.2, 1), null); assert.equal(e.knock(0.2), 0); assert.ok(e.knock(0.6) > e.knock(0.4));
});

test('a stalled engine wants the accelerator let go and pressed again, and takes a moment to catch', () => {
  let r = 0; const e = new Breakdown(() => r); let t = 0; while (e.step(STEP, 0.8, 1) !== 'stall') t += STEP; assert.ok(t > 3.9, 'not at once');
  r = 0.5; for (let k = 0; k < 600; k++) assert.equal(e.step(STEP, 0.8, 1), null, 'a pedal held down does not restart it'); assert.ok(e.stalled && !e.cranking);
  e.step(STEP, 0.8, 0); let s = 0; while (e.step(STEP, 0.8, 1) !== 'start') { assert.ok(e.cranking); s += STEP; assert.ok(s < 6); } assert.ok(s > 0.3 && s < crankTime(0.8) * 1.5); assert.ok(!e.stalled);
});

test('a car whose engine dies on the move coasts, and stops much sooner on the brakes', () => {
  const far = (brake: number) => { const w = new RAPIER.World({ x: 0, y: -9.81, z: 0 }); w.timestep = STEP; w.createCollider(RAPIER.ColliderDesc.cuboid(2000, 1, 2000).setTranslation(0, -1, 0).setCollisionGroups(GROUP.floor)); w.step(); const car = new Car(w, TUNER); car.place(0, 0, 0, 0, -1, 25); car.engine.stalled = true;
    for (let k = 0; k < 6 / STEP; k++) { car.update(STEP, { steer: 0, throttle: brake ? 0 : 1, brake, handbrake: false }); w.step(); } return { v: car.telemetry.speed, rpm: car.telemetry.rpm }; };
  const free = far(0), held = far(1); assert.ok(free.v > 20 && free.v < 25, `still rolling at ${free.v}`); assert.ok(free.rpm < 30, 'the engine has stopped'); assert.ok(held.v < 1);
});

test('an airbag fills at once, stays full while the car stands, and goes limp after it moves off', () => {
  assert.equal(fill(-1, 0), 0); assert.equal(fill(0.1, 0), 1); assert.equal(fill(60, 0), 1); assert.equal(fill(60, 1.5), 1); assert.ok(fill(60, 5) < 0.6); assert.ok(fill(60, 9) < 0.1 && fill(60, 9) > 0);
});

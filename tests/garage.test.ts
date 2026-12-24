import { test } from 'node:test';
import assert from 'node:assert/strict';
import RAPIER from '@dimforge/rapier3d-compat';
import { DESIGNS } from '../src/traffic/designs.ts';
import { GROUP } from '../src/roads/collision.ts';
import { Car } from '../src/vehicle/car.ts';
import { OWN, RIDES, rideOf, specOf, standIn, twoWheeled } from '../src/vehicle/garage.ts';
import { TUNER } from '../src/vehicle/spec.ts';
await RAPIER.init();
const STEP = 1 / 120;
const flat = () => { const w = new RAPIER.World({ x: 0, y: -9.81, z: 0 }); w.timestep = STEP; w.createCollider(RAPIER.ColliderDesc.cuboid(4000, 1, 4000).setTranslation(0, -1, 0).setCollisionGroups(GROUP.floor)); w.step(); return w; };

test('the garage holds every vehicle in the game once, each with a name', () => {
  assert.equal(new Set(RIDES.map(r => r.id)).size, RIDES.length); for (const d of DESIGNS) assert.ok(RIDES.some(r => r.design === d), d.id); for (const r of RIDES) assert.ok(r.name.length > 3);
  assert.equal(rideOf('nothing like this').id, OWN); assert.equal(specOf(rideOf(OWN)), TUNER); assert.equal(RIDES.filter(r => r.group === 'race').length, 5);
});

test('every vehicle can be driven: it pulls away, stays upright through a turn, reaches a speed that suits it, and stops', () => {
  const world = flat(), car = new Car(world, TUNER), run = (s: number, c: { steer?: number; throttle?: number; brake?: number }) => { for (let i = 0; i < s / STEP; i++) { car.update(STEP, { steer: 0, throttle: 0, brake: 0, handbrake: false, ...c }); world.step(); } }, bad: string[] = [];
  for (const r of RIDES) {
    const s = specOf(r); car.swap(s); car.place(0, 0, 0, 0, -1); run(1, {}); const ride = car.body.translation().y - s.cgHeight; if (Math.abs(ride) > 0.08) bad.push(`${r.id} sits ${ride.toFixed(2)} m off the road`);
    run(4, { throttle: 1 }); const v4 = car.telemetry.speed; run(3, { throttle: 0.5, steer: 0.6 }); const q = car.body.rotation(), up = 1 - 2 * (q.x * q.x + q.z * q.z); if (up < 0.93) bad.push(`${r.id} leans over in a turn: ${up.toFixed(2)}`);
    run(45, { throttle: 1 }); const top = car.telemetry.speed; run(14, { brake: 0.8 }); if (v4 < 3.5) bad.push(`${r.id} is slow away: ${v4.toFixed(1)} m/s after 4 s`);
    const heavy = r.group === 'lorry' || r.group === 'bus', most = heavy ? 29 : r.group === 'cycle' ? 13 : r.group === 'pmd' ? 9 : 90, least = heavy ? 20 : r.group === 'cycle' ? 7 : r.group === 'pmd' ? 5 : r.id === OWN ? 50 : 34; if (top > most || top < least) bad.push(`${r.id} tops out at ${top.toFixed(1)} m/s`);
  }
  assert.deepEqual(bad, []);
});

test('the stand-in the fleet draws has the size and paint of its model', () => {
  for (const r of RIDES) if (r.design) { const v = standIn(r), s = specOf(r); assert.equal(v.length, s.body.length); assert.equal(v.model, r.design); if (r.paint) assert.equal(v.paint, r.paint); assert.equal(twoWheeled(r.design.group), s.shape === 'thin'); }
});

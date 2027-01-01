import { test } from 'node:test';
import assert from 'node:assert/strict';
import RAPIER from '@dimforge/rapier3d-compat';
import { DT, island } from './helpers.ts';
import { CONES, Cones, corners, EIGHT, FLOOR_Y, LONG, place, RAMPS, WIDE, Yard } from '../src/game/yard.ts';
import { atYard, ROOM_MOST, YARD } from '../shared/online.ts';
import { RIDES, specOf } from '../src/vehicle/garage.ts';
import { GROUP } from '@thebooleanjulian/world/roads/collision.ts';
import { Car, rotate } from '@thebooleanjulian/world/vehicle/car.ts';

const LONGEST = Math.max(...RIDES.map(r => specOf(r).body.length)), WIDEST = Math.max(...RIDES.map(r => specOf(r).body.width));
test('the yard is out at sea, away from every road, and all of it is where the server takes the yard to be', () => {
  const squares = [...island().tiles.keys()].map(k => String(k).split('_').map(Number)); assert.ok(squares.length > 50 && squares.every(q => q.length === 2 && q.every(Number.isFinite))); for (const [, b] of squares) assert.ok((b + 1) * 2000 < YARD.z - YARD.reach - 1000, 'south of the whole map');
  for (const x of [-1, 1]) for (const z of [-1, 1]) assert.ok(atYard(YARD.x + (x * LONG) / 2, YARD.z + (z * WIDE) / 2));
});
test('everyone in a full room has a place of their own, clear of the walls, the ramps and the cones', () => {
  const at = Array.from({ length: ROOM_MOST }, (_, k) => place(k)); at.forEach((a, i) => { const x = a.x - YARD.x, z = a.z - YARD.z; assert.ok(Math.abs(x) + LONGEST / 2 < LONG / 2 && Math.abs(z) + WIDEST / 2 < WIDE / 2 - 1, `place ${i}`); for (const b of at.slice(i + 1)) assert.ok(Math.abs(a.z - b.z) > WIDEST + 2);
    for (const [cx, cz] of [...CONES, ...RAMPS.flatMap(r => corners(r).map(c => [c.x, c.z] as const))]) assert.ok(Math.abs(cx - x) > LONGEST / 2 + 1 || Math.abs(cz - z) > WIDEST / 2 + 1, `something at ${cx}, ${cz} in place ${i}`); });
  assert.deepEqual(place(ROOM_MOST), place(0)); assert.ok(EIGHT.x + EIGHT.r + EIGHT.half < RAMPS[1].x - RAMPS[1].wide / 2, 'the figure of eight is clear of the ramp');
});
test('a cone falls when it is hit, lies inside the walls, and stands in its place again later, but not under a vehicle', () => {
  const c = new Cones(), [hx, hz] = CONES[0], car = { x: hx - 2, z: hz, yaw: -Math.PI / 2, length: 4.4, width: 1.8, vx: 15, vz: 0 }; assert.equal(c.step(DT, [{ ...car, z: hz + 4 }]), 0); assert.equal(c.step(DT, [car]), 1); assert.equal(c.step(DT, [car]), 0, 'once');
  for (let k = 0; k < 4 / DT; k++) c.step(DT, []); const o = c.all[0]; assert.ok(o.x > hx + 2 && Math.abs(o.x) < LONG / 2 && Math.abs(o.z) < WIDE / 2); assert.equal(o.y, 0); assert.ok(o.lean > 1.5); assert.equal(c.all.filter(q => q.down !== null).length, 1);
  const parked = { ...car, x: hx, vx: 0 }; for (let k = 0; k < 12 / DT; k++) c.step(DT, [parked]); assert.notEqual(o.down, null); c.step(DT, []); assert.deepEqual([o.x, o.y, o.z, o.lean, o.down], [hx, 0, hz, 0, null]);
});

function drive(id: string, from: { x: number; z: number; tx: number; tz: number }, seconds: number, throttle: number) {
  const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 }); world.timestep = DT; new Yard(world, RAPIER, GROUP.floor, GROUP.wall); const spec = specOf(RIDES.find(r => r.id === id)!), car = new Car(world, spec); world.step(); car.place(YARD.x + from.x, FLOOR_Y, YARD.z + from.z, from.tx, from.tz);
  let high = 0, tip = 1, out = false, low = 99; for (let n = 0; n < seconds / DT; n++) { car.update(DT, { steer: 0, throttle, brake: 0, handbrake: false }); world.step(); const p = car.body.translation(); high = Math.max(high, p.y - spec.cgHeight - FLOOR_Y); low = Math.min(low, p.y - FLOOR_Y); tip = Math.min(tip, rotate(car.body.rotation(), { x: 0, y: 1, z: 0 }).y); out ||= Math.abs(p.x - YARD.x) > LONG / 2 || Math.abs(p.z - YARD.z) > WIDE / 2; }
  const p = car.body.translation(); return { high, low, tip, out, x: p.x - YARD.x, z: p.z - YARD.z };
}
test('cars, a motorcycle and a bus stand on its floor, drive over a ramp and stay on their wheels; the walls hold at full speed', () => {
  const bike = RIDES.find(r => r.design?.group === 'moto')!.id, bus = RIDES.find(r => r.design?.group === 'bus')!.id, still = place(0);
  for (const id of [RIDES[0].id, bike, bus]) {
    const s = drive(id, { x: still.x - YARD.x, z: still.z - YARD.z, tx: 1, tz: 0 }, 2, 0); assert.ok(s.low > 0 && s.high < 0.3 && Math.hypot(s.x + 46, s.z - (still.z - YARD.z)) < 1, `${id} stands: ${JSON.stringify(s)}`);
    const r = drive(id, { x: -30, z: RAMPS[0].z, tx: 1, tz: 0 }, 12, 0.5); assert.ok(r.high > RAMPS[0].high * 0.8 && r.x > 20, `${id} goes over: ${JSON.stringify(r)}`); assert.ok(r.tip > 0.9 && !r.out, `${id} stays upright: ${JSON.stringify(r)}`);
  }
  for (const [x, z, tx, tz] of [[-40, 24, 1, 0], [RAMPS[1].x, -38, 0, 1]]) assert.ok(!drive(RIDES[0].id, { x, z, tx, tz }, 15, 1).out, 'over the wall');
});

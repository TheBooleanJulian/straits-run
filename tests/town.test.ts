import { test } from 'node:test';
import assert from 'node:assert/strict';
import { island } from './helpers.ts';
import { lightAt } from '@thebooleanjulian/world/game/furniture.ts';
import { Town, type Block } from '@thebooleanjulian/world/traffic/town.ts';
import { DESIGNS, pick } from '@thebooleanjulian/world/traffic/designs.ts';
import { cabinOf, rideOf, RIDES, specOf } from '../src/vehicle/garage.ts';
import { kilowatts, sprint, topSpeed } from '@thebooleanjulian/world/vehicle/ratings.ts';
let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const isl = island(), byId = new Map(isl.streets.map(s => [s.id, s])), blocks: Block[] = [...isl.tiles].map(([key, tile]) => ({ key, tile, strips: tile.streets.map(s => byId.get(`street ${s.id}`)!) }));
const near = (x: number, z: number) => blocks.filter(b => { const [a, c] = b.key.split('_').map(Number); return Math.hypot(Math.max(0, a * 2000 - x, x - a * 2000 - 2000), Math.max(0, c * 2000 - z, z - c * 2000 - 2000)) < 900; });

for (const [name, x, z] of [['Punggol Road', 9794, -6200], ['Orchard Road', 2741, 4015]] as const) test(`streets round ${name}: traffic keeps moving, stops at red lights, and keeps apart`, () => {
  let clock = 0; const t = new Town(isl.all, null, (g, a) => lightAt(clock, g, a), rnd), me = { x, y: 1e3, z, vx: 0, vz: 0, length: 4.6, width: 1.8 }; for (const b of near(x, z)) t.add(b); t.target = 50; t.populate(me, true); assert.ok(t.cars.length > 40, `${t.cars.length} found a place`);
  const start = new Map(t.cars.map(c => [c.id, [c.x, c.z]])); let ran = 0, waited = 0, touching = 0, off = 0, looks = 0, slow = 0, jump = 0; const was = new Map<number, { x: number; z: number; nose: number; lights: { d: number; g: number; a: number }[] }>();
  for (let i = 0; i < 180 * 30; i++) { clock += 1 / 30; t.step(1 / 30, me); if (i % 15 === 0) t.populate(me);
    for (const c of t.cars) { assert.ok(Number.isFinite(c.x + c.z + c.y + c.yaw + c.speed), 'a number'); const old = was.get(c.id), nose = c.at + c.length / 2; if (old) { if (Math.hypot(c.x - old.x, c.z - old.z) > 1.2) jump++; for (const l of old.lights) if (old.nose <= l.d && nose > l.d && lightAt(clock, l.g, l.a) === 0) ran++; }
      was.set(c.id, { x: c.x, z: c.z, nose, lights: c.halts.filter(h => h.light).map(h => ({ d: h.d, g: h.light!.group, a: h.light!.axis })) }); }
    if (i % 30 === 0) for (const [k, c] of t.cars.entries()) { looks++; if (c.speed < 0.3) waited++; if (c.stuck > 45) slow++; if (!isl.all.at(c.x, c.z, 0.6).length) off++; for (const o of t.cars.slice(k + 1)) { const dx = o.x - c.x, dz = o.z - c.z, f = Math.abs(dx * -Math.sin(c.yaw) + dz * -Math.cos(c.yaw)), a = Math.abs(dx * -Math.cos(c.yaw) + dz * Math.sin(c.yaw)); if (Math.abs(o.y - c.y) < 2 && f < (o.length + c.length) / 2 - 0.6 && a < (o.width + c.width) / 2 - 0.35 && Math.cos(o.yaw - c.yaw) > 0.9) touching++; } } }
  const moved = [...start].map(([id, [a, b]]) => { const c = t.cars.find(o => o.id === id); return c ? Math.hypot(c.x - a, c.z - b) : 999; }).filter(d => d > 60).length; console.log(`${name}: ${t.cars.length} cars, ${moved} of ${start.size} went on, red ${ran}, waiting ${(waited / looks * 100).toFixed(0)}%, touching ${touching}, off ${off} of ${looks}, long stuck ${slow}, jumps ${jump}`);
  assert.ok(moved > start.size * 0.85, `${moved} of ${start.size} went on`); assert.ok(ran <= 2, `${ran} ran a red light`); assert.ok(waited / looks < 0.6); assert.ok(waited > 0, 'some wait at lights'); assert.ok(touching < looks * 0.004, `${touching} touching`); assert.ok(off < looks * 0.01, `${off} off the road`); assert.ok(slow < looks * 0.02, `${slow} stuck`); assert.equal(jump, 0);
});

test('sports cars are met now and then, never often, and go like it', () => {
  const list = DESIGNS.filter(d => d.sport); assert.equal(list.length, 10); let met = 0; for (let i = 0; i < 20000; i++) if (pick('saloon', (i + 0.5) / 20000).sport) met++; assert.ok(met / 20000 > 0.01 && met / 20000 < 0.05, `${met} in 20000`);
  for (const d of list) { const r = rideOf(d.id), s = specOf(r); assert.equal(r.group, 'sport'); assert.ok(Math.abs(kilowatts(s) - d.sport!.power) < d.sport!.power * 0.12, `${d.id} makes ${kilowatts(s).toFixed(0)} kW`); assert.ok(topSpeed(s) * 3.6 > 230); assert.ok(sprint(s) < 3.6, `${d.id} ${sprint(s)}`); }
});
test('every vehicle has a cabin of its kind', () => { const seen = new Set(RIDES.map(cabinOf)); assert.deepEqual([...seen].sort(), ['bus', 'car', 'cycle', 'electric', 'hybrid', 'lorry', 'moto', 'race', 'sport', 'van']); });

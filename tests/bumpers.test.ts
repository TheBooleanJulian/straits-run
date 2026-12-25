import { test } from 'node:test';
import assert from 'node:assert/strict';
(globalThis as any).document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => new Proxy({}, { get: () => () => {}, set: () => true }) }) };
const THREE = await import('three');
import { frameAt } from '@thebooleanjulian/world/roads/strip.ts';
import { addedGantries, placeGantries } from '../src/game/erp.ts';
import { DESIGNS } from '@thebooleanjulian/world/traffic/designs.ts';
import { fresh, knock } from '@thebooleanjulian/world/traffic/dents.ts';
import { BUMPER_OFF, tears } from '@thebooleanjulian/world/vehicle/damage.ts';
import { Debris, plainBumper } from '@thebooleanjulian/world/vehicle/debris.ts';
import { TUNER } from '@thebooleanjulian/world/vehicle/spec.ts';
import { net, place, setup, start } from './helpers.ts';
const { CarModel } = await import('@thebooleanjulian/world/vehicle/model.ts');
const { ErpGantries, SECOND, secondFrame } = await import('../src/game/gantries.ts');
const { bumperTops } = await import('@thebooleanjulian/world/traffic/fleet.ts');

test('a bumper needs a hard knock, or a lighter one on an end that is already crushed', () => {
  assert.equal(tears(BUMPER_OFF - 0.1, 0), false); assert.equal(tears(BUMPER_OFF, 0), true); assert.equal(tears(4, 0.45), true); assert.equal(tears(1, 0.5), false);
  const d = fresh(); knock(d, 0, 4, 0, 4.6); assert.ok(d.front > 0 && !d.frontOff); knock(d, 0, 9, 0, 4.6); assert.ok(d.frontOff && !d.rearOff);
  const side = fresh(); knock(side, 12, 0, 0, 4.6); assert.ok(!side.frontOff && !side.rearOff, 'a side-on knock leaves both on');
});

test('the player\'s bumpers come away whole, once each, and repair puts them back', () => {
  const car = new CarModel(TUNER), hl = TUNER.body.length / 2, seen = () => { let n = 0; car.group.traverseVisible(o => { if ((o as THREE.Mesh).isMesh) n++; }); return n; }, before = seen();
  for (const k of [0, 1] as const) { const b = car.shed(k)!; assert.ok(b, `bumper ${k}`); assert.ok(b.size.x > 1.5 && b.size.x < 1.95 && b.size.y > 0.25 && b.size.y < 0.6 && b.size.z > 0.3 && b.size.z < 0.6, `${k}: ${b.size.toArray().map(v => v.toFixed(2))}`);
    assert.ok(Math.abs(Math.abs(b.middle.z) - hl) < 0.35 && Math.sign(b.middle.z) === (k ? 1 : -1)); assert.equal(car.shed(k), null, 'only once'); }
  assert.notEqual(seen(), before); car.repair(); assert.equal(seen(), before); assert.ok(car.shed(0), 'can come off again after a repair');
});

test('a loose bumper lands on the road, stays on it, and is cleared once far behind', () => {
  const room = setup(), { strip: st, s } = place('TPE-E', 3000), f = frameAt(st, s); start(room, st, s - 40); const d = new Debris(room.world);
  d.add(plainBumper(1.7, 0.4, new THREE.Color(1, 0, 0), -1), { x: 1.7, y: 0.4, z: 0.3 }, { x: f.x, y: f.y + 0.6, z: f.z }, { x: 0, y: 0, z: 0, w: 1 }, { x: f.tx * 15, y: 2, z: f.tz * 15 }, { x: 4, y: 2, z: 3 });
  for (let k = 0; k < 120 * 6; k++) { room.world.step(); if (k % 2) d.update(1 / 60, { x: f.x, y: f.y, z: f.z }); }
  assert.equal(d.count, 1); const p = d.group.children[0].position, road = net.index.at(p.x, p.z, 1).map(h => h.y); assert.ok(road.some(y => p.y - y > -0.1 && p.y - y < 1), `bumper at ${p.y.toFixed(2)}, road ${road}`);
  d.update(0.1, { x: f.x + 1000, y: f.y, z: f.z }); assert.equal(d.count, 0);
});

test('every traffic car knows how high its bumpers reach, below its lamps', () => {
  for (const d of DESIGNS) if (d.body.type === 'car') for (const [k, y] of bumperTops(d).entries()) { assert.ok(y >= 0.42 && y <= 0.72, `${d.id} ${k}: ${y}`); }
});

test('ERP gantries stand in pairs, the second a little further along the same road', () => {
  const all = [...placeGantries(net), ...addedGantries(net)], pairs = all.filter(g => secondFrame(g)); assert.ok(pairs.length >= all.length - 4, `${pairs.length} of ${all.length}`);
  for (const g of pairs) { const f = secondFrame(g)!, d = (f.x - g.x) * g.tx + (f.z - g.z) * g.tz; assert.ok(d > SECOND * 0.8 && d < SECOND * 1.1, `${g.road}: ${d.toFixed(1)} m on`); }
  assert.doesNotThrow(() => new ErpGantries(all).time(510)); console.log(`# pairs ${pairs.length} of ${all.length}`);
});

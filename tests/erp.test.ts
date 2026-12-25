import { test } from 'node:test';
import assert from 'node:assert/strict';
import { charge, CLOCK, placeGantries, Toll } from '../src/game/erp.ts';
import { frameAt } from '@thebooleanjulian/world/roads/strip.ts';
import { net } from './helpers.ts';

const gantries = placeGantries(net);
test('every mapped ERP gantry spans a road', () => {
  assert.equal(gantries.length, net.gantries.length);
  for (const g of gantries) { assert.ok(g.strip.kind !== 'turnaround' && !g.strip.junction, g.strip.id); assert.ok(net.gantries.some(([x, z]) => Math.hypot(x - g.x, z - g.z) < g.half + 6), `${g.road} is far from its mapped spot`); }
});
test('gantries charge at peak hours only, and passing one is noticed but costs nothing', () => {
  for (const g of gantries) { assert.equal(charge(g, CLOCK.day), 0); assert.equal(charge(g, CLOCK.night), 0); assert.ok(charge(g, CLOCK.morning) <= 6 && charge(g, CLOCK.sunset) <= 6); }
  assert.ok(gantries.some(g => charge(g, CLOCK.morning) >= 3) && gantries.some(g => charge(g, CLOCK.sunset) >= 3), 'some gantries charge a peak rate');
  const g = gantries.find(q => q.strip.kind === 'carriageway' && charge(q, CLOCK.morning) > 0)!, toll = new Toll(gantries);
  let seen = null; for (let s = g.s - 50; s < g.s + 20 && !seen; s += 3) seen = toll.pass(g.strip, s, CLOCK.morning);
  assert.ok(seen && seen.gantry === g && seen.amount === charge(g, CLOCK.morning)); assert.equal(toll.count, 1);
  assert.equal(toll.pass(g.strip, g.s + 23, CLOCK.morning), null, 'charged once'); assert.ok(frameAt(g.strip, g.s).half > 3);
});

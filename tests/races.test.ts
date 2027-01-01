import assert from 'node:assert/strict';
import { test } from 'node:test';
import { paceFor, Race, Trace } from '../src/game/race.ts';
import { COURSES } from '../src/game/routes.ts';
import { between } from '../src/ui/racing.ts';
import { spotAt } from '@thebooleanjulian/world/roads/route.ts';
import { frameAt } from '@thebooleanjulian/world/roads/strip.ts';
import { Traffic } from '@thebooleanjulian/world/traffic/traffic.ts';
import { LEGACY, rideName, rideOf, RIDES, specOf } from '../src/vehicle/garage.ts';
import { sprint, topSpeed } from '@thebooleanjulian/world/vehicle/ratings.ts';
import { TUNER } from '@thebooleanjulian/world/vehicle/spec.ts';
import { net } from './helpers.ts';

test('the gap is how long after one racer the other passes the same spot', () => {
  const a = new Trace(); for (let t = 0; t <= 60; t += 0.1) a.note(100 + 30 * t, t); assert.ok(Math.abs(a.at(1000)! - 30) < 0.05); assert.equal(a.at(50), null); assert.equal(a.at(5000), null);
  const race = new Race(net, COURSES[0], new Traffic(net.index, null), { slot: 1, foes: [{ id: 5, name: 'Mei' }], go: performance.now() - 1000 }), over = (d: number) => { const p = spotAt(race.route, d), f = frameAt(p.strip, p.s); return net.index.at(f.x, f.z, 0.5).filter(h => Math.abs(h.y - f.y) < 1.5); };
  // Mei leads by 90 m, and both do 30 m/s: three seconds.
  const go = performance.now(), real = performance.now.bind(performance); let t = 0; performance.now = () => go + t * 1000; try { for (t = 0; t < 20; t += 1 / 30) { race.see(5, over(90 + 40 + 30 * t)); race.step(1 / 30, over(40 + 30 * t)); } } finally { performance.now = real; }
  const mei = race.standings.find(s => s.name === 'Mei')!; assert.equal(race.position, 2); assert.ok(Math.abs(mei.d - race.d - 90) < 8, `${mei.d - race.d} m`); assert.ok(mei.gap !== null && Math.abs(mei.gap - 3) < 0.4, `${mei.gap} s`);
  assert.equal(between(42.4, 1.34), '42 m, 1.3 s'); assert.equal(between(-1530, null), '1.5 km'); assert.equal(between(333, 12), '335 m, 12.0 s');
});
test('two players in a versus race agree on who is ahead: on the grid, after a page was paused, and in a close finish', () => {
  const t = new Traffic(net.index, null), go = performance.now(), a = new Race(net, COURSES[0], t, { slot: 0, foes: [{ id: 2, name: 'Ben' }], go }), b = new Race(net, COURSES[0], t, { slot: 1, foes: [{ id: 1, name: 'Ann' }], go }), over = (d: number) => { const p = spotAt(a.route, d), f = frameAt(p.strip, p.s); return net.index.at(f.x, f.z, 0.5).filter(h => Math.abs(h.y - f.y) < 1.5); };
  assert.deepEqual([a.position, b.position], [1, 2], 'on the grid, before either has seen the other');
  const real = performance.now.bind(performance); let at = 0; performance.now = () => go + at * 1000; try {
    for (at = 0; at < 10; at += 1 / 15) { b.step(1 / 15, over(30 * at)); b.see(1, over(20 + 30 * at)); a.step(1 / 15, over(20 + 30 * at)); a.see(2, over(30 * at)); } assert.deepEqual([a.position, b.position], [1, 2]);
    // Ann's page is paused while Ben goes by and far on.
    for (; at < 50; at += 1 / 15) { b.step(1 / 15, over(30 * at)); b.see(1, over(320)); } assert.equal(b.position, 1); a.step(1 / 15, over(320)); a.see(2, over(30 * at)); assert.equal(a.position, 2, 'found again, 1.2 km on');
    a.finish = 200.1; b.finish = 200.05; a.hear([[2, 200_210]], [1, 2], 200_190); b.hear([[1, 200_190]], [1, 2], 200_210); assert.deepEqual([a.position, b.position], [1, 2], 'by the one clock that timed them both'); assert.equal(a.standings[0].time, 200.19);
  } finally { performance.now = real; }
});
test('the starter car is an ordinary saloon: slower than any race or sports car', () => {
  assert.ok(sprint(TUNER) > 3.5 && topSpeed(TUNER) * 3.6 < 225, `${sprint(TUNER)} s, ${topSpeed(TUNER) * 3.6} km/h`); for (const r of RIDES.filter(o => (o.group === 'race' || o.group === 'sport') && o.design!.power !== 'hybrid')) { const s = specOf(r); assert.ok(sprint(s) < sprint(TUNER), r.name); assert.ok(topSpeed(s) > topSpeed(TUNER) * 0.97, `${r.name} ${topSpeed(s) * 3.6}`); }
});
test('rivals suit the vehicle: close to a race car’s pace against one, and far slower against a bus', () => {
  const pace = (id: string) => paceFor(topSpeed(specOf(rideOf(id)))); assert.ok(pace('race-farah') > 0.95 && pace('') < 1 && pace('') > 0.8, `${pace('race-farah')} ${pace('')}`); const bus = RIDES.find(r => r.group === 'bus')!; assert.ok(pace(bus.id) < 0.5); const t = new Traffic(net.index, null), race = new Race(net, COURSES[0], t, null, 0.5); assert.ok(race.rivals.every(r => r.racer.top < 30)); t.retire();
});
test('times from the old starter car are named apart, and nobody can pick it', () => { assert.equal(rideName(LEGACY), 'Doyoda Aldis (Legacy)'); assert.equal(rideName('aldis-own'), 'Doyoda Aldis 1.6L Petrol'); assert.ok(!RIDES.some(r => r.id === LEGACY)); });

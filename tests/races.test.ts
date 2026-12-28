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
test('the starter car is an ordinary saloon: slower than any race or sports car', () => {
  assert.ok(sprint(TUNER) > 3.5 && topSpeed(TUNER) * 3.6 < 225, `${sprint(TUNER)} s, ${topSpeed(TUNER) * 3.6} km/h`); for (const r of RIDES.filter(o => (o.group === 'race' || o.group === 'sport') && o.design!.power !== 'hybrid')) { const s = specOf(r); assert.ok(sprint(s) < sprint(TUNER), r.name); assert.ok(topSpeed(s) > topSpeed(TUNER) * 0.97, `${r.name} ${topSpeed(s) * 3.6}`); }
});
test('rivals suit the vehicle: close to a race car’s pace against one, and far slower against a bus', () => {
  const pace = (id: string) => paceFor(topSpeed(specOf(rideOf(id)))); assert.ok(pace('race-farah') > 0.95 && pace('') < 1 && pace('') > 0.8, `${pace('race-farah')} ${pace('')}`); const bus = RIDES.find(r => r.group === 'bus')!; assert.ok(pace(bus.id) < 0.5); const t = new Traffic(net.index, null), race = new Race(net, COURSES[0], t, null, 0.5); assert.ok(race.rivals.every(r => r.racer.top < 30)); t.retire();
});
test('times from the old starter car are named apart, and nobody can pick it', () => { assert.equal(rideName(LEGACY), 'Doyoda Aldis (legacy)'); assert.equal(rideName('aldis-own'), 'Doyoda Aldis 1.6L Petrol'); assert.ok(!RIDES.some(r => r.id === LEGACY)); });

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { around, fills, isBusy, trafficOf } from '../src/game/density.ts';
import { densityOf, MOST_CARS, TIMES } from '@thebooleanjulian/world/core/quality.ts';
import { plan } from '../src/game/route.ts';
import { progress, spotAt } from '@thebooleanjulian/world/roads/route.ts';
import { clockText, Race } from '../src/game/race.ts';
import { COURSES } from '../src/game/routes.ts';
import { frameAt } from '@thebooleanjulian/world/roads/strip.ts';
import { Traffic, type Vehicle } from '@thebooleanjulian/world/traffic/traffic.ts';
import { net } from './helpers.ts';

/** True when two vehicles' footprints overlap. */
function overlap(a: Vehicle, b: Vehicle): boolean {
  if (Math.abs(a.y - b.y) > 2.5 || Math.hypot(a.x - b.x, a.z - b.z) > (a.length + b.length) / 2) return false;
  const fx = -Math.sin(a.yaw), fz = -Math.cos(a.yaw), dx = b.x - a.x, dz = b.z - a.z; return Math.abs(dx * fx + dz * fz) < (a.length + b.length) / 2 - 0.1 && Math.abs(-dx * fz + dz * fx) < (a.width + b.width) / 2 - 0.15;
}
const dice = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
test('every course runs from A to B on open roads, without gaps', () => {
  for (const c of COURSES) { const r = plan(net, c.from, c.to); assert.ok(r.length > 4000 && r.length < 20000, `${c.id} is ${r.length} m`); const seen = new Set<string>();
    for (const l of r.legs) { assert.ok(l.b > l.a && !l.strip.dead, `${c.id}: ${l.strip.id}`); assert.ok(!seen.has(l.strip.id), `${c.id} uses ${l.strip.id} twice`); seen.add(l.strip.id); }
    let before = 0; for (let d = 0; d < r.length; d += 10) { const p = spotAt(r, d), f = frameAt(p.strip, p.s), at = progress(r, net.index.at(f.x, f.z, 0.5).filter(h => Math.abs(h.y - f.y) < 1.5), before); assert.ok(at !== null && Math.abs(at - d) < 45, `${c.id} at ${d}: ${at}`); before = at; } }
});
/* The player drives the route at a steady speed among real traffic; the rivals must all get there without help. */
for (const [k, c] of COURSES.entries()) test(`rivals finish: ${c.name}`, () => {
  const t = new Traffic(net.index, null, dice(k + 7)), race = new Race(net, c, t), DT = 1 / 30; t.target = 34; let d = race.d, stuck = 0; const touched = new Set<string>(), place = race.position; assert.equal(place, 6);
  const me = () => { const p = spotAt(race.route, d), f = frameAt(p.strip, p.s), v = race.started ? 38 : 0; return { x: f.x, y: f.y, z: f.z, vx: f.tx * v, vz: f.tz * v, length: 4.6, width: 1.8 }; };
  t.populate(me(), true); for (let i = 0; i < 30 * 900 && (race.finish === null || race.rivals.some(r => r.time === null)); i++) { if (race.started) d = Math.min(race.route.length + 20, d + 38 * DT); const p = me(); if (i % 15 === 0) t.populate(p); t.step(DT, { ...p, y: p.y + 30 }); race.step(DT, net.index.at(p.x, p.z, 0.5).filter(h => Math.abs(h.y - p.y) < 1.5)); for (const r of race.rivals) { if (r.car.still > 6 && race.clock > 8) stuck++; if (i % 3 === 0 && r.time === null) for (const o of t.cars) if (o !== r.car && overlap(r.car, o)) touched.add(`${r.racer.name} ${r.car.strip.id}@${r.car.s.toFixed(0).slice(0, -2)}xx lane ${r.car.lane}>${r.car.want} v${r.car.speed.toFixed(0)} / ${o.racer?.name ?? o.kind.id} ${o.strip.id} lane ${o.lane}>${o.want} v${o.speed.toFixed(0)}`); } }
  const times = race.rivals.map(r => r.time); assert.ok(times.every(x => x !== null), `not finished: ${race.rivals.filter(r => r.time === null).map(r => `${r.racer.name} on ${r.car.strip.id}@${r.car.s.toFixed(0)} leg ${r.racer.leg}`)}`);
  assert.equal(stuck, 0, 'a rival got stuck'); const pace = times.map(x => race.route.length / x! * 3.6); assert.ok(Math.min(...pace) > 100 && Math.max(...pace) < 200, pace.map(p => p.toFixed(0)).join()); assert.ok(race.finish !== null);
  if (process.env.SAY) for (const x of touched) console.log('  touch', x);
  if (process.env.SAY) console.log(c.id, times.map(x => clockText(x!)).join(' '), 'average km/h', pace.map(p => p.toFixed(0)).join(' '));
});
test('the clock reads well', () => { assert.equal(clockText(83.456), '1:23.46'); assert.equal(clockText(59.999), '1:00.00'); });

test('a versus race has the traffic of driving alone, and as much more or less as its host asks for', () => {
  for (const t of TIMES) {
    const alone = densityOf(t), cars = (b: Parameters<typeof trafficOf>[1]) => around(trafficOf(t, b), { versus: {} }); assert.deepEqual(trafficOf(t), alone); assert.deepEqual(cars('normal'), around(alone, null), `${t}: as when driving alone`);
    const all = (['off', 'light', 'normal', 'high', 'max'] as const).map(b => cars(b).cars); assert.equal(all[0], 0); assert.equal(trafficOf(t, 'off').town, 0); for (let k = 1; k < all.length; k++) assert.ok(all[k] > all[k - 1], `${t}: ${all}`); assert.ok(all[4] >= 300 && all[4] <= MOST_CARS); assert.ok(trafficOf(t, 'max').space < alone.space, 'closer together, or they would not fit');
  }
  assert.ok(around(densityOf('sunset'), { versus: null }).cars <= 42, 'against the game the roads stay clearer'); assert.ok(isBusy('max') && !isBusy('toString') && !isBusy(3));
});

test('at the start of a versus race one page, and only one, fills the road for everyone', () => { for (const paused of [true, false]) { assert.deepEqual([0, 1, 2, 3].filter(slot => fills({ slot }, paused)), [0]); assert.equal(fills(null, paused), paused); } });

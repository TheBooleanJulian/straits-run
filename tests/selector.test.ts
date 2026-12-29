import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { classOf, MAKES, NO_MAKE, RIDES, rideName, rideOf, specOf, type Ride } from '../src/vehicle/garage.ts';
import { figures, frameFor, gridStep, modelsOf, nextModel, placeOf, slugOf, Visit } from '../src/vehicle/selector.ts';
import { RATINGS, ratings } from '@thebooleanjulian/world/vehicle/ratings.ts';

test('every vehicle is reached through the selector: its maker, then the arrows, then its powertrain', () => {
  const seen = new Set<Ride>();
  for (const m of MAKES) { const count = modelsOf(m.name).length; let at = m.rides[0]; for (let k = 0; k < count; k++) { const { models, at: here } = placeOf(at); for (const r of models[here].rides) seen.add(r); at = nextModel(at, 1); } assert.equal(at, m.rides[0], `${m.name} comes round to its first model`); }
  assert.deepEqual(RIDES.filter(r => !seen.has(r)).map(r => r.id), []); assert.equal(seen.size, RIDES.length);
  assert.ok([...seen].some(r => r.make === NO_MAKE)); assert.equal([...seen].filter(r => r.group === 'taxi').length, 14); assert.equal([...seen].filter(r => r.group === 'race').length, 5);
});

test('the arrows undo each other, stay with the maker, and work from any powertrain', () => {
  for (const r of RIDES) { const on = nextModel(r, 1); assert.equal(on.make, r.make); assert.equal(nextModel(on, -1).model, r.model); }
});

test('the ways to drive a model can be told apart by the words on their buttons', () => {
  for (const m of MAKES) for (const { name, rides } of modelsOf(m.name)) if (rides.length > 1) { assert.equal(new Set(rides.map(r => r.trim)).size, rides.length, `${m.name} ${name}`); for (const r of rides) assert.ok(r.trim, r.id); }
});

test('makers have emblem files of their own, named in plain letters', () => {
  assert.equal(slugOf('Merzedes-Bens'), 'merzedes-bens'); assert.equal(slugOf('Astin Martyn'), 'astin-martyn'); assert.equal(slugOf('Other'), 'other');
  const slugs = MAKES.map(m => slugOf(m.name)); assert.equal(new Set(slugs).size, MAKES.length); for (const s of slugs) assert.match(s, /^[a-z0-9-]+$/);
});

test('the figures shown are those the vehicle is driven with', () => {
  for (const r of RIDES) { const s = specOf(r), q = ratings(s), f = figures(r, s); assert.deepEqual(f.map(o => o.name), [...RATINGS]); for (const o of f) { assert.equal(o.value, q[o.name]); assert.ok(o.text && !/NaN|undefined/.test(o.text), `${r.id} ${o.text}`); } if (r.variant) assert.equal(f[0].text, `${Math.round(r.variant.kw)} kW`, r.id); assert.ok(classOf(r)); }
  const bike = rideOf('roadbike'); assert.ok(figures(bike, specOf(bike)).every(o => !o.label && !/kW/.test(o.text)), 'nothing is claimed for a bicycle that it never does');
  const kross = rideOf('kross-18h'), quick = figures(kross, specOf(kross))[1]; assert.equal(quick.label, '0-60 km/h', 'the time says which speed it is to'); assert.match(quick.text, /^\d+\.\d s$/);
});

test('arrow keys walk over the grid of makers and never leave it', () => {
  assert.equal(gridStep(0, 'ArrowRight', 3, 30), 3); assert.equal(gridStep(4, 'ArrowLeft', 3, 30), 1); assert.equal(gridStep(0, 'ArrowDown', 3, 30), 1); assert.equal(gridStep(0, 'ArrowUp', 3, 30), 0); assert.equal(gridStep(7, 'End', 3, 30), 29); assert.equal(gridStep(7, 'Home', 3, 30), 0);
  assert.equal(gridStep(26, 'ArrowRight', 4, 30), 29, 'into a last column that is short'); assert.equal(gridStep(29, 'ArrowRight', 4, 30), 29); assert.equal(gridStep(28, 'ArrowRight', 4, 30), 28);
  for (const rows of [1, 2, 3, 5]) for (let k = 0; k < 30; k++) for (const key of ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']) { const to = gridStep(k, key, rows, 30); assert.ok(to >= 0 && to < 30); }
});

test('a vehicle fits in the free part of the picture on a wide screen, a phone upright and a phone on its side', () => {
  const screens = [[1704 / 923, { left: 0, right: 1, top: 0.07, bottom: 0.68 }], [390 / 844, { left: 0, right: 1, top: 0.07, bottom: 0.6 }], [844 / 390, { left: 0.36, right: 1, top: 0.14, bottom: 0.86 }]] as const;
  for (const [aspect, free] of screens) for (const [length, height, reach] of [[4.6, 1.45, 13.4], [1.8, 1.7, 13.4], [12, 4.4, 27.4]]) {
    const f = frameFor(length, height, aspect, free, 1, reach), t = Math.tan((f.fov * Math.PI) / 360), near = f.away - 0.01; assert.ok(f.away <= reach && f.fov <= 75);
    assert.ok(length / 2 / (near * t * aspect) <= free.right - free.left, `${length} m is ${(length / 2 / (near * t * aspect)).toFixed(2)} wide at ${aspect.toFixed(2)}`); assert.ok(height / 2 / (near * t) <= free.bottom - free.top);
  }
});

test('the Kross is called the Doyoda Kross, and keeps its ids and its times', () => {
  const two = RIDES.filter(r => r.design?.id === 'kross'); assert.deepEqual(two.map(r => r.id), ['kross-18h', 'kross-20']); for (const r of two) { assert.equal(r.make, 'Doyoda'); assert.equal(r.model, 'Kross'); }
  assert.deepEqual(two.map(r => r.name), ['Doyoda Kross 1.8L Hybrid', 'Doyoda Kross 2.0L Petrol']); assert.equal(rideName('kross-20'), 'Doyoda Kross 2.0L Petrol'); assert.equal(rideName('kross'), 'Doyoda Kross (Legacy)'); assert.equal(rideOf('kross').id, 'kross-18h');
});

test('the page has every part of the garage that its code asks for', () => {
  const page = readFileSync('index.html', 'utf8'), code = readFileSync('src/ui/garage.ts', 'utf8'), ids = [...code.matchAll(/\$(?:<\w+>)?\('([a-z-]+)'\)/g)].map(m => m[1]); assert.ok(ids.length > 20);
  for (const id of new Set([...ids, 'g-left', 'g-right', 'g-hazard', 'g-brake', 'g-high', 'open-colour', 'open-lights', 'open-upgrades', 'pane-colour', 'pane-lights', 'pane-upgrades'])) assert.equal(page.split(`id="${id}"`).length, 2, id);
});

test('only driving a vehicle changes the one the player has: leaving the garage gives back what they came with', () => {
  const [mine, seen, other] = [rideOf('kross-20'), rideOf('karrera'), rideOf('zitaro-64d')]; let on: Ride = mine; const saved: string[] = [], visit = new Visit({ on: () => on, take: r => { on = r; }, save: r => saved.push(r.id) });
  visit.start(); on = seen; on = other; visit.end(); assert.equal(on, mine); assert.deepEqual(saved, [], 'looking saves nothing');
  visit.start(); on = seen; visit.end(seen); assert.equal(on, seen); assert.deepEqual(saved, ['karrera']);
  visit.start(); on = other; visit.end(); assert.equal(on, seen, 'the one driven last is the one to come back to'); visit.end(); assert.equal(on, seen); assert.deepEqual(saved, ['karrera']);
});

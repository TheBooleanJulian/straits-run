import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { classOf, MAKES, NO_MAKE, RIDES, rideName, rideOf, specOf, type Ride } from '../src/vehicle/garage.ts';
import { figures, gridStep, modelsOf, nextModel, placeOf, sectionsOf, slugOf, typeOf, Visit } from '../src/vehicle/selector.ts';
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

test('sorted by type, every vehicle is in one type only and is reached through it: its type, then the arrows, then its powertrain', () => {
  const types = sectionsOf('type'), seen: Ride[] = []; assert.equal(types.flatMap(t => t.rides).length, RIDES.length); assert.equal(new Set(types.flatMap(t => t.rides)).size, RIDES.length);
  for (const t of types) { let at = t.rides[0]; const count = modelsOf(t.id, 'type').length; for (let k = 0; k < count; k++) { const { models, at: here } = placeOf(at, 'type'); seen.push(...models[here].rides); at = nextModel(at, 1, 'type'); assert.equal(typeOf(at), t.id, 'the arrows stay within the type'); } assert.equal(at, t.rides[0], `${t.name} comes round to its first model`); }
  assert.equal(seen.length, RIDES.length); assert.equal(new Set(seen).size, RIDES.length);
  for (const r of RIDES) assert.equal(nextModel(nextModel(r, 1, 'type'), -1, 'type').model, r.model);
});

test('the types are the garage\'s own, with police, fire, ambulance and army vehicles together', () => {
  assert.deepEqual(sectionsOf('type').map(t => t.name), ['Saloons', 'SUVs', 'Emergency and army', 'Buses', 'Taxis', 'MPVs', 'Sports cars', 'Race cars', 'Vans and pickups', 'Lorries', 'Motorcycles', 'Bicycles', 'E-scooters']);
  for (const id of ['kruze-police-18', 'rav-police-25h', 'ambul-20d', 'fireeng-69d', 'redscorpyon-04', 'pump-ladder-93d', 'fivetonner-69d', 'r1250-police-125']) assert.equal(typeOf(rideOf(id)), 'emergency', id);
  for (const [id, type] of [['kross-20', 'suv'], ['taxi-konna-ev', 'taxi'], ['schoolbus-78d', 'bus'], ['tow-52d', 'lorry'], ['race-mei', 'race'], ['hyace-27l', 'van']]) assert.equal(typeOf(rideOf(id)), type, id);
  for (const r of RIDES) if (/patrol|police|ambulance|fire engine|ladder/i.test(r.name)) assert.equal(typeOf(r), 'emergency', r.id);
});

test('two makers\' models are never run together in a type, nor a race car with the saloon it is built on', () => {
  for (const t of sectionsOf('type')) for (const m of modelsOf(t.id, 'type')) { assert.equal(new Set(m.rides.map(r => r.make)).size, 1); if (m.rides.length > 1) assert.equal(new Set(m.rides.map(r => r.trim)).size, m.rides.length, m.name); }
  assert.deepEqual(modelsOf('saloon', 'type').find(m => m.name === 'Dreier')!.rides.map(r => r.id), ['dreier-20t', 'dreier-30t']);
});

test('sorting by make is what it was, and every type has a picture of its own', () => {
  assert.deepEqual(sectionsOf('make').map(m => m.name), MAKES.map(m => m.name)); for (const r of RIDES) assert.deepEqual(placeOf(r, 'make'), placeOf(r));
  assert.deepEqual(readdirSync('public/kinds').sort(), sectionsOf('type').map(t => `${t.id}.svg`).sort()); for (const t of sectionsOf('type')) { assert.ok(existsSync(`public/kinds/${t.id}.svg`)); assert.doesNotMatch(readFileSync(`public/kinds/${t.id}.svg`, 'utf8'), /<(image|text|style|script|foreignObject)\b|href=|url\(|NaN|undefined/); }
});

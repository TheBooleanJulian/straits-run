import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import RAPIER from '@dimforge/rapier3d-compat';
import { spotAt } from '../src/game/junctions.ts';
import { bays, endOf, FULL, LOT, lots, type ParkingFile } from '../src/game/parking.ts';
import { streetStrip } from '../src/game/streets.ts';
import { StripIndex } from '../src/roads/strip.ts';
import { buildStreets } from '../src/roads/street-chunk.ts';
import { ParkedCars } from '../src/traffic/parked.ts';
import { asTagged, lotOf } from '../tools/parking.ts';
import { DT, island, land } from './helpers.ts';
const file = JSON.parse(readFileSync(new URL('../public/map/parking.json', import.meta.url), 'utf8')) as ParkingFile, isl = island(), streets = [...isl.tiles].flatMap(([key, tile]) => tile.streets.filter(s => file[s.id]).map(s => ({ key, tile, s, st: streetStrip(s, land, bays(file, s.id)) })));
const player = (x: number, z: number) => ({ x, y: 1, z, vx: 0, vz: 0, length: 4.6, width: 1.8 });

test('thousands of lots, clear of every other road, junction and crossing, and most of them taken', t => {
  assert.equal(streets.length, Object.keys(file).length); let n = 0, full = 0; for (const { s, st } of streets) { const end = st.s[st.n - 1]; for (const b of st.street!.park!) { assert.ok(b.from > (st.street!.mouths?.[0] ?? 0) + 5 && endOf(b) < end - (st.street!.mouths?.[1] ?? 0) - 5, `${s.name}`); assert.ok(!st.street!.cross?.some(c => c.s > b.from - 5 && c.s < endOf(b) + 5)); assert.ok([...st.s].some(v => Math.abs(v - b.from) < 0.55) && [...st.s].some(v => Math.abs(v - endOf(b)) < 0.55), `${s.name}: no point at the end of its lots`); }
    for (const l of lots(st, s.id, spotAt)) { n++; if (l.taken) full++; const other = isl.all.at(l.x, l.z, 0.2).filter(h => h.strip.id !== st.id && Math.abs(h.strip.up[h.i] - l.up) < 2); assert.equal(other.length, 0, `${s.name}: a lot on ${other[0]?.strip.id}`); } }
  t.diagnostic(`${n} lots, ${full} taken`); assert.ok(n > 8000 && Math.abs(full / n - FULL) < 0.02);
});
test('where there are lots, the kerb steps back behind them', () => {
  const o = streets.find(q => q.s.name === 'Jalan Lembah Thomson')!, b = o.st.street!.park![0], i = [...o.st.s].findIndex(v => v > b.from + 20), index = new StripIndex([o.st]), m = buildStreets([{ strip: o.st, from: i, to: i + 1 }], index, 0, 0), far = (v: number[], by: number) => { let most = 0; for (let k = 0; k < v.length; k += by) { const h = index.at(v[k], v[k + 2], 20)[0]; if (h && Math.sign(h.lateral) === b.side) most = Math.max(most, Math.abs(h.lateral) - h.strip.half[h.i]); } return most; };
  assert.ok(Math.abs(far(m.patch.pos, 3) - LOT[b.kind].deep) < 0.1); assert.ok(far(m.solid.pos, 3) > LOT[b.kind].deep + 0.25); assert.ok(m.patch.mark.filter((_, k) => k % 4 === 0).every(k => k === 5));
});
test('a parked car stands still until it is hit, then slides and sounds its alarm for a while', () => {
  const o = streets.find(q => q.s.name === 'Jalan Lembah Thomson')!, world = new RAPIER.World({ x: 0, y: -9.81, z: 0 }); world.timestep = DT; const p = new ParkedCars(isl.all, land, world), sq = { key: o.key, x: 0, z: 0, tile: { ...o.tile, streets: [o.s] }, strips: [o.st] }; p.add(sq as never); const l = lots(o.st, o.s.id, spotAt).find(q => q.taken)!, me = player(l.x + 6, l.z + 6); p.populate(me); assert.ok(p.cars.length > 10);
  const run = (n: number) => { for (let i = 0; i < n; i++) { p.step(DT, me); world.step(); p.after(); } }, c = p.cars.find(q => q.lot.x === l.x && q.lot.z === l.z)!; run(240); assert.equal(c.x, l.x); assert.equal(p.astray.length, 0); assert.ok(!c.hazard && c.body);
  const fx = -Math.sin(c.yaw), fz = -Math.cos(c.yaw); p.step(DT, me); c.body!.setLinvel({ x: fz * 5, y: 0, z: -fx * 5 }, true); /* as a blow does, inside the physics step */ world.step(); p.after(); run(60); assert.ok(c.hazard, 'no alarm'); assert.ok(c.honk?.why === 'alarm'); run(240); assert.ok(!c.loose); const d = Math.hypot(c.x - l.x, c.z - l.z); assert.ok(d > 0.3 && d < 6, `${d}`); assert.ok(p.astray.includes(c)); run(120 * 14); assert.ok(!c.hazard);
  p.drop(sq as never); assert.equal(p.cars.length, 0); p.populate(me); assert.equal(p.cars.length, 0);
});
test('reads both styles of parking tag, and leaves out lots for lorries', () => {
  assert.deepEqual(asTagged({ 'parking:lane:both': 'parallel' }), { left: 0, right: 0 }); assert.deepEqual(asTagged({ 'parking:left': 'lane', 'parking:left:orientation': 'perpendicular', 'parking:right': 'no' }), { left: 1, right: null }); assert.deepEqual(asTagged({ 'parking:lane:left': 'no_stopping', 'parking:lane:right': 'parallel', 'parking:condition:right:vehicles': 'hgv' }), { left: null, right: null });
});
test("reads a lot's outline from URA's file, and only car lots", () => {
  const ring = [[0, 0], [5.4, 0], [5.4, 2.4], [0, 2.4], [0, 0]], plan = (lat: number, lon: number): [number, number] => [lon, lat], f = (TYPE: string) => ({ type: 'Feature', properties: { TYPE, LOT_NO: '12' }, geometry: { type: 'Polygon', coordinates: [ring] } }), l = lotOf(f('Car Lots'), plan)!;
  assert.ok(Math.abs(l.x - 2.7) < 1e-9 && Math.abs(l.z - 1.2) < 1e-9 && Math.abs(l.tx) > 0.99); assert.equal(lotOf(f('Motorcycle Lots'), plan), null); assert.equal(lotOf({ ...f('Car Lots'), properties: { TYPE: 'Car Lots', PARKING_PL: 'East Coast Park E1 Off Street' } }, plan), null, 'not a roadside lot'); assert.ok(lotOf({ properties: { Description: '<table><tr><th>TYPE</th> <td>Car Lots</td></tr></table>' }, geometry: { type: 'MultiPolygon', coordinates: [[ring]] } }, plan)); assert.equal(lotOf({ properties: {} }, plan), null);
});

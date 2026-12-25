import { test } from 'node:test';
import assert from 'node:assert/strict';
import { airCut, dopplerShift, SOUND } from '@thebooleanjulian/world/audio/carsound.ts';
import { hornFor } from '@thebooleanjulian/world/audio/horns.ts';
import { frameAt } from '@thebooleanjulian/world/roads/strip.ts';
import { calm, FLASH, HONK, isOn, react, type Outburst, type Seen } from '@thebooleanjulian/world/traffic/temper.ts';
import { KINDS, laneAt, RIDERS, Traffic } from '@thebooleanjulian/world/traffic/traffic.ts';
import { net, place } from './helpers.ts';

const DT = 0.1, half = () => 0.5;
/** A driver doing 20 m/s in a middle lane, with the player far off to one side. */
const seen = (o: Partial<Seen> = {}): Seen => ({ ahead: 30, across: 6, mine: 20, theirs: 20, lane: 1, night: false, hit: false, ...o });
/** Runs a driver for some seconds and lists what it did and when. */
function watch(seconds: number, see: (t: number) => Partial<Seen>, eager = 1) {
  const m = calm(), did: (Outburst & { t: number })[] = [];
  for (let k = 0; k < seconds / DT; k++) { const o = react(m, seen(see(k * DT)), DT, eager, half); if (o) did.push({ ...o, t: k * DT }); }
  return did;
}
const loud = (o: Outburst) => (o.horn ?? []).reduce((a, s, k) => a + (k % 2 ? 0 : s), 0);

test('a driver left alone, or followed at a sensible distance, stays quiet', () => {
  assert.deepEqual(watch(120, () => ({})), []);
  assert.deepEqual(watch(120, () => ({ across: 0, ahead: 35 })), [], 'the player ahead in the middle lane, well clear');
});
test('cutting in close gets the horn, and the closer and faster it is the longer the horn', () => {
  const cut = (ahead: number, theirs: number) => watch(3, t => (t < 1 ? {} : { across: 0, ahead, theirs }));
  const near = cut(6, 18), rude = cut(1, 10), far = cut(30, 20);
  assert.ok(near[0]?.horn, 'a horn for a close cut-in'); assert.ok(near[0].t >= 1 && near[0].t < 1.5, 'straight away');
  assert.ok(loud(rude[0]) > loud(near[0]), `${loud(rude[0])} s against ${loud(near[0])} s`); assert.deepEqual(far, [], 'plenty of room: nothing');
});
test('dawdling in the fast lane gets a flash first, and more of it later; in other lanes nothing', () => {
  const hog = { across: 0, ahead: 20, mine: 18, theirs: 18 }, did = watch(30, () => ({ ...hog, lane: 0 }));
  assert.equal(did[0].flash, FLASH.twice); assert.equal(did[0].horn, undefined, 'lights before horn'); assert.ok(did[0].t > 2.9, `after ${did[0].t} s`); assert.equal(did[1].flash, FLASH.many);
  assert.deepEqual(watch(30, () => ({ ...hog, lane: 1 })), []);
});
test('being hit gets a long horn, and one outburst is not followed straight by another', () => {
  const did = watch(12, t => ({ hit: Math.abs(t - 1) < 0.01 }));
  assert.equal(did[0].why, 'hit'); assert.ok(loud(did[0]) >= 2, `${loud(did[0])} s`); assert.ok(did.length === 1 || did[1].t - did[0].t > 4);
});
test('blocking a clear road is put up with for a few seconds', () => {
  const did = watch(20, () => ({ across: 0, ahead: 5, mine: 0, theirs: 0 })); assert.ok(did.length && did[0].t > 4 && did[0].t < 8, `first at ${did[0]?.t}`);
});
test('patterns switch on and off in turn', () => {
  assert.equal(isOn(HONK.double, -0.1), false); assert.equal(isOn(HONK.double, 0.1), true); assert.equal(isOn(HONK.double, 0.3), false); assert.equal(isOn(HONK.double, 0.5), true); assert.equal(isOn(HONK.double, 0.7), false);
});
test('sound carries as it should: pitch up on the way in, down on the way out, duller with distance', () => {
  assert.equal(dopplerShift(0), 1); assert.ok(Math.abs(dopplerShift(30) - SOUND / (SOUND - 30)) < 1e-9); assert.ok(dopplerShift(-30) < 1); assert.ok(Number.isFinite(dopplerShift(1000)) && dopplerShift(1000) < 2);
  assert.ok(airCut(5) > airCut(50) && airCut(50) > airCut(150)); assert.equal(airCut(5000), 900);
  const horns = Object.fromEntries([...KINDS, RIDERS.moto].map(k => [k.id, hornFor(k.id)]));
  assert.deepEqual(horns, { saloon: 'car', suv: 'car', mpv: 'car', van: 'car', lorry: 'air', bus: 'air', motorcycle: 'moto' });
});
test('sounding the horn moves the car ahead over by one lane, and leaves the others alone', () => {
  let seed = 7; const t = new Traffic(net.index, null, () => (seed = (seed * 16807) % 2147483647) / 2147483647), { strip: st, s } = place('TPE-E', 3000);
  const me = (at: number, lane: number) => { const f = frameAt(st, at), lat = laneAt(st, at, lane); return { x: f.x - f.tz * lat, y: f.y, z: f.z + f.tx * lat, vx: f.tx * 18, vz: f.tz * 18, length: 4.6, width: 1.8 }; };
  // One car in the fast lane, 20 m ahead of the player, on an otherwise empty road.
  t.target = 1; const far = me(s, 0); for (let k = 0; k < 50 && !t.cars.some(c => !c.town); k++) t.populate(far, true);
  const c = t.cars.find(o => !o.town)!; assert.ok(c); t.cars.length = 0; t.cars.push(c); Object.assign(c, { strip: st, s: s + 20, lane: 0, want: 0, lat: laneAt(st, s + 20, 0), speed: 18, exit: false, nextLook: 1e9, ride: 0 }); t.step(DT, far);
  assert.equal(t.nudge(me(s, 2), frameAt(st, s).tx, frameAt(st, s).tz), null, 'not from another lane');
  assert.equal(c.want, 0); assert.equal(t.nudge(me(s, 0), frameAt(st, s).tx, frameAt(st, s).tz), c);
  for (let k = 0; k < 80; k++) { c.nextLook = Math.max(c.nextLook, k ? 1e9 : 0); t.step(DT, me(s, 0)); }
  assert.equal(c.lane, 1, 'one lane over, and no further');
});

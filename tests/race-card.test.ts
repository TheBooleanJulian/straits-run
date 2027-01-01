import { test } from 'node:test';
import assert from 'node:assert/strict';
import { caption, lensAt, over, RaceLog, SHOTS } from '../src/game/race-card.ts';

test('the card counts top speed, the longest clean stretch, hits and the way off the road', () => {
  const l = new RaceLog(1200), go = (seconds: number, v: number, off = false) => { for (let k = 0; k < seconds * 10; k++) l.step(0.1, v, off); };
  go(10, 30); l.hit(); go(0.3, 20); l.hit(); /* still the same crash */ go(20, 40); go(2, -5, true); l.hit(); go(1, 10);
  assert.equal(l.top, 40); assert.equal(l.hits, 2); assert.ok(Math.abs(l.clean - 810) < 1, String(l.clean)); assert.ok(Math.abs(l.off - 10) < 0.1); assert.equal(l.scored(1950.4), 750); assert.equal(l.scored(1000), 0);
  const first = new RaceLog(); first.hit(); assert.equal(first.hits, 1, 'a hit on the grid counts');
});
test('each camera takes one picture a race, when the player is close in front of it, and only so many in all', () => {
  const l = new RaceLog(), a = {}; assert.ok(!l.snaps(a, 60) && !l.snaps(a, 2)); assert.ok(l.snaps(a, 18)); assert.ok(!l.snaps(a, 12)); assert.ok(l.snaps({}, 12)); assert.equal(l.taken, 2);
  for (let k = 0; k < 20; k++) l.snaps({}, 12); assert.equal(l.taken, SHOTS); assert.ok(new RaceLog().snaps(a, 18), 'again in the next race');
  // Looked at 15 times a second, even the fastest vehicle is seen in time.
  for (const kmh of [60, 200, 400]) for (let from = 30; from < 60; from++) { const q = new RaceLog(); let n = 0; for (let far = from; far > -5; far -= kmh / 3.6 / 15) if (q.snaps(a, far)) n++; assert.equal(n, 1, `${kmh} km/h from ${from} m`); }
});
test('the picture is taken from the post, over the road, and holds any vehicle whole', () => {
  for (const length of [1.9, 4.4, 12.3]) for (const [x, z] of [[0, -20], [4, -14], [-9, -6], [7, -4]]) {
    const car = { x, y: 10.6, z }, v = lensAt({ x: 0, z: 0 }, car, 10, length); assert.equal(v.from.y, 13.6); assert.ok(Math.hypot(v.from.x, v.from.z) < 0.61 && v.from.x * x + v.from.z * z > 0, 'on the side of the vehicle');
    const far = Math.hypot(v.from.x - v.to.x, v.from.y - v.to.y, v.from.z - v.to.z), high = 2 * far * Math.tan((v.fov * Math.PI) / 360); assert.ok(high * 1.5 > Math.min(length * 0.7, 9) && high > 1.6 && high < 12, `${length} m at ${x}, ${z}: ${high.toFixed(1)} m high`); }
});
test('the caption says how far over the limit it was', () => {
  assert.equal(over({ kmh: 128.4, limit: 90 }), 38); assert.match(caption({ kmh: 128.4, limit: 90 }), /^38 km\/h over/); assert.equal(over({ kmh: 88, limit: 90 }), 0); assert.match(caption({ kmh: 88, limit: 90 }), /^Within/);
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { FLAG } from '@thebooleanjulian/world/game/netfile.ts';
import { readCameras, Watch } from '@thebooleanjulian/world/game/cameras.ts';
import { net } from './helpers.ts';
import { plan } from '../src/game/route.ts';
import { COURSES } from '../src/game/routes.ts';
import { caption, lensAt, over, raceCameras, RaceLog, SHOTS } from '../src/game/race-card.ts';

test('whoever drives any race course has a photo taken by a speed camera', () => {
  const mapped = readCameras(JSON.parse(readFileSync(new URL('../public/map/cameras.json', import.meta.url), 'utf8')), net.shift);
  for (const c of COURSES) { const r = plan(net, c.from, c.to), own = raceCameras(r, mapped, (x, z) => net.index.at(x, z, 0.2).length > 0), w = new Watch([...mapped, ...own]), log = new RaceLog();
    for (const l of r.legs) { const t = l.strip; for (let i = 0; i < t.n - 1; i++) { if (t.flags[i] & FLAG.roof) continue; for (let s = Math.max(l.a, t.s[i]); s < Math.min(l.b, t.s[i + 1]); s += 2) { const k = (s - t.s[i]) / (t.s[i + 1] - t.s[i]), now = w.step(t.x[i] + k * (t.x[i + 1] - t.x[i]), t.z[i] + k * (t.z[i + 1] - t.z[i]), Math.atan2(-t.tx[i], -t.tz[i]), 80, !t.street, 0); if (now.ahead) log.snaps(now.ahead, now.far); } } }
    assert.ok(log.taken >= 1, `${c.name}: no photo`); assert.ok(log.taken >= own.length, `${c.name}: ${log.taken} of its ${own.length} own cameras`); assert.ok(own.length === 0 || own.length === 2, c.name);
    for (const p of own) assert.ok(!net.index.at(p.x, p.z, 0).length, `${c.name}: a camera stands on the road`); }
});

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

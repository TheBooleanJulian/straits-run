import { test } from 'node:test';
import assert from 'node:assert/strict';
import { frameAt } from '@thebooleanjulian/world/roads/strip.ts';
import { DT, net, place, setup, start } from './helpers.ts';

test('barriers hold at speed', () => {
  const failed: string[] = [];
  for (const [id, s] of [['TPE-E', 3000], ['TPE-W', 9000], ['PIE-E', 21000], ['AYE-W', 9000], ['CTE-S', 12000], ['BKE-N', 5000], ['PIE>exit 26A', 500], ['KPE-S', 2400]] as [string, number][]) {
    const to = place(id, s), st = to.strip, f = frameAt(st, to.s), at = setup(), { world, car } = at; start(at, st, to.s);
    for (const deg of [-60, -25, -8, 8, 25, 60]) {
    const a = (deg * Math.PI) / 180, v = 55;
    at.near(f.x, f.z); car.place(f.x, f.y, f.z, f.tx * Math.cos(a) - f.tz * Math.sin(a), f.tz * Math.cos(a) + f.tx * Math.sin(a), v);
    for (let i = 0; i < 480; i++) { if (i % 30 === 0) { const q = car.body.translation(); at.near(q.x, q.z); } car.update(DT, { steer: Math.sign(deg), throttle: 1, brake: 0, handbrake: false }); world.step(); }
    const p = car.body.translation();
    if (!net.index.at(p.x, p.z, 1).some(h => p.y > h.y - 0.3 && p.y < h.y + 2.5)) failed.push(`${id} at ${deg} degrees: y=${p.y.toFixed(1)}`);
    }
    world.free();
  }
  assert.deepEqual(failed, []);
});

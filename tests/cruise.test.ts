import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Cruise } from '../src/game/straight.ts';
import './helpers.ts';
test('on the menu, traffic on the left is overtaken, traffic on the right overtakes, and nothing hits the car', () => {
  let n = 7; const c = new Cruise(() => (n = (n * 16807) % 2147483647) / 2147483647), was = new Map<number, number>(); let left = 0, right = 0; const fast: number[] = [], middle: number[] = [], heavy = new Set<number>();
  for (let i = 0; i < 30 * 150; i++) { c.step(1 / 30); for (const v of c.traffic.cars) { if (v.strip !== c.road) continue; const gap = c.at.z - v.z, old = was.get(v.id), side = v.x - c.at.x; was.set(v.id, gap); // gap: positive when it is ahead
      assert.ok(Math.abs(gap) > (v.length + 4.6) / 2 - 0.3 || Math.abs(side) > (v.width + 1.8) / 2, `${v.model.name} drove through the car`);
      if (old !== undefined && Math.sign(old) !== Math.sign(gap) && Math.abs(gap) < 5) { if (gap > 0 && side > 1) right++; if (gap < 0 && side < -1) left++; }
      if (i % 90 === 0 && i > 900 && !v.kind.slow) (v.lane === 0 ? fast : middle).push(v.speed * 3.6); if (v.kind.slow && i > 900) heavy.add(v.lane); } }
  const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length; assert.ok(left >= 2, `overtook ${left}`); assert.ok(right >= 2, `overtaken by ${right}`);
  assert.ok(mean(fast) > 90 && mean(fast) < 112, `fast lane ${mean(fast)}`); assert.ok(mean(middle) > 76 && mean(middle) < 94, `other lanes ${mean(middle)}`); assert.ok(!heavy.has(0), 'heavy vehicles stay out of the fast lane');
});

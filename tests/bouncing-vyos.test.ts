import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyBounce, bounce, hearGain, isVyos, BOUNCE_M, STRETCH, SQUASH, HEAR_M } from '../src/game/bouncing-vyos.ts';
import type { Vehicle } from '@thebooleanjulian/world/traffic/traffic.ts';

const car = (id: number, model: string) => ({ id, model: { id: model }, y: 1, pitch: 0.01, roll: -0.01 }) as unknown as Vehicle;

test('only the Vyos bounces', () => {
  assert.ok(isVyos(car(1, 'vyos')));
  assert.ok(!isVyos(car(2, 'aldis')));
});

test('bounce stays within its travel and cars are out of phase', () => {
  for (let t = 0; t < 2; t += 0.01) {
    const b = bounce(7, t);
    assert.ok(b.y >= 0 && b.y <= BOUNCE_M, `y ${b.y}`);
    assert.ok(b.scaleY >= SQUASH && b.scaleY <= STRETCH, `scaleY ${b.scaleY}`);
    assert.ok(Math.abs(b.pitch) <= 0.01 && Math.abs(b.roll) <= 0.008);
  }
  assert.notEqual(bounce(1, 0.3).y.toFixed(4), bounce(2, 0.3).y.toFixed(4));
});

test('applyBounce moves Vyoses for the draw and restores them after', () => {
  const vyos = car(3, 'vyos'), other = car(4, 'cyvic');
  const restore = applyBounce([vyos, other], 0.123, true);
  assert.equal(other.y, 1);
  restore();
  assert.deepEqual([vyos.y, vyos.pitch, vyos.roll, vyos.squash], [1, 0.01, -0.01, undefined]);
  const off = applyBounce([vyos], 0.123, false);
  assert.equal(vyos.y, 1); off();
});

test('the music fades out by 20 m', () => {
  assert.ok(hearGain(0) > hearGain(10) && hearGain(10) > 0.15, `10 m gain ${hearGain(10)}`); assert.ok(hearGain(15) > 0.05);
  assert.equal(hearGain(HEAR_M), 0);
  assert.equal(hearGain(HEAR_M + 5), 0);
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Lightning, SWEEP, WEATHER, WEATHERS, wiperAngle } from '@thebooleanjulian/world/core/weather.ts';
import { Pace, STEPS } from '@thebooleanjulian/world/core/pace.ts';
import { panels } from '@thebooleanjulian/world/game/signs.ts';
import { frameAt, LANE, lanesAt, MARGIN } from '@thebooleanjulian/world/roads/strip.ts';
import { net } from './helpers.ts';

test('each kind of rain is heavier, darker and wetter than the one before', () => { const w = WEATHERS.map(k => WEATHER[k]); for (let i = 1; i < w.length; i++) for (const k of ['rain', 'gloom', 'murk', 'wet'] as const) assert.ok(w[i][k] >= w[i - 1][k], `${w[i].label} ${k}`); assert.equal(w[0].rain, 0); });
test('the wipers rest, sweep right over and come back', () => {
  for (const k of WEATHERS) { const w = WEATHER[k]; if (!w.sweep) { assert.equal(wiperAngle(w, 3), 0); continue; } assert.ok(Math.abs(wiperAngle(w, w.sweep / 2) - SWEEP) < 1e-6); assert.ok(wiperAngle(w, 0) < 1e-6 && wiperAngle(w, w.sweep - 1e-4) < 1e-3); if (w.rest) assert.equal(wiperAngle(w, w.sweep + w.rest / 2), 0); }
});
test('thunder follows its lightning, and the sky never flashes more than three times in a second', () => {
  let seed = 3; const l = new Lightning(() => (seed = (seed * 16807) % 2147483647) / 2147483647), rises: number[] = []; let was = 0, bolts = 0;
  for (let i = 0; i < 60 * 600; i++) { const b = l.step(1 / 60, true); if (b) { bolts++; assert.ok(b.delay > 0.5 && b.delay < 12 && b.level > 0 && b.level <= 1); } if (l.flash > was + 0.1) rises.push(i / 60); was = l.flash; }
  assert.ok(bolts > 25 && bolts < 90, `${bolts}`); for (let i = 3; i < rises.length; i++) assert.ok(rises[i] - rises[i - 3] > 1); assert.equal(l.step(1, false), null); assert.equal(l.flash, 0);
});
test('a slow picture steps down until it is smooth, and goes back if that does not help', () => {
  const gpu = new Pace(); for (let i = 0; i < 3000; i++) gpu.step(12 + 36 * STEPS[gpu.level].scale ** 2 * (STEPS[gpu.level].finish ? 1 : 0.6)); assert.ok(gpu.level >= 2 && gpu.level <= 4, `${gpu.level}`);
  const held = new Pace(); for (let i = 0; i < 3000; i++) held.step(33.3); assert.equal(held.level, 0); const fine = new Pace(); for (let i = 0; i < 3000; i++) fine.step(16.7); assert.equal(fine.level, 0);
});
test('overhead signs cover the whole road, with one arrow over the middle of every lane', () => {
  for (const e of net.exits) for (const now of [true, false]) { const s = e.s - (now ? 40 : 480); if (s < 60 || !e.ahead[0]) continue; const half = frameAt(e.strip, s).half, lanes = lanesAt(e.strip, s), side = (e.side < 0 ? -1 : 1) as -1 | 1, out = lanes > 3 ? 2 : 1, ps = panels(half, lanes, side, out, now, true);
    assert.equal(ps.length, 2); assert.ok(ps[0].x0 < -half + 0.3 && ps[1].x1 > half - 0.3 && Math.abs(ps[0].x1 - ps[1].x0) < 1e-9); assert.equal(ps[side < 0 ? 0 : 1].kind, now ? 'exit' : 'advance'); if (lanes < 2) continue;
    const xs = ps.flatMap(p => p.arrows).sort((a, b) => b - a), first = side > 0 && !now ? out : 0; assert.equal(xs.length, now ? lanes : lanes - Math.min(out, lanes - 1)); xs.forEach((x, k) => assert.ok(Math.abs(x - (half - MARGIN - (k + Math.min(first, lanes - 1) + 0.5) * LANE)) < 1e-9)); for (const p of ps) for (const a of p.arrows) assert.ok(a > p.x0 && a < p.x1); }
});

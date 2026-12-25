import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Beat, LOADS, Pace, PIXELS, STEPS } from '../src/core/pace.ts';
import { rateOf, sharpness } from '../src/core/quality.ts';

/** Plays a device whose frames take as long as `cost` says; returns how many seconds it took to settle down. */
const play = (p: Pace, cost: () => number, seconds: number) => { let t = 0, last = 0; while (t < seconds * 1000) { const ms = cost(); t += ms; if (p.step(ms)) last = t; } return last / 1000; };
test('a device at a few frames a second is helped within seconds, whichever part of it is slow', t => {
  const picture = new Pace(), a = play(picture, () => 20 + 380 * STEPS[picture.level].scale ** 2, 120); assert.ok(STEPS[picture.level].scale <= 0.45 && a < 25, `${picture.level} after ${a} s`);
  const script = new Pace(), b = play(script, () => 40 + 260 * LOADS[script.load].busy, 120); assert.equal(script.load, LOADS.length - 1); assert.equal(script.level, 0, 'the picture gets its sharpness back'); assert.ok(b < 30, `${b} s`); t.diagnostic(`picture ${a.toFixed(0)} s, script ${b.toFixed(0)} s`);
});
test('a screen that only shows 30 frames a second, or one held to 30 on purpose, gives nothing up', () => {
  const slow = new Pace(); play(slow, () => 33.3, 120); assert.deepEqual([slow.level, slow.load], [0, 0]); const held = new Pace(); held.held = 1000 / 30; let changed = 0; for (let i = 0; i < 3000; i++) if (held.step(33.3)) changed++; assert.equal(changed, 0);
});
test('frames are held to the rate asked for', () => {
  const count = (fps: number, screen: number) => { const b = new Beat(); let n = 0; for (let i = 0; i < screen * 10; i++) if (b.due(5000 + (i * 1000) / screen, fps)) n++; return n / 10; };
  assert.equal(count(0, 120), 120); assert.ok(Math.abs(count(60, 120) - 60) <= 1); assert.ok(Math.abs(count(30, 120) - 30) <= 1); assert.ok(Math.abs(count(60, 60) - 60) <= 1); assert.ok(Math.abs(count(30, 60) - 30) <= 1); assert.ok(Math.abs(count(60, 90) - 60) <= 16);
  const on = { phone: true, low: false, idle: false }; assert.equal(rateOf('auto', on), 60); assert.equal(rateOf('auto', { ...on, low: true }), 30); assert.equal(rateOf('60', { ...on, low: true }), 60); assert.equal(rateOf('auto', { ...on, phone: false }), 0); assert.equal(rateOf('30', { ...on, phone: false }), 30); assert.ok(rateOf('auto', { ...on, idle: true }) <= 30);
});
test('a big screen is not drawn sharper than the picture quality allows', () => {
  assert.equal(sharpness('high', 1, 1280, 720), 1); for (const [w, h, r] of [[3840, 2160, 1], [1920, 1080, 2], [2560, 1440, 1.5]]) for (const q of ['low', 'medium', 'high'] as const) { const s = sharpness(q, r, w, h); assert.ok(s * s * w * h <= PIXELS[q] * 1.001, `${q} ${w}`); } assert.ok(sharpness('low', 3, 844, 390) >= 0.8);
});

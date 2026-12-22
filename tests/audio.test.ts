import { test } from 'node:test';
import assert from 'node:assert/strict';
import { echo, engineLoop, mix, noiseLoop, squealLoop, type Drive } from '../src/audio/synth.ts';

const RATE = 24000;
/** Strength of one frequency in a looped sound. */
function tone(a: Float32Array, hz: number) { let re = 0, im = 0; const k = Math.round((hz * a.length) / RATE); for (let i = 0; i < a.length; i++) { const p = (6.283185307 * k * i) / a.length; re += a[i] * Math.cos(p); im += a[i] * Math.sin(p); } return Math.hypot(re, im) / a.length; }

test('sound loops are clean and join up', () => {
  const loops = { idle: engineLoop(RATE, 1800, 0), full: engineLoop(RATE, 4800, 1), hiss: noiseLoop(RATE, 1, 0), rumble: noiseLoop(RATE, 1, 1), squeal: squealLoop(RATE, 1) };
  for (const [name, a] of Object.entries(loops)) {
    let sum = 0, step = 0; for (let i = 0; i < a.length; i++) { assert.ok(Number.isFinite(a[i]) && Math.abs(a[i]) <= 1, `${name} sample ${i}`); sum += a[i]; if (i) step = Math.max(step, Math.abs(a[i] - a[i - 1])); }
    assert.ok(Math.abs(sum / a.length) < 0.02, `${name} is off centre`); assert.ok(Math.abs(a[0] - a[a.length - 1]) <= step, `${name} clicks where it repeats`);
  }
  const e = echo(RATE, 1, 1); assert.ok(Math.abs(e[e.length - 1]) < 0.02);
});
test('engine pitch follows the revs', () => {
  for (const rpm of [1800, 4800]) { const a = engineLoop(RATE, rpm, 1), fire = (rpm / 60) * 3; assert.ok(tone(a, fire) > 4 * tone(a, fire * 0.77), `${rpm} rpm should ring at ${fire} Hz`); }
});
test('the mix matches what the car is doing', () => {
  const at = (o: Partial<Drive>) => mix({ rpm: 950, idle: 950, redline: 7200, throttle: 0, gear: 1, speed: 0, skid: 0, grounded: 4, scrape: false, covered: false, ...o });
  const still = at({}), fast = at({ rpm: 6500, throttle: 1, speed: 60 });
  assert.ok(still.engine > 0.1 && still.wind === 0 && still.road === 0 && still.squeal === 0);
  assert.ok(fast.engine > still.engine && fast.wind > 0.2 && fast.road > 0.2 && fast.cutoff > still.cutoff);
  assert.equal(at({ speed: 30, skid: 0.03 }).squeal, 0, 'ordinary cornering is quiet'); assert.ok(at({ speed: 30, skid: 0.6 }).squeal > 0.2);
  assert.equal(at({ speed: 30, skid: 0.6, grounded: 0 }).squeal, 0); assert.ok(at({ covered: true }).echo > 0 && still.echo === 0);
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crash } from '@thebooleanjulian/world/audio/synth.ts';
const RATE = 24000, energy = (a: Float32Array, from: number, to: number) => { let e = 0; for (let i = Math.floor(from * RATE); i < Math.min(a.length, to * RATE); i++) e += a[i] * a[i]; return e; };
/** Share of the energy above about 2 kHz. */
const bright = (a: Float32Array) => { let hi = 0, all = 0, low = 0; const k = 1 - Math.exp((-2 * Math.PI * 2000) / RATE); for (const v of a) { low += (v - low) * k; hi += (v - low) ** 2; all += v * v; } return hi / all; };
test('a crash is loudest at the start, longer when harder, clean, and never the same twice', () => {
  const soft = crash(RATE, 0.05, 1), hard = crash(RATE, 1, 1);
  for (const a of [soft, hard]) { assert.ok(a.every(v => Number.isFinite(v) && Math.abs(v) <= 1)); assert.ok(Math.abs(a[a.length - 1]) < 0.02, 'ends quietly'); assert.ok(energy(a, 0, 0.25) > 1.5 * energy(a, 0.25, 9)); }
  assert.ok(hard.length > 2 * soft.length); assert.notDeepEqual(crash(RATE, 1, 2), hard);
});
test('it is noise and not a note, and hard ones have broken glass in them', () => { const hard = crash(RATE, 1, 3), later = hard.slice(RATE * 0.3); assert.ok(bright(hard) > 0.04, `${bright(hard)}`); assert.ok(bright(later) > 0.07, `${bright(later)}`); });

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Tilt, weightAngle } from '@thebooleanjulian/world/input/tilt.ts';
const main = readFileSync(new URL('../src/main.ts', import.meta.url), 'utf8');

test('the pinned world steers a phone without a gyroscope, and says whether readings have come', () => {
  const t = new Tilt(); assert.equal(t.heard, false); assert.equal(t.refused, false); assert.equal(t.angle, null);
  assert.ok(Math.abs(weightAngle(9.81, 0, 0, 90)!) < 1e-6, 'level, in landscape');
});
test('permission is asked for on every tap until there is an answer, not only on the first', () => {
  assert.match(main, /addEventListener\('click', \(\) => \{ if \(wantsTilt\(\) && !input\.tilt\.heard && !input\.tilt\.refused\) void useTilt\(\); \}, true\);/);
});
test('the thumb pad goes only once the phone has sent a reading', () => {
  assert.match(main, /classList\.toggle\('tilting', wantsTilt\(\) && input\.tilt\.angle !== null\)/); assert.equal(main.match(/'tilting'/g)!.length, 1, 'nothing else hides it');
});

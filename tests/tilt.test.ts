import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tiltSteer, wheelAngle } from '@thebooleanjulian/world/input/tilt.ts';
const R = Math.PI / 180;
/** What a phone reports when it is held upright facing you with its picture turned by `screen`, then turned like a wheel by `turn` degrees (right positive), leaning back a little. */
function held(screen: number, turn: number, back = 20): [number, number] {
  const t = turn * R, s = screen * R, b = back * R, dx = Math.sin(t) * Math.cos(b), dy = -Math.cos(t) * Math.cos(b), dz = -Math.sin(b); // down, in the picture's right, up and towards you
  const x = dx * Math.cos(s) + dy * Math.sin(s), y = -dx * Math.sin(s) + dy * Math.cos(s); return [Math.atan2(-y, Math.hypot(x, dz)) / R, Math.atan2(x, -dz) / R]; }
test('turning the phone like a wheel gives the same angle whichever way round it is held', () => {
  for (const screen of [0, 90, 270]) for (const turn of [-40, -10, 0, 10, 40]) { const [beta, gamma] = held(screen, turn), a = wheelAngle(beta, gamma, screen); assert.ok(a !== null && Math.abs(a - turn) < 1e-6, `screen ${screen}, turned ${turn}: ${a}`); }
  assert.equal(wheelAngle(0, 0, 90), null, 'lying flat on a table');
});
test('a level phone goes straight, and steering grows smoothly to full lock', () => {
  assert.equal(tiltSteer(1.5), 0); assert.ok(tiltSteer(12) > 0.1 && tiltSteer(12) < 0.4); assert.equal(tiltSteer(40), 1); assert.equal(tiltSteer(-40), -1); assert.ok(tiltSteer(12, 1.5) > tiltSteer(12, 1));
});

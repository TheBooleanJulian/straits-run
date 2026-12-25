import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bendPoint, boxFor, fresh, knock, SOFT } from '@thebooleanjulian/world/traffic/dents.ts';

test('a knock from ahead crushes the nose, most on the side it landed; a soft one leaves no mark', () => {
  const d = fresh(); assert.equal(knock(d, 0, SOFT * 0.9, 0, 4.6), false); assert.deepEqual(d, fresh());
  // Heading -z (yaw 0); the blow pushes it back (+z) and a little left, so it came from ahead and to the right.
  assert.ok(knock(d, -2, 9, 0, 4.6)); assert.ok(d.front > 0.1 && d.rear === 0, `front ${d.front.toFixed(2)}`); assert.ok(d.frontLean > 0, 'right side took more');
  const nose = (x: number) => bendPoint([x, 0.6, -2.3], d, 2.3, 0.9)[2]; assert.ok(nose(0.8) > nose(-0.8), 'right front corner pushed further back');
  assert.deepEqual(bendPoint([0, 1.2, 0.5], d, 2.3, 0.9), [0, 1.2, 0.5], 'the cabin is untouched');
});

test('a knock on the flank pushes that side in around where it struck, and crush never passes its limit', () => {
  const d = fresh(); knock(d, -6, 0, 0, 4.6); // pushed left: hit on the right
  assert.ok(d.right > 0.05 && d.left === 0 && d.front === 0, JSON.stringify(d));
  const [x] = bendPoint([0.9, 0.6, d.rightAt], d, 2.3, 0.9); assert.ok(x < 0.9 - 0.04, `right side at ${x.toFixed(2)}`);
  for (let k = 0; k < 50; k++) knock(d, 0, 30, 0, 4.6); assert.ok(d.front <= 4.6 * 0.12 + 1e-9 && d.right <= 0.35);
  const b = boxFor(d, 4.6); assert.ok(b.length < 4.6 && b.shift > 0, 'box shorter and moved back from the crushed nose');
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { frameAt } from '../src/roads/strip.ts';
import { CLEAR, planBridges, type BridgeLine } from '../src/game/bridges.ts';
import { net, place } from './helpers.ts';

test('a footbridge across an expressway stands clear of it, with a pier in the median and at each end', () => {
  // A made-up footbridge straight across the PIE, 80 m long, as the map would give it.
  const at = place('PIE-E', 3000), f = frameAt(at.strip, at.s), rx = -f.tz, rz = f.tx, line: BridgeLine = { id: 1, kind: 'foot', w: 2.8, name: '', pts: [[f.x - rx * 40, f.z - rz * 40], [f.x + rx * 40, f.z + rz * 40]] };
  const [span] = planBridges(net, [line]); assert.ok(span, 'it crosses the road');
  assert.ok(span.deck >= f.y + CLEAR.foot - 0.01, `deck at ${span.deck.toFixed(1)} m over a road at ${f.y.toFixed(1)} m`);
  assert.ok(span.piers.length >= 2, 'piers at both ends');
  for (const [x, z] of span.piers) assert.ok(net.index.at(x, z, 0).every(h => h.strip.junction || Math.abs(h.lateral) > h.strip.half[h.i]), 'no pier stands in a lane');
});

test('a bridge that does not cross an expressway is left out', () => {
  assert.deepEqual(planBridges(net, [{ id: 2, kind: 'road', w: 10, name: '', pts: [[1e6, 1e6], [1e6 + 50, 1e6]] }]), []);
});

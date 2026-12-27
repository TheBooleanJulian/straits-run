import { test } from 'node:test';
import assert from 'node:assert/strict';
import { refuse, shownTotal, toCorners, type Shown } from '../shared/damage.ts';

const at = (gen: number, corners: [number, number, number, number]): Shown => ({ gen, corners });

test('zones become whole percentages, clamped', () => {
  assert.deepEqual(toCorners([0, 0.504, 1, 1.7]), [0, 50, 100, 100]);
  assert.deepEqual(toCorners([-0.2]), [0, 0, 0, 0]);
});

test('the first report is accepted', () => {
  assert.equal(refuse(null, at(0, [10, 0, 40, 0])), null);
});

test('damage may grow within a generation', () => {
  assert.equal(refuse(at(0, [10, 0, 40, 0]), at(0, [30, 0, 40, 55])), null);
});

test('damage going backwards within a generation is refused', () => {
  assert.equal(refuse(at(0, [30, 0, 40, 0]), at(0, [20, 0, 40, 0])), 'backwards');
});

test('a repair starts a new generation with a clean car', () => {
  assert.equal(refuse(at(0, [30, 0, 40, 0]), at(1, [0, 0, 0, 0])), null);
});

test('a new generation that is not clean is refused', () => {
  assert.equal(refuse(at(0, [30, 0, 40, 0]), at(1, [0, 5, 0, 0])), 'repair');
});

test('generation may only move on by one', () => {
  assert.equal(refuse(at(0, [0, 0, 0, 0]), at(2, [0, 0, 0, 0])), 'gen');
  assert.equal(refuse(at(3, [0, 0, 0, 0]), at(2, [0, 0, 0, 0])), 'gen');
});

test('values outside 0 to 100 are refused', () => {
  assert.equal(refuse(null, at(0, [101, 0, 0, 0])), 'corner');
  assert.equal(refuse(null, at(0, [0, -1, 0, 0])), 'corner');
  assert.equal(refuse(null, at(0, [0.5, 0, 0, 0] as never)), 'corner');
});

test('the shown total is the mean of the corners', () => {
  assert.equal(shownTotal([100, 100, 0, 0]), 0.5);
});

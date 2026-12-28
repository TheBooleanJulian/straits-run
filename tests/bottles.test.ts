import { test } from 'node:test';
import assert from 'node:assert/strict';
import { payout, BOTTLES_PER_DOLLAR, FINISH, PER_RIVAL, bottlesText } from '../src/game/bottles.ts';

test('finishing last of six pays the finish and nothing for places', () => {
  const p = payout(6, 6);
  assert.equal(p.bottles, FINISH);
  assert.equal(p.parts.length, 1);
});

test('first of six beats five rivals', () => {
  const p = payout(1, 6);
  assert.equal(p.bottles, FINISH + 5 * PER_RIVAL);
  assert.deepEqual(p.parts[1], ['Beat 5 rivals', 5 * PER_RIVAL]);
});

test('one rival beaten is singular', () => {
  assert.deepEqual(payout(2, 3).parts[1], ['Beat 1 rival', PER_RIVAL]);
});

test('dollars use 10 bottles = $1 for balancing', () => {
  const p = payout(1, 6);
  assert.equal(BOTTLES_PER_DOLLAR, 10);
  assert.equal(p.dollars, p.bottles / 10);
});

test('bottles are written with a plural', () => {
  assert.equal(bottlesText(1), '1 bottle');
  assert.equal(bottlesText(1200), '1,200 bottles');
});

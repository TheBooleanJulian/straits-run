import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BOX_REFILL, endDrift, holdNitro, newGamify, openBox, scoreEvent, speedFactor, tick, useNitro } from '../src/game/gamify.ts';
import { NITRO_BOOST, NITRO_HOLD } from '../src/game/items.ts';

/** A clean finish scores enough to earn at least one loot box. */
const withBox = () => scoreEvent(newGamify(), { kind: 'race-finish', clean: true });

test('a loot box is needed before one can be opened', () => {
  const g = openBox(newGamify(), 0);
  assert.equal(g.boxesHeld, 0);
  assert.equal(g.score.nitro.level, 0);
  assert.match(g.note, /No loot box/);
});

test('opening a box refills nitro and uses up the box', () => {
  const start = withBox();
  const before = start.boxesHeld;
  const level = start.score.nitro.level;
  const g = openBox(start, 0);
  assert.equal(g.boxesHeld, before - 1);
  assert.ok(g.score.nitro.level >= Math.min(100, level + BOX_REFILL) - 1e-9, 'nitro went up by the refill');
});

test('nitro refuses while the meter is empty', () => {
  const g = useNitro(newGamify(), 0);
  assert.equal(g.nitroUntil, null);
});

test('nitro spends part of the meter and boosts for its duration', () => {
  const start = withBox();
  const level = start.score.nitro.level;
  const g = useNitro(start, 1000);
  assert.ok(g.score.nitro.level < level, 'meter went down');
  assert.equal(g.nitroUntil, 1000 + NITRO_BOOST.duration);
  assert.equal(speedFactor(g, 1500), NITRO_BOOST.factor);
  assert.equal(speedFactor(g, 1000 + NITRO_BOOST.duration + 1), 1);
});

test('nitro cannot be used again while a boost runs', () => {
  const g = useNitro(withBox(), 1000);
  assert.equal(useNitro(g, 1200), g);
});

test('tick clears the boost when it runs out', () => {
  const g = tick(useNitro(withBox(), 0), NITRO_BOOST.duration + 5);
  assert.equal(g.nitroUntil, null);
});

test('a crash loses an open drift combo, a clean end banks it', () => {
  const g = scoreEvent(newGamify(), { kind: 'drift', points: 300 });
  assert.equal(endDrift(g, 'crash').score.score, 0);
  assert.ok(endDrift(g, 'clean').score.score > 0);
});

test('the boost runs only while it is held, and uses nitro only then', () => {
  let g = { ...newGamify() }; g = { ...g, score: { ...g.score, nitro: g.score.nitro.add(100) } };
  g = holdNitro(g, 0, 0.1, false); assert.equal(speedFactor(g, 0), 1); assert.equal(g.score.nitro.level, 100, 'not held');
  for (let i = 0; i < 10; i++) g = tick(holdNitro(g, i * 100, 0.1, true), i * 100);
  assert.equal(speedFactor(g, 1000), NITRO_HOLD.factor); assert.ok(Math.abs(g.score.nitro.level - (100 - NITRO_HOLD.drainPerSecond)) < 1e-6, 'a second of it');
  const left = g.score.nitro.level; g = holdNitro(g, 1100, 0.1, false); assert.equal(speedFactor(g, 1100), 1, 'letting go stops it at once'); assert.equal(g.score.nitro.level, left);
  assert.equal(speedFactor(holdNitro(g, 1200, 0.1, true, false), 1200), 1, 'not on the roof or before the engine runs');
});
test('holding the boost until it is empty stops it and says why', () => {
  let g = newGamify(); g = { ...g, score: { ...g.score, nitro: g.score.nitro.add(100) } };
  for (let i = 0; i < 100; i++) g = tick(holdNitro(g, i * 100, 0.1, true), i * 100);
  assert.equal(g.score.nitro.level, 0); assert.equal(speedFactor(g, 10000), 1); assert.match(g.note, /No nitro yet/);
});

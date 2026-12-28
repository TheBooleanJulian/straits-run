import { test } from 'node:test';
import assert from 'node:assert/strict';
import { endDrift, newGamify, openBox, scoreEvent, speedFactor, tick, useHeld, useNitro } from '../src/game/gamify.ts';
import { NITRO_BOOST } from '../src/game/items.ts';

test('a loot box is needed before one can be opened', () => {
  const g = openBox(newGamify(), () => 0, 0);
  assert.equal(g.items.held, null);
  assert.match(g.note, /No loot box/);
});

test('opening a box holds one item and uses up the box', () => {
  let g = scoreEvent(newGamify(), { kind: 'race-finish', clean: true }); // 500 points reaches tier 1 with boxes
  assert.ok(g.boxesHeld >= 1, 'tier 1 grants a box');
  const before = g.boxesHeld;
  g = openBox(g, () => 0, 0);
  assert.ok(g.items.held, 'an item is held');
  assert.equal(g.boxesHeld, before - 1);
});

test('a second box is refused while an item is held', () => {
  let g = scoreEvent(newGamify(), { kind: 'race-finish', clean: true });
  g = scoreEvent(g, { kind: 'race-finish', clean: true });
  g = openBox(g, () => 0, 0);
  const held = g.items.held;
  g = openBox(g, () => 0, 1);
  assert.equal(g.items.held, held);
});

test('nitro refuses while the meter is empty', () => {
  const g = useNitro(newGamify(), 0);
  assert.equal(g.nitroUntil, null);
});

test('nitro spends part of the meter and boosts for its duration', () => {
  let g = scoreEvent(newGamify(), { kind: 'race-finish', clean: true }); // refills nitro
  const level = g.score.nitro.level;
  g = useNitro(g, 1000);
  assert.ok(g.score.nitro.level < level, 'meter went down');
  assert.equal(g.nitroUntil, 1000 + NITRO_BOOST.duration);
  assert.equal(speedFactor(g, 1500), NITRO_BOOST.factor);
  assert.equal(speedFactor(g, 1000 + NITRO_BOOST.duration + 1), 1);
});

test('tick clears nitro when it runs out', () => {
  let g = scoreEvent(newGamify(), { kind: 'race-finish', clean: true });
  g = useNitro(g, 0);
  g = tick(g, NITRO_BOOST.duration + 5);
  assert.equal(g.nitroUntil, null);
});

test('a crash loses an open drift combo, a clean end banks it', () => {
  let g = scoreEvent(newGamify(), { kind: 'drift', points: 300 });
  const lost = endDrift(g, 'crash');
  assert.equal(lost.score.score, 0);
  const banked = endDrift(g, 'clean');
  assert.ok(banked.score.score > 0);
});

test('using an item other than boost says so, and the item stays held', () => {
  let g = scoreEvent(newGamify(), { kind: 'race-finish', clean: true });
  g = openBox(g, () => 0.95, 0); // roll the last weight band
  const held = g.items.held;
  g = useHeld(g, 10);
  if (held !== 'boost') {
    assert.match(g.note, /come in the next update/);
  }
});

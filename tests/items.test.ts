import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BOOST, ITEMS, ITEM_IDS, NITRO_BOOST, NO_ITEMS, applyHit, boostFactor, holdItem, rollItem, tickEffects, useItem, type ItemState } from '../src/game/items.ts';

const dice = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const holding = (item: ItemState['held']): ItemState => ({ ...NO_ITEMS, held: item });

test('one table holds the four items, with positive weights', () => {
  assert.deepEqual([...ITEM_IDS].sort(), ['boost', 'oil', 'shell', 'shield']);
  for (const id of ITEM_IDS) {
    const item = ITEMS[id];
    assert.equal(item.id, id);
    assert.ok(item.name.length > 0 && item.weight > 0);
  }
  assert.equal(ITEM_IDS.reduce((sum, id) => sum + ITEMS[id].weight, 0), 100);
  assert.equal(ITEMS.boost.duration, BOOST.duration);
  assert.equal(ITEMS.boost.effect, BOOST.factor);
});

test('rollItem maps injected random onto weights', () => {
  assert.equal(rollItem(() => 0), 'shell');
  assert.equal(rollItem(() => 0.2999), 'shell');
  assert.equal(rollItem(() => 0.3), 'oil');
  assert.equal(rollItem(() => 0.5499), 'oil');
  assert.equal(rollItem(() => 0.55), 'boost');
  assert.equal(rollItem(() => 0.7999), 'boost');
  assert.equal(rollItem(() => 0.8), 'shield');
  assert.equal(rollItem(() => 0.999999), 'shield');
});

test('rollItem follows the table weights over many seeded rolls', () => {
  const random = dice(42), counts: Record<string, number> = { shell: 0, oil: 0, boost: 0, shield: 0 };
  const n = 20_000;
  for (let i = 0; i < n; i++) counts[rollItem(random)]++;
  for (const id of ITEM_IDS) assert.ok(Math.abs(counts[id] / n - ITEMS[id].weight / 100) < 0.02, `${id}: ${counts[id] / n}`);
});

test('rollItem is deterministic for the same random sequence', () => {
  const a = dice(7), b = dice(7);
  for (let i = 0; i < 100; i++) assert.equal(rollItem(a), rollItem(b));
});

test('holdItem holds one item and refuses a second', () => {
  const empty = NO_ITEMS, held = holdItem(empty, 'shell');
  assert.ok(held);
  assert.equal(held.held, 'shell');
  assert.equal(empty.held, null, 'input is not mutated');
  assert.equal(holdItem(held, 'shield'), null);
  assert.equal(holdItem(held, 'shell'), null);
  assert.equal(held.held, 'shell', 'refusal leaves the held item alone');
});

test('useItem refuses when nothing is held', () => {
  assert.equal(useItem(NO_ITEMS, 1000), null);
  const boosting: ItemState = { ...NO_ITEMS, boostUntil: 5000, shield: true };
  assert.equal(useItem(boosting, 1000), null);
  assert.deepEqual(boosting, { ...NO_ITEMS, boostUntil: 5000, shield: true });
});

test('useItem spends the held item and describes its effect', () => {
  const shell = useItem(holding('shell'), 1000);
  assert.ok(shell);
  assert.equal(shell.state.held, null);
  assert.deepEqual(shell.effect, { item: 'shell', kind: 'projectile', until: null, duration: 0, range: ITEMS.shell.range, effect: ITEMS.shell.effect, homing: true });
  assert.equal(shell.state.boostUntil, null);

  const oil = useItem(holding('oil'), 1000);
  assert.ok(oil);
  assert.equal(oil.state.oilUntil, 1000 + ITEMS.oil.duration);
  assert.equal(oil.effect.until, 1000 + ITEMS.oil.duration);
  assert.equal(oil.state.boostUntil, null);

  const boost = useItem(holding('boost'), 2000);
  assert.ok(boost);
  assert.equal(boost.state.boostUntil, 2000 + BOOST.duration);
  assert.equal(boost.state.held, null);

  const shield = useItem(holding('shield'), 3000);
  assert.ok(shield);
  assert.equal(shield.state.shield, true);
  assert.equal(shield.state.held, null);
  assert.equal(shield.effect.until, null);
});

test('a shield absorbs one hit only', () => {
  const used = useItem(holding('shield'), 0);
  assert.ok(used);
  const first = applyHit(used.state, 100);
  assert.equal(first.landed, false);
  assert.equal(first.state.shield, false);
  assert.equal(used.state.shield, true, 'input is not mutated');
  const second = applyHit(first.state, 200);
  assert.equal(second.landed, true);
  assert.equal(second.state.shield, false);
  const third = applyHit(second.state, 300);
  assert.equal(third.landed, true);
});

test('a hit without a shield lands', () => {
  const hit = applyHit(NO_ITEMS, 50);
  assert.equal(hit.landed, true);
  assert.deepEqual(hit.state, NO_ITEMS);
});

test('boost factor is exactly 1 when idle and the multiplier while active', () => {
  assert.equal(boostFactor(NO_ITEMS, 0), 1);
  const used = useItem(holding('boost'), 1000);
  assert.ok(used);
  assert.equal(boostFactor(used.state, 1000), BOOST.factor);
  assert.equal(boostFactor(used.state, 1000 + BOOST.duration - 1), BOOST.factor);
  assert.equal(boostFactor(used.state, 1000 + BOOST.duration), 1, 'expires at its end time');
  assert.equal(boostFactor(tickEffects(used.state, 1000 + BOOST.duration), 1000 + BOOST.duration), 1);
});

test('boost and oil expire on time, tickEffects leaves held items and shields alone', () => {
  const boosting = useItem(holding('boost'), 1000);
  const oiled = useItem(holding('oil'), 1000);
  assert.ok(boosting && oiled);
  const busy: ItemState = { ...boosting.state, held: 'shell', shield: true };

  const before = tickEffects(busy, 1000 + BOOST.duration - 1);
  assert.equal(before.boostUntil, busy.boostUntil);
  assert.equal(tickEffects(oiled.state, 1000 + ITEMS.oil.duration - 1).oilUntil, oiled.state.oilUntil);

  const boostEnd = tickEffects(busy, 1000 + BOOST.duration);
  assert.equal(boostEnd.boostUntil, null);
  assert.equal(boostEnd.oilUntil, null);
  assert.equal(boostEnd.held, 'shell');
  assert.equal(boostEnd.shield, true);
  assert.equal(busy.boostUntil, 1000 + BOOST.duration, 'input is not mutated');

  const oilEnd = tickEffects(oiled.state, 1000 + ITEMS.oil.duration);
  assert.equal(oilEnd.oilUntil, null);
  assert.equal(oilEnd.boostUntil, null);
});

test('oil expiry is independent of boost expiry', () => {
  const oiled = useItem(holding('oil'), 1000);
  assert.ok(oiled);
  // Oil lasts longer than a boost; a boost started later ends while the oil is still down.
  const mixed: ItemState = { ...oiled.state, boostUntil: 1500 + BOOST.duration };
  const afterBoost = tickEffects(mixed, 1500 + BOOST.duration);
  assert.equal(afterBoost.boostUntil, null);
  assert.equal(afterBoost.oilUntil, 1000 + ITEMS.oil.duration);
  const afterOil = tickEffects(afterBoost, 1000 + ITEMS.oil.duration);
  assert.equal(afterOil.oilUntil, null);
});

test('nitro boost constants are exported for score.ts', () => {
  assert.ok(NITRO_BOOST.cost > 0 && NITRO_BOOST.cost <= 1);
  assert.ok(NITRO_BOOST.duration > 0 && NITRO_BOOST.factor > 1);
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { UPGRADES, buy, canBuy, effectOf, getUpgrade, owned, priceOf, type UpgradeId } from '../src/game/upgrades.ts';

const ids = UPGRADES.map(u => u.id);

test('catalogue has named upgrades with plain descriptions and positive integer prices', () => {
  assert.ok(UPGRADES.length >= 4);
  for (const u of UPGRADES) {
    assert.ok(u.name.length > 0, u.id);
    assert.ok(u.about.length > 0 && u.about.endsWith('.'), u.id);
    assert.equal(u.max, 3, u.id);
    assert.equal(u.prices.length, u.max, u.id);
    for (const p of u.prices) assert.ok(Number.isInteger(p) && p > 0, `${u.id} price ${p}`);
    assert.ok(u.step > 0, u.id);
  }
});

test('prices rise with each level', () => {
  for (const u of UPGRADES) for (let i = 1; i < u.prices.length; i++) assert.ok(u.prices[i] > u.prices[i - 1], u.id);
});

test('a fresh state owns nothing and adds no effect', () => {
  for (const id of ids) {
    assert.equal(owned({}, id), 0);
    assert.equal(effectOf({}, id), 0);
  }
});

test('buying one level deducts exactly its price and leaves the old state alone', () => {
  for (const id of ids) {
    const before = Object.freeze({});
    const u = getUpgrade(id)!;
    const price = u.prices[0];
    const result = buy(before, id, price + 17);
    assert.equal(result.ok, true);
    if (!result.ok) continue;
    assert.equal(result.balance, 17);
    assert.equal(owned(result.state, id), 1);
    assert.equal(owned(before, id), 0);
    assert.equal(effectOf(result.state, id), u.step);
  }
});

test('each level costs its listed price and reaches max level', () => {
  for (const id of ids) {
    const u = getUpgrade(id)!;
    let state = {};
    let balance = u.prices.reduce((a, b) => a + b, 0) + 5;
    for (let level = 1; level <= u.max; level++) {
      const before = balance;
      const result = buy(state, id, balance);
      assert.equal(result.ok, true);
      if (!result.ok) break;
      assert.equal(result.balance, before - u.prices[level - 1]);
      state = result.state;
      balance = result.balance;
      assert.equal(owned(state, id), level);
      assert.equal(effectOf(state, id), level * u.step);
      assert.equal(priceOf(state, id), level < u.max ? u.prices[level] : null);
    }
    assert.equal(balance, 5);
  }
});

test('buying refuses when short of bottles, without changes', () => {
  for (const id of ids) {
    const price = getUpgrade(id)!.prices[0];
    for (const balance of [0, price - 1, -50, Number.NaN]) {
      assert.equal(canBuy({}, id, balance), 'not enough bottles');
      const result = buy({}, id, balance);
      assert.equal(result.ok, false);
      if (!result.ok) assert.equal(result.reason, 'not enough bottles');
    }
    assert.equal(canBuy({}, id, price), null);
  }
});

test('buying refuses at max level even with plenty of bottles', () => {
  for (const id of ids) {
    const u = getUpgrade(id)!;
    const maxed = { [id]: u.max };
    assert.equal(canBuy(maxed, id, 1_000_000), 'max level reached');
    const result = buy(maxed, id, 1_000_000);
    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.reason, 'max level reached');
    assert.equal(owned(maxed, id), u.max);
  }
});

test('effect rises with every level and matches the table step', () => {
  for (const id of ids) {
    const u = getUpgrade(id)!;
    let last = 0;
    for (let level = 1; level <= u.max; level++) {
      const effect = effectOf({ [id]: level }, id);
      assert.ok(effect > last, `${id} level ${level}`);
      assert.ok(Math.abs(effect - level * u.step) < 1e-9, id);
      last = effect;
    }
  }
});

test('owned levels are clamped, and bad saves count as unowned', () => {
  for (const id of ids) {
    const max = getUpgrade(id)!.max;
    assert.equal(owned({ [id]: max + 5 }, id), max);
    assert.equal(owned({ [id]: -2 }, id), 0);
    assert.equal(owned({ [id]: 1.9 }, id), 1);
    assert.equal(owned({ [id]: Number.NaN }, id), 0);
    assert.equal(owned({ [id]: 'lots' as unknown as number }, id), 0);
  }
});

test('unknown upgrade ids are refused and have no effect', () => {
  const bogus = 'bogus' as UpgradeId;
  assert.equal(getUpgrade(bogus), undefined);
  assert.equal(owned({}, bogus), 0);
  assert.equal(effectOf({}, bogus), 0);
  assert.equal(priceOf({}, bogus), null);
  assert.equal(canBuy({}, bogus, 1_000), 'unknown upgrade');
  const result = buy({}, bogus, 1_000);
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.reason, 'unknown upgrade');
});

test('first levels are reachable from a few six-car races (100 finish, 40 per rival beaten)', () => {
  // Last place pays 100, mid-pack 220; the cheapest first level should be within three last places.
  const minFirst = Math.min(...UPGRADES.map(u => u.prices[0]));
  assert.ok(minFirst <= 300, `cheapest first level is ${minFirst}`);
  // Every first level is affordable from two race wins (600 bottles).
  for (const u of UPGRADES) assert.ok(u.prices[0] <= 600, u.id);
});

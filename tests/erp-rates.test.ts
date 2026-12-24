import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addedGantries, charge, CLOCK, placeGantries } from '../src/game/erp.ts';
import { GROUPS, PCU, rate, sourced } from '../src/game/erp-rates.ts';
import { net } from './helpers.ts';

const all = [...placeGantries(net), ...addedGantries(net)];
test('every gantry group in LTA\'s list stands on the road and direction it charges', () => {
  for (const q of GROUPS) { const mine = all.filter(g => g.group === q); assert.equal(mine.length, q.places.length, `${q.no} ${q.name}`);
    for (const g of mine) if (g.strip.kind === 'carriageway') assert.equal(g.road, q.dir, `${q.no} is on ${g.road}`); }
});
test('rates follow LTA where it published them, and one peak only', () => {
  const at = (no: string, t: number) => rate(GROUPS.find(q => q.no === no)!, t), h = (hh: number, mm = 0) => hh * 60 + mm;
  // LTA, Revised ERP Rates from 23 November 2026.
  assert.equal(at('50', h(8, 30)), 5); assert.equal(at('50', h(9, 30)), 0); assert.equal(at('31,33,34', h(8, 30)), 4); assert.equal(at('52,53,74', h(7, 30)), 4);
  assert.equal(at('32,45', h(8, 30)), 4); assert.equal(at('46,67', h(18, 30)), 3); assert.equal(at('46,67', h(19, 30)), 0); assert.equal(at('51', h(18)), 0); assert.equal(at('36', h(9)), 0);
  for (const q of GROUPS) { assert.ok(!!q.am !== !!q.pm, `${q.no} charges in one peak`); for (const v of [...(q.am ?? []), ...(q.pm ?? [])]) assert.ok(v >= 0 && v <= 6);
    assert.equal(rate(q, CLOCK.day), 0); assert.equal(rate(q, CLOCK.night), 0); assert.ok(sourced(q, CLOCK.day)); }
  assert.equal(PCU.motorcycle, 0.5);
});
test('a gantry LTA doesn\'t list stands idle and charges nothing', () => {
  const idle = all.filter(g => !g.group); assert.ok(idle.length > 0); for (const g of idle) for (const t of Object.values(CLOCK)) assert.equal(charge(g, t), 0);
});

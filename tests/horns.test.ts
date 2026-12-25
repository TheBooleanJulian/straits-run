import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hornFor, hornVoice, makeOf } from '@thebooleanjulian/world/audio/horns.ts';
import { DESIGNS } from '@thebooleanjulian/world/traffic/designs.ts';
import { KINDS } from '@thebooleanjulian/world/traffic/traffic.ts';

const kindOf = (group: string) => (group === 'moto' ? 'moto' : hornFor(KINDS.find(k => k.id === group)!.id));
test('every powered model has a make with its own horn', () => {
  const seen = new Map<string, string>();
  for (const d of DESIGNS.filter(d => d.power !== 'none')) {
    const make = makeOf(d.name), kind = kindOf(d.group), v = hornVoice(kind, d.name); assert.ok(make, `${d.name} has no make in horns.ts`);
    assert.ok(v.notes.length && v.notes.every(f => f > 120 && f < 900), `${d.name}: ${v.notes}`);
    const key = `${kind}: ${v.notes} ${v.wave} ${v.bright}`, who = seen.get(key); assert.ok(!who || who === make, `${make} sounds just like ${who}`); seen.set(key, make);
  }
});
test('two models of one make share a horn, and lorries stay deeper than cars, cars than motorcycles', () => {
  assert.equal(hornVoice('car', 'Doyoda Aldis'), hornVoice('car', 'Doyoda Hyace')); assert.equal(makeOf('Alexandre Denis Envyro 500'), 'Alexandre Denis');
  for (const m of ['Doyoda X', 'Merzedes-Bens X', 'Volvoe X', 'BYT X']) assert.ok(hornVoice('air', m).notes[0] < hornVoice('car', m).notes[0] && hornVoice('car', m).notes[0] < hornVoice('moto', m).notes[0]);
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PLACES, placeOf } from '../src/game/places.ts';
import { find } from '@thebooleanjulian/world/game/network.ts';
import { net } from './helpers.ts';
test('every start place on the menu is on the map, on an open stretch of its own road', () => {
  for (const p of PLACES) { const at = find(net, ...p.at); assert.ok(at, p.name); assert.ok(at!.s > 100 && at!.strip.s[at!.strip.n - 1] - at!.s > 150, `${p.name} is too near an end`); }
  assert.equal(new Set(PLACES.map(p => p.id)).size, PLACES.length); assert.equal(placeOf('gone'), PLACES[0]);
});
test('the menu has every control the code reaches for', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8'), main = readFileSync(new URL('../src/main.ts', import.meta.url), 'utf8');
  for (const [, id] of main.matchAll(/\$(?:<\w+>)?\('([\w-]+)'\)/g)) assert.ok(html.includes(`id="${id}"`), id);
});

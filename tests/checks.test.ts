import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { placeChecks, type Check } from '@thebooleanjulian/world/game/checks.ts';
import { net } from './helpers.ts';

const dir = new URL('../src/game/checks/', import.meta.url), files = readdirSync(dir).filter(f => f.endsWith('.ts')).sort();
const all: Check[] = []; for (const f of files) all.push(...(await import(new URL(f, dir).href) as { CHECKS: Check[] }).CHECKS);

test('every spot to check is on a road on the map, once', () => {
  const ids = new Set<string>(); for (const c of all) { assert.ok(!ids.has(c.id), `${c.id} is listed twice`); ids.add(c.id); assert.ok(c.look.length > 20, `${c.id} says what to look at`); }
  const spots = placeChecks(net, all); assert.equal(spots.length, all.length, 'a road name is wrong');
  for (const s of spots) { assert.ok(Math.abs(s.s - s.strip.s[s.strip.parts.find(p => p.id === s.at[0])!.at] - s.at[1]) < 5, `${s.id} lies past the end of ${s.at[0]}`); }
});

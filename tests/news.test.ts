import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { KEYS } from '@thebooleanjulian/world/input/input.ts';
const read = (f: string) => JSON.parse(readFileSync(new URL(f, import.meta.url), 'utf8'));
test('the news starts with this version, newest first', () => {
  const { schema, entries } = read('../public/news.json') as { schema: number; entries: { version: string; date: string; title: { en: string } }[] };
  assert.equal(schema, 1); assert.equal(entries[0].version, read('../package.json').version);
  assert.deepEqual(entries.map(e => e.date), entries.map(e => e.date).sort().reverse()); assert.ok(entries.every(e => e.title.en));
});
test('no key does two things', () => { const all = KEYS.flatMap(k => k.keys); assert.equal(new Set(all).size, all.length); assert.ok(!all.includes('Escape')); });

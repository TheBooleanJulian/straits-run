import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Tally } from '../src/ui/stats.ts';

test('closing the Stats dialog calls back so the main menu can return', () => {
  const on: Record<string, (() => void)[]> = {}, stats = { id: 'stats', addEventListener: (type: string, fn: () => void) => { (on[type] ??= []).push(fn); } };
  const el = (id: string) => ({ id, onclick: null, dataset: {}, textContent: '' });
  const document = { getElementById: (id: string) => (id === 'stats' ? stats : el(id)) }, addEventListener = () => {};
  const had = { document: (globalThis as any).document, addEventListener: (globalThis as any).addEventListener };
  (globalThis as any).document = document; (globalThis as any).addEventListener = addEventListener;
  try {
    let closed = 0; new Tally(() => closed++);
    for (const fn of on.close ?? []) fn();
    assert.equal(closed, 1);
  } finally { (globalThis as any).document = had.document; (globalThis as any).addEventListener = had.addEventListener; }
});

test('dialogs opened from the main menu hand control back to the menu when they close', () => {
  const main = readFileSync(new URL('../src/main.ts', import.meta.url), 'utf8');
  for (const name of ['Tally', 'Boards']) {
    const line = main.split('\n').find(l => l.includes(`new ${name}(`)) ?? '';
    assert.match(line, /shell\.menu\(\)/, `${name} must show the main menu again when its dialog closes`);
  }
});

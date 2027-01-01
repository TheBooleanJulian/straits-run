import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Tally } from '../src/ui/stats.ts';
import { Race } from '../src/game/race.ts';
import { showName } from '../src/ui/online.ts';
import { shownName } from '../src/online/player.ts';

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

test('the main menu and versus show the name, and ask a guest to choose one', () => {
  const made = new Map<string, { textContent: string }>(), g = globalThis as any, had = g.document; g.document = { getElementById: (id: string) => { if (!made.has(id)) made.set(id, { textContent: '' }); return made.get(id); } };
  try { showName(); } finally { g.document = had; }
  assert.match(shownName(), /^Guest \d{4}$/); for (const id of ['menu-name', 'lobby-name']) assert.equal(made.get(id)!.textContent, shownName()); for (const id of ['menu-rename-word', 'lobby-rename']) assert.equal(made.get(id)!.textContent, 'Choose a name');
});

test('the order of a versus race has the player\'s own name in it, and a race against rivals says You', () => {
  const race = (me?: string): Race => Object.assign(Object.create(Race.prototype), { me: me ?? 'You', d: 50, clock: 5, finish: null, rivals: [], trace: { at: () => null }, foes: [{ id: 2, name: 'Teh Tarik', d: 80, time: null, trace: { at: () => null } }] });
  assert.deepEqual(race('Ah Beng').standings.map(s => [s.name, s.you]), [['Teh Tarik', false], ['Ah Beng', true]]); assert.equal(race().standings[1].name, 'You');
  const main = readFileSync(new URL('../src/main.ts', import.meta.url), 'utf8'); assert.match(main, /if \(versus\) race\.me = shownName\(\)/);
});

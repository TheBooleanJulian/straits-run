import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { MAKES } from '../src/vehicle/garage.ts';
import { EMBLEMS, LACQUERS, TOKENS } from '../tools/emblems.ts';

const DIR = 'public/emblems/', slug = (name: string) => name.toLowerCase().replace(/[^a-z0-9]/g, '-');

test('every maker in the garage has an emblem, and every emblem a maker', () => {
  for (const m of MAKES) assert.ok(existsSync(`${DIR}${slug(m.name)}.svg`), `${m.name} needs ${DIR}${slug(m.name)}.svg`);
  assert.deepEqual(readdirSync(DIR).sort(), MAKES.map(m => `${slug(m.name)}.svg`).sort());
});

test('an emblem is a small drawing that stands alone: no picture, font, script or outside link', () => {
  for (const f of readdirSync(DIR)) {
    const svg = readFileSync(DIR + f, 'utf8');
    assert.match(svg, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="-?[\d.]+ -?[\d.]+ [\d.]+ [\d.]+">/, f);
    assert.ok(svg.length < 6000, `${f} is ${svg.length} characters`);
    assert.doesNotMatch(svg, /<(image|text|style|script|foreignObject|font)\b|href="(?!#)|url\((?!#)|data:|NaN|undefined/, f);
  }
});

test('the emblems are what their tool writes: after a change, run npm run emblems', () => {
  assert.deepEqual(Object.keys(EMBLEMS).map(m => `${m}.svg`).sort(), readdirSync(DIR).sort());
  for (const [maker, badge] of Object.entries(EMBLEMS)) assert.equal(readFileSync(`${DIR}${maker}.svg`, 'utf8').replace(/\r\n/g, '\n'), badge.svg(), maker);
});

test('chrome is made of the design tokens, and no emblem brings in a colour of its own', () => {
  const tokens = readFileSync('src/ui/tokens.css', 'utf8'), known = new Set([...TOKENS, ...LACQUERS]), used = new Set<string>();
  for (const c of TOKENS) assert.ok(tokens.includes(c), `${c} is not a design token`);
  for (const f of readdirSync(DIR)) { const svg = readFileSync(DIR + f, 'utf8'); for (const [, c] of svg.matchAll(/(?:fill|stroke|stop-color)="(#\w+|\w+)"/g)) if (c !== 'none') { used.add(c); assert.ok(known.has(c), `${f} uses ${c}`); } }
  assert.deepEqual([...known].filter(c => !used.has(c)), [], 'listed but not used');
});

test('every emblem is metal: a rim or face of chrome or gold, over a dark edge', () => {
  for (const f of readdirSync(DIR)) assert.match(readFileSync(DIR + f, 'utf8'), /="url\(#[rq]\)"/, f);
});

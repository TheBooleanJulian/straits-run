import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { MAKES } from '../src/vehicle/garage.ts';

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

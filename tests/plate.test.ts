import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_PLATE } from '@thebooleanjulian/world/traffic/plates.ts';
import { builtPlate, PLATE_LIMIT, playerPlate, tidyPlate } from '../src/vehicle/plate.ts';

test('the plate holds eight letters and digits, and spaces do not count towards them', () => {
  assert.equal(PLATE_LIMIT, 8);
  assert.equal(tidyPlate('ABCDEFGHJK'), 'ABCDEFGH');
  assert.equal(tidyPlate('AB CD EF GH IJ'), 'AB CD EF GH ', 'the ninth letter is dropped; the space before it stays');
  assert.equal(playerPlate('AB CD EF GH IJ'), 'AB CD EF GH');
});

test('the default plate fits the limit exactly', () => {
  assert.equal(DEFAULT_PLATE, 'STR 4175 R');
  assert.equal(playerPlate('STR 4175 R'), 'STR 4175 R');
});

test('only A to Z, 0 to 9 and spaces are kept; anything else is dropped', () => {
  assert.equal(tidyPlate('ab-c_1.2#3 '), 'ABC123 ');
  assert.equal(tidyPlate('é9'), '9');
  assert.equal(tidyPlate('a/b\\c\t1\n'), 'ABC1');
});

test('letters are made upper case', () => {
  assert.equal(tidyPlate('str 4175 r'), 'STR 4175 R');
  assert.equal(playerPlate('sgx 1'), 'SGX 1');
});

test('runs of spaces become one, and no space comes first', () => {
  assert.equal(tidyPlate('  A   B '), 'A B ');
});

test('a space at the end stays while typing, and is trimmed when the plate is saved', () => {
  assert.equal(tidyPlate('ABC '), 'ABC ');
  assert.equal(playerPlate('ABC '), 'ABC');
});

test('empty input, blank input, or input with no letter or digit reads the default', () => {
  for (const input of ['', '   ', '-- ', '#!', null, undefined]) assert.equal(playerPlate(input), DEFAULT_PLATE, JSON.stringify(input));
});

test('a car built for a service reads its prefix with made-up digits and a letter, never the player\'s plate', () => {
  const services: [design: { id: string; group: string }, prefix: string][] = [
    [{ id: 'everust-ouv', group: 'van' }, 'DEF'], [{ id: 'rav-police', group: 'saloon' }, 'POL'], [{ id: 'ambul', group: 'van' }, 'MED'],
    [{ id: 'fireeng', group: 'lorry' }, 'FIR'], [{ id: 'b12', group: 'bus' }, 'BUS'],
  ];
  for (const [design, prefix] of services) {
    assert.equal(builtPlate(design, 'ABC 1', () => 0), `${prefix} 0000 A`, design.id);
    for (let i = 0; i < 100; i++) assert.match(builtPlate(design, 'ABC 1'), new RegExp(`^${prefix} \\d{4} [A-Z]$`), design.id);
  }
});

test('the player\'s plate goes on a car with no service, and the default when none is saved', () => {
  const aldis = { id: 'aldis', group: 'saloon' };
  assert.equal(builtPlate(aldis, 'sgx 1'), 'SGX 1');
  assert.equal(builtPlate(aldis, ''), DEFAULT_PLATE);
  assert.equal(builtPlate(aldis, undefined), DEFAULT_PLATE);
});

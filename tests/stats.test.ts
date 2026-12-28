import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ACHIEVEMENTS, EMPTY, clean, crash, drive, finish } from '../src/game/stats.ts';

const ids = (won: { id: string }[]) => won.map(a => a.id).sort();

test('every achievement has its own id', () => {
  assert.equal(new Set(ACHIEVEMENTS.map(a => a.id)).size, ACHIEVEMENTS.length);
});

test('a damaged or old save gives zeros, keeping what is valid', () => {
  assert.deepEqual(clean(null), EMPTY);
  assert.deepEqual(clean('nope'), EMPTY);
  const s = clean({ metres: -5, seconds: 12, topKmh: Infinity, courses: ['a', 'a', 3, ''], unlocked: ['win-1'] });
  assert.equal(s.metres, 0);
  assert.equal(s.seconds, 12);
  assert.equal(s.topKmh, 0);
  assert.deepEqual(s.courses, ['a']);
  assert.deepEqual(s.unlocked, ['win-1']);
});

test('driving adds distance and time, and keeps the top speed', () => {
  let s = EMPTY;
  for (let i = 0; i < 500; i++) s = drive(s, 1, 1 / 120, 80).stats;
  assert.ok(Math.abs(s.metres - 500) < 1e-9);
  const r = drive(s, 0, 0, 130);
  assert.equal(r.stats.topKmh, 130);
  assert.equal(drive(r.stats, 0, 0, 40).stats.topKmh, 130);
});

test('a respawn-sized jump is not counted as driving', () => {
  assert.equal(drive(EMPTY, 900, 1 / 120, 0).stats.metres, 2);
  assert.equal(drive(EMPTY, -4, 0, 0).stats.metres, 0);
});

test('driving 1 km earns the first achievement, once', () => {
  let s = EMPTY, won: string[] = [];
  for (let i = 0; i < 1000; i++) { const r = drive(s, 1, 0, 0); s = r.stats; won = won.concat(ids(r.won)); }
  assert.deepEqual(won, ['drive-1km']);
  assert.ok(s.unlocked.includes('drive-1km'));
});

test('a win counts as a race, a win and a podium, and a versus win on versus', () => {
  const r = finish(EMPTY, 1, 'sengkang', true).stats;
  assert.equal(r.races, 1); assert.equal(r.wins, 1); assert.equal(r.podiums, 1); assert.equal(r.versusWins, 1);
  assert.deepEqual(r.courses, ['sengkang']);
});

test('fourth place is a race but not a podium; repeats of a route count once', () => {
  let s = finish(EMPTY, 4, 'tunnel', false).stats;
  s = finish(s, 2, 'tunnel', true).stats;
  assert.equal(s.races, 2); assert.equal(s.wins, 0); assert.equal(s.podiums, 1); assert.equal(s.versusWins, 0);
  assert.deepEqual(s.courses, ['tunnel']);
});

test('the first win gives two achievements at once', () => {
  const r = finish(EMPTY, 1, 'a', false);
  assert.deepEqual(ids(r.won), ['finish-1', 'win-1']);
});

test('three wins give Hat Trick', () => {
  let s = EMPTY, won: string[] = [];
  for (const c of ['a', 'b', 'c']) { const r = finish(s, 1, c, false); s = r.stats; won = won.concat(ids(r.won)); }
  assert.ok(won.includes('win-3'));
  assert.equal(s.courses.length, 3);
});

test('ten hard crashes earn Accident Prone and nothing earlier', () => {
  let s = EMPTY, got: string[] = [];
  for (let i = 0; i < 10; i++) { const r = crash(s); s = r.stats; got = got.concat(ids(r.won)); }
  assert.deepEqual(got, ['crash-10']);
});

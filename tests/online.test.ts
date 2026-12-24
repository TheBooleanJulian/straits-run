import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { net } from './helpers.ts';
import { plan } from '../src/game/route.ts';
import { COURSES } from '../src/game/routes.ts';
import { Link, placeAt } from '../src/online/link.ts';
import { Times, type Db } from '../server/board.ts';
import { MOST, World } from '../server/world.ts';
import { cleanName, LENGTHS, parseClient, quickest, RIDE, type State, type ToClient } from '../shared/online.ts';
import { RIDES } from '../src/vehicle/garage.ts';

const times = () => { const sql = new DatabaseSync(':memory:'); let now = 1e12, n = 0; const db: Db = { run: (q, ...a) => sql.prepare(q).all(...a) as Record<string, unknown>[] }; return { t: new Times(db, () => now, () => `run-${++n}`), wait: (ms: number) => { now += ms; } }; };
const C = 'sengkang', good = quickest(C) + 30_000;

test('every race has a leaderboard, with the length it has on the map', () => { assert.deepEqual(Object.keys(LENGTHS).sort(), COURSES.map(c => c.id).sort()); for (const c of COURSES) assert.ok(Math.abs(plan(net, c.from, c.to).length - LENGTHS[c.id]) < 60, c.id); assert.ok(RIDES.every(r => RIDE.test(r.id))); });

test('names are kept short, plain and friendly', () => {
  assert.equal(cleanName('  Mei   Ling '), 'Mei Ling'); assert.equal(cleanName('美玲'), '美玲'); for (const bad of ['', 'x', 'a'.repeat(17), '<b>hi</b>', 'sh1t head', 'F.u.c.k', 5, null, '\u202Eevil']) assert.equal(cleanName(bad), null, String(bad));
});

test('the leaderboard keeps each player\'s best, in order, and shows nobody\'s id', () => {
  const { t, wait } = times(); t.name('A', 'Ann'); t.name('B', 'Ben'); const race = (p: string, ms: number) => { const r = t.start(p, C)!; wait(ms + 4000); return t.finish(p, r, ms, 'cyvic'); };
  assert.deepEqual(race('A', good + 5000), { ok: true, best: true, place: 1 }); assert.deepEqual(race('B', good), { ok: true, best: true, place: 1 }); assert.deepEqual(race('A', good + 9000), { ok: true, best: false, place: 2 }); assert.deepEqual(race('A', good - 1000), { ok: true, best: true, place: 1 });
  const b = t.board(C, 'B')!; assert.deepEqual(b.top.map(e => e.name), ['Ann', 'Ben']); assert.equal(b.you!.place, 2); assert.equal(b.total, 2); assert.ok(!JSON.stringify(b).includes('"A"')); assert.equal(t.board('nowhere', null), null); assert.equal(t.board('constructor', null), null);
});

test('a time needs a run the server opened, for that player, once, and must be possible', () => {
  const { t, wait } = times(); t.name('A', 'Ann'); t.name('B', 'Ben'); const why = (r: ReturnType<typeof t.finish>) => (r.ok ? 'ok' : r.why);
  assert.equal(why(t.finish('A', 'made-up', good, 'x')), 'no-run'); let r = t.start('A', C)!; wait(good + 1000); assert.equal(why(t.finish('B', r, good, 'x')), 'no-run', 'not someone else\'s'); assert.equal(why(t.finish('A', r, good, 'x')), 'ok'); assert.equal(why(t.finish('A', r, good, 'x')), 'no-run', 'not twice');
  r = t.start('A', C)!; wait(good); assert.equal(why(t.finish('A', r, quickest(C) - 1, 'x')), 'too-fast'); r = t.start('A', C)!; wait(good - 20_000); assert.equal(why(t.finish('A', r, good, 'x')), 'clock'); r = t.start('Z', C)!; wait(good); assert.equal(why(t.finish('Z', r, good, 'x')), 'no-name');
});

test('deleting a player removes the name and every time, and leaves the others', () => {
  const { t, wait } = times(); for (const p of ['A', 'B']) { t.name(p, `Name ${p}`); const r = t.start(p, C)!; wait(good); t.finish(p, r, good, 'x'); } t.forget('A'); const b = t.board(C, 'A')!; assert.equal(b.total, 1); assert.equal(b.you, null); assert.equal(b.top[0].name, 'Name B');
});

const at = (x: number, z = 0): State => [x, 0, z, 0, 0, 10, 0];
test('players in a world hear about those near them often and the rest as dots, and about who comes and goes', () => {
  const box = new Map<number, ToClient[]>(), w = new World((id, m) => { const l = box.get(id) ?? []; l.push(m); box.set(id, l); }), take = (id: number, t: string) => { const l = (box.get(id) ?? []).filter(m => m.t === t); box.set(id, []); return l; };
  for (const [id, x] of [[1, 0], [2, 100], [3, 9000]]) { w.join({ t: 'join', name: `P${id}`, ride: 'cyvic' }, 0, id); w.hear(id, { t: 'at', s: at(x) }, 0); } assert.deepEqual(take(3, 'who')[0], { t: 'who', list: [[1, 'P1', 'cyvic'], [2, 'P2', 'cyvic']] }); box.clear();
  w.tick(10); assert.deepEqual(take(1, 'near'), [{ t: 'near', list: [[2, ...at(100)]] }]); w.tick(20); assert.deepEqual(take(1, 'near'), [], 'nothing new, nothing sent'); for (let k = 0; k < 12; k++) w.tick(30); assert.deepEqual(take(1, 'far'), [{ t: 'far', list: [[3, 9000, 0]] }]);
  w.leave(2); assert.deepEqual(take(1, 'gone'), [{ t: 'gone', id: 2 }]); w.hear(1, { t: 'at', s: at(5) }, 30_000); assert.deepEqual(w.tick(30_001), [3], 'the quiet one is cut off');
  for (let id = 10; w.size < MOST; id++) assert.ok(w.join({ t: 'join', name: 'Name', ride: 'x' }, 0, id)); assert.equal(w.join({ t: 'join', name: 'Name', ride: 'x' }, 0, 999), false);
});

test('the server takes only well-formed messages', () => {
  assert.ok(parseClient('{"t":"at","s":[1,2,3,0,0,10,5]}')); for (const bad of ['', '{', 'null', '{"t":"at","s":[1,2,3]}', '{"t":"at","s":[1,2,3,0,0,1e9,0]}', '{"t":"at","s":["1",2,3,0,0,1,0]}', '{"t":"join","name":"<x>","ride":"cyvic"}', '{"t":"join","name":"Ann","ride":"../x"}', '{"t":"other"}', `"${'x'.repeat(500)}"`, 7]) assert.equal(parseClient(bad), null, String(bad));
});

test('others are drawn moving smoothly between reports, a little on when news is late, and not at all when it stops', () => {
  const trail = [{ t: 0, s: at(0, 0) }, { t: 100, s: at(2, -1) }], s = placeAt(trail, 50)!; assert.equal(s[0], 1); assert.equal(s[2], -0.5); assert.ok(Math.abs(placeAt(trail, 200)![2] + 2) < 1e-9, 'carried on at 10 m/s'); assert.equal(placeAt(trail, 9000), null); assert.equal(placeAt([], 0), null);
  assert.equal(placeAt([{ t: 0, s: at(0) }, { t: 100, s: at(500) }], 50)![0], 500, 'a jump is a jump');
  const round = placeAt([{ t: 0, s: [0, 0, 0, 3.1, 0, 0, 0] }, { t: 100, s: [0, 0, 0, -3.1, 0, 0, 0] }], 50)!; assert.ok(Math.abs(Math.abs(round[3]) - Math.PI) < 0.01, 'turns the short way');
  const l = new Link(); l.hear({ t: 'who', list: [[4, 'Ann', 'cyvic']] }, 0); l.hear({ t: 'near', list: [[4, ...at(7)]] }, 10); assert.equal(l.others.get(4)!.x, 7); l.hear({ t: 'gone', id: 4 }, 20); assert.equal(l.others.size, 0);
});

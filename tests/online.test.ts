import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import postgres from 'postgres';
import { net } from './helpers.ts';
import { plan } from '../src/game/route.ts';
import { COURSES } from '../src/game/routes.ts';
import { Link, placeAt } from '../src/online/link.ts';
import { asPlayer, withDb, type Posted, type Times } from '../server/board.ts';
import { LATE, WAIT } from '../server/rooms.ts';
import { MOST, World } from '../server/world.ts';
import { easier, skyOf } from '../src/online/sky.ts';
import { atYard, cleanChat, cleanName, cleanRoomCode, isSky, LENGTHS, parseClient, quickest, RIDE, roomLink, type Class, type Room, type State, type ToClient, type ToServer, YARD } from '../shared/online.ts';
import { RIDE_IDS } from '../shared/rides.ts';
import { raceRide, RIDES, rideOf } from '../src/vehicle/garage.ts';

// The leaderboard's own tests need a Postgres: `npm run db:local` starts one and prints the address to put in TEST_DATABASE_URL.
const url = process.env.TEST_DATABASE_URL, skip = !url && 'needs TEST_DATABASE_URL', sql = url ? postgres(url, { max: 8, fetch_types: false }) : null!; after(() => sql?.end());
/** Each call in a transaction of its own as the player asking, the way the server does it. */
const as = <V>(p: string | null, work: (t: Times) => Promise<V>) => asPlayer(sql, p, work), t = {
  name: (p: string, name: string) => as(p, q => q.name(p, name)), forget: (p: string) => as(p, q => q.forget(p)), start: (p: string, name: string, course: string) => as(p, q => q.start(p, name, course)),
  finish: (p: string, ...rest: [string, number, string, (Class | null)?, ('D' | 'W' | 'S' | null)?]) => as(p, q => q.finish(p, ...rest)), board: (course: string, p: string | null, kind: Class | null = null) => as(p, q => q.board(course, p, kind)),
};
/** Plain SQL as a player, past the server's own checks, so that only the database's are left. */
const raw = <V>(p: string | null, work: (tx: postgres.TransactionSql) => Promise<V>, db = sql) => db.begin(async tx => { if (p !== null) await tx`select set_config('app.player', ${p}, true)`; return work(tx); }) as Promise<V>;
const C = 'sengkang', good = Math.ceil(quickest(C)) + 30_000, someone = () => randomBytes(32).toString('hex');
/** A run that began long enough ago for a time of ms. */
const begin = async (p: string, name: string, ms: number) => { const run = (await t.start(p, name, C))!; await raw(p, tx => tx`update straits_run.runs set started = now() - make_interval(secs => ${ms / 1000}) where id = ${run}`); return run; }, empty = async () => { for (const { id } of await sql`select id from straits_run.players`) await t.forget(id); };
const why = (r: Posted) => (r.ok ? 'ok' : r.why);

test('every race has a leaderboard, with the length it has on the map', () => { assert.deepEqual(Object.keys(LENGTHS).sort(), COURSES.map(c => c.id).sort()); for (const c of COURSES) assert.ok(Math.abs(plan(net, c.from, c.to).length - LENGTHS[c.id]) < 60, c.id); assert.ok(RIDES.every(r => RIDE.test(r.id))); });

test('names are kept short, plain and friendly', () => {
  assert.equal(cleanName('  Mei   Ling '), 'Mei Ling'); assert.equal(cleanName('美玲'), '美玲'); for (const bad of ['', 'x', 'a'.repeat(17), '<b>hi</b>', 'sh1t head', 'F.u.c.k', 5, null, '\u202Eevil']) assert.equal(cleanName(bad), null, String(bad));
});

test('the leaderboard keeps each player\'s best, in order, and shows nobody\'s id', { skip }, async () => {
  await empty(); const [a, b] = [someone(), someone()], race = async (p: string, name: string, ms: number) => t.finish(p, await begin(p, name, ms), ms, 'cyvic');
  assert.deepEqual(await race(a, 'Ann', good + 5000), { ok: true, best: true, place: 1 }); assert.deepEqual(await race(b, 'Ben', good), { ok: true, best: true, place: 1 }); assert.deepEqual(await race(a, 'Ann', good + 9000), { ok: true, best: false, place: 2 }); assert.deepEqual(await race(a, 'Anna', good - 1000), { ok: true, best: true, place: 1 });
  const board = (await t.board(C, b))!; assert.deepEqual(board.top.map(e => [e.place, e.name, e.ms]), [[1, 'Anna', good - 1000], [2, 'Ben', good]]); assert.equal(board.you!.place, 2); assert.equal(board.total, 2); assert.ok(!JSON.stringify(board).includes(a)); assert.equal(await t.board('constructor', null), null);
  for (let k = 0; k < 22; k++) await race(someone(), 'Quick one', good - 5000 - k); const far = (await t.board(C, b))!; assert.equal(far.top.length, 20); assert.equal(far.you!.place, 24, 'your own place shows however far down'); assert.equal((await t.board(C, null))!.you, null);
});

test('a time needs a run the server opened, for that player, once, and must be possible', { skip }, async () => {
  const [a, b] = [someone(), someone()]; await t.name(b, 'Ben'); assert.equal(why(await t.finish(a, 'made-up', good, 'x')), 'no-run'); assert.equal(why(await t.finish(a, randomUUID(), good, 'x')), 'no-run');
  let r = await begin(a, 'Ann', good); assert.equal(why(await t.finish(b, r, good, 'x')), 'no-run', 'not someone else\'s'); const both = await Promise.all([t.finish(a, r, good, 'x'), t.finish(a, r, good, 'x')]); assert.deepEqual(both.map(why).sort(), ['no-run', 'ok'], 'once, even when asked twice at the same moment');
  r = await begin(a, 'Ann', good); assert.equal(why(await t.finish(a, r, quickest(C) - 1, 'x')), 'too-fast'); r = await begin(a, 'Ann', good - 20_000); assert.equal(why(await t.finish(a, r, good, 'x')), 'clock'); assert.equal(await t.start(a, 'Ann', 'nowhere'), null);
});

test('deleting a player removes the name and every time, and leaves the others', { skip }, async () => {
  await empty(); const [a, b] = [someone(), someone()]; for (const p of [a, b]) await t.finish(p, await begin(p, p === a ? 'Ann' : 'Ben', good), good, 'x'); await begin(a, 'Ann', 5); await t.forget(a);
  const left = (await t.board(C, a))!; assert.equal(left.total, 1); assert.equal(left.you, null); assert.equal(left.top[0].name, 'Ben'); for (const table of ['players', 'times', 'runs']) assert.equal((await raw(a, tx => tx.unsafe(`select 1 from straits_run.${table} where ${table === 'players' ? 'id' : 'player'} = '${a}'`))).length, 0, table);
});

test('a database that cannot be reached is an error, not a wait', async () => { await assert.rejects(withDb('postgres://x@127.0.0.1:1/x', () => {}, null, q => q.board(C, null))); });

// The database's own rules (db/*_player_rls.sql), numbered as in docs/plans/2026-01-02-player-rls.md.
const TABLES = ['players', 'times', 'runs'] as const, own = (table: string) => (table === 'players' ? 'id' : 'player'), refused = { code: '42501' };
const count = async (p: string, of = p) => Promise.all(TABLES.map(async table => (await raw(p, tx => tx.unsafe(`select 1 from straits_run.${table} where ${own(table)} = '${of}'`))).length));
/** Ann and Ben, each with a name, a time and a run under way. */
const two = async () => { await empty(); const [a, b] = [someone(), someone()]; for (const [p, name, ms] of [[a, 'Ann', good], [b, 'Ben', good + 1000]] as const) { assert.equal(why(await t.finish(p, await begin(p, name, ms), ms, 'x')), 'ok'); await t.start(p, name, C); } return [a, b]; };
const inserts = (p: string) => [`insert into straits_run.players (id, name) values ('${p}', 'Mallory')`, `insert into straits_run.times (course, player, ms, ride) values ('other', '${p}', 1, 'x')`, `insert into straits_run.runs (player, course) values ('${p}', '${C}')`];
/** Changes to every row the database will allow: no `where`, so only the policies hold them back. */
const sweeps = ["update straits_run.players set name = 'Mallory'", 'update straits_run.times set ms = 1', "update straits_run.runs set course = 'other'", 'delete from straits_run.times', 'delete from straits_run.runs', 'delete from straits_run.players'];

test('rules 1: the tables have exactly the policies they should, and the broad one is gone', { skip }, async () => {
  const found = (await sql`select tablename || '.' || policyname || ' ' || cmd as p from pg_policies where schemaname = 'straits_run' and tablename in ('players', 'times', 'runs')`).map(r => r.p).sort();
  assert.deepEqual(found, ['players.players_delete_own DELETE', 'players.players_insert_own INSERT', 'players.players_read SELECT', 'players.players_update_own UPDATE', 'runs.runs_own ALL', 'times.times_insert_own INSERT', 'times.times_read SELECT', 'times.times_update_own UPDATE']);
  assert.equal((await sql`select 1 from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'straits_run' and c.relname in ('players', 'times', 'runs') and c.relrowsecurity`).length, 3);
  const [me] = await sql`select rolname, rolsuper or rolbypassrls as free from pg_roles where rolname = current_user`; assert.deepEqual({ ...me }, { rolname: 'straits_run_app', free: false }, 'these tests must run as the app, or they prove nothing');
});

test('rules 2: a player writes their own name, run and time', { skip }, async () => {
  await empty(); const a = someone(), run = await begin(a, 'Ann', good); assert.deepEqual(await count(a), [1, 0, 1]); assert.deepEqual(await t.finish(a, run, good, 'x'), { ok: true, best: true, place: 1 }); assert.deepEqual(await count(a), [1, 1, 0]);
});

test('rules 3: a player cannot touch another\'s rows, nor see their run', { skip }, async () => {
  const [a, b] = await two(), all = () => raw(b, tx => tx.unsafe(`select p.name, t.ms, t.ride, r.id, r.course from straits_run.players p join straits_run.times t on t.player = p.id join straits_run.runs r on r.player = p.id where p.id = '${b}'`)), before = [...await all()].map(r => ({ ...r })); assert.equal(before.length, 1);
  for (const table of TABLES) { const set = table === 'players' ? "name = 'Mallory'" : "course = 'other'"; for (const q of [`update straits_run.${table} set ${set}`, `delete from straits_run.${table}`]) assert.equal((await raw(a, tx => tx.unsafe(`${q} where ${own(table)} = '${b}'`))).count, 0, q); }
  assert.deepEqual(await count(a, b), [1, 1, 0], 'name and time are public, the run is not'); for (const q of inserts(b)) await assert.rejects(raw(a, tx => tx.unsafe(q)), refused, q);
  await assert.rejects(as(a, q => q.name(b, 'Mallory')), refused, 'over the other\'s name'); await assert.rejects(raw(a, tx => tx`update straits_run.times set course = 'other', player = ${b} where player = ${a}`), refused, 'handing over a time');
  for (const q of sweeps) assert.ok((await raw(a, tx => tx.unsafe(q))).count <= 1, q); assert.deepEqual([...await all()].map(r => ({ ...r })), before); assert.deepEqual(await count(b), [1, 1, 1]);
});

test('rules 4: with no player set, or an empty one, nothing can be written', { skip }, async () => {
  const [a, b] = await two(); for (const nobody of [null, '']) {
    for (const q of inserts(someone())) await assert.rejects(raw(nobody, tx => tx.unsafe(q)), refused, q); for (const q of sweeps) assert.equal((await raw(nobody, tx => tx.unsafe(q))).count, 0, q);
    assert.equal((await raw(nobody, tx => tx`select 1 from straits_run.runs`)).length, 0);
  } assert.deepEqual([await count(a), await count(b)], [[1, 1, 1], [1, 1, 1]]);
});

test('rules 5: anyone can read the leaderboard, and the server cannot write without a player', { skip }, async () => {
  const [a] = await two(), board = (await t.board(C, null))!; assert.deepEqual(board.top.map(e => [e.place, e.name, e.ms]), [[1, 'Ann', good], [2, 'Ben', good + 1000]]); assert.equal(board.total, 2); assert.equal(board.you, null);
  await assert.rejects(as(null, q => q.name(a, 'Mallory')), refused); await assert.rejects(as(null, q => q.start(someone(), 'Mallory', C)), refused);
});

test('rules 6: a connection used again has forgotten the player, after a commit and after a rollback', { skip }, async () => {
  const [a] = await two(), one = postgres(url!, { max: 1, fetch_types: false }); try {
    const now = async () => { const [r] = await one`select pg_backend_pid() as pid, coalesce(current_setting('app.player', true), '') as player`; return { ...r }; }, first = await now(); assert.equal(first.player, '');
    const write = () => one`update straits_run.players set name = 'Mallory' where id = ${a}`, insert = () => one`insert into straits_run.times (course, player, ms, ride) values ('other', ${a}, 1, 'x')`;
    await asPlayer(one, a, async q => { await q.name(a, 'Anna'); }); assert.deepEqual(await now(), first, 'after a commit'); assert.equal((await write()).count, 0); await assert.rejects(insert(), refused);
    await assert.rejects(asPlayer(one, a, async q => { await q.name(a, 'Annie'); throw new Error('halfway'); }), /halfway/); assert.deepEqual(await now(), first, 'after a rollback'); assert.equal((await write()).count, 0); await assert.rejects(insert(), refused);
    assert.equal((await t.board(C, a))!.you!.name, 'Anna');
  } finally { await one.end(); }
});

test('rules 7: a player who deletes themselves takes only their own rows', { skip }, async () => {
  const [a, b] = await two(); await t.forget(a); assert.deepEqual(await count(a), [0, 0, 0]); assert.deepEqual(await count(b), [1, 1, 1]);
});

const at = (x: number, z = 0): State => [x, 0, z, 0, 0, 10, 0];
test('players in a world hear about those near them often and the rest as dots, and about who comes and goes', () => {
  const box = new Map<number, ToClient[]>(), w = new World((id, m) => { const l = box.get(id) ?? []; l.push(m); box.set(id, l); }), take = (id: number, t: string) => { const l = (box.get(id) ?? []).filter(m => m.t === t); box.set(id, []); return l; };
  for (const [id, x] of [[1, 0], [2, 100], [3, 9000]]) { w.join({ t: 'join', name: `P${id}`, ride: 'cyvic', colour: -1, finish: 0 }, 0, id); w.hear(id, { t: 'at', w: 0, s: at(x) }, 0); } assert.deepEqual(take(3, 'who')[0], { t: 'who', list: [[1, 'P1', 'cyvic', -1, 0], [2, 'P2', 'cyvic', -1, 0]] }); box.clear();
  w.tick(10); assert.deepEqual(take(1, 'near'), [{ t: 'near', list: [[2, 0, ...at(100)]] }]); w.tick(20); assert.deepEqual(take(1, 'near'), [], 'nothing new, nothing sent'); for (let k = 0; k < 20; k++) w.tick(30); assert.deepEqual(take(1, 'far'), [{ t: 'far', list: [[3, 9000, 0]] }]);
  w.leave(2); assert.deepEqual(take(1, 'gone'), [{ t: 'gone', id: 2 }]); w.hear(1, { t: 'at', w: 0, s: at(5) }, 30_000); assert.deepEqual(w.tick(30_001), [3], 'the quiet one is cut off');
  for (let id = 10; w.size < MOST; id++) assert.ok(w.join({ t: 'join', name: 'Name', ride: 'x', colour: -1, finish: 0 }, 0, id)); assert.equal(w.join({ t: 'join', name: 'Name', ride: 'x', colour: -1, finish: 0 }, 0, 999), false);
});

test('the server takes only well-formed messages', () => {
  assert.ok(parseClient('{"t":"at","w":5,"s":[1,2,3,0,0,10,5]}')); for (const bad of ['', '{', 'null', '{"t":"at","w":5,"s":[1,2,3]}', '{"t":"at","w":5,"s":[1,2,3,0,0,1e9,0]}', '{"t":"at","w":5,"s":["1",2,3,0,0,1,0]}', '{"t":"join","name":"<x>","ride":"cyvic"}', '{"t":"join","name":"Ann","ride":"../x"}', '{"t":"other"}', `"${'x'.repeat(500)}"`, 7]) assert.equal(parseClient(bad), null, String(bad));
});

test('traffic messages are checked number by number, passed on only to those nearby, and dated by the server if their time is odd', () => {
  const s = [1, 2, 3, 0, 0, 10, 0], msg = (o: object) => parseClient(JSON.stringify({ t: 'at', w: 5, s, ...o })), road = [1000001, 0, 12, 300.5, -2, 20, 4], look = [1000001, 0, 5, 0.5, 1, -1, -1, 0, 0]; assert.deepEqual(msg({ c: [road], k: [look], g: [[1000001, 2, 1]], x: [7] }), { t: 'at', w: 5, s, c: [road], k: [look], g: [[1000001, 2, 1]], x: [7] }); assert.deepEqual(msg({ c: [], x: [] }), { t: 'at', w: 5, s });
  for (const bad of [{ c: 5 }, { c: [[1, 2]] }, { c: [[1000001, 0, 12, 300.5, -2, 1e9, 4]] }, { c: [[1000001, 0, -1, 300.5, -2, 20, 4]] }, { c: [[1000001, 0, 12, '3', -2, 20, 4]] }, { c: Array(111).fill(road) }, { k: [[1000001, 2, 5, 0.5, 1, -1, -1, 0, 0]] }, { g: [[1, 2]] }, { x: ['a'] }, { x: Array(111).fill(1) }, { w: '5' }, { w: null }]) assert.equal(msg(bad), null, JSON.stringify(bad).slice(0, 60)); assert.equal(parseClient(JSON.stringify({ t: 'say', text: 'x'.repeat(1000) })), null, 'only reports may be long');
  const box = new Map<number, ToClient[]>(), w = new World((id, m) => { box.set(id, [...(box.get(id) ?? []), m]); }); for (const [id, x] of [[1, 0], [2, 1500], [3, 5000]]) { w.join({ t: 'join', name: `P${id}`, ride: 'cyvic', v: '', colour: -1, finish: 0 }, 1e6, id); w.hear(id, { t: 'at', w: 1e6, s: at(x) }, 1e6); } box.clear();
  w.hear(1, { t: 'at', w: 9e9, s: at(0), x: [5] }, 1e6); assert.deepEqual(box.get(2), [{ t: 'cars', from: 1, w: 1e6 + 50, x: [5] }]); assert.equal(box.get(1), undefined); assert.equal(box.get(3), undefined); w.hear(2, { t: 'ping', c: 3 }, 1e6); assert.deepEqual(box.get(2)!.pop(), { t: 'pong', c: 3, now: 1e6 });
  w.hear(1, { t: 'ride', ride: 'cyvic', name: 'Mei', colour: -1, finish: 0 }, 1e6); assert.deepEqual(box.get(3)!.pop(), { t: 'who', list: [[1, 'Mei', 'cyvic', -1, 0]] }, 'a guest who chooses a name');
});

test('others are drawn moving smoothly between reports, a little on when news is late, and not at all when it stops', () => {
  const trail = [{ t: 0, s: at(0, 0) }, { t: 100, s: at(2, -1) }], s = placeAt(trail, 50)!; assert.equal(s[0], 1); assert.equal(s[2], -0.5); assert.ok(Math.abs(placeAt(trail, 200)![2] + 2) < 1e-9, 'carried on at 10 m/s'); assert.equal(placeAt(trail, 9000), null); assert.equal(placeAt([], 0), null);
  assert.equal(placeAt([{ t: 0, s: at(0) }, { t: 100, s: at(500) }], 50)![0], 500, 'a jump is a jump');
  const round = placeAt([{ t: 0, s: [0, 0, 0, 3.1, 0, 0, 0] }, { t: 100, s: [0, 0, 0, -3.1, 0, 0, 0] }], 50)!; assert.ok(Math.abs(Math.abs(round[3]) - Math.PI) < 0.01, 'turns the short way');
  const l = new Link(); l.hear({ t: 'who', list: [[4, 'Ann', 'cyvic', -1, 0]] }, 0); l.hear({ t: 'near', list: [[4, 5, ...at(7)]] }, 10); assert.equal(l.others.get(4)!.x, 7); l.hear({ t: 'gone', id: 4 }, 20); assert.equal(l.others.size, 0);
});

test('chat passes ordinary lines on to everyone, and stops links, phone numbers, rude words and floods', () => {
  for (const ok of ['hello everyone', '你好 lah', 'meet at exit 9, 8.30pm', 'race you to the ECP!', 'Scunthorpe is a town', 'grape juice', '50 km/h ok?']) assert.equal(cleanChat(ok), ok); assert.equal(cleanChat('  two\n lines '), 'two lines');
  for (const bad of ['', 'see https://x.example', 'go to evil.com now', 'call 9123 4567', 'me@mail.example', 'fuck off', 'f u c k', 'sh1t', 'x'.repeat(121), 7]) assert.equal(cleanChat(bad), null, String(bad));
  const got: [number, ToClient][] = [], w = new World((id, m) => got.push([id, m])); for (const id of [1, 2]) w.join({ t: 'join', name: `P${id}`, ride: 'cyvic', colour: -1, finish: 0 }, 0, id); got.length = 0;
  w.hear(1, { t: 'say', text: 'hi all' }, 0); assert.deepEqual(got.splice(0), [[1, { t: 'said', id: 1, text: 'hi all' }], [2, { t: 'said', id: 1, text: 'hi all' }]]); w.hear(1, { t: 'say', text: 'www.x.example' }, 0); assert.deepEqual(got.splice(0), [[1, { t: 'unsaid', why: 'words' }]], 'only its writer is told');
  for (let k = 0; k < 6; k++) w.hear(1, { t: 'say', text: `line ${k}` }, 1); assert.equal(got.filter(([id, m]) => id === 2 && m.t === 'said').length, 2); assert.ok(got.some(([, m]) => m.t === 'unsaid' && m.why === 'fast')); got.length = 0; w.hear(1, { t: 'say', text: 'later' }, 9000); assert.equal(got.length, 2);
});

test('paint travels with the vehicle, and anything odd becomes the usual paint', () => {
  assert.deepEqual(parseClient('{"t":"ride","ride":"cyvic","colour":255,"finish":2}'), { t: 'ride', ride: 'cyvic', colour: 255, finish: 2 }); assert.deepEqual(parseClient('{"t":"ride","ride":"cyvic","colour":-5,"finish":9}'), { t: 'ride', ride: 'cyvic', colour: -1, finish: 0 });
});

test('a versus room: open, enter, start together, and finish by the server\'s own clock', () => {
  const box = new Map<number, ToClient[]>(), w = new World((id, m) => { box.set(id, [...(box.get(id) ?? []), m]); }), rooms = (id: number): Room[] => { const l = (box.get(id) ?? []).filter(m => m.t === 'rooms'); return (l[l.length - 1] as { list: Room[] })?.list ?? []; }, say = (id: number, m: ToServer, now: number) => w.hear(id, m, now);
  for (const id of [1, 2, 3]) w.join({ t: 'join', name: `P${id}`, ride: 'cyvic', colour: -1, finish: 0 }, 0, id); say(1, { t: 'open', course: C }, 0); const room = rooms(3)[0]; assert.deepEqual([room.host, room.in, room.racing], [1, [1], false], 'everyone sees it');
  say(1, { t: 'go' }, 5); assert.equal(rooms(1)[0].racing, false, 'not alone'); say(2, { t: 'enter', room: room.id }, 10); say(2, { t: 'go' }, 20); assert.equal(rooms(1)[0].racing, false, 'only the host starts it'); say(1, { t: 'go' }, 1000); const go = 1000 + WAIT;
  const grid = (id: number) => box.get(id)?.find(m => m.t === 'grid'); assert.deepEqual(grid(2), { t: 'grid', course: C, slot: 1, field: [1, 2], wait: WAIT }); assert.equal(grid(3), undefined);
  say(2, { t: 'done' }, go + 1000); assert.deepEqual(rooms(3)[0].home, [], 'too soon to be true'); const ms = Math.ceil(quickest(C)) + 5000; say(2, { t: 'done' }, go + ms); say(2, { t: 'done' }, go + ms + 9000); assert.deepEqual(rooms(3)[0].home, [[2, ms]]);
  say(1, { t: 'done' }, go + ms + 3000); assert.deepEqual([rooms(3)[0].racing, rooms(3)[0].last], [false, [['P2', ms], ['P1', ms + 3000]]]);
  // Someone who never finishes doesn't hold the room for ever, and the host's leaving hands it on.
  say(1, { t: 'go' }, 1e6); say(1, { t: 'done' }, 1e6 + WAIT + ms); for (const id of [1, 2, 3]) say(id, { t: 'at', w: 0, s: at(0) }, 1e6 + WAIT + ms + LATE); w.tick(1e6 + WAIT + ms + LATE + 1); assert.deepEqual(rooms(3)[0].last, [['P1', ms], ['P2', null]]);
  w.leave(1); assert.equal(rooms(3)[0].host, 2); say(2, { t: 'exit' }, 3e6); assert.deepEqual(rooms(3), []);
});

test('the host\'s time, weather and traffic go with the room and the race', () => {
  const box = new Map<number, ToClient[]>(), w = new World((id, m) => { box.set(id, [...(box.get(id) ?? []), m]); }), skies = ['night', 'storm', 'high'] as [string, string, string]; for (const id of [1, 2]) w.join({ t: 'join', name: `P${id}`, ride: 'cyvic', v: '', colour: -1, finish: 0 }, 0, id);
  assert.deepEqual(parseClient(JSON.stringify({ t: 'open', course: C, skies })), { t: 'open', course: C, skies }); assert.deepEqual(parseClient(JSON.stringify({ t: 'open', course: C, skies: ['<b>', 'a', 'b'] })), { t: 'open', course: C });
  w.hear(1, { t: 'open', course: C, skies }, 0); const room = (box.get(2)!.pop() as { list: Room[] }).list[0]; assert.deepEqual(room.skies, skies); w.hear(2, { t: 'enter', room: room.id }, 1); w.hear(1, { t: 'go' }, 2); assert.deepEqual((box.get(2)!.find(m => m.t === 'grid') as { skies: unknown }).skies, skies);
});

test('the host can change the route, time, weather and traffic of an open room, and nobody else can, nor during a race', () => {
  const box = new Map<number, ToClient[]>(), w = new World((id, m) => { box.set(id, [...(box.get(id) ?? []), m]); }), room = (id: number) => (box.get(id)!.filter(m => m.t === 'rooms').pop() as { list: Room[] }).list[0], tell = (id: number, m: object, now = 0) => { const p = parseClient(JSON.stringify(m)); if (p) w.hear(id, p, now); return p; };
  for (const id of [1, 2]) w.join({ t: 'join', name: `P${id}`, ride: 'cyvic', v: '', colour: -1, finish: 0 }, 0, id); tell(1, { t: 'open', course: C, skies: ['day', 'clear', 'normal'] }); tell(2, { t: 'enter', room: room(2).id });
  tell(1, { t: 'set', course: 'coast' }); tell(1, { t: 'set', skies: ['night', 'storm', 'max'] }); for (const id of [1, 2]) assert.deepEqual([room(id).course, room(id).skies], ['coast', ['night', 'storm', 'max']]);
  tell(2, { t: 'set', course: C, skies: ['day', 'clear', 'off'] }); assert.equal(room(1).course, 'coast', 'not a guest'); for (const odd of [{ course: 'moon' }, { course: 'toString' }, { skies: ['day'] }, { skies: ['day', 'clear', '<b>'] }, {}]) assert.equal(tell(1, { t: 'set', ...odd }), null, JSON.stringify(odd));
  tell(1, { t: 'go' }, 1000); const grid = box.get(2)!.find(m => m.t === 'grid') as Extract<ToClient, { t: 'grid' }>; assert.deepEqual([grid.course, grid.skies], ['coast', ['night', 'storm', 'max']]);
  tell(1, { t: 'set', course: C, skies: ['day', 'clear', 'off'] }, 2000); assert.deepEqual([room(1).course, room(1).skies], ['coast', ['night', 'storm', 'max']], 'the race under way keeps its own');
});

test('every versus room has an invite code and a link a friend can open', () => {
  const box = new Map<number, ToClient[]>(), w = new World((id, m) => { box.set(id, [...(box.get(id) ?? []), m]); }), rooms = (id: number): Room[] => { const l = (box.get(id) ?? []).filter(m => m.t === 'rooms'); return (l[l.length - 1] as { list: Room[] })?.list ?? []; };
  for (const id of [1, 2, 3]) w.join({ t: 'join', name: `P${id}`, ride: 'cyvic', v: '', colour: -1, finish: 0 }, 0, id);
  assert.deepEqual(rooms(1), [], 'a newcomer is told the rooms even when there are none yet');
  w.hear(1, { t: 'open', course: C }, 0); const room = rooms(1)[0] as Room & { code: string }; assert.equal(rooms(2)[0].id, room.id); assert.ok(!('code' in rooms(2)[0]), 'the code is told only to those in the room');
  assert.ok(cleanRoomCode(room.code)); assert.equal(room.code.length, 6); assert.equal(cleanRoomCode(` ${room.code.toLowerCase()} `), room.code);
  for (const bad of ['', 'ABC', 'ABC12', 'ABCDE0', 'ABCDEO', 'ABCDEI', null, 42]) assert.equal(cleanRoomCode(bad), null, String(bad));
  assert.ok(w.hasRoom(room.code)); assert.equal(w.hasRoom('ZZZZZZ'), false);
  const link = roomLink(room.code, 'https://straits-run.example', '/'); assert.equal(new URL(link).pathname, '/'); assert.equal(new URL(link).searchParams.get('room'), room.code);
  w.hear(3, { t: 'open', course: C }, 1); assert.notEqual(rooms(3).find(r => r.host === 3)!.code, room.code, 'each room has a code of its own');
  w.hear(2, { t: 'enter', room: room.id }, 2); assert.deepEqual(rooms(1)[0].in, [1, 2], 'entering by room number still works');
});

test('the host can lock a room to one vehicle, change it, and unlock it', () => {
  const box = new Map<number, ToClient[]>(), w = new World((id, m) => { box.set(id, [...(box.get(id) ?? []), m]); }), rooms = (id: number): Room[] => { const l = (box.get(id) ?? []).filter(m => m.t === 'rooms'); return (l[l.length - 1] as { list: Room[] })?.list ?? []; };
  for (const id of [1, 2, 3]) w.join({ t: 'join', name: `P${id}`, ride: 'cyvic', v: '', colour: -1, finish: 0 }, 0, id);
  assert.deepEqual(parseClient('{"t":"lock","ride":"kross-20"}'), { t: 'lock', ride: 'kross-20' }); assert.deepEqual(parseClient('{"t":"lock","ride":null}'), { t: 'lock', ride: null }); assert.equal(parseClient('{"t":"lock","ride":"../x"}'), null);
  w.hear(1, { t: 'open', course: C }, 0); const room = rooms(3)[0]; assert.equal(room.lock, undefined);
  w.hear(2, { t: 'lock', ride: 'kross-20' }, 10); assert.equal(rooms(1)[0].lock, undefined, 'only the host locks it');
  w.hear(1, { t: 'lock', ride: 'kross-20' }, 20); assert.equal(rooms(3)[0].lock, 'kross-20', 'everyone in the room sees it');
  w.hear(2, { t: 'enter', room: room.id }, 30); w.hear(1, { t: 'go' }, 100);
  const grid = (id: number) => box.get(id)?.find(m => m.t === 'grid') as { lock?: string } | undefined;
  assert.equal(grid(1)?.lock, 'kross-20'); assert.equal(grid(2)?.lock, 'kross-20');
  w.hear(1, { t: 'lock', ride: 'cyvicfe-15t' }, 110); assert.equal(rooms(3)[0].lock, 'cyvicfe-15t', 'the host can change it');
  w.hear(1, { t: 'lock', ride: null }, 120); assert.equal(rooms(3)[0].lock, undefined, 'and turn it off');
});

test('an invite code opens its own room and no other, and the server says so when it cannot', () => {
  const box = new Map<number, ToClient[]>(), w = new World((id, m) => { box.set(id, [...(box.get(id) ?? []), m]); }), last = (id: number) => box.get(id)![box.get(id)!.length - 1], rooms = (id: number) => (box.get(id)!.filter(m => m.t === 'rooms').pop() as { list: Room[] }).list;
  for (let id = 1; id <= 12; id++) w.join({ t: 'join', name: `P${id}`, ride: 'cyvic', v: '', colour: -1, finish: 0 }, 0, id);
  assert.deepEqual(parseClient('{"t":"enter","code":" abc234 "}'), { t: 'enter', code: 'ABC234' }); assert.deepEqual(parseClient('{"t":"enter","room":3}'), { t: 'enter', room: 3 }, 'as pages from before codes ask'); for (const bad of ['{"t":"enter"}', '{"t":"enter","code":"ABC"}', '{"t":"enter","code":7,"room":1}', '{"t":"enter","code":null,"room":1}']) assert.equal(parseClient(bad), null, bad);
  w.hear(1, { t: 'open', course: C }, 0); w.hear(2, { t: 'open', course: C }, 0); const code = rooms(2).find(r => r.host === 2)!.code!;
  const wrong = code === 'ZZZZZZ' ? 'YYYYYY' : 'ZZZZZZ'; box.set(1, []); w.hear(3, { t: 'enter', code: wrong }, 1); assert.deepEqual(last(3), { t: 'shut', code: wrong, why: 'gone' }); assert.deepEqual(box.get(1), [], 'nobody else hears of it'); assert.ok(rooms(3).every(r => !r.in.includes(3)), 'and it leads nowhere else');
  w.hear(3, { t: 'enter', code }, 2); assert.deepEqual(rooms(4).map(r => r.in), [[1], [2, 3]]); assert.equal(rooms(3).find(r => r.host === 2)!.code, code, 'someone in the room can pass it on'); assert.ok(!('code' in rooms(3).find(r => r.host === 1)!));
  w.hear(1, { t: 'enter', code }, 3); assert.deepEqual(rooms(4).map(r => r.in), [[1], [2, 3]], 'not from inside another room');
  for (let id = 4; id <= 9; id++) w.hear(id, { t: 'enter', code }, 4); w.hear(10, { t: 'enter', code }, 5); assert.deepEqual(last(10), { t: 'shut', code, why: 'full' }); assert.equal(rooms(10)[1].in.length, 8);
  for (let id = 2; id <= 9; id++) w.hear(id, { t: 'exit' }, 6); w.hear(10, { t: 'enter', code }, 7); assert.deepEqual(last(10), { t: 'shut', code, why: 'gone' }, 'a closed room\'s code is dead'); assert.equal(w.hasRoom(code), false);
});

test('when the host goes, an old invite no longer opens the room, so a stranger cannot inherit it', () => {
  const box = new Map<number, ToClient[]>(), w = new World((id, m) => { box.set(id, [...(box.get(id) ?? []), m]); }), rooms = (id: number) => (box.get(id)!.filter(m => m.t === 'rooms').pop() as { list: Room[] }).list, last = (id: number) => box.get(id)![box.get(id)!.length - 1];
  for (let id = 1; id <= 5; id++) w.join({ t: 'join', name: `P${id}`, ride: 'cyvic', v: '', colour: -1, finish: 0 }, 0, id);
  w.hear(1, { t: 'open', course: C }, 0); const old = rooms(1)[0].code!; w.hear(3, { t: 'enter', code: old }, 1); w.hear(2, { t: 'enter', code: old }, 2); w.hear(3, { t: 'go' }, 3); assert.equal(rooms(4)[0].racing, false);
  w.leave(1); assert.equal(rooms(4)[0].host, 3, 'the guest here longest takes over'); const fresh = rooms(3)[0].code!; assert.notEqual(fresh, old); assert.equal(w.hasRoom(old), false); w.hear(4, { t: 'enter', code: old }, 4); assert.deepEqual(last(4), { t: 'shut', code: old, why: 'gone' }); assert.deepEqual(rooms(5)[0].in, [3, 2]);
  w.hear(2, { t: 'exit' }, 5); assert.equal(rooms(3)[0].code, fresh, 'a guest leaving changes nothing'); w.hear(4, { t: 'enter', code: fresh }, 6); assert.deepEqual(rooms(5)[0].in, [3, 4], 'the new host can invite with the new code');
  w.hear(3, { t: 'exit' }, 7); w.hear(4, { t: 'exit' }, 8); assert.equal(w.hasRoom(fresh), false);
});

test('a private room is known only to those in it, opens only to its code, and its host can remove people and close it', () => {
  const box = new Map<number, ToClient[]>(), w = new World((id, m) => { box.set(id, [...(box.get(id) ?? []), m]); }), rooms = (id: number) => (box.get(id)!.filter(m => m.t === 'rooms').pop() as { list: Room[] } | undefined)?.list ?? [], last = (id: number) => box.get(id)![box.get(id)!.length - 1];
  assert.deepEqual(parseClient(JSON.stringify({ t: 'open', course: C, private: true })), { t: 'open', course: C, private: true }); assert.deepEqual(parseClient(JSON.stringify({ t: 'open', course: C, private: 'x' })), { t: 'open', course: C }); assert.deepEqual(parseClient('{"t":"set","private":true,"closed":false}'), { t: 'set', private: true, closed: false }); assert.deepEqual(parseClient('{"t":"kick","id":4}'), { t: 'kick', id: 4 }); for (const bad of ['{"t":"set"}', '{"t":"set","private":1}', '{"t":"set","host":4}', '{"t":"kick"}', '{"t":"kick","id":"4"}']) assert.equal(parseClient(bad), null, bad);
  for (let id = 1; id <= 5; id++) w.join({ t: 'join', name: `P${id}`, ride: 'cyvic', v: '', colour: -1, finish: 0 }, 0, id);
  w.hear(1, { t: 'open', course: C }, 0); const { id: room } = rooms(1)[0]; assert.equal(rooms(5)[0].private, undefined, 'public unless asked'); w.hear(2, { t: 'enter', room }, 1); w.hear(2, { t: 'set', private: true }, 2); assert.equal(rooms(5).length, 1, 'only the host decides'); w.hear(1, { t: 'kick', id: 2 }, 3); assert.deepEqual(rooms(5)[0].in, [1, 2], 'nobody is removed from a public room');
  w.hear(1, { t: 'set', private: true }, 4); assert.deepEqual(rooms(5), [], 'the others no longer hear of it'); assert.deepEqual([rooms(2)[0].private, rooms(2)[0].in], [true, [1, 2]]); w.hear(3, { t: 'enter', room }, 5); assert.deepEqual(rooms(1)[0].in, [1, 2], 'its number does not open it');
  const code = rooms(1)[0].code!; w.hear(3, { t: 'enter', code }, 6); assert.deepEqual(rooms(1)[0].in, [1, 2, 3]); w.hear(2, { t: 'kick', id: 3 }, 7); w.hear(1, { t: 'kick', id: 1 }, 7); assert.deepEqual(rooms(1)[0].in, [1, 2, 3], 'only the host removes, and not themself');
  box.set(3, []); w.hear(1, { t: 'kick', id: 3 }, 8); assert.ok(box.get(3)!.some(m => m.t === 'out')); assert.deepEqual(rooms(3), [], 'and it is gone from their list'); assert.deepEqual(rooms(1)[0].in, [1, 2]); const renewed = rooms(1)[0].code!; assert.notEqual(renewed, code); w.hear(3, { t: 'enter', code: renewed }, 9); assert.deepEqual(last(3), { t: 'shut', code: renewed, why: 'closed' }, 'not even with the new code');
  w.leave(3); w.join({ t: 'join', name: 'P3', ride: 'cyvic', v: '', colour: -1, finish: 0 }, 10, 6); w.hear(6, { t: 'enter', code }, 11); assert.deepEqual(last(6), { t: 'shut', code, why: 'gone' }, 'nor on a new connection with the old one');
  w.hear(1, { t: 'set', closed: true }, 12); w.hear(4, { t: 'enter', code: renewed }, 13); assert.deepEqual(last(4), { t: 'shut', code: renewed, why: 'closed' }); w.hear(1, { t: 'set', closed: false }, 14); w.hear(4, { t: 'enter', code: renewed }, 15); assert.deepEqual(rooms(1)[0].in, [1, 2, 4]);
  w.hear(1, { t: 'set', private: false, closed: true }, 16); assert.equal(rooms(5)[0].closed, undefined, 'a public room cannot be closed'); w.hear(5, { t: 'enter', room }, 17); assert.deepEqual(rooms(1)[0].in, [1, 2, 4, 5]);
  w.leave(1); w.hear(3, { t: 'open', course: C, private: true }, 18); assert.equal(rooms(5).length, 1);
});

test('a versus room goes with its last player, also when their connection dies without a word', () => {
  const box = new Map<number, ToClient[]>(), w = new World((id, m) => { box.set(id, [...(box.get(id) ?? []), m]); }), rooms = (id: number) => (box.get(id)!.filter(m => m.t === 'rooms').pop() as { list: Room[] }).list;
  for (const id of [1, 2, 3]) w.join({ t: 'join', name: `P${id}`, ride: 'cyvic', v: '', colour: -1, finish: 0 }, 0, id); w.hear(1, { t: 'open', course: C }, 0); w.hear(2, { t: 'enter', room: rooms(2)[0].id }, 0); const code = rooms(1)[0].code!;
  w.hear(2, { t: 'ping', c: 1 }, 15_000); w.hear(3, { t: 'ping', c: 1 }, 15_000); assert.deepEqual(w.tick(20_001), [1]); assert.deepEqual([rooms(3)[0].in, rooms(3)[0].host], [[2], 2], 'the one who died is out of it'); assert.ok(box.get(3)!.some(m => m.t === 'gone' && m.id === 1)); assert.equal(w.size, 2); assert.deepEqual(w.tick(20_002), [], 'once');
  w.hear(3, { t: 'ping', c: 1 }, 30_000); assert.deepEqual(w.tick(36_000), [2]); assert.deepEqual(rooms(3), [], 'and with nobody left there is no room'); assert.equal(w.hasRoom(code), false); w.leave(2); assert.equal(w.size, 1);
});

test('a page that loses its connection and comes back is one player, not a second one left standing on the map', () => {
  const sent = new Map<number, ToClient[]>(), w = new World((id, m) => { if (!sent.has(id)) sent.set(id, []); sent.get(id)!.push(m); }), a = 'a'.repeat(32), b = 'b'.repeat(32), join = (id: number, page: string | undefined, now: number) => w.join({ t: 'join', name: 'Mei', ride: 'cyvic', v: '', colour: -1, finish: 0, ...(page && { page }) }, now, id);
  join(1, a, 0); join(2, b, 0); for (const id of [1, 2]) w.hear(id, { t: 'at', w: 0, s: at(id) }, 0); w.tick(66);
  join(3, b, 5000); assert.equal(w.size, 2, 'the old connection is gone at once, not after 20 s'); assert.ok(sent.get(1)!.some(m => m.t === 'gone' && m.id === 2)); assert.deepEqual(w.tick(5066), [2], 'and is cut off'); assert.deepEqual(w.tick(5132), [], 'once');
  join(4, undefined, 6000); join(5, undefined, 6000); assert.equal(w.size, 4, 'pages that say nothing are left alone');
  assert.ok(!JSON.stringify([...sent.values()]).includes(b), 'nobody is told the number, or they could throw others out');
  const said = (page: unknown) => parseClient(JSON.stringify({ t: 'join', name: 'Mei', ride: 'cyvic', v: '', page })); assert.equal((said(b) as { page?: string }).page, b); for (const odd of [7, '', 'b'.repeat(31), 'B'.repeat(32), null]) assert.ok(said(odd) && !('page' in said(odd)!), `${odd}`);
});

test('those waiting in a private room can share its yard, and nobody outside sees them there', () => {
  const box = new Map<number, ToClient[]>(), w = new World((id, m) => { box.set(id, [...(box.get(id) ?? []), m]); }), rooms = (id: number) => (box.get(id)!.filter(m => m.t === 'rooms').pop() as { list: Room[] }).list; let now = 0;
  const tell = (id: number, m: object) => { const p = parseClient(JSON.stringify(m)); assert.ok(p, JSON.stringify(m)); w.hear(id, p, now); }, place = (id: number, x: number, z: number, more = {}) => tell(id, { t: 'at', w: now, s: [x, 0, z, 0, 0, 5, 0], ...more });
  /** Everyone this player is told the place of over the next 21 beats, near or as a dot. */ const sees = (id: number, go: () => void) => { box.set(id, box.get(id)!.filter(m => m.t === 'rooms')); for (let k = 0; k < 21; k++) { now += 66; go(); w.tick(now); } return [...new Set(box.get(id)!.flatMap(m => (m.t === 'near' || m.t === 'far' ? m.list.map(l => l[0]) : [])))].sort(); };
  for (const id of [1, 2, 3, 4, 5]) w.join({ t: 'join', name: `P${id}`, ride: 'cyvic', v: '', colour: -1, finish: 0 }, 0, id); tell(1, { t: 'open', course: C, private: true }); tell(2, { t: 'enter', code: rooms(1)[0].code }); tell(3, { t: 'open', course: C, private: true }); tell(4, { t: 'open', course: C });
  const road = () => { for (const id of [1, 2, 3, 4, 5]) place(id, id * 10, 0); }; assert.deepEqual(sees(1, road), [2, 3, 4, 5], 'on the road, as ever');
  // Both of one room, and one of another, in their yards: the very same spot.
  for (const id of [1, 2, 3, 4, 5]) tell(id, { t: 'yard', on: true }); assert.deepEqual(box.get(5)!.filter(m => m.t === 'hid').flatMap(m => m.list), [1, 2, 3], 'gone from the map of those on the road at once');
  const parted = () => { for (const id of [1, 2, 3]) place(id, YARD.x + id * 5, YARD.z); for (const id of [4, 5]) place(id, id * 10, 0); }; assert.deepEqual([1, 2, 3, 4, 5].map(id => sees(id, parted)), [[2], [1], [], [5], [4]], 'a public room has no yard, nor has someone in no room');
  box.set(2, []); box.set(3, []); place(1, YARD.x, YARD.z, { x: [7] }); assert.ok(box.get(2)!.some(m => m.t === 'cars')); assert.ok(!box.get(3)!.some(m => m.t === 'cars'), 'nor what their pages say of traffic');
  // Claims to be in the yard from outside it, and the other way round, are not passed on.
  assert.ok(!atYard(50, 0)); assert.deepEqual(sees(4, () => { place(5, YARD.x, YARD.z); place(4, 40, 0); }), [], 'nothing new is heard of someone who makes it up'); place(1, 0, 0); assert.ok(!sees(5, () => place(5, 50, 0)).includes(1));
  // The start takes them out, and in again only once they have finished.
  const at = now; tell(1, { t: 'go' }); const grid = () => { for (const id of [1, 2, 5]) place(id, id * 10, 0); place(3, YARD.x, YARD.z); }; assert.deepEqual(sees(5, grid), [1, 2], 'back on the road; the other room is still in its yard'); tell(1, { t: 'yard', on: true }); assert.ok(sees(5, grid).includes(1), 'not in the middle of the race');
  now = at + WAIT + quickest(C) + 1000; for (const id of [1, 2, 3, 4, 5]) tell(id, { t: 'ping', c: 1 }); tell(1, { t: 'done' }); tell(1, { t: 'yard', on: true }); assert.ok(!sees(5, () => { place(1, YARD.x, YARD.z); place(2, 20, 0); place(5, 50, 0); }).includes(1));
  // Out of the room, or the room opened to all: out of the yard.
  tell(1, { t: 'exit' }); assert.ok(sees(5, () => { place(1, 10, 0); place(5, 50, 0); }).includes(1)); tell(3, { t: 'set', private: false }); assert.ok(sees(5, () => { place(3, 30, 0); place(5, 50, 0); }).includes(3)); assert.equal(parseClient(JSON.stringify({ t: 'yard', on: 1 })), null);
});

test('a page forgets where a player was once they are out of sight, and keeps their name', () => {
  const l = new Link(); l.hear({ t: 'welcome', id: 1, most: 40, now: 0 }, 0); l.hear({ t: 'who', list: [[2, 'Mei', 'cyvic', -1, 0]] }, 0); l.hear({ t: 'near', list: [[2, 10, 5, 0, 5, 0, 0, 0, 0]] }, 10); assert.equal(l.others.get(2)!.x, 5);
  l.hear({ t: 'hid', list: [2, 99] }, 20); const o = l.others.get(2)!; assert.equal(o.name, 'Mei'); assert.ok(Number.isNaN(o.x)); assert.equal(placeAt(o.trail, 20), null); l.hear({ t: 'near', list: [[2, 30, 7, 0, 5, 0, 0, 0, 0]] }, 30); assert.equal(o.x, 7);
});

test('the server knows every vehicle in the garage', () => { assert.deepEqual([...RIDE_IDS].sort(), RIDES.map(r => r.id).sort(), `shared/rides.ts should list: ${RIDES.map(r => r.id).join(' ')}`); });

test('the server itself holds a locked race to its vehicle', () => {
  const box = new Map<number, ToClient[]>(), w = new World((id, m) => { box.set(id, [...(box.get(id) ?? []), m]); }), rooms = (id: number) => (box.get(id)!.filter(m => m.t === 'rooms').pop() as { list: Room[] }).list, drive = (id: number, ride: string, now: number) => w.hear(id, { t: 'ride', ride, colour: -1, finish: 0 }, now), seen = (id: number) => (box.get(4)!.filter(m => m.t === 'who' && m.list.some(p => p[0] === id)).pop() as { list: [number, string, string][] }).list.find(p => p[0] === id)![2];
  for (const id of [1, 2, 3, 4]) w.join({ t: 'join', name: `P${id}`, ride: 'aldis-own', v: '', colour: -1, finish: 0 }, 0, id); drive(1, 'aldis-18h', 0); drive(2, 'aldis-18h', 0); drive(3, 'aldis-18h', 0);
  w.hear(1, { t: 'open', course: C }, 0); const room = rooms(4)[0].id; for (const id of [2, 3]) w.hear(id, { t: 'enter', room }, 1); w.hear(1, { t: 'lock', ride: 'no-such-car' }, 2); assert.equal(rooms(4)[0].lock, undefined, 'only a vehicle there is');
  w.hear(1, { t: 'lock', ride: 'kross-20' }, 3); assert.deepEqual([1, 2, 3].map(seen), ['kross-20', 'kross-20', 'kross-20'], 'everyone in the room is put in it at once, without their page saying so'); drive(2, 'cyvicfe-15t', 4); assert.equal(seen(2), 'kross-20', 'and cannot switch while they wait');
  w.hear(4, { t: 'enter', room }, 5); drive(4, 'aldis-18h', 6); assert.equal((box.get(1)!.filter(m => m.t === 'who' && m.list[0][0] === 4).pop() as { list: [number, string, string][] }).list[0][2], 'kross-20', 'nor can someone who joins later'); w.hear(4, { t: 'exit' }, 7); drive(4, 'aldis-18h', 8); assert.equal((box.get(1)!.filter(m => m.t === 'who' && m.list[0][0] === 4).pop() as { list: [number, string, string][] }).list[0][2], 'aldis-18h', 'free again once out'); w.hear(1, { t: 'go' }, 1000); const ms = Math.ceil(quickest(C)) + 5000, end = 1000 + WAIT + ms;
  w.hear(1, { t: 'lock', ride: null }, 1001); drive(1, 'kross-20', 1002); drive(2, 'kross-20', 1002); drive(2, 'aldis-18h', 1003); assert.equal(seen(2), 'kross-20', 'no changing on the way, even once the host unlocks the next race');
  drive(3, 'aldis-18h', 1004); assert.equal(seen(3), 'kross-20'); w.hear(2, { t: 'done' }, end); assert.deepEqual(rooms(4)[0].home, [[2, ms]]); drive(2, 'aldis-18h', end + 1); assert.equal(seen(2), 'aldis-18h', 'their own again once home');
  w.hear(1, { t: 'lock', ride: 'kross-20' }, end + 2); w.leave(1); assert.equal(rooms(4)[0].host, 2); assert.equal(rooms(4)[0].lock, undefined, 'the next host starts without the old one\'s vehicle');
});

test('a locked room races everyone in the host\'s vehicle, and gives their own back afterwards', () => {
  const own = rideOf('cyvicfe-15t'), host = rideOf('kross-20');
  assert.equal(raceRide(own), own); assert.equal(raceRide(own, host.id), host); assert.equal(raceRide(own, 'no-such-car'), RIDES[0], 'an unknown id falls back safely');
});

test('each class of vehicle has its own board beside the one for all', { skip }, async () => {
  await empty(); const [a, b] = [someone(), someone()], race = async (p: string, ms: number, ride: string, kind: Class) => t.finish(p, await begin(p, p === a ? 'Ann' : 'Ben', ms), ms, ride, kind); await race(a, good, 'cyvic', 'car'); await race(a, good + 9000, 'envyro', 'heavy'); await race(b, good + 5000, 'envyro', 'heavy');
  const names = async (k: Class | null) => (await t.board(C, null, k))!.top.map(e => [e.name, e.ms]); assert.deepEqual(await names(null), [['Ann', good], ['Ben', good + 5000]]); assert.deepEqual(await names('heavy'), [['Ben', good + 5000], ['Ann', good + 9000]]); assert.deepEqual(await names('car'), [['Ann', good]]); assert.deepEqual(await names('two'), []);
  await t.forget(a); assert.deepEqual(await names('heavy'), [['Ben', good + 5000]], 'deleted with the rest');
});

test('a time says what weather it was set in, and older ones say nothing', { skip }, async () => {
  await empty(); const who = [someone(), someone(), someone(), someone()]; for (const [k, sky] of (['D', 'W', 'S', null] as const).entries()) await t.finish(who[k], await begin(who[k], `P${k}x`, good + k * 1000), good + k * 1000, 'cyvic', 'car', sky);
  for (const kind of [null, 'car'] as const) { const b = (await t.board(C, who[0], kind))!; assert.deepEqual(b.top.map(e => [e.ride, e.sky]), [['cyvic', 'D'], ['cyvic', 'W'], ['cyvic', 'S'], ['cyvic', undefined]]); assert.equal(b.you!.sky, 'D'); }
});
test('changing the weather on the way counts as the easiest of it', () => { assert.deepEqual((['clear', 'light', 'storm', 'snow'] as const).map(skyOf), ['D', 'W', 'W', 'S']); assert.equal(easier(null, 'S'), 'S'); assert.equal(easier('S', 'D'), 'D'); assert.equal(easier('D', 'S'), 'D'); assert.equal(easier('S', 'W'), 'W'); assert.ok(!isSky('X') && !isSky(null) && !isSky('toString')); });

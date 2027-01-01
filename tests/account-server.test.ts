// Release gate 2, with two accounts: the real Worker (run by Miniflare, with a stand-in for Google's keys) against a real Postgres, connected as
// the game's own role. `npm run db:local` starts the database and prints the address to set. These tests make a database of their own there,
// as other files run at the same time and empty theirs.
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash, randomBytes } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import postgres from 'postgres';
import { cleanSave, NEW_SAVE, type Kept } from '../shared/save.ts';
import { quickest } from '../shared/online.ts';
import { sessionCookie } from '../server/session.ts';
import { CLIENT, google, SECRET } from './account-helpers.ts';

const NAME = 'straits_run_accounts', given = process.env.TEST_DATABASE_URL, skip = !given && 'needs TEST_DATABASE_URL', app = given?.replace(/\/[^/]+$/, `/${NAME}`), /** As in feedback.test.ts: on the local database the owner can sign in too. */ asOwner = (url?: string) => { if (!url) return url; const u = new URL(url); u.username = 'postgres'; return u.href; }, owner = asOwner(app);
const sql = skip ? null! : postgres(owner!, { max: 2, fetch_types: false, onnotice: () => {} }), role = skip ? null! : postgres(app!, { max: 1, fetch_types: false });
const HOST = 'https://straits.example', hash = (s: string) => createHash('sha256').update(s).digest('hex');
let mf: { dispatchFetch(url: string, init?: object): Promise<Response>; dispose(): Promise<void>; setOptions(o: object): Promise<void> }, options: (bindings: object) => object, asked: string[] = [];

before(async () => {
  if (skip) return;
  const admin = postgres(asOwner(given)!, { max: 1, onnotice: () => {} }); await admin.unsafe(`drop database if exists ${NAME} with (force)`); await admin.unsafe(`create database ${NAME}`); await admin.end();
  const db = new URL('../db/', import.meta.url); for (const f of readdirSync(db).sort()) {
    // The live database had security on already, with one broad policy that lets the game's role do anything.
    if (f.includes('player_rls')) for (const t of ['players', 'times', 'runs']) await sql.unsafe(`alter table straits_run.${t} enable row level security; create policy app_full_access on straits_run.${t} for all to straits_run_app using (true) with check (true)`);
    await sql.unsafe(readFileSync(new URL(f, db), 'utf8'));
  }
  const { build } = await import('esbuild'), { convertV4MiniflareOptions, Miniflare } = await import('miniflare');
  const { outputFiles } = await build({ entryPoints: [fileURLToPath(new URL('../server/index.ts', import.meta.url))], bundle: true, write: false, format: 'esm', target: 'es2022', conditions: ['workerd', 'worker'], external: ['cloudflare:*', 'node:*'], logLevel: 'silent' });
  options = bindings => convertV4MiniflareOptions({ modules: true, script: outputFiles[0].text, compatibilityDate: '2026-12-01', compatibilityFlags: ['nodejs_compat'], bindings, hyperdrives: { HYPERDRIVE: app!.replace('@', ':local@') }, durableObjects: { WORLDS: { className: 'WorldObject', useSQLite: true }, DOORS: { className: 'DoorObject', useSQLite: true } },
    outboundService: (r: Request) => { asked.push(r.url); return Response.json(google.jwks, { headers: { 'Cache-Control': 'max-age=3600' } }) as never; } });
  mf = new Miniflare(options({ GOOGLE_CLIENT_ID: CLIENT, SESSION_SECRET: SECRET }) as never) as never;
});
after(async () => { await mf?.dispose(); await sql?.end(); await role?.end(); });

/** A browser: keeps its cookies, says where it is from, and comes from an address of its own so the limits don't meet. */
class Browser {
  jar = new Map<string, string>(); key = ''; ip = `10.${randomBytes(3).join('.')}`;
  async ask(method: string, path: string, body?: unknown, headers: Record<string, string> = {}) {
    const r = await mf.dispatchFetch(`${HOST}/api/${path}`, { method, headers: { Origin: HOST, 'CF-Connecting-IP': this.ip, Cookie: [...this.jar].map(([k, v]) => `${k}=${v}`).join('; '), ...(this.key && { Authorization: `Bearer ${this.key}` }), ...headers }, ...(body !== undefined && { body: JSON.stringify(body) }) });
    for (const c of r.headers.getSetCookie()) { const [, k, v] = /^([^=]+)=([^;]*)/.exec(c)!; if (/Max-Age=0/.test(c)) this.jar.delete(k); else this.jar.set(k, v); } const text = await r.text(); return { status: r.status, text, json: JSON.parse(text) as any, headers: r.headers };
  }
  async signIn(sub: string) { const { nonce, client } = (await this.ask('POST', 'account/begin')).json; assert.equal(client, CLIENT); const r = await this.ask('POST', 'account', { credential: google.token({ sub, nonce }) }); assert.equal(r.status, 200, r.text); this.key = ''; return r.json as Kept; }
  async race(name: string, ms: number) { const { run } = (await this.ask('POST', 'run', { course: 'sengkang', name })).json; await sql`update straits_run.runs set started = now() - interval '1 hour' where id = ${run}`; return this.ask('POST', 'time', { run, ms, ride: 'kross-20', class: 'car', sky: 'D' }); }
}
const save = (bottles: number) => cleanSave({ ...NEW_SAVE, bottles }), someone = () => String(BigInt(`0x${randomBytes(8).toString('hex')}`)), good = Math.ceil(quickest('sengkang')) + 30_000, row = async (sub: string) => (await sql`select * from straits_run.accounts where id = ${hash(`google:${sub}`)}`)[0];

test('two accounts: neither can read, change or delete anything of the other\'s', { skip }, async () => {
  const [A, B] = [someone(), someone()], a = new Browser(), b = new Browser(); assert.deepEqual((await a.signIn(A)).save, NEW_SAVE); await b.signIn(B);
  assert.equal((await a.ask('PUT', 'account', { rev: 0, save: save(111) })).json.rev, 1); assert.equal((await b.ask('PUT', 'account', { rev: 0, save: save(222) })).json.rev, 1); await a.ask('PUT', 'me', { name: 'Ann' }); await b.ask('PUT', 'me', { name: 'Ben' }); await a.race('Ann', good); await b.race('Ben', good + 1000);
  const mine = (await a.ask('GET', 'account')).json.user as Kept; assert.equal(mine.save.bottles, 111); assert.equal(mine.name, 'Ann'); assert.equal((await b.ask('GET', 'account')).json.user.save.bottles, 222);
  // B names A in every way a request could: nothing but the cookie is listened to.
  const idA = hash(`google:${A}`), before = JSON.stringify(await row(A)); for (const [method, path, body] of [['GET', `account?id=${idA}`], ['GET', `account?player=${idA}&tag=${mine.tag}`], ['PUT', `account?id=${idA}`, { id: idA, tag: mine.tag, player: idA, rev: 1, save: save(0) }], ['PUT', 'me', { id: idA, player: idA, name: 'Mallory' }]] as const) { const r = await b.ask(method, path, body, { 'X-Player': idA }); assert.ok(!r.text.includes('111'), path); }
  for (const path of [`account/${idA}`, `account/${mine.tag}`]) for (const method of ['GET', 'PUT', 'DELETE']) assert.equal((await b.ask(method, path, method === 'GET' ? undefined : {})).status, 404);
  assert.equal((await b.ask('GET', 'account', undefined, { Authorization: `Bearer ${idA}` })).json.user.name, 'Mallory', 'an id is not a key'); assert.equal(JSON.stringify(await row(A)), before); assert.equal((await a.ask('GET', 'account')).json.user.name, 'Ann');
  // A run of A's cannot be finished by B.
  const { run } = (await a.ask('POST', 'run', { course: 'sengkang', name: 'Ann' })).json; await sql`update straits_run.runs set started = now() - interval '1 hour' where id = ${run}`; assert.equal((await b.ask('POST', 'time', { run, ms: good, ride: 'kross-20' })).status, 409); assert.equal((await a.ask('POST', 'time', { run, ms: good + 5, ride: 'kross-20' })).status, 200);
  // Deleting B's account leaves all of A's.
  assert.equal((await b.ask('DELETE', 'account')).status, 200); assert.equal(await row(B), undefined); assert.equal((await sql`select 1 from straits_run.players where id = ${hash(`google:${B}`)}`).length, 0); assert.equal((await sql`select 1 from straits_run.times where player = ${hash(`google:${B}`)}`).length, 0); assert.equal((await a.ask('GET', 'account')).json.user.save.bottles, 111); assert.equal((await sql`select 1 from straits_run.times where player = ${idA}`).length, 2);
});

test('every account route checks the session itself, and a made-up, changed, old or ended one is refused', { skip }, async () => {
  const sub = someone(), id = hash(`google:${sub}`), a = new Browser(); await a.signIn(sub); await a.ask('PUT', 'account', { rev: 0, save: save(5) }); const real = a.jar.get('__Host-straits-run')!, closed = [['PUT', 'account', { rev: 1, save: save(9) }], ['DELETE', 'account'], ['POST', 'account/out-all'], ['PUT', 'me', { name: 'Eve' }], ['DELETE', 'me'], ['POST', 'run', { course: 'sengkang', name: 'Eve' }], ['POST', 'time', { run: 'x', ms: 1, ride: 'x' }]] as const;
  const made = async (at: number, secret = SECRET) => (await sessionCookie(id, at, secret)).split(';')[0].split('=')[1];
  const forged = { none: '', 'made up': `${id}.${Date.now()}.${'A'.repeat(43)}`, 'another id': real.replace(/^..../, real.startsWith('0000') ? '1111' : '0000'), 'another secret': await made(Date.now(), 'another-secret-another-secret-another'), 'run out': await made(Date.now() - 31 * 86_400_000), 'from before the account': await made(Date.now() - 86_400_000) };
  for (const [why, cookie] of Object.entries(forged)) { for (const [method, path, body] of closed) { const e = new Browser(); if (cookie) e.jar.set('__Host-straits-run', cookie); assert.equal((await e.ask(method, path, body)).status, 401, `${why}: ${method} ${path}`); } const e = new Browser(); if (cookie) e.jar.set('__Host-straits-run', cookie); assert.equal((await e.ask('GET', 'account')).json.user, null, why); }
  // From another page, or not saying from where.
  for (const origin of ['https://evil.example', 'https://other.straits.example', 'null', '']) for (const [method, path, body] of closed) { const e = new Browser(); e.jar.set('__Host-straits-run', real); const s = (await e.ask(method, path, body, { Origin: origin })).status; assert.ok(s === 403 || s === 401, `${origin}: ${method} ${path} ${s}`); } assert.equal((await row(sub)).rev, 1);
  // Out everywhere: the copy on the other device stops at once, and a new session works.
  const other = new Browser(); await other.signIn(sub); await new Promise(r => setTimeout(r, 5)); assert.equal((await a.ask('POST', 'account/out-all')).status, 200); assert.equal((await other.ask('GET', 'account')).json.user, null); for (const [method, path, body] of closed) { const e = new Browser(); e.jar.set('__Host-straits-run', real); assert.equal((await e.ask(method, path, body)).status, 401, `ended: ${method} ${path}`); } assert.equal((await a.signIn(sub)).save.bottles, 5);
  // Deleted, and made again by the same person: the session from before stays shut out.
  const old = a.jar.get('__Host-straits-run')!; await new Promise(r => setTimeout(r, 5)); await a.ask('DELETE', 'account'); await new Browser().signIn(sub); const e = new Browser(); e.jar.set('__Host-straits-run', old); assert.equal((await e.ask('GET', 'account')).json.user, null);
});

test('signing in needs a good token made for this browser, and keeps nothing personal', { skip }, async () => {
  const sub = someone(), b = new Browser(), { nonce } = (await b.ask('POST', 'account/begin')).json, post = (claims: object, o = {}) => b.ask('POST', 'account', { credential: google.token({ sub, nonce, ...claims }, o) });
  for (const [claims, o] of [[{ aud: 'other' }], [{ iss: 'https://evil.example' }], [{ exp: 1 }], [{ email_verified: false }], [{ nonce: 'other' }], [{}, { stranger: true }]] as const) assert.equal((await post(claims, o ?? {})).status, 401); assert.equal(await row(sub), undefined);
  const thief = new Browser(); await thief.ask('POST', 'account/begin'); assert.equal((await thief.ask('POST', 'account', { credential: google.token({ sub, nonce }) })).status, 401, 'a token caught elsewhere');
  const r = await post({}); assert.equal(r.status, 200); assert.equal(r.headers.get('Cache-Control'), 'no-store'); const all = r.text + JSON.stringify(await row(sub)); for (const secret of ['someone@example.com', 'Real Name', sub, SECRET]) assert.ok(!all.includes(secret), secret); assert.ok(!r.text.includes(hash(`google:${sub}`)), 'nor does the page learn the id');
  assert.ok(asked.length > 0 && asked.every(u => u === 'https://www.googleapis.com/oauth2/v3/certs'), 'the server asks Google for its keys and nothing else'); const many = new Browser(); let last = 200; for (let k = 0; k < 11; k++) last = (await many.ask('POST', 'account/begin')).status; assert.equal(last, 429);
});

test('a guest\'s name and times move to the account, the better time counting, and the old key opens nothing', { skip }, async () => {
  const sub = someone(), id = hash(`google:${sub}`), g = new Browser(), key = g.key = randomBytes(24).toString('hex'); await g.ask('PUT', 'me', { name: 'Gus' }); await g.race('Gus', good + 500); const me = await g.signIn(sub); assert.equal(me.name, 'Gus'); assert.equal((await g.ask('GET', 'board?course=sengkang')).json.you.ms, good + 500);
  assert.equal((await sql`select 1 from straits_run.players where id = ${hash(key)}`).length, 0); const next = new Browser(); next.key = randomBytes(24).toString('hex'); await next.ask('PUT', 'me', { name: 'Gus two' }); await next.race('Gus two', good + 100); assert.equal((await next.signIn(sub)).name, 'Gus', 'the account\'s own name stays'); assert.deepEqual((await sql`select distinct ms from straits_run.times where player = ${id}`).map(r => r.ms), [good + 100]);
  const ghost = new Browser(); ghost.key = key; assert.equal((await ghost.ask('GET', 'board?course=sengkang')).json.you, null); await ghost.ask('DELETE', 'me'); assert.equal((await sql`select 1 from straits_run.players where id = ${id}`).length, 1);
});

test('of two devices saving at once, one is told and given the other\'s save; an odd or huge save is refused', { skip }, async () => {
  const sub = someone(), a = new Browser(), b = new Browser(); await a.signIn(sub); await b.signIn(sub); assert.deepEqual((await Promise.all([a.ask('PUT', 'account', { rev: 0, save: save(1) }), b.ask('PUT', 'account', { rev: 0, save: save(2) })])).map(r => r.status).sort(), [200, 409]);
  const late = await a.ask('PUT', 'account', { rev: 0, save: save(3) }); assert.equal(late.status, 409); assert.equal(late.json.rev, 1); assert.ok([1, 2].includes(late.json.save.bottles));
  for (const odd of [{}, { rev: 1 }, { rev: '1', save: {} }, { rev: -1, save: {} }, { rev: 1, save: 'x' }, { rev: 1, save: { x: 'y'.repeat(40_000) } }]) assert.equal((await a.ask('PUT', 'account', odd)).status, 400); await a.ask('PUT', 'account', { rev: 1, save: { bottles: 7, script: '<b>', email: 'x@example.com' } }); assert.deepEqual((await row(sub)).save, JSON.parse(JSON.stringify(save(7))), 'only what belongs in a save is kept');
});

test('every pair, both ways: two accounts and two guests, through the server and straight in the database', { skip }, async t => {
  const TABLES = [['accounts', 'id'], ['players', 'id'], ['times', 'player'], ['runs', 'player']] as const, people: { who: string; b: Browser; id: string; bottles: number; run: string }[] = [];
  for (const [k, who] of ['account A', 'account B', 'guest G', 'guest H'].entries()) {
    const b = new Browser(), bottles = 70_001 + k; let id: string; if (who.startsWith('account')) { const sub = someone(); id = hash(`google:${sub}`); await b.signIn(sub); assert.equal((await b.ask('PUT', 'account', { rev: 0, save: save(bottles) })).status, 200); } else { b.key = randomBytes(24).toString('hex'); id = hash(b.key); }
    assert.equal((await b.ask('PUT', 'me', { name: who })).status, 200); assert.equal((await b.race(who, good + k)).status, 200); const { run } = (await b.ask('POST', 'run', { course: 'sengkang', name: who })).json; await sql`update straits_run.runs set started = now() - interval '1 hour' where id = ${run}`; people.push({ who, b, id, bottles, run });
  }
  const all = async (id: string) => JSON.stringify(await Promise.all(TABLES.map(([table, own]) => sql.unsafe(`select * from straits_run.${table} where ${own} = '${id}' order by 1, 2`))));
  for (const x of people) for (const y of people) if (x !== y) {
    const pair = `${x.who} on ${y.who}`, before = await all(y.id), as = <V>(work: (q: postgres.TransactionSql) => Promise<V>) => role.begin(async q => { await q`select set_config('app.player', ${x.id}, true)`; return work(q); });
    // Through the server: every request that could name the other. It answers x about x, or not at all.
    assert.equal((await x.b.ask('POST', 'time', { run: y.run, ms: good, ride: 'kross-20' })).status, 409, `${pair}: finishing their race`); assert.equal((await x.b.ask('PUT', `me?id=${y.id}`, { id: y.id, player: y.id, name: x.who }, { 'X-Player': y.id })).status, 200);
    await x.b.ask('PUT', `account?id=${y.id}`, { id: y.id, player: y.id, rev: 0, save: save(0) }); for (const path of [`account?id=${y.id}`, `board?course=sengkang&player=${y.id}`]) { const r = await x.b.ask('GET', path); assert.ok(!r.text.includes(String(y.bottles)) && !r.text.includes(y.id), `${pair}: reading ${path}`); } assert.equal((await x.b.ask('GET', `board?course=sengkang&player=${y.id}`)).json.you.name, x.who, pair);
    // In the database, as the game's own role, asking for the other's rows by name.
    for (const [table, own] of TABLES) {
      if (table === 'accounts' || table === 'runs') assert.equal((await as(q => q.unsafe(`select 1 from straits_run.${table} where ${own} = '${y.id}'`))).length, 0, `${pair}: reading ${table}`);
      for (const q0 of [`update straits_run.${table} set ${own} = ${own}`, `delete from straits_run.${table}`]) assert.equal((await as(q => q.unsafe(`${q0} where ${own} = '${y.id}'`))).count, 0, `${pair}: ${q0}`);
    }
    for (const text of [`insert into straits_run.accounts (id) values ('${y.id}')`, `insert into straits_run.players (id, name) values ('${y.id}', 'Mallory')`, `insert into straits_run.times (course, player, ms, ride) values ('west', '${y.id}', 1, 'x')`, `insert into straits_run.runs (player, course) values ('${y.id}', 'coast')`]) await assert.rejects(as(q => q.unsafe(text)), { code: '42501' }, `${pair}: ${text}`);
    assert.equal(await all(y.id), before, `${pair}: nothing of theirs has changed`); t.diagnostic(`${pair}: kept apart`);
  }
  // Each in turn deletes themselves: only their own rows go.
  for (const [k, x] of people.entries()) { const rest = people.slice(k + 1), before = await Promise.all(rest.map(y => all(y.id))); assert.equal((await x.b.ask('DELETE', x.who.startsWith('account') ? 'account' : 'me')).status, 200); assert.equal(await all(x.id), '[[],[],[],[]]', `${x.who} is gone`); assert.deepEqual(await Promise.all(rest.map(y => all(y.id))), before, `${x.who} took nobody along`); }
});

test('a browser whose session is over goes on as the guest it has a key for, and as nobody without one', { skip }, async () => {
  const sub = someone(), id = hash(`google:${sub}`), a = new Browser(); await a.signIn(sub); await a.ask('PUT', 'me', { name: 'Ann' }); const old = a.jar.get('__Host-straits-run')!; await new Promise(r => setTimeout(r, 5)); await a.ask('POST', 'account/out-all');
  const g = new Browser(); g.jar.set('__Host-straits-run', old); assert.equal((await g.ask('PUT', 'me', { name: 'Mallory' })).status, 401); g.key = randomBytes(24).toString('hex'); assert.equal((await g.ask('PUT', 'me', { name: 'Gus' })).status, 200); assert.equal((await g.race('Gus', good)).status, 200);
  assert.deepEqual((await sql`select id, name from straits_run.players where id in (${id}, ${hash(g.key)}) order by name`).map(r => [r.id, r.name]), [[id, 'Ann'], [hash(g.key), 'Gus']]); assert.equal((await sql`select 1 from straits_run.times where player = ${id}`).length, 0);
});

test('the database itself keeps players apart: as the game\'s role, with no where at all', { skip }, async () => {
  const [A, B] = [hash('a'), hash('b')]; for (const id of [A, B]) { await sql`delete from straits_run.accounts where id = ${id}`; await sql`delete from straits_run.players where id = ${id}`; await sql`insert into straits_run.accounts (id) values (${id})`; await sql`insert into straits_run.players (id, name) values (${id}, 'Same')`; await sql`insert into straits_run.times (course, player, ms, ride) values ('coast', ${id}, 999999, 'x')`; await sql`insert into straits_run.runs (player, course) values (${id}, 'coast')`; }
  const as = <V>(who: string | null, work: (q: postgres.TransactionSql) => Promise<V>) => role.begin(async q => { if (who) await q`select set_config('app.player', ${who}, true)`; return work(q); }), ids = (l: readonly postgres.Row[], k: string) => l.map(r => r[k]);
  const [{ who, over }] = await role`select current_user as who, (select rolsuper or rolbypassrls from pg_roles where rolname = current_user) as over`; assert.deepEqual([who, over], ['straits_run_app', false], 'the role the game uses, held to the rules');
  assert.deepEqual(ids(await as(A, q => q`select id from straits_run.accounts`), 'id'), [A]); assert.deepEqual(ids(await as(A, q => q`select player from straits_run.runs`), 'player'), [A]); for (const table of ['accounts', 'runs']) assert.equal((await as(null, q => q.unsafe(`select 1 from straits_run.${table}`))).length, 0, `${table}: nobody asking, nothing to see`);
  // Changing and deleting everything there is touches A's rows alone. Each is taken back.
  const undo = new Error('undo'), touched = async (who: string | null, text: string) => { let l: string[] = []; await as(who, async q => { l = ids(await q.unsafe(text), 'who') as string[]; throw undo; }).catch(e => { if (e !== undo) throw e; }); return l; };
  for (const text of ['update straits_run.accounts set rev = 9 returning id as who', 'delete from straits_run.accounts returning id as who', "update straits_run.players set name = 'Hacked' returning id as who", 'delete from straits_run.players returning id as who', 'update straits_run.times set ms = 1 returning player as who', 'update straits_run.runs set started = now() returning player as who', 'delete from straits_run.runs returning player as who']) { assert.deepEqual(await touched(A, text), [A], text); assert.deepEqual(await touched(null, text), [], `nobody: ${text}`); }
  assert.deepEqual(await touched(A, 'delete from straits_run.times returning player as who'), [], 'a time goes only with its player');
  // Nor can A write in B's name.
  for (const text of [`insert into straits_run.accounts (id) values ('${hash('c')}')`, `insert into straits_run.players (id, name) values ('${hash('c')}', 'Cat')`, `insert into straits_run.times (course, player, ms, ride) values ('west', '${B}', 1, 'x')`, `update straits_run.times set player = '${B}' where course = 'coast' and player = '${A}'`, `update straits_run.accounts set id = '${hash('c')}'`]) await assert.rejects(as(A, q => q.unsafe(text)), /row-level security/, text);
  assert.equal((await role`select current_setting('app.player', true) as left_over`)[0].left_over || '', '', 'the next to use the connection is nobody'); assert.ok((await role`select 1 from straits_run.times where player in (${A}, ${B})`).length === 2, 'the leaderboard stays public');
});

test('row-level security is switched on for every table, and nobody but the player writes, except feedback, which nobody can read back', { skip }, async () => {
  const tables = await sql`select relname, relrowsecurity as is_on from pg_class where relnamespace = 'straits_run'::regnamespace and relkind = 'r' order by 1`; assert.deepEqual(tables.map(t => [t.relname, t.is_on]), ['accounts', 'feedback', 'players', 'runs', 'times'].map(t => [t, true]));
  const open = await sql`select tablename, cmd from pg_policies where schemaname = 'straits_run' and (coalesce(qual, '') !~ 'app.player' and coalesce(with_check, '') !~ 'app.player') order by 1`; assert.deepEqual(open.map(p => [p.tablename, p.cmd]), [['feedback', 'INSERT'], ['players', 'SELECT'], ['times', 'SELECT']]);
});

test('without the client id or a long enough secret, signing in is closed and the rest works', { skip }, async () => {
  for (const bindings of [{}, { GOOGLE_CLIENT_ID: CLIENT }, { GOOGLE_CLIENT_ID: CLIENT, SESSION_SECRET: 'short' }]) { await mf.setOptions(options(bindings)); const b = new Browser(); assert.deepEqual((await b.ask('GET', 'account')).json, { open: false }); assert.equal((await b.ask('POST', 'account/begin')).status, 503); assert.equal((await b.ask('PUT', 'account', { rev: 0, save: {} })).status, 503); b.key = randomBytes(24).toString('hex'); assert.equal((await b.ask('PUT', 'me', { name: 'Gus' })).status, 200); assert.equal((await b.ask('DELETE', 'me')).status, 200); }
});

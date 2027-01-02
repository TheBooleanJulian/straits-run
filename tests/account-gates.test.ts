// Release gate 1 with signing in switched on. Needs no database, so it always runs: what a database would answer is in account-server.test.ts.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { account, SetUp } from '../server/account.ts';
import { nonceCookie } from '../server/session.ts';
import { CLIENT, google, SECRET } from './account-helpers.ts';

/** Nothing listens here, so whatever gets as far as the database fails there. */
const NOWHERE = 'postgres://nobody:nothing@127.0.0.1:1/none', HOST = 'https://straits.example';

test('with signing in open, every writing route wants to know who is asking, and the world and the boards do not', async () => {
  const { build } = await import('esbuild'), { convertV4MiniflareOptions, Miniflare } = await import('miniflare');
  const { outputFiles } = await build({ entryPoints: [fileURLToPath(new URL('../server/index.ts', import.meta.url))], bundle: true, write: false, format: 'esm', target: 'es2022', conditions: ['workerd', 'worker'], external: ['cloudflare:*', 'node:*'], logLevel: 'silent' });
  const mf = new Miniflare(convertV4MiniflareOptions({ modules: true, script: outputFiles[0].text, compatibilityDate: '2026-12-01', compatibilityFlags: ['nodejs_compat'], bindings: { GOOGLE_CLIENT_ID: CLIENT, SESSION_SECRET: SECRET }, hyperdrives: { HYPERDRIVE: NOWHERE }, durableObjects: { WORLDS: { className: 'WorldObject', useSQLite: true }, DOORS: { className: 'DoorObject', useSQLite: true } } }) as never);
  try {
    const ask = (method: string, path: string, body?: object, headers: Record<string, string> = {}) => mf.dispatchFetch(`${HOST}/api/${path}`, { method, headers: { Origin: HOST, ...headers }, ...(body && { body: JSON.stringify(body) }) });
    for (const [method, path, body] of [['PUT', 'me', { name: 'Eve' }], ['DELETE', 'me'], ['POST', 'run', { course: 'sengkang', name: 'Eve' }], ['POST', 'time', { run: 'x', ms: 1, ride: 'x' }], ['PUT', 'account', { rev: 0, save: {} }], ['DELETE', 'account'], ['POST', 'account/out-all'], ['POST', 'account', { credential: 'a.b.c' }]] as const) assert.equal((await ask(method, path, body)).status, 401, `${method} ${path}`);
    // Past the door and on to the database, which isn't there: 503, not 401.
    assert.equal((await ask('GET', 'board?course=sengkang')).status, 503, 'the boards are public');
    const world = await ask('GET', 'world', undefined, { Upgrade: 'websocket' }); assert.equal(world.status, 101, 'the world is public'); world.webSocket!.accept(); world.webSocket!.close();
  } finally { await mf.dispose(); }
});

test('when signing in fails at the database, neither the token nor anything in it is logged or sent back', async () => {
  const sub = '100200300400', nonce = 'ab'.repeat(16), token = google.token({ sub, nonce }), cookie = (await nonceCookie(nonce, SECRET)).split(';')[0], logged: unknown[] = [], was = { fetch: globalThis.fetch, error: console.error, log: console.log, warn: console.warn };
  let r: Response; globalThis.fetch = async () => Response.json(google.jwks); console.error = console.log = console.warn = (...a) => { logged.push(...a); };
  try { r = await account('POST /api/account', new Request(`${HOST}/api/account`, { method: 'POST', headers: { Origin: HOST, Cookie: cookie }, body: JSON.stringify({ credential: token }) }), SetUp.from(CLIENT, SECRET, NOWHERE), null, async () => true, () => {}); } finally { globalThis.fetch = was.fetch; Object.assign(console, { error: was.error, log: was.log, warn: was.warn }); }
  assert.equal(r.status, 503, 'the token was good, and the database was asked'); assert.ok(logged.length, 'the failure itself is logged'); const all = logged.map(String).join(' ') + await r.text() + JSON.stringify([...r.headers]);
  for (const s of [token, ...token.split('.'), sub, 'someone@example.com', 'Real Name', SECRET, nonce, cookie, createHash('sha256').update(`google:${sub}`).digest('hex')]) assert.ok(!all.includes(s), 'something private got out');
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cleanSave, combine, NEW_SAVE, same, SAVE_MOST, type Kept, type Save } from '../shared/save.ts';
import { googleAccount } from '../server/google.ts';
import { nonceCookie, readNonce, readSession, sessionCookie } from '../server/session.ts';
import { Account, BOND } from '../src/online/account.ts';
import { Refused, type call as Call } from '../src/online/player.ts';
import { CLIENT, google, SECRET } from './account-helpers.ts';

const save = (o: object = {}): Save => cleanSave({ ...NEW_SAVE, ...o, stats: { ...NEW_SAVE.stats, ...(o as { stats?: object }).stats } });
const file = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

test('a save is checked field by field, and equal saves are equal as text', () => {
  assert.deepEqual(cleanSave(null), NEW_SAVE); assert.deepEqual(cleanSave([1]), NEW_SAVE);
  const odd = cleanSave({ stats: { metres: -5, wins: 1e99, courses: ['b', 'a', 7] }, best: { sengkang: 90.5, moon: 3, coast: -1, constructor: 5 }, bottles: 1.5, taught: 'yes', ride: '../x', coats: { 'kross-20': { colour: 255, finish: 2, extra: 1 }, 'kross-18h': { colour: -2, finish: 0 }, 'a b': { colour: 1, finish: 0 }, 'x': null }, email: 'someone@example.com' });
  assert.deepEqual(odd, { ...NEW_SAVE, stats: { ...NEW_SAVE.stats, wins: 1e12, courses: ['a', 'b'] }, best: { sengkang: 90.5 }, coats: { 'kross-20': { colour: 255, finish: 2 } } });
  assert.ok(same(save({ best: { coast: 2, sengkang: 1 } }), save({ best: { sengkang: 1, coast: 2 } }))); assert.ok(!same(save(), save({ bottles: 1 })));
  const big = cleanSave({ stats: { courses: Array.from({ length: 999 }, (_, k) => `course-${k}-${'x'.repeat(25)}`), unlocked: Array.from({ length: 999 }, (_, k) => `got-${k}-${'x'.repeat(25)}`) }, coats: Object.fromEntries(Array.from({ length: 200 }, (_, k) => [`ride-${k}`, { colour: 0xffffff, finish: 3 }])) }); assert.ok(JSON.stringify(big).length < SAVE_MOST);
});

test('two devices that both went on from the same save add up, and nothing counts twice', () => {
  const base = save({ stats: { metres: 1000, races: 2, topKmh: 100, courses: ['coast'] }, best: { coast: 300 }, bottles: 500, ride: 'kross-20', coats: { 'kross-20': { colour: 1, finish: 0 }, 'vyos-15': { colour: 5, finish: 0 } } });
  const here = save({ stats: { metres: 1500, races: 3, topKmh: 120, courses: ['coast', 'west'] }, best: { coast: 310, west: 200 }, bottles: 400, ride: 'kross-20', coats: { 'kross-20': { colour: 2, finish: 0 } } }), there = save({ stats: { metres: 3000, races: 5, topKmh: 110, courses: ['coast', 'north'] }, best: { coast: 290 }, bottles: 900, taught: true, ride: 'vyos-15', coats: { 'kross-20': { colour: 1, finish: 0 }, 'vyos-15': { colour: 5, finish: 0 }, 'jass-15': { colour: 9, finish: 1 } } });
  const sum = combine(here, base, there); assert.deepEqual([sum.stats.metres, sum.stats.races, sum.stats.topKmh, sum.stats.courses], [3500, 6, 120, ['coast', 'north', 'west']]); assert.deepEqual(sum.best, { coast: 290, west: 200 }); assert.equal(sum.bottles, 800, '100 spent here, 400 earned there');
  assert.equal(sum.ride, 'vyos-15', 'only the other device changed it'); assert.deepEqual(sum.coats, { 'jass-15': { colour: 9, finish: 1 }, 'kross-20': { colour: 2, finish: 0 } }, 'repainted and unpainted here, painted there'); assert.ok(sum.taught);
  assert.ok(same(combine(here, here, here), here)); assert.equal(combine(save(), base, there).stats.metres, 0, 'stats reset here stay reset');
});

test('a token from Google counts only if Google signed it, for this game, now, for this browser', async () => {
  const good = google.token({ sub: '1001', nonce: 'n1' }), check = (t: unknown, nonce = 'n1', client = CLIENT) => googleAccount(t, client, nonce, google.keys); assert.equal(await check(good), '1001');
  for (const [why, t] of Object.entries({ 'another app': google.token({ aud: 'other', nonce: 'n1' }), 'another issuer': google.token({ iss: 'https://evil.example', nonce: 'n1' }), 'run out': google.token({ exp: Date.now() / 1000 - 1, nonce: 'n1' }), 'no end': google.token({ exp: undefined, nonce: 'n1' }), 'email not verified': google.token({ email_verified: false, nonce: 'n1' }), 'no account': google.token({ sub: undefined, nonce: 'n1' }), 'odd account': google.token({ sub: "1' or 1=1", nonce: 'n1' }), 'no nonce': google.token({}), 'signed by someone else': google.token({ nonce: 'n1' }, { stranger: true }), 'unknown key': google.token({ nonce: 'n1' }, { kid: 'k9' }), 'no signature': google.token({ nonce: 'n1' }, { alg: 'none' }), 'changed since': good.split('.').map((p, k) => (k === 1 ? Buffer.from(JSON.stringify({ ...JSON.parse(Buffer.from(p, 'base64url').toString()), sub: '1002' })).toString('base64url') : p)).join('.'), 'cut short': good.slice(0, -400), 'not a token': 'a.b.c', 'empty': '', 'no text': 7 })) assert.equal(await check(t), null, why);
  assert.equal(await check(good, 'n2'), null, 'made for another browser'); let asked = 0; await googleAccount(google.token({ nonce: 'n1' }), CLIENT, 'n1', async fresh => { asked++; return fresh ? google.keys() : []; }); assert.equal(asked, 2, 'Google has changed its keys');
});

test('a session cookie is out of the page\'s reach and cannot be made up, changed, stretched or swapped', async () => {
  const id = 'a'.repeat(64), now = Date.now(), set = await sessionCookie(id, now, SECRET), value = set.split(';')[0], ask = (c: string, at = now, secret = SECRET) => readSession(new Request('https://x.example', { headers: { Cookie: c } }), secret, at);
  assert.match(set, /^__Host-straits-run=/); for (const part of ['HttpOnly', 'Secure', 'SameSite=Lax', 'Path=/']) assert.ok(set.split('; ').includes(part), part); assert.ok(!/Domain/i.test(set)); assert.deepEqual(await ask(`other=1; ${value}`), { who: id, at: now });
  assert.equal(await ask(value, now + 31 * 86_400_000), null, 'run out'); assert.equal(await ask(value, now, 'z'.repeat(40)), null, 'another secret');
  for (const bad of [value.replace('aaaa', 'bbbb'), value.replace(`.${now}.`, `.${now + 1}.`), value.slice(0, -1), `${value}x`, `__Host-straits-run=${id}`, `__Host-straits-run=${id}.${now}.`, '', `x${value}`]) assert.equal(await ask(bad), null, bad);
  const nonce = 'c'.repeat(32), n = (await nonceCookie(nonce, SECRET, now)).split(';')[0]; assert.equal(await readNonce(new Request('https://x.example', { headers: { Cookie: n } }), SECRET, now), nonce); assert.equal(await ask(n.replace('-nonce=', '=')), null, 'the other cookie does not pass for it'); assert.equal(await readNonce(new Request('https://x.example', { headers: { Cookie: n } }), SECRET, now + 3_700_000), null);
});

/** A server with one save per account, and a browser. lose: the answer to the next save never arrives. */
function world() {
  const held = new Map<string, Kept>(), at = { who: null as string | null, open: true, down: false, lose: false, puts: 0 };
  const browser = (first: Save = save()) => {
    const kept = new Map<string, string>(), me = { name: null as string | null, inside: false }, b = { here: first, me, kept, account: null! as Account };
    const call = (async (method: string, path: string, body?: { rev: number; save: Save; credential: string }) => {
      if (at.down) throw new TypeError('down'); const u = at.who ? held.get(at.who)! : null, copy = <T>(o: T): T => JSON.parse(JSON.stringify(o));
      if (path === 'account/out') { at.who = null; return { ok: true }; } if (method === 'GET') return at.open ? { open: true, user: copy(u) } : { open: false };
      if (method === 'POST') { at.who = body!.credential; if (!held.has(at.who)) held.set(at.who, { tag: at.who, name: null, save: NEW_SAVE, rev: 0 }); return copy(held.get(at.who)); }
      if (!u) throw new Refused('out', 401, {}); if (method === 'DELETE') { held.delete(at.who!); at.who = null; return { ok: true }; }
      at.puts++; if (body!.rev !== u.rev) throw new Refused('late', 409, copy(u)); u.save = copy(body!.save); u.rev++; if (at.lose) { at.lose = false; throw new TypeError('lost'); } return { rev: u.rev };
    }) as unknown as typeof Call;
    b.account = new Account({ read: () => cleanSave(b.here), write: s => { b.here = s; }, adopt: (name, inside) => { me.name = name; me.inside = inside; }, call, changed() {}, store: { getItem: k => kept.get(k) ?? null, setItem: (k, v) => void kept.set(k, v), removeItem: k => void kept.delete(k) } }); return b;
  };
  return { held, at, browser };
}
const driven = (metres: number, bottles = 0) => save({ stats: { metres }, bottles }), on = (b: { here: Save }, metres: number, bottles = 0) => { b.here = cleanSave({ ...b.here, bottles: b.here.bottles + bottles, stats: { ...b.here.stats, metres: b.here.stats.metres + metres } }); };

test('progress from before signing in goes to the account, and follows the player to another device', async () => {
  const w = world(), pc = w.browser(driven(1000, 50)); await pc.account.start(); assert.equal(pc.account.standing, 'out'); await pc.account.signIn('ann'); assert.equal(w.held.get('ann')!.save.stats.metres, 1000); assert.ok(pc.account.level);
  const phone = w.browser(driven(200, 5)); await phone.account.start(); assert.equal(phone.account.standing, 'in'); assert.equal(phone.here.stats.metres, 1200); assert.equal(w.held.get('ann')!.save.bottles, 55);
  on(pc, 30); await pc.account.sync(); assert.equal(pc.here.stats.metres, 1230, 'the phone saved in between'); on(phone, 4); await phone.account.sync(); assert.equal(w.held.get('ann')!.save.stats.metres, 1234); const n = w.at.puts; await phone.account.sync(); assert.equal(w.at.puts, n, 'nothing new, nothing sent');
});

test('a save whose answer was lost is not counted twice, also after a reload', async () => {
  const w = world(), pc = w.browser(driven(1000, 10)); await pc.account.signIn('ann'); w.at.lose = true; on(pc, 100, 5); await pc.account.sync(); assert.equal(pc.account.saved, false); on(pc, 10, 1); await pc.account.sync(); assert.deepEqual([pc.here.stats.metres, pc.here.bottles, w.held.get('ann')!.save.bottles], [1110, 16, 16]); assert.ok(pc.account.saved);
  w.at.lose = true; on(pc, 100); await pc.account.sync(true); const again = w.browser(pc.here); again.kept.set(BOND, pc.kept.get(BOND)!); const back = w.browser(pc.here); back.kept.set(BOND, pc.kept.get(BOND)!);
  const reopened = new Account({ read: () => back.here, write: s => { back.here = s; }, adopt() {}, call: (back.account as unknown as { on: { call: typeof Call } }).on.call, changed() {}, store: { getItem: k => back.kept.get(k) ?? null, setItem: (k, v) => void back.kept.set(k, v), removeItem: k => void back.kept.delete(k) } }); await reopened.start(); assert.equal(back.here.stats.metres, 1210);
});

test('signing out saves first and leaves the browser as new, so the next person gets nothing of it', async () => {
  const w = world(), pc = w.browser(driven(1000, 10)); await pc.account.signIn('ann'); on(pc, 5); await pc.account.signOut(); assert.equal(w.held.get('ann')!.save.stats.metres, 1005); assert.ok(same(pc.here, NEW_SAVE)); assert.equal(pc.kept.size, 0); assert.deepEqual(pc.me, { name: null, inside: false });
  await pc.account.signIn('ben'); assert.ok(same(pc.here, NEW_SAVE)); assert.ok(same(w.held.get('ben')!.save, NEW_SAVE)); await pc.account.signOut(); await pc.account.signIn('ann'); assert.equal(pc.here.stats.metres, 1005, 'not added again');
  w.at.down = true; on(pc, 7); await assert.rejects(pc.account.signOut(), /could not be saved/); assert.equal(pc.here.stats.metres, 1012, 'still here');
});

test('when a session ends the progress waits for its own player, and never goes to another\'s account', async () => {
  const w = world(), pc = w.browser(driven(1000)); await pc.account.signIn('ann'); w.at.who = null; on(pc, 50); await pc.account.sync(); assert.equal(pc.account.standing, 'lapsed'); assert.deepEqual(pc.me, { name: null, inside: false }); assert.equal(pc.here.stats.metres, 1050);
  await pc.account.start(); assert.equal(pc.account.standing, 'lapsed'); await pc.account.signIn('ann'); assert.equal(w.held.get('ann')!.save.stats.metres, 1050);
  w.at.who = null; on(pc, 50); await pc.account.sync(); await pc.account.signIn('ben'); assert.ok(same(w.held.get('ben')!.save, NEW_SAVE)); assert.ok(same(pc.here, NEW_SAVE)); assert.equal(w.held.get('ann')!.save.stats.metres, 1050);
});

test('a first question that goes unanswered is asked again, so signing in does not stay hidden', async () => {
  const w = world(), pc = w.browser(driven(10)); w.at.down = true; const started = pc.account.start(3, 5); await new Promise(r => setTimeout(r, 2)); assert.equal(pc.account.standing, 'closed'); w.at.down = false; await started; assert.equal(pc.account.standing, 'out'); w.at.down = true; await w.browser().account.start(2, 1);
});

test('deleting the account empties the browser too, and with signing in closed nothing changes for anyone', async () => {
  const w = world(), pc = w.browser(driven(1000)); await pc.account.signIn('ann'); await pc.account.remove(); assert.equal(w.held.size, 0); assert.ok(same(pc.here, NEW_SAVE)); assert.equal(pc.account.standing, 'out');
  w.at.open = false; const guest = w.browser(driven(77)); await guest.account.start(); assert.equal(guest.account.standing, 'closed'); await guest.account.sync(); assert.equal(guest.here.stats.metres, 77); assert.equal(guest.kept.size, 0);
});

test('feedback goes without the cookie, and Google is asked for nothing until someone opens the dialog', () => {
  assert.match(file('src/online/player.ts'), /credentials: key === '' \? 'omit' : 'same-origin'/); assert.match(file('src/online/player.ts'), /call<\{ ok: true \}>\('POST', 'feedback', f, ''\)/);
  assert.ok(!/accounts\.google|gsi\/client/.test(file('index.html') + file('src/main.ts') + file('src/online/account.ts')));
  for (const f of ['index.html', 'src/main.ts', 'src/ui/account.ts', 'src/online/account.ts', 'src/online/player.ts', 'shared/save.ts', 'wrangler.jsonc', '.env.example']) assert.ok(!/SESSION_SECRET=\S|GOCSPX-|apps\.googleusercontent\.com/.test(file(f)), f);
});

import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import postgres from 'postgres';
import { ABOUT_MOST, cleanFeedback, FEEDBACK_MOST, type Feedback } from '../shared/feedback.ts';
import { withDb } from '../server/board.ts';
import { takeFeedback } from '../server/feedback.ts';

// These need a Postgres, signed in to as the game's own role. `npm run db:local` starts one, where the owner can sign in too.
const url = process.env.APP_DATABASE_URL, skip = !url && 'needs APP_DATABASE_URL', signIn = (user?: string) => { const u = new URL(url!); if (user) u.username = user; return postgres(u.href, { max: 2, fetch_types: false }); }, app = url ? signIn() : null!, owner = url ? signIn('postgres') : null!; after(() => Promise.all([app?.end(), owner?.end()]));

test('feedback is a kind and a short plain text, and anything else is turned away', () => {
  assert.deepEqual(cleanFeedback({ kind: 'bug', text: '  The car fell\r\nthrough the road \n\n\n\nnear Changi\u0000\u202e ', about: 'Straits Run 1.0.0' }), { kind: 'bug', text: 'The car fell\nthrough the road\n\nnear Changi', about: 'Straits Run 1.0.0' });
  for (const odd of [null, 'text', [], {}, { kind: 'bug' }, { kind: 'praise', text: 'A long enough text' }, { kind: 'toString', text: 'A long enough text' }, { kind: 'bug', text: 'short' }, { kind: 'bug', text: ' \n'.repeat(40) }, { kind: 'idea', text: 'x'.repeat(FEEDBACK_MOST + 1) }, { kind: 'idea', text: 12 }]) assert.equal(cleanFeedback(odd), null, JSON.stringify(odd));
  assert.equal(cleanFeedback({ kind: 'idea', text: 'x'.repeat(FEEDBACK_MOST) })!.text.length, FEEDBACK_MOST); assert.equal(cleanFeedback({ kind: 'idea', text: '\u8bf7\u52a0\u5165\u66f4\u591a\u7684\u5df4\u58eb\u8def\u7ebf\uff0c\u8c22\u8c22' })!.text, '\u8bf7\u52a0\u5165\u66f4\u591a\u7684\u5df4\u58eb\u8def\u7ebf\uff0c\u8c22\u8c22');
});

test('a suggestion never carries device details, and nothing else that was sent along is kept', () => {
  assert.deepEqual(cleanFeedback({ kind: 'idea', text: 'More bus routes please', about: 'Chrome', name: 'Ann', key: 'k' }), { kind: 'idea', text: 'More bus routes please' });
  assert.deepEqual(cleanFeedback({ kind: 'bug', text: 'The horn is silent', about: 7, name: 'Ann' }), { kind: 'bug', text: 'The horn is silent' });
  assert.equal(cleanFeedback({ kind: 'bug', text: 'The horn is silent', about: 'y'.repeat(ABOUT_MOST * 3) })!.about!.length, ABOUT_MOST);
});

test('feedback is kept once it has been checked; with no database, or one that fails, the player is told', async () => {
  const got: Feedback[] = [], ok = { kind: 'bug', text: 'The horn is silent' }, keep = async (f: Feedback) => { got.push(f); };
  assert.equal(await takeFeedback(ok, keep), null); assert.deepEqual(got, [ok]);
  assert.equal((await takeFeedback({ kind: 'bug', text: '' }, keep))!.status, 400); assert.equal((await takeFeedback(null, keep))!.status, 400); assert.equal(got.length, 1);
  assert.match((await takeFeedback(ok, null))!.why, /Nothing was sent/);
  const logged: unknown[][] = [], was = console.error; console.error = (...a) => { logged.push(a); }; try { assert.equal((await takeFeedback(ok, async f => { throw new Error(f.text); }))!.status, 503); } finally { console.error = was; } assert.ok(!JSON.stringify(logged).includes(ok.text), 'what a player wrote stays out of the logs');
});

test('a report ends up in the table as it was written, and says nothing about who sent it', { skip }, async () => {
  const mark = randomUUID(), keep = (f: Feedback) => withDb(url!, () => {}, q => q.feedback(f)), text = `It's "odd"; drop table x; -- ${mark}\n\u8c22\u8c22 \u{1f697}`;
  assert.equal(await takeFeedback({ kind: 'bug', text, about: 'Vehicle: aldis', name: 'Ann', key: 'k' }, keep), null); assert.equal(await takeFeedback({ kind: 'idea', text: `${mark} more buses`, about: 'Chrome' }, keep), null);
  const rows = await owner`select * from straits_run.feedback where message like ${`%${mark}%`} order by id`; assert.deepEqual(rows.map(r => [r.kind, r.message, r.about, r.done]), [['bug', text, 'Vehicle: aldis', false], ['idea', `${mark} more buses`, null, false]]); assert.deepEqual(Object.keys(rows[0]), ['id', 'sent', 'kind', 'message', 'about', 'done']);
  assert.equal(await takeFeedback({ kind: 'bug', text: mark + 'x'.repeat(FEEDBACK_MOST - mark.length), about: 'y'.repeat(ABOUT_MOST) }, keep), null, 'the longest fits'); await owner`delete from straits_run.feedback where message like ${`%${mark}%`}`;
});

test('the app can add feedback but not read, change, tick off or delete any', { skip }, async () => {
  const no = (q: PromiseLike<unknown>, what: string) => assert.rejects(Promise.resolve(q), { code: '42501' }, what), mark = randomUUID();
  await no(app`select message from straits_run.feedback`, 'read'); await no(app`update straits_run.feedback set done = true`, 'change'); await no(app`delete from straits_run.feedback`, 'delete'); await no(app`truncate straits_run.feedback`, 'empty'); await no(app`insert into straits_run.feedback (kind, message, done) values ('bug', ${mark}, true)`, 'tick off'); await no(app`insert into straits_run.feedback (kind, message, sent) values ('bug', ${mark}, now())`, 'date');
  await assert.rejects(Promise.resolve(app`insert into straits_run.feedback (kind, message) values ('praise', ${mark})`), { code: '23514' }); const [t] = await owner`select relrowsecurity as on from pg_class where oid = 'straits_run.feedback'::regclass`; assert.equal(t.on, true, 'row-level security is on');
});

test('the feedback form sends no name or key, and keeps what was written when sending fails', async () => {
  const made = new Map<string, any>(), el = (id: string) => { if (!made.has(id)) made.set(id, { id, value: '', textContent: '', checked: id === 'feedback-add', hidden: false, disabled: false, classList: { on: new Set<string>(), add(c: string) { this.on.add(c); }, remove(c: string) { this.on.delete(c); }, toggle(c: string, yes: boolean) { if (yes) this.on.add(c); else this.on.delete(c); } }, addEventListener() {}, showModal() { this.open = true; }, focus() {} }); return made.get(id); };
  const picks = ['bug', 'idea'].map(value => ({ value, checked: value === 'bug', onchange: null as null | (() => void) })), g = globalThis as any, had = { document: g.document, fetch: g.fetch, localStorage: Object.getOwnPropertyDescriptor(g, 'localStorage') }, key = 'a'.repeat(48);
  g.document = { getElementById: el, querySelectorAll: () => picks, dispatchEvent() {} }; Object.defineProperty(g, 'localStorage', { configurable: true, value: { getItem: () => JSON.stringify({ key, name: 'Ann Tan' }) } });
  const sent: { path: string; init: RequestInit }[] = []; let works = false; g.fetch = async (path: string, init: RequestInit) => { sent.push({ path, init }); return Response.json(works ? { ok: true } : { error: 'Feedback is not open yet. Nothing was sent.' }, { status: works ? 200 : 503 }); };
  try {
    const { FeedbackForm } = await import('../src/ui/feedback.ts'), form = new FeedbackForm(() => 'Vehicle: aldis'), submit = async () => { el('feedback-form').onsubmit({ preventDefault() {} }); await new Promise(r => setTimeout(r, 10)); }; void form.open();
    el('feedback-text').value = 'short'; await submit(); assert.equal(sent.length, 0);
    el('feedback-text').value = 'The horn is silent'; await submit(); assert.equal(el('feedback-text').value, 'The horn is silent'); assert.match(el('feedback-note').textContent, /not open yet.*still here/); assert.equal(el('feedback-send').disabled, false);
    assert.equal(sent[0].path, '/api/feedback'); assert.deepEqual(JSON.parse(String(sent[0].init.body)), { kind: 'bug', text: 'The horn is silent', about: 'Vehicle: aldis' }); assert.ok(!JSON.stringify(sent).includes(key) && !JSON.stringify(sent).includes('Ann'));
    works = true; el('feedback-add').checked = false; await submit(); assert.equal(JSON.parse(String(sent[1].init.body)).about, undefined); assert.equal(el('feedback-text').value, ''); assert.ok(el('feedback').classList.on.has('sent'));
  } finally { g.document = had.document; g.fetch = had.fetch; if (had.localStorage) Object.defineProperty(g, 'localStorage', had.localStorage); else delete g.localStorage; }
});

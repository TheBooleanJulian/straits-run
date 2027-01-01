// Names, best times, accounts and feedback in Postgres (the shared Supabase project, schema `straits_run`; the tables are in db/). Every line of SQL is here.
import postgres from 'postgres';
import type { Feedback } from '../shared/feedback.ts';
import { cleanSave, NEW_SAVE, type Save } from '../shared/save.ts';
import { isSky, LENGTHS, quickest, type Class, type Board, type Entry, type Sky } from '../shared/online.ts';

export type Sql = postgres.Sql; /** A connection, or a transaction on one. */ type Ask = postgres.ISql;
export type Posted = { ok: true; best: boolean; place: number } | { ok: false; why: 'no-run' | 'too-fast' | 'clock' };
const TOP = 20, /** Slack for the network, in ms. */ SLACK = 1500, PATIENCE = 6000;
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

/** Opens a connection for one piece of work. Hyperdrive keeps the real ones open, so this is quick. */
export async function withDb<V>(url: string, later: (p: Promise<unknown>) => void, work: (t: Times, a: Accounts) => Promise<V>): Promise<V> {
  const sql = postgres(url, { max: 1, fetch_types: false, connect_timeout: 5, onnotice: () => {} }); let timer: ReturnType<typeof setTimeout> | null = null;
  try { return await Promise.race([work(new Times(sql), new Accounts(sql)), new Promise<never>((_, no) => { timer = setTimeout(() => no(new Error('The database took too long')), PATIENCE); })]); } finally { if (timer !== null) clearTimeout(timer); later(sql.end({ timeout: 1 }).catch(() => {})); }
}

/** Says who is asking, for the rest of this transaction only. The database then refuses to touch anyone else's rows (row-level security, db/20270102*.sql). */
const act = (q: Ask, player: string) => q`select set_config('app.player', ${player}, true)`;
/** Does a piece of work as one player. Everything that writes goes through here. */
const as = async <V>(sql: Sql, player: string, work: (q: Ask) => Promise<V>) => await sql.begin(async q => { await act(q, player); return work(q); }) as V;
const named = (q: Ask, player: string, name: string) => q`insert into straits_run.players (id, name) values (${player}, ${name}) on conflict (id) do update set name = excluded.name`;

interface Row { player: string; name: string; ms: number; ride: string; place: number; total: number }
export class Times {
  private sql: Sql;
  constructor(sql: Sql) { this.sql = sql; }
  async name(player: string, name: string) { await as(this.sql, player, q => named(q, player, name)); }
  /** Everything kept about a player goes: their times and any run go with the name. */
  async forget(player: string) { await as(this.sql, player, q => q`delete from straits_run.players where id = ${player}`); }
  /** Keeps a bug report or a suggestion, with nothing about who sent it. The app may add these but not read them, so nothing comes back. */
  async feedback(f: Feedback) { await this.sql`insert into straits_run.feedback (kind, message, about) values (${f.kind}, ${f.text}, ${f.about ?? null})`; }
  /** A race begins. One open run per player: a new one takes the place of the last. */
  async start(player: string, name: string, course: string): Promise<string | null> {
    if (!Object.hasOwn(LENGTHS, course)) return null;
    return as(this.sql, player, async q => { await named(q, player, name); const [r] = await q<{ id: string }[]>`insert into straits_run.runs (player, course) values (${player}, ${course}) on conflict (player) do update set id = gen_random_uuid(), course = excluded.course, started = now() returning id`; return r.id; });
  }
  /** A race ends. The run must be this player's and is used up by asking; the time can't be quicker than any vehicle, nor longer than has passed since it began. */
  async finish(player: string, run: string, ms: number, ride: string, kind: Class | null = null, sky: Sky | null = null): Promise<Posted> {
    return UUID.test(run) ? as(this.sql, player, q => this.close(q, player, run, ms, ride, kind, sky)) : { ok: false, why: 'no-run' };
  }
  private async close(q: Ask, player: string, run: string, ms: number, ride: string, kind: Class | null, sky: Sky | null): Promise<Posted> {
    const [r] = await q<{ course: string; passed: number }[]>`delete from straits_run.runs where id = ${run} and player = ${player} returning course, (extract(epoch from now() - started) * 1000)::float8 as passed`; if (!r) return { ok: false, why: 'no-run' };
    const t = Math.round(ms); if (!(t >= quickest(r.course))) return { ok: false, why: 'too-fast' }; if (t > r.passed + SLACK) return { ok: false, why: 'clock' };
    // A class has a board of its own, filed as the race's id, a dot and the class.
    // The weather is filed after the vehicle's id, with a dot between (ids have none).
    const filed = sky ? `${ride}.${sky}` : ride, keep = (course: string) => q`insert into straits_run.times as old (course, player, ms, ride) values (${course}, ${player}, ${t}, ${filed}) on conflict (course, player) do update set ms = excluded.ms, ride = excluded.ride, at = now() where excluded.ms < old.ms returning 1`; if (kind) await keep(`${r.course}.${kind}`); const best = await keep(r.course);
    return { ok: true, best: best.length > 0, place: (await this.ranked(r.course, player, q)).find(o => o.player === player)!.place };
  }
  /** The best times on a course in order, and the asking player's own wherever it stands. */
  private ranked(course: string, player: string | null, q: Ask = this.sql) {
    return q<Row[]>`select * from (select t.player, p.name, t.ms, t.ride, (row_number() over (order by t.ms, t.at, t.player))::int as place, (count(*) over ())::int as total
      from straits_run.times t join straits_run.players p on p.id = t.player where t.course = ${course}) r where place <= ${TOP} or player = ${player ?? ''} order by place`;
  }
  /** Ids never leave the server. */
  async board(course: string, player: string | null, kind: Class | null = null): Promise<Board | null> {
    if (!Object.hasOwn(LENGTHS, course)) return null; const rows = await this.ranked(kind ? `${course}.${kind}` : course, player), all = rows.map((r): Entry => { const [ride, sky] = r.ride.split('.'); return { place: r.place, name: r.name, ms: r.ms, ride, ...(isSky(sky) && { sky }), ...(r.player === player ? { you: true as const } : {}) }; });
    return { course, top: all.filter(e => e.place <= TOP), you: all.find(e => e.you) ?? null, total: rows[0]?.total ?? 0 };
  }
}

/** What the database has of an account. now: its clock (ms), which sessions are dated by. */
export interface Held { name: string | null; save: Save; rev: number; now: number }
/** Accounts of players who sign in with Google. id is the account's, and the player's on the leaderboards; it comes from a signed session or a checked token, never from what a request says. */
export class Accounts {
  private sql: Sql;
  constructor(sql: Sql) { this.sql = sql; }
  private async held(q: Ask, id: string): Promise<Held | null> {
    const [r] = await q<{ save: unknown; rev: number; name: string | null; now: number }[]>`select a.save, a.rev, p.name, ceil(extract(epoch from now()) * 1000)::float8 as now from straits_run.accounts a left join straits_run.players p on p.id = a.id where a.id = ${id}`;
    return r ? { name: r.name, save: r.save ? cleanSave(r.save) : NEW_SAVE, rev: r.rev, now: r.now } : null;
  }
  /** Whether a session still counts: the account exists and has not signed out everywhere since. */
  private async good(q: Ask, id: string, at: number) { return (await q`select 1 from straits_run.accounts where id = ${id} and extract(epoch from valid_from) * 1000 <= ${at}::float8`).length > 0; }
  valid(id: string, at: number): Promise<boolean> { return as(this.sql, id, q => this.good(q, id, at)); }
  open(id: string, at: number): Promise<Held | null> { return as(this.sql, id, async q => (await this.good(q, id, at)) ? this.held(q, id) : null); }
  /** Opens the account, making it the first time. guest: who this browser played as until now, shown by their key. Their times move to the account, the better one counting, and the guest is gone. */
  signIn(id: string, guest: string | null): Promise<Held> {
    return as(this.sql, id, async q => {
      await q`insert into straits_run.accounts (id) values (${id}) on conflict (id) do nothing`;
      if (guest && guest !== id) {
        await q`insert into straits_run.players (id, name) select ${id}, name from straits_run.players where id = ${guest} on conflict (id) do nothing`;
        await q`insert into straits_run.times as old (course, player, ms, ride, at) select course, ${id}, ms, ride, at from straits_run.times where player = ${guest} on conflict (course, player) do update set ms = excluded.ms, ride = excluded.ride, at = excluded.at where excluded.ms < old.ms`;
        await act(q, guest); await q`delete from straits_run.players where id = ${guest}`; await act(q, id);
      }
      return (await this.held(q, id))!;
    });
  }
  /** Keeps a save that went on from `rev`. If there has been another since, nothing is kept and that one comes back. null: the session no longer counts. */
  keep(id: string, at: number, rev: number, save: Save): Promise<{ ok: true; rev: number } | { ok: false; held: Held } | null> {
    return as(this.sql, id, async q => {
      if (!(await this.good(q, id, at))) return null;
      const [r] = await q<{ rev: number }[]>`update straits_run.accounts set save = ${JSON.stringify(save)}::text::jsonb, rev = rev + 1, saved = now() where id = ${id} and rev = ${rev} returning rev`;
      return r ? { ok: true, rev: r.rev } : { ok: false, held: (await this.held(q, id))! };
    });
  }
  /** Every session of this account stops counting, this one too. False if it already had. */
  signOutEverywhere(id: string, at: number): Promise<boolean> { return as(this.sql, id, async q => (await this.good(q, id, at)) && (await q`update straits_run.accounts set valid_from = now() where id = ${id} returning 1`).length > 0); }
  /** The account, its save, the name and every time. */
  remove(id: string, at: number): Promise<boolean> { return as(this.sql, id, async q => { if (!(await this.good(q, id, at))) return false; await q`delete from straits_run.players where id = ${id}`; await q`delete from straits_run.accounts where id = ${id}`; return true; }); }
}

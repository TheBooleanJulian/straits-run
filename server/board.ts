// Names, best times, accounts and feedback in Postgres (the shared Supabase project, schema `straits_run`; the tables are in db/). Every line of SQL is here.
import postgres from 'postgres';
import type { Feedback } from '../shared/feedback.ts';
import { cleanSave, NEW_SAVE, type Save } from '../shared/save.ts';
import { isSky, LENGTHS, quickest, type Class, type Board, type Entry, type Sky } from '../shared/online.ts';

export type Sql = postgres.Sql;
/** A transaction, so no query can be written outside one. */
type Tx = postgres.TransactionSql;
export type Posted = { ok: true; best: boolean; place: number } | { ok: false; why: 'no-run' | 'too-fast' | 'clock' };
const TOP = 20, /** Slack for the network, in ms. */ SLACK = 1500, PATIENCE = 6000;
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

/** Says who the rest of a transaction is for. */
const act = (tx: Tx, player: string) => tx`select set_config('app.player', ${player}, true)`;
/** Does the work in one transaction, as one player. The database's policies (db/) let a player write only their own rows, and go by app.player.
 *  `true` keeps the setting to this transaction, so the next to use the connection never has it. With no player nothing is set, and only the public boards can be read. */
export async function asPlayer<V>(sql: Sql, player: string | null, work: (t: Times, a: Accounts) => Promise<V>): Promise<V> {
  return await sql.begin(async tx => { if (player) await act(tx, player); return work(new Times(tx), new Accounts(tx)); }) as V;
}
/** Opens a connection for one piece of work. Hyperdrive keeps the real ones open, so this is quick. */
export async function withDb<V>(url: string, later: (p: Promise<unknown>) => void, player: string | null, work: (t: Times, a: Accounts) => Promise<V>): Promise<V> {
  const sql = postgres(url, { max: 1, fetch_types: false, connect_timeout: 5, onnotice: () => {} }); let timer: ReturnType<typeof setTimeout> | null = null;
  try { return await Promise.race([asPlayer(sql, player, work), new Promise<never>((_, no) => { timer = setTimeout(() => no(new Error('The database took too long')), PATIENCE); })]); } finally { if (timer !== null) clearTimeout(timer); later(sql.end({ timeout: 1 }).catch(() => {})); }
}

interface Row { player: string; name: string; ms: number; ride: string; place: number; total: number }
export class Times {
  private sql: Tx;
  constructor(sql: Tx) { this.sql = sql; }
  async name(player: string, name: string) { await this.sql`insert into straits_run.players (id, name) values (${player}, ${name}) on conflict (id) do update set name = excluded.name`; }
  /** Everything kept about a player goes: their times and any run go with the name. */
  async forget(player: string) { await this.sql`delete from straits_run.players where id = ${player}`; }
  /** Keeps a bug report or a suggestion, with nothing about who sent it. The app may add these but not read them, so nothing comes back. */
  async feedback(f: Feedback) { await this.sql`insert into straits_run.feedback (kind, message, about) values (${f.kind}, ${f.text}, ${f.about ?? null})`; }
  /** A race begins. One open run per player: a new one takes the place of the last. */
  async start(player: string, name: string, course: string): Promise<string | null> {
    if (!Object.hasOwn(LENGTHS, course)) return null; await this.name(player, name);
    const [r] = await this.sql<{ id: string }[]>`insert into straits_run.runs (player, course) values (${player}, ${course}) on conflict (player) do update set id = gen_random_uuid(), course = excluded.course, started = now() returning id`; return r.id;
  }
  /** A race ends. The run must be this player's and is used up by asking; the time can't be quicker than any vehicle, nor longer than has passed since it began. */
  async finish(player: string, run: string, ms: number, ride: string, kind: Class | null = null, sky: Sky | null = null): Promise<Posted> {
    if (!UUID.test(run)) return { ok: false, why: 'no-run' };
    const [r] = await this.sql<{ course: string; passed: number }[]>`delete from straits_run.runs where id = ${run} and player = ${player} returning course, (extract(epoch from now() - started) * 1000)::float8 as passed`; if (!r) return { ok: false, why: 'no-run' };
    const t = Math.round(ms); if (!(t >= quickest(r.course))) return { ok: false, why: 'too-fast' }; if (t > r.passed + SLACK) return { ok: false, why: 'clock' };
    // A class has a board of its own, filed as the race's id, a dot and the class.
    // The weather is filed after the vehicle's id, with a dot between (ids have none).
    const filed = sky ? `${ride}.${sky}` : ride, keep = (course: string) => this.sql`insert into straits_run.times as old (course, player, ms, ride) values (${course}, ${player}, ${t}, ${filed}) on conflict (course, player) do update set ms = excluded.ms, ride = excluded.ride, at = now() where excluded.ms < old.ms returning 1`; if (kind) await keep(`${r.course}.${kind}`); const best = await keep(r.course);
    return { ok: true, best: best.length > 0, place: (await this.ranked(r.course, player)).find(q => q.player === player)!.place };
  }
  /** The best times on a course in order, and the asking player's own wherever it stands. */
  private ranked(course: string, player: string | null) {
    return this.sql<Row[]>`select * from (select t.player, p.name, t.ms, t.ride, (row_number() over (order by t.ms, t.at, t.player))::int as place, (count(*) over ())::int as total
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
  private sql: Tx;
  constructor(sql: Tx) { this.sql = sql; }
  private async held(id: string): Promise<Held | null> {
    const [r] = await this.sql<{ save: unknown; rev: number; name: string | null; now: number }[]>`select a.save, a.rev, p.name, ceil(extract(epoch from now()) * 1000)::float8 as now from straits_run.accounts a left join straits_run.players p on p.id = a.id where a.id = ${id}`;
    return r ? { name: r.name, save: r.save ? cleanSave(r.save) : NEW_SAVE, rev: r.rev, now: r.now } : null;
  }
  /** Whether a session still counts: the account exists and has not signed out everywhere since. */
  private async good(id: string, at: number) { return (await this.sql`select 1 from straits_run.accounts where id = ${id} and extract(epoch from valid_from) * 1000 <= ${at}::float8`).length > 0; }
  /** Who a request is from: the account, if its session still counts, or else the guest whose key came along. The rest of the transaction is done as them. */
  async asking(id: string, at: number, guest: string | null): Promise<string | null> { if (await this.good(id, at)) return id; await act(this.sql, guest ?? ''); return guest; }
  async open(id: string, at: number): Promise<Held | null> { return (await this.good(id, at)) ? this.held(id) : null; }
  /** Opens the account, making it the first time. guest: who this browser played as until now, shown by their key. Their times move to the account, the better one counting, and the guest is gone. */
  async signIn(id: string, guest: string | null): Promise<Held> {
    const q = this.sql; await q`insert into straits_run.accounts (id) values (${id}) on conflict (id) do nothing`;
    if (guest && guest !== id) {
      await q`insert into straits_run.players (id, name) select ${id}, name from straits_run.players where id = ${guest} on conflict (id) do nothing`;
      await q`insert into straits_run.times as old (course, player, ms, ride, at) select course, ${id}, ms, ride, at from straits_run.times where player = ${guest} on conflict (course, player) do update set ms = excluded.ms, ride = excluded.ride, at = excluded.at where excluded.ms < old.ms`;
      await act(q, guest); await q`delete from straits_run.players where id = ${guest}`; await act(q, id);
    }
    return (await this.held(id))!;
  }
  /** Keeps a save that went on from `rev`. If there has been another since, nothing is kept and that one comes back. null: the session no longer counts. */
  async keep(id: string, at: number, rev: number, save: Save): Promise<{ ok: true; rev: number } | { ok: false; held: Held } | null> {
    if (!(await this.good(id, at))) return null;
    const [r] = await this.sql<{ rev: number }[]>`update straits_run.accounts set save = ${JSON.stringify(save)}::text::jsonb, rev = rev + 1, saved = now() where id = ${id} and rev = ${rev} returning rev`;
    return r ? { ok: true, rev: r.rev } : { ok: false, held: (await this.held(id))! };
  }
  /** Every session of this account stops counting, this one too. False if it already had. */
  async signOutEverywhere(id: string, at: number): Promise<boolean> { return (await this.good(id, at)) && (await this.sql`update straits_run.accounts set valid_from = now() where id = ${id} returning 1`).length > 0; }
  /** The account, its save, the name and every time. */
  async remove(id: string, at: number): Promise<boolean> { if (!(await this.good(id, at))) return false; await this.sql`delete from straits_run.players where id = ${id}`; await this.sql`delete from straits_run.accounts where id = ${id}`; return true; }
}

// Names, best times and feedback in Postgres (the shared Supabase project, schema `straits_run`; the tables are in db/). Every line of SQL is here.
import postgres from 'postgres';
import type { Feedback } from '../shared/feedback.ts';
import { isSky, LENGTHS, quickest, type Class, type Board, type Entry, type Sky } from '../shared/online.ts';

export type Sql = postgres.Sql;
/** A transaction, so no query can be written outside one. */
type Tx = postgres.TransactionSql;
export type Posted = { ok: true; best: boolean; place: number } | { ok: false; why: 'no-run' | 'too-fast' | 'clock' };
const TOP = 20, /** Slack for the network, in ms. */ SLACK = 1500, PATIENCE = 6000;
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

/** Does the work in one transaction, as one player. The database's policies (db/) let a player write only their own rows, and go by app.player.
 *  `true` keeps the setting to this transaction, so the next to use the connection never has it. With no player nothing is set, and only the public boards can be read. */
export async function asPlayer<V>(sql: Sql, player: string | null, work: (t: Times) => Promise<V>): Promise<V> {
  return await sql.begin(async tx => { if (player) await tx`select set_config('app.player', ${player}, true)`; return work(new Times(tx)); }) as V;
}
/** Opens a connection for one piece of work. Hyperdrive keeps the real ones open, so this is quick. */
export async function withDb<V>(url: string, later: (p: Promise<unknown>) => void, player: string | null, work: (t: Times) => Promise<V>): Promise<V> {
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

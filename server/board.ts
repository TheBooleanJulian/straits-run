// Names and best times. Every line of SQL is here, behind Db, so the tests can run it on plain SQLite and it can move to Postgres later.
import { LENGTHS, quickest, type Board, type Entry } from '../shared/online.ts';

export interface Db { run(sql: string, ...args: (string | number)[]): Record<string, unknown>[] }
export type Posted = { ok: true; best: boolean; place: number } | { ok: false; why: 'no-run' | 'too-fast' | 'clock' | 'no-name' };
const TOP = 20, /** A run left open this long is forgotten. */ STALE = 6 * 3600_000, /** Slack for the network, in ms. */ SLACK = 1500;

export class Times {
  private db: Db; private now: () => number; private id: () => string;
  constructor(db: Db, now: () => number, id: () => string) {
    this.db = db; this.now = now; this.id = id;
    db.run('CREATE TABLE IF NOT EXISTS players (id TEXT PRIMARY KEY, name TEXT NOT NULL, since INTEGER NOT NULL)');
    db.run('CREATE TABLE IF NOT EXISTS times (course TEXT NOT NULL, player TEXT NOT NULL, ms INTEGER NOT NULL, ride TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (course, player))');
    db.run('CREATE INDEX IF NOT EXISTS times_by_course ON times (course, ms, at)');
    db.run('CREATE TABLE IF NOT EXISTS runs (id TEXT PRIMARY KEY, player TEXT NOT NULL, course TEXT NOT NULL, started INTEGER NOT NULL)');
  }
  name(player: string, name: string) { this.db.run('INSERT INTO players (id, name, since) VALUES (?, ?, ?) ON CONFLICT (id) DO UPDATE SET name = excluded.name', player, name, this.now()); }
  /** Everything kept about a player goes. */
  forget(player: string) { for (const t of ['times', 'runs']) this.db.run(`DELETE FROM ${t} WHERE player = ?`, player); this.db.run('DELETE FROM players WHERE id = ?', player); }
  /** A race begins. One open run per player: a new one takes the place of the last. */
  start(player: string, course: string): string | null {
    if (!Object.hasOwn(LENGTHS, course)) return null; const run = this.id(); this.db.run('DELETE FROM runs WHERE player = ? OR started < ?', player, this.now() - STALE); this.db.run('INSERT INTO runs (id, player, course, started) VALUES (?, ?, ?, ?)', run, player, course, this.now()); return run;
  }
  /** A race ends. The run must be this player's and can be used once; the time can't be quicker than any vehicle, nor longer than has passed since it began. */
  finish(player: string, run: string, ms: number, ride: string): Posted {
    if (!this.db.run('SELECT 1 FROM players WHERE id = ?', player).length) return { ok: false, why: 'no-name' };
    const r = this.db.run('SELECT course, started FROM runs WHERE id = ? AND player = ?', run, player)[0]; if (!r) return { ok: false, why: 'no-run' }; this.db.run('DELETE FROM runs WHERE id = ?', run);
    const course = String(r.course), t = Math.round(ms); if (t < quickest(course)) return { ok: false, why: 'too-fast' }; if (t > this.now() - Number(r.started) + SLACK) return { ok: false, why: 'clock' };
    const old = this.db.run('SELECT ms FROM times WHERE course = ? AND player = ?', course, player)[0], best = !old || t < Number(old.ms);
    if (best) this.db.run('INSERT INTO times (course, player, ms, ride, at) VALUES (?, ?, ?, ?, ?) ON CONFLICT (course, player) DO UPDATE SET ms = excluded.ms, ride = excluded.ride, at = excluded.at', course, player, t, ride, this.now());
    return { ok: true, best, place: this.place(course, player)! };
  }
  private place(course: string, player: string): number | null {
    const me = this.db.run('SELECT ms, at FROM times WHERE course = ? AND player = ?', course, player)[0]; if (!me) return null; const ms = Number(me.ms), at = Number(me.at);
    return 1 + Number(this.db.run('SELECT COUNT(*) AS n FROM times WHERE course = ? AND (ms < ? OR (ms = ? AND at < ?))', course, ms, ms, at)[0].n);
  }
  /** The best times on a course, and the asking player's own. Ids never leave the server. */
  board(course: string, player: string | null): Board | null {
    if (!Object.hasOwn(LENGTHS, course)) return null; const list = this.db.run('SELECT t.player, p.name, t.ms, t.ride FROM times t JOIN players p ON p.id = t.player WHERE t.course = ? ORDER BY t.ms, t.at LIMIT ?', course, TOP);
    const top = list.map((r, i): Entry => ({ place: i + 1, name: String(r.name), ms: Number(r.ms), ride: String(r.ride), ...(r.player === player ? { you: true as const } : {}) })); let you = top.find(e => e.you) ?? null;
    if (!you && player) { const r = this.db.run('SELECT p.name, t.ms, t.ride FROM times t JOIN players p ON p.id = t.player WHERE t.course = ? AND t.player = ?', course, player)[0]; if (r) you = { place: this.place(course, player)!, name: String(r.name), ms: Number(r.ms), ride: String(r.ride), you: true }; }
    return { course, top, you, total: Number(this.db.run('SELECT COUNT(*) AS n FROM times WHERE course = ?', course)[0].n) };
  }
}

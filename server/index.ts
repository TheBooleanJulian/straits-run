// Cloudflare side of Straits Run. Everything outside /api/ is the game's own files.
//   GET    /api/board?course=ID  the best times (with a key: your own as well)
//   GET    /api/world            the shared world (WebSocket)
// These need "Authorization: Bearer <player key>", a random key the browser makes and keeps:
//   PUT    /api/me      { name }             choose or change your name
//   DELETE /api/me                           delete your name and every time
//   POST   /api/run     { course }           a race begins
//   POST   /api/time    { run, ms, ride }    a race ends
import { DurableObject } from 'cloudflare:workers';
import { cleanName, KEY, parseClient, RIDE, type Board, type ToClient } from '../shared/online.ts';
import { Times, type Db, type Posted } from './board.ts';
import { BEAT, MOST, World } from './world.ts';

interface Env { BOARD: DurableObjectNamespace<BoardObject>; WORLDS: DurableObjectNamespace<WorldObject>; DOORS: DurableObjectNamespace<DoorObject>; ASSETS: Fetcher }
/** Per visitor address and minute. */
const READS = 60, WRITES = 20, JOINS = 15;
/** Messages a second from one player before they are cut off. The game sends eight. */
const CHATTY = 20, WORLDS = 5;
const hex = (b: Uint8Array) => [...b].map(n => n.toString(16).padStart(2, '0')).join('');
/** Players are filed under a hash of their key, so nothing stored can be used to act as one. */
const playerId = async (key: string) => hex(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key))));

export class BoardObject extends DurableObject<Env> {
  private times: Times;
  constructor(ctx: DurableObjectState, env: Env) { super(ctx, env); const db: Db = { run: (q, ...a) => ctx.storage.sql.exec(q, ...a).toArray() }; this.times = new Times(db, Date.now, () => hex(crypto.getRandomValues(new Uint8Array(16)))); }
  board(course: string, player: string | null): Board | null { return this.times.board(course, player); }
  rename(player: string, name: string) { this.times.name(player, name); }
  forget(player: string) { this.times.forget(player); }
  start(player: string, course: string): string | null { return this.times.start(player, course); }
  finish(player: string, run: string, ms: number, ride: string): Posted { return this.times.finish(player, run, ms, ride); }
}

/** One shared world. It lives in memory only: when the last player leaves, nothing is kept. */
export class WorldObject extends DurableObject<Env> {
  private sockets = new Map<number, WebSocket>(); private beating: ReturnType<typeof setInterval> | null = null;
  private world = new World((id, m) => this.say(this.sockets.get(id), m));
  private say(ws: WebSocket | undefined, m: ToClient) { try { ws?.send(JSON.stringify(m)); } catch { /* that connection is already gone */ } }
  room(): boolean { return this.world.size < MOST; }
  override async fetch(): Promise<Response> {
    const { 0: client, 1: ws } = new WebSocketPair(); ws.accept(); let id: number | null = null, second = 0, count = 0;
    const late = setTimeout(() => { if (id === null) ws.close(1008, 'join first'); }, 10_000);
    const gone = () => { clearTimeout(late); if (id === null) return; const was = id; id = null; this.sockets.delete(was); this.world.leave(was); if (!this.sockets.size && this.beating) { clearInterval(this.beating); this.beating = null; } };
    ws.addEventListener('message', e => {
      const now = Date.now(), s = Math.floor(now / 1000); if (s !== second) [second, count] = [s, 0]; if (++count > CHATTY) { ws.close(1008, 'too many messages'); return gone(); }
      const m = parseClient(e.data); if (!m || (m.t === 'join') !== (id === null)) { ws.close(1008, 'not understood'); return gone(); }
      if (m.t !== 'join') return this.world.hear(id!, m, now);
      if (!this.room()) { this.say(ws, { t: 'full' }); ws.close(1000, 'full'); return; }
      // The socket has to be known before join() greets it; ids count up from 1 and are never used twice.
      id = this.next++; this.sockets.set(id, ws); this.world.join(m, now, id); this.beating ??= setInterval(() => { for (const q of this.world.tick(Date.now())) this.sockets.get(q)?.close(1000, 'quiet'); }, BEAT);
    });
    ws.addEventListener('close', gone); ws.addEventListener('error', gone); return new Response(null, { status: 101, webSocket: client });
  }
  private next = 1;
}

/** Counts one visitor address's requests this minute. In memory only: nothing about an address is stored. */
export class DoorObject extends DurableObject<Env> {
  private minute = 0; private count = 0;
  knock(limit: number): boolean { const now = Math.floor(Date.now() / 60_000); if (now !== this.minute) [this.minute, this.count] = [now, 0]; return ++this.count <= limit; }
}

const no = (status: number, why: string) => Response.json({ error: why }, { status, headers: { 'Cache-Control': 'no-store' } }), yes = (body: unknown) => Response.json(body, { headers: { 'Cache-Control': 'no-store' } });
async function body(r: Request): Promise<Record<string, unknown> | null> { const text = await r.text(); if (text.length > 1000) return null; try { const b = JSON.parse(text); return b && typeof b === 'object' && !Array.isArray(b) ? b : null; } catch { return null; } }

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url); if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(request);
    // Only the game's own page may call: browsers say where a request comes from.
    const from = request.headers.get('Origin'); if (from && URL.parse(from)?.host !== url.host) return no(403, 'Not from this page');
    const ip = request.headers.get('CF-Connecting-IP') ?? 'local', knock = (kind: string, most: number) => env.DOORS.getByName(`${kind} ${ip}`).knock(most), path = `${request.method} ${url.pathname}`, times = env.BOARD.getByName('main');
    if (path === 'GET /api/world') {
      if (request.headers.get('Upgrade') !== 'websocket') return no(426, 'Expected a WebSocket'); if (!(await knock('world', JOINS))) return no(429, 'Too many attempts, wait a minute');
      for (let k = 1; k <= WORLDS; k++) { const w = env.WORLDS.getByName(`world-${k}`); if (await w.room()) return w.fetch(request); } return no(503, 'Every world is full');
    }
    const key = request.headers.get('Authorization')?.replace(/^Bearer /, '') ?? '', player = KEY.test(key) ? await playerId(key) : null;
    if (path === 'GET /api/board') { if (!(await knock('read', READS))) return no(429, 'Too many requests, wait a minute'); const b = await times.board(url.searchParams.get('course') ?? '', player); return b ? yes(b) : no(404, 'No such race'); }
    if (!['PUT /api/me', 'DELETE /api/me', 'POST /api/run', 'POST /api/time'].includes(path)) return no(404, 'Nothing here');
    if (!player) return no(401, 'No player key'); if (!(await knock('write', WRITES))) return no(429, 'Too many requests, wait a minute');
    if (path === 'DELETE /api/me') { await times.forget(player); return yes({ ok: true }); }
    const b = await body(request); if (!b) return no(400, 'Not understood');
    if (path === 'PUT /api/me') { const name = cleanName(b.name); if (!name) return no(400, 'That name cannot be used'); await times.rename(player, name); return yes({ name }); }
    if (path === 'POST /api/run') { const run = typeof b.course === 'string' ? await times.start(player, b.course) : null; return run ? yes({ run }) : no(404, 'No such race'); }
    if (typeof b.run !== 'string' || typeof b.ms !== 'number' || !Number.isFinite(b.ms) || typeof b.ride !== 'string' || !RIDE.test(b.ride)) return no(400, 'Not understood');
    const r = await times.finish(player, b.run, b.ms, b.ride); return r.ok ? yes(r) : no(409, r.why);
  },
} satisfies ExportedHandler<Env>;

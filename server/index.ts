// Cloudflare side of Straits Run. Everything outside /api/ is the game's own files.
//   GET    /api/board?course=ID  the best times (with a key: your own as well)
//   GET    /api/world            the shared world (WebSocket)
//   POST   /api/feedback { kind, text, about }  a bug report or a suggestion, from nobody in particular
// These need to know the player: a session cookie if they have signed in with Google (server/account.ts has those routes), or else
// "Authorization: Bearer <player key>", a random key the browser makes and keeps:
//   PUT    /api/me      { name }             choose or change your name
//   DELETE /api/me                           delete your name and every time
//   POST   /api/run     { course, name }     a race begins
//   POST   /api/time    { run, ms, ride, class, sky }  a race ends
import { DurableObject } from 'cloudflare:workers';
import { cleanName, cleanRoomCode, isClass, isSky, KEY, parseClient, RIDE, type Class, type ToClient } from '../shared/online.ts';
import game from '../package.json';
import { account, SetUp } from './account.ts';
import { withDb } from './board.ts';
import { takeFeedback } from './feedback.ts';
import { body, hash, no, yes } from './reply.ts';
import { readSession } from './session.ts';
import { BEAT, MOST, World } from './world.ts';

/** HYPERDRIVE is the way to the database. Without it the leaderboards are closed and the rest works.
 * GOOGLE_CLIENT_ID and SESSION_SECRET open signing in with Google. Without either, nobody is offered it. */
interface Env { HYPERDRIVE?: Hyperdrive; GOOGLE_CLIENT_ID?: string; SESSION_SECRET?: string; WORLDS: DurableObjectNamespace<WorldObject>; DOORS: DurableObjectNamespace<DoorObject>; ASSETS: Fetcher }
/** Per visitor address and minute. */
const READS = 60, WRITES = 20, JOINS = 15, FEEDBACKS = 3;
/** Messages a second from one player before they are cut off. The game sends ten, and a few more now and then. */
const CHATTY = 30, WORLDS = 5;
/** Players are filed under a hash of their key, so nothing stored can be used to act as one. */
const playerId = hash;

/** One shared world. It lives in memory only: when the last player leaves, nothing is kept. */
export class WorldObject extends DurableObject<Env> {
  private sockets = new Map<number, WebSocket>(); private beating: ReturnType<typeof setInterval> | null = null;
  private world = new World((id, m) => this.say(this.sockets.get(id), m));
  private say(ws: WebSocket | undefined, m: ToClient) { try { ws?.send(JSON.stringify(m)); } catch { /* that connection is already gone */ } }
  room(): boolean { return this.world.size < MOST; }
  hasRoom(code: string): boolean { return this.world.hasRoom(code); }
  override async fetch(): Promise<Response> {
    const { 0: client, 1: ws } = new WebSocketPair(); ws.accept(); let id: number | null = null, second = 0, count = 0;
    const late = setTimeout(() => { if (id === null) ws.close(1008, 'join first'); }, 10_000);
    const gone = () => { clearTimeout(late); if (id === null) return; const was = id; id = null; this.sockets.delete(was); this.world.leave(was); this.rest(); };
    ws.addEventListener('message', e => {
      const now = Date.now(), s = Math.floor(now / 1000); if (s !== second) [second, count] = [s, 0]; if (++count > CHATTY) { ws.close(1008, 'too many messages'); return gone(); }
      const m = parseClient(e.data); if (!m || (m.t === 'join') !== (id === null)) { ws.close(1008, 'not understood'); return gone(); }
      if (m.t !== 'join') return this.world.hear(id!, m, now);
      if (m.v !== game.version) { this.say(ws, { t: 'old' }); ws.close(1000, 'old'); return; }
      if (!this.room()) { this.say(ws, { t: 'full' }); ws.close(1000, 'full'); return; }
      // The socket has to be known before join() greets it; ids count up from 1 and are never used twice.
      id = this.next++; this.sockets.set(id, ws); this.world.join(m, now, id); this.beating ??= setInterval(() => { for (const q of this.world.tick(Date.now())) { /* A connection that died never says it has closed, so it is forgotten here. */ const s = this.sockets.get(q); this.sockets.delete(q); try { s?.close(1000, 'quiet'); } catch { /* already gone */ } } this.rest(); }, BEAT);
    });
    ws.addEventListener('close', gone); ws.addEventListener('error', gone); return new Response(null, { status: 101, webSocket: client });
  }
  private next = 1;
  /** Nobody left: the world stops. */
  private rest() { if (!this.sockets.size && this.beating) { clearInterval(this.beating); this.beating = null; } }
}

/** Counts one visitor address's requests this minute. In memory only: nothing about an address is stored. */
export class DoorObject extends DurableObject<Env> {
  private minute = 0; private count = 0;
  knock(limit: number): boolean { const now = Math.floor(Date.now() / 60_000); if (now !== this.minute) [this.minute, this.count] = [now, 0]; return ++this.count <= limit; }
}

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url); if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(request);
    // Only the game's own page may call: browsers say where a request comes from.
    const from = request.headers.get('Origin'); if (from && URL.parse(from)?.host !== url.host) return no(403, 'Not from this page');
    const ip = request.headers.get('CF-Connecting-IP') ?? 'local', knock = (kind: string, most: number) => env.DOORS.getByName(`${kind} ${ip}`).knock(most), path = `${request.method} ${url.pathname}`, db = env.HYPERDRIVE?.connectionString;
    if (path === 'GET /api/world') {
      if (request.headers.get('Upgrade') !== 'websocket') return no(426, 'Expected a WebSocket'); if (!(await knock('world', JOINS))) return no(429, 'Too many attempts, wait a minute');
      const invited = cleanRoomCode(url.searchParams.get('room'));
      if (invited) for (let k = 1; k <= WORLDS; k++) { const w = env.WORLDS.getByName(`world-${k}`); if (await w.hasRoom(invited)) return w.fetch(request); }
      for (let k = 1; k <= WORLDS; k++) { const w = env.WORLDS.getByName(`world-${k}`); if (await w.room()) return w.fetch(request); } return no(503, 'Every world is full');
    }
    if (path === 'POST /api/feedback') { if (!(await knock('feedback', FEEDBACKS))) return no(429, 'You have sent a few already. Wait a minute, then try again.'); const bad = await takeFeedback(await body(request, 6000), db ? f => withDb(db, p => ctx.waitUntil(p), null, q => q.feedback(f)) : null); return bad ? no(bad.status, bad.why) : yes({ ok: true }); }
    const key = request.headers.get('Authorization')?.replace(/^Bearer /, '') ?? '', guest = KEY.test(key) ? await playerId(key) : null, reading = path === 'GET /api/board', setUp = SetUp.from(env.GOOGLE_CLIENT_ID, env.SESSION_SECRET, db);
    if (url.pathname === '/api/account' || url.pathname.startsWith('/api/account/')) return account(path, request, setUp, guest, knock, p => ctx.waitUntil(p));
    if (!reading && !['PUT /api/me', 'DELETE /api/me', 'POST /api/run', 'POST /api/time'].includes(path)) return no(404, 'Nothing here');
    // A cookie comes along by itself, so to change anything with one the request has to say it is from our own page.
    const session = setUp && (from || reading) ? await readSession(request, setUp.secret) : null;
    if (!reading && !guest && !session) return no(401, 'No player key'); if (!(await knock(reading ? 'read' : 'write', reading ? READS : WRITES))) return no(429, 'Too many requests, wait a minute');
    const b = reading || path === 'DELETE /api/me' ? {} : await body(request); if (!b) return no(400, 'Not understood'); const name = cleanName(b.name);
    if (path === 'PUT /api/me' && !name) return no(400, 'That name cannot be used');
    if (!db) return path === 'PUT /api/me' ? yes({ name }) : path === 'DELETE /api/me' ? yes({ ok: true }) : no(503, 'The leaderboards are not open yet');
    try {
      return await withDb(db, p => ctx.waitUntil(p), session?.who ?? guest, async (times, accounts) => {
        const player = session ? await accounts.asking(session.who, session.at, guest) : guest; if (!reading && !player) return no(401, 'You have been signed out');
        if (reading) { const found = await times.board(url.searchParams.get('course') ?? '', player, isClass(url.searchParams.get('class')) ? url.searchParams.get('class') as Class : null); return found ? yes(found) : no(404, 'No such race'); }
        if (path === 'DELETE /api/me') { await times.forget(player!); return yes({ ok: true }); }
        if (path === 'PUT /api/me') { await times.name(player!, name!); return yes({ name }); }
        if (path === 'POST /api/run') { if (!name) return no(400, 'That name cannot be used'); const run = typeof b.course === 'string' ? await times.start(player!, name, b.course) : null; return run ? yes({ run }) : no(404, 'No such race'); }
        if (typeof b.run !== 'string' || typeof b.ms !== 'number' || !Number.isFinite(b.ms) || b.ms > 6 * 3600_000 || typeof b.ride !== 'string' || !RIDE.test(b.ride)) return no(400, 'Not understood');
        const r = await times.finish(player!, b.run, b.ms, b.ride, isClass(b.class) ? b.class : null, isSky(b.sky) ? b.sky : null); return r.ok ? yes(r) : no(409, r.why);
      });
    } catch (e) { console.error('database', e instanceof Error ? e.message : e); return no(503, 'The leaderboards cannot be reached. Try again in a moment.'); }
  },
} satisfies ExportedHandler<Env>;

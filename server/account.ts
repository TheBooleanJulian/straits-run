// Signing in with Google, and the progress kept in the account (docs/plans/2027-01-02-google-signin.md).
//   GET    /api/account            whether signing in is open, and who is signed in here with their save
//   POST   /api/account/begin      a number for Google to put in its token, and our public client id
//   POST   /api/account { credential }   signs in with the token from Google
//   PUT    /api/account { rev, save }    keeps a save; 409 with the newer one if another device was first
//   DELETE /api/account            deletes the account and everything in it
//   POST   /api/account/out        signs out here
//   POST   /api/account/out-all    signs out everywhere
// No route takes an account's id: who is asking is only ever read from the signed cookie.
import { cleanSave, SAVE_MOST, type Kept } from '../shared/save.ts';
import { withDb, type Accounts, type Held } from './board.ts';
import { googleAccount } from './google.ts';
import { body, hash, no, yes } from './reply.ts';
import { drop, nonceCookie, readNonce, readSession, SECRET_LEAST, sessionCookie, stale } from './session.ts';

/** What signing in needs. Without all of it, it is closed. */
export class SetUp {
  readonly client: string; readonly secret: string; readonly db: string;
  private constructor(client: string, secret: string, db: string) { this.client = client; this.secret = secret; this.db = db; }
  static from(client?: string, secret?: string, db?: string) { return client && secret && secret.length >= SECRET_LEAST && db ? new SetUp(client, secret, db) : null; }
}
const READS = 60, WRITES = 20, TRIES = 10, TOKEN_MOST = 6000;
const kept = async (id: string, h: Held): Promise<Kept> => ({ tag: (await hash(`tag:${id}`)).slice(0, 16), name: h.name, save: h.save, rev: h.rev });
const OUT = 'You have been signed out';

/** guest: who the browser's own key says it is, if it sent one. */
export async function account(path: string, request: Request, setUp: SetUp | null, guest: string | null, knock: (kind: string, most: number) => Promise<boolean>, later: (p: Promise<unknown>) => void): Promise<Response> {
  const reading = path === 'GET /api/account', saving = path === 'PUT /api/account';
  if (!reading && !saving && !['POST /api/account', 'DELETE /api/account', 'POST /api/account/begin', 'POST /api/account/out', 'POST /api/account/out-all'].includes(path)) return no(404, 'Nothing here');
  if (!(await knock(reading ? 'read' : saving ? 'write' : 'account', reading ? READS : saving ? WRITES : TRIES))) return no(429, 'Too many requests, wait a minute');
  if (!setUp) return reading ? yes({ open: false }) : no(503, 'Signing in is not open yet');
  // The caller has checked that Origin, if there is one, is our own page. Here it has to be there.
  if (!reading && !request.headers.get('Origin')) return no(403, 'Not from this page');
  const { secret } = setUp, work = <V>(id: string, w: (a: Accounts) => Promise<V>) => withDb(setUp.db, later, id, (_, a) => w(a));
  if (path === 'POST /api/account/begin') { const nonce = [...crypto.getRandomValues(new Uint8Array(16))].map(n => n.toString(16).padStart(2, '0')).join(''); return yes({ client: setUp.client, nonce }, [await nonceCookie(nonce, secret)]); }
  if (path === 'POST /api/account/out') return yes({ ok: true }, [drop('session')]);
  try {
    if (path === 'POST /api/account') {
      const b = await body(request, TOKEN_MOST), nonce = await readNonce(request, secret), sub = b && nonce ? await googleAccount(b.credential, setUp.client, nonce) : null; if (!sub) return no(401, 'Google sign-in did not go through. Try again.');
      const id = await hash(`google:${sub}`), held = await work(id, a => a.signIn(id, guest)); return yes(await kept(id, held), [await sessionCookie(id, held.now, secret), drop('nonce')]);
    }
    const s = await readSession(request, secret); if (!s) return reading ? yes({ open: true, user: null }) : no(401, OUT);
    if (reading) { const held = await work(s.who, a => a.open(s.who, s.at)); return held ? yes({ open: true, user: await kept(s.who, held) }, stale(s.at) ? [await sessionCookie(s.who, held.now, secret)] : []) : yes({ open: true, user: null }, [drop('session')]); }
    if (saving) {
      const b = await body(request, SAVE_MOST + 100); if (!b || !Number.isInteger(b.rev) || (b.rev as number) < 0 || (b.rev as number) > 2 ** 31 - 2 || !b.save || typeof b.save !== 'object') return no(400, 'Not understood');
      const r = await work(s.who, a => a.keep(s.who, s.at, b.rev as number, cleanSave(b.save))); if (!r) return no(401, OUT);
      return r.ok ? yes({ rev: r.rev }) : Response.json(await kept(s.who, r.held), { status: 409, headers: { 'Cache-Control': 'no-store' } });
    }
    const done = await work(s.who, a => path === 'DELETE /api/account' ? a.remove(s.who, s.at) : a.signOutEverywhere(s.who, s.at)); return done ? yes({ ok: true }, [drop('session')]) : no(401, OUT);
  } catch (e) { console.error('account', e instanceof Error ? e.message : 'failed'); return no(503, 'Your account cannot be reached. Try again in a moment.'); }
}

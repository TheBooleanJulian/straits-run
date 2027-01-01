// The two cookies of signing in, both signed with SESSION_SECRET and out of the page's reach.
//   __Host-straits-run        who is signed in, and since when
//   __Host-straits-run-nonce  the number Google has to put in the token, so that one from elsewhere is no use here
// __Host-: the browser takes them only from this very host over a secure connection, not from a sister site.
import { unbase } from './google.ts';

export const DAYS = 30, SECRET_LEAST = 32;
const DAY = 86_400_000, HOUR = 3_600_000, NAMES = { session: '__Host-straits-run', nonce: '__Host-straits-run-nonce' } as const; type Kind = keyof typeof NAMES;
const key = (secret: string) => crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
const signed = (kind: Kind, text: string) => new TextEncoder().encode(`${kind}.${text}`);
const base = (b: Uint8Array) => btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const cookie = (kind: Kind, value: string, seconds: number) => `${NAMES[kind]}=${value}; Path=/; Max-Age=${seconds}; HttpOnly; Secure; SameSite=Lax`;
async function seal(kind: Kind, who: string, at: number, secret: string) { const text = `${who}.${at}`; return `${text}.${base(new Uint8Array(await crypto.subtle.sign('HMAC', await key(secret), signed(kind, text))))}`; }
/** What a cookie says, if this server signed it, as this kind of cookie, and it has not run out. */
async function read(kind: Kind, r: Request, secret: string, lasts: number, now: number): Promise<{ who: string; at: number } | null> {
  const raw = r.headers.get('Cookie')?.split(/;\s*/).find(c => c.startsWith(`${NAMES[kind]}=`))?.slice(NAMES[kind].length + 1), [, who, at, mark] = /^([0-9a-f]{32,64})\.(\d{1,16})\.([\w-]{43})$/.exec(raw ?? '') ?? []; if (!mark) return null;
  return (await crypto.subtle.verify('HMAC', await key(secret), unbase(mark), signed(kind, `${who}.${at}`))) && Number(at) + lasts > now ? { who, at: Number(at) } : null;
}

/** id: the account. at: when it was signed in to, by the database's clock. */
export const sessionCookie = async (id: string, at: number, secret: string) => cookie('session', await seal('session', id, at, secret), DAYS * DAY / 1000);
/** Signed by us and not run out. Whether the account still takes it is for the database to say (Accounts.open). */
export const readSession = (r: Request, secret: string, now = Date.now()) => read('session', r, secret, DAYS * DAY, now);
export const nonceCookie = async (nonce: string, secret: string, now = Date.now()) => cookie('nonce', await seal('nonce', nonce, now, secret), HOUR / 1000);
export const readNonce = async (r: Request, secret: string, now = Date.now()) => (await read('nonce', r, secret, HOUR, now))?.who ?? null;
export const drop = (kind: Kind) => cookie(kind, '', 0);
/** A session in use is renewed once a day, so only 30 days without playing ends it. */
export const stale = (at: number, now = Date.now()) => now - at > DAY;

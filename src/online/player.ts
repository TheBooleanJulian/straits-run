import type { Feedback } from '../../shared/feedback.ts';
import { cleanName, KEY, type Board, type Class, type Sky } from '../../shared/online.ts';
/** The player's name and key for the game's server, and calls to it. A name and key are only made, and kept, once the player chooses a name.
 * Someone signed in with Google has no key: a cookie the page can't read says who they are (online/account.ts). */
const STORE = 'straits-run.player.v1';
interface Me { key?: string; name: string }
function load(): Me | null { try { const m = JSON.parse(localStorage.getItem(STORE) ?? 'null'); const name = cleanName(m?.name); return name && KEY.test(m.key) ? { key: m.key, name } : null; } catch { return null; } }
let me = load(), signedIn = false;
export const myName = () => me?.name ?? null;
/** Without a name, a player is a guest with a number, made up for this visit and kept nowhere. */
const guest = `Guest ${1000 + Math.floor(Math.random() * 9000)}`;
export const shownName = () => me?.name ?? guest;
const named = () => document.dispatchEvent(new Event('named'));
const newKey = () => [...crypto.getRandomValues(new Uint8Array(24))].map(b => b.toString(16).padStart(2, '0')).join('');

/** The server said no. body: all it said. */
export class Refused extends Error { readonly status: number; readonly body: unknown; constructor(why: string, status: number, body: unknown) { super(why); this.status = status; this.body = body; } }
/** key: '' to go unnamed, without the cookie either. */
export async function call<T>(method: string, path: string, body?: unknown, key = me?.key, more: RequestInit = {}): Promise<T> {
  const r = await fetch(`/api/${path}`, { ...more, method, credentials: key === '' ? 'omit' : 'same-origin', headers: { ...(key ? { Authorization: `Bearer ${key}` } : {}), ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(8000) });
  // A copy of the game without its server answers with the page itself.
  if (!r.headers.get('Content-Type')?.includes('json')) throw new Error('The server is not available'); const j = await r.json(); if (!r.ok) throw new Refused(typeof j?.error === 'string' ? j.error : 'Something went wrong', r.status, j); return j as T;
}
/** Chooses or changes the name. Throws with a message to show if it can't be used. */
export async function setName(raw: string) {
  const name = cleanName(raw); if (!name) throw new Error('Use 2 to 16 letters or numbers, and keep it friendly'); if (signedIn) { await call('PUT', 'me', { name }); me = { name }; return named(); }
  const key = me?.key ?? newKey(); await call('PUT', 'me', { name }, key); me = { key, name }; try { localStorage.setItem(STORE, JSON.stringify(me)); } catch { /* only for this visit, then */ } named();
}
/** Deletes the name and every time from the server, then from this browser. */
export async function forgetMe() { await call('DELETE', 'me'); me = null; try { localStorage.removeItem(STORE); } catch { /* nothing kept */ } named(); }
/** Who plays from now on: whoever has signed in, or a guest again. A guest's key is done with either way: signing in moved their times to the account. */
export function adopt(name: string | null, inside: boolean) { signedIn = inside; me = name ? { name } : null; try { localStorage.removeItem(STORE); } catch { /* nothing kept */ } named(); }
/** Sent without the player's key or cookie, so the server can't tell whose it is. */
export const sendFeedback = (f: Feedback) => call<{ ok: true }>('POST', 'feedback', f, '');
export const board = (course: string, kind = '') => call<Board>('GET', `board?course=${encodeURIComponent(course)}${kind ? `&class=${encodeURIComponent(kind)}` : ''}`);
export const startRun = async (course: string) => (await call<{ run: string }>('POST', 'run', { course, name: me?.name })).run;
export const postTime = (run: string, ms: number, ride: string, kind: Class, sky: Sky) => call<{ best: boolean; place: number }>('POST', 'time', { run, ms: Math.round(ms), ride, class: kind, sky });

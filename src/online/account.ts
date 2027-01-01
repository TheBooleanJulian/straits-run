/** The player's account, if they have signed in with Google: who it is, and keeping this browser's progress and the account's the same.
 * Free of the page, so it can be tested without one. The dialog is ui/account.ts; the server's side is server/account.ts. */
import { cleanSave, combine, NEW_SAVE, same, type Kept, type Save } from '../../shared/save.ts';
import { Refused, type call as Call } from './player.ts';

export const BOND = 'straits-run.account.v1';
/** Kept in this browser while its progress belongs to an account. base: the save both last agreed on. sent: saves whose answer never came, so the server may have them. away: the session has ended, and whoever plays now is a guest. */
interface Bond { tag: string; name: string | null; rev: number; base: Save; sent: Save[]; away?: true }
/** closed: the server doesn't offer it. lapsed: signed in once, but the session has ended; the progress here waits for them. */
export type Standing = 'closed' | 'out' | 'in' | 'lapsed';
export interface Around {
  /** The progress in this browser, and putting another in its place. */
  read(): Save; write(s: Save): void;
  /** Tells the rest of the game who plays. */
  adopt(name: string | null, signedIn: boolean): void;
  call: typeof Call; store: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>; changed(): void;
}

export class Account {
  standing: Standing = 'closed'; /** Whether the last attempt to save went through. */ saved = true;
  private on: Around; private bond: Bond | null; private busy: Promise<void> | null = null; /** What the server has may not be what we think: ask before sending more. */ private unsure = true;
  constructor(on: Around) { this.on = on; this.bond = this.load(); if (this.bond && !this.bond.away) { this.standing = 'in'; on.adopt(this.bond.name, true); } }
  private load(): Bond | null { try { const b = JSON.parse(this.on.store.getItem(BOND) ?? 'null'); return b && typeof b.tag === 'string' && Number.isInteger(b.rev) ? { tag: b.tag, name: typeof b.name === 'string' ? b.name : null, rev: b.rev, base: cleanSave(b.base), sent: Array.isArray(b.sent) ? b.sent.map(cleanSave) : [], ...(b.away === true && { away: true as const }) } : null; } catch { return null; } }
  private tie(b: Bond | null) { this.bond = b; try { if (b) this.on.store.setItem(BOND, JSON.stringify(b)); else this.on.store.removeItem(BOND); } catch { /* only for this visit, then */ } }

  /** At the start: asks whether signing in is open, and who is signed in. A slow phone can be too busy loading to hear the answer in time, so it asks a few times, waiting longer each time (ms). */
  async start(tries = 4, wait = 5000): Promise<void> {
    try { await this.look(); await this.sync(); } catch { this.saved = false; if (tries > 1) { await new Promise(r => setTimeout(r, wait)); if (this.unsure) return this.start(tries - 1, wait * 2); } }
    this.on.changed();
  }
  private async look() {
    const r = await this.on.call<{ open: boolean; user?: Kept | null }>('GET', 'account');
    if (r.user) this.take(r.user); else this.leave(!r.open ? 'closed' : this.bond ? 'lapsed' : 'out');
  }
  private leave(to: Standing) { const was = this.standing; this.standing = to; if (was !== 'in') return; if (this.bond) this.tie({ ...this.bond, away: true }); this.on.adopt(null, false); }
  /** The server's word on the account. What happened here since the two last agreed is added to it. */
  private take(u: Kept) {
    const theirs = cleanSave(u.save), b = this.bond?.tag === u.tag ? this.bond : null, mine = cleanSave(this.on.read()), old = b?.rev === u.rev;
    // Progress from before signing in goes to the account; progress that belongs to another account does not.
    const next = old ? mine : b ? combine(mine, b.sent.find(s => same(s, theirs)) ?? b.base, theirs) : this.bond ? theirs : combine(mine, NEW_SAVE, theirs);
    this.tie({ tag: u.tag, name: u.name, rev: u.rev, base: theirs, sent: old ? b!.sent : [] }); this.standing = 'in'; this.unsure = false; if (!same(next, mine)) this.on.write(next); this.on.adopt(u.name, true);
  }

  /** Sends what is new. leaving: the page is going away, so the browser has to finish it alone. */
  sync(leaving = false): Promise<void> { return this.busy ??= this.send(leaving).finally(() => { this.busy = null; this.on.changed(); }); }
  private async send(leaving: boolean) {
    if (this.standing !== 'in') return;
    try {
      if (this.unsure) await this.look();
      for (let tries = 0; tries < 3 && this.standing === 'in'; tries++) {
        const mine = cleanSave(this.on.read()), b = this.bond!; if (same(mine, b.base)) break;
        this.tie({ ...b, sent: [...b.sent.slice(-3), mine] }); this.unsure = true;
        try { const { rev } = await this.on.call<{ rev: number }>('PUT', 'account', { rev: b.rev, save: mine }, undefined, { keepalive: leaving }); this.tie({ ...this.bond!, rev, base: mine, sent: [] }); this.unsure = false; break; }
        catch (e) { if (e instanceof Refused && e.status === 409) this.take(e.body as Kept); else throw e; }
      }
      this.saved = true;
    } catch (e) { if (e instanceof Refused && e.status === 401) this.leave('lapsed'); else this.saved = false; }
  }
  /** Whether everything here is in the account. */
  get level() { return this.standing === 'in' && same(this.on.read(), this.bond!.base); }

  /** What Google's button needs. */
  begin() { return this.on.call<{ client: string; nonce: string }>('POST', 'account/begin'); }
  /** With the token from Google. The guest's own key goes along, so their name and times move to the account. */
  async signIn(credential: string) { this.take(await this.on.call<Kept>('POST', 'account', { credential })); await this.sync(); }
  /** Saves, then leaves this browser as new. anyway: also if it could not be saved. */
  async signOut(everywhere = false, anyway = false) {
    await this.sync(); if (!this.level) await this.sync(); // one may have been under way already, with an older save
    if (this.standing === 'in' && !this.level && !anyway) throw new Error('Your latest progress could not be saved to your account.');
    await this.on.call('POST', everywhere ? 'account/out-all' : 'account/out'); this.clear();
  }
  /** Deletes the account and everything in it, and the progress here. */
  async remove() { await this.on.call('DELETE', 'account'); this.clear(); }
  private clear() { this.tie(null); this.standing = 'out'; this.saved = true; this.on.write(NEW_SAVE); this.on.adopt(null, false); this.on.changed(); }
  /** The player has changed their name. */
  renamed(name: string | null) { if (this.standing === 'in' && this.bond && this.bond.name !== name) this.tie({ ...this.bond, name }); }
}

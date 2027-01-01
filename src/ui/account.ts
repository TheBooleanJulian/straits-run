/** The Account dialog: Google's button, or who is signed in and the ways out. Nothing of Google's is loaded until someone opens it to sign in. */
import type { Account } from '../online/account.ts';
import { myName, shownName } from '../online/player.ts';
import { askName, why } from './online.ts';

interface Google { accounts: { id: { initialize(o: { client_id: string; nonce: string; callback(r: { credential: string }): void }): void; renderButton(at: HTMLElement, o: Record<string, string>): void } } }
const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T, SCRIPT = 'https://accounts.google.com/gsi/client';
let script: Promise<Google> | null = null;
const google = () => script ??= new Promise<Google>((done, no) => { const s = document.createElement('script'); s.src = SCRIPT; s.async = true; s.onload = () => done((window as unknown as { google: Google }).google); s.onerror = () => { script = null; s.remove(); no(new Error('Google could not be reached. Check your connection, or whether something in this browser blocks it.')); }; document.head.append(s); });
/** Buttons that ask once more before they do it. */
const SURE = { 'account-all': ['Sign out everywhere', 'Sign out on every device?'], 'account-delete': ['Delete account', 'Delete your account, progress and times for good?'] } as const;

export class AccountScreen {
  private account: Account; private dialog = $<HTMLDialogElement>('account'); private note = $('account-note'); private asked = 0; private force = false;
  constructor(account: Account, closed: () => void) {
    this.account = account; $('menu-account').onclick = () => this.open(); $('account-close').onclick = () => this.dialog.close(); this.dialog.addEventListener('close', () => { this.asked++; $('account-google').replaceChildren(); closed(); });
    $('account-name').onclick = () => void askName(true).then(() => this.show());
    $('account-out').onclick = () => void this.run(async () => { const anyway = this.force; this.force = false; try { await account.signOut(false, anyway); } catch (e) { if (!account.level && !anyway) { this.force = true; $('account-out').textContent = 'Sign out and lose it'; } throw e; } }, 'Signed out. This browser starts afresh.');
    this.twice('account-all', () => account.signOut(true), 'Signed out on every device.'); this.twice('account-delete', () => account.remove(), 'Your account and everything in it are gone.');
  }
  private twice(id: keyof typeof SURE, go: () => Promise<unknown>, done: string) { const b = $(id); b.onclick = () => { if (b.dataset.sure !== 'yes') { this.calm(); b.dataset.sure = 'yes'; b.textContent = SURE[id][1]; return; } void this.run(go, done); }; }
  private calm() { this.force = false; $('account-out').textContent = 'Sign out'; for (const id of Object.keys(SURE) as (keyof typeof SURE)[]) { const b = $(id); delete b.dataset.sure; b.textContent = SURE[id][0]; } }
  private async run(go: () => Promise<unknown>, done: string) {
    const all = [...this.dialog.querySelectorAll('button')]; for (const b of all) b.disabled = true; this.note.textContent = '';
    try { await go(); this.calm(); this.show(); this.note.textContent = done; void this.offer(); } catch (e) { this.note.textContent = why(e); } finally { for (const b of all) b.disabled = false; }
  }
  open() { this.calm(); this.note.textContent = ''; this.show(); this.dialog.showModal(); void this.offer(); }
  /** Puts on the page how things stand. */
  show() {
    const { standing, saved } = this.account, inside = standing === 'in', name = myName(), menu = $('menu-account'); menu.hidden = standing === 'closed'; $('menu-account-word').textContent = inside ? 'Account' : 'Sign in';
    $('account-title').textContent = inside ? 'Your account' : 'Sign in'; $('account-in').hidden = !inside; $('account-not').hidden = inside; $('account-lapsed').hidden = standing !== 'lapsed'; $('account-new').hidden = standing === 'lapsed'; $('account-out').hidden = !inside && standing !== 'lapsed'; $('account-all').hidden = $('account-delete').hidden = !inside;
    $('account-who').textContent = shownName(); $('account-name').textContent = name ? 'Change name' : 'Choose a name'; $('account-state').textContent = saved ? 'Your progress is saved to your account as you play.' : 'Your account cannot be reached just now. Your progress is kept in this browser and saved later.';
    $('stats-note').textContent = inside ? 'Saved to your account. Nothing here goes to the leaderboards.' : 'Kept in this browser only. Nothing here goes to the leaderboards.';
  }
  /** Google's own button, for whoever is not signed in. */
  private async offer() {
    const mine = ++this.asked, slot = $('account-google'); slot.replaceChildren(); if (this.account.standing === 'in' || this.account.standing === 'closed') return; const before = this.note.textContent;
    try {
      const [{ client, nonce }, g] = await Promise.all([this.account.begin(), google()]); if (mine !== this.asked || !this.dialog.open) return;
      g.accounts.id.initialize({ client_id: client, nonce, callback: r => void this.run(() => this.account.signIn(r.credential), 'Signed in.') });
      g.accounts.id.renderButton(slot, { type: 'standard', theme: 'filled_black', size: 'large', text: 'signin_with', shape: 'rectangular' });
    } catch (e) { if (mine === this.asked) this.note.textContent = [before, why(e)].filter(Boolean).join(' '); }
  }
}

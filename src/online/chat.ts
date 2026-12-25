import type { Link, Other } from './link.ts';
import { SAY_MAX } from '../../shared/online.ts';
const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
/** The chat and the list of who is online. Lines come from other players, so they are only ever put on the page as plain text. */
export class Social {
  private muted = new Set<number>(); private link: Link; private quiet: ReturnType<typeof setTimeout> | undefined; private hide = false;
  private on: { go(o: Other): void; back(): void; where(o: Other): string; stop(): void; name(): void; me(): string };
  constructor(link: Link, on: Social['on']) {
    this.link = link; this.on = on; const field = $<HTMLInputElement>('chat-field'); field.maxLength = SAY_MAX;
    link.onSaid = (from, text) => { if (from && this.muted.has(from.id)) return; this.line(from ? from.name : 'You', text, from ? '' : 'mine'); };
    link.onUnsaid = why => this.line('', why === 'fast' ? 'Slow down a little: that line was not sent.' : 'That line was not sent. Links, numbers to call and rude words are not passed on.', 'note');
    $('chat-form').onsubmit = e => { e.preventDefault(); const text = field.value.trim(); field.value = ''; if (text) link.chat(text); this.close(); };
    field.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Escape') { e.preventDefault(); this.close(); } }); field.addEventListener('blur', () => { if (!field.value) $('chat-form').hidden = true; });
    $('chat-open').onclick = $('chat-log').onclick = () => this.open(); $('online').onclick = () => this.list(); $('who-name').onclick = () => { $<HTMLDialogElement>('who').close(); on.name(); }; $('who-close').onclick = () => $<HTMLDialogElement>('who').close(); $<HTMLDialogElement>('who').addEventListener('close', () => on.back());
    $('who-chat').onclick = () => { this.hide = !this.hide; $('chat').classList.toggle('off', this.hide); $('who-chat').textContent = this.hide ? 'Show chat' : 'Hide chat'; };
  }
  isMuted(id: number) { return this.muted.has(id); }
  get typing() { return !$('chat-form').hidden && document.activeElement === $('chat-field'); }
  /** Opens the box to type in. The car is let go of, as the keys now write. */
  open() { if (this.link.state !== 'on' || this.hide) return; this.on.stop(); $('chat-form').hidden = false; $('chat').classList.add('awake'); $('chat-field').focus(); }
  private close() { $('chat-form').hidden = true; $('chat-field').blur(); this.on.back(); this.rest(); }
  private rest() { clearTimeout(this.quiet); this.quiet = setTimeout(() => $('chat').classList.remove('awake'), 9000); }
  line(who: string, text: string, kind = '') {
    const li = document.createElement('li'); if (kind) li.className = kind; if (who) { const b = document.createElement('b'); b.textContent = `${who}: `; li.append(b); } li.append(text); const log = $('chat-log'); log.append(li); while (log.children.length > 40) log.firstChild!.remove(); log.scrollTop = log.scrollHeight; $('chat').classList.add('awake'); this.rest();
  }
  /** Called when the connection changes: the chat shows only while online, and starts empty. */
  sync() { const on = this.link.state === 'on'; $('chat').hidden = !on; if (this.link.state === 'off') { $('chat-log').replaceChildren(); this.muted.clear(); } if ($<HTMLDialogElement>('who').open) this.fill(); }
  list() { if (this.link.state === 'old') return location.reload(); if (this.link.state === 'off') return; const d = $<HTMLDialogElement>('who'); if (d.open) return d.close(); this.on.stop(); this.fill(); d.showModal(); }
  private fill() {
    const all = [...this.link.others.values()].sort((a, b) => a.name.localeCompare(b.name)); $('who-note').textContent = `You are ${this.on.me()}. ${this.link.state !== 'on' ? 'Not connected just now: you can drive on, and the game keeps trying.' : all.length ? 'Mute also lets you drive through someone.' : 'Nobody else is here yet.'}`; $('who-name').textContent = this.on.me().startsWith('Guest ') ? 'Choose a name' : 'Change my name';
    $('who-list').replaceChildren(...all.map(o => { const li = document.createElement('li'), name = document.createElement('b'), about = document.createElement('small'), go = document.createElement('button'), mute = document.createElement('button'); name.textContent = o.name; about.textContent = this.on.where(o); go.textContent = 'Go to'; go.disabled = !Number.isFinite(o.x); go.onclick = () => { $<HTMLDialogElement>('who').close(); this.on.go(o); };
      const label = () => { mute.textContent = this.muted.has(o.id) ? 'Unmute' : 'Mute'; }; label(); mute.onclick = () => { if (!this.muted.delete(o.id)) this.muted.add(o.id); label(); }; li.append(name, about, go, mute); return li; }));
  }
}

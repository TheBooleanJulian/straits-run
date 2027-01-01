import type { Link } from './link.ts';
import { ROOM_MOST, type Room, type Skies } from '../../shared/online.ts';
import { shownName } from './player.ts';
import { COURSES } from '../game/routes.ts';
import { clockText } from '../game/race.ts';
const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T, nameOf = (id: string) => COURSES.find(c => c.id === id)?.name ?? id;
const el = (tag: string, text = '', cls = '') => { const e = document.createElement(tag); e.textContent = text; e.className = cls; return e; };
/** Versus: the public rooms, the one the player is in, and its race. The list comes from the server; this only asks. */
export class Lobby {
  private link: Link; private dialog = $<HTMLDialogElement>('lobby'); private pick = $<HTMLSelectElement>('lobby-course');
  constructor(link: Link, on: { stop(): void; back(): void; skies(): Skies; tell(s: Skies): string }) {
    this.link = link; this.pick.append(...COURSES.map(c => new Option(c.name, c.id)));
    $('lobby-open').onclick = () => link.ask({ t: 'open', course: this.pick.value, skies: on.skies() }); $('lobby-go').onclick = () => link.ask({ t: 'go' }); $('lobby-exit').onclick = () => link.ask({ t: 'exit' }); $('lobby-close').onclick = () => this.dialog.close();
    this.dialog.addEventListener('close', () => on.back()); this.stop = on.stop; this.tell = on.tell;
  }
  private stop: () => void; private tell: (s: Skies) => string;
  /** The room the player is in, if any. */
  get mine(): Room | null { return this.link.rooms.find(r => r.in.includes(this.link.me)) ?? null; }
  open() { if (this.link.state === 'off' || document.querySelector('dialog[open]')) return; this.stop(); this.fill(); this.dialog.showModal(); }
  close() { if (this.dialog.open) this.dialog.close(); }
  private who(id: number) { return id === this.link.me ? 'You' : this.link.others.get(id)?.name ?? 'Someone'; }
  /** Called whenever the rooms or the players change. */
  fill() {
    const on = this.link.state === 'on', mine = on ? this.mine : null, others = this.link.rooms.filter(r => r !== mine); $('lobby-note').textContent = !on ? this.link.state === 'joining' ? 'Connecting…' : this.link.state === 'old' ? 'A new version of the game is out. Reload the page to race others.' : 'Not connected just now. The game keeps trying.' : mine ? '' : others.length ? 'Join a room, or open your own.' : 'No rooms yet. Open one, and others online can join you.';
    $('lobby-mine').hidden = !mine; $('lobby-new').hidden = !on || !!mine; $('lobby-exit').hidden = !mine; const go = $<HTMLButtonElement>('lobby-go'); go.hidden = !mine || mine.host !== this.link.me || mine.racing; go.disabled = !mine || mine.in.length < 2;
    if (mine) { $('lobby-title2').textContent = nameOf(mine.course); $('lobby-sky').textContent = mine.skies ? this.tell(mine.skies) : ''; $('lobby-state').textContent = mine.racing ? 'A race is on. You are in the next one.' : mine.in.length < 2 ? 'Waiting for someone to join.' : mine.host === this.link.me ? 'Ready when you are.' : `Waiting for ${this.who(mine.host)} to start.`;
      $('lobby-in').replaceChildren(...mine.in.map(id => { const li = el('li', '', id === this.link.me ? 'you' : ''); li.append(el('span', id === this.link.me ? `${shownName()} (you)` : this.who(id)), el('small', id === mine.host ? 'Host' : '')); return li; }));
      $('lobby-last').replaceChildren(...(mine.last.length ? [el('b', 'Last race')] : []), ...mine.last.map(([name, ms], k) => { const p = el('p'); p.append(el('span', `${k + 1}. ${name}`), el('small', ms === null ? 'Did not finish' : clockText(ms / 1000))); return p; })); }
    $('lobby-list').replaceChildren(...(on ? others : []).map(r => { const li = el('li'), b = el('button', 'Join') as HTMLButtonElement, full = r.in.length >= ROOM_MOST; b.disabled = !!mine || full; if (full) b.textContent = 'Full'; b.onclick = () => this.link.ask({ t: 'enter', room: r.id }); li.append(el('b', nameOf(r.course)), el('small', `${this.who(r.host)}'s room, ${r.in.length} of ${ROOM_MOST}${r.racing ? ', racing now' : ''}`), b); return li; }));
  }
}

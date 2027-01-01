import type { Link } from './link.ts';
import { cleanRoomCode, ROOM_MOST, roomLink, type Room, type Skies } from '../../shared/online.ts';
import { shownName } from './player.ts';
import { COURSES } from '../game/routes.ts';
import { BUSY_NAMES } from '../game/density.ts';
import { clockText } from '../game/race.ts';
import { rideOf } from '../vehicle/garage.ts';
const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T, nameOf = (id: string) => COURSES.find(c => c.id === id)?.name ?? id;
const el = (tag: string, text = '', cls = '') => { const e = document.createElement(tag); e.textContent = text; e.className = cls; return e; };
/** Versus: the public rooms, and the one the player is in, and its race. The list comes from the server; this only asks. */
export class Lobby {
  private link: Link; private dialog = $<HTMLDialogElement>('lobby'); private pick = $<HTMLSelectElement>('lobby-course'); private route = $<HTMLSelectElement>('lobby-set-course'); private sets = ['time', 'weather', 'traffic'].map(k => $<HTMLSelectElement>(`lobby-set-${k}`));
  /** The invite code to enter by once connected, whether the server has been asked, and what it said if that failed. */ private want: string | null = null; private asked = false; private refused = '';
  constructor(link: Link, on: { stop(): void; back(): void; skies(): Skies; tell(s: Skies): string; vehicle(): string; /** To the garage, to choose one. */ garage(): void; /** In a race they have not finished. */ busy(): boolean; /** Goes to the world that holds the room with this code. */ reach(code: string): void; /** The host has put the player out. */ out(): void }) {
    this.link = link; this.pick.append(...COURSES.map(c => new Option(c.name, c.id)));
    $('lobby-open').onclick = () => link.ask({ t: 'open', course: this.pick.value, skies: on.skies(), ...($<HTMLInputElement>('lobby-private-new').checked && { private: true }) }); $('lobby-go').onclick = () => link.ask({ t: 'go' }); $('lobby-exit').onclick = () => link.ask({ t: 'exit' }); $('lobby-close').onclick = () => this.dialog.close();
    /* the host's choices for the room, each told to the server at once; it tells everyone */ const sets = this.sets, copy = (to: HTMLSelectElement, from: string) => to.append(...[...$<HTMLSelectElement>(from).options].map(o => new Option(o.text, o.value))); copy(sets[0], 'front-time'); copy(sets[1], 'front-weather'); sets[2].append(...Object.entries(BUSY_NAMES).map(([v, name]) => new Option(name, v)));
    for (const s of sets) s.onchange = () => link.ask({ t: 'set', skies: sets.map(q => q.value) as Skies }); this.route.append(...COURSES.map(c => new Option(c.name, c.id))); this.route.onchange = () => link.ask({ t: 'set', course: this.route.value });
    for (const k of ['private', 'closed'] as const) { const box = $<HTMLInputElement>(`lobby-${k}`); box.onchange = () => link.ask({ t: 'set', [k]: box.checked }); }
    const typed = $<HTMLInputElement>('lobby-typed'), byCode = () => { const code = cleanRoomCode(typed.value); if (!code) { this.refused = 'A code is six letters and digits.'; return this.fill(); } typed.value = ''; on.reach(code); this.invite(code); }; $('lobby-enter').onclick = byCode; typed.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); byCode(); } };
    /* the strip over the yard */ $('yard-go').onclick = () => link.ask({ t: 'go' }); $('yard-room').onclick = () => this.open(); $('yard-garage').onclick = () => on.garage();
    const lock = $<HTMLInputElement>('lobby-lock'); lock.onchange = () => link.ask({ t: 'lock', ride: lock.checked ? on.vehicle() : null });
    $('lobby-copy').onclick = () => {
      const field = $<HTMLInputElement>('lobby-link'), btn = $('lobby-copy'), text = field.value; field.select(); const done = () => { btn.textContent = 'Copied'; setTimeout(() => { btn.textContent = 'Copy link'; }, 1500); };
      if (navigator.clipboard?.writeText) void navigator.clipboard.writeText(text).then(done, () => {}); else if (document.execCommand('copy')) done();
    };
    this.dialog.addEventListener('close', () => on.back()); this.stop = on.stop; this.tell = on.tell; this.busy = on.busy; $('lobby-garage').onclick = () => { this.dialog.close(); on.garage(); };
    link.onOut = () => { this.refused = 'The host has removed you from the room.'; on.out(); this.fill(); };
    link.onShut = m => { if (m.code !== this.want) return; this.want = null; this.refused = m.why === 'full' ? `Room ${m.code} is full.` : m.why === 'closed' ? `Room ${m.code} is closed to newcomers.` : `Room ${m.code} is no longer open.`; this.fill(); };
  }
  private stop: () => void; private busy: () => boolean; private tell: (s: Skies) => string;
  /** The room the player is in, if any. */
  get mine(): Room | null { return this.link.rooms.find(r => r.in.includes(this.link.me)) ?? null; }
  open() { if (this.link.state === 'off' || document.querySelector('dialog[open]')) return; this.stop(); this.fill(); this.dialog.showModal(); }
  close() { if (this.dialog.open) this.dialog.close(); }
  /** Joins a room from an invite link or code, as soon as the shared world has been reached. */
  invite(code: string) { const clean = cleanRoomCode(code); if (!clean) return; this.want = clean; this.asked = false; this.refused = ''; this.fill(); }
  /** The host changed their vehicle: when the room is locked to it, everyone follows. */
  vehicleChanged(ride: string) { const mine = this.mine; if (this.link.state === 'on' && mine && mine.host === this.link.me && mine.lock) this.link.ask({ t: 'lock', ride }); }
  /** Whether the player may pick what to race in: not in a room locked to the host's. */
  get picks() { const r = this.mine; return !r?.lock || r.host === this.link.me; }
  private who(id: number) { return id === this.link.me ? 'You' : this.link.others.get(id)?.name ?? 'Someone'; }
  /** Called whenever the rooms or the players change. */
  fill() {
    const on = this.link.state === 'on', mine = on ? this.mine : null, others = this.link.rooms.filter(r => r !== mine);
    if (mine) { this.want = null; this.refused = ''; } if (!on) this.asked = false; else if (this.want && !this.asked) { this.asked = true; this.link.ask({ t: 'enter', code: this.want }); }
    $('lobby-note').textContent = !on ? this.link.state === 'joining' ? this.want ? `Connecting to room ${this.want}…` : 'Connecting…' : this.link.state === 'old' ? 'A new version of the game is out. Reload the page to race others.' : 'Not connected just now. The game keeps trying.' : mine ? '' : this.want ? `Joining room ${this.want}…` : this.refused ? `${this.refused} Join another, or open your own.` : others.length ? 'Join a room, or open your own.' : 'No rooms yet. Open one, and others online can join you.';
    $('lobby-mine').hidden = !mine; $('lobby-new').hidden = $('lobby-by-code').hidden = !on || !!mine; $('lobby-exit').hidden = !mine; const go = $<HTMLButtonElement>('lobby-go'); go.hidden = !mine || mine.host !== this.link.me || mine.racing; go.disabled = !mine || mine.in.length < 2;
    $('lobby-mount').hidden = false; $<HTMLButtonElement>('lobby-garage').disabled = this.busy(); $('lobby-mount-label').textContent = 'Your vehicle';
    $('lobby-close').textContent = mine?.private && !this.busy() ? 'Drive in the yard' : 'Close';
    if (mine) { const mineToo = mine.host === this.link.me, start = $<HTMLButtonElement>('yard-go'); $('yard-code').textContent = mine.code ?? ''; $('yard-state').textContent = mine.racing ? 'A race is on. You are in the next.' : mine.in.length < 2 ? 'Waiting for someone to join.' : mineToo ? 'Ready when you are.' : `Waiting for ${this.who(mine.host)} to start.`; $('yard-in').replaceChildren(...mine.in.map(id => el('li', `${this.who(id)}${id === mine.host ? ' (host)' : ''}`, id === this.link.me ? 'you' : ''))); start.hidden = !mineToo; start.disabled = mine.racing || mine.in.length < 2; $('yard-room').textContent = mineToo ? 'Room settings' : 'Room'; $('yard-garage').hidden = !this.picks; }
    if (mine) { $('lobby-title2').textContent = `${nameOf(mine.course)}, ${mine.private ? 'private room' : `room ${mine.id}`}`; $('lobby-sky').textContent = mine.skies ? this.tell(mine.skies) : ''; $('lobby-state').textContent = mine.racing ? 'A race is on. You are in the next one.' : mine.in.length < 2 ? 'Waiting for someone to join.' : mine.host === this.link.me ? 'Ready when you are.' : `Waiting for ${this.who(mine.host)} to start.`;
      const code = mine.code; $('lobby-invite').hidden = !code; $('lobby-code').textContent = code || ''; $<HTMLInputElement>('lobby-link').value = code ? roomLink(code, location.origin, location.pathname) : '';
      const locked = mine.lock ? rideOf(mine.lock) : null, host = mine.host === this.link.me;
      $('lobby-setup').hidden = !host; $('lobby-sky').hidden = host; for (const s of [this.route, ...this.sets]) s.disabled = mine.racing; this.route.value = mine.course; (mine.skies ?? ['day', 'clear', 'normal']).forEach((v, k) => { this.sets[k].value = v; });
      $('lobby-door').hidden = !host; $<HTMLInputElement>('lobby-private').checked = !!mine.private; $('lobby-closed-row').hidden = !mine.private; $<HTMLInputElement>('lobby-closed').checked = !!mine.closed;
      $('lobby-lock-row').hidden = !host; $<HTMLInputElement>('lobby-lock').checked = !!mine.lock; $('lobby-lock-note').hidden = !locked;
      $('lobby-mount').hidden = !!locked && !host;
      if (host && locked) $('lobby-mount-label').textContent = 'Your vehicle (everyone races in it)';
      if (locked) $('lobby-lock-note').textContent = host ? `Everyone races in your ${locked.name}.` : `The host chose the ${locked.name}. Everyone races in it.`;
      $('lobby-in').replaceChildren(...mine.in.map(id => { const li = el('li', '', id === this.link.me ? 'you' : ''); li.append(el('span', id === this.link.me ? `${shownName()} (you)` : this.who(id)), el('small', id === mine.host ? 'Host' : '')); if (host && mine.private && id !== this.link.me) { const b = el('button', 'Remove') as HTMLButtonElement; b.type = 'button'; b.setAttribute('aria-label', `Remove ${this.who(id)}`); b.onclick = () => this.link.ask({ t: 'kick', id }); li.append(b); } return li; }));
      $('lobby-last').replaceChildren(...(mine.last.length ? [el('b', 'Last race')] : []), ...mine.last.map(([name, ms], k) => { const p = el('p'); p.append(el('span', `${k + 1}. ${name}`), el('small', ms === null ? 'Did not finish' : clockText(ms / 1000))); return p; })); }
    $('lobby-list').replaceChildren(...(on ? others : []).map(r => { const li = el('li'), b = el('button', 'Join') as HTMLButtonElement, full = r.in.length >= ROOM_MOST; b.disabled = !!mine || full; if (full) b.textContent = 'Full'; b.onclick = () => this.link.ask({ t: 'enter', room: r.id }); li.append(el('b', nameOf(r.course)), el('small', `Room ${r.id}, ${this.who(r.host)}'s, ${r.in.length} of ${ROOM_MOST}${r.racing ? ', racing now' : ''}${r.lock ? `, ${rideOf(r.lock).name} only` : ''}`), b); return li; }));
  }
}

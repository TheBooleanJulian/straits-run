import { CLASSES, NAME_MAX, SKY_NAMES, type Entry } from '../../shared/online.ts';
import { clockText } from '../game/race.ts';
import { COURSES } from '../game/routes.ts';
import { board, forgetMe, myName, setName, shownName } from '../online/player.ts';
import { rideName } from '../vehicle/garage.ts';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
/** What to tell the player when a call to the server failed. */
export const why = (e: unknown) => e instanceof Error && !(e instanceof TypeError) && e.name !== 'TimeoutError' ? e.message : 'The server could not be reached. Try again in a moment.';

/** Puts the player's name, or guest number, on the main menu and in versus. Called at the start and whenever it changes. */
export function showName() { const has = !!myName(); for (const id of ['menu-name', 'lobby-name']) $(id).textContent = shownName(); $('menu-rename-word').textContent = has ? 'Change' : 'Choose a name'; $('lobby-rename').textContent = has ? 'Change name' : 'Choose a name'; }

/** Asks for a name if there is none yet. Resolves with the name, or null if the player would rather not. change: ask even if there is one. */
export function askName(change = false): Promise<string | null> {
  const had = myName(); if (had && !change) return Promise.resolve(had); const d = $<HTMLDialogElement>('name'), field = $<HTMLInputElement>('name-field'), note = $('name-note'), go = $<HTMLButtonElement>('name-save'); field.maxLength = NAME_MAX; field.value = had ?? ''; note.textContent = ''; $('name-title').textContent = had ? 'Change your name' : 'Choose a name';
  return new Promise(done => { let got: string | null = had; $('name-form').onsubmit = e => { e.preventDefault(); go.disabled = true; note.textContent = ''; void setName(field.value).then(() => { got = myName(); d.close(); }, err => { note.textContent = why(err); field.focus(); }).finally(() => { go.disabled = false; }); }; $('name-cancel').onclick = () => d.close(); d.addEventListener('close', () => done(got), { once: true }); d.showModal(); field.focus(); });
}

/** The leaderboards: a race to pick, its best times, and the player's own place. */
export class Boards {
  private asked = 0; private dialog = $<HTMLDialogElement>('boards'); private pick = $<HTMLSelectElement>('boards-course'); private kind = $<HTMLSelectElement>('boards-class');
  constructor(closed: () => void) {
    this.pick.append(...COURSES.map(c => new Option(c.name, c.id))); this.pick.onchange = this.kind.onchange = () => void this.load(); this.kind.append(new Option('All vehicles', ''), ...Object.entries(CLASSES).map(([id, name]) => new Option(name, id))); $('boards-close').onclick = () => this.dialog.close(); this.dialog.addEventListener('close', closed);
    $('boards-name').onclick = () => void askName(true).then(() => this.load());
    const wipe = $('boards-forget'); wipe.onclick = () => { if (wipe.dataset.sure !== 'yes') { wipe.dataset.sure = 'yes'; wipe.textContent = 'Delete my name and all my times?'; return; } this.calm(); void forgetMe().then(() => this.load(), e => { $('boards-note').textContent = why(e); }); };
  }
  private calm() { const w = $('boards-forget'); delete w.dataset.sure; w.textContent = 'Delete my times'; }
  open(course?: string) { if (course) this.pick.value = course; this.calm(); this.dialog.showModal(); void this.load(); }
  private async load() {
    const mine = ++this.asked, note = $('boards-note'), list = $('boards-list'), name = myName(); $('boards-forget').hidden = !name; $('boards-name').textContent = name ? 'Change my name' : 'Choose a name'; note.textContent = 'Loading…';
    try {
      const b = await board(this.pick.value, this.kind.value); if (mine !== this.asked) return; const sky = (e: Entry) => { const s = document.createElement('abbr'); s.textContent = e.sky ?? '–'; s.title = e.sky ? SKY_NAMES[e.sky] : 'Weather not recorded'; s.setAttribute('aria-label', s.title); if (e.sky) s.className = `sky-${e.sky}`; return s; }, row = (e: Entry) => { const li = document.createElement('li'); if (e.you) li.className = 'you'; const cell = (tag: string, text: string) => Object.assign(document.createElement(tag), { textContent: text }); li.append(cell('b', String(e.place)), cell('span', e.name), cell('i', rideName(e.ride)), sky(e), cell('small', clockText(e.ms / 1000))); return li; };
      list.replaceChildren(...b.top.map(row), ...(b.you && !b.top.some(e => e.you) ? [row(b.you)] : [])); note.textContent = !b.total ? 'No times yet. Yours could be the first.' : name ? (b.you ? '' : 'You have no time on this race yet.') : 'Choose a name to post your times.';
    } catch (e) { if (mine === this.asked) { list.replaceChildren(); note.textContent = why(e); } }
  }
}

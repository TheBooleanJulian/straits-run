import { ACHIEVEMENTS, EMPTY, clean, crash, drive, finish, type Achievement, type Change, type Stats } from '../game/stats.ts';
import { COURSES } from '../game/routes.ts';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T, KEY = 'straits-run.stats.v1', SAVE_EVERY = 10_000;
const el = (tag: string, text = '', cls = '') => { const e = document.createElement(tag); e.textContent = text; e.className = cls; return e; };

/** Keeps the stats in this browser (and online/account.ts in the player's account), shows them in the Stats dialog, and announces each new achievement. Saving is batched while driving. */
export class Tally {
  private s: Stats; private saved = performance.now(); private toastTimer = 0;
  constructor(closed?: () => void) {
    try { this.s = clean(JSON.parse(localStorage.getItem(KEY) ?? 'null')); } catch { this.s = { ...EMPTY }; }
    $('stats-close').onclick = () => $<HTMLDialogElement>('stats').close();
    const wipe = $('stats-reset'); wipe.onclick = () => { if (wipe.dataset.sure !== 'yes') { wipe.dataset.sure = 'yes'; wipe.textContent = 'Delete my stats and achievements?'; return; } this.s = { ...EMPTY }; this.write(); this.calm(); this.render(); };
    $<HTMLDialogElement>('stats').addEventListener('close', () => { this.calm(); this.write(); closed?.(); });
    addEventListener('pagehide', () => this.write());
  }
  get stats(): Stats { return this.s; }
  /** Goes on from other stats: those of the account of whoever has signed in. */
  put(s: Stats) { this.s = s; this.write(); if ($<HTMLDialogElement>('stats').open) this.render(); }
  open() { this.calm(); this.render(); $<HTMLDialogElement>('stats').showModal(); }
  /** Each physics step while driving. Saved every few seconds, not every step. */
  drive(metres: number, seconds: number, kmh: number) { this.keep(drive(this.s, metres, seconds, kmh)); if (performance.now() - this.saved > SAVE_EVERY) this.write(); }
  finished(place: number, course: string, versus: boolean) { this.keep(finish(this.s, place, course, versus)); this.write(); }
  crashed() { this.keep(crash(this.s)); this.write(); }
  private keep(r: Change) { this.s = r.stats; if (r.won.length) this.announce(r.won); }
  private write() { this.saved = performance.now(); try { localStorage.setItem(KEY, JSON.stringify(this.s)); } catch { /* not essential */ } }
  private calm() { const w = $('stats-reset'); delete w.dataset.sure; w.textContent = 'Reset my stats'; }
  private announce(won: Achievement[]) {
    const t = $('ach-toast'); t.replaceChildren(...won.map(a => el('span', `Achievement: ${a.name}. ${a.about}`))); t.hidden = false;
    clearTimeout(this.toastTimer); this.toastTimer = window.setTimeout(() => { t.hidden = true; }, 4500);
  }
  private render() {
    const s = this.s, km = (s.metres / 1000).toFixed(1), h = Math.floor(s.seconds / 3600), min = Math.floor((s.seconds % 3600) / 60);
    const rows: [string, string][] = [['Distance driven', `${km} km`], ['Time at the wheel', h ? `${h} h ${min} min` : `${min} min`], ['Top speed', `${Math.round(s.topKmh)} km/h`], ['Crashes (airbags fired)', String(s.crashes)], ['Races finished', String(s.races)], ['Races won', String(s.wins)], ['Top three finishes', String(s.podiums)], ['Versus races won', String(s.versusWins)], ['Routes finished', `${s.courses.length} of ${COURSES.length}`]];
    $('stats-rows').replaceChildren(...rows.flatMap(([k, v]) => [el('dt', k), el('dd', v)]));
    const got = ACHIEVEMENTS.filter(a => s.unlocked.includes(a.id)).length;
    $('stats-count').textContent = `${got} of ${ACHIEVEMENTS.length}`;
    $('stats-achievements').replaceChildren(...ACHIEVEMENTS.map(a => { const li = el('li', '', s.unlocked.includes(a.id) ? 'got' : 'todo'); li.append(el('b', a.name), el('small', a.about)); return li; }));
  }
}

import { clockText, type Race, type Standing } from '../game/race.ts';
import type { Course } from '../game/routes.ts';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T, KEY = 'straits-run.best.v1';
const el = (tag: string, text = '', cls = '') => { const e = document.createElement(tag); e.textContent = text; e.className = cls; return e; };
function bests(): Record<string, number> { try { const b = JSON.parse(localStorage.getItem(KEY) ?? '{}'); return b && typeof b === 'object' ? b : {}; } catch { return {}; } }
const best = (id: string): number | null => { const t = bests()[id]; return typeof t === 'number' && t > 0 ? t : null; };
/** Saves the time if it beats the old one. */
export function record(id: string, time: number): boolean { const old = best(id); if (old !== null && old <= time) return false; try { localStorage.setItem(KEY, JSON.stringify({ ...bests(), [id]: time })); } catch { /* not essential */ } return true; }

export function listCourses(courses: Course[], length: (c: Course) => number, pick: (c: Course) => void) {
  $('courses').replaceChildren(...courses.map(c => { const b = el('button', '', 'course'), t = best(c.id); b.append(el('b', c.name), el('span', c.about), el('small', `${(length(c) / 1000).toFixed(1)} km${t ? ` · best ${clockText(t)}` : ''}`)); b.onclick = () => pick(c); return b; }));
}
const away = (m: number) => m > 950 ? `${(m / 1000).toFixed(1)} km` : `${Math.max(0, Math.round(m / 10) * 10)} m`;
/** The race panel, the countdown and the overtaking banner. */
export class RaceHud {
  private shown = ''; private big = '';
  show(on: boolean) { $('race').hidden = !on; if (!on) this.banner(''); this.shown = ''; }
  private banner(text: string, cls = '') { const k = text + cls; if (k === this.big) return; this.big = k; const b = $('banner'); b.textContent = text; b.className = `hud ${cls}`; b.hidden = !text; }
  update(r: Race) {
    const n = r.next, all = r.standings, rows = all.map(s => `${s.name}|${s.you ? '' : this.gap(s, r)}`).join(), key = `${r.position}${rows}${n.text}${away(n.left)}${r.lost > 1}`; $('race-time').textContent = clockText(r.clock);
    this.banner(!r.started ? String(Math.ceil(-r.clock)) : r.clock < 0.9 ? 'Go' : r.overtook && r.clock - r.overtook < 1.4 ? 'Overtake' : '', !r.started || r.clock < 0.9 ? 'count' : 'pass');
    if (key === this.shown) return; this.shown = key; $('race-place').textContent = String(r.position); $('race-of').textContent = `/${all.length}`;
    $('race-next').textContent = r.lost > 1 ? 'Off the route. Go back to the road to rejoin.' : `${n.text}, ${away(n.left)}`; $('race-next').classList.toggle('lost', r.lost > 1);
    $('race-list').replaceChildren(...all.map((s, i) => { const li = el('li', '', s.you ? 'you' : ''); li.append(el('b', String(i + 1)), el('span', s.name), el('small', s.you ? '' : this.gap(s, r))); return li; }));
  }
  private gap(s: Standing, r: Race) { const m = Math.round((s.d - r.d) / 5) * 5; return s.time !== null ? 'finished' : `${m >= 0 ? '+' : '−'}${Math.abs(m)} m`; }
  results(r: Race, fresh: boolean) {
    const place = r.position; $('result-title').textContent = place === 1 ? 'You won' : `You finished ${place}${['', 'st', 'nd', 'rd'][place] ?? 'th'}`; $('result-note').textContent = `${r.course.name}: ${clockText(r.finish!)}${fresh ? '. New best time.' : ''}`;
    $('result-list').replaceChildren(...r.standings.map((s, i) => { const li = el('li', '', s.you ? 'you' : ''); li.append(el('b', String(i + 1)), el('span', s.name), el('small', s.time !== null ? clockText(s.time) : `${away(r.route.length - s.d)} to go`)); return li; }));
  }
}

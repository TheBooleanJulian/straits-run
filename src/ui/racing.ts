import type { RaceLog } from '../game/race-card.ts';
import { Polaroid } from './race-card.ts';
import { clockText, type Race, type Standing } from '../game/race.ts';
import type { Layout } from '../game/layout.ts';
import type { Course } from '../game/routes.ts';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T, KEY = 'straits-run.best.v1';
const el = (tag: string, text = '', cls = '') => { const e = document.createElement(tag); e.textContent = text; e.className = cls; return e; };
export function bests(): Record<string, number> { try { const b = JSON.parse(localStorage.getItem(KEY) ?? '{}'); return b && typeof b === 'object' ? b : {}; } catch { return {}; } }
/** Puts other best times in the place of these. */
export function putBests(b: Record<string, number>) { try { localStorage.setItem(KEY, JSON.stringify(b)); } catch { /* not essential */ } }
const best = (id: string): number | null => { const t = bests()[id]; return typeof t === 'number' && t > 0 ? t : null; };
/** Saves the time if it beats the old one. */
export function record(id: string, time: number): boolean { const old = best(id); if (old !== null && old <= time) return false; try { localStorage.setItem(KEY, JSON.stringify({ ...bests(), [id]: time })); } catch { /* not essential */ } return true; }

const NS = 'http://www.w3.org/2000/svg';
const svg = (tag: string, at: Record<string, string | number> = {}) => { const e = document.createElementNS(NS, tag); for (const k in at) e.setAttribute(k, String(at[k])); return e; };
/** Once per page: every expressway as a shape the pictures can reuse. */
function roadsOnce(roads: string) { if (document.getElementById('route-roads')) return; const s = svg('svg', { width: 0, height: 0, 'aria-hidden': 'true' }); s.style.position = 'absolute'; const defs = svg('defs'); defs.append(svg('path', { id: 'route-roads', d: roads })); s.append(defs); document.body.append(s); }
/** A picture of a route: the expressways round it in grey, the route in cyan from a ring at the start to a flag at the finish, a dot where
 * it changes road, and a small map of the island in the corner showing where it is. */
function picture(l: Layout, island: [number, number, number, number]): SVGSVGElement {
  const [x, y, w, h] = l.view, out = svg('svg', { viewBox: l.view.join(' '), class: 'layout', 'aria-hidden': 'true' }) as SVGSVGElement, u = w / 160; // u: one picture pixel in map metres
  out.append(svg('use', { href: '#route-roads', class: 'roads' }), svg('path', { d: l.path, class: 'line' }));
  for (const [a, b] of l.turns) out.append(svg('circle', { cx: a, cy: b, r: 2.2 * u, class: 'turn' }));
  out.append(svg('circle', { cx: l.start[0], cy: l.start[1], r: 4.5 * u, class: 'start', 'stroke-width': 2.5 * u }));
  const [fx, fy] = l.finish, flag = svg('g', { class: 'finish' }); flag.append(svg('path', { d: `M${fx} ${fy}v${-14 * u}`, 'stroke-width': 1.6 * u }), svg('path', { d: `M${fx} ${fy - 14 * u}h${9 * u}l${-2 * u} ${3 * u}l${2 * u} ${3 * u}h${-9 * u}z` })); out.append(flag);
  const mini = svg('svg', { x: x + w * 0.74, y: y + h * 0.66, width: w * 0.24, height: h * 0.31, viewBox: island.join(' ') }); mini.append(svg('rect', { x: island[0], y: island[1], width: island[2], height: island[3], class: 'inset' }), svg('use', { href: '#route-roads', class: 'roads' }), svg('rect', { x, y, width: w, height: h, class: 'here' })); out.append(mini);
  return out;
}
export function listCourses(courses: Course[], length: (c: Course) => number, pick: (c: Course) => void, layout?: { roads: string; island: [number, number, number, number]; of: (c: Course) => Layout }) {
  if (layout) roadsOnce(layout.roads);
  $('courses').replaceChildren(...courses.map(c => { const b = el('button', '', 'course'), t = best(c.id); if (layout) { b.classList.add('drawn'); b.append(picture(layout.of(c), layout.island)); } b.append(el('b', c.name), el('span', c.about), el('small', `${(length(c) / 1000).toFixed(1)} km${t ? ` · best ${clockText(t)}` : ''}`)); b.onclick = () => pick(c); return b; }));
}
/** Between two racers, as metres and seconds: "42 m, 1.3 s". */
export const between = (m: number, s: number | null) => `${Math.abs(m) >= 950 ? `${(Math.abs(m) / 1000).toFixed(1)} km` : `${Math.abs(m) >= 100 ? Math.round(Math.abs(m) / 5) * 5 : Math.round(Math.abs(m))} m`}${s === null ? '' : `, ${s < 99.95 ? s.toFixed(1) : Math.round(s)} s`}`;
const away = (m: number) => m > 950 ? `${(m / 1000).toFixed(1)} km` : `${Math.max(0, Math.round(m / 10) * 10)} m`;
/** The race panel, the countdown and the overtaking banner. */
export class RaceHud {
  private shown = ''; private big = ''; private polaroid = new Polaroid(); /** The time just driven is the player's best. */ private fresh = false;
  show(on: boolean) { $('race').hidden = !on; if (!on) this.banner(''); this.shown = ''; }
  private banner(text: string, cls = '') { const k = text + cls; if (k === this.big) return; this.big = k; const b = $('banner'); b.textContent = text; b.className = `hud ${cls}`; b.hidden = !text; }
  update(r: Race, n: { text: string; left: number } = r.next) {
    const all = r.standings, rows = all.map(s => `${s.name}|${s.you ? '' : this.gap(s, r)}`).join(), key = `${r.position}${rows}${n.text}${away(n.left)}${r.lost > 1}`; $('race-time').textContent = clockText(r.clock);
    this.banner(!r.started ? String(Math.ceil(-r.clock)) : r.clock < 0.9 ? 'Go' : r.overtook && r.clock - r.overtook < 1.4 ? 'Overtake' : '', !r.started || r.clock < 0.9 ? 'count' : 'pass');
    if (key === this.shown) return; this.shown = key; $('race-place').textContent = String(r.position); $('race-of').textContent = `/${all.length}`;
    $('race-next').textContent = r.lost > 1 ? 'Off the route. Get back on it anywhere to rejoin.' : `${n.text}, ${away(n.left)}`; $('race-next').classList.toggle('lost', r.lost > 1);
    // Who is just ahead and just behind: on a phone there is room for these two only.
    const me = all.findIndex(s => s.you), row = (id: string, s: Standing | undefined, mark: string) => { const e = $(id); e.hidden = !s; if (s) e.replaceChildren(el('i', mark), el('span', s.name), el('small', s.time !== null ? 'finished' : between(s.d - r.d, s.gap))); }; row('race-ahead', all[me - 1], '▲'); row('race-behind', all[me + 1], '▼');
    $('race-list').replaceChildren(...all.map((s, i) => { const li = el('li', '', s.you ? 'you' : ''); li.append(el('b', String(i + 1)), el('span', s.name), el('small', s.you ? '' : this.gap(s, r))); return li; }));
  }
  private gap(s: Standing, r: Race) { return s.time !== null ? 'finished' : `${s.d >= r.d ? '+' : '−'}${between(s.d - r.d, s.gap)}`; }
  /** The card at the end. fresh: a new best time; left out when only the others have moved on. */
  results(r: Race, log: RaceLog, points: number, vehicle: string, fresh = this.fresh) {
    this.fresh = fresh; const place = r.position, first = r.standings[0].time, far = (m: number) => m >= 950 ? `${(m / 1000).toFixed(1)} km` : `${Math.round(m)} m`; $('result-title').textContent = place === 1 ? 'You won' : `You finished ${place}${['', 'st', 'nd', 'rd'][place] ?? 'th'}`; $('result-time').textContent = clockText(r.official ?? r.finish!); $('result-note').textContent = `${r.course.name}, ${vehicle}${fresh ? '. New best time.' : ''}`;
    $('result-points').textContent = log.scored(points).toLocaleString('en-SG'); $('result-top').textContent = `${Math.round(log.top * 3.6)} km/h`; $('result-clean').textContent = far(log.clean); $('result-marks').textContent = `${log.hits ? `${log.hits} ${log.hits === 1 ? 'hit' : 'hits'}` : 'No hits'}, ${log.off >= 1 ? `${far(log.off)} off the road` : 'never off the road'}`; this.polaroid.show(log.shots);
    $('result-list').replaceChildren(...r.standings.map((s, i) => { const li = el('li', '', s.you ? 'you' : ''); li.append(el('b', String(i + 1)), el('span', s.name), el('small', s.time !== null ? `${i && first !== null ? `+${(s.time - first).toFixed(2)}  ` : ''}${clockText(s.time)}` : `${away(r.route.length - s.d)} to go`)); return li; }));
  }
}

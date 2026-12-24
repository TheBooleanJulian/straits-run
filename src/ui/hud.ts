import type { Cue } from '../game/forks.ts';

/** The driving display: road and next exit at the top, rev counter and speed bottom right. */
const NS = 'http://www.w3.org/2000/svg', R = 92, FROM = 200, SWEEP = 220; // degrees, clockwise from the right, starting bottom left
const $ = <T extends Element = HTMLElement>(id: string) => document.getElementById(id) as unknown as T;
const spot = (deg: number, r: number) => { const a = ((180 - FROM + deg) * Math.PI) / 180; return [110 - Math.cos(a) * r, 112 - Math.sin(a) * r]; };
const arc = (a: number, b: number, r: number) => { const [x, y] = spot(a, r), [u, v] = spot(b, r); return `M${x} ${y}A${r} ${r} 0 ${b - a > 180 ? 1 : 0} 1 ${u} ${v}`; };

export class Hud {
  private live: SVGPathElement; private length: number; private top: number; private shown = '';
  constructor(redline: number) {
    const g = $<SVGSVGElement>('tach'), add = (tag: string, at: Record<string, string | number>, text = '') => { const e = document.createElementNS(NS, tag); for (const k in at) e.setAttribute(k, String(at[k])); e.textContent = text; g.append(e); return e; };
    this.top = Math.ceil(redline / 1000 + 0.5) * 1000; const deg = (rpm: number) => (rpm / this.top) * SWEEP;
    add('path', { d: arc(0, SWEEP, R), class: 'track' }); add('path', { d: arc(deg(redline * 0.93), SWEEP, R), class: 'red' });
    this.live = add('path', { d: arc(0, SWEEP, R), class: 'live' }) as SVGPathElement; this.length = (R * Math.PI * SWEEP) / 180; this.live.style.strokeDasharray = `0 ${this.length + 9}`;
    for (let k = 0; k <= this.top / 1000; k++) { const a = deg(k * 1000), [x, y] = spot(a, R - 8), [u, v] = spot(a, R + 4), [p, q] = spot(a, R - 21), hot = k * 1000 > redline * 0.93; add('line', { x1: x, y1: y, x2: u, y2: v, class: hot ? 'tick hot' : 'tick' }); add('text', { x: p, y: q + 5, class: hot ? 'hot' : '' }, String(k)); }
    add('text', { x: 110, y: 66, class: 'unit' }, '×1000 rpm');
  }
  update(speed: number, gear: number, rpm: number, redline: number) {
    $('speed').textContent = String(Math.round(speed * 3.6)); $('gear').textContent = gear < 0 ? 'R' : String(gear);
    this.live.style.strokeDasharray = `${(Math.min(rpm, this.top) / this.top) * this.length} ${this.length + 9}`; this.live.classList.toggle('hot', rpm > redline * 0.93);
  }
  road(code: string, name: string, heading: string, next: string) {
    const key = [code, name, heading, next].join('|'); if (key === this.shown) return; this.shown = key;
    $('code').textContent = code; $('code').hidden = !code; $('road').textContent = name; $('heading').textContent = heading; $('next').textContent = next; $('next').hidden = !next;
  }
  private told = '';
  /** Directions on the OBU during a race: an arrow, how far, and what to do. Null: back to the usual screen. */
  guide(c: Cue | null) {
    const far = c ? (c.left > 950 ? `${(c.left / 1000).toFixed(1)} km` : `${Math.max(0, Math.round(c.left / 10) * 10)} m`) : '', key = c ? [c.turn, c.title, c.text, far, c.soon].join('|') : ''; if (key === this.told) return; this.told = key; const e = $('obu-turn'); e.hidden = !c; if (!c) return;
    $('turn-arrow').setAttribute('d', c.turn ? 'M13 45V25q0-8 8-8h9V7l13 14-13 14V25h-7q-2 0-2 2v18z' : 'M24 3 38 19h-9v26H19V19h-9z'); $('turn-arrow').setAttribute('transform', c.turn < 0 ? 'matrix(-1 0 0 1 48 0)' : ''); $('turn-left').textContent = far; $('turn-title').textContent = c.title; $('turn-text').textContent = c.text; e.classList.toggle('soon', c.soon);
  }
  private erpUntil = 0;
  /** The OBU's notice after passing under an ERP gantry: the amount in large type, and a line on where it was. */
  erp(amount: string, note: string, now: number) { $('erp-amount').textContent = amount; $('erp-note').textContent = note; $('erp').hidden = false; this.erpUntil = now + 4500; }
  /** The OBU's top bar: the card's balance and the clock. */
  obu(balance: string, time: string) { const key = balance + time; if (key === this.bar) return; this.bar = key; $('obu-bal').textContent = balance; $('obu-time').textContent = time; }
  private bar = '';
  tick(now: number) { if (this.erpUntil && now > this.erpUntil) { $('erp').hidden = true; this.erpUntil = 0; } }
  /** The damage plate: a car seen from above, each corner redder the worse it is. Hidden while the car is as new. */
  damage(zones: readonly number[]) {
    const e = $('damage'), worst = Math.max(...zones); e.hidden = worst < 0.03; if (e.hidden) return;
    zones.forEach((z, k) => { const c = document.getElementById(`dmg-${k}`); if (c) c.style.fillOpacity = String(0.15 + 0.85 * z); });
    $('dmg-text').textContent = `${Math.round((zones.reduce((a, b) => a + b, 0) / 4) * 100)}%`;
  }
  signals(left: boolean, right: boolean) { $('sig-left').classList.toggle('on', left); $('sig-right').classList.toggle('on', right); }
}

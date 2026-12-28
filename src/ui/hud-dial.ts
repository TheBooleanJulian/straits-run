/** A round dial for the driving display, drawn once as SVG: ticks and numbers round 240 degrees from the bottom left, a live arc and a needle. */
const NS = 'http://www.w3.org/2000/svg', R = 88, FROM = 150; export const SWEEP = 240; // degrees, clockwise from the right
/** Where nothing is on a power dial, in degrees round it. */
const ZERO = 80, turn = (v: number) => v < 0 ? ZERO * (1 + v) : ZERO + v * (SWEEP - ZERO);
const spot = (deg: number, r: number): [number, number] => { const a = ((FROM + deg) * Math.PI) / 180; return [100 + Math.cos(a) * r, 100 + Math.sin(a) * r]; };
export const arc = (a: number, b: number, r: number) => { const [x, y] = spot(a, r), [u, v] = spot(b, r); return `M${x} ${y}A${r} ${r} 0 ${b - a > 180 ? 1 : 0} 1 ${u} ${v}`; };
export class Dial {
  private live!: SVGPathElement; private needle!: SVGElement; private svg: SVGSVGElement; private top = 1; private readonly long = (R * Math.PI * SWEEP) / 180;
  constructor(svg: SVGSVGElement) { this.svg = svg; svg.setAttribute('viewBox', '0 0 200 160'); }
  /** top: the last number; step: between numbers; red: where the red zone starts; per: what one number stands for. */
  scale(top: number, step: number, red = Infinity, per = 1) {
    this.top = top; const g = this.svg; g.replaceChildren(); const add = (tag: string, at: Record<string, string | number>, text = '') => { const e = document.createElementNS(NS, tag); for (const k in at) e.setAttribute(k, String(at[k])); e.textContent = text; g.append(e); return e as SVGElement; }, deg = (v: number) => (v / top) * SWEEP;
    add('circle', { cx: 100, cy: 100, r: 99, class: 'face' }); add('path', { d: arc(0, SWEEP, R), class: 'track' }); if (red < top) add('path', { d: arc(deg(red), SWEEP, R), class: 'red' });
    this.live = add('path', { d: arc(0, SWEEP, R), class: 'live' }) as SVGPathElement; this.live.style.strokeDasharray = `0 ${this.long + 9}`;
    for (let v = 0; v <= top + 1e-6; v += step / 2) { const big = Math.abs(v / step - Math.round(v / step)) < 1e-6, a = deg(v), [x, y] = spot(a, big ? R - 12 : R - 7), [u, w] = spot(a, R + 5), hot = v >= red; add('line', { x1: x, y1: y, x2: u, y2: w, class: `${hot ? 'hot ' : ''}tick${big ? '' : ' small'}` }); if (big) { const [p, q] = spot(a, R - 25); add('text', { x: p, y: q + 5, class: hot ? 'hot' : '' }, String(Math.round(v / per))); } }
    this.needle = add('path', { d: `M${100 + R - 4} 100L${100 + 48} 97.4V102.6Z`, class: 'needle' });
  }
  /** A motor's dial instead: from full power given back, through nothing at the mark, to full power. */
  power() {
    const g = this.svg; g.replaceChildren(); this.top = 0; const add = (tag: string, at: Record<string, string | number>, text = '') => { const e = document.createElementNS(NS, tag); for (const k in at) e.setAttribute(k, String(at[k])); e.textContent = text; g.append(e); return e as SVGElement; };
    add('circle', { cx: 100, cy: 100, r: 99, class: 'face' }); add('path', { d: arc(0, SWEEP, R), class: 'track' }); add('path', { d: arc(0, ZERO, R), class: 'give' }); this.live = add('path', { d: arc(ZERO, ZERO + 1, R), class: 'live' }) as SVGPathElement; this.live.style.strokeDasharray = '';
    for (const [v, label] of [[-1, ''], [-0.5, ''], [0, '0'], [0.25, ''], [0.5, '50'], [0.75, ''], [1, '100']] as [number, string][]) { const a = turn(v), big = !!label || v === -1, [x, y] = spot(a, big ? R - 12 : R - 7), [u, w] = spot(a, R + 5); add('line', { x1: x, y1: y, x2: u, y2: w, class: `tick${big ? '' : ' small'}` }); if (label) { const [p, q] = spot(a, R - 25); add('text', { x: p, y: q + 5 }, label); } }
    { const [p, q] = spot(30, R - 27); add('text', { x: p + 6, y: q + 5, class: 'give small' }, 'REGEN'); } this.needle = add('path', { d: `M${100 + R - 4} 100L${100 + 48} 97.4V102.6Z`, class: 'needle' });
  }
  setPower(v: number) { const a = turn(Math.max(-1, Math.min(1, v))); this.live.setAttribute('d', a > ZERO ? arc(ZERO, Math.max(ZERO + 0.5, a), R) : arc(Math.min(ZERO - 0.5, a), ZERO, R)); this.live.classList.toggle('give', v < 0); this.needle.setAttribute('transform', `rotate(${FROM + a} 100 100)`); }
  set(v: number, hot = false) { const f = Math.max(0, Math.min(1, v / this.top)); this.live.style.strokeDasharray = `${f * this.long} ${this.long + 9}`; this.live.classList.toggle('hot', hot); this.needle.setAttribute('transform', `rotate(${FROM + f * SWEEP} 100 100)`); }
}
/** The last number on the speedometer, and the gap between numbers, for a vehicle that can reach v metres per second. */
export function speedScale(v: number): [number, number] { const k = v * 3.6; const step = k > 150 ? 40 : k > 110 ? 20 : k > 50 ? 10 : 5; return [Math.ceil((k * 1.05) / step) * step, step]; }

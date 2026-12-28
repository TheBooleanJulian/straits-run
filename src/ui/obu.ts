import { bottlesText } from '../game/bottles.ts';
import { dollars } from '../game/erp.ts';
import type { Obu, ObuSettings, Page } from '../game/obu.ts';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const el = (tag: string, text = '', cls = '') => { const e = document.createElement(tag); e.textContent = text; e.className = cls; return e; };
const line = (a: string, b: string) => { const e = el('div', '', 'obu-line'); e.append(el('span', a), el('b', b)); return e; };
/** What the unit is told each time it is drawn. ahead: the next gantry that charges, if there is one on this road. */
export interface ObuNews { bottles: number; time: string; ahead: { where: string; amount: number; far: number } | null }

/** The on-board unit's screen: the bar along the top, and the page under it. A page is only laid out again when something on it changes, so its buttons can be pressed. */
export class ObuScreen {
  private obu: Obu; private back: () => void; private shown = ''; private news: ObuNews = { bottles: 0, time: '', ahead: null };
  /** back: gives the keys back to the car after a press. */
  constructor(obu: Obu, back: () => void) { this.obu = obu; this.back = back; $('obu-menu').onclick = () => this.menu(); this.draw(); }
  menu() { this.obu.menu(); this.draw(); this.back(); }
  private key(text: string, run: () => void, on?: boolean) { const b = el('button', text) as HTMLButtonElement; b.type = 'button'; if (on !== undefined) b.setAttribute('aria-pressed', String(on)); b.onclick = () => { run(); this.draw(); this.back(); }; return b; }
  private keys(...all: HTMLElement[]) { const e = el('div', '', 'obu-keys'); e.append(...all); return e; }
  private page(): HTMLElement[] {
    const o = this.obu, to = (text: string, page: Page) => this.key(text, () => o.go(page)), a = this.news.ahead, flip = (text: string, k: keyof ObuSettings) => this.key(`${text}: ${o.settings[k] ? 'on' : 'off'}`, () => o.flip(k), o.settings[k]);
    if (o.page === 'menu') return [this.keys(to('ERP charges', 'charges'), to('Trip meter', 'trip'), to('Settings', 'settings'), to('Close', 'home'))];
    if (o.page === 'settings') return [this.keys(flip('Beeps', 'sound'), flip('Camera alerts', 'cameras'), flip('Night screen', 'night'), to('Back', 'menu'))];
    if (o.page === 'trip') { const t = o.trip, h = t.seconds / 3600; return [line('Distance', `${(t.metres / 1000).toFixed(1)} km`), line('Average', `${h > 0.0005 ? Math.round(t.metres / 1000 / h) : 0} km/h`), line('Fastest', `${Math.round(t.top * 3.6)} km/h`), this.keys(this.key('Reset', () => o.resetTrip()), to('Back', 'menu'))]; }
    if (o.page === 'charges') return [line('This drive', dollars(o.spent)), ...(o.charges.length ? o.charges.slice(0, 2).map(c => line(`${c.at} ${c.where}`, dollars(c.amount))) : [el('small', 'No gantry passed yet.')]), this.keys(to('Back', 'menu'), to('Close', 'home'))];
    return [el('small', a ? `ERP ${a.far >= 950 ? `in ${(a.far / 1000).toFixed(1)} km` : `in ${Math.max(0, Math.round(a.far / 50) * 50)} m`}` : 'No ERP gantry ahead'), el('strong', a ? (a.amount ? dollars(a.amount) : 'No charge now') : 'All clear'), el('small', a ? a.where : `ERP this drive: ${dollars(o.spent)}`)];
  }
  update(news: ObuNews) { this.news = news; const [n, word] = bottlesText(news.bottles).split(' '); $('obu-bal').textContent = n; $('obu-word').textContent = word; $('obu-time').textContent = news.time; this.draw(); }
  private draw() {
    const next = this.page(), key = this.obu.page + next.map(e => e.innerHTML + e.textContent).join('|') + this.obu.settings.night; if (key === this.shown) return; this.shown = key;
    $('obu-page').replaceChildren(...next); $('obu').classList.toggle('night', this.obu.settings.night); $('obu').classList.toggle('idle', this.obu.page === 'home' && !this.news.ahead); const open = this.obu.page !== 'home', m = $('obu-menu'); m.setAttribute('aria-expanded', String(open)); m.setAttribute('aria-label', open ? 'Close the OBU menu' : 'Open the OBU menu');
  }
}

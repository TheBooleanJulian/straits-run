/** The warning lamps under the dial. What each one shows is worked out in game/lamps.ts. */
import type { Lamp } from '@thebooleanjulian/world/vehicle/damage.ts';
import { SYMBOL } from '@thebooleanjulian/world/ui/lamps.ts';
import { inWords, type Lamps } from '../game/lamps.ts';

const name = (k: Lamp) => SYMBOL[k].label;
export class LampStrip {
  private shown = ''; private had = ''; private row = document.getElementById('lamps')!; private words = document.getElementById('lamp-words')!; private until = 0;
  set(l: Lamps) {
    const keys = Object.keys(l) as Lamp[], has = keys.join(), now = keys.map(k => l[k]).join('') + has; if (now === this.shown) return; this.shown = now;
    if (has !== this.had) { this.had = has; this.row.innerHTML = keys.map(k => `<svg viewBox="0 0 24 24" data-lamp="${k}"><path d="${SYMBOL[k].d}"/>${SYMBOL[k].text ? `<text x="12" y="14.6">${SYMBOL[k].text}</text>` : ''}</svg>`).join(''); }
    keys.forEach((k, i) => { (this.row.children[i] as SVGElement).dataset.level = String(l[k]); }); this.words.textContent = inWords(l, name);
  }
  /** The bulb check: every lamp shows for a moment as the car starts. */
  check(ms = 1400) { this.until = performance.now() + ms; }
  /** on: false in the dark half of the blink, which every lamp shares. */
  update(now: number, on: boolean) { this.row.classList.toggle('test', now < this.until); this.row.classList.toggle('dark', !on); }
}
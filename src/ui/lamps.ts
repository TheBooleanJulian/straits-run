// The instrument cluster's warning lamps, drawn after the standard symbols (ISO 2575) a driver knows from a real dashboard: the same
// icons go on the HUD strip under the dial and on the Aldis's own cluster in the driver's view.
import { LAMPS, LAMP_RED, type Lamp } from '../vehicle/damage.ts';

/** Each symbol as SVG path data in a 24 by 24 box, drawn as lines; text for the ones that carry letters. */
export const SYMBOL: Record<Lamp, { d: string; text?: string; label: string }> = {
  engine: { d: 'M3 10v5M3 12.5h2M5 9h2V7h2.5V5h5v2H12v2h3.5l2 2H19V9.5h2v7h-2V15h-1.5l-2.5 3H7.5L5 16z', label: 'Check engine' },
  temp: { d: 'M10.5 4v8.6a3 3 0 1 0 3 0V4a1.5 1.5 0 0 0-3 0zM12 8v6.5M13.5 6h3M13.5 9h3M2.5 20.5c1.6-1 3.2 1 4.8 0s3.2 1 4.8 0 3.2 1 4.8 0 2.4 1 4 0', label: 'Engine temperature' },
  oil: { d: 'M2 10h3.5L7 12h8.5L22 9l-6.5 7.5H7.5L6 12M8.5 10V8h3M10 8V6.5M21 13.5c-.9 1.3-.9 2.3 0 2.7.9-.4.9-1.4 0-2.7z', label: 'Oil pressure' },
  battery: { d: 'M3 7.5h18V19H3zM6 5h3v2.5M15 5h3v2.5M6 13h4M14 13h4M16 11v4', label: 'Charging' },
  abs: { d: 'M12 4.5a7.5 7.5 0 1 1 0 15 7.5 7.5 0 1 1 0-15zM3.6 6.5a10 10 0 0 0 0 11M20.4 6.5a10 10 0 0 1 0 11', text: 'ABS', label: 'ABS' },
  steering: { d: 'M10 4.5a7 7 0 1 1 0 14 7 7 0 1 1 0-14zM3.5 11.5h4.2M12.3 11.5h4.2M10 13.8v4.7M21.5 5v6.5M21.5 14v.5', label: 'Power steering' },
  tyre: { d: 'M6.5 5C4 8.2 3.6 13.2 5.2 18h13.6c1.6-4.8 1.2-9.8-1.3-13M4 20.5h16M12 8v5.5M12 15.6v.4', label: 'Tyre pressure' },
  airbag: { d: 'M8 3a1.8 1.8 0 1 1 0 3.6A1.8 1.8 0 0 1 8 3zM7.5 8.5l.8 6h4.7l1.5 5M4.5 7.5l1 9h4.5M8 10.5l3 2M17.5 7.5a3.4 3.4 0 1 1 0 6.8 3.4 3.4 0 0 1 0-6.8z', label: 'Airbag' },
};
const AMBER = '#ffb21e', RED = '#ff3b30';
export const lampColour = (k: Lamp) => (LAMP_RED[k] ? RED : AMBER);

/** The strip under the dial. Only lit lamps show, as on a real cluster; at the start every one lights for a moment, as a bulb check. */
export class LampStrip {
  private shown = ''; private el: HTMLElement;
  constructor(el: HTMLElement) {
    this.el = el;
    el.innerHTML = LAMPS.map(k => `<svg viewBox="0 0 24 24" data-lamp="${k}"${LAMP_RED[k] ? ' class="red"' : ''} role="img" aria-label="${SYMBOL[k].label}" style="--lamp:${lampColour(k)}" hidden><path d="${SYMBOL[k].d}"/>${SYMBOL[k].text ? `<text x="12" y="14.6">${SYMBOL[k].text}</text>` : ''}</svg>`).join('');
  }
  /** Lights the lamps that are on; a lamp that has just come on blinks a few times first. */
  set(on: Record<Lamp, boolean>) {
    const key = LAMPS.map(k => (on[k] ? 1 : 0)).join(''); if (key === this.shown) return;
    const was = this.shown; this.shown = key;
    LAMPS.forEach((k, i) => { const e = this.el.querySelector<SVGElement>(`[data-lamp="${k}"]`)!; e.toggleAttribute('hidden', !on[k]); if (on[k] && was[i] !== '1') { e.classList.remove('new'); void e.getBoundingClientRect(); e.classList.add('new'); } });
  }
  /** The bulb check: every lamp on, then back to what the car says. */
  check(then: () => Record<Lamp, boolean>, ms = 1400) { this.set(Object.fromEntries(LAMPS.map(k => [k, true])) as Record<Lamp, boolean>); setTimeout(() => { this.shown = ''; this.set(then()); }, ms); }
}

/** red: false in the dark half of the flash that red lamps make. Draws the lamps that are on into a strip of the car's own cluster: a black band with the lit symbols in a row. */
export function drawLamps(g: CanvasRenderingContext2D, w: number, h: number, on: Record<Lamp, boolean>, red = true) {
  g.fillStyle = '#05070a'; g.fillRect(0, 0, w, h); const size = h * 0.8, gap = (w - size * LAMPS.length) / (LAMPS.length + 1);
  if (typeof Path2D === 'undefined') return;
  LAMPS.forEach((k, i) => {
    if (!on[k] || (!red && LAMP_RED[k])) return; const c = lampColour(k); g.save(); g.translate(gap + i * (size + gap), (h - size) / 2); g.scale(size / 24, size / 24);
    g.strokeStyle = c; g.fillStyle = c; g.lineWidth = 1.8; g.lineCap = 'round'; g.lineJoin = 'round'; g.shadowColor = c; g.shadowBlur = 6; g.stroke(new Path2D(SYMBOL[k].d));
    if (SYMBOL[k].text) { g.font = '700 6px Arial, sans-serif'; g.textAlign = 'center'; g.fillText(SYMBOL[k].text!, 12, 14.4); } g.restore();
  });
}

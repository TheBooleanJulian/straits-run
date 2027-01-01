/** What is left of the boost: a glowing ring round the dial, over a small picture of what it is. Also puts the right name and picture on the touch button. */
import { BOOST_NAME, type BoostKind } from '../vehicle/boost.ts';
import { arc, SWEEP } from './hud-dial.ts';

/** The ring starts a little way round, so that the bottle hangs from its low end and the two read as one gauge. */
const R = 107, FIRST = 14, LONG = (R * Math.PI * (SWEEP - FIRST)) / 180;
/** In a box 24 by 40: a gas bottle with a flame on it, and a cell with a bolt. */
const PICTURE: Record<BoostKind, [string, string]> = {
  nitrous: ['M10 0h4v3h3v3h-3v3c4 1.500 6 4 6 8v19a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4V17c0-4 2-6.500 6-8V6H7V3h3z', 'M12.500 16c.5 4 4.500 5.500 4.500 10a5 5 0 0 1-10 0c0-2.500 1.300-3.800 2.200-5.300.4 1.300 1 1.900 1.700 2.100-.3-2.800.3-5 1.600-6.800z'],
  capacitor: ['M8 0h3v5H8zM13 0h3v5h-3zM5 7h14a2 2 0 0 1 2 2v27a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V9a2 2 0 0 1 2-2z', 'M13.500 12 6.500 25h4.700L10 35l7.500-13.500h-4.800z'],
};
/** The same picture twice: a faint empty bottle under a full one clipped to the charge left. */
const draw = ([shape, mark]: [string, string]) => `<g class="base"><path d="${shape}"/><path class="mark" d="${mark}"/></g><g class="level"><path d="${shape}"/><path class="mark" d="${mark}"/></g>`;

export class BoostRing {
  private svg = document.getElementById('boost')!; private button = document.getElementById('nitro-touch')!; private kind: BoostKind | null = null; private shown = ''; private charge!: SVGPathElement; private levels: SVGElement[] = [];
  /** Fits it to a vehicle. */
  fit(kind: BoostKind) {
    if (kind === this.kind) return; this.kind = kind; this.shown = ''; const name = BOOST_NAME[kind];
    this.svg.innerHTML = `<path class="rail" d="${arc(FIRST, SWEEP, R)}"/><path class="charge" d="${arc(FIRST, SWEEP, R)}"/><g class="icon" transform="translate(-10 136) scale(.92)">${draw(PICTURE[kind])}</g>`; this.charge = this.svg.querySelector('.charge')!;
    this.button.querySelector('svg')!.innerHTML = draw(PICTURE[kind]);
    this.button.querySelector('small')!.textContent = kind === 'nitrous' ? 'Nitro' : 'Supercap'; this.button.setAttribute('aria-label', `${name} boost, hold to use`); this.button.title = `Hold for ${name} (B)`;
    this.levels = [...this.svg.querySelectorAll<SVGElement>('.level'), ...this.button.querySelectorAll<SVGElement>('.level')];
  }
  /** left: 0 to 1. on: a boost is running. */
  update(left: number, on: boolean) {
    const pct = Math.round(left * 100), key = `${pct}${on}`; if (key === this.shown) return; this.shown = key; const share = Math.max(0, Math.min(1, left));
    this.charge.style.strokeDasharray = `${share * LONG} ${LONG * 2}`; this.charge.style.visibility = pct ? 'visible' : 'hidden'; this.svg.setAttribute('aria-label', `${BOOST_NAME[this.kind ?? 'nitrous']} ${pct}%`);
    // Both the ring and the bottle fill bottom-up by the same share, so the bottle obviously shows what is left.
    for (const e of this.levels) e.style.clipPath = `inset(${(1 - share) * 100}% 0 0 0)`;
    this.svg.classList.toggle('on', on); this.svg.classList.toggle('empty', !pct); this.button.classList.toggle('empty', !pct);
  }
}

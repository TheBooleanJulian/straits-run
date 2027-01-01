/**
 * Taps on the driving screen's buttons while another finger is down. Browsers only send a click for a finger that is alone on the screen,
 * so with a thumb on the accelerator the pause button, the map and the indicators did nothing. This sends the click they leave out.
 */
type Touch = Pick<PointerEvent, 'pointerId' | 'pointerType' | 'target' | 'clientX' | 'clientY'>;
/** How long after a click sent here the browser's own click on the same button is taken for the same tap, in ms: some browsers do send one. */
const SAME = 600;

export class Taps {
  private down = new Map<number, { button: HTMLElement | null; shared: boolean }>();
  private sent: { button: HTMLElement; at: number } | null = null;

  press(e: Touch) {
    if (e.pointerType !== 'touch') return;
    for (const o of this.down.values()) o.shared = true;
    this.down.set(e.pointerId, { button: (e.target as Element).closest<HTMLElement>('button'), shared: this.down.size > 0 });
  }
  /** Returns the button that was clicked, if the browser would have left it out. */
  lift(e: Touch, now: number): HTMLElement | null {
    const d = this.down.get(e.pointerId); this.down.delete(e.pointerId); if (!d?.shared || !d.button) return null;
    const r = d.button.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) return null; // slid off it
    this.sent = { button: d.button, at: now }; d.button.click(); return d.button;
  }
  drop(id: number) { this.down.delete(id); }
  clear() { this.down.clear(); }
  /** Whether this click of the browser's own is a tap that was already sent. */
  again(button: EventTarget | null, now: number): boolean { return !!this.sent && now - this.sent.at < SAME && (button as Element | null)?.closest('button') === this.sent.button; }
}

/** Fingers are counted over the whole page, and only the buttons in root are helped. */
export function tapsWhileHolding(root: HTMLElement): Taps {
  const taps = new Taps(), inside = (e: Event) => root.contains(e.target as Node);
  addEventListener('pointerdown', e => taps.press(inside(e) ? e : { pointerId: e.pointerId, pointerType: e.pointerType, target: document.documentElement, clientX: 0, clientY: 0 }), true);
  addEventListener('pointerup', e => { taps.lift(e, performance.now()); }, true); addEventListener('pointercancel', e => taps.drop(e.pointerId), true); addEventListener('blur', () => taps.clear());
  root.addEventListener('click', e => { if (e.isTrusted && taps.again(e.target, performance.now())) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);
  return taps;
}

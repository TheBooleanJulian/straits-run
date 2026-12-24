/**
 * An engine that has taken a beating: from a quarter damage up it knocks, and now and then it cuts out, more often the worse the car is and
 * when it is asked to pull. The car then coasts with no drive and no engine braking until the player lets go of the accelerator and presses
 * it again: that turns the starter, which takes longer to catch on a worse engine. Our own rule, tuned to be a nuisance and not a wall.
 */
export const HURT = 0.25;
/** Chance per second that a running engine cuts out, at full throttle. total: the car's damage, 0 to 1. */
export const stallRate = (total: number) => (total <= HURT ? 0 : 0.12 * ((total - HURT) / (1 - HURT)) ** 1.4);
/** Seconds of cranking before it catches, on average. */
export const crankTime = (total: number) => 0.6 + 2.2 * total;

export type EngineEvent = 'stall' | 'start' | null;
export class Breakdown {
  stalled = false;
  /** The starter is turning. */
  cranking = false;
  private armed = false; private left = 0; private grace = 4; private rnd: () => number;
  constructor(rnd: () => number = Math.random) { this.rnd = rnd; }
  /** How hard the engine knocks, 0 to 1. */
  knock(total: number) { return this.stalled ? 0 : Math.max(0, Math.min(1, (total - HURT) / 0.6)); }
  clear() { this.stalled = this.cranking = this.armed = false; this.left = 0; this.grace = 4; }
  /** One step. throttle: how far the accelerator is pressed, 0 to 1. Returns what just happened. */
  step(dt: number, total: number, throttle: number): EngineEvent {
    if (!this.stalled) {
      if ((this.grace -= dt) > 0 || this.rnd() >= stallRate(total) * dt * (0.35 + 0.65 * throttle)) return null;
      this.stalled = true; this.armed = this.cranking = false; this.left = crankTime(total) * (0.6 + 0.8 * this.rnd()); return 'stall';
    }
    if (throttle < 0.05) { this.armed = true; this.cranking = false; return null; } // the pedal must come up first, so a held one can't restart it unnoticed
    if (!this.armed) return null; this.cranking = true; if ((this.left -= dt) > 0) return null;
    this.stalled = this.cranking = false; this.grace = 7; return 'start';
  }
}

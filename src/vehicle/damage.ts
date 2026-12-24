/**
 * Damage to the player's car, by corner: front left, front right, rear left, rear right, each from 0 (as new) to 1 (wrecked).
 * A knock at the front costs engine power and adds drag; a bent corner loses grip at that wheel; a front corner bent more on one
 * side pulls the car that way. Our own simple model, tuned to feel right rather than measured.
 */
type V = { x: number; y: number; z: number };
export interface Impact { point: V; dir: V; depth: number; severity: number }

/** Below this change in speed within one physics step (metres per second), a knock does no harm: kerbs, joints, a light brush. */
export const HARMLESS = 0.6;

export class Damage {
  /** fl, fr, rl, rr */
  readonly zones = [0, 0, 0, 0];
  /** Called with each impact that dents the car. */
  onImpact: (i: Impact) => void = () => {};

  get front() { return (this.zones[0] + this.zones[1]) / 2; }
  get rear() { return (this.zones[2] + this.zones[3]) / 2; }
  get total() { return this.zones.reduce((a, b) => a + b, 0) / 4; }
  /** Share of the engine's pull that is left. */
  power() { return 1 - 0.45 * this.front ** 1.2; }
  /** Share of a wheel's grip that is left; wheels are numbered as the zones. */
  grip(i: number) { return 1 - 0.25 * this.zones[i]; }
  /** Steering offset in radians: a bent front corner pulls towards its side (right is positive). */
  pull() { return (this.zones[1] - this.zones[0]) * 0.035; }
  /** Extra drag from a crumpled front. */
  drag() { return 1 + 0.35 * this.front; }
  clear() { this.zones.fill(0); }

  /**
   * A change of velocity in one step, in the car's own axes (-z forward, +x right), and the car's half width and half length.
   * The knock came from the side opposite to where it pushed the car. Returns where the body dents, if it does.
   */
  hit(dvx: number, dvz: number, halfW: number, halfL: number, low: number): Impact | null {
    const dv = Math.hypot(dvx, dvz), severity = dv - HARMLESS; if (severity <= 0) return null;
    const ix = -dvx / dv, iz = -dvz / dv, front = Math.max(0, -iz), rear = Math.max(0, iz), left = Math.max(0, -ix), right = Math.max(0, ix);
    const share = [front + left, front + right, rear + left, rear + right], sum = share.reduce((a, b) => a + b, 0) || 1, amount = 0.005 * severity * severity;
    share.forEach((w, k) => { this.zones[k] = Math.min(1, this.zones[k] + (amount * w) / sum * 2); });
    const t = Math.min(halfW / Math.max(Math.abs(ix), 1e-6), halfL / Math.max(Math.abs(iz), 1e-6)), impact: Impact = { point: { x: ix * t, y: low, z: iz * t }, dir: { x: -ix, y: 0, z: -iz }, depth: Math.min(0.12, 0.014 * severity), severity };
    this.onImpact(impact); return impact;
  }
}

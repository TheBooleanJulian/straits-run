/**
 * Damage to the player's car, by corner: front left, front right, rear left, rear right, each from 0 (as new) to 1 (wrecked).
 * A knock at the front costs engine power and adds drag; a bent corner loses grip at that wheel; a front corner bent more on one
 * side pulls the car that way. Our own simple model, tuned to feel right rather than measured.
 */
type V = { x: number; y: number; z: number };
export interface Impact { point: V; dir: V; depth: number; severity: number }

/** Below this change in speed within one physics step (metres per second), a knock does no harm: kerbs, joints, a light brush. */
export const HARMLESS = 0.6;

/** A knock at an end this hard (change of speed in m/s, about 25 km/h) tears its bumper off; so does a lighter one once the end is badly crushed. */
export const BUMPER_OFF = 7;
export const tears = (dv: number, crush: number) => dv >= BUMPER_OFF || (dv >= 3 && crush >= 0.4);

/** The warning lamps on the instrument cluster that damage can light, each with its colour on a real car: amber to see to soon, red to stop. */
export const LAMPS = ['engine', 'temp', 'oil', 'battery', 'abs', 'steering', 'tyre', 'airbag'] as const;
export type Lamp = typeof LAMPS[number];
export const LAMP_RED: Record<Lamp, boolean> = { engine: false, temp: true, oil: true, battery: true, abs: false, steering: false, tyre: false, airbag: true };
/** A hit this hard (change of speed in m/s, about 40 km/h) would have set off the airbags. */
export const AIRBAG = 11;

export class Damage {
  /** fl, fr, rl, rr */
  readonly zones = [0, 0, 0, 0];
  /** The hardest single knock so far, as change of speed in m/s. */
  hardest = 0;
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
  clear() { this.zones.fill(0); this.hardest = 0; }
  /**
   * Which warning lamps are lit. A crushed front reaches the engine bay in turn: first the engine's sensors (check engine), then the
   * radiator (temperature), the alternator and battery, and last the sump (oil pressure). A bent corner upsets the wheel speed sensors
   * (ABS) and the tyre pressure, a front bent more on one side the power steering, and a hard enough knock the airbags.
   */
  lamps(): Record<Lamp, boolean> {
    const f = this.front, worst = Math.max(...this.zones);
    return { engine: f >= 0.3, temp: f >= 0.55, battery: f >= 0.7, oil: f >= 0.85, abs: worst >= 0.45, steering: Math.abs(this.zones[1] - this.zones[0]) >= 0.25 || f >= 0.75, tyre: worst >= 0.35, airbag: this.hardest >= AIRBAG };
  }
  /** How hard the engine bay smokes, 0 to 1: steam from the radiator first, then oil smoke as it gets worse. */
  smoke() { return Math.max(0, Math.min(1, (this.front - 0.4) / 0.5)); }

  /**
   * A change of velocity in one step, in the car's own axes (-z forward, +x right), and the car's half width and half length.
   * The knock came from the side opposite to where it pushed the car. Returns where the body dents, if it does.
   */
  hit(dvx: number, dvz: number, halfW: number, halfL: number, low: number): Impact | null {
    const dv = Math.hypot(dvx, dvz), severity = dv - HARMLESS; if (severity <= 0) return null; this.hardest = Math.max(this.hardest, dv);
    const ix = -dvx / dv, iz = -dvz / dv, front = Math.max(0, -iz), rear = Math.max(0, iz), left = Math.max(0, -ix), right = Math.max(0, ix);
    const share = [front + left, front + right, rear + left, rear + right], sum = share.reduce((a, b) => a + b, 0) || 1, amount = 0.005 * severity * severity;
    share.forEach((w, k) => { this.zones[k] = Math.min(1, this.zones[k] + (amount * w) / sum * 2); });
    const t = Math.min(halfW / Math.max(Math.abs(ix), 1e-6), halfL / Math.max(Math.abs(iz), 1e-6)), impact: Impact = { point: { x: ix * t, y: low, z: iz * t }, dir: { x: -ix, y: 0, z: -iz }, depth: Math.min(0.12, 0.014 * severity), severity };
    this.onImpact(impact); return impact;
  }
}

/** What the game gives up, step by step, when the picture can't keep up. Each step keeps what the one before gave up. */
export const STEPS = [
  { scale: 1, finish: true, mirrors: true, plants: 1 }, { scale: 0.85, finish: true, mirrors: true, plants: 1 }, { scale: 0.72, finish: true, mirrors: false, plants: 0.8 },
  { scale: 0.72, finish: false, mirrors: false, plants: 0.7 }, { scale: 0.58, finish: false, mirrors: false, plants: 0.5 },
] as const;
const SLOW = 25, LOOK = 90;

/** Watches how long frames take and steps the picture down until it runs smoothly: a sharp picture at 20 frames a second is worse to drive than a softer one
 * at 50. If two steps bring nothing, the picture wasn't what held it up, so it goes back and leaves the setting alone. */
export class Pace {
  level = 0; private from: number[] = []; private settled = false; private times: number[] = [];
  get now() { return STEPS[this.level]; }
  reset() { this.level = 0; this.from = []; this.settled = false; this.times = []; }
  /** ms: how long the last frame took. True when the level has changed. */
  step(ms: number): boolean {
    if (this.settled || ms > 250) return false; this.times.push(ms); if (this.times.length < LOOK) return false;
    const mid = this.times.sort((a, b) => a - b)[LOOK >> 1]; this.times = [];
    if (mid <= SLOW) { this.from = []; return false; }
    const was = this.from[this.from.length - 2]; if (was !== undefined && mid > was * 0.93) { this.level = Math.max(0, this.level - 2); this.settled = true; return true; }
    if (this.level >= STEPS.length - 1) { this.settled = true; return false; }
    this.from.push(mid); this.level++; return true;
  }
}

/** What the game gives up, step by step, when the picture can't keep up. Each step keeps what the one before gave up. */
export const STEPS = [
  { scale: 1, finish: true, mirrors: true, plants: 1 }, { scale: 0.85, finish: true, mirrors: true, plants: 1 }, { scale: 0.72, finish: true, mirrors: false, plants: 0.8 },
  { scale: 0.72, finish: false, mirrors: false, plants: 0.7 }, { scale: 0.58, finish: false, mirrors: false, plants: 0.5 }, { scale: 0.45, finish: false, mirrors: false, plants: 0.35 },
] as const;
/** What it gives up after that, for a processor that can't keep up: how far it draws, how many vehicles it runs, and the rear-view mirror, which draws the road a second time. */
export const LOADS = [{ draw: 1, busy: 1, mirror: true }, { draw: 0.75, busy: 0.65, mirror: false }, { draw: 0.55, busy: 0.4, mirror: false }] as const;
const SLOW = 25, LOOK = 90, /** A device at a few frames a second would take a minute to fill LOOK, so this long is enough too (ms), with this many frames. */ WHILE = 2500, FEW = 5, /** Very slow: go down two steps at a time. */ CRAWL = 60, /** Longer than this was a pause, not a frame. */ PAUSE = 1500;
/** The most pixels to draw for each picture quality: a big or very sharp screen is not a faster one. */
export const PIXELS = { low: 0.95e6, medium: 2.1e6, high: 3.8e6, ultra: 9e6 } as const;

/** Watches how long frames take and steps the picture down until it runs smoothly: a sharp picture at 20 frames a second is worse to drive than a softer one
 * at 50. If two steps bring nothing, the picture wasn't what held it up, so it goes back and the game does less work instead; if that brings nothing either, it leaves everything alone. */
export class Pace {
  level = 0; load = 0; /** Frames are held to this many ms on purpose, to save the battery. */ held = 0; private from: { ms: number; at: number }[] = []; private stage: 'picture' | 'load' | 'done' = 'picture'; private times: number[] = []; private sum = 0;
  get now() { return STEPS[this.level]; }
  get work() { return LOADS[this.load]; }
  reset() { this.level = this.load = 0; this.from = []; this.stage = 'picture'; this.times = []; this.sum = 0; }
  /** ms: how long the last frame took. True when something has changed. */
  step(ms: number): boolean {
    if (this.stage === 'done' || ms > PAUSE) return false; this.times.push(ms); this.sum += ms; if (this.times.length < LOOK && !(this.sum > WHILE && this.times.length >= FEW)) return false;
    const mid = this.times.sort((a, b) => a - b)[this.times.length >> 1]; this.times = []; this.sum = 0;
    if (mid <= Math.max(SLOW, this.held * 1.25)) { this.from = []; return false; }
    const at = this.stage === 'picture' ? this.level : this.load, most = (this.stage === 'picture' ? STEPS : LOADS).length - 1, go = (n: number) => { if (this.stage === 'picture') this.level = n; else this.load = n; };
    // Two steps on from an earlier look and hardly better: that wasn't it.
    const was = [...this.from].reverse().find(f => at - f.at >= 2); if (was && mid > was.ms * 0.93) { go(was.at); this.next(); return true; }
    if (at >= most) { this.next(); return false; }
    this.from.push({ ms: mid, at }); go(Math.min(most, at + (mid > CRAWL ? 2 : 1))); return true;
  }
  private next() { this.stage = this.stage === 'picture' ? 'load' : 'done'; this.from = []; }
}
/** Lets a frame through or not, so that the picture is drawn no more often than asked. */
export class Beat {
  private last = -1e9;
  /** t: this moment (ms). fps: the most frames a second, or 0 for as many as the screen shows. */
  due(t: number, fps: number): boolean { if (!fps) { this.last = t; return true; } const gap = 1000 / fps, since = t - this.last; if (since < gap - 2) return false; this.last = since > gap * 2 ? t : this.last + gap; return true; }
}

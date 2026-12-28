/**
 * When the game puts the car back on the road by itself, and when it only offers to. A car that is flipped, on its side or in the air is left
 * to tumble, in races too; once it lies still the respawn button calls for attention. Water, falling under the ground and being off the road
 * in a race still put it back by themselves.
 */
export interface Lie {
  /** The roof points up, more or less. */ upright: boolean;
  /** Wheels touching something. */ wheels: number;
  /** Over a road surface, at its height. */ road: boolean;
  /** In the water. */ sunk: boolean;
  /** Metres above the ground (below it when negative). */ above: number;
  race: boolean;
  /** Metres a second, and radians a second. */ speed: number; turning: number;
}
/** Under the ground by more than this (m), it has fallen through. */
export const UNDER = -1.2;
/** How long each lasts before the car is put back, in seconds. */
export const WAIT = { under: 0.6, sunk: 1.6, race: 2.5 } as const;
/** Slower than this counts as lying still, and for this long before the button calls. */
export const STILL = { speed: 0.5, turning: 0.35, seconds: 0.7 } as const;

export class Wreck {
  private off = 0; private still = 0;
  /** The car can't drive on by itself and has come to rest: the respawn button should glow. */
  calling = false;
  clear() { this.off = this.still = 0; this.calling = false; }
  /** True when the car is to be put back now. */
  step(l: Lie, dt: number): boolean {
    // Flipped, on its side, or with no wheel on anything: hung up on a barrier, or in the air.
    const helpless = !l.upright || l.wheels === 0, resting = helpless && l.speed < STILL.speed && l.turning < STILL.turning;
    this.still = resting ? this.still + dt : 0; this.calling = helpless && (this.still >= STILL.seconds || (this.calling && l.speed < STILL.speed * 3)); // once called it stays lit through a small rock
    const under = !l.road && l.above < UNDER, out = l.race && !l.road, wait = under ? WAIT.under : l.sunk ? WAIT.sunk : WAIT.race;
    if (!under && !l.sunk && (!out || l.road)) { this.off = 0; return false; }
    if (!under && !l.sunk && helpless) return false; // tumbling beside the track: the count waits, and goes on once it is back on its wheels
    return (this.off += dt) > wait;
  }
}

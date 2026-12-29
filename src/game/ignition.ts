/** Starting the engine: the dash runs its check and chimes, and unless the vehicle runs on a battery (or on legs) the starter turns it over until it catches. */
import type { Power } from '@thebooleanjulian/world/traffic/designs.ts';

export const hasStarter = (p: Power) => p === 'petrol' || p === 'diesel' || p === 'hybrid';
/** Seconds of cranking when a drive begins: a diesel takes a little longer. */
export const crankFor = (p: Power) => (!hasStarter(p) ? 0 : p === 'diesel' ? 1.25 : 0.95);
/** Between turning the key and the starter: the chime sounds first. */
export const KEY = 0.3;

export class Ignition {
  private left = 0; private crank = 0; private was = false; private asked = false;
  /** A new drive: the engine is started as soon as the world moves. */
  turn(p: Power) { this.crank = crankFor(p); this.left = this.crank ? this.crank + KEY : 0; this.asked = p !== 'none'; }
  /** Another vehicle is taken. On the road its engine has to be started too; choosing in the garage is silent, and so is the same one being fitted again. */
  change(p: Power, playing: boolean, same: boolean) { if (playing && !same) this.turn(p); }
  /** The engine isn't running yet. */
  get starting() { return this.left > 0; }
  /** restarting: a stalled engine is being started again. Says whether the starter turns now, whether the chime sounds, and whether the engine has just caught. */
  step(dt: number, p: Power, restarting: boolean): { cranking: boolean; chime: boolean; caught: boolean } {
    const chime = p !== 'none' && (this.asked || (restarting && !this.was)); this.asked = false; this.was = restarting;
    const before = this.left; this.left = Math.max(0, this.left - dt);
    return { cranking: hasStarter(p) && (restarting || (this.left > 0 && this.left <= this.crank)), chime, caught: before > 0 && this.left === 0 };
  }
}

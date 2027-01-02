import * as THREE from 'three';
import { onMap, PLOT, within } from './depot.ts';

/**
 * The two cinematic moments at the garage by the road: the car driving in through its doors, and driving out.
 * While one plays the player's controls are replaced and the camera follows a planned path. The path is written
 * in the garage's own measure and relative to the car, so the shot tracks the car wherever it is.
 */
export type Cut = 'in' | 'out';

/** A camera key. Offsets are in metres from the car: along the front, into the building, and above the ground. */
interface Key { t: number; eye: readonly [number, number, number]; aim: readonly [number, number, number]; }

/** In: from the road, past the car's nose at the doors, round to its side inside, and settle behind it. */
const IN: Key[] = [
  { t: 0, eye: [2, -14, 2.4], aim: [0, 0.5, 0.9] },
  { t: 1.8, eye: [0.6, -8, 1.8], aim: [0, 1.2, 0.8] },
  { t: 3.1, eye: [-4, 1, 2.6], aim: [0, 1.5, 0.7] },
  { t: 4.6, eye: [0, -6.5, 2.4], aim: [0, 3, 1] },
];
/** Out: from behind the car inside, past the doors, then pulling back and up into the street. */
const OUT: Key[] = [
  { t: 0, eye: [2.8, 5.5, 1.8], aim: [0, -3, 1] },
  { t: 2, eye: [6, -1, 2.2], aim: [0, -3.5, 0.9] },
  { t: 3.6, eye: [11, -11, 4.5], aim: [0, -6, 0.8] },
  { t: 5, eye: [8.5, -22, 9], aim: [0, -6.5, 1.5] },
];
const PATH: Record<Cut, Key[]> = { in: IN, out: OUT };
/** The lens field of view (degrees) while a moment plays. */
const FOV = 50;
/** Seconds to ease from the drive's own view into the moment, and from it back out at the end. */
const FADE_IN = 0.6, FADE_OUT = 0.9;
/** Seconds before a key or tap may skip it, so the key that drove in does not end it at once. */
const SKIP_AFTER = 0.6;
/** A car that moved further than this in one frame was put down, not driven. */
const PUT_DOWN = 6;
/** Below this speed (m/s) a car counts as stopped. */
const STILL = 0.5;

const ease = (x: number) => { const k = Math.max(0, Math.min(1, x)); return k * k * (3 - 2 * k); };

/** The two keys round time t, and how far between them (eased). */
function sample(keys: Key[], t: number): { eye: number[]; aim: number[] } {
  let i = 0;
  while (i < keys.length - 2 && t > keys[i + 1].t) i++;
  const a = keys[i], b = keys[i + 1], k = ease((t - a.t) / (b.t - a.t));
  const mix = (p: readonly number[], q: readonly number[]) => p.map((v, j) => v + (q[j] - v) * k);
  return { eye: mix(a.eye, b.eye), aim: mix(a.aim, b.aim) };
}

/**
 * Whether the car has just gone in through the doors (`now` inside) or out of them. It must be moving and have moved on
 * from where it was; a car put down in the garage by the menu or a reset is not driven in, so it gets no moment.
 */
export function crossing(was: boolean, now: boolean, moved: number, speed: number): Cut | null {
  if (was === now || moved > PUT_DOWN || speed < STILL) return null;
  return now ? 'in' : 'out';
}

export class Cutscene {
  /** Which moment is playing, or null. */
  kind: Cut | null = null;
  private t = 0;
  /** Only to turn a view direction into a rotation. */
  private look = new THREE.PerspectiveCamera();

  get on() { return this.kind !== null; }
  private get total() { return PATH[this.kind ?? 'in'].at(-1)!.t; }

  start(kind: Cut) { this.kind = kind; this.t = 0; }

  /** Moves the clock on. True on the frame the moment ends. */
  step(dt: number): boolean {
    if (!this.kind) return false;
    this.t += dt;
    if (this.t < this.total) return false;
    this.kind = null;
    return true;
  }

  /** Ends the moment now, if it has run long enough to be skipped. True when it ended. */
  skip(): boolean {
    if (!this.kind || this.t < SKIP_AFTER) return false;
    this.kind = null;
    return true;
  }

  /**
   * What the car is given while the moment plays. Inside, it brakes to a stop and is held still. Out, it rolls on through
   * the doors if it is going forward; reversing out, it is let coast, so the car is never driven back in.
   */
  controls<C extends { steer: number; throttle: number; brake: number; handbrake: boolean }>(base: C, speed: number, forward: boolean): C {
    if (this.kind === 'in') return { ...base, steer: 0, throttle: 0, brake: speed > STILL ? 1 : 0, handbrake: speed <= STILL };
    return { ...base, steer: 0, throttle: forward && speed < 4 ? 0.35 : 0, brake: 0, handbrake: false };
  }

  /**
   * Points the camera along the path. The camera reads the drive's own view first, and the moment blends from it at the
   * start and back into it at the end, so the hand-over shows no jump. `car` is the car's world position; `ground` the
   * height of the ground under it.
   */
  aim(cam: THREE.PerspectiveCamera, car: { x: number; z: number }, ground: number) {
    if (!this.kind) return;
    const here = within(PLOT, car.x, car.z), s = sample(PATH[this.kind], this.t);
    const world = (p: number[]) => { const w = onMap(PLOT, here.x + p[0], here.y + p[1]); return new THREE.Vector3(w.x, ground + p[2], w.z); };
    const eye = world(s.eye), target = world(s.aim);
    this.look.position.copy(eye); this.look.up.set(0, 1, 0); this.look.lookAt(target);
    const w = Math.min(ease(this.t / FADE_IN), ease((this.total - this.t) / FADE_OUT));
    const from = cam.position.clone(), fromQ = cam.quaternion.clone(), fromFov = cam.fov;
    cam.position.lerpVectors(from, eye, w);
    cam.quaternion.slerpQuaternions(fromQ, this.look.quaternion, w);
    cam.fov = fromFov + (FOV - fromFov) * w;
    cam.updateProjectionMatrix();
  }
}

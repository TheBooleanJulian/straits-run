/**
 * The light the brake lamps leave behind: a translucent red band from each one, following it through a bend and fading over its length and with
 * time. Trail keeps the points; BrakeTrail draws them. Only the picture: nothing here touches the driving.
 */
import { SHELLS } from '@thebooleanjulian/world/vehicle/shell.ts';
import type { Design } from '@thebooleanjulian/world/traffic/designs.ts';
import * as THREE from 'three';
import { Ribbons, type Knot } from './ribbon.ts';

type V = { x: number; y: number; z: number };
/** How long the light hangs in the air (s), the most points one lamp keeps, and the slowest speed that leaves any (m/s). */
export const LIFE = 1.1, MOST = 44, SLOWEST = 1.5;
/** Its colour, how strong it is at the lamp, and how much it hides for that. It hides more than it lights up: red light added to a pale evening road only makes it peach. */
const TINT = [0.85, 0, 0] as const, STRONG = 0.72, HIDE = 1.15, /** Farther than this in a frame, the car was put somewhere else. */ JUMP = 8;
interface Point extends V { born: number; /** 0 where a band starts, so two presses of the brake are never joined up. */ on: number; wide: number }

export class Trail {
  private points: Point[] = []; private live = false;
  clear() { this.points = []; this.live = false; }
  /** t: seconds. lamp: where it is now. speed: m/s. */
  step(t: number, lamp: V, braking: boolean, speed: number): readonly Point[] {
    const p = this.points, head = p[p.length - 1], far = head ? Math.hypot(lamp.x - head.x, lamp.y - head.y, lamp.z - head.z) : 0; if (this.live && far > JUMP) this.clear();
    if (braking && speed > SLOWEST) {
      const add = (on: number) => this.points.push({ x: lamp.x, y: lamp.y, z: lamp.z, born: t, on, wide: 0.2 + 0.03 * Math.random() });
      if (!this.live) { const old = this.points[this.points.length - 1]; if (old) old.on = 0; add(0); add(1); this.live = true; }
      else { const q = this.points, last = q[q.length - 1], before = q[q.length - 2]; Object.assign(last, { x: lamp.x, y: lamp.y, z: lamp.z, born: t }); // the head stays on the lamp
        if (Math.hypot(last.x - before.x, last.y - before.y, last.z - before.z) > Math.max(0.2, (speed * LIFE) / (MOST - 8))) add(0.78 + 0.22 * Math.random()); }
    } else this.live = false;
    while (this.points.length && t - this.points[0].born > LIFE) this.points.shift(); if (this.points.length > MOST) this.points.splice(0, this.points.length - MOST); if (this.points[0]) this.points[0].on = 0;
    return this.points;
  }
}
/** The colour on the screen (0 to 1) with the freshest light in front of something this bright (before tone mapping), as the renderer's film curve (ACES) shows it. For the checks. */
export function seenOver(behind: readonly [number, number, number]): number[] {
  const [r, g, b] = behind.map((v, i) => (v * (1 - STRONG * HIDE) + TINT[i] * STRONG) / 0.6), film = (v: number) => (v * (v + 0.0245786) - 0.000090537) / (v * (0.983729 * v + 0.432951) + 0.238081);
  const x = film(0.59719 * r + 0.35458 * g + 0.04823 * b), y = film(0.076 * r + 0.90834 * g + 0.01566 * b), z = film(0.0284 * r + 0.13383 * g + 0.83777 * b);
  return [1.60475 * x - 0.53108 * y - 0.07367 * z, -0.10208 * x + 1.10813 * y - 0.00605 * z, -0.00327 * x - 0.07276 * y + 1.07602 * z].map(v => { const c = Math.min(1, Math.max(0, v)); return c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055; });
}
/** How strong the light still is, by its age: full at the lamp, nothing at the end. */
export const fade = (age: number) => Math.max(0, 1 - age / LIFE) ** 1.6;

/** Where a vehicle drawn as traffic is has its brake lamps, in metres: out from the middle, up from the road, back from its own middle. A two-wheeler has one. */
export function lampsOf(d: Design, two: boolean): V[] {
  const b = d.body as { W?: number; L?: number; rear?: { c: string; x: number[]; y: number[] }[] }, back = (b.L ?? 1.9) / 2, half = (b.W ?? 2.3) / 2; if (two) return [{ x: 0, y: 0.75, z: back }];
  const p = b.rear?.filter(o => o.c === 'tail').sort((m, n) => n.x[1] - m.x[1])[0], x = p ? Math.min(half - 0.08, p.x[0] * 0.4 + p.x[1] * 0.6) : half - 0.16, y = p ? (p.y[0] + p.y[1]) / 2 : d.group === 'lorry' || d.group === 'bus' ? 0.95 : 0.78;
  return [-1, 1].map(s => ({ x: s * x, y, z: back }));
}
/** The middle of each side's lamps among points of a car's lit red glass, in its own axes. The high lamp in the rear window is on the middle line and doesn't count; nor do the reflectors low on the bumper. */
export function middles(all: Iterable<V>): V[] | null {
  const outer = [...all].filter(p => Math.abs(p.x) >= 0.3 && p.z >= 0), top = Math.max(...[-1, 1].map(s => outer.reduce((m, p) => p.x * s > 0 ? Math.max(m, p.y) : m, -9))), points = outer.filter(p => p.y > top - 0.26);
  const sides = [-1, 1].map(() => ({ lo: [9, 9, 9], hi: [-9, -9, -9] })); for (const p of points) { const s = sides[p.x < 0 ? 0 : 1]; [p.x, p.y, p.z].forEach((v, i) => { s.lo[i] = Math.min(s.lo[i], v); s.hi[i] = Math.max(s.hi[i], v); }); }
  return sides.some(s => s.hi[0] < -8) ? null : sides.map(({ lo, hi }) => ({ x: (lo[0] + hi[0]) / 2, y: (lo[1] + hi[1]) / 2, z: hi[2] }));
}
/** The same on a car with a body of its own, dents and all, counted from its centre of mass. id: its design. cg: how high that is. */
export function lampsOn(model: { group: THREE.Object3D }, id: string, length: number, cg: number): V[] {
  const lit = (model as unknown as { tail?: THREE.Material }).tail, home = model.group.matrixWorld.clone().invert(), at = new THREE.Vector3(), seen: V[] = [];
  if (lit) model.group.traverse(o => { if (!(o instanceof THREE.Mesh) || o.material !== lit) return; const p = o.geometry.attributes.position, by = home.clone().multiply(o.matrixWorld); for (let i = 0; i < p.count; i++) seen.push({ ...at.fromBufferAttribute(p, i).applyMatrix4(by) }); });
  const [x, y] = (SHELLS[id] ?? SHELLS.aldis).rear; return middles(seen) ?? [-1, 1].map(s => ({ x: s * x, y: y - cg, z: length / 2 }));
}

export class BrakeTrail {
  private bands = new Ribbons(2, MOST, HIDE); private trails = [new Trail(), new Trail()]; readonly mesh = this.bands.mesh; /** Points in the air, for the checks. */ live = 0;
  clear() { for (const t of this.trails) t.clear(); this.bands.clear(); this.live = 0; }
  /** t: seconds. lamps: in the world, one or two. */
  update(t: number, lamps: readonly V[], braking: boolean, speed: number) {
    let live = 0; this.trails.forEach((trail, k) => { const at = lamps[k] ?? lamps[0], points = trail.step(t, at, braking && k < lamps.length, speed); live += points.length;
      this.bands.set(k, points.map((p): Knot => { const f = fade(t - p.born); return { x: p.x, y: p.y, z: p.z, wide: p.wide + 0.2 * (1 - f), strong: STRONG * p.on * f, tint: TINT }; })); });
    if (live || this.live) this.bands.done(live > 0); this.live = live;
  }
}

/**
 * What the boost is on each sort of vehicle, and how it looks. An engine burns nitrous oxide, with a flame at the exhaust; a battery car empties a
 * supercapacitor, with arcs round its back wheels. The rules (what it costs, how long it lasts) are in game/gamify.ts and are the same for both.
 */
import type { Power } from '@thebooleanjulian/world/traffic/designs.ts';
import { Ribbons, type Knot } from './ribbon.ts';

export type BoostKind = 'nitrous' | 'capacitor';
export const boostOf = (p: Power): BoostKind => (p === 'ev' || p === 'none' /* scooters and bicycles: nothing to burn */ ? 'capacitor' : 'nitrous');
/** What the player reads. */
export const BOOST_NAME: Record<BoostKind, string> = { nitrous: 'Nitro', capacitor: 'Supercapacitor' };
/** A note written for nitro, said for what this vehicle has. */
export const inWords = (text: string, k: BoostKind) => k === 'nitrous' ? text : text.replace(/nitro/gi, w => (w[0] === 'N' ? 'Supercapacitor' : 'supercapacitor charge'));

type V = { x: number; y: number; z: number };
const PIPES = 2, FLAME = 7, ARCS = 9, ZIG = 14;
const mix = (a: readonly number[], b: readonly number[], k: number) => a.map((v, i) => v + (b[i] - v) * k) as [number, number, number];
/** Blue where the gas burns hottest, at the pipe, then violet, then orange at the tip. */
const HOT = [0.5, 1.3, 4.2] as const, MID = [2.4, 0.9, 2.6] as const, TIP = [3.2, 0.95, 0.15] as const, CORE = [3, 3.4, 4.4] as const, ARC = [0.45, 1.7, 4.2] as const;

export class BoostLook {
  private flames = new Ribbons(PIPES * 2, FLAME, 0.3); private arcs = new Ribbons(ARCS, ZIG, 0); readonly meshes = [this.flames.mesh, this.arcs.mesh]; private power = 0; private next = 0; private zigs: V[][] = [];
  /** How far the flame or the arcs are out, 0 to 1. */
  get strength() { return this.power; }
  clear() { this.power = 0; this.flames.clear(); this.arcs.clear(); }
  /**
   * t: seconds. kind: what is burning now, or null. size: the vehicle's length and width, and how high its middle is; crushed: how far its back is pushed in.
   * out: from the vehicle's own axes (from its middle; -z forward) to the world. calm: hold the light steady, for players who asked for less motion.
   */
  update(t: number, dt: number, kind: BoostKind | null, size: { length: number; width: number; cg: number; wheelbase: number; radius: number }, crushed: number, out: (p: V) => V, calm: boolean) {
    if (!kind && !this.power) return; this.power = Math.max(0, Math.min(1, this.power + (kind ? dt * 9 : -dt * 7))); if (!this.power) return this.clear();
    const shake = (n: number) => (calm ? 0 : Math.sin(t * 61 + n * 2.1) * 0.5 + Math.sin(t * 97 + n * 5.3) * 0.5), back = size.length / 2 - crushed, thin = size.width < 1;
    if (kind) { this.gas = kind === 'nitrous'; } const flame = this.gas;
    for (let k = 0; k < PIPES; k++) { const x = thin ? 0.16 : (k ? 1 : -1) * size.width * 0.27, y = (thin ? 0.38 : 0.3) - size.cg, long = (0.95 + 0.22 * shake(k)) * this.power, show = flame && !(thin && k);
      const plume = (reach: number, wide: number, core: boolean): Knot[] => show ? Array.from({ length: FLAME }, (_, i) => { const u = i / (FLAME - 1), p = out({ x: x + 0.03 * shake(k + i) * u, y: y + 0.1 * u * u + 0.025 * shake(i * 3 + k) * u, z: back - 0.04 + reach * long * u }); return { ...p, wide: wide * (0.55 + 1.1 * Math.sin(Math.PI * Math.min(1, u * 0.8 + 0.18))) * (1 - u * 0.55), strong: (core ? 0.95 : 0.8) * this.power * (1 - u) ** 0.8, tint: core ? CORE : u < 0.4 ? mix(HOT, MID, u / 0.4) : mix(MID, TIP, (u - 0.4) / 0.6) }; }) : [];
      this.flames.set(k * 2, plume(1, 0.26, false)); this.flames.set(k * 2 + 1, plume(0.42, 0.11, true)); }
    this.flames.done(flame);
    if (this.gas) return this.arcs.done(false);
    // Each arc is a new jagged line many times a second, from a wheel or the sill to somewhere on the back of the car.
    if (t >= this.next || !this.zigs.length) { this.next = t + (calm ? 0.4 : 0.045); const r = (a: number) => (Math.random() - 0.5) * 2 * a, w = size.width / 2 + 0.05, floor = -size.cg;
      this.zigs = Array.from({ length: ARCS }, (_, n) => { const s = n % 2 ? 1 : -1, a = n < 4 ? { x: s * w, y: floor + size.radius + r(size.radius * 0.8), z: size.wheelbase / 2 + r(size.radius) } : { x: s * w * 0.7, y: floor + 0.35 + r(0.12), z: back + 0.05 }, b = n < 4 ? { x: s * w * (0.75 + Math.random() * 0.25), y: floor + 0.45 + Math.random() * 0.4, z: back + 0.06 } : { x: -s * w * Math.random(), y: floor + 0.3 + Math.random() * 0.5, z: back + 0.12 };
        return Array.from({ length: ZIG }, (_, i) => { const u = i / (ZIG - 1), j = 0.055 * Math.sin(Math.PI * u); return { x: a.x + (b.x - a.x) * u + r(j), y: a.y + (b.y - a.y) * u + r(j), z: a.z + (b.z - a.z) * u + r(j) }; }); }); }
    this.zigs.forEach((z, n) => this.arcs.set(n, z.map((p, i): Knot => ({ ...out(p), wide: n % 3 ? 0.022 : 0.04, strong: this.power * (i === ZIG - 1 ? 0.25 : 1), tint: ARC })))); this.arcs.done(true);
  }
  private gas = true;
}

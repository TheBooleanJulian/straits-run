import type { Hit, Strip } from '../roads/strip.ts';
import { lanesAt } from '../roads/strip.ts';
import type { Racer, Traffic, Vehicle } from '../traffic/traffic.ts';
import type { Network } from './network.ts';
import { progress, spotAt } from '../roads/route.ts';
import { guide, plan, type Route } from './route.ts';
import type { Course } from './routes.ts';

/** Rivals, quickest first. top is their speed on a clear road, in m/s. */
const RIVALS = [{ name: 'Farah', paint: 0xd8232a, top: 55 }, { name: 'Wei Jie', paint: 0xf2b705, top: 53 }, { name: 'Arjun', paint: 0x18a05a, top: 51 }, { name: 'Mei', paint: 0xe85fb0, top: 49 }, { name: 'Daniel', paint: 0xf26a1b, top: 46.5 }];
const ROW = 11, COUNTDOWN = 3;
export interface Standing { name: string; you: boolean; d: number; time: number | null }

/** One race from A to B: the start, the order, the clock and the finish. */
export class Race {
  readonly course: Course; readonly route: Route; readonly rivals: { car: Vehicle; racer: Racer; time: number | null }[];
  /** Counts up from minus the countdown; the race starts at 0. */
  clock = -COUNTDOWN; d: number; lost = 0; finish: number | null = null; overtook = 0; private place: number;
  readonly grid: { strip: Strip; s: number; lane: number };
  constructor(net: Network, course: Course, traffic: Traffic) {
    this.course = course; this.route = plan(net, course.from, course.to); traffic.retire(); const first = this.route.legs[0], lanes = lanesAt(first.strip, first.a);
    const slot = (k: number) => ({ d: (RIVALS.length - k) * ROW, lane: Math.min(lanes - 1, k % 2) }); /* two by two, with the player at the back */
    this.rivals = RIVALS.map((r, k) => { const racer: Racer = { ...r, route: this.route, leg: 0, push: 1, held: true }; return { racer, car: traffic.enter(racer, slot(k).d, slot(k).lane), time: null }; });
    const me = slot(RIVALS.length), p = spotAt(this.route, me.d); this.grid = { strip: p.strip, s: p.s, lane: me.lane }; this.d = me.d; this.place = RIVALS.length + 1;
  }
  get started() { return this.clock >= 0; }
  get left() { return Math.max(0, this.route.length - this.d); }
  private along(c: Vehicle, racer: Racer) { const l = this.route.legs[racer.leg]; return l.strip === c.strip ? l.at + c.s - l.a : l.at; }
  /** Call once per physics step, with the roads under the player. */
  step(dt: number, hits: Hit[]) {
    const was = this.clock; this.clock += dt; if (was < 0 && this.clock >= 0) for (const r of this.rivals) r.racer.held = false;
    const now = progress(this.route, hits, this.d); if (now === null) this.lost += dt; else { this.d = now; this.lost = 0; }
    for (const r of this.rivals) { const d = this.along(r.car, r.racer); if (r.time === null && d >= this.route.length) { r.time = this.clock; r.racer.top = 24; } r.racer.push = Math.max(0.93, Math.min(1.07, 1 - (d - this.d) / 7000)); }
    if (this.finish === null && this.started && this.d >= this.route.length) this.finish = this.clock;
    const place = this.position; if (this.clock > 2 && place < this.place && this.finish === null) this.overtook = this.clock; this.place = place;
  }
  get standings(): Standing[] {
    const all: Standing[] = [{ name: 'You', you: true, d: this.d, time: this.finish }, ...this.rivals.map(r => ({ name: r.racer.name, you: false, d: this.along(r.car, r.racer), time: r.time }))];
    return all.sort((a, b) => a.time !== null || b.time !== null ? (a.time ?? Infinity) - (b.time ?? Infinity) : b.d - a.d);
  }
  get position() { return this.standings.findIndex(s => s.you) + 1; }
  get next() { return guide(this.route, this.d); }
  /** Where to put the player back: the last place on the route. */
  get back() { return spotAt(this.route, Math.min(this.d, this.route.length - 1)); }
}
export const clockText = (t: number) => { const c = Math.max(0, Math.round(t * 100)); return `${Math.floor(c / 6000)}:${String(Math.floor(c / 100) % 60).padStart(2, '0')}.${String(c % 100).padStart(2, '0')}`; };

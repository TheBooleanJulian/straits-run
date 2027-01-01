import type { Hit, Strip } from '@thebooleanjulian/world/roads/strip.ts';
import { lanesAt } from '@thebooleanjulian/world/roads/strip.ts';
import type { Racer, Traffic, Vehicle } from '@thebooleanjulian/world/traffic/traffic.ts';
import type { Network } from '@thebooleanjulian/world/game/network.ts';
import { progress, spotAt } from '@thebooleanjulian/world/roads/route.ts';
import { guide, plan, type Route } from './route.ts';
import type { Course } from './routes.ts';
import { RIVALS } from '@thebooleanjulian/world/traffic/rivals.ts';

const ROW = 11, COUNTDOWN = 3;
/** gap: seconds between this one and the player: how long after the one in front passed a spot the other did. Null at first, and for the player. */
export interface Standing { name: string; you: boolean; d: number; time: number | null; gap: number | null }
/** When someone passed each spot of the route, noted every few metres. */
export class Trace {
  private d: number[] = []; private t: number[] = [];
  note(d: number, t: number) { const n = this.d.length; if (n && d < this.d[n - 1] + 4) return; this.d.push(d); this.t.push(t); }
  /** The time they were at d, or null if they haven't been, or started ahead of it. */
  at(d: number): number | null { const { d: a, t } = this; let lo = 0, hi = a.length - 1; if (hi < 0 || d < a[0] || d > a[hi]) return null; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (a[m] > d) hi = m; else lo = m; } return hi === lo ? t[lo] : t[lo] + ((t[hi] - t[lo]) * (d - a[lo])) / (a[hi] - a[lo]); }
}

/** Off the route for this long (s) before coming back anywhere on it counts; a shorter gap is a bump or a wide line, and only the road close by will do. */
const AWAY = 1;
/** Where someone who left the route is on it again, wherever that is: they need not go back to where they left it. Null while they are on none of its roads. */
export function rejoin(r: Route, hits: Hit[], before: number): number | null {
  let best: number | null = null; for (const h of hits) for (const l of r.legs) { if (l.strip !== h.strip || h.s < l.a || h.s > l.b) continue; const d = l.at + h.s - l.a; if (best === null || Math.abs(d - before) < Math.abs(best - before)) best = d; } return best;
}
/** Another player in a versus race. lost: seconds since they were last on the route. */
export interface Foe { id: number; name: string; d: number; time: number | null; trace: Trace; lost: number }
/** A versus race: the player's place on the grid, the others in it, and when it starts, on this page's clock (ms). lock: the vehicle everyone must race in, when the host has locked one. */
export interface Versus { slot: number; foes: { id: number; name: string }[]; go: number; lock?: string }
/** One race from A to B: the start, the order, the clock and the finish. */
export class Race {
  readonly course: Course; readonly route: Route; readonly rivals: { car: Vehicle; racer: Racer; time: number | null; trace: Trace }[]; private trace = new Trace();
  /** Counts up from minus the countdown; the race starts at 0. */
  clock = -COUNTDOWN; d: number; lost = 0; finish: number | null = null; /** The player's time by the server's clock, once it has said: the others' times are by that clock too, so a close finish comes out the same on every page. */ official: number | null = null; overtook = 0; readonly versus: Versus | null; readonly foes: Foe[]; private place: number;
  readonly grid: { strip: Strip; s: number; lane: number };
  /** What the player is called in the order: their name in versus. */ me = 'You';
  /** pace: how quick the rivals are, so that a race is a race in any vehicle: 1 for a race car (paceFor). */
  constructor(net: Network, course: Course, traffic: Traffic, versus: Versus | null = null, pace = 1) {
    this.course = course; this.versus = versus; const field = versus ? versus.foes.length : RIVALS.length; this.route = plan(net, course.from, course.to); traffic.retire(); const first = this.route.legs[0], lanes = lanesAt(first.strip, first.a);
    const slot = (k: number) => ({ d: (field - k) * ROW, lane: Math.min(lanes - 1, k % 2) }); /* two by two, with the player at the back */
    this.rivals = (versus ? [] : RIVALS).map((r, k) => { const racer: Racer = { name: r.name, paint: r.paint, top: r.top * pace, nerve: r.nerve, design: r.design, route: this.route, leg: 0, push: 1, held: true }; return { racer, car: traffic.enter(racer, slot(k).d, slot(k).lane), time: null, trace: new Trace() }; });
    const me = slot(versus ? versus.slot : field), p = spotAt(this.route, me.d); this.grid = { strip: p.strip, s: p.s, lane: me.lane }; this.d = me.d; this.place = field + 1; this.foes = versus ? versus.foes.map((f, k) => ({ ...f, d: slot(k < versus.slot ? k : k + 1).d /* they are told in the order of the grid, without the player */, time: null, trace: new Trace(), lost: 0 })) : [];
  }
  get started() { return this.clock >= 0; }
  get left() { return Math.max(0, this.route.length - this.d); }
  private along(c: Vehicle, racer: Racer) { const l = this.route.legs[racer.leg]; return l.strip === c.strip ? l.at + c.s - l.a : l.at; }
  /** Call once per physics step, with the roads under the player. */
  step(dt: number, hits: Hit[]) {
    const was = this.clock; this.clock = this.versus ? (performance.now() - this.versus.go) / 1000 /* the same moment for everyone, whatever each page is doing */ : was + dt; if (was < 0 && this.clock >= 0) for (const r of this.rivals) r.racer.held = false;
    for (const f of this.foes) f.lost += Math.max(dt, this.clock - was); /* by the clock, as this page sees nothing of the others while it is paused or hidden, and they may be a long way on when it looks again */
    const now = progress(this.route, hits, this.d) ?? (this.lost > AWAY ? rejoin(this.route, hits, this.d) : null); if (now === null) this.lost += dt; else { this.d = now; this.lost = 0; if (this.started) this.trace.note(now, this.clock); }
    for (const r of this.rivals) { const d = this.along(r.car, r.racer); if (this.started) r.trace.note(d, this.clock); if (r.time === null && d >= this.route.length) { r.time = this.clock; r.racer.top = 24; } r.racer.push = Math.max(0.92, Math.min(1.1, 1 - (d - this.d) / 4000)); }
    if (this.finish === null && this.started && this.d >= this.route.length) this.finish = this.clock;
    const place = this.position; if (this.clock > 2 && place < this.place && this.finish === null) this.overtook = this.clock; this.place = place;
  }
  /** Another player was seen, over these roads. */
  see(id: number, hits: Hit[]) { const f = this.foes.find(o => o.id === id); if (!f) return; const now = progress(this.route, hits, f.d) ?? (f.lost > AWAY ? rejoin(this.route, hits, f.d) : null); if (now !== null) { f.d = now; f.lost = 0; } if (this.started) f.trace.note(f.d, this.clock); }
  /** The server says who is home, and who has left. mine: the player's own time by it (ms), if they are. */
  hear(home: [number, number][], still: number[], mine: number | null = null) { if (mine !== null) this.official = mine / 1000; for (const f of this.foes) { const got = home.find(([id]) => id === f.id); if (got) f.time = got[1] / 1000; } for (let k = this.foes.length - 1; k >= 0; k--) if (this.foes[k].time === null && !still.includes(this.foes[k].id)) this.foes.splice(k, 1); }
  get standings(): Standing[] {
    const gap = (d: number, time: number | null, trace: Trace) => { if (time !== null && this.finish !== null) return Math.abs(time - this.finish); const was = d > this.d ? trace.at(this.d) : this.trace.at(d); return was === null ? null : Math.max(0, this.clock - was); };
    const all: Standing[] = [{ name: this.me, you: true, d: this.d, time: this.finish === null ? null : this.official ?? this.finish, gap: null }, ...this.rivals.map(r => { const d = this.along(r.car, r.racer); return { name: r.racer.name, you: false, d, time: r.time, gap: gap(d, r.time, r.trace) }; }), ...this.foes.map(f => ({ name: f.name, you: false, d: f.d, time: f.time, gap: gap(f.d, f.time, f.trace) }))];
    return all.sort((a, b) => a.time !== null || b.time !== null ? (a.time ?? Infinity) - (b.time ?? Infinity) : b.d - a.d);
  }
  get position() { return this.standings.findIndex(s => s.you) + 1; }
  get next() { return guide(this.route, this.d); }
  /** Where to put the player back: the last place on the route. */
  get back() { return spotAt(this.route, Math.min(this.d, this.route.length - 1)); }
}
/** How quick to make the rivals for a vehicle with this top speed (m/s). */
export const paceFor = (top: number) => Math.max(0.35, Math.min(1.15, top / 62));
export const clockText = (t: number) => { const c = Math.max(0, Math.round(t * 100)); return `${Math.floor(c / 6000)}:${String(Math.floor(c / 100) % 60).padStart(2, '0')}.${String(c % 100).padStart(2, '0')}`; };

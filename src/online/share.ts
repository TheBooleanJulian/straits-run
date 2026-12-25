// One traffic for everyone nearby. Each vehicle is run by the page of the player nearest to it, which tells the others how it is doing; it changes hands as players move about.
import { DESIGNS, size, TAXI_COLOURS, weighted } from '@thebooleanjulian/world/traffic/designs.ts';
import type { News, Traffic, Vehicle } from '@thebooleanjulian/world/traffic/traffic.ts';
import type { Town } from '@thebooleanjulian/world/traffic/town.ts';
import type { Strip } from '@thebooleanjulian/world/roads/strip.ts';
import { kindOf } from '../vehicle/garage.ts';
import { GOODS_MOST, type Goods, type Look, type Report, type ToClient } from '../../shared/online.ts';
import type { Link, Other } from './link.ts';

/** Vehicles this close to another player (metres) are told to them. */
const REACH = 800, /** Those closer than this, five times a second; the rest, and those standing still, once a second. */ CLOSE = 320, QUICK = 190, SLOW = 950, LOOK_AGAIN = 5000;
/** No news for this long (ms), and someone else takes over; for this long, and it is gone. */ const LATE = 3000, LOST = 9000;
/** How many more than it would have by itself a page takes in from others. */ const EXTRA = 70;
interface Me { x: number; z: number; paused: boolean }
interface Told { look: number; at: number; slow: boolean }
export class Shared {
  private link: Link; private sets: [Traffic, Town]; private strips: Strip[]; private places: Map<Strip, number>; private all = new Map<number, { c: Vehicle; set: 0 | 1 }>(); private looks = new Map<number, Look>(); private told = new Map<number, Told>(); private met = new Map<number, number>(); private count = 0; private swept = 0; private me: Me = { x: 0, z: 0, paused: false };
  /** Players whose traffic is not wanted. */ muted: (id: number) => boolean = () => false;
  constructor(link: Link, traffic: Traffic, town: Town, strips: Strip[]) { this.link = link; this.sets = [traffic, town]; this.strips = strips; this.places = new Map(strips.map((s, i) => [s, i])); link.onCars = m => this.hear(m); link.onStart = () => this.begin(); for (const t of this.sets) t.time = () => link.time(); }
  /** A new connection: this page's vehicles get new numbers, and those of others go. */
  private begin() { for (const t of this.sets) { for (const c of [...t.cars]) if (c.from !== undefined) t.forget(c); else c.net = c.turn = undefined; t.left.length = 0; } this.all.clear(); this.looks.clear(); this.told.clear(); this.met.clear(); this.count = 0; }
  private paused(o: Other) { return !!((o.trail[o.trail.length - 1]?.s[6] ?? 0) & 16); }
  /** Everyone else who is driving within reach of here, once their page has had a second to learn of the traffic. */
  private peers(now: number) { const out: Other[] = []; for (const o of this.link.others.values()) { if (!Number.isFinite(o.x) || Math.hypot(o.x - this.me.x, o.z - this.me.z) > REACH * 2) { this.met.delete(o.id); continue; } if (!this.met.has(o.id)) { this.met.set(o.id, now); this.told.clear(); /* they need to hear what everything looks like */ } out.push(o); } for (const id of this.met.keys()) if (!this.link.others.has(id)) this.met.delete(id); return out; }
  private look(c: Vehicle, set: 0 | 1): Look | null { const d = DESIGNS.indexOf(c.model); return d < 0 ? null : [c.net!, set, d, Math.round(c.tint * 1e6) / 1e6, Math.round(c.eager * 100) / 100, c.sign ?? -1, c.service ?? -1, c.ad ?? 0, c.taxi ? (c.taxi.hired ? 2 : 1) : 0]; }
  private report(c: Vehicle): Report {
    const r = (n: number, k: number) => Math.round(n * k) / k, bits = (c.hazard || c.signal < 0 ? 1 : 0) | (c.hazard || c.signal > 0 ? 2 : 0) | (c.braking ? 4 : 0), i = c.loose ? undefined : this.places.get(c.strip);
    return i !== undefined ? [c.net!, c.turn ?? 0, i, r(c.s, 10), r(c.lat, 100), r(c.speed, 100), bits] : [c.net!, c.turn ?? 0, r(c.x, 100), r(c.y, 100), r(c.z, 100), r(Math.atan2(Math.sin(c.yaw), Math.cos(c.yaw)), 1000), r(c.vx, 100), r(c.vz, 100), bits];
  }
  /** What to tell the others now about the vehicles this page runs. */
  goods(now: number, me: Me): Goods {
    this.me = me; const peers = this.peers(now), left = this.sets.flatMap(t => t.left.splice(0)); for (const n of left) { this.all.delete(n); this.looks.delete(n); this.told.delete(n); }
    if (!peers.length) return {}; const awake = peers.filter(o => !this.paused(o) && now - this.met.get(o.id)! > 1000 && !this.muted(o.id)), out: Required<Goods> = { c: [], k: [], g: [], x: left.slice(0, GOODS_MOST) }, near: { c: Vehicle; set: 0 | 1; d: number }[] = [];
    this.sets.forEach((t, set) => { for (const c of t.cars) { if (c.from !== undefined || c.racer || c.parked) continue; let d = Infinity; for (const o of peers) d = Math.min(d, Math.hypot(o.x - c.x, o.z - c.z)); if (d < REACH) near.push({ c, set: set as 0 | 1, d }); } }); near.sort((a, b) => a.d - b.d);
    for (const { c, set, d } of near) { if (out.c.length >= GOODS_MOST - 5) break;
      c.net ??= this.link.me * 1e6 + ++this.count; const told = this.told.get(c.net), since = told ? now - told.at : Infinity, to = this.heir(c, awake, me); this.all.set(c.net, { c, set });
      if (to === null && since < (d < CLOSE && c.speed > 0.3 ? QUICK : told && !told.slow && c.speed <= 0.3 ? QUICK : SLOW)) continue;
      const again = !told || now - told.look > LOOK_AGAIN || to !== null; if (again) { const k = this.look(c, set); if (!k) { c.net = undefined; continue; } out.k.push(k); this.looks.set(c.net, k); } this.told.set(c.net, { look: again ? now : told!.look, at: now, slow: c.speed <= 0.3 });
      out.c.push(this.report(c)); if (to !== null) { c.turn = (c.turn ?? 0) + 1; out.g.push([c.net, to, c.turn]); this.give(c, to, out.c[out.c.length - 1]); } }
    return { ...(out.c.length && { c: out.c }), ...(out.k.length && { k: out.k }), ...(out.g.length && { g: out.g }), ...(out.x.length && { x: out.x }) };
  }
  /** Who should run it instead, if anyone: someone clearly nearer, or anyone at all once this player has paused. */
  private heir(c: Vehicle, awake: Other[], me: Me): number | null { let best: number | null = null, far = me.paused ? REACH : Math.hypot(c.x - me.x, c.z - me.z) * 0.75 - 25; for (const o of awake) { const d = Math.hypot(o.x - c.x, o.z - c.z); if (d < far) { far = d; best = o.id; } } if (best === null) return null; return this.sets[this.all.get(c.net!)?.set ?? 0].portable(c) ? best : null; }
  private give(c: Vehicle, to: number, r: Report) { c.from = to; c.news = this.news(r, this.link.time()); c.news.fresh = false; }
  private news(r: Report, w: number, was?: News): News {
    const gap = was?.gap ?? { x: 0, y: 0, z: 0, yaw: 0 }; if (r.length === 7) return { w, strip: this.strips[r[2]] ?? null, s: r[3], lat: r[4], v: r[5], x: 0, y: 0, z: 0, yaw: 0, vx: 0, vz: 0, rate: 0, rise: 0, gap, fresh: true };
    const [, , x, y, z, yaw, vx, vz] = r, t = was && !was.strip ? (w - was.w) / 1000 : 0, ok = t > 0.05 && t < 1.5, v = Math.hypot(vx, vz), clamp = (n: number, m: number) => Math.max(-m, Math.min(m, n)); return { w, strip: null, s: 0, lat: 0, v, x, y, z, yaw, vx, vz, rate: ok && v > 0.5 ? clamp(Math.atan2(Math.sin(yaw - was!.yaw), Math.cos(yaw - was!.yaw)) / t, 1.4) : 0, rise: ok ? clamp((y - was!.y) / t, 4) : 0, gap, fresh: true };
  }
  /** Another player's page says how its vehicles are doing. */
  hear(m: Extract<ToClient, { t: 'cars' }>) {
    if (this.muted(m.from)) return; for (const k of m.k ?? []) { this.looks.set(k[0], k); if (this.looks.size > 1500) this.looks.delete(this.looks.keys().next().value!); }
    for (const r of m.c ?? []) { const had = this.all.get(r[0]), c = had?.c; if (!c) { this.bring(m.from, r, m.w); continue; }
      // Whoever took it over last runs it, and at a tie the lower number: both pages decide the same.
      const mine = c.from === undefined, turn = c.turn ?? 0, by = mine ? this.link.me : c.from!; if (r[1] < turn || (r[1] === turn && by !== m.from && by < m.from && (mine || this.link.others.has(by)))) continue; if (c.news && m.w <= c.news.w && c.from === m.from) continue;
      c.from = m.from; c.turn = r[1]; if (mine) c.loose = false; c.news = this.news(r, m.w, c.news); const bits = r[r.length - 1]; c.hazard = (bits & 3) === 3; c.signal = c.hazard ? 0 : bits & 1 ? -1 : bits & 2 ? 1 : 0; c.braking = !!(bits & 4); }
    for (const [net, to, turn] of m.g ?? []) { const c = this.all.get(net)?.c; if (!c || turn < (c.turn ?? 0)) continue; c.turn = turn; if (to !== this.link.me) c.from = to; else if (c.from !== undefined && !this.take(c)) this.drop(net, false); }
    for (const net of m.x ?? []) { this.looks.delete(net); this.drop(net, true); }
  }
  private take(c: Vehicle) { const had = this.all.get(c.net!); if (!had || !this.sets[had.set].seize(c)) return false; this.told.delete(c.net!); return true; }
  /** quiet: the others know already. */
  private drop(net: number, quiet: boolean) { const had = this.all.get(net); if (!had) return; this.all.delete(net); this.told.delete(net); this.sets[had.set].forget(had.c, quiet); }
  private bring(from: number, r: Report, w: number) {
    const k = this.looks.get(r[0]), model = k && DESIGNS[k[2]]; if (!k || !model) return; const set = k[1] as 0 | 1, t = this.sets[set] as Traffic; if (r.length === 7 && (set === 1 || !this.strips[r[2]]) || t.cars.length > t.target + EXTRA) return;
    const { length, width } = size(model), c = { id: 0, net: r[0], turn: r[1], from, news: this.news(r, w), kind: kindOf(model), model, tint: k[3], eager: k[4], length, width, spots: [], speed: 0, strip: this.strips[r.length === 7 ? r[2] : 0], s: 0, lat: 0, lane: 0, want: 0, accel: 0, braking: !!(r[r.length - 1] & 4), signal: 0, x: 0, y: 0, z: 0, yaw: 0, pitch: 0, loose: false, still: 0, body: null, vx: 0, vz: 0, nextLook: 0, seen: new Set(), exit: false, pinned: false, ride: 0, filter: false, town: kindOf(model).id === 'bicycle' || kindOf(model).id === 'pmd', roll: 0, hazard: false, ox: 0, oz: 0, pts: [], halts: [], turns: [] } as unknown as Vehicle;
    if (k[5] >= 0) c.sign = k[5]; if (k[6] >= 0) c.service = k[6]; c.ad = k[7]; if (k[8]) c.taxi = { paint: weighted(TAXI_COLOURS, (c.tint * 7919) % 1).hex, hired: k[8] === 2, stopAt: null, wait: 0 };
    t.welcome(c); if (Math.hypot(c.x - this.me.x, c.z - this.me.z) > (set ? 420 : 950)) { t.forget(c); return; } this.all.set(r[0], { c, set });
    // Two players' traffic meeting for the first time can be in the same spot: the one of the later player gives way.
    for (const o of [...t.cars]) if (o !== c && !o.racer && Math.hypot(o.x - c.x, o.z - c.z) < (o.length + c.length) / 2 + 3 && Math.abs(o.y - c.y) < 3) { if (o.from !== undefined ? o.from <= from : this.link.me < from) { this.drop(r[0], true); return; } if (o.net !== undefined && o.from !== undefined) this.drop(o.net, true); else t.forget(o, false); }
  }
  /** Twice a second: takes over what nobody runs any more, and lets go of what is far away. */
  sweep(now: number, me: Me) {
    this.me = me; if (now - this.swept < 500) return; this.swept = now; const time = this.link.time(now), awake = [...this.link.others.values()].filter(o => Number.isFinite(o.x) && !this.paused(o));
    for (const [net, { c, set }] of [...this.all]) { if (!(this.sets[set] as Traffic).cars.includes(c)) { this.all.delete(net); continue; } if (c.from === undefined) continue; const mine = Math.hypot(c.x - me.x, c.z - me.z), late = time - c.news!.w; if (mine > (set ? 430 : 1000)) { this.drop(net, true); continue; }
      const alone = !this.link.others.has(c.from) || this.link.state !== 'on'; if (late < (alone ? 300 : LATE)) continue; let best = me.paused ? Infinity : mine, who = this.link.me; for (const o of awake) { const d = Math.hypot(o.x - c.x, o.z - c.z); if (d < best) { best = d; who = o.id; } }
      if (who === this.link.me && !me.paused) { c.turn = (c.turn ?? 0) + 1; if (!this.take(c)) this.drop(net, false); } else if (late > LOST) this.drop(net, true); }
    for (const t of this.sets) t.others = awake.filter(o => Math.hypot(o.x - me.x, o.z - me.z) < 2500);
  }
  /** Offline: everything on the road is this page's own again. */
  end() { for (const [net, { c }] of [...this.all]) if (c.from !== undefined && !this.take(c)) this.drop(net, true); this.begin(); for (const t of this.sets) { t.others = []; t.guests = []; } }
  /** How many of the vehicles here others run, for the timings and the tests. */
  get borrowed() { let n = 0; for (const { c } of this.all.values()) if (c.from !== undefined) n++; return n; }
}

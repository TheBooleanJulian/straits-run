// Traffic on ordinary streets: follows the kerbside or the lane its next turn needs, stops at red lights and for whoever is in the way, gives way from
// minor roads, and serves bus stops. Bodies, crashes and tempers are the expressway traffic's own.
import type RAPIER from '@dimforge/rapier3d-compat';
import { EDGE, LANE_W } from '../game/streets.ts';
import { LINE_OFF } from '../game/junctions.ts';
import type { Signal, Stop } from '../game/mapfile.ts';
import { bits } from '../roads/collision.ts';
import { throats } from '../roads/street-chunk.ts';
import { StripIndex, type Strip } from '../roads/strip.ts';
import { pick as pickModel, DESIGNS, size, TAXI_COLOURS, TAXI_MODELS, weighted, type Design } from './designs.ts';
import { busFor, OFF } from './services.ts';
import { KINDS, RIDERS, Traffic, type Kind, type Player, type Vehicle } from './traffic.ts';

/** A square of the map with its streets, lights and bus stops: what Island hands out. */
export interface Block { key: string; strips: Strip[]; tile: { signals: Signal[]; stops: Stop[] } }
/** One street of a trip, driven along the strip (1) or against it (-1). */
interface Leg { strip: Strip; dir: 1 | -1 }
/** cap: how fast the bend here can be taken. */
interface Point { x: number; z: number; y: number; d: number; cap: number }
/** A place to stop: a light (while it isn't green), a give-way line, or a bus stop. */
interface Halt { d: number; light?: Signal; give?: { x: number; z: number; rank: number; strips: Strip[] }; stop?: boolean; done?: boolean; since?: number }
export interface Townsman extends Vehicle { pts: Point[]; at: number; halts: Halt[]; leg: Leg; lat0: number; ended: boolean; dist: number; turns: { from: number; to: number; way: number }[]; /** Pushed off its path by a knock, and easing back. */ ox: number; oz: number; stuck: number; /** Where its last light was, in metres along its path. */ passed: number; /** Whom it waits for (-1: nobody, or the player), and until when it squeezes past those standing still. */ by: number; free: number }
const REACH = 340, GONE = 430, TICK = 0.1, SPEEDS = [15.5, 15, 14, 13, 11.5, 9.5, 5.5], clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const node = (x: number, z: number) => `${Math.round(x * 5)},${Math.round(z * 5)}`;
/** Which way a leg heads where it starts (0) or ends (1). */
function heading(l: Leg, end: 0 | 1): [number, number] { const st = l.strip, i = (l.dir > 0) === (end === 0) ? 0 : st.n - 1; return [st.tx[i] * l.dir, st.tz[i] * l.dir]; }
const lanesOf = (l: Leg, i: number) => (l.dir > 0 ? l.strip.street!.f : l.strip.street!.b)[i];
/** Metres right of the strip's own middle (as it is stored) for a lane counted from the kerb. */
const lateral = (l: Leg, i: number, lane: number) => { const h = l.strip.half[i], k = clamp(lane, 0, Math.max(0, lanesOf(l, i) - 1)); return l.dir > 0 ? -h + EDGE + (k + 0.5) * LANE_W : h - EDGE - (k + 0.5) * LANE_W; };

export class Town extends Traffic {
  declare readonly cars: Townsman[]; /** Parked cars that have been knocked into the road. */ astray: Vehicle[] = []; private streets: StripIndex; private ends = new Map<string, Leg[]>(); private blocks = new Map<string, Block>(); private mouths = new Map<Strip, [number, number]>(); private light: (g: number, axis: number) => 0 | 1 | 2;
  protected override group = bits(32, 0xffff & ~32); // they collide with everything but each other, and keep apart by looking
  constructor(streets: StripIndex, world: RAPIER.World | null, light: (group: number, axis: number) => 0 | 1 | 2, rnd: () => number = Math.random) { super(new StripIndex([]), world, rnd); this.streets = streets; this.index = streets; this.light = light; }
  protected override spots() { return []; }

  add(b: Block) { this.blocks.set(b.key, b); for (const strip of b.strips) for (const l of this.ways(strip)) { const i = l.dir > 0 ? 0 : strip.n - 1, k = node(strip.x[i], strip.z[i]), at = this.ends.get(k); if (at) at.push(l); else this.ends.set(k, [l]); } }
  drop(b: { key: string }) {
    const had = this.blocks.get(b.key); if (!had) return; this.blocks.delete(b.key); const gone = new Set(had.strips); for (const [k, l] of this.ends) { const left = l.filter(o => !gone.has(o.strip)); if (!left.length) this.ends.delete(k); else if (left.length < l.length) this.ends.set(k, left); } for (const s of gone) this.mouths.delete(s);
    for (let i = this.cars.length - 1; i >= 0; i--) if (this.cars[i].leg && gone.has(this.cars[i].leg.strip)) this.remove(i, this.cars[i].from !== undefined);
  }
  /** The ways a street can be driven. */
  private ways(strip: Strip): Leg[] { const t = strip.street!, out: Leg[] = []; if (t.f[0] && t.f[strip.n - 1]) out.push({ strip, dir: 1 }); if (!t.one && t.b[0] && t.b[strip.n - 1]) out.push({ strip, dir: -1 }); return out; }
  private onward(l: Leg): Leg[] { const st = l.strip, i = l.dir > 0 ? st.n - 1 : 0; return (this.ends.get(node(st.x[i], st.z[i])) ?? []).filter(o => o.strip !== st); }
  private mouth(st: Strip) { let m = this.mouths.get(st); if (!m) this.mouths.set(st, (m = throats(this.streets, st))); return m; }
  /** Where to go at the end of a street: mostly straight on and along the bigger road, never doubling back. */
  private follows(service: number, o: Leg): boolean { return !!this.buses?.runs(service, o.strip, 0, o.dir); }
  /** A short street that the route's record leaves out: the service goes on after it. */
  private bridges(service: number, o: Leg): boolean { return o.strip.s[o.strip.n - 1] < 150 && this.onward(o).some(q => this.follows(service, q)); }
  private choose(l: Leg, service?: number): Leg | null {
    // A bus goes the way its service does.
    if (service !== undefined && this.buses) { const next = this.onward(l); let on = next.filter(o => this.follows(service, o)); if (!on.length) on = next.filter(o => this.bridges(service, o)); const [hx, hz] = heading(l, 1); if (on.length) return on.map(o => ({ o, dot: heading(o, 0)[0] * hx + heading(o, 0)[1] * hz })).sort((a, b) => b.dot - a.dot)[on.length > 1 && this.rnd() < 0.4 ? 1 : 0].o; }
    const [hx, hz] = heading(l, 1), rank = l.strip.street!.rank; let all = this.onward(l).map(o => { const [x, z] = heading(o, 0), dot = hx * x + hz * z, r = o.strip.street!.rank; return { o, w: dot < -0.6 ? 0 : (dot > 0.8 ? 3 : 1) * (r <= rank ? 1.4 : r >= 5 && rank < 5 ? 0.25 : 1) * (r === 6 ? 0.05 : 1) }; }).filter(q => q.w > 0);
    const on = all.filter(q => this.onward(q.o).length); if (on.length) all = on; if (!all.length) return null; let r = this.rnd() * all.reduce((a, q) => a + q.w, 0); for (const q of all) if ((r -= q.w) <= 0) return q.o; return all[0].o;
  }
  /** Lays the path along the street the vehicle is on, and round the corner into the next. */
  private extend(c: Townsman) {
    const l = c.leg, st = l.strip, all = st.s[st.n - 1], next = this.choose(l, c.service), last = c.pts[c.pts.length - 1], base = last ? last.d : 0, land = st.land, [hx, hz] = heading(l, 1), end = l.dir > 0 ? st.n - 1 : 0, many = lanesOf(l, end); let way = 0, cut = 0;
    if (next) { const [nx, nz] = heading(next, 0), cross = hx * nz - hz * nx, dot = hx * nx + hz * nz; way = dot > 0.8 ? 0 : cross > 0 ? 1 : -1; /* right is positive */ cut = Math.min(way > 0 ? 9 : way < 0 ? 6 : 4, all * 0.42, next.strip.s[next.strip.n - 1] * 0.42); }
    const kerbside = c.kind.slow || c.town, from = last ? Math.min(c.dist, all * 0.45) : c.dist, lane = way < 0 ? 0 : way > 0 ? many - 1 : kerbside ? 0 : clamp(c.want, 0, many - 1), ease = Math.min(45, Math.max(8, (all - from) * 0.6)); c.want = c.lane = lane;
    // Points along this street, from where the last corner left it to where the next begins, easing across to the lane it needs.
    const stops = Math.max(from + 0.5, all - cut), put = (x: number, z: number, up: number) => { const p = c.pts[c.pts.length - 1], d = p ? p.d + Math.hypot(x - p.x, z - p.z) : base; if (p && d - p.d < 0.05) return; c.pts.push({ x, z, y: up + land.at(x, z), d, cap: 99 }); };
    const place = (s: number, lat: number | null): [number, number, number] => { const q = l.dir > 0 ? s : all - s; let i = 0; while (i < st.n - 2 && st.s[i + 1] < q) i++; const t = clamp((q - st.s[i]) / (st.s[i + 1] - st.s[i] || 1), 0, 1), near = t < 0.5 ? i : i + 1, tx = st.tx[i] + (st.tx[i + 1] - st.tx[i]) * t, tz = st.tz[i] + (st.tz[i + 1] - st.tz[i]) * t, goal = lateral(l, near, lane) - (c.town ? 1.1 * l.dir : 0), u = clamp((s - from) / ease, 0, 1), k = u * u * (3 - 2 * u), r = lat ?? c.lat0 + (goal - c.lat0) * k; return [st.x[i] + (st.x[i + 1] - st.x[i]) * t - tz * r, st.z[i] + (st.z[i + 1] - st.z[i]) * t + tx * r, st.up[i] + (st.up[i + 1] - st.up[i]) * t]; };
    const start = c.pts.length; for (let s = from; s < stops; s += 2.5) put(...place(s, null)); put(...place(stops, null)); const e = c.pts[c.pts.length - 1], dAt = (s: number) => e.d - (stops - s);
    // What it may have to stop for on the way: the light or the give-way line at the end, and bus stops.
    const m = this.mouth(st), mouth = l.dir > 0 ? m[1] : m[0], lit = st.street!.lit & (l.dir > 0 ? 2 : 1), line = all - mouth - 1.8 - (c.kind === RIDERS.moto ? 0 : 0.4), at = (s: number): [number, number] => { const p = place(Math.max(0.1, s), null); return [p[0], p[1]]; };
    if (lit && all > 12) { const light = this.signal(...at(line), hx, hz, st.half[end] + 14) ?? this.signal(st.x[end], st.z[end], hx, hz); /* once through the first light of a wide junction, it drives out of the middle rather than wait there */ if (light && line > from && dAt(line) - c.passed > 48) { c.halts.push({ d: dAt(line), light }); c.passed = dAt(line); } }
    else if (next && all > 14 && line > from) { const others = this.crossing(l, next); if (others.length) { const rank = Math.min(...others.map(o => o.street!.rank)); if (rank < st.street!.rank || (way > 0 && rank <= st.street!.rank)) c.halts.push({ d: dAt(line), give: { x: st.x[end], z: st.z[end], rank, strips: others } }); } }
    if (c.kind.id === 'bus' && c.model.body.type === 'bus' && !c.model.body.school && !c.model.body.hire) for (const b of this.blocks.values()) if (b.strips.includes(st)) for (const o of b.tile.stops) for (let k = start; k < c.pts.length - 6; k += 3) { const p = c.pts[k]; if (Math.hypot(o.x - p.x, o.z - p.z) < 8 && (o.x - p.x) * hz - (o.z - p.z) * hx > 0) { c.halts.push({ d: p.d, stop: true }); break; } }
    // Crossings with lights along the way.
    for (const o of st.street!.cross ?? []) { if (o.zebra) continue; const s = (l.dir > 0 ? o.s : all - o.s) - LINE_OFF - 0.4; if (s < from + 1 || s > stops - 2) continue; const p = place(s, null), q = place(s + 1, null), len = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, light = this.signal(p[0], p[1], (q[0] - p[0]) / len, (q[1] - p[1]) / len, st.half[end] + 8); if (light) c.halts.push({ d: dAt(s), light }); }
    c.halts.sort((a, b) => a.d - b.d);
    if (!next) { c.ended = true; } else {
      // Round the corner: from this lane to the lane the turn leads into, by a curve that leaves along one street and arrives along the other.
      const n = next.strip, i = next.dir > 0 ? 0 : n.n - 1, many2 = Math.max(1, lanesOf(next, i)), into = way < 0 ? 0 : way > 0 ? many2 - 1 : clamp(kerbside ? 0 : lane + Math.max(0, many2 - many), 0, many2 - 1), nAll = n.s[n.n - 1], lat = lateral(next, i, into) - (c.town ? 1.1 * next.dir : 0), q = next.dir > 0 ? cut : nAll - cut; let j = 0; while (j < n.n - 2 && n.s[j + 1] < q) j++;
      const t = clamp((q - n.s[j]) / (n.s[j + 1] - n.s[j] || 1), 0, 1), bx = n.x[j] + (n.x[j + 1] - n.x[j]) * t - n.tz[j] * lat, bz = n.z[j] + (n.z[j + 1] - n.z[j]) * t + n.tx[j] * lat, up2 = n.up[j] + (n.up[j + 1] - n.up[j]) * t, [nx, nz] = [n.tx[j] * next.dir, n.tz[j] * next.dir], up1 = place(stops, null)[2], span = Math.hypot(bx - e.x, bz - e.z), pull = span * (way ? 0.42 : 0.36);
      for (let k = 1; k <= 8; k++) { const u = k / 8, v = 1 - u, a = v * v * v, b = 3 * v * v * u, g = 3 * v * u * u, h = u * u * u; put(a * e.x + b * (e.x + hx * pull) + g * (bx - nx * pull) + h * bx, a * e.z + b * (e.z + hz * pull) + g * (bz - nz * pull) + h * bz, up1 + (up2 - up1) * u); }
      if (c.service !== undefined && c.sign !== OFF && !this.follows(c.service, next) && !this.bridges(c.service, next)) c.sign = OFF; // it has come to the end of its route
      if (way) c.turns.push({ from: e.d - 32, to: c.pts[c.pts.length - 1].d, way }); c.leg = next; c.want = into; c.lat0 = lat; c.dist = cut;
    }
    for (let k = Math.max(2, start - 2); k < c.pts.length - 2; k++) { const a = c.pts[k - 2], p = c.pts[k], b = c.pts[k + 2], u = Math.atan2(p.x - a.x, p.z - a.z), w = Math.atan2(b.x - p.x, b.z - p.z), bend = Math.abs(Math.atan2(Math.sin(w - u), Math.cos(w - u))) / Math.max(1, (b.d - a.d) / 2); p.cap = Math.max(3.2, Math.sqrt(2.3 / Math.max(bend, 1e-4))); }
  }
  private signal(x: number, z: number, hx: number, hz: number, far = 26): Signal | undefined { let best: Signal | undefined; for (const b of this.blocks.values()) for (const s of b.tile.signals) { const d = Math.hypot(s.x - x, s.z - z); if (d < far && -Math.sin(s.yaw) * hx - Math.cos(s.yaw) * hz > 0.8) { far = d; best = s; } } return best; }
  /** The other streets that meet where this one ends, apart from the one it goes on into. */
  private crossing(l: Leg, next: Leg): Strip[] { const st = l.strip, i = l.dir > 0 ? st.n - 1 : 0, k = node(st.x[i], st.z[i]), out = new Set<Strip>(); for (const o of this.ends.get(k) ?? []) out.add(o.strip); for (const b of this.blocks.values()) for (const s of b.strips) if (node(s.x[0], s.z[0]) === k || node(s.x[s.n - 1], s.z[s.n - 1]) === k) out.add(s); out.delete(st); if (out.size < 2) return []; const [hx, hz] = heading(next, 0); return [...out].filter(s => s !== next.strip || Math.abs(hx * heading(l, 1)[0] + hz * heading(l, 1)[1]) < 0.8); }

  override populate(p: Player, first = false) {
    for (let i = this.cars.length - 1; i >= 0; i--) { const c = this.cars[i], d = this.away(c, p); if (c.from !== undefined) continue; if (Math.hypot(c.x - p.x, c.z - p.z) > GONE || (d > 170 && (c.still > 40 || c.ended || (c.service !== undefined && c.sign === OFF)))) this.remove(i); } while (this.cars.length > this.target) { let k = 0, far = -1; this.cars.forEach((c, i) => { const d = this.away(c, p); if (c.from === undefined && d > far) { far = d; k = i; } }); if (far < 0 || (far < 120 && (!first || this.others.length))) break; this.remove(k); }
    if (this.cars.length >= this.target) return; const near: { l: Leg; to: number }[] = []; let total = 0;
    for (const b of this.blocks.values()) for (const st of b.strips) { const m = st.n >> 1, t = st.street!; if (t.rank > 5 || st.s[st.n - 1] < 24 || Math.hypot(st.x[m] - p.x, st.z[m] - p.z) > REACH + st.s[st.n - 1] / 2) continue; for (const l of this.ways(st)) near.push({ l, to: (total += st.s[st.n - 1] * lanesOf(l, m) * (t.rank === 5 ? 0.35 : 1)) }); } if (!near.length) return;
    for (let k = 0; k < (first ? 900 : 14) && this.cars.length < this.target; k++) {
      const pick = this.rnd() * total, l = near.find(o => pick <= o.to)!.l, st = l.strip, all = st.s[st.n - 1], s = 6 + this.rnd() * (all - 20), q = l.dir > 0 ? s : all - s, i = Math.max(0, st.s.findIndex(v => v >= q)), d = Math.hypot(st.x[i] - p.x, st.z[i] - p.z); if (d > REACH || d < (first ? 30 : 190) || this.seen(st.x[i], st.z[i], first ? 30 : 190)) continue;
      const r0 = this.rnd(); let r = this.rnd() * 0.99, kind: Kind = KINDS[0]; for (const o of KINDS) { const w = o.id === 'lorry' ? 0.07 : o.id === 'bus' ? (st.street!.rank <= 4 ? 0.1 : 0) : o.share; if (r < w) { kind = o; break; } r -= w; } if (r0 < 0.1) kind = RIDERS.moto; else if (r0 < 0.17 && st.street!.rank >= 2) kind = r0 < 0.135 ? RIDERS.cycle : RIDERS.pmd;
      const tint = this.rnd(), cab = kind.id === 'saloon' && this.rnd() < 0.18; const bus = kind.id === 'bus' ? busFor(this.buses, st, s, tint, this.rnd(), l.dir) : null; let model: Design = bus ? bus.model : cab ? DESIGNS.find(o => o.id === weighted(TAXI_MODELS, tint).id)! : pickModel(kind === RIDERS.moto ? 'moto' : kind === RIDERS.cycle ? 'cycle' : kind === RIDERS.pmd ? 'pmd' : kind.id as Design['group'], tint); if (model.trailer) model = DESIGNS.find(o => o.group === 'lorry' && !o.trailer)!;
      const dims = size(model), rides = kind === RIDERS.cycle || kind === RIDERS.pmd, lane = kind.slow || rides ? 0 : Math.floor(this.rnd() * Math.max(1, lanesOf(l, i))), c: Townsman = { id: ++this.ids, kind, model, tint, eager: 0.9 + this.rnd() * 0.2, length: dims.length, width: dims.width, spots: [], speed: 0, strip: st, s: 0, lat: 0, lane, want: lane, accel: 0, braking: false, signal: 0, x: 0, y: 0, z: 0, yaw: 0, pitch: 0, loose: false, still: 0, body: null, vx: 0, vz: 0, nextLook: 0, seen: new Set(), exit: false, pinned: false, ride: 0, filter: false, town: rides, roll: 0, hazard: false,
        pts: [], at: 0, halts: [], leg: l, lat0: lateral(l, i, lane), ended: false, dist: s, turns: [], ox: 0, oz: 0, stuck: 0, passed: -999, by: -1, free: 0 };
      if (bus) { c.sign = bus.sign; c.service = bus.service; } if (kind.id === 'van' || kind.id === 'lorry') c.ad = (tint * 421.3) % 1 < 0.35 ? 1 + Math.floor(((tint * 87.1) % 1) * 3) : 0; if (cab) c.taxi = { paint: weighted(TAXI_COLOURS, (tint * 7919) % 1).hex, hired: this.rnd() < 0.45, stopAt: null, wait: 0 };
      this.extend(c); c.at = Math.min(c.length / 2, 3); this.settle(c); if (this.cars.some(o => Math.hypot(o.x - c.x, o.z - c.z) < (o.length + c.length) / 2 + 7) || Math.hypot(c.x - p.x, c.z - p.z) < 22) continue; c.speed = Math.min(6, this.limit(c)); this.cars.push(c);
    }
  }
  /** Someone is standing on its path just past the junction that starts at d. */
  private full(c: Townsman, d: number) { for (let k = 8; k < 34 + c.length; k += 4) { const q = this.on(c, d + k); for (const o of this.cars) if (o !== c && o.speed < 1 && Math.abs(o.x - q.x) < 3 && Math.abs(o.z - q.z) < 3 && Math.abs(o.y - q.y) < 2) return true; } return false; }
  private hint = new WeakMap<Townsman, number>();
  private on(c: Townsman, d: number): Point { const p = c.pts; let i = Math.min(this.hint.get(c) ?? 0, p.length - 2); while (i > 0 && p[i].d > d) i--; while (i < p.length - 2 && p[i + 1].d < d) i++; const a = p[i], b = p[i + 1] ?? a, t = clamp((d - a.d) / (b.d - a.d || 1), 0, 1); return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, y: a.y + (b.y - a.y) * t, d, cap: Math.min(a.cap, b.cap) }; }
  /** Puts it where its path says: front and back both on the path, so a long vehicle swings through a corner as a real one does. */
  private settle(c: Townsman) {
    let i = this.hint.get(c) ?? 0; while (i < c.pts.length - 2 && c.pts[i + 1].d < c.at - c.length) i++; this.hint.set(c, i); const h = c.length * 0.32, a = this.on(c, c.at + h), b = this.on(c, c.at - h), dx = a.x - b.x, dz = a.z - b.z; if (dx * dx + dz * dz < 0.01) return;
    c.x = (a.x + b.x) / 2 + c.ox; c.z = (a.z + b.z) / 2 + c.oz; c.y = (a.y + b.y) / 2; c.yaw = Math.atan2(-dx, -dz); c.pitch = Math.atan2(a.y - b.y, Math.hypot(dx, dz)); c.strip = c.leg.strip;
  }
  private limit(c: Townsman) { const r = c.leg.strip.street!.rank; let v = Math.min(SPEEDS[r] * (this.pace * 0.5 + 0.5), c.kind.speed) * c.eager * (1 - this.wet * 0.15); for (let d = 0; d < 34; d += 3) v = Math.min(v, Math.sqrt(this.on(c, c.at + d).cap ** 2 + 2 * 1.9 * Math.max(0, d - 3))); return v; }
  private mull(c: Townsman, p: Player) {
    const want = Math.max(0.5, this.limit(c)); let accel = c.speed > want ? Math.max(-2.6, (want - c.speed) * 1.4) : 1.7 * (1 - (c.speed / want) ** 3); const nose = c.at + c.length / 2, hold = (gap: number, v: number) => { const need = 1.8 + c.speed * (1 + this.wet * 0.3) + (c.speed * (c.speed - v)) / (2 * Math.sqrt(1.7 * 3)); accel = Math.min(accel, gap < 0.5 ? -8 : 1.7 * (1 - (Math.max(1.8, need) / gap) ** 2)); }, still = c.speed < 0.3; let why: number | null = null, close = Infinity;
    c.halts = c.halts.filter(h => h.d > nose - 3 && !h.done);
    for (const h of c.halts) { const left = h.d - nose; if (left > 60) break; if (left < -1.5) continue;
      if (h.light) { const now = this.light(h.light.group, h.light.axis); if (now === 2 || (now === 1 && left < (c.speed * c.speed) / 7) || left < -0.6) { /* green: still wait at the line if the way out is full */ if (now !== 2 || left < 0 || left > 12 || (h.since !== undefined && this.clock - h.since > 10) || !this.full(c, h.d)) continue; if (still) h.since ??= this.clock; } hold(Math.max(left + 0.9, 0.3), 0); }
      else if (h.stop) { hold(Math.max(left + 1.6, 0.3), 0); c.hazard = false; if (still && left < 3) { h.since ??= this.clock; c.signal = -1; if (this.clock - h.since > 7) h.done = true; } }
      else if (h.give) { if (left > 26) continue; const g = h.give, waited = h.since ? this.clock - h.since : 0; const busy = waited < 9 && [...this.guests, ...this.cars.filter(o => o !== c && !o.loose && o.leg && o.leg.strip.street!.rank <= g.rank + 0 && (g.strips.includes(o.leg.strip) || Math.hypot(o.x - g.x, o.z - g.z) < 9)), { x: p.x, z: p.z, speed: Math.hypot(p.vx, p.vz), yaw: Math.atan2(-p.vx, -p.vz) }].some(o => { const dx = g.x - o.x, dz = g.z - o.z, d = Math.hypot(dx, dz); return o.speed > 1 && (d < 8 || (d < 14 + o.speed * 2.6 && (-Math.sin(o.yaw) * dx - Math.cos(o.yaw) * dz) / (d || 1) > 0.75)); }); if (busy) { hold(Math.max(left + 1.6, 0.3), 0); if (still && left < 4) h.since ??= this.clock; } else if (left < 4) h.done = true; } }
    // Whoever is on the path ahead, whichever way they are going.
    const fx = -Math.sin(c.yaw), fz = -Math.cos(c.yaw), reach = 8 + c.speed * 2.6, look = (x: number, z: number, yaw: number, length: number, width: number, speed: number, id: number, y: number) => {
      const dx = x - c.x, dz = z - c.z, far = Math.hypot(dx, dz); if (far > reach + (length + c.length) / 2 || Math.abs(y - c.y) > 3) return; if (dx * fx + dz * fz < 0) return; const ox = -Math.sin(yaw), oz = -Math.cos(yaw), h = length / 2;
      for (let d = 0.5 - c.length * 0.5; d < reach; d += 2) { /* from its own middle on, so a long vehicle lets in one that is moving across beside its nose */ const q = this.on(c, nose + d), ax = q.x + c.ox - x, az = q.z + c.oz - z, along = ax * ox + az * oz, across = Math.abs(ax * -oz + az * ox); if (Math.abs(along) > h + 0.6 || across > (width + c.width) / 2 + 0.25) continue; const v = Math.max(0, (ox * fx + oz * fz) * speed);
        if (id >= 0 && this.clock < c.free) { const him = this.cars.find(o => o.id === id); if (him && him.speed < 0.3 && this.clock < c.free) return; } hold(Math.max(d, 0.6), d < 0 ? v * 0.6 : v); if (d < close) { close = d; why = id; } return; } };
    for (const o of [...this.astray, ...this.guests]) look(o.x, o.z, o.yaw, o.length, o.width, o.speed, -1, o.y); for (const o of this.cars) if (o !== c) look(o.x, o.z, o.yaw, o.length, o.width, o.speed, o.id, o.y); { const v = Math.hypot(p.vx, p.vz); look(p.x, p.z, v > 0.5 ? Math.atan2(-p.vx, -p.vz) : c.yaw, p.length, p.width, v, -1, p.y - 0.5); }
    c.by = why ?? -1; c.stuck = still && why !== null && why >= 0 ? c.stuck + TICK : 0; /* Everyone in a ring waiting for the next: one of them has to go. */ if (c.stuck > 75) c.free = this.clock + 5; else if (c.stuck > 4 && this.clock > c.free + 2) { let o: Townsman | undefined = c, low = c.id; for (let k = 0; k < 14 && o; k++) { const by: number = o.by; o = by < 0 ? undefined : this.cars.find(q => q.id === by); if (!o || o.speed > 0.3) break; low = Math.min(low, o.id); if (o === c) { if (low === c.id) c.free = this.clock + 5; break; } } } if (c.ended) hold(Math.max(c.pts[c.pts.length - 1].d - nose - 0.5, 0.2), 0);
    c.accel = clamp(accel, -8, 1.9); c.braking = c.accel < -0.8 || c.speed < 0.2; if (!c.halts[0]?.stop) { c.turns = c.turns.filter(t => t.to > c.at); const t = c.turns[0]; c.signal = t && c.at > t.from ? t.way : 0; }
  }
  override step(dt: number, p: Player) {
    this.at = p; this.steps++; this.clock += dt; const tick = Math.floor(this.clock / TICK) !== Math.floor((this.clock - dt) / TICK);
    if (tick) { for (const c of this.cars) if (c.from !== undefined) c.leg = this.under(c)?.leg ?? c.leg; else if (!c.loose) { while (!c.ended && c.pts[c.pts.length - 1].d < c.at + 70) this.extend(c); if (this.hint.get(c)! > 60) { const k = this.hint.get(c)! - 12; c.pts.splice(0, k); this.hint.set(c, 12); } this.mull(c, p); } this.tempers(p); }
    for (let i = this.cars.length - 1; i >= 0; i--) { const c = this.cars[i]; if (c.from !== undefined) { this.glide(c, dt, p); continue; } if (c.loose) { this.slide(c, dt); if (c.still >= 3) this.recover(c); continue; }
      c.speed = Math.max(0, c.speed + c.accel * dt); c.at += c.speed * dt; c.still = c.speed < 0.3 ? c.still + dt : 0; c.rolled = (c.rolled ?? 0) + c.speed * dt; const k = Math.exp(-dt * Math.min(1, c.speed * 0.25)); c.ox *= k; c.oz *= k; const x = c.x, z = c.z; this.settle(c); c.vx = (c.x - x) / dt; c.vz = (c.z - z) / dt; if (this.world) this.steer(c, x, z, p); }
  }
  /** The street under it, where it is driving along one: which way, how far along, and how far to the side. */
  private under(c: Vehicle): { leg: Leg; dist: number; lat: number } | null {
    const fx = -Math.sin(c.yaw), fz = -Math.cos(c.yaw); let best: { leg: Leg; dist: number; lat: number } | null = null, far = 9;
    for (const h of this.index.at(c.x, c.z, 0.2)) { const st = h.strip; if (!st.street || Math.abs(h.y - c.y) > 2) continue; const dot = st.tx[h.i] * fx + st.tz[h.i] * fz, dir = dot > 0 ? 1 : -1; if (Math.abs(dot) < 0.95 || Math.abs(h.lateral) >= far || (dir < 0 && st.street.one)) continue; if (!(dir > 0 ? st.street.f : st.street.b)[h.i]) continue; far = Math.abs(h.lateral); best = { leg: { strip: st, dir }, dist: dir > 0 ? h.s : st.s[st.n - 1] - h.s, lat: h.lateral }; } return best;
  }
  /** Its path is laid afresh, so it is only handed over on a straight piece of street. */
  override portable(v: Vehicle) { const c = v as Townsman, u = c.loose || Math.hypot(c.ox, c.oz) > 0.4 ? null : this.under(c); return !!u && u.dist > c.length / 2 + 6 && u.leg.strip.s[u.leg.strip.n - 1] - u.dist > 8; }
  override seize(v: Vehicle) {
    const c = v as Townsman, u = this.under(c); if (!u || u.leg.strip.s[u.leg.strip.n - 1] - u.dist < 6) return false; const { x, z } = c, back = Math.min(c.length / 2, Math.max(0.2, u.dist - 0.5)), i = Math.max(0, u.leg.strip.s.findIndex(s => s >= (u.leg.dir > 0 ? u.dist : u.leg.strip.s[u.leg.strip.n - 1] - u.dist))); let lane = 0; for (let k = 1; k < lanesOf(u.leg, i); k++) if (Math.abs(lateral(u.leg, i, k) - u.lat) < Math.abs(lateral(u.leg, i, lane) - u.lat)) lane = k;
    this.own(c); Object.assign(c, { pts: [], at: back, halts: [], leg: u.leg, lat0: u.lat, ended: false, dist: u.dist - back, turns: [], ox: 0, oz: 0, stuck: 0, passed: -999, by: -1, free: 0, lane, want: lane }); this.hint.delete(c); this.extend(c); if (c.pts.length < 3) return false; this.settle(c); c.ox = x - c.x; c.oz = z - c.z; if (Math.hypot(c.ox, c.oz) > 4) c.ox = c.oz = 0; this.settle(c); return true;
  }
  /** After a knock: drives on if it is still by its path and facing along it; otherwise it waits there. */
  private recover(c: Townsman) {
    if (!c.pts?.length) { this.seize(c); return; } // it was another player's until this one hit it
    let best = -1, far = 3.5; for (const p of c.pts) if (Math.abs(p.d - c.at) < 25) { const d = Math.hypot(p.x - c.x, p.z - c.z); if (d < far) { far = d; best = p.d; } } if (best < 0) return; const { ox, oz, yaw, x, z } = c, at = c.at; c.ox = c.oz = 0; c.at = Math.max(best, c.pts[0].d + c.length); this.settle(c);
    if (Math.cos(c.yaw - yaw) < 0.93) { Object.assign(c, { ox, oz, yaw, x, z, at }); return; } c.ox = x - c.x; c.oz = z - c.z; this.settle(c); c.loose = false; c.speed = c.accel = 0; c.still = 0;
  }
}

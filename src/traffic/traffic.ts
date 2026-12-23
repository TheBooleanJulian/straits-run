import RAPIER from '@dimforge/rapier3d-compat';
import { clamp } from '../roads/line.ts';
import { GROUP } from '../roads/collision.ts';
import { spotAt, type Route } from '../roads/route.ts';
import { frameAt, LANE, lanesAt, MARGIN, type Strip, type StripIndex } from '../roads/strip.ts';
import { DESIGNS, pick as pickModel, size, type Design } from './designs.ts';

/** speed: how fast this kind likes to go in the left lane, in m/s. Each lane further right adds a little. */
/** share: how much of the traffic is this kind, from LTA's 2025 vehicle population shaped for an expressway. Each kind has ten models
 * in designs.ts; length, width and height here are only typical, and each vehicle takes its own from its model. */
export interface Kind { id: 'saloon' | 'suv' | 'mpv' | 'van' | 'lorry' | 'bus'; length: number; width: number; height: number; mass: number; speed: number; slow: boolean; share: number }
export const KINDS: Kind[] = [
  { id: 'saloon', length: 4.55, width: 1.8, height: 1.45, mass: 1350, speed: 21.5, slow: false, share: 0.34 },
  { id: 'suv', length: 4.5, width: 1.85, height: 1.63, mass: 1600, speed: 21, slow: false, share: 0.26 },
  { id: 'mpv', length: 4.7, width: 1.75, height: 1.78, mass: 1650, speed: 20.5, slow: false, share: 0.14 },
  { id: 'van', length: 4.9, width: 1.78, height: 1.95, mass: 1700, speed: 20, slow: false, share: 0.1 },
  { id: 'lorry', length: 7.5, width: 2.3, height: 3.0, mass: 6000, speed: 17, slow: true, share: 0.1 },
  { id: 'bus', length: 11.6, width: 2.5, height: 3.8, mass: 12000, speed: 16.5, slow: true, share: 0.06 },
];
/** Race rivals drive saloons. */
const RIVAL_MODELS = DESIGNS.filter(d => d.group === 'saloon' && d.power !== 'ev');
/** Where a vehicle is along one strip. A vehicle on a merge has a spot on both roads, so each side sees the other. */
interface Spot { strip: Strip; s: number; lat: number }
/** Metres in from the median edge. Unlike lat, it means the same lane wherever the road is wider or narrower. */
const inset = (st: Strip, s: number, lat: number) => frameAt(st, s).half - lat;
/** How far outside a strip's lanes a spot is; 0 when it is well inside. */
const off = (p: Spot) => Math.max(0, Math.abs(p.lat) - frameAt(p.strip, p.s).half + 1.6);
interface Mover { spots: Spot[]; speed: number; length: number; width: number; strip?: Strip; lane?: number; want?: number }
/** A race rival: drives the route instead of wandering. top: metres per second on a clear road. push: a small nudge that keeps the race close. held: waiting for the start. */
export interface Racer { name: string; paint: number; route: Route; leg: number; top: number; push: number; held: boolean }
export interface Vehicle extends Mover {
  racer?: Racer;
  id: number; kind: Kind; model: Design; tint: number; eager: number;
  strip: Strip; s: number; lat: number; lane: number; want: number; accel: number; braking: boolean;
  /** Indicator: -1 left, 1 right, 0 off. */
  signal: number;
  x: number; y: number; z: number; yaw: number; pitch: number;
  /** Hit by something: slides freely until it stops. */
  loose: boolean; still: number; body: RAPIER.RigidBody | null; vx: number; vz: number;
  nextLook: number; seen: Set<Strip>; exit: boolean;
  /** Someone is alongside, so don't drift that way yet. */
  pinned: boolean;
}
export interface Player { x: number; y: number; z: number; vx: number; vz: number; length: number; width: number }

const NEAR = 130, FAR = 850, GAP = 5, TICK = 0.1;
/** Metres before the end of a merging expressway where traffic starts to line up. */
const ZIP = 260;
/** Lane 0 is the fast lane beside the median. Lanes come and go on the left, so the others keep their number. */
export const laneAt = (st: Strip, s: number, lane: number) => frameAt(st, s).half - MARGIN - (lane + 0.5) * LANE;

/** Light traffic: follows lanes, keeps its distance, changes lane when stuck, takes exits, and can be hit. */
export class Traffic {
  readonly cars: Vehicle[] = [];
  /** How many vehicles to keep around the player. */
  target = 0;
  /** Scales everyone's speed: below 1 in heavy traffic. */
  pace = 1;
  private index: StripIndex; private world: RAPIER.World | null; private rnd: () => number;
  private ids = 0; private clock = 0; private player: Mover = { spots: [], speed: 0, length: 4.3, width: 1.8 };
  /** The one road each strip runs into; nothing where it forks. */
  private leads = new Map<Strip, Spot>();
  private slips = new Map<Strip, { strip: Strip; s: number }[]>();
  /** Where an expressway ends inside another one, and the same places seen from the road that carries on. */
  private tips = new Map<Strip, Spot>(); private joins = new Map<Strip, Spot[]>();
  /** Main roads in short pieces, so new vehicles are only looked for near the player. */
  private pieces: { strip: Strip; s: number; len: number; x: number; z: number; id: string }[] = []; private share: Record<string, number> = {};

  constructor(index: StripIndex, world: RAPIER.World | null, rnd: () => number = Math.random) {
    this.index = index; this.world = world; this.rnd = rnd;
    for (const st of index.strips) if (st.kind === 'carriageway') { const end = st.s[st.n - 1] - 120; for (let s = 40; s < end; s += 200) { const f = frameAt(st, s + 100), i = st.s.findIndex(v => v >= s); let id = st.id; for (const p of st.parts) if (p.at <= i) id = p.id; this.pieces.push({ strip: st, s, len: Math.min(200, end - s), x: f.x, z: f.z, id }); } }
    for (const strip of index.strips) if (strip.kind === 'ramp' && !strip.quiet) for (const o of this.spots(strip.x[10], strip.y[10], strip.z[10], strip.tx[10], strip.tz[10])) if (o.strip.kind === 'carriageway') { const l = this.slips.get(o.strip); if (l) l.push({ strip, s: o.s }); else this.slips.set(o.strip, [{ strip, s: o.s }]); }
    for (const st of index.strips) { const e = st.n - 1, go = this.spots(st.x[e] + st.tx[e] * 2, st.y[e], st.z[e] + st.tz[e] * 2, st.tx[e], st.tz[e]).filter(o => o.strip !== st && o.strip.s[o.strip.n - 1] - o.s > 25); if (go.length === 1) this.leads.set(st, go[0]);
      const on = st.kind === 'carriageway' && st.to?.kind === 'carriageway' ? go.find(o => o.strip === st.to) : undefined; if (on) { this.tips.set(st, on); this.joins.set(on.strip, [...(this.joins.get(on.strip) ?? []), on]); } }
  }

  /** How busy each carriageway is compared with the others (1 = the same). */
  tide(share: Record<string, number>) { this.share = share; }
  private spots(x: number, y: number, z: number, hx: number, hz: number): Spot[] {
    const out: Spot[] = [];
    for (const h of this.index.at(x, z, 0.4)) if (Math.abs(h.y - y) < 1.2 && h.strip.tx[h.i] * hx + h.strip.tz[h.i] * hz > 0.6) out.push({ strip: h.strip, s: h.s, lat: h.lateral });
    return out;
  }
  /** How far a spot is ahead of `s` on a strip, also across the join with the road before or after it. */
  private ahead(p: Spot, strip: Strip, s: number): number | null {
    if (p.strip === strip) return p.s - s; const on = this.leads.get(strip), into = this.leads.get(p.strip);
    if (on?.strip === p.strip && p.s < 200) return strip.s[strip.n - 1] - s + p.s - on.s;
    if (into?.strip === strip && s < 200) return -(p.strip.s[p.strip.n - 1] - p.s + s - into.s); return null;
  }
  /** Nearest vehicle ahead (dir 1) or behind (dir -1) that overlaps a path at `lat`. gap is bumper to bumper. */
  private nearest(me: Mover, strip: Strip, s: number, lat: number, dir: 1 | -1, reach: number): { gap: number; car: Mover } | null {
    let best: { gap: number; car: Mover } | null = null; const mine = inset(strip, s, lat);
    const look = (o: Mover) => { if (o === me) return; for (const p of o.spots) { const far = this.ahead(p, strip, s); if (far === null) continue; const d = far * dir; if (d < 0 || d > reach + 12) continue;
      const wide = (o.width + me.width) / 2 + 0.35, moving = o.want !== o.lane && o.strip === p.strip; // someone moving into this path counts already
      if (Math.abs(inset(p.strip, p.s, p.lat) - mine) > wide && !(moving && Math.abs(MARGIN + (o.want! + 0.5) * LANE - mine) < wide)) continue; const gap = d - (o.length + me.length) / 2; if (!best || gap < best.gap) best = { gap, car: o }; } };
    for (const o of this.cars) look(o); look(this.player); return best;
  }

  /** What the player is following in their lane, if anything. */
  leader(reach: number): { gap: number; speed: number } | null { for (const p of this.player.spots) { const f = this.nearest(this.player, p.strip, p.s, p.lat, 1, reach); if (f) return { gap: f.gap, speed: f.car.speed }; } return null; }
  /** Clears the space around a point, for when the player is put back on the road. */
  clear(x: number, z: number, r: number) { for (let i = this.cars.length - 1; i >= 0; i--) if (!this.cars[i].racer && Math.hypot(this.cars[i].x - x, this.cars[i].z - z) < r) this.remove(i); }
  /** Puts a rival on its route. */
  enter(racer: Racer, d: number, lane: number): Vehicle {
    const { strip, s, leg } = spotAt(racer.route, d), lat = laneAt(strip, s, lane), kind = KINDS[0], model = RIVAL_MODELS[[...racer.name].reduce((a, ch) => a + ch.charCodeAt(0), 0) % RIVAL_MODELS.length], dims = size(model); racer.leg = leg;
    const c: Vehicle = { racer, id: ++this.ids, kind, model, tint: 0, eager: 1, length: dims.length, width: dims.width, spots: [{ strip, s, lat }], speed: 0, strip, s, lat, lane, want: lane, accel: 0, braking: true, signal: 0, x: 0, y: 0, z: 0, yaw: 0, pitch: 0, loose: false, still: 0, body: null, vx: 0, vz: 0, nextLook: 0, seen: new Set(), exit: false, pinned: false };
    this.pose(c); const f = frameAt(strip, s); c.spots = this.spots(c.x, c.y, c.z, f.tx, f.tz); this.cars.push(c); return c;
  }
  /** Sends every rival home. */
  retire() { for (let i = this.cars.length - 1; i >= 0; i--) if (this.cars[i].racer) this.remove(i); }
  private remove(i: number) { const c = this.cars[i]; if (c.body) this.world!.removeRigidBody(c.body); this.cars.splice(i, 1); }

  /** first: fill the road before play starts, when nobody can see cars appear. */
  populate(p: Player, first = false) {
    for (let i = this.cars.length - 1; i >= 0; i--) { if (this.cars[i].racer) continue; const d = Math.hypot(this.cars[i].x - p.x, this.cars[i].z - p.z); if (d > FAR * 1.15 || (this.cars[i].still > 25 && d > 260)) this.remove(i); }
    let count = this.cars.filter(c => !c.racer).length;
    while (count > this.target) { let far = -1, d = -1; this.cars.forEach((c, i) => { const e = Math.hypot(c.x - p.x, c.z - p.z); if (!c.racer && e > d) { far = i; d = e; } }); this.remove(far); count--; }
    if (count >= this.target) return; let total = 0; const near = this.pieces.filter(o => Math.hypot(o.x - p.x, o.z - p.z) < FAR + 100).map(o => ({ ...o, to: (total += o.len * (this.share[o.id] ?? 1)) })); if (!near.length) return;
    const v = Math.hypot(p.vx, p.vz) || 1;
    for (let k = 0; k < (first ? 4000 : 60) && count < this.target; k++) {
      const pick = this.rnd() * total, w = near.find(o => pick <= o.to) ?? near[0], s = w.s + this.rnd() * w.len, f = frameAt(w.strip, s);
      const dx = f.x - p.x, dz = f.z - p.z, d = Math.hypot(dx, dz), ahead = (dx * p.vx + dz * p.vz) / (d * v || 1) > -0.2;
      if (d > FAR || d < (first ? 45 : ahead ? 620 : 320)) continue; // never appear close by or where the player is about to be
      let r = this.rnd(), kind = KINDS[0]; for (const q of KINDS) { if (r < q.share) { kind = q; break; } r -= q.share; }
      const many = lanesAt(w.strip, s), lane = kind.slow ? many - 1 : Math.floor(this.rnd() * many), lat = laneAt(w.strip, s, lane);
      // One random number picks both the model (by how common it is) and, through its digits further down, the paint.
      const tint = this.rnd(), model = pickModel(kind.id, tint), dims = size(model);
      const c: Vehicle = { id: ++this.ids, kind, model, tint, eager: 0.92 + this.rnd() * 0.18, length: dims.length, width: dims.width, spots: [{ strip: w.strip, s, lat }], speed: 0, strip: w.strip, s, lat, lane, want: lane, accel: 0, braking: false, signal: 0,
        x: 0, y: 0, z: 0, yaw: 0, pitch: 0, loose: false, still: 0, body: null, vx: 0, vz: 0, nextLook: this.rnd() * 4, seen: new Set(), exit: this.rnd() < 0.4, pinned: false };
      const a = this.nearest(c, w.strip, s, lat, 1, 60), b = this.nearest(c, w.strip, s, lat, -1, 60); if ((a && a.gap < 32) || (b && b.gap < 32)) continue;
      c.speed = this.cruise(c); this.pose(c); c.spots = this.spots(c.x, c.y, c.z, f.tx, f.tz); this.cars.push(c); count++;
    }
  }

  /** Where a car is along the road it shares with a merging expressway, and which lane it will be in there. Null away from such places. */
  private zip(c: Vehicle): { strip: Strip; s: number; lat: number; left: number } | null {
    const st = c.strip, tip = this.tips.get(st), all = st.s[st.n - 1]; if (tip && c.s > all - ZIP) return { strip: tip.strip, s: tip.s - (all - c.s), lat: c.lat + tip.lat, left: all - c.s };
    for (const o of this.joins.get(st) ?? []) if (c.s > o.s - ZIP && c.s < o.s + 10) return { strip: st, s: c.s, lat: c.lat, left: o.s - c.s };
    return null;
  }
  private cruise(c: Vehicle): number {
    if (c.racer) { let v = c.racer.top * c.racer.push; for (let d = 0; d <= 200; d += 14) { const a = frameAt(c.strip, c.s + d), b = frameAt(c.strip, c.s + d + 14), turn = Math.abs(Math.atan2(a.tx * b.tz - a.tz * b.tx, a.tx * b.tx + a.tz * b.tz)) / 14; if (turn > 0.002) v = Math.min(v, Math.sqrt(5.5 / turn + 2 * 4.5 * Math.max(0, d - 8))); } return Math.max(v, 6); }
    const st = c.strip; let v = (c.kind.speed + clamp(lanesAt(st, c.s) - 1 - c.lane, 0, 3) * 2) * c.eager * this.pace;
    if (st.kind !== 'carriageway') v = Math.min(v, 18);
    // Slow down for bends within reach.
    for (let d = 0; d <= 60; d += 12) { const a = frameAt(st, c.s + d), b = frameAt(st, c.s + d + 10), turn = Math.abs(Math.atan2(a.tx * b.tz - a.tz * b.tx, a.tx * b.tx + a.tz * b.tz)) / 10; if (turn > 0.002) v = Math.min(v, Math.sqrt(2.6 / turn + 2 * 1.6 * Math.max(0, d - 6))); }
    return Math.max(v, 4);
  }

  private think(c: Vehicle, time: number) {
    const g = c.racer; if (g?.held) { c.accel = -8; c.braking = true; return; }
    /* Ordinary drivers are gentle. Rivals pull like the player's car, brake later and follow closer. */
    const pull = g ? Math.min(6, 150 / Math.max(c.speed, 1)) : 1.4, brake = g ? 5 : 2.6, follow = g ? 0.4 : 1.3, room = g ? 3 : GAP;
    const want = this.cruise(c); let accel = pull * (1 - (c.speed / want) ** 4); if (c.speed > want) accel = Math.max(accel, g ? -6 : -2);
    const hold = (gap: number, speed: number) => { const close = c.speed - speed, need = room + c.speed * follow + (c.speed * close) / (2 * Math.sqrt(pull * brake)); accel = Math.min(accel, gap < 1 ? -8 : pull * (1 - (c.speed / want) ** 4 - (Math.max(room, need) / gap) ** 2)); };
    let blocked = false;
    for (const p of c.spots) { const f = this.nearest(c, p.strip, p.s, p.lat, 1, 20 + c.speed * 4.5); if (f) { hold(f.gap, f.car.speed); if (p.strip === c.strip && f.car.speed < want - 1.5 && f.gap < 18 + c.speed * 1.6) blocked = true; } }
    if (c.want !== c.lane) { const f = this.nearest(c, c.strip, c.s, laneAt(c.strip, c.s, c.want), 1, 20 + c.speed * 4.5); if (f) hold(f.gap, f.car.speed); }
    // Joining from a slip road: give way to anyone alongside.
    if (c.strip.kind === 'ramp') for (const p of c.spots) if (p.strip.kind === 'carriageway' && c.s > c.strip.s[c.strip.n - 1] * 0.5) for (const o of [...this.cars, this.player]) if (o !== c) for (const q of o.spots)
      if (q.strip === p.strip && !o.spots.some(r => r.strip === c.strip) && Math.abs(q.lat - p.lat) < 4.2 && q.s - p.s < o.length / 2 + c.length / 2 && q.s - p.s > -9 - c.length) { const gap = q.s - p.s; accel = Math.min(accel, gap > -4 || o.speed > c.speed ? -2.2 : accel); }
    // Where one expressway runs into another, both sides zip together: each car follows whoever is next ahead in the lane they will share.
    const me = this.zip(c); if (me) for (const o of this.cars) if (o !== c && o.strip !== c.strip) { const it = this.zip(o); if (!it || it.strip !== me.strip || Math.abs(it.lat - me.lat) > 3.1) continue;
      const gap = it.s - me.s; if (gap < 0 || (gap === 0 && o.id > c.id) || gap > 20 + c.speed * 4.5) continue; const was = accel; hold(gap - (o.length + c.length) / 2, o.speed); accel = Math.max(accel, Math.min(was, me.left > 70 ? -2.6 : -8)); }
    // Let in someone waiting where their lane ends just ahead on the right: stop short of them so they can move across.
    // Only from behind them: a car already alongside drives on, or neither could move.
    if (!g) for (const o of this.cars) if (o !== c && !o.racer && o.strip === c.strip && o.lane === c.lane + 1 && o.want === o.lane && o.still > 2) { const d = o.s - c.s;
      if (d - (o.length + c.length) / 2 > 2 && d < 30 + c.speed * 2 && this.laneEnds(o.strip, o.s, o.lane) < 150) hold(Math.max(d - (o.length + c.length) / 2 - 8, 0.5), 0); }
    const drift = laneAt(c.strip, c.s, c.want) - c.lat; c.pinned = false;
    if (Math.abs(drift) > 0.3) for (const o of [...this.cars, this.player]) if (o !== c) for (const p of o.spots) { const d = this.ahead(p, c.strip, c.s); if (d !== null && Math.abs(d) < (o.length + c.length) / 2 + 3 && (p.lat - c.lat) * drift > 0 && Math.abs(p.lat - c.lat) < (o.width + c.width) / 2 + 0.9) { c.pinned = true; if (d >= -2) accel = Math.min(accel, -1.2); } }
    // Lane changes: only when stuck, and only into a real gap.
    const st = c.strip, many = lanesAt(st, c.s), ends = !g && c.want === c.lane && c.lane > 0 ? this.laneEnds(st, c.s, c.lane) : Infinity, ending = ends < 320;
    if (ends < 150 && !(c.exit && this.slipAhead(st, c.s, c.seen))) hold(Math.max(ends - 12 - c.length / 2, 0.5), 0);
    if (g) this.pickLane(c, g, time, hold);
    else if (time > c.nextLook && c.want === c.lane) {
      const left = st.s[st.n - 1] - c.s;
      c.nextLook = time + (ending ? 0.4 : 1.5 + this.rnd() * 3);
      if (left > 90 || ending) for (const lane of ending ? [c.lane - 1] : blocked && !c.kind.slow ? [c.lane - 1, c.lane + 1] : this.rnd() < (c.kind.slow || c.exit ? 0.5 : 0.12) ? [c.lane + 1] : []) {
        if (lane < 0 || lane >= many || (lane > c.lane && this.laneEnds(st, c.s, lane) < 400)) continue; const lat = laneAt(st, c.s, lane), a = this.nearest(c, st, c.s, lat, 1, 90), b = this.nearest(c, st, c.s, lat, -1, 90);
        // Where a lane ends, a car that has stopped behind to let this one in only needs a little room.
        const waved = (o: Mover, d: number) => ending && o.speed < 0.5 && d < 0;
        const side = this.cars.some(o => o !== c && o.spots.some(p => { const d = this.ahead(p, st, c.s); return d !== null && Math.abs(d) < (o.length + c.length) / 2 + (waved(o, d) ? 2.5 : 6) && o.strip === p.strip && o.want === lane; }));
        if (side || (a && a.gap < 9 + c.speed * 0.8 + Math.max(0, c.speed - a.car.speed) * 3) || (b && b.gap < (waved(b.car, -1) ? 2.5 : 9) + Math.max(0, b.car.speed - c.speed) * (ending ? 2.5 : 4))) continue;
        c.want = lane; break;
      }
    }
    const onSlip = st.kind === 'ramp' && c.spots.some(p => p.strip.kind === 'carriageway'); // moving across: lane numbers count from the right
    c.signal = c.want !== c.lane ? (c.want > c.lane ? -1 : 1) : onSlip ? (c.s < 200 ? -1 : 1) : c.exit && c.lane === many - 1 && this.slipAhead(st, c.s, c.seen) ? -1 : 0;
    c.accel = clamp(accel, -8, g ? pull : 2); c.braking = c.accel < -0.9 || c.speed < 0.3;
    // Take an exit now and then.
    if (!g) for (const p of c.spots) if (p.strip !== c.strip && p.strip.kind === 'ramp' && !p.strip.quiet && c.strip.kind === 'carriageway' && !c.seen.has(p.strip) && p.s > 20 && p.s < 90 && Math.abs(p.lat) < frameAt(p.strip, p.s).half - 1.4 && !c.seen.has(p.strip)) { c.seen.add(p.strip); if (c.exit && c.lane === many - 1 && c.want === c.lane) this.move(c, p); }
  }
  /** Rivals look for the lane that lets them go fastest, and get across in time for the exits on their route. */
  private pickLane(c: Vehicle, g: Racer, time: number, hold: (gap: number, speed: number) => void) {
    const st = c.strip, leg = g.route.legs[g.leg], next = g.route.legs[g.leg + 1], many = lanesAt(st, c.s); let must = -1;
    if (leg?.strip === st && leg.exit && next) { const left = leg.b - c.s;
      for (const p of c.spots) if (p.strip === next.strip && p.s > 20 && Math.abs(p.lat) < frameAt(p.strip, p.s).half - 1.4) { this.move(c, p); return; }
      if (left < 700) { must = leg.exit.side < 0 ? many - 1 : 0; if (c.lane !== must && left < 260) hold(Math.max(left + 40, 1), 8); } }
    if (c.want !== c.lane || time < c.nextLook) return; c.nextLook = time + 0.3;
    const worth = (lane: number) => { const f = this.nearest(c, st, c.s, laneAt(st, c.s, lane), 1, 220), ends = this.laneEnds(st, c.s, lane), free = f ? f.gap + (f.car.speed - c.speed) * 5 : 220; return Math.min(free, 220, ends < 440 && lane !== must ? ends - 60 : 220) - (must >= 0 ? Math.abs(lane - must) * 400 : 0); };
    let pick = c.lane, best = worth(c.lane) + 18;
    for (const lane of [c.lane - 1, c.lane + 1]) { if (lane < 0 || lane >= many) continue; const lat = laneAt(st, c.s, lane), a = this.nearest(c, st, c.s, lat, 1, 60), b = this.nearest(c, st, c.s, lat, -1, 60);
      const side = this.cars.some(o => o !== c && o.spots.some(p => { const d = this.ahead(p, st, c.s); return d !== null && Math.abs(d) < (o.length + c.length) / 2 + 3 && o.strip === p.strip && o.want === lane; }));
      if (side || (a && a.gap < 4 + Math.max(0, c.speed - a.car.speed) * 0.9) || (b && b.gap < 4 + Math.max(0, b.car.speed - c.speed) * 1.2)) continue; const w = worth(lane); if (w > best) { best = w; pick = lane; } }
    c.want = pick;
  }
  private move(c: Vehicle, p: Spot) {
    const g = c.racer; if (g) { const k = g.route.legs.findIndex((l, i) => i > g.leg && l.strip === p.strip); if (k > 0) g.leg = k; }
    c.strip = p.strip; c.s = p.s; c.lat = p.lat; let best = 0; for (let k = 1; k < lanesAt(p.strip, p.s); k++) if (Math.abs(laneAt(p.strip, p.s, k) - p.lat) < Math.abs(laneAt(p.strip, p.s, best) - p.lat)) best = k;
    c.lane = c.want = best;
  }
  /** How far until this lane is gone, looking up to 440 m ahead. */
  private laneEnds(st: Strip, s: number, lane: number): number {
    for (let d = 0, on = st, at = s; d <= 440; d += 20, at += 20) { const end = on.s[on.n - 1]; if (at >= end) { const go = this.leads.get(on); if (!go) return Infinity; at = go.s + at - end; on = go.strip; } if (lanesAt(on, at) <= lane) return d; }
    return Infinity;
  }
  private slipAhead(st: Strip, s: number, seen: Set<Strip>): boolean { return !!this.slips.get(st)?.some(o => !seen.has(o.strip) && o.s > s - 60 && o.s - s < 320); }
  private pose(c: Vehicle) {
    const f = frameAt(c.strip, c.s), g = frameAt(c.strip, c.s + 2); c.x = f.x - f.tz * c.lat; c.z = f.z + f.tx * c.lat; c.y = f.y; c.yaw = Math.atan2(-f.tx, -f.tz); c.pitch = Math.atan2(g.y - f.y, 2);
  }

  /** One physics step. Call before world.step(), then call after(). */
  step(dt: number, p: Player) {
    this.clock += dt; const tick = Math.floor(this.clock / TICK) !== Math.floor((this.clock - dt) / TICK);
    if (tick) {
      const v = Math.hypot(p.vx, p.vz), q = this.player; q.speed = v; q.length = p.length; q.width = p.width; q.spots = [];
      for (const h of this.index.at(p.x, p.z, 0.4)) if (Math.abs(h.y - p.y) < 1.8) { q.spots.push({ strip: h.strip, s: h.s, lat: h.lateral }); q.speed = p.vx * h.strip.tx[h.i] + p.vz * h.strip.tz[h.i]; }
      for (const c of this.cars) c.spots = this.spots(c.x, c.y, c.z, -Math.sin(c.yaw), -Math.cos(c.yaw));
      for (const c of this.cars) if (!c.loose) this.think(c, this.clock);
    }
    for (let i = this.cars.length - 1; i >= 0; i--) {
      const c = this.cars[i]; if (c.loose) { this.slide(c, dt); continue; }
      c.speed = Math.max(0, c.speed + c.accel * dt); const wide = frameAt(c.strip, c.s).half; c.s += c.speed * dt; c.lat += frameAt(c.strip, c.s).half - wide; /* keep station from the median as the road widens */ c.still = c.speed < 0.3 ? c.still + dt : 0;
      const goal = laneAt(c.strip, c.s, c.want), move = goal - c.lat, rate = Math.min(c.racer ? 3.6 : 1.5, 0.25 + c.speed * 0.08) * dt; const sway = c.pinned ? 0 : clamp(move * 1.2 * dt, -rate, rate); c.lat += sway;
      const edge = frameAt(c.strip, c.s).half - c.width / 2 - 0.3; c.lat = clamp(c.lat, -edge, edge);
      if (Math.abs(move) < 0.25) c.lane = c.want;
      const most = lanesAt(c.strip, c.s) - 1; if (c.want > most && c.pinned === false && Math.abs(laneAt(c.strip, c.s, most) - c.lat) < LANE * 0.6) c.want = c.lane = most;
      const x = c.x, z = c.z;
      if (c.s > c.strip.s[c.strip.n - 1] - 1.5) { // onto the next road
        const next = this.spots(c.x, c.y, c.z, -Math.sin(c.yaw), -Math.cos(c.yaw)).filter(o => o.strip !== c.strip && o.strip.s[o.strip.n - 1] - o.s > 25).sort((a, b) => off(a) - off(b) + (c.racer ? (c.racer.route.legs[c.racer.leg + 1]?.strip === b.strip ? 9 : 0) - (c.racer.route.legs[c.racer.leg + 1]?.strip === a.strip ? 9 : 0) : 0))[0];
        if (!next) { this.remove(i); continue; } this.move(c, next); c.seen.clear(); c.exit = !c.racer && this.rnd() < 0.4;
      }
      this.pose(c); c.yaw -= Math.atan2(sway / dt, Math.max(c.speed, 4)); c.vx = (c.x - x) / dt; c.vz = (c.z - z) / dt;
      if (this.world) this.steer(c, x, z, p);
    }
  }
  /** Near the player a vehicle gets a physics body that is driven along its path. */
  private steer(c: Vehicle, x: number, z: number, p: Player) {
    const d = Math.hypot(c.x - p.x, c.z - p.z);
    if (!c.body && d < NEAR) {
      const k = { ...size(c.model), mass: c.kind.mass * size(c.model).length / c.kind.length }, h = k.height; c.body = this.world!.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setGravityScale(0).enabledRotations(false, true, false).setCanSleep(false).setTranslation(x, c.y, z)
        .setRotation({ x: 0, y: Math.sin(c.yaw / 2), z: 0, w: Math.cos(c.yaw / 2) }));
      this.world!.createCollider(RAPIER.ColliderDesc.roundCuboid(k.width / 2 - 0.1, (h - 0.35) / 2 - 0.1, k.length / 2 - 0.1, 0.1).setTranslation(0, 0.35 + (h - 0.35) / 2, 0).setMass(k.mass).setCollisionGroups(GROUP.car).setFriction(0.3).setRestitution(0.1), c.body);
    } else if (c.body && d > NEAR * 1.3) { this.world!.removeRigidBody(c.body); c.body = null; }
    if (!c.body) return;
    c.body.setTranslation({ x, y: c.y, z }, true); c.body.setRotation({ x: 0, y: Math.sin(c.yaw / 2), z: 0, w: Math.cos(c.yaw / 2) }, true);
    c.body.setLinvel({ x: c.vx, y: 0, z: c.vz }, true); c.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
  }
  /** After world.step(): anything pushed off its path has been hit. */
  after() {
    for (const c of this.cars) if (c.body && !c.loose) { const v = c.body.linvel(), w = c.body.angvel(); if (Math.hypot(v.x - c.vx, v.z - c.vz) > 0.25 || Math.abs(w.y) > 0.15) { c.loose = true; c.still = 0; c.braking = true; } }
  }
  private slide(c: Vehicle, dt: number) {
    const b = c.body!, v = b.linvel(), t = b.translation(), q = b.rotation(); c.yaw = 2 * Math.atan2(q.y, q.w); c.x = t.x; c.z = t.z; c.speed = Math.hypot(v.x, v.z); c.vx = v.x; c.vz = v.z;
    const fx = -Math.sin(c.yaw), fz = -Math.cos(c.yaw), along = v.x * fx + v.z * fz, across = v.x * -fz + v.z * fx, cut = (a: number, by: number) => Math.sign(a) * Math.max(0, Math.abs(a) - by * dt), a = cut(along, 3.6), s = cut(across, 7.5);
    const hit = this.index.at(c.x, c.z, 3).filter(h => Math.abs(h.y - c.y) < 1.5).sort((m, n) => Math.abs(m.y - c.y) - Math.abs(n.y - c.y))[0]; if (hit) c.y = hit.y;
    b.setTranslation({ x: t.x, y: c.y, z: t.z }, true); b.setLinvel({ x: a * fx - s * fz, y: 0, z: a * fz + s * fx }, true); b.setAngvel({ x: 0, y: b.angvel().y * Math.exp(-2.4 * dt), z: 0 }, true);
    c.still = c.speed < 0.4 ? c.still + dt : 0; if (c.still < (c.racer ? 0.6 : 3)) return;
    // Drive on if it is still pointing roughly the right way; otherwise wait there with its brake lights on.
    const home = this.spots(c.x, c.y, c.z, fx, fz).filter(p => { const f = frameAt(p.strip, p.s); return f.tx * fx + f.tz * fz > 0.93 && Math.abs(p.lat) < f.half - 1.2 && p.strip.s[p.strip.n - 1] - p.s > 20; })[0];
    if (home) { this.move(c, home); c.loose = false; c.speed = 0; c.accel = 0; }
  }
}

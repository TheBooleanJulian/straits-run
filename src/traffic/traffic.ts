import RAPIER from '@dimforge/rapier3d-compat';
import { boxFor, fresh, knock, type Dents } from './dents.ts';
import { arc } from '../online/link.ts';
import { calm, FLASH, HONK, react, type Outburst, type Temper } from './temper.ts';
import { clamp } from '../roads/line.ts';
import { GROUP } from '../roads/collision.ts';
import { spotAt, type Route } from '../roads/route.ts';
import { frameAt, levelAt, LANE, lanesAt, MARGIN, type Strip, type StripIndex } from '../roads/strip.ts';
import { type Buses, busFor, OFF } from './services.ts';
import { DESIGNS, FIFTH, pick as pickModel, size, TAXI_COLOURS, TAXI_MODELS, TRAILERS, weighted, type Design } from './designs.ts';

/** speed: how fast this kind likes to go in the left lane, in m/s. Each lane further right adds a little. */
/** share: how much of the traffic is this kind, from LTA's 2025 vehicle population shaped for an expressway. Each kind has ten models
 * in designs.ts; length, width and height here are only typical, and each vehicle takes its own from its model. */
export interface Kind { id: 'saloon' | 'suv' | 'mpv' | 'van' | 'lorry' | 'bus' | 'motorcycle' | 'bicycle' | 'pmd'; length: number; width: number; height: number; mass: number; speed: number; slow: boolean; share: number }
export const KINDS: Kind[] = [
  { id: 'saloon', length: 4.55, width: 1.8, height: 1.45, mass: 1350, speed: 21.5, slow: false, share: 0.34 },
  { id: 'suv', length: 4.5, width: 1.85, height: 1.63, mass: 1600, speed: 21, slow: false, share: 0.26 },
  { id: 'mpv', length: 4.7, width: 1.75, height: 1.78, mass: 1650, speed: 20.5, slow: false, share: 0.14 },
  { id: 'van', length: 4.9, width: 1.78, height: 1.95, mass: 1700, speed: 20, slow: false, share: 0.1 },
  { id: 'lorry', length: 7.5, width: 2.3, height: 3.0, mass: 6000, speed: 17, slow: true, share: 0.1 },
  { id: 'bus', length: 11.6, width: 2.5, height: 3.8, mass: 12000, speed: 16.5, slow: true, share: 0.06 },
];
/** Two-wheelers, kept apart from KINDS because they have their own rules. share: of all traffic, for motorcycles (about one vehicle in
 * seven in Singapore is one, a little fewer on an expressway). Bicycles and e-scooters only ride on town roads, at the kerb side. */
export const RIDERS = {
  moto: { id: 'motorcycle', length: 2.0, width: 0.8, height: 1.65, mass: 300, speed: 23, slow: false, share: 0.12 },
  cycle: { id: 'bicycle', length: 1.7, width: 0.6, height: 1.75, mass: 90, speed: 6.5, slow: false, share: 0 },
  pmd: { id: 'pmd', length: 1.1, width: 0.55, height: 1.8, mass: 90, speed: 5.5, slow: false, share: 0 },
} satisfies Record<string, Kind>;
/** Bicycles and e-scooters to keep on town roads near the player, per vehicle of traffic; and the share of saloons that are taxis. */
const TOWN_RIDERS = 0.08, TAXIS = 0.1;
/** How many of the vans and box lorries carry an advertisement. */
const AD_SHARE = 0.35;
const EXPRESSWAYS = new Set(['PIE', 'AYE', 'CTE', 'ECP', 'BKE', 'SLE', 'KJE', 'KPE', 'MCE', 'TPE']);
/** A road where bicycles and e-scooters may ride: anything that isn't an expressway or its slip roads, and the links across junctions, where riders give way to each other where the links cross. */
export const isTown = (st: Strip) => st.junction || (st.kind === 'carriageway' && !EXPRESSWAYS.has(st.road));
const twoWheel = (k: Kind) => k.id === 'motorcycle' || k.id === 'bicycle' || k.id === 'pmd';
/** A prime mover's semi-trailer, which follows its coupling as a real one does, so it cuts the inside of a bend.
 * x, z: middle of the trailer; ax, az: middle of its axles. */
export interface Trailer { box: 20 | 40; x: number; y: number; z: number; ax: number; az: number; yaw: number; pitch: number; vx: number; vz: number; body: RAPIER.RigidBody | null; dents?: Dents }
/** Where a vehicle is along one strip. A vehicle on a merge has a spot on both roads, so each side sees the other. */
interface Spot { strip: Strip; s: number; lat: number }
/** Metres in from the median edge. Unlike lat, it means the same lane wherever the road is wider or narrower. */
const inset = (st: Strip, s: number, lat: number) => frameAt(st, s).half - lat;
/** How far outside a strip's lanes a spot is; 0 when it is well inside. */
const off = (p: Spot) => Math.max(0, Math.abs(p.lat) - frameAt(p.strip, p.s).half + 1.6);
/** back: how far a trailer reaches behind the vehicle's own back, in metres. */
interface Mover { spots: Spot[]; speed: number; length: number; width: number; strip?: Strip; lane?: number; want?: number; back?: number }
/** A race rival: drives the route instead of wandering. top: metres per second on a clear road. push: a small nudge that keeps the race close. held: waiting for the start. */
export interface Racer { name: string; paint: number; route: Route; leg: number; top: number; push: number; held: boolean;
  /** 0 to 1: how late it brakes, how small a gap it takes and how hard it defends. guard: until when it covers the player's lane. */
  nerve: number; design: Design; guard?: number; flashed?: number }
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
  /** Where in its lane it rides, in metres to the median side; and a motorcycle squeezing between the lanes in a jam. */
  ride: number; filter: boolean;
  /** A bicycle or e-scooter: stays on town roads. */
  town: boolean;
  /** Seconds since its path was last worked out, for vehicles far away. */
  due?: number;
  /** Metres it has rolled, which turns its wheels. */
  rolled?: number;
  /** How far its nose is up or down on its springs, in radians: drawn only. */
  nod?: number;
  /** Leaning into a bend, for two-wheelers, in radians. */
  roll: number;
  /** A taxi's paint, whether it's hired, and where it will stop at the kerb for a fare. */
  taxi?: { paint: number; hired: boolean; stopAt: number | null; wait: number };
  /** The service a public bus runs on (see services.ts): it keeps to that service's route. */ service?: number;
  /** A bus's sign (a row of SIGNS in services.ts), and which advertisement a van or lorry carries (0: none). */
  sign?: number; ad?: number;
  /** Left in a roadside lot, with its lights off. */ parked?: boolean;
  /** Both indicators on: a taxi stopped at the kerb. */
  hazard: boolean;
  /** For the vehicle the player drives or looks at in the garage: its paint, whether its indicators are in the bright half of a blink, and its high beams. */
  paint?: number; finish?: number; lit?: boolean; beams?: boolean;
  trailer?: Trailer;
  /** Dents from knocks, kept while it is on the road; and the velocity it was given before the last physics step. */
  dents?: Dents; pre?: { x: number; z: number };
  /** Shared with other players (src/online/share.ts): its number, how often it has changed hands, which player runs it (nobody: this page does), and the last news of it. */
  net?: number; turn?: number; from?: number; news?: News;
  /** How the driver feels about the player (temper.ts); an outburst waiting to be heard and seen; the high-beam flash under way (started at this clock time); and until when it moves over for a player behind who flashed or honked. */
  mood?: Temper; honk?: Outburst; flash?: { pattern: number[]; at: number }; yieldUntil?: number; struck?: boolean;
}
/** What the page that runs a vehicle last said: when (the server's clock, ms), where, and how fast. s and lat are used on a road, the rest off it. gap: from there to where it was drawn, eased away. */
export interface News { w: number; strip: Strip | null; s: number; lat: number; v: number; x: number; y: number; z: number; yaw: number; vx: number; vz: number; rate: number; rise: number; gap: { x: number; y: number; z: number; yaw: number }; fresh: boolean }
export interface Player { x: number; y: number; z: number; vx: number; vz: number; length: number; width: number }

const NEAR = 130, FAR = 850, GAP = 5, TICK = 0.1;
/** Metres before the end of a merging expressway where traffic starts to line up. */
const ZIP = 260;
/** Lane 0 is the fast lane beside the median. Lanes come and go on the left, so the others keep their number. */
export const laneAt = (st: Strip, s: number, lane: number) => frameAt(st, s).half - MARGIN - (lane + 0.5) * LANE;

/** Light traffic: follows lanes, keeps its distance, changes lane when stuck, takes exits, and can be hit. */
export class Traffic {
  readonly cars: Vehicle[] = [];
  /** What its vehicles are to the physics. */ protected group = GROUP.car;
  /** Bumpers that have just come off, for whoever draws them to take: end -1 is the front. */
  /** Knocks since the last look, for sound and sparks: where, and how hard as a change of speed (m/s). own: the player was in it. */
  readonly bangs: { x: number; y: number; z: number; vx: number; vz: number; hard: number; own: boolean }[] = [];
  readonly shed: { car: Vehicle; end: -1 | 1 }[] = [];
  /** How many vehicles to keep around the player. */
  target = 0;
  /** The smallest space left in front of and behind a new vehicle, in metres: less in denser traffic. */
  space = 32;
  /** How wet the road is, 0 to 1: everyone drives a little slower and leaves more room. */
  wet = 0;
  /** Scales everyone's speed: below 1 in heavy traffic. */
  pace = 1;
  /** Other players as vehicles that traffic must look out for, and everyone who is somewhere on the map: nothing appears right in front of them. */ guests: Vehicle[] = []; others: { x: number; z: number }[] = [];
  /** The clock that news goes by (ms), and the numbers of vehicles this page has taken off the road since anyone last asked. */ time: () => number = () => performance.now(); readonly left: number[] = [];
  protected index: StripIndex; protected world: RAPIER.World | null; protected rnd: () => number;
  protected ids = 0; /** Seconds of traffic time. */ clock = 0; private player: Mover = { spots: [], speed: 0, length: 4.3, width: 1.8 };
  /** The one road each strip runs into; nothing where it forks. */
  private leads = new Map<Strip, Spot>();
  private slips = new Map<Strip, { strip: Strip; s: number }[]>();
  /** Where an expressway ends inside another one, and the same places seen from the road that carries on. */
  private tips = new Map<Strip, Spot>(); private joins = new Map<Strip, Spot[]>();
  /** Main roads in short pieces, so new vehicles are only looked for near the player. */
  private pieces: { strip: Strip; s: number; len: number; x: number; z: number; id: string }[] = []; private share: Record<string, number> = {};
  /** Town roads in short pieces, for bicycles and e-scooters. */
  private town: { strip: Strip; s: number; len: number; x: number; z: number }[] = [];

  constructor(index: StripIndex, world: RAPIER.World | null, rnd: () => number = Math.random) {
    this.index = index; this.world = world; this.rnd = rnd;
    for (const st of index.strips) if (st.kind === 'carriageway') { const end = st.s[st.n - 1] - 120; for (let s = 40; s < end; s += 200) { const f = frameAt(st, s + 100), i = st.s.findIndex(v => v >= s); let id = st.id; for (const p of st.parts) if (p.at <= i) id = p.id; this.pieces.push({ strip: st, s, len: Math.min(200, end - s), x: f.x, z: f.z, id }); } }
    for (const st of index.strips) if (isTown(st)) { const end = st.s[st.n - 1] - (st.junction ? 10 : 120); for (let s = st.junction ? 5 : 40; s < end; s += 150) { const f = frameAt(st, s + 40); this.town.push({ strip: st, s, len: Math.min(150, end - s), x: f.x, z: f.z }); } }
    for (const strip of index.strips) if (strip.kind === 'ramp' && !strip.quiet) for (const o of this.spots(strip.x[10], strip.y[10], strip.z[10], strip.tx[10], strip.tz[10])) if (o.strip.kind === 'carriageway') { const l = this.slips.get(o.strip); if (l) l.push({ strip, s: o.s }); else this.slips.set(o.strip, [{ strip, s: o.s }]); }
    for (const st of index.strips) { const e = st.n - 1, go = this.spots(st.x[e] + st.tx[e] * 2, st.y[e], st.z[e] + st.tz[e] * 2, st.tx[e], st.tz[e]).filter(o => o.strip !== st && o.strip.s[o.strip.n - 1] - o.s > 25); if (go.length === 1) this.leads.set(st, go[0]);
      const on = st.kind === 'carriageway' && st.to?.kind === 'carriageway' ? go.find(o => o.strip === st.to) : undefined; if (on) { this.tips.set(st, on); this.joins.set(on.strip, [...(this.joins.get(on.strip) ?? []), on]); } }
    for (const [a, b] of this.leads) for (const [p, q] of [[a, b.strip], [b.strip, a]]) { const l = this.beside.get(p); if (l) l.push(q); else this.beside.set(p, [q]); }
  }

  /** Which bus services use each road; without it, as on the menu, public buses are off service. */ buses: Buses | null = null;
  /** How busy each carriageway is compared with the others (1 = the same). */
  tide(share: Record<string, number>) { this.share = share; }
  protected spots(x: number, y: number, z: number, hx: number, hz: number): Spot[] {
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
      if (Math.abs(inset(p.strip, p.s, p.lat) - mine) > wide && !(moving && Math.abs(MARGIN + (o.want! + 0.5) * LANE - mine) < wide)) continue; const gap = d - (o.length + me.length) / 2 - (dir > 0 ? o.back ?? 0 : me.back ?? 0); if (!best || gap < best.gap) best = { gap, car: o }; } };
    for (const o of this.by.get(strip) ?? []) look(o); for (const n of this.beside.get(strip) ?? []) for (const o of this.by.get(n) ?? []) if (!o.spots.some(p => p.strip === strip)) look(o); look(this.player); return best;
  }

  /** Who is on each strip, worked out again after every tick and whenever someone joins, so nobody looks through all the traffic. */
  private by = new Map<Strip, Vehicle[]>();
  /** The strips that run into this one or that it runs into: ahead() sees across those joins. */
  private beside = new Map<Strip, Strip[]>();
  private sort() { this.by.clear(); for (const c of this.cars) this.file(c);
    for (const g of this.guests) { g.spots = this.spots(g.x, g.y, g.z, -Math.sin(g.yaw), -Math.cos(g.yaw)); const p = g.spots[0]; if (!p) continue; g.strip = p.strip; g.s = p.s; g.lat = p.lat; g.lane = g.want = clamp(Math.floor((frameAt(p.strip, p.s).half - MARGIN - p.lat) / LANE), 0, lanesAt(p.strip, p.s) - 1); this.file(g); } }
  private file(c: Vehicle) { let last: Strip | null = null; for (const p of c.spots) { if (p.strip === last) continue; last = p.strip; const l = this.by.get(p.strip); if (!l) this.by.set(p.strip, [c]); else if (l[l.length - 1] !== c) l.push(c); } }
  private join(c: Vehicle) { this.cars.push(c); this.file(c); }
  /** What the player is following in their lane, if anything. */
  leader(reach: number): { gap: number; speed: number } | null { for (const p of this.player.spots) { const f = this.nearest(this.player, p.strip, p.s, p.lat, 1, reach); if (f) return { gap: f.gap, speed: f.car.speed }; } return null; }
  /** Clears the space around a point, for when the player is put back on the road. */
  clear(x: number, z: number, r: number) { for (let i = this.cars.length - 1; i >= 0; i--) if (!this.cars[i].racer && Math.hypot(this.cars[i].x - x, this.cars[i].z - z) < r) this.remove(i); }
  /** Puts a rival on its route. */
  enter(racer: Racer, d: number, lane: number): Vehicle {
    const { strip, s, leg } = spotAt(racer.route, d), lat = laneAt(strip, s, lane), kind = KINDS[0], model = racer.design, dims = size(model); racer.leg = leg;
    const c: Vehicle = { racer, id: ++this.ids, kind, model, tint: 0, eager: 1, length: dims.length, width: dims.width, spots: [{ strip, s, lat }], speed: 0, strip, s, lat, lane, want: lane, accel: 0, braking: true, signal: 0, x: 0, y: 0, z: 0, yaw: 0, pitch: 0, loose: false, still: 0, body: null, vx: 0, vz: 0, nextLook: 0, seen: new Set(), exit: false, pinned: false, ride: 0, filter: false, town: false, roll: 0, hazard: false };
    this.pose(c); const f = frameAt(strip, s); c.spots = this.spots(c.x, c.y, c.z, f.tx, f.tz); this.join(c); return c;
  }
  /** Sends every rival home. */
  retire() { for (let i = this.cars.length - 1; i >= 0; i--) if (this.cars[i].racer) this.remove(i); }
  /** quiet: only here, as someone else runs it or has said so. */
  protected remove(i: number, quiet = false) { const c = this.cars[i]; if (c.net !== undefined && !quiet) this.left.push(c.net); if (c.body) this.world!.removeRigidBody(c.body); if (c.trailer?.body) this.world!.removeRigidBody(c.trailer.body); this.cars.splice(i, 1); for (const p of c.spots) { const l = this.by.get(p.strip), k = l ? l.indexOf(c) : -1; if (k >= 0) l!.splice(k, 1); } }

  /** first: fill the road before play starts, when nobody can see cars appear. */
  populate(p: Player, first = false) {
    for (let i = this.cars.length - 1; i >= 0; i--) { if (this.cars[i].racer) continue; if (this.cars[i].from !== undefined) continue; const d = this.away(this.cars[i], p); if (Math.hypot(this.cars[i].x - p.x, this.cars[i].z - p.z) > FAR * 1.15 || (this.cars[i].still > 25 && d > 260) || (d > 220 && this.cars[i].service !== undefined && this.cars[i].sign === OFF)) this.remove(i); }
    this.townRiders(p, first);
    let count = this.cars.filter(c => !c.racer && !c.town).length;
    while (count > this.target) { let far = -1, d = -1; this.cars.forEach((c, i) => { const e = this.away(c, p); if (!c.racer && !c.town && c.from === undefined && e > d) { far = i; d = e; } }); if (far < 0 || (this.others.length && d < 350)) break; this.remove(far); count--; }
    if (count >= this.target) return; let total = 0; const near = this.pieces.filter(o => Math.hypot(o.x - p.x, o.z - p.z) < FAR + 100).map(o => ({ ...o, to: (total += o.len * (this.share[o.id] ?? 1)) })); if (!near.length) return;
    const v = Math.hypot(p.vx, p.vz) || 1;
    for (let k = 0; k < (first ? 4000 : 60) && count < this.target; k++) {
      const pick = this.rnd() * total, w = near.find(o => pick <= o.to) ?? near[0], s = w.s + this.rnd() * w.len, f = frameAt(w.strip, s);
      const dx = f.x - p.x, dz = f.z - p.z, d = Math.hypot(dx, dz), ahead = (dx * p.vx + dz * p.vz) / (d * v || 1) > -0.2;
      if (d > FAR || d < (first ? 45 : ahead ? 620 : 320) || this.seen(f.x, f.z, first ? 45 : 320)) continue; // never appear close by or where the player is about to be
      let r = this.rnd(), kind: Kind = KINDS[0]; for (const q of KINDS) { if (r < q.share) { kind = q; break; } r -= q.share; } if (this.rnd() < RIDERS.moto.share) kind = RIDERS.moto;
      const many = lanesAt(w.strip, s), lane = kind.slow ? many - 1 : Math.floor(this.rnd() * many), moto = kind === RIDERS.moto, ride = moto ? (this.rnd() - 0.5) * 1.5 : 0, lat = laneAt(w.strip, s, lane) + ride;
      // One random number picks both the model (by how common it is) and, through its digits further down, the paint.
      const tint = this.rnd(), cab = kind.id === 'saloon' && this.rnd() < TAXIS, bus = kind.id === 'bus' ? busFor(this.buses, w.strip, s, tint, (tint * 613.7) % 1) : null, model = bus ? bus.model : cab ? DESIGNS.find(d => d.id === weighted(TAXI_MODELS, tint).id)! : pickModel(moto ? 'moto' : kind.id as Design['group'], tint), dims = size(model);
      const c: Vehicle = { id: ++this.ids, kind, model, tint, eager: 0.92 + this.rnd() * 0.18, length: dims.length, width: dims.width, spots: [{ strip: w.strip, s, lat }], speed: 0, strip: w.strip, s, lat, lane, want: lane, accel: 0, braking: false, signal: 0,
        x: 0, y: 0, z: 0, yaw: 0, pitch: 0, loose: false, still: 0, body: null, vx: 0, vz: 0, nextLook: this.rnd() * 4, seen: new Set(), exit: this.rnd() < 0.4, pinned: false, ride, filter: false, town: false, roll: 0, hazard: false };
      if (bus) { c.sign = bus.sign; c.service = bus.service; if (bus.service !== undefined) c.exit = false; } if (kind.id === 'van' || kind.id === 'lorry') c.ad = (tint * 421.3) % 1 < AD_SHARE ? 1 + Math.floor(((tint * 87.1) % 1) * 3) : 0;
      if (cab) { c.taxi = { paint: weighted(TAXI_COLOURS, (tint * 7919) % 1).hex, hired: this.rnd() < 0.45, stopAt: null, wait: 0 }; c.eager = 1.05 + this.rnd() * 0.12; }
      if (model.trailer) c.back = this.hitch(model) + TRAILERS[model.trailer].L - TRAILERS[model.trailer].kingpin - dims.length / 2;
      const a = this.nearest(c, w.strip, s, lat, 1, 60), b = this.nearest(c, w.strip, s, lat, -1, 60); if ((a && a.gap < this.space) || (b && b.gap < this.space)) continue;
      c.speed = this.cruise(c); this.pose(c); if (model.trailer) this.couple(c, model.trailer); c.spots = this.spots(c.x, c.y, c.z, f.tx, f.tz); this.join(c); count++;
    }
  }

  /** Is another player within r of here? */
  protected seen(x: number, z: number, r: number) { return this.others.some(o => Math.hypot(o.x - x, o.z - z) < r); }
  /** How far a vehicle is from whoever is nearest to it. */
  protected away(c: { x: number; z: number }, p: Player) { let d = Math.hypot(c.x - p.x, c.z - p.z); for (const o of this.others) d = Math.min(d, Math.hypot(c.x - o.x, c.z - o.z)); return d; }
  /** Keeps a few bicycles and e-scooters on the town roads near the player, riding at the kerb side of the left lane. */
  private townRiders(p: Player, first: boolean) {
    const near = this.town.filter(o => Math.hypot(o.x - p.x, o.z - p.z) < FAR); if (!near.length) return;
    let have = this.cars.filter(c => c.town).length; const want = Math.max(2, Math.round(this.target * TOWN_RIDERS));
    for (let k = 0; k < (first ? 400 : 20) && have < want; k++) {
      const w = near[Math.floor(this.rnd() * near.length)], s = w.s + this.rnd() * w.len, f = frameAt(w.strip, s), d = Math.hypot(f.x - p.x, f.z - p.z); if (d > FAR || d < (first ? 45 : 320) || this.seen(f.x, f.z, first ? 45 : 320)) continue;
      const kind = this.rnd() < 0.5 ? RIDERS.cycle : RIDERS.pmd, tint = this.rnd(), model = pickModel(kind === RIDERS.cycle ? 'cycle' : 'pmd', tint), dims = size(model), lane = lanesAt(w.strip, s) - 1, ride = -(LANE / 2 - dims.width / 2 - 0.35), lat = laneAt(w.strip, s, lane) + ride;
      const c: Vehicle = { id: ++this.ids, kind, model, tint, eager: 0.85 + this.rnd() * 0.3, length: dims.length, width: dims.width, spots: [{ strip: w.strip, s, lat }], speed: 0, strip: w.strip, s, lat, lane, want: lane, accel: 0, braking: false, signal: 0,
        x: 0, y: 0, z: 0, yaw: 0, pitch: 0, loose: false, still: 0, body: null, vx: 0, vz: 0, nextLook: 0, seen: new Set(), exit: false, pinned: false, ride, filter: false, town: true, roll: 0, hazard: false };
      const a = this.nearest(c, w.strip, s, lat, 1, 40), b = this.nearest(c, w.strip, s, lat, -1, 40); if ((a && a.gap < 20) || (b && b.gap < 20)) continue;
      c.speed = this.cruise(c); this.pose(c); c.spots = this.spots(c.x, c.y, c.z, f.tx, f.tz); this.join(c); have++;
    }
  }
  /** How far behind a prime mover's middle its coupling is. */
  private hitch(d: Design) { return FIFTH - size(d).length / 2; }
  /** Hitches a trailer on, lined up straight behind. */
  private couple(c: Vehicle, box: 20 | 40) {
    const t = TRAILERS[box], fx = -Math.sin(c.yaw), fz = -Math.cos(c.yaw), k = this.hitch(c.model), kx = c.x - fx * k, kz = c.z - fz * k, mid = t.L / 2 - t.kingpin, reach = (t.axles[0] + t.axles[t.axles.length - 1]) / 2 - t.kingpin;
    c.trailer = { box, x: kx - fx * mid, y: c.y, z: kz - fz * mid, ax: kx - fx * reach, az: kz - fz * reach, yaw: c.yaw, pitch: c.pitch, vx: 0, vz: 0, body: null };
  }
  /** Drags the trailer after its coupling: the axles move straight towards the coupling, so the trailer cuts the inside of a bend. */
  private haul(c: Vehicle, dt: number) {
    const tr = c.trailer!, t = TRAILERS[tr.box], fx = -Math.sin(c.yaw), fz = -Math.cos(c.yaw), k = this.hitch(c.model), kx = c.x - fx * k, kz = c.z - fz * k, reach = (t.axles[0] + t.axles[t.axles.length - 1]) / 2 - t.kingpin;
    let dx = kx - tr.ax, dz = kz - tr.az; const d = Math.hypot(dx, dz) || 1; dx /= d; dz /= d; tr.ax = kx - dx * reach; tr.az = kz - dz * reach;
    const mid = t.L / 2 - t.kingpin, x = kx - dx * mid, z = kz - dz * mid; tr.vx = (x - tr.x) / dt; tr.vz = (z - tr.z) / dt; tr.x = x; tr.z = z; tr.yaw = Math.atan2(-dx, -dz);
    const ground = (px: number, pz: number) => { let best = c.y, gap = 2; for (const h of this.index.at(px, pz, 1)) if (Math.abs(h.y - c.y) < gap) { gap = Math.abs(h.y - c.y); best = h.y; } return best; };
    const ay = ground(tr.ax, tr.az); tr.y = (c.y + ay) / 2; tr.pitch = Math.atan2(c.y - ay, reach);
  }

  /** Where a car is along the road it shares with a merging expressway, and which lane it will be in there. Null away from such places. */
  private zip(c: Vehicle): { strip: Strip; s: number; lat: number; left: number } | null {
    const st = c.strip, tip = this.tips.get(st), all = st.s[st.n - 1]; if (tip && c.s > all - ZIP) return { strip: tip.strip, s: tip.s - (all - c.s), lat: c.lat + tip.lat, left: all - c.s };
    for (const o of this.joins.get(st) ?? []) if (c.s > o.s - ZIP && c.s < o.s + 10) return { strip: st, s: c.s, lat: c.lat, left: o.s - c.s };
    return null;
  }
  /** In the slipstream of another racer or the player, close behind and in line. */
  private towed(c: Vehicle): boolean { const near = (o: Mover) => o !== c && o.speed > 25 && o.spots.some(p => { const d = this.ahead(p, c.strip, c.s); return d !== null && d > 4 && d < 26 && Math.abs(p.lat - c.lat) < 1.3; }); return near(this.player) || this.cars.some(o => o.racer && near(o)); }
  private cruise(c: Vehicle): number {
    if (c.racer) { let v = c.racer.top * c.racer.push * (this.towed(c) ? 1.05 : 1); for (let d = 0; d <= 200; d += 14) { const a = frameAt(c.strip, c.s + d), b = frameAt(c.strip, c.s + d + 14), turn = Math.abs(Math.atan2(a.tx * b.tz - a.tz * b.tx, a.tx * b.tx + a.tz * b.tz)) / 14; if (turn > 0.002) v = Math.min(v, Math.sqrt((5.4 + c.racer.nerve * 1.4) * (1 - this.wet * 0.28) / turn + 2 * 5 * Math.max(0, d - 8))); } return Math.max(v, 6); }
    const st = c.strip, many = lanesAt(st, c.s), slick = 1 - this.wet * 0.2; let v = (c.kind.speed + (c.town ? 0 : clamp(many - 1 - c.lane, 0, 3) * 2)) * c.eager;
    // On an expressway cars keep to about 90 km/h or a little under, and do 90 to 110 in the fast lane on the right.
    if (!c.kind.slow && !c.town && EXPRESSWAYS.has(st.road) && st.kind === 'carriageway') { const fast = c.lane === 0 && many >= 3; v = ((fast ? 30.5 : 25.6) + (c.kind.speed - 21) * 0.3) * (1 + (c.eager - 1) * (fast ? 0.9 : 0.5)); }
    if (!c.town) v *= this.pace; v *= slick;
    if (c.filter) v = Math.min(v, 9); // squeezing between stopped cars, slowly
    if (st.kind !== 'carriageway') v = Math.min(v, 18);
    // Slow down for bends within reach.
    for (let d = 0; d <= 60; d += 12) { const a = frameAt(st, c.s + d), b = frameAt(st, c.s + d + 10), turn = Math.abs(Math.atan2(a.tx * b.tz - a.tz * b.tx, a.tx * b.tx + a.tz * b.tz)) / 10; if (turn > 0.002) v = Math.min(v, Math.sqrt(2.6 / turn + 2 * 1.6 * Math.max(0, d - 6))); }
    return Math.max(v, 4);
  }

  private think(c: Vehicle, time: number) {
    const g = c.racer; if (g?.held) { c.accel = -8; c.braking = true; return; }
    /* Ordinary drivers are gentle. Rivals pull like the player's car, brake later and follow closer. */
    const pull = g ? Math.min(6, 150 / Math.max(c.speed, 1)) : 1.4, brake = g ? 5 + g.nerve : 2.6, follow = g ? 0.42 - g.nerve * 0.16 : 1.3 + this.wet * 0.5, room = g ? 3 - g.nerve * 0.6 : GAP;
    const want = this.cruise(c), quick = c.kind === RIDERS.moto ? 1.8 : 1; let accel = pull * quick * (1 - (c.speed / want) ** 4); if (c.speed > want) accel = Math.max(accel, g ? -6 : -2);
    const hold = (gap: number, speed: number) => { const close = c.speed - speed, need = room + c.speed * follow + (c.speed * close) / (2 * Math.sqrt(pull * brake)); accel = Math.min(accel, gap < 1 ? -8 : pull * (1 - (c.speed / want) ** 4 - (Math.max(room, need) / gap) ** 2)); };
    let blocked = false;
    // A taxi on a town road now and then pulls in at the kerb for a fare, with its hazard lights on, and drives on hired.
    const cab = c.taxi; if (cab && cab.stopAt === null && !cab.hired && isTown(c.strip) && c.lane === lanesAt(c.strip, c.s) - 1 && c.strip.s[c.strip.n - 1] - c.s > 200 && this.rnd() < 0.004) { cab.stopAt = c.s + 50 + this.rnd() * 40; c.ride = -(LANE / 2 - c.width / 2 - 0.2); }
    if (cab && cab.stopAt !== null) { const left = cab.stopAt - c.s; c.hazard = left < 40; hold(Math.max(left, 0.5), 0); if (c.speed < 0.3 && left < 4 && (cab.wait += TICK) > 12) { cab.hired = true; cab.stopAt = null; cab.wait = 0; c.hazard = false; c.ride = 0; } }
    // A motorcycle in a jam squeezes between the lanes on the median side, slowly, and goes back into its lane once it clears.
    if (c.kind === RIDERS.moto && !g) { const many = lanesAt(c.strip, c.s), f = this.nearest(c, c.strip, c.s, laneAt(c.strip, c.s, c.lane), 1, 30); c.filter = c.lane > 0 && c.want === c.lane && !!f && f.car.speed < 5 && many > 1; }
    for (const p of c.spots) { const f = this.nearest(c, p.strip, p.s, p.lat, 1, 20 + c.speed * 4.5); if (f) { hold(f.gap, f.car.speed); if (p.strip === c.strip && f.car.speed < want - 1.5 && f.gap < 18 + c.speed * 1.6) blocked = true; } }
    if (c.want !== c.lane) { const f = this.nearest(c, c.strip, c.s, laneAt(c.strip, c.s, c.want), 1, 20 + c.speed * 4.5); if (f) hold(f.gap, f.car.speed); }
    // Joining from a slip road: give way to anyone alongside.
    if (c.strip.kind === 'ramp') for (const p of c.spots) if (p.strip.kind === 'carriageway' && c.s > c.strip.s[c.strip.n - 1] * 0.5) for (const o of [...this.cars, ...this.guests, this.player]) if (o !== c) for (const q of o.spots)
      if (q.strip === p.strip && !o.spots.some(r => r.strip === c.strip) && Math.abs(q.lat - p.lat) < 4.2 && q.s - p.s < o.length / 2 + c.length / 2 && q.s - p.s > -9 - c.length) { const gap = q.s - p.s; accel = Math.min(accel, gap > -4 || o.speed > c.speed ? -2.2 : accel); }
    // Where one expressway runs into another, both sides zip together: each car follows whoever is next ahead in the lane they will share.
    const me = this.zip(c); if (me) for (const o of this.cars) if (o !== c && o.strip !== c.strip) { const it = this.zip(o); if (!it || it.strip !== me.strip || Math.abs(it.lat - me.lat) > 3.1) continue;
      const gap = it.s - me.s; if (gap < 0 || (gap === 0 && o.id > c.id) || gap > 20 + c.speed * 4.5) continue; const was = accel; hold(gap - (o.length + c.length) / 2, o.speed); accel = Math.max(accel, Math.min(was, me.left > 70 ? -2.6 : -8)); }
    // Let in someone waiting where their lane ends just ahead on the right: stop short of them so they can move across.
    // Only from behind them: a car already alongside drives on, or neither could move.
    if (!g) for (const o of this.by.get(c.strip) ?? []) if (o !== c && !o.racer && o.strip === c.strip && o.lane === c.lane + 1 && o.want === o.lane && o.still > 2) { const d = o.s - c.s;
      if (d - (o.length + c.length) / 2 > 2 && d < 30 + c.speed * 2 && this.laneEnds(o.strip, o.s, o.lane) < 150) hold(Math.max(d - (o.length + c.length) / 2 - 8, 0.5), 0); }
    const drift = laneAt(c.strip, c.s, c.want) - c.lat; c.pinned = false;
    if (Math.abs(drift) > 0.3) for (const o of [...this.cars, ...this.guests, this.player]) if (o !== c) for (const p of o.spots) { const d = this.ahead(p, c.strip, c.s); if (d !== null && Math.abs(d) < (o.length + c.length) / 2 + 3 && (p.lat - c.lat) * drift > 0 && Math.abs(p.lat - c.lat) < (o.width + c.width) / 2 + 0.9) { c.pinned = true; if (d >= -2) accel = Math.min(accel, -1.2); } }
    // Lane changes: only when stuck, and only into a real gap.
    const st = c.strip, many = lanesAt(st, c.s), ends = !g && c.want === c.lane && c.lane > 0 ? this.laneEnds(st, c.s, c.lane) : Infinity, ending = ends < 320;
    // Where junction links cross on the level, a rider gives way to another one about to cross its path; the lower number goes first.
    if (c.town) for (const o of this.cars) if (o !== c && o.town && o.strip !== c.strip) { const dx = o.x - c.x, dz = o.z - c.z, d = Math.hypot(dx, dz); if (d > 9 || d < 0.01) continue;
      const ahead = (dx * -Math.sin(c.yaw) + dz * -Math.cos(c.yaw)) / d, theirs = (-dx * -Math.sin(o.yaw) + -dz * -Math.cos(o.yaw)) / d; if (ahead > 0.3 && (theirs <= 0.3 || o.id < c.id)) hold(Math.max(d - 2.5, 0.5), o.speed * Math.max(0, ahead)); }
    if (c.town) { c.want = c.lane = many - 1; c.signal = 0; c.accel = clamp(accel, -6, 1.2); c.braking = c.accel < -0.9 || c.speed < 0.3; return; } // bicycles and e-scooters keep to the kerb
    if (ends < 150 && !(c.exit && this.slipAhead(st, c.s, c.seen))) hold(Math.max(ends - 12 - c.length / 2, 0.5), 0);
    if (g) this.pickLane(c, g, time, hold);
    else if ((time > c.nextLook || (c.yieldUntil ?? 0) > time) && c.want === c.lane && !c.filter && !c.hazard) {
      const left = st.s[st.n - 1] - c.s;
      c.nextLook = time + (ending ? 0.4 : (c.kind === RIDERS.moto || c.taxi ? 0.8 : 1.5) + this.rnd() * 3);
      if (left > 90 || ending) for (const lane of ending ? [c.lane - 1] : (c.yieldUntil ?? 0) > time ? [c.lane + 1] : blocked && !c.kind.slow ? [c.lane - 1, c.lane + 1] : this.rnd() < (c.kind.slow || c.exit ? 0.5 : 0.12) ? [c.lane + 1] : []) {
        if (lane < 0 || lane >= many || (lane > c.lane && this.laneEnds(st, c.s, lane) < 400)) continue; const lat = laneAt(st, c.s, lane), a = this.nearest(c, st, c.s, lat, 1, 90), b = this.nearest(c, st, c.s, lat, -1, 90);
        // Where a lane ends, a car that has stopped behind to let this one in only needs a little room.
        const waved = (o: Mover, d: number) => ending && o.speed < 0.5 && d < 0;
        const side = [...this.cars, ...this.guests].some(o => o !== c && o.spots.some(p => { const d = this.ahead(p, st, c.s); return d !== null && Math.abs(d) < (o.length + c.length) / 2 + (o.back ?? 0) + (c.back ?? 0) + (waved(o, d) ? 2.5 : 6) && o.strip === p.strip && o.want === lane; }));
        if (side || (a && a.gap < 9 + c.speed * 0.8 + Math.max(0, c.speed - a.car.speed) * 3) || (b && b.gap < (waved(b.car, -1) ? 2.5 : 9) + Math.max(0, b.car.speed - c.speed) * (ending ? 2.5 : 4))) continue;
        if (lane > c.lane) c.yieldUntil = 0; // moved over once for the player behind; that is enough
        c.want = lane; break;
      }
    }
    const onSlip = st.kind === 'ramp' && c.spots.some(p => p.strip.kind === 'carriageway'); // moving across: lane numbers count from the right
    c.signal = c.hazard ? 0 : c.want !== c.lane ? (c.want > c.lane ? -1 : 1) : onSlip ? (c.s < 200 ? -1 : 1) : c.exit && c.lane === many - 1 && this.slipAhead(st, c.s, c.seen) ? -1 : 0;
    c.accel = clamp(accel, -8, g ? pull : 2); c.braking = c.accel < -0.9 || c.speed < 0.3;
    // A bus leaves where its service does. One that could not is off service from there, and goes home once it is out of sight.
    if (c.service !== undefined && st.kind === 'carriageway' && this.buses) { const end = st.s[st.n - 1]; c.exit = !this.buses.runs(c.service, st, Math.min(c.s + 450, end - 60)); if (c.exit && c.sign !== OFF && !this.buses.runs(c.service, st, c.s) && !this.buses.runs(c.service, st, Math.max(0, c.s - 400))) c.sign = OFF; }
    // Take an exit now and then.
    if (!g) for (const p of c.spots) if (p.strip !== c.strip && p.strip.kind === 'ramp' && !p.strip.quiet && c.strip.kind === 'carriageway' && !c.seen.has(p.strip) && p.s > 20 && p.s < 90 && Math.abs(p.lat) < frameAt(p.strip, p.s).half - 1.4 && !c.seen.has(p.strip)) { c.seen.add(p.strip); if (c.exit && c.lane === many - 1 && c.want === c.lane && (c.service === undefined || c.sign === OFF || !this.buses || this.buses.runs(c.service, p.strip, p.s))) this.move(c, p); }
  }
  /** Rivals look for the lane that lets them go fastest, and get across in time for the exits on their route. */
  private pickLane(c: Vehicle, g: Racer, time: number, hold: (gap: number, speed: number) => void) {
    const st = c.strip, leg = g.route.legs[g.leg], next = g.route.legs[g.leg + 1], many = lanesAt(st, c.s); let must = -1;
    if (leg?.strip === st && leg.exit && next) { const left = leg.b - c.s;
      for (const p of c.spots) if (p.strip === next.strip && p.s > 20 && Math.abs(p.lat) < frameAt(p.strip, p.s).half - 1.4) { this.move(c, p); return; }
      if (left < 700) { must = leg.exit.side < 0 ? many - 1 : 0; if (c.lane !== must && left < 260) hold(Math.max(left + 40, 1), 8); } }
    // Slower traffic in the way gets the high beams, and the horn from the bolder ones, and moves over if it can.
    const slow = this.nearest(c, st, c.s, laneAt(st, c.s, c.lane), 1, 70)?.car as Vehicle | undefined; if (slow?.kind && !slow.racer && c.speed > slow.speed + 4 && time > (g.flashed ?? 0)) { g.flashed = time + 4; c.flash = { pattern: FLASH.twice, at: time }; if (g.nerve > 0.7) c.honk = { horn: HONK.tap2, level: 0.8, why: 'race' }; if (!slow.town) { slow.yieldUntil = time + 5; slow.nextLook = 0; } }
    // The player beside it: lean over to that side of the lane, without touching. The player coming up behind: cover that lane for a moment.
    let cover = -1; c.ride = 0; for (const p of this.player.spots) { if (p.strip !== st) continue; const d = p.s - c.s, lane = clamp(Math.floor((frameAt(st, c.s).half - MARGIN - p.lat) / LANE), 0, many - 1); if (Math.abs(d) < 7 && Math.abs(lane - c.lane) === 1) c.ride = Math.sign(p.lat - c.lat) * 0.42 * g.nerve;
      if (d < -7 && d > -38 && this.player.speed > c.speed - 2 && lane !== c.lane && must < 0) { if (time > (g.guard ?? 0) + 5 - g.nerve * 3) g.guard = time + 1.6; if (time < (g.guard ?? 0)) cover = lane; } }
    if (c.want !== c.lane || time < c.nextLook) return; c.nextLook = time + 0.3 - g.nerve * 0.12;
    const worth = (lane: number) => { const f = this.nearest(c, st, c.s, laneAt(st, c.s, lane), 1, 220), ends = this.laneEnds(st, c.s, lane), free = f ? f.gap + (f.car.speed - c.speed) * 5 : 220; return Math.min(free, 220, ends < 440 && lane !== must ? ends - 60 : 220) - (must >= 0 ? Math.abs(lane - must) * 400 : 0) + (cover >= 0 && Math.abs(lane - cover) < Math.abs(c.lane - cover) ? 45 + g.nerve * 40 : 0); };
    let pick = c.lane, best = worth(c.lane) + 18;
    for (const lane of [c.lane - 1, c.lane + 1]) { if (lane < 0 || lane >= many) continue; const lat = laneAt(st, c.s, lane), a = this.nearest(c, st, c.s, lat, 1, 60), b = this.nearest(c, st, c.s, lat, -1, 60);
      const side = this.cars.some(o => o !== c && o.spots.some(p => { const d = this.ahead(p, st, c.s); return d !== null && Math.abs(d) < (o.length + c.length) / 2 + 3 && o.strip === p.strip && o.want === lane; }));
      if (side || (a && a.gap < 4 - g.nerve + Math.max(0, c.speed - a.car.speed) * (0.95 - g.nerve * 0.2)) || (b && b.gap < 4 - g.nerve + Math.max(0, b.car.speed - c.speed) * (1.2 - g.nerve * 0.3))) continue; const w = worth(lane); if (w > best) { best = w; pick = lane; } }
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
    const f = frameAt(c.strip, c.s), g = frameAt(c.strip, c.s + 2); c.x = f.x - f.tz * c.lat; c.z = f.z + f.tx * c.lat; c.y = levelAt(c.strip, f, c.x, c.z); c.yaw = Math.atan2(-f.tx, -f.tz); c.pitch = Math.atan2(g.y - f.y, 2);
  }

  /** One physics step. Call before world.step(), then call after(). */
  step(dt0: number, p: Player) {
    this.at = p; this.steps++; 
    this.clock += dt0; const tick = Math.floor(this.clock / TICK) !== Math.floor((this.clock - dt0) / TICK);
    if (tick) {
      const v = Math.hypot(p.vx, p.vz), q = this.player; q.speed = v; q.length = p.length; q.width = p.width; q.spots = [];
      for (const h of this.index.at(p.x, p.z, 0.4)) if (Math.abs(h.y - p.y) < 1.8) { q.spots.push({ strip: h.strip, s: h.s, lat: h.lateral }); q.speed = p.vx * h.strip.tx[h.i] + p.vz * h.strip.tz[h.i]; }
      for (const c of this.cars) c.spots = this.spots(c.x, c.y, c.z, -Math.sin(c.yaw), -Math.cos(c.yaw));
      this.sort(); this.ticks++;
      // Out of sight, drivers think half as often.
      for (const c of this.cars) if (!c.loose && c.from === undefined && !(this.world && !c.body && !c.racer && (c.id + this.ticks) % 2 && Math.hypot(c.x - p.x, c.z - p.z) > 260)) this.think(c, this.clock);
      this.tempers(p);
    }
    for (let i = this.cars.length - 1; i >= 0; i--) {
      const c = this.cars[i]; if (c.from !== undefined) { this.glide(c, dt0, p); continue; } if (c.loose) { this.slide(c, dt0); continue; }
      // Beyond the reach of the physics, a vehicle works out its path every fourth step and glides straight in between.
      let dt = dt0; if (this.world && !c.body && !c.racer && dt0 < 0.012) { c.due = (c.due ?? 0) + dt0; if ((this.steps + c.id) % 4 && c.due < 0.05) { c.x += c.vx * dt0; c.z += c.vz * dt0; continue; } dt = c.due; c.x -= c.vx * (dt - dt0); c.z -= c.vz * (dt - dt0); } c.due = 0;
      c.speed = Math.max(0, c.speed + c.accel * dt); const wide = frameAt(c.strip, c.s).half; c.s += c.speed * dt; c.lat += frameAt(c.strip, c.s).half - wide; /* keep station from the median as the road widens */ c.still = c.speed < 0.3 ? c.still + dt : 0;
      const goal = laneAt(c.strip, c.s, c.want) + c.ride + (c.filter ? LANE / 2 - c.ride : 0), move = goal - c.lat, rate = Math.min(c.racer ? 3.4 + c.racer.nerve * 1.4 : 1.5, 0.25 + c.speed * 0.08, c.speed * 0.3) * dt; /* wheels only take it sideways while it rolls */ c.rolled = (c.rolled ?? 0) + c.speed * dt; const sway = c.pinned ? 0 : clamp(move * 1.2 * dt, -rate, rate); c.lat += sway;
      const edge = frameAt(c.strip, c.s).half - c.width / 2 - 0.3; c.lat = clamp(c.lat, -edge, edge);
      if (Math.abs(move) < 0.25) c.lane = c.want;
      const most = lanesAt(c.strip, c.s) - 1; if (c.want > most && c.pinned === false && Math.abs(laneAt(c.strip, c.s, most) - c.lat) < LANE * 0.6) c.want = c.lane = most;
      const x = c.x, z = c.z;
      if (c.s > c.strip.s[c.strip.n - 1] - 1.5) { // onto the next road
        const next = this.spots(c.x, c.y, c.z, -Math.sin(c.yaw), -Math.cos(c.yaw)).filter(o => o.strip !== c.strip && o.strip.s[o.strip.n - 1] - o.s > 25 && (!c.town || isTown(o.strip))).sort((a, b) => off(a) - off(b) + (c.racer ? (c.racer.route.legs[c.racer.leg + 1]?.strip === b.strip ? 9 : 0) - (c.racer.route.legs[c.racer.leg + 1]?.strip === a.strip ? 9 : 0) : 0))[0];
        // A bicycle or e-scooter whose road runs out onto an expressway waits at the end, out of sight it goes home.
        if (!next && c.town && Math.hypot(c.x - p.x, c.z - p.z) < NEAR) { c.s = c.strip.s[c.strip.n - 1] - 1.6; c.speed = 0; c.accel = 0; }
        else if (!next) { this.remove(i); continue; } else { this.move(c, next); c.seen.clear(); c.exit = !c.racer && !c.town && c.service === undefined && this.rnd() < 0.4; if (c.town) { c.lane = c.want = lanesAt(c.strip, c.s) - 1; } }
      }
      const was = c.yaw; this.pose(c); c.yaw -= Math.atan2(sway / dt, Math.max(c.speed, 4)); c.vx = (c.x - x) / dt; c.vz = (c.z - z) / dt;
      if (twoWheel(c.kind)) { let turn = c.yaw - was; turn -= Math.round(turn / (2 * Math.PI)) * 2 * Math.PI; const lean = clamp(Math.atan(c.speed * turn / dt / 9.81), -0.6, 0.6); c.roll += (lean - c.roll) * Math.min(1, dt * 5); }
      if (c.trailer) this.haul(c, dt);
      if (this.world) this.steer(c, x, z, p);
    }
  }
  /** A vehicle another player runs: carried forward from the last news of it to now, with any correction eased in. */
  protected glide(c: Vehicle, dt0: number, p: Player) {
    let dt = dt0; if (this.world && !c.body && dt0 < 0.012 && !c.news!.fresh) { c.due = (c.due ?? 0) + dt0; if ((this.steps + c.id) % 4 && c.due < 0.05) { c.x += c.vx * dt0; c.z += c.vz * dt0; return; } dt = c.due; c.x -= c.vx * (dt - dt0); c.z -= c.vz * (dt - dt0); } c.due = 0;
    const n = c.news!, { x, y, z, yaw, vx, vz } = c; this.foresee(c, n, clamp((this.time() - n.w) / 1000, 0, 1.6)); const g = n.gap, turn = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
    if (n.fresh) { n.fresh = false; g.x = x + vx * dt - c.x; g.y = y - c.y; g.z = z + vz * dt - c.z; g.yaw = turn(yaw - c.yaw); if (Math.hypot(g.x, g.z) > 14) g.x = g.y = g.z = g.yaw = 0; } else { const k = Math.exp(-dt * 4); g.x *= k; g.y *= k; g.z *= k; g.yaw *= k; }
    c.x += g.x; c.y += g.y; c.z += g.z; c.yaw += g.yaw; const far = Math.hypot(c.x - x, c.z - z) > 14; c.vx = far ? 0 : (c.x - x) / dt; c.vz = far ? 0 : (c.z - z) / dt; c.speed = n.v; c.still = c.speed < 0.3 ? c.still + dt : 0; c.rolled = (c.rolled ?? 0) + c.speed * dt;
    if (twoWheel(c.kind)) { const lean = clamp(Math.atan(c.speed * turn(c.yaw - yaw) / dt / 9.81), -0.6, 0.6); c.roll += (lean - c.roll) * Math.min(1, dt * 5); } if (c.trailer) { if (far) this.couple(c, c.trailer.box); else this.haul(c, dt); } if (this.world) this.steer(c, far ? c.x : x, far ? c.z : z, p);
  }
  /** Where it is t seconds after the news of it: along its road, or on the curve it was on. */
  private foresee(c: Vehicle, n: News, t: number) {
    if (n.strip) { let strip = n.strip, s = n.s + n.v * t, end = strip.s[strip.n - 1] - 0.5; for (let k = 0; k < 3 && s > end; k++) { const go = this.leads.get(strip); if (!go) { s = end; break; } s = go.s + s - end; strip = go.strip; end = strip.s[strip.n - 1] - 0.5; } c.strip = strip; c.s = s; c.lat = n.lat; this.pose(c); return; }
    const on = Math.min(t, 1), v = -Math.sin(n.yaw) * n.vx - Math.cos(n.yaw) * n.vz, side = Math.cos(n.yaw) * n.vx - Math.sin(n.yaw) * n.vz; /* sideways: it is sliding, not steering */ if (Math.abs(side) > 1) { c.x = n.x + n.vx * on; c.z = n.z + n.vz * on; c.yaw = n.yaw + n.rate * Math.min(on, 0.3); } else [c.x, c.z, c.yaw] = arc(n.x, n.z, n.yaw, v, n.rate, on);
    c.y = n.y + n.rise * Math.min(on, 0.4); c.pitch = Math.atan2(n.rise, Math.max(3, Math.abs(v)));
  }
  /** Runs a vehicle from this page from now on, from where it is. False if it isn't anywhere it could drive on from. */
  seize(c: Vehicle): boolean {
    const n = c.news, fx = -Math.sin(c.yaw), fz = -Math.cos(c.yaw), at = n?.strip ? { strip: c.strip, s: c.s, lat: c.lat } : this.spots(c.x, c.y, c.z, fx, fz).filter(p => Math.abs(p.lat) < frameAt(p.strip, p.s).half - 1.2 && p.strip.s[p.strip.n - 1] - p.s > 20)[0]; if (!at) return false;
    this.move(c, at); if (c.town) c.lane = c.want = lanesAt(c.strip, c.s) - 1; this.own(c); return true;
  }
  protected own(c: Vehicle) { c.from = undefined; c.news = undefined; c.loose = false; c.accel = 0; c.still = 0; c.pinned = false; c.due = 0; c.nextLook = this.clock + 1 + this.rnd(); c.seen = new Set(); c.exit = c.service === undefined && !c.town && this.rnd() < 0.4; }
  /** Can another player take it over just now? */
  portable(c: Vehicle): boolean { return !c.loose; }
  /** Takes in a vehicle another player runs. */
  welcome(c: Vehicle) { c.id = ++this.ids; if (c.model.trailer) { c.back = this.hitch(c.model) + TRAILERS[c.model.trailer].L - TRAILERS[c.model.trailer].kingpin - c.length / 2; } this.foresee(c, c.news!, clamp((this.time() - c.news!.w) / 1000, 0, 1.6)); c.news!.fresh = false; if (c.model.trailer) this.couple(c, c.model.trailer); this.join(c); }
  /** Takes it off this page only. */
  forget(c: Vehicle, quiet = true) { const i = this.cars.indexOf(c); if (i >= 0) this.remove(i, quiet); }
  protected steps = 0; private ticks = 0;
  /** The player as last given to step(). */
  protected at: Player = { x: 1e9, y: 0, z: 1e9, vx: 0, vz: 0, length: 4.6, width: 1.8 };
  /** It's dark: drivers flash their lights more and honk less. */
  night = false;
  /** Each driver near the player reacts to how the player drives (temper.ts): an outburst goes in honk for the sound, and a flash in flash. */
  protected tempers(p: Player) {
    for (const c of this.cars) {
      if (c.town || c.kind.id === 'bicycle' || c.kind.id === 'pmd' || c.racer) continue;
      const dx = p.x - c.x, dz = p.z - c.z; if (dx * dx + dz * dz > 75 * 75 || Math.abs(p.y - c.y) > 3) { if (c.mood && !c.mood.temper) c.mood = undefined; continue; }
      const fx = -Math.sin(c.yaw), fz = -Math.cos(c.yaw), o = react(c.mood ??= calm(), { ahead: dx * fx + dz * fz - (c.length + p.length) / 2, across: dx * -fz + dz * fx, mine: c.loose ? 0 : c.speed, theirs: p.vx * fx + p.vz * fz, lane: c.lane, night: this.night, hit: !!c.struck }, TICK, c.eager * (c.kind.slow ? 0.8 : 1), this.rnd);
      c.struck = false; if (!o) continue; c.honk = o; if (o.flash) c.flash = { pattern: o.flash, at: this.clock };
    }
  }
  /** The player flashed or sounded the horn: the driver just ahead in the same lane moves over to the left if it can, in the next few seconds. */
  nudge(p: Player, fx: number, fz: number) {
    let best: Vehicle | null = null, near = 45;
    for (const c of this.cars) { if (c.loose || c.town) continue; const dx = c.x - p.x, dz = c.z - p.z, ahead = dx * fx + dz * fz, across = Math.abs(dx * -fz + dz * fx); if (ahead > 2 && ahead < near && across < 1.8 && Math.abs(c.y - p.y) < 3 && Math.cos(c.yaw) * -fz + Math.sin(c.yaw) * -fx > 0.8) { best = c; near = ahead; } }
    if (best) { best.yieldUntil = this.clock + 6; best.nextLook = 0; }
    return best;
  }
  /** Near the player a vehicle gets a physics body that is driven along its path. */
  protected steer(c: Vehicle, x: number, z: number, p: Player) {
    const d = Math.hypot(c.x - p.x, c.z - p.z);
    if (!c.body && d < NEAR) {
      c.body = this.world!.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setGravityScale(0).enabledRotations(false, true, false).setCanSleep(false).setTranslation(x, c.y, z)
        .setRotation({ x: 0, y: Math.sin(c.yaw / 2), z: 0, w: Math.cos(c.yaw / 2) }));
      this.shape(c);
    } else if (c.body && d > NEAR * 1.3) { this.world!.removeRigidBody(c.body); c.body = null; c.pre = undefined; if (c.trailer?.body) { this.world!.removeRigidBody(c.trailer.body); c.trailer.body = null; } }
    if (!c.body) return;
    c.body.setTranslation({ x, y: c.y, z }, true); c.body.setRotation({ x: 0, y: Math.sin(c.yaw / 2), z: 0, w: Math.cos(c.yaw / 2) }, true);
    c.body.setLinvel({ x: c.vx, y: 0, z: c.vz }, true); c.body.setAngvel({ x: 0, y: 0, z: 0 }, true); c.pre = { x: c.vx, z: c.vz };
    if (c.trailer) this.steerTrailer(c.trailer);
  }
  /** The vehicle's collision box, cut short at whichever end is crushed. */
  protected shape(c: Vehicle) {
    const b = c.body!; for (let i = b.numColliders() - 1; i >= 0; i--) this.world!.removeCollider(b.collider(i), false);
    const k = size(c.model), h = k.height, box = c.dents ? boxFor(c.dents, k.length) : { length: k.length, shift: 0 };
    this.world!.createCollider(RAPIER.ColliderDesc.roundCuboid(k.width / 2 - 0.1, (h - 0.35) / 2 - 0.1, box.length / 2 - 0.1, 0.1).setTranslation(0, 0.35 + (h - 0.35) / 2, box.shift).setMass(c.kind.mass * k.length / c.kind.length).setCollisionGroups(this.group).setFriction(0.3).setRestitution(0.1), b);
  }
  /** The trailer gets a body of its own, driven to where it is dragged. */
  private steerTrailer(tr: Trailer) {
    const t = TRAILERS[tr.box], rot = { x: 0, y: Math.sin(tr.yaw / 2), z: 0, w: Math.cos(tr.yaw / 2) };
    if (!tr.body) { tr.body = this.world!.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setGravityScale(0).enabledRotations(false, true, false).setCanSleep(false).setTranslation(tr.x, tr.y, tr.z).setRotation(rot));
      this.world!.createCollider(RAPIER.ColliderDesc.roundCuboid(t.W / 2 - 0.1, 1.8, t.L / 2 - 0.1, 0.1).setTranslation(0, 2.2, 0).setMass(t.box === 40 ? 14000 : 9000).setCollisionGroups(GROUP.car).setFriction(0.3).setRestitution(0.1), tr.body); }
    tr.body.setTranslation({ x: tr.x, y: tr.y, z: tr.z }, true); tr.body.setRotation(rot, true); tr.body.setLinvel({ x: tr.vx, y: 0, z: tr.vz }, true); tr.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
  }
  /** After world.step(): anything pushed off its path has been hit. */
  after() {
    // A vehicle another player runs is only knocked out of their hands by this player's own car: then this page runs it.
    for (const c of this.cars) if (c.from !== undefined && c.body && c.pre) { const v = c.body.linvel(), near = Math.hypot(this.at.x - c.x, this.at.z - c.z) < (c.length + this.at.length) / 2 + 2.5; if (near && Math.hypot(v.x - c.pre.x, v.z - c.pre.z) > 0.6) { c.from = undefined; c.news = undefined; c.turn = (c.turn ?? 0) + 1; c.due = 0; c.seen ??= new Set(); } else c.pre = undefined; }
    // A knock: the body's velocity after the step is not what it was given. Two-wheelers fall over rather than dent.
    for (const c of this.cars) if (c.body && c.pre && !twoWheel(c.kind)) { const v = c.body.linvel(), d = (c.dents ??= fresh()), had = [d.frontOff, d.rearOff]; if (knock(d, v.x - c.pre.x, v.z - c.pre.z, c.yaw, c.length, c.kind.mass)) { if (this.bangs.length < 12) this.bangs.push({ x: c.x, y: c.y + 0.5, z: c.z, vx: v.x, vz: v.z, hard: Math.hypot(v.x - c.pre.x, v.z - c.pre.z), own: Math.hypot(this.at.x - c.x, this.at.z - c.z) < (c.length + this.at.length) / 2 + 2.5 }); if (c.model.body.type === 'car') { if (d.frontOff && !had[0]) this.shed.push({ car: c, end: -1 }); if (d.rearOff && !had[1]) this.shed.push({ car: c, end: 1 }); } this.shape(c); if (Math.hypot(this.at.x - c.x, this.at.z - c.z) < (c.length + this.at.length) / 2 + 2.5) c.struck = true; } }
    for (const c of this.cars) { const tr = c.trailer; if (tr?.body && c.from === undefined) { const v = tr.body.linvel(); knock((tr.dents ??= fresh()), v.x - tr.vx, v.z - tr.vz, tr.yaw, TRAILERS[tr.box].L, 9000); } }
    for (const c of this.cars) if (c.body && !c.loose && c.from === undefined) { const v = c.body.linvel(), w = c.body.angvel(), t = c.trailer?.body, tv = t?.linvel(), hit = !!t && !!tv && (Math.hypot(tv.x - c.trailer!.vx, tv.z - c.trailer!.vz) > 0.25 || Math.abs(t.angvel().y) > 0.15);
      if (hit || Math.hypot(v.x - c.vx, v.z - c.vz) > 0.25 || Math.abs(w.y) > 0.15) { c.loose = true; c.still = 0; c.braking = true; c.hazard = false; if (c.taxi) c.taxi.stopAt = null; } }
  }
  protected slide(c: Vehicle, dt: number) {
    const b = c.body!, v = b.linvel(), t = b.translation(), q = b.rotation(); c.yaw = 2 * Math.atan2(q.y, q.w); c.x = t.x; c.z = t.z; c.speed = Math.hypot(v.x, v.z); c.vx = v.x; c.vz = v.z;
    const fx = -Math.sin(c.yaw), fz = -Math.cos(c.yaw), along = v.x * fx + v.z * fz, across = v.x * -fz + v.z * fx, cut = (a: number, by: number) => Math.sign(a) * Math.max(0, Math.abs(a) - by * dt), a = cut(along, 3.6), s = cut(across, 7.5); c.rolled = (c.rolled ?? 0) + a * dt;
    const hit = this.index.at(c.x, c.z, 3).filter(h => Math.abs(h.y - c.y) < 1.5).sort((m, n) => Math.abs(m.y - c.y) - Math.abs(n.y - c.y))[0]; if (hit) c.y = hit.y;
    b.setTranslation({ x: t.x, y: c.y, z: t.z }, true); b.setLinvel({ x: a * fx - s * fz, y: 0, z: a * fz + s * fx }, true); c.pre = { x: a * fx - s * fz, z: a * fz + s * fx }; if (c.trailer) { this.haul(c, dt); if (c.trailer.body) this.steerTrailer(c.trailer); } b.setAngvel({ x: 0, y: b.angvel().y * Math.exp(-2.4 * dt), z: 0 }, true);
    c.still = c.speed < 0.4 ? c.still + dt : 0; if (c.still < (c.racer ? 0.6 : 3)) return;
    // Drive on if it is still pointing roughly the right way; otherwise wait there with its brake lights on.
    const home = this.spots(c.x, c.y, c.z, fx, fz).filter(p => { const f = frameAt(p.strip, p.s); return f.tx * fx + f.tz * fz > 0.93 && Math.abs(p.lat) < f.half - 1.2 && p.strip.s[p.strip.n - 1] - p.s > 20; })[0];
    if (home) { this.move(c, home); c.loose = false; c.speed = 0; c.accel = 0; }
  }
}

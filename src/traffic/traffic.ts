import RAPIER from '@dimforge/rapier3d-compat';
import { clamp } from '../roads/line.ts';
import { GROUP } from '../roads/collision.ts';
import { frameAt, LANE, SHOULDER, type Strip, type StripIndex } from '../roads/strip.ts';

/** speed: how fast this kind likes to go in the left lane, in m/s. Each lane further right adds a little. */
export interface Kind { id: 'saloon' | 'suv' | 'van' | 'lorry' | 'bus'; length: number; width: number; height: number; mass: number; speed: number; slow: boolean; share: number }
export const KINDS: Kind[] = [
  { id: 'saloon', length: 4.55, width: 1.8, height: 1.45, mass: 1350, speed: 21.5, slow: false, share: 0.44 },
  { id: 'suv', length: 4.4, width: 1.84, height: 1.68, mass: 1600, speed: 21, slow: false, share: 0.24 },
  { id: 'van', length: 4.9, width: 1.78, height: 1.95, mass: 1700, speed: 20, slow: false, share: 0.14 },
  { id: 'lorry', length: 6.8, width: 2.1, height: 2.9, mass: 5000, speed: 17, slow: true, share: 0.12 },
  { id: 'bus', length: 11.6, width: 2.5, height: 4.3, mass: 12000, speed: 16.5, slow: true, share: 0.06 },
];
/** Where a vehicle is along one strip. A vehicle on a merge has a spot on both roads, so each side sees the other. */
interface Spot { strip: Strip; s: number; lat: number }
interface Mover { spots: Spot[]; speed: number; length: number; width: number }
export interface Vehicle extends Mover {
  id: number; kind: Kind; tint: number; eager: number;
  strip: Strip; s: number; lat: number; lane: number; want: number; accel: number; braking: boolean;
  x: number; y: number; z: number; yaw: number; pitch: number;
  /** Hit by something: slides freely until it stops. */
  loose: boolean; still: number; body: RAPIER.RigidBody | null; vx: number; vz: number;
  nextLook: number; seen: Set<Strip>; exit: boolean;
  /** Someone is alongside, so don't drift that way yet. */
  pinned: boolean;
}
export interface Player { x: number; y: number; z: number; vx: number; vz: number; length: number; width: number }

const NEAR = 130, FAR = 850, GAP = 5, TICK = 0.1;
export const laneAt = (st: Strip, s: number, lane: number) => -frameAt(st, s).half + SHOULDER + (lane + 0.5) * LANE;

/** Light traffic: follows lanes, keeps its distance, changes lane when stuck, takes exits, and can be hit. */
export class Traffic {
  readonly cars: Vehicle[] = [];
  /** How many vehicles to keep around the player. */
  target = 0;
  /** Scales everyone's speed: below 1 in heavy traffic. */
  pace = 1;
  private index: StripIndex; private world: RAPIER.World | null; private rnd: () => number;
  private ids = 0; private clock = 0; private player: Mover = { spots: [], speed: 0, length: 4.3, width: 1.8 };
  /** Lanes on the road each strip leads into. */
  private lanesNext = new Map<Strip, number>();
  private weights: { strip: Strip; to: number }[] = [];

  constructor(index: StripIndex, world: RAPIER.World | null, rnd: () => number = Math.random) {
    this.index = index; this.world = world; this.rnd = rnd; this.tide({});
    for (const strip of index.strips) {
      const e = strip.n - 1, next = this.spots(strip.x[e], strip.y[e], strip.z[e], strip.tx[e], strip.tz[e]).filter(o => o.strip !== strip && o.strip.s[o.strip.n - 1] - o.s > 25);
      this.lanesNext.set(strip, Math.max(...next.map(o => o.strip.lanes), 0) || strip.lanes);
    }
  }

  /** How busy each carriageway is compared with the others (1 = the same). */
  tide(share: Record<string, number>) { let sum = 0; this.weights = this.index.strips.filter(s => s.kind === 'carriageway').map(strip => ({ strip, to: (sum += strip.s[strip.n - 1] * (share[strip.id] ?? 1)) })); }
  private spots(x: number, y: number, z: number, hx: number, hz: number): Spot[] {
    const out: Spot[] = [];
    for (const h of this.index.at(x, z, 0.4)) if (Math.abs(h.y - y) < 1.2 && h.strip.tx[h.i] * hx + h.strip.tz[h.i] * hz > 0.6) out.push({ strip: h.strip, s: h.s, lat: h.lateral });
    return out;
  }
  /** Nearest vehicle ahead (dir 1) or behind (dir -1) that overlaps a path at `lat`. gap is bumper to bumper. */
  private nearest(me: Mover, strip: Strip, s: number, lat: number, dir: 1 | -1, reach: number): { gap: number; car: Mover } | null {
    let best: { gap: number; car: Mover } | null = null;
    const look = (o: Mover) => { if (o === me) return; for (const p of o.spots) { if (p.strip !== strip) continue; const d = (p.s - s) * dir; if (d < 0 || d > reach + 12) continue;
      if (Math.abs(p.lat - lat) > (o.width + me.width) / 2 + 0.35) continue; const gap = d - (o.length + me.length) / 2; if (!best || gap < best.gap) best = { gap, car: o }; } };
    for (const o of this.cars) look(o); look(this.player); return best;
  }

  /** What the player is following in their lane, if anything. */
  leader(reach: number): { gap: number; speed: number } | null { for (const p of this.player.spots) { const f = this.nearest(this.player, p.strip, p.s, p.lat, 1, reach); if (f) return { gap: f.gap, speed: f.car.speed }; } return null; }
  /** Clears the space around a point, for when the player is put back on the road. */
  clear(x: number, z: number, r: number) { for (let i = this.cars.length - 1; i >= 0; i--) if (Math.hypot(this.cars[i].x - x, this.cars[i].z - z) < r) this.remove(i); }
  private remove(i: number) { const c = this.cars[i]; if (c.body) this.world!.removeRigidBody(c.body); this.cars.splice(i, 1); }

  /** first: fill the road before play starts, when nobody can see cars appear. */
  populate(p: Player, first = false) {
    for (let i = this.cars.length - 1; i >= 0; i--) { const d = Math.hypot(this.cars[i].x - p.x, this.cars[i].z - p.z); if (d > FAR * 1.15 || (this.cars[i].still > 25 && d > 260)) this.remove(i); }
    while (this.cars.length > this.target) { let far = 0; this.cars.forEach((c, i) => { if (Math.hypot(c.x - p.x, c.z - p.z) > Math.hypot(this.cars[far].x - p.x, this.cars[far].z - p.z)) far = i; }); this.remove(far); }
    const total = this.weights[this.weights.length - 1].to, v = Math.hypot(p.vx, p.vz) || 1;
    for (let k = 0; k < (first ? 4000 : 60) && this.cars.length < this.target; k++) {
      const pick = this.rnd() * total, w = this.weights.find(o => pick <= o.to)!, end = w.strip.s[w.strip.n - 1], s = 40 + this.rnd() * (end - 160), f = frameAt(w.strip, s);
      const dx = f.x - p.x, dz = f.z - p.z, d = Math.hypot(dx, dz), ahead = (dx * p.vx + dz * p.vz) / (d * v || 1) > -0.2;
      if (d > FAR || d < (first ? 45 : ahead ? 620 : 320)) continue; // never appear close by or where the player is about to be
      let r = this.rnd(), kind = KINDS[0]; for (const q of KINDS) { if (r < q.share) { kind = q; break; } r -= q.share; }
      const lane = kind.slow ? 0 : Math.floor(this.rnd() * w.strip.lanes), lat = laneAt(w.strip, s, lane);
      const c: Vehicle = { id: ++this.ids, kind, tint: this.rnd(), eager: 0.92 + this.rnd() * 0.18, length: kind.length, width: kind.width, spots: [{ strip: w.strip, s, lat }], speed: 0, strip: w.strip, s, lat, lane, want: lane, accel: 0, braking: false,
        x: 0, y: 0, z: 0, yaw: 0, pitch: 0, loose: false, still: 0, body: null, vx: 0, vz: 0, nextLook: this.rnd() * 4, seen: new Set(), exit: this.rnd() < 0.4, pinned: false };
      const a = this.nearest(c, w.strip, s, lat, 1, 60), b = this.nearest(c, w.strip, s, lat, -1, 60); if ((a && a.gap < 32) || (b && b.gap < 32)) continue;
      c.speed = this.cruise(c); this.pose(c); c.spots = this.spots(c.x, c.y, c.z, f.tx, f.tz); this.cars.push(c);
    }
  }

  private cruise(c: Vehicle): number {
    let v = (c.kind.speed + c.lane * 2) * c.eager * this.pace; const st = c.strip;
    if (st.kind !== 'carriageway') v = Math.min(v, 18);
    // Slow down for bends within reach.
    for (let d = 0; d <= 60; d += 12) { const a = frameAt(st, c.s + d), b = frameAt(st, c.s + d + 10), turn = Math.abs(Math.atan2(a.tx * b.tz - a.tz * b.tx, a.tx * b.tx + a.tz * b.tz)) / 10; if (turn > 0.002) v = Math.min(v, Math.sqrt(2.6 / turn + 2 * 1.6 * Math.max(0, d - 6))); }
    return Math.max(v, 4);
  }

  private think(c: Vehicle, time: number) {
    const want = this.cruise(c); let accel = 1.4 * (1 - (c.speed / want) ** 4); if (c.speed > want) accel = Math.max(accel, -2);
    const hold = (gap: number, speed: number) => { const close = c.speed - speed, need = GAP + c.speed * 1.3 + (c.speed * close) / (2 * Math.sqrt(1.4 * 2.6)); accel = Math.min(accel, gap < 1 ? -8 : 1.4 * (1 - (c.speed / want) ** 4 - (Math.max(GAP, need) / gap) ** 2)); };
    let blocked = false;
    for (const p of c.spots) { const f = this.nearest(c, p.strip, p.s, p.lat, 1, 20 + c.speed * 4.5); if (f) { hold(f.gap, f.car.speed); if (p.strip === c.strip && f.car.speed < want - 1.5 && f.gap < 18 + c.speed * 1.6) blocked = true; } }
    // Joining a bigger road: give way to anyone alongside.
    if (c.strip.kind === 'ramp') for (const p of c.spots) if (p.strip.kind === 'carriageway' && c.s > c.strip.s[c.strip.n - 1] * 0.5) for (const o of [...this.cars, this.player]) if (o !== c) for (const q of o.spots)
      if (q.strip === p.strip && !o.spots.some(r => r.strip === c.strip) && Math.abs(q.lat - p.lat) < 4.2 && q.s - p.s < o.length / 2 + c.length / 2 && q.s - p.s > -9 - c.length) { const gap = q.s - p.s; accel = Math.min(accel, gap > -4 || o.speed > c.speed ? -2.2 : accel); }
    const drift = laneAt(c.strip, c.s, c.want) - c.lat; c.pinned = false;
    if (Math.abs(drift) > 0.3) for (const o of [...this.cars, this.player]) if (o !== c) for (const p of o.spots) if (p.strip === c.strip && Math.abs(p.s - c.s) < (o.length + c.length) / 2 + 3 && (p.lat - c.lat) * drift > 0 && Math.abs(p.lat - c.lat) < (o.width + c.width) / 2 + 0.9) { c.pinned = true; if (p.s >= c.s - 2) accel = Math.min(accel, -1.2); }
    // Lane changes: only when stuck, and only into a real gap.
    if (time > c.nextLook && c.want === c.lane && !c.kind.slow) {
      const st = c.strip, left = st.s[st.n - 1] - c.s, ending = left < 450 && c.lane >= this.lanesNext.get(st)!; // this lane is about to run out
      c.nextLook = time + (ending ? 0.4 : 1.5 + this.rnd() * 3);
      if (left > 90 || ending) for (const lane of ending ? [c.lane - 1] : blocked ? [c.lane + 1, c.lane - 1] : this.rnd() < 0.12 ? [c.lane - 1] : []) {
        if (lane < 0 || lane >= st.lanes || (left < 450 && lane > c.lane && lane >= this.lanesNext.get(st)!)) continue; const lat = laneAt(st, c.s, lane), a = this.nearest(c, st, c.s, lat, 1, 90), b = this.nearest(c, st, c.s, lat, -1, 90);
        const side = this.cars.some(o => o !== c && o.spots.some(p => p.strip === st && Math.abs(p.s - c.s) < (o.length + c.length) / 2 + 6 && Math.abs(laneAt(st, p.s, o.strip === st ? o.want : -9) - lat) < 1));
        if (side || (a && a.gap < 9 + c.speed * 0.8 + Math.max(0, c.speed - a.car.speed) * 3) || (b && b.gap < 9 + Math.max(0, b.car.speed - c.speed) * 4)) continue;
        c.want = lane; break;
      }
    }
    c.accel = clamp(accel, -8, 2); c.braking = c.accel < -0.9 || c.speed < 0.3;
    // Take an exit now and then.
    for (const p of c.spots) if (p.strip !== c.strip && p.strip.kind === 'ramp' && c.strip.kind === 'carriageway' && !c.seen.has(p.strip) && p.s < 45 && Math.abs(p.lat) < 5) { c.seen.add(p.strip); if (c.exit && c.lane === 0 && c.want === 0) this.move(c, p); }
  }
  private move(c: Vehicle, p: Spot) {
    c.strip = p.strip; c.s = p.s; c.lat = p.lat; let best = 0; for (let k = 1; k < p.strip.lanes; k++) if (Math.abs(laneAt(p.strip, p.s, k) - p.lat) < Math.abs(laneAt(p.strip, p.s, best) - p.lat)) best = k;
    c.lane = c.want = best;
  }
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
      c.speed = Math.max(0, c.speed + c.accel * dt); c.s += c.speed * dt; c.still = c.speed < 0.3 ? c.still + dt : 0;
      const goal = laneAt(c.strip, c.s, c.want), move = goal - c.lat, rate = Math.min(1.5, 0.25 + c.speed * 0.08) * dt; const sway = c.pinned ? 0 : clamp(move * 1.2 * dt, -rate, rate); c.lat += sway;
      const edge = frameAt(c.strip, c.s).half - c.width / 2 - 0.3; c.lat = clamp(c.lat, -edge, edge);
      if (Math.abs(move) < 0.25) c.lane = c.want;
      const x = c.x, z = c.z;
      if (c.s > c.strip.s[c.strip.n - 1] - 1.5) { // onto the next road
        const next = this.spots(c.x, c.y, c.z, -Math.sin(c.yaw), -Math.cos(c.yaw)).filter(o => o.strip !== c.strip && o.strip.s[o.strip.n - 1] - o.s > 25).sort((a, b) => b.strip.s[b.strip.n - 1] - b.s - (a.strip.s[a.strip.n - 1] - a.s))[0];
        if (!next) { this.remove(i); continue; } this.move(c, next); c.seen.clear(); c.exit = this.rnd() < 0.4;
      }
      this.pose(c); c.yaw -= Math.atan2(sway / dt, Math.max(c.speed, 4)); c.vx = (c.x - x) / dt; c.vz = (c.z - z) / dt;
      if (this.world) this.steer(c, x, z, p);
    }
  }
  /** Near the player a vehicle gets a physics body that is driven along its path. */
  private steer(c: Vehicle, x: number, z: number, p: Player) {
    const d = Math.hypot(c.x - p.x, c.z - p.z);
    if (!c.body && d < NEAR) {
      const k = c.kind, h = k.height; c.body = this.world!.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setGravityScale(0).enabledRotations(false, true, false).setCanSleep(false).setTranslation(x, c.y, z)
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
    c.still = c.speed < 0.4 ? c.still + dt : 0; if (c.still < 3) return;
    // Drive on if it is still pointing roughly the right way; otherwise wait there with its brake lights on.
    const home = this.spots(c.x, c.y, c.z, fx, fz).filter(p => { const f = frameAt(p.strip, p.s); return f.tx * fx + f.tz * fz > 0.93 && Math.abs(p.lat) < f.half - 1.2 && p.strip.s[p.strip.n - 1] - p.s > 20; })[0];
    if (home) { this.move(c, home); c.loose = false; c.speed = 0; c.accel = 0; }
  }
}

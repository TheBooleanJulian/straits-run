// The cars in the roadside lots near the player. They stand still until something hits them: then they slide, dent and shed bumpers as traffic does, and their alarm goes off.
import type RAPIER_TYPES from '@dimforge/rapier3d-compat';
import RAPIER from '@dimforge/rapier3d-compat';
import type { Listener, Square } from '../game/island.ts';
import { spotAt } from '../game/junctions.ts';
import { lots, type Lot } from '../game/parking.ts';
import { bits } from '../roads/collision.ts';
import type { Land } from '../roads/land.ts';
import type { StripIndex } from '../roads/strip.ts';
import { pick as pickModel, size, type Design } from './designs.ts';
import { KINDS, Traffic, type Player, type Vehicle } from './traffic.ts';

const CELL = 80, SOLID = 38, ALARM = 14;
const MIX: [Design['group'], number][] = [['saloon', 0.42], ['suv', 0.28], ['mpv', 0.17], ['van', 0.13]];
interface Parked extends Vehicle { lot: Lot; /** Until when its alarm sounds, and when the next blast is due. */ alarm: number; blast: number }
export class ParkedCars extends Traffic implements Listener {
  declare readonly cars: Parked[]; protected override group = bits(32, 0xffff & ~32); private cells = new Map<string, Lot[]>(); private had = new Map<Lot, Parked>(); private land: Land;
  /** How far away they are drawn, and how many at most: the nearest. */ reach = 210; most = 150;
  constructor(streets: StripIndex, land: Land, world: RAPIER_TYPES.World | null) { super(streets, world, () => 0.5); this.land = land; this.ids = 1e6; }
  protected override spots() { return []; }
  private static key(l: { x: number; z: number }) { return `${Math.floor(l.x / CELL)},${Math.floor(l.z / CELL)}`; }
  /** Every lot of a square's streets. */
  private of(s: Square) { return s.strips.flatMap((st, i) => st.street?.park ? lots(st, s.tile.streets[i].id, spotAt) : []).filter(l => l.taken); }
  add(s: Square) { for (const l of this.of(s)) { const k = ParkedCars.key(l), c = this.cells.get(k); if (c) c.push(l); else this.cells.set(k, [l]); } }
  drop(s: Square) { const gone = new Set(this.of(s).map(l => `${l.x},${l.z}`)), out = (l: Lot) => gone.has(`${l.x},${l.z}`); for (const [k, c] of this.cells) { const left = c.filter(l => !out(l)); if (!left.length) this.cells.delete(k); else if (left.length < c.length) this.cells.set(k, left); } for (let i = this.cars.length - 1; i >= 0; i--) if (out(this.cars[i].lot)) this.take(i); }
  private take(i: number) { this.had.delete(this.cars[i].lot); this.remove(i); }
  override populate(p: Player) {
    for (let i = this.cars.length - 1; i >= 0; i--) if (Math.hypot(this.cars[i].x - p.x, this.cars[i].z - p.z) > this.reach + 20) this.take(i);
    const n = Math.ceil(this.reach / CELL), cx = Math.floor(p.x / CELL), cz = Math.floor(p.z / CELL), near: { l: Lot; d: number }[] = []; for (let a = cx - n; a <= cx + n; a++) for (let b = cz - n; b <= cz + n; b++) for (const l of this.cells.get(`${a},${b}`) ?? []) { const d = Math.hypot(l.x - p.x, l.z - p.z); if (d < this.reach) near.push({ l, d }); }
    if (near.length > this.most) { near.sort((a, b) => a.d - b.d); near.length = this.most; const keep = new Set(near.map(o => o.l)); for (let i = this.cars.length - 1; i >= 0; i--) if (!keep.has(this.cars[i].lot) && !this.cars[i].body) this.take(i); }
    for (const { l, d } of near) if (!this.had.has(l) && d > 3) this.park(l);
  }
  private park(l: Lot) {
    let r = l.pick, group = MIX[0][0]; for (const [g, w] of MIX) { if (r < w) { group = g; r /= w; break; } r -= w; } let model = pickModel(group, r); if (size(model).length > 5.25) model = pickModel('saloon', r); const dims = size(model), kind = KINDS.find(k => k.id === group) ?? KINDS[0], fx = -Math.sin(l.yaw), fz = -Math.cos(l.yaw), y = l.up + this.land.at(l.x, l.z);
    const c: Parked = { lot: l, alarm: 0, blast: 0, parked: true, id: ++this.ids, kind, model, tint: r, eager: 1, length: dims.length, width: dims.width, spots: [], speed: 0, strip: null as never, s: 0, lat: 0, lane: 0, want: 0, accel: 0, braking: false, signal: 0, x: l.x, y, z: l.z, yaw: l.yaw, pitch: Math.atan2(this.land.at(l.x + fx * 2, l.z + fz * 2) - this.land.at(l.x - fx * 2, l.z - fz * 2), 4), loose: false, still: 9, body: null, vx: 0, vz: 0, nextLook: 0, seen: new Set(), exit: false, pinned: false, ride: 0, filter: false, town: false, roll: 0, hazard: false };
    this.cars.push(c); this.had.set(l, c);
  }
  override step(dt: number, p: Player) {
    this.at = p; this.clock += dt;
    for (const c of this.cars) {
      const d = Math.hypot(c.x - p.x, c.z - p.z), rot = { x: 0, y: Math.sin(c.yaw / 2), z: 0, w: Math.cos(c.yaw / 2) };
      if (this.world && !c.body && d < SOLID) { c.body = this.world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setGravityScale(0).enabledRotations(false, true, false).setTranslation(c.x, c.y, c.z).setRotation(rot)); this.shape(c); c.pre = { x: 0, z: 0 }; }
      else if (c.body && !c.loose && d > SOLID * 1.4) { this.world!.removeRigidBody(c.body); c.body = null; c.pre = undefined; }
      if (c.loose) { this.slide(c, dt); c.braking = false; if (c.still > 1) { c.loose = false; c.vx = c.vz = c.speed = 0; c.pre = { x: 0, z: 0 }; } }
      else if (c.body && !c.body.isSleeping()) { const o = { x: 0, y: 0, z: 0 }; c.body.setTranslation({ x: c.x, y: c.y, z: c.z }, false); c.body.setRotation(rot, false); c.body.setLinvel(o, false); c.body.setAngvel(o, false); }
      c.hazard = this.clock < c.alarm; if (c.hazard && this.clock > c.blast) { c.blast = this.clock + 0.8; c.honk = { horn: [0.4], level: 0.7, why: 'alarm' }; }
    }
  }
  override after() { const had = new Set(this.cars.filter(c => c.loose)); super.after(); for (const c of this.cars) if (c.struck) { c.struck = false; if (c.loose && this.clock >= c.alarm) { c.alarm = this.clock + ALARM; c.blast = this.clock + 0.25; } } else if (c.loose && !had.has(c) && this.clock >= c.alarm && Math.hypot(c.body!.linvel().x, c.body!.linvel().z) > 1.5) { c.alarm = this.clock + ALARM; c.blast = this.clock + 0.25; } }
  /** Those that have been knocked out of their lots, which other drivers must watch for. */
  get astray(): Vehicle[] { return this.cars.filter(c => c.x !== c.lot.x || c.z !== c.lot.z); }
}

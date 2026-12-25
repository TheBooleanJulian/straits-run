import RAPIER from '@dimforge/rapier3d-compat';
import { clamp, lerp } from '../roads/line.ts';
import { GROUP } from '../roads/collision.ts';
import { Breakdown } from './breakdown.ts';
import { Damage, type Impact } from './damage.ts';
import type { VehicleSpec } from './spec.ts';

/** steer: -1 left to 1 right. Pedals: 0 to 1. Holding the brake at a standstill selects reverse. */
export interface Controls { steer: number; throttle: number; brake: number; handbrake: boolean }
export interface Telemetry {
  speed: number; forward: number; lateral: number; rpm: number; gear: number; steer: number;
  throttle: number; brake: number; slip: number; grounded: number; compression: number[];
  /** Per wheel: how badly it is sliding or spinning (0 to 1), and where it touches the road. For sound and marks only. */
  skid: number[]; contacts: (V | null)[];
}

type V = { x: number; y: number; z: number };
const dot = (a: V, b: V) => a.x * b.x + a.y * b.y + a.z * b.z;
const add = (a: V, b: V, k: number): V => ({ x: a.x + b.x * k, y: a.y + b.y * k, z: a.z + b.z * k });
const cross = (a: V, b: V): V => ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x });
const unit = (a: V): V => { const l = Math.hypot(a.x, a.y, a.z) || 1; return { x: a.x / l, y: a.y / l, z: a.z / l }; };
export function rotate(q: { x: number; y: number; z: number; w: number }, v: V): V {
  const t = cross(q, v); t.x *= 2; t.y *= 2; t.z *= 2;
  const u = cross(q, t); return { x: v.x + q.w * t.x + u.x, y: v.y + q.w * t.y + u.y, z: v.z + q.w * t.z + u.z };
}

/** Arcade-leaning car: a rigid body on four spring rays with a simple tyre model. Local axes: -z forward, +x right. */
export class Car {
  readonly body: RAPIER.RigidBody;
  spec: VehicleSpec;
  readonly telemetry: Telemetry = { speed: 0, forward: 0, lateral: 0, rpm: 0, gear: 1, steer: 0, throttle: 0, brake: 0, slip: 0, grounded: 0, compression: [0, 0, 0, 0], skid: [0, 0, 0, 0], contacts: [null, null, null, null] };
  /** Hub positions in body space: front left, front right, rear left, rear right. */
  readonly anchors: V[] = [];
  private world: RAPIER.World;
  private ray = new RAPIER.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: -1, z: 0 });
  private shiftWait = 0;
  private yawInertia = 0;
  /** Dents and what they cost the car. */
  readonly damage = new Damage();
  /** Whether the engine is running. main.ts steps it. */
  readonly engine = new Breakdown();
  /** How wet the road is, 0 to 1: a soaked road has about a quarter less grip. */
  wet = 0;
  /** Off the road: grass gives a third less grip and holds the wheels back. */
  grass = false;
  /** How much snow lies on the road, 0 to 1: it takes nearly half the grip. */
  snow = 0;
  /** How deep the water stands at a place on the map, 0 to 1 (core/puddles.ts), and how deep each wheel is in it now. */
  puddle: ((x: number, z: number) => number) | null = null; readonly water = [0, 0, 0, 0];
  private get slip() { return (1 - 0.26 * this.wet) * (1 - 0.45 * this.snow) * (this.grass ? 0.66 : 1); }
  /** The body's collision shape: the car's own outline, made again whenever a crumple zone gives, so a crushed nose is really shorter. */
  private collider: RAPIER.Collider;

  constructor(world: RAPIER.World, spec: VehicleSpec) {
    this.world = world; this.spec = spec;
    this.body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setCanSleep(false).setCcdEnabled(true).setAngularDamping(0.4));
    this.collider = this.shape([0, 0], [0, 0]); this.fit();
  }
  /** Weight, wheels and outline from the figures in spec. */
  private fit() {
    const spec = this.spec, { width: w, length: l } = spec.body, m = spec.mass; this.yawInertia = (m * (w * w + l * l)) / 12;
    this.body.setAdditionalMassProperties(m, { x: 0, y: 0, z: 0 }, { x: (m * (l * l + 1.4)) / 12, y: this.yawInertia, z: (m * (w * w + 1.4)) / 12 }, { x: 0, y: 0, z: 0, w: 1 }, true);
    const rest = (m * 9.81) / 4 / spec.spring, y = spec.wheelRadius - spec.cgHeight + spec.travel - rest;
    this.anchors.splice(0, 4, ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z]) => ({ x: (x * spec.track) / 2, y, z: (z * spec.wheelbase) / 2 })));
  }
  /** Becomes another vehicle, as new. Call between physics steps, and place() it afterwards. */
  swap(spec: VehicleSpec) { this.charge = 0; this.spec = spec; this.damage.clear(); this.engine.clear(); this.telemetry.rpm = spec.idle; this.fit(); this.reshape([0, 0], [0, 0]); }

  /**
   * The outline that other things hit: a hull around the lower body, the bonnet and boot, and the glasshouse up to the roof, each end
   * pulled in by how far it is crushed (in metres), most on the side that took the knock (lean: -1 left to 1 right).
   */
  private shape(crush: number[], lean: number[]): RAPIER.Collider {
    const { width: W, length: L, height: H } = this.spec.body, base = -this.spec.cgHeight, h = L / 2, pts: number[] = [], sort = this.spec.shape;
    const make = (desc: RAPIER.ColliderDesc) => this.world.createCollider(desc.setDensity(0).setCollisionGroups(GROUP.car).setFriction(0.3).setRestitution(0.05), this.body);
    if (sort === 'box' || sort === 'thin') { const low = 0.28, l = Math.max(L * 0.6, L - crush[0] - crush[1]) / 2, w = Math.max(0.12, W / 2 - 0.1), t = Math.max(0.1, (H - low) / 2 - 0.1); return make(RAPIER.ColliderDesc.roundCuboid(w, t, l - 0.1, 0.1).setTranslation(0, base + low + t + 0.1, (crush[0] - crush[1]) / 2)); }
    const up = sort ? H / 1.42 : 1, wide = sort ? W / 1.8 : 1, long = sort ? L / 4.6 : 1; // the player's own car is the pattern; others are stretched to their size
    const at = (x: number, y: number, z: number) => { let zz = z; for (const k of [0, 1]) { const end = k ? h - z : z + h; if (end > 1.05 || !crush[k]) continue; const side = Math.max(0.35, Math.min(1.65, 1 + lean[k] * Math.sign(x) * 0.65)), give = crush[k] * side * (1 - end / 1.05) ** 0.6; zz += k ? -give : give; } pts.push(x, base + (y > 0.5 ? y * up : y), zz); };
    for (const s of [-1, 1]) {
      const x = s * (W / 2 - 0.02);
      at(x * 0.93, 0.22, -h); at(x * 0.93, 0.7, -h); at(x, 0.24, -h + 0.25); at(x, 0.86, -h + 0.4); at(x, 0.95, -0.98 * long); // nose, bumper and bonnet
      at(x, 0.24, h - 0.3); at(x, 0.98, h - 0.35); at(x * 0.93, 0.3, h); at(x * 0.93, 0.92, h); // tail and boot
      at(s * 0.62 * wide, 1.42, -0.12 * long); at(s * 0.6 * wide, 1.41, 0.66 * long); at(s * 0.66 * wide, 1.05, 1.42 * long); // roof and the foot of the rear screen
    }
    const desc = RAPIER.ColliderDesc.roundConvexHull(new Float32Array(pts), 0.04) ?? RAPIER.ColliderDesc.roundCuboid(W / 2 - 0.12, 0.21, h - 0.12, 0.12).setTranslation(0, base + 0.5, 0);
    return make(desc);
  }
  /** Fits the collision shape to the crumple zones. Call between physics steps. */
  reshape(crush: readonly number[], lean: readonly number[]) { this.world.removeCollider(this.collider, false); this.collider = this.shape([...crush], [...lean]); }
  /** The ends of the collision shape along the car, in body space: nose (negative) and tail. */
  reach(): [number, number] { const v = this.collider.shape instanceof RAPIER.RoundConvexPolyhedron || this.collider.shape instanceof RAPIER.ConvexPolyhedron ? this.collider.shape.vertices : null; if (!v) return [-this.spec.body.length / 2, this.spec.body.length / 2]; let lo = Infinity, hi = -Infinity; for (let i = 2; i < v.length; i += 3) { lo = Math.min(lo, v[i]); hi = Math.max(hi, v[i]); } return [lo, hi]; }

  place(x: number, y: number, z: number, tx: number, tz: number, speed = 0) {
    const yaw = Math.atan2(-tx, -tz), b = this.body;
    b.setTranslation({ x, y: y + this.spec.cgHeight + 0.05, z }, true);
    b.setRotation({ x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) }, true);
    b.setLinvel({ x: tx * speed, y: 0, z: tz * speed }, true); b.setAngvel({ x: 0, y: 0, z: 0 }, true);
    this.telemetry.gear = 1; this.telemetry.steer = 0;
  }

  private torqueAt(rpm: number): number {
    const c = this.spec.torque; if (rpm <= c[0][0]) return c[0][1];
    for (let i = 1; i < c.length; i++) if (rpm <= c[i][0]) return lerp(c[i - 1][1], c[i][1], (rpm - c[i - 1][0]) / (c[i][0] - c[i - 1][0]));
    return 0;
  }

  /** What a motor does: how hard it pulls (0 to 1) or gives power back (0 to -1), for the dial. */
  charge = 0;
  private drive(dt: number, throttle: number, forward: number, brake: number): number {
    const sp = this.spec, t = this.telemetry, run = Math.abs(forward), back = sp.motor && !this.engine.stalled && run > 0.4 && throttle < 0.05 ? (sp.regen ?? 0) * Math.min(1, run / 3.5) : 0;
    if (sp.motor) this.charge = lerp(this.charge, this.engine.stalled ? 0 : back ? -Math.min(1, (0.45 + 0.55 * brake) * Math.min(1, run / 3.5)) : throttle, 1 - Math.exp(-dt * 12));
    if (sp.motor === 'electric' && !this.engine.stalled) { // one gear, all of its pull from standstill, and no clutch or gear changes
      const k = sp.gears[0] * sp.finalDrive, rpm = (run / sp.wheelRadius) * k * 9.5493, way = t.gear < 0 ? -1 : 1; t.rpm = Math.min(rpm, sp.redline); if (t.gear > 1) t.gear = 1;
      const pull = rpm > sp.redline ? 0 : this.torqueAt(rpm) * throttle * this.damage.power() * k * sp.efficiency / sp.wheelRadius; return pull * way - Math.sign(forward) * back * sp.mass;
    }
    const ratio = (g: number) => (g < 0 ? sp.reverse : sp.gears[g - 1]) * sp.finalDrive;
    const rpmIn = (g: number) => (Math.abs(forward) / sp.wheelRadius) * ratio(g) * 9.5493;
    this.shiftWait -= dt;
    if (this.engine.stalled) { t.rpm = lerp(t.rpm, this.engine.cranking ? 260 : 0, 1 - Math.exp(-dt * (this.engine.cranking ? 12 : 2.2))); return 0; } // no drive and no engine braking: it coasts
    if (t.gear > 0 && this.shiftWait <= 0) {
      if (t.gear < sp.gears.length && rpmIn(t.gear) > sp.redline * lerp(0.55, 0.96, throttle)) { t.gear++; this.shiftWait = 0.35; }
      else if (t.gear > 1 && rpmIn(t.gear - 1) < sp.redline * lerp(0.36, 0.82, throttle)) { t.gear--; this.shiftWait = 0.35; }
    }
    const rpm = Math.max(sp.idle, rpmIn(t.gear));
    // Pulling away, the clutch slips: the engine revs freely and the wheels catch up. Only the needle and the sound follow
    // this; the pull still comes from `slipping`, so a full-throttle start is no more likely to spin the car.
    const low = t.gear === 1 || t.gear < 0, caught = Math.min(1, rpm / sp.redline) ** 2.4, slipping = Math.max(rpm, low ? sp.idle + throttle * (sp.redline / 3) : 0);
    const shown = Math.max(slipping, low ? lerp(sp.idle + throttle * (sp.redline * 0.98 - sp.idle), rpm, caught) : 0);
    t.rpm = lerp(t.rpm, Math.min(shown, sp.redline), 1 - Math.exp(-dt * (low && t.rpm < shown ? 9 : 14)));
    if (rpm > sp.redline) return 0;
    const shifting = this.shiftWait > 0.22 ? 0.25 : 1; // a short lift while the gear changes
    const engineBrake = back ? 0 : throttle < 0.05 && Math.abs(forward) > 2 ? 28 * Math.sign(forward) * (t.gear < 0 ? -1 : 1) : 0;
    return ((this.torqueAt(slipping) * throttle * shifting * this.damage.power() - engineBrake) * ratio(t.gear) * sp.efficiency * (t.gear < 0 ? -1 : 1)) / sp.wheelRadius - Math.sign(forward) * back * sp.mass;
  }

  /** Call after world.step() with the velocity from just before it: a sudden change means the car hit something. */
  collide(was: V): Impact | null {
    const v = this.body.linvel(), q = this.body.rotation(), back = { x: -q.x, y: -q.y, z: -q.z, w: q.w }, d = rotate(back, { x: v.x - was.x, y: 0, z: v.z - was.z }), b = this.spec.body;
    return this.damage.hit(d.x, d.z, b.width / 2, b.length / 2, 0.55 - this.spec.cgHeight);
  }

  /** Applies one step of forces. Call before world.step(). */
  update(dt: number, input: Controls) {
    const sp = this.spec, b = this.body, t = this.telemetry, p = b.translation(), q = b.rotation(), v = b.linvel(), w = b.angvel();
    const up = rotate(q, { x: 0, y: 1, z: 0 }), fwd = rotate(q, { x: 0, y: 0, z: -1 }), right = rotate(q, { x: 1, y: 0, z: 0 });
    const forward = dot(v, fwd), speed = Math.hypot(v.x, v.y, v.z);

    let throttle = clamp(input.throttle, 0, 1), brake = clamp(input.brake, 0, 1);
    if (t.gear > 0 && brake > 0.1 && throttle < 0.1 && forward < 0.6) t.gear = -1;
    else if (t.gear < 0 && throttle > 0.1 && forward > -0.6) t.gear = 1;
    if (t.gear < 0) [throttle, brake] = [forward < -12 ? 0 : brake, throttle];

    // At speed, full lock asks for roughly what the tyres can give, so a tap doesn't spin the car.
    const v2 = Math.max(forward * forward, 1), limit = Math.min(sp.steerMax, Math.atan((sp.wheelbase * 9.81 * sp.gripFront * this.slip) / v2) + 0.055);
    const target = clamp(input.steer, -1, 1) * limit + this.damage.pull() * clamp(forward / 8, -1, 1), rate = sp.steerRate * dt * (Math.abs(target) < Math.abs(t.steer) ? 1.6 : 1) * clamp(12 / (speed + 1), 0.22, 1);
    t.steer += clamp(target - t.steer, -rate, rate);

    const driveForce = this.drive(dt, throttle, forward, brake), share = sp.mass / 4;
    t.grounded = 0; t.slip = 0;
    this.anchors.forEach((a, i) => {
      const front = i < 2, r = rotate(q, a), hub = { x: p.x + r.x, y: p.y + r.y, z: p.z + r.z }, reach = sp.travel + sp.wheelRadius;
      // Start the ray higher so a hard landing can't put it under the road.
      this.ray.origin = add(hub, up, 0.4); this.ray.dir = { x: -up.x, y: -up.y, z: -up.z };
      const hit = this.world.castRayAndGetNormal(this.ray, reach + 0.4, true, undefined, GROUP.wheelRay, undefined, b);
      if (!hit || hit.normal.y < 0.3) { t.compression[i] = 0; t.skid[i] = 0; t.contacts[i] = null; this.water[i] = 0; return; }
      t.grounded++;
      const gap = hit.timeOfImpact - 0.4, comp = clamp(reach - gap, 0, reach), n = hit.normal;
      t.compression[i] = Math.min(comp, sp.travel);
      const contact = add(hub, up, -gap), arm = { x: contact.x - p.x, y: contact.y - p.y, z: contact.z - p.z }, spin = cross(w, arm);
      const vel = { x: v.x + spin.x, y: v.y + spin.y, z: v.z + spin.z };
      const bump = comp > sp.travel * 0.8 ? (comp - sp.travel * 0.8) * sp.spring * 4 : 0;
      const load = clamp(comp * sp.spring + bump - dot(vel, n) * sp.damper, 0, sp.mass * 9.81 * 2.5);

      const st = front ? t.steer : 0, dir = add({ x: fwd.x * Math.cos(st), y: fwd.y * Math.cos(st), z: fwd.z * Math.cos(st) }, right, Math.sin(st));
      const along = unit(add(dir, n, -dot(dir, n))), across = cross(along, n);
      const vx = dot(vel, along), vy = dot(vel, across), slip = Math.atan2(vy, Math.abs(vx) + 0.6);
      // Standing water holds a wheel back, and lifts it off the road when it comes too fast: from about 40 km/h, and mostly by 100. One side in it pulls the car that way.
      const pool = this.water[i] = this.puddle?.(contact.x, contact.z) ?? 0, float = pool * (0.12 + 0.5 * clamp((speed - 11) / 17, 0, 1)), wade = pool * (0.03 + 0.2 * clamp((speed - 3) / 22, 0, 1));
      const grip = (front ? sp.gripFront : sp.gripRear) * load * this.damage.grip(i) * this.slip * (1 - float), hand = !front && input.handbrake;

      let fx = driveForce * (front ? 1 - sp.driveRear : sp.driveRear) * 0.5;
      const hold = Math.abs(vx) * share / dt; // never brake past a standstill
      const stop = brake * sp.brakeForce * (front ? sp.brakeFront : 1 - sp.brakeFront) * 0.5 + (hand ? grip * 0.55 : 0) + load * ((this.grass ? 0.13 : 0.012) + wade);
      const spinning = Math.abs(fx) / (grip * 0.94 || 1), lock = Math.min(stop, hold) / (grip * 0.94 || 1), part = (a: number, b: number, x: number) => clamp((x - a) / (b - a), 0, 1);
      t.contacts[i] = contact;
      t.skid[i] = load < sp.mass ? 0 : Math.max(part(0.13, 0.4, Math.abs(slip)) * part(3, 9, speed), part(1.15, 1.9, spinning) * 0.9 * (1 - part(4, 10, speed)), part(1.05, 1.5, lock) * part(3, 9, speed), hand && speed > 3 ? 0.85 : 0);
      fx -= Math.sign(vx) * Math.min(stop, hold);
      fx = clamp(fx, -grip * 0.94, grip * 0.94); // simple traction control and ABS
      const spare = Math.max(0.35, Math.sqrt(1 - Math.min(1, (fx / (grip || 1)) ** 2))) * (hand ? 0.5 : 1);
      let fy = -grip * spare * Math.sin(1.45 * Math.atan(sp.stiffness * slip));
      fy = clamp(fy, -Math.abs(vy) * share / dt * 0.7, Math.abs(vy) * share / dt * 0.7);
      t.slip = Math.max(t.slip, speed > 4 ? Math.abs(slip) : 0);

      b.applyImpulseAtPoint({ x: n.x * load * dt, y: n.y * load * dt, z: n.z * load * dt }, contact, true);
      // Tyre forces act part-way up towards the centre of mass: some roll and dive, but no rollovers.
      const push = add({ x: along.x * fx * dt, y: along.y * fx * dt, z: along.z * fx * dt }, across, fy * dt);
      b.applyImpulseAtPoint(push, add(contact, up, sp.cgHeight * 0.6), true);
    });

    const drag = 0.5 * 1.2 * sp.dragArea * this.damage.drag() * speed;
    b.applyImpulse({ x: -v.x * drag * dt, y: (-v.y * drag - sp.downforce * forward * forward) * dt, z: -v.z * drag * dt }, true);
    if (t.grounded >= 3 && speed > 4 && !input.handbrake) {
      const most = (sp.gripFront * this.slip * 9.81) / Math.max(speed, 1), want = clamp((-forward * Math.tan(t.steer)) / sp.wheelbase, -most, most);
      const j = (want - dot(w, up)) * this.yawInertia * sp.stability * 3 * dt;
      b.applyTorqueImpulse({ x: up.x * j, y: up.y * j, z: up.z * j }, true);
    }
    t.speed = speed; t.forward = forward; t.lateral = dot(v, right); t.throttle = throttle; t.brake = brake;
  }
}

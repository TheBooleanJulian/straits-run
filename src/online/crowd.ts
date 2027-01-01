import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import { bits } from '@thebooleanjulian/world/roads/collision.ts';
import type { Player, Vehicle } from '@thebooleanjulian/world/traffic/traffic.ts';
import { size } from '@thebooleanjulian/world/traffic/designs.ts';
import { asSeen, rideOf, specOf, standIn } from '../vehicle/garage.ts';
import { placeAt, type Link, type Other } from './link.ts';

/** Only the player's own car touches them: what they do to the traffic, their own page works out. Everything else is on group 32 or its own. */
const GROUP = bits(64, 4), NEAR = 120, /** A jump further than this (metres) is a new start. */ JUMP = 12;
const turn = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
interface Shown { /** How far up its middle is (m), about which it turns over; it is drawn from the road under it. */ low: number; /** How far turning over lifts it. */ lift: number; look: string; v: Vehicle; body: RAPIER.RigidBody | null; /** From where they should be to where they are drawn, eased away. */ gap: { x: number; y: number; z: number; yaw: number }; last: number; /** Nothing has been in the way since they appeared: from now on they can be touched. */ clear: boolean; /** Knocked just now: for this long they are steered back only gently (s). */ hurt: number; given: { x: number; z: number } | null; paused: boolean; here: boolean }
/** Do two boxes on the ground come within `room` metres of each other? */
export function overlap(a: { x: number; z: number; yaw: number; length: number; width: number }, b: typeof a, room = 0): boolean {
  const dx = b.x - a.x, dz = b.z - a.z; for (const yaw of [a.yaw, a.yaw + Math.PI / 2, b.yaw, b.yaw + Math.PI / 2]) { const ux = -Math.sin(yaw), uz = -Math.cos(yaw), reach = (o: typeof a) => Math.abs(-Math.sin(o.yaw) * ux - Math.cos(o.yaw) * uz) * o.length / 2 + Math.abs(Math.cos(o.yaw) * ux - Math.sin(o.yaw) * uz) * o.width / 2; if (Math.abs(dx * ux + dz * uz) > reach(a) + reach(b) + room) return false; } return true;
}

/** The other players as vehicles, where they should be by now, which the player's car can touch. Drawing their names is the page's part (Names). */
export class Crowd {
  private seen = new Map<number, Shown>(); private link: Link; private world: RAPIER.World | null; /** Players to drive through. */ muted: (id: number) => boolean = () => false;
  constructor(link: Link, world: RAPIER.World | null) { this.link = link; this.world = world; }
  private make({ id, ride, colour, finish }: Other, look: string): Shown {
    // Someone in the player's own car is drawn in the traffic's version of it, in the same white.
    const r = rideOf(ride), v = standIn(asSeen(r)); v.id = -100 - id; v.spots = []; if (colour >= 0) v.paint = colour; v.finish = finish; v.lit = undefined; return { low: specOf(r).cgHeight, lift: 0, look, v, body: null, gap: { x: 0, y: 0, z: 0, yaw: 0 }, last: NaN, clear: false, hurt: 0, given: null, paused: false, here: false };
  }
  private free(p: Shown) { if (p.body) this.world!.removeRigidBody(p.body); p.body = null; p.given = null; }
  private drop(id: number) { const p = this.seen.get(id); if (p) { this.free(p); this.seen.delete(id); } }
  /** The player has been put somewhere else: nobody can be touched until they are clear of each other. */
  unsettle() { for (const p of this.seen.values()) { p.clear = false; this.free(p); } }
  clearAll() { for (const id of [...this.seen.keys()]) this.drop(id); }
  /** One physics step, or with dt a whole frame while the game is paused. Call before world.step(). yaw: which way the player points. */
  step(dt: number, me: Player & { yaw: number }, solid = true) {
    const now = this.link.time(); for (const id of this.seen.keys()) if (!this.link.others.has(id)) this.drop(id);
    for (const o of this.link.others.values()) {
      let p = this.seen.get(o.id); const s = placeAt(o.trail, now); if (!s) { if (p) { p.here = false; p.clear = false; this.free(p); } continue; } const look = `${o.ride}|${o.colour}|${o.finish}`; if (p && p.look !== look) { this.drop(o.id); p = undefined; } if (!p) this.seen.set(o.id, (p = this.make(o, look)));
      const v = p.v, g = p.gap, [x, y, z, yaw, pitch, speed, lights, roll = 0] = s, newest = o.trail[o.trail.length - 1].t;
      if (!p.here) { g.x = g.y = g.z = g.yaw = 0; p.here = true; p.last = newest; } else { if (newest !== p.last || p.body) { p.last = newest; /* where it would be by now, had it just gone on at the speed it reports. Not at the speed it was drawn at: that has the last correction in it, which would then be made again and again and swing it to and fro */ g.x = v.x - Math.sin(yaw) * speed * dt - x; g.y = v.y - p.lift - y; g.z = v.z - Math.cos(yaw) * speed * dt - z; g.yaw = turn(v.yaw - yaw); if (Math.hypot(g.x, g.z) > JUMP) { g.x = g.y = g.z = g.yaw = 0; p.clear = false; this.free(p); } } }
      const ease = Math.exp(-dt * (p.hurt > 0 ? 1.5 : 7)); g.x *= ease; g.y *= ease; g.z *= ease; g.yaw *= ease; p.hurt = Math.max(0, p.hurt - dt); const wx = v.x, wz = v.z, tx = x + g.x, tz = z + g.z, tyaw = yaw + g.yaw; p.paused = !!(lights & 16);
      p.lift = (1 - Math.cos(roll)) * p.low; v.y = y + g.y + p.lift; v.pitch = pitch; v.roll = roll; v.speed = Math.abs(speed); v.rolled = (v.rolled ?? 0) + speed * dt; v.hazard = (lights & 3) === 3; v.signal = lights & 1 ? -1 : lights & 2 ? 1 : 0; v.braking = !!(lights & 4); v.beams = !!(lights & 8);
      if (!p.clear && Math.hypot(tx - me.x, tz - me.z) < NEAR) p.clear = !overlap({ ...me }, { x: tx, z: tz, yaw: tyaw, length: v.length, width: v.width }, 0.5) || Math.abs(v.y - me.y) > 4;
      const touch = solid && !!this.world && p.clear && !p.paused && !this.muted(o.id) && Math.hypot(tx - me.x, tz - me.z) < NEAR;
      if (!touch) { this.free(p); v.x = tx; v.z = tz; v.yaw = tyaw; if (dt > 0) { v.vx = (tx - wx) / dt; v.vz = (tz - wz) / dt; if (Math.hypot(v.vx, v.vz) > 130) v.vx = v.vz = 0; } continue; }
      if (!p.body) { p.body = this.world!.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setGravityScale(0).enabledRotations(false, true, false).setCanSleep(false).setTranslation(tx, v.y - p.lift, tz).setRotation({ x: 0, y: Math.sin(tyaw / 2), z: 0, w: Math.cos(tyaw / 2) })); const h = size(v.model).height;
        this.world!.createCollider(RAPIER.ColliderDesc.roundCuboid(v.width / 2 - 0.1, (h - 0.35) / 2 - 0.1, v.length / 2 - 0.1, 0.1).setTranslation(0, 0.35 + (h - 0.35) / 2, 0).setMass(v.kind.mass).setCollisionGroups(GROUP).setFriction(0.3).setRestitution(0.1), p.body); }
      // Steered, not placed: it is given the speed that takes it there, so that a car in between is pushed and pushes back rather than being jumped into.
      const b = p.body, at = b.translation(), had = b.linvel(), q = b.rotation(), by = 2 * Math.atan2(q.y, q.w); let vx = (tx - at.x) / dt, vz = (tz - at.z) / dt; const ahead = [-Math.sin(yaw) * speed, -Math.cos(yaw) * speed], ex = vx - ahead[0], ez = vz - ahead[1], far = Math.hypot(ex, ez), most = 9; if (far > most) { vx = ahead[0] + (ex / far) * most; vz = ahead[1] + (ez / far) * most; }
      if (p.hurt > 0) { const k = 1 - Math.exp(-dt * 5); vx = had.x + (vx - had.x) * k; vz = had.z + (vz - had.z) * k; } b.setTranslation({ x: at.x, y: v.y - p.lift, z: at.z }, true); b.setLinvel({ x: vx, y: 0, z: vz }, true); const spin = Math.max(-4, Math.min(4, turn(tyaw - by) / dt)); b.setAngvel({ x: 0, y: p.hurt > 0 ? b.angvel().y + (spin - b.angvel().y) * (1 - Math.exp(-dt * 5)) : spin, z: 0 }, true); p.given = { x: vx, z: vz };
    }
  }
  /** After world.step(): they are where the physics left them. */
  after() {
    for (const p of this.seen.values()) { if (!p.body || !p.given) continue; const at = p.body.translation(), l = p.body.linvel(), q = p.body.rotation(), hit = Math.hypot(l.x - p.given.x, l.z - p.given.z), v = p.v; v.x = at.x; v.z = at.z; v.yaw = 2 * Math.atan2(q.y, q.w); v.vx = l.x; v.vz = l.z; if (hit > 0.7) p.hurt = 0.45; }
  }
  /** Those to draw; and those the traffic must look out for. */
  get shown(): { id: number; v: Vehicle; paused: boolean }[] { const out: { id: number; v: Vehicle; paused: boolean }[] = []; for (const [id, p] of this.seen) if (p.here) out.push({ id, v: p.v, paused: p.paused }); return out; }
  get solid(): Vehicle[] { const out: Vehicle[] = []; for (const [id, p] of this.seen) if (p.here && !p.paused && !this.muted(id)) out.push(p.v); return out; }
  vehicle(id: number): Vehicle | null { const p = this.seen.get(id); return p?.here ? p.v : null; }
  /** Can this one be touched just now? */
  touchable(id: number) { return !!this.seen.get(id)?.body; }
  get on() { return this.seen.size; }
}
/** The name over each of the others. */
export class Names {
  readonly group = new THREE.Group(); private tags = new Map<number, { text: string; tag: THREE.Sprite }>();
  private make(text: string) {
    const c = document.createElement('canvas'); c.width = 512; c.height = 96; const g = c.getContext('2d')!; g.font = '600 52px "Chakra Petch", Arial, sans-serif'; const w = Math.min(500, g.measureText(text).width + 44);
    g.fillStyle = 'rgba(5,6,13,.88)'; g.beginPath(); g.roundRect(256 - w / 2, 8, w, 80, 16); g.fill(); g.fillStyle = '#e8ecff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 256, 51, 480);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: true, depthWrite: false, fog: false, toneMapped: false })); tag.renderOrder = 5; this.group.add(tag); return { text, tag };
  }
  private drop(id: number) { const o = this.tags.get(id); if (!o) return; this.group.remove(o.tag); (o.tag.material as THREE.SpriteMaterial).map?.dispose(); o.tag.material.dispose(); this.tags.delete(id); }
  update(shown: Crowd['shown'], link: Link, eye: THREE.Vector3) {
    const now = new Set(shown.map(o => o.id)); for (const id of [...this.tags.keys()]) if (!now.has(id)) this.drop(id);
    for (const { id, v, paused } of shown) { const text = (link.others.get(id)?.name ?? '') + (paused ? ' (paused)' : ''); let t = this.tags.get(id); if (t && t.text !== text) { this.drop(id); t = undefined; } if (!t) this.tags.set(id, (t = this.make(text))); const d = eye.distanceTo(t.tag.position.set(v.x, v.y + size(v.model).height + 0.75, v.z)), k = Math.max(3.4, d * 0.2); t.tag.visible = d < 260; t.tag.scale.set(k, k * 96 / 512, 1); }
  }
}

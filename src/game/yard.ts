// The waiting-room yard: a walled platform out at sea where those in a private room drive while they wait (YARD in shared/online.ts says where). Built here, nothing to download. Every room uses the same spot; the server keeps the rooms apart.
import * as THREE from 'three';
import type RAPIER from '@dimforge/rapier3d-compat';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { indoors, matt } from '@thebooleanjulian/world/core/surface.ts';
import { ROOM_MOST, YARD } from '../../shared/online.ts';

/** In its own measure x runs along the long side and z across it, from the middle (m). y: height of the floor in the world. */
export const LONG = 120, WIDE = 80, FLOOR_Y = 6, WALL = 1.1;
/** The two circles of the figure of eight, x either side of its middle (cx, cz), and the lane round them, half its width either side of r. */
export interface Eight { cx: number; cz: number; x: number; r: number; half: number }
export const EIGHT: Eight = { cx: 0, cz: 0, x: 17, r: 17, half: 3.2 };
/** A ramp: a slope up, a flat top and a slope down, along x, or along z when it is turned. */
export interface Ramp { x: number; z: number; turned: boolean; wide: number; slope: number; flat: number; high: number }
export const RAMPS: readonly Ramp[] = [{ x: 2, z: -30, turned: false, wide: 7, slope: 9, flat: 4, high: 0.9 }, { x: 49, z: 0, turned: true, wide: 7, slope: 9, flat: 4, high: 0.9 }];
/** Where the cones stand: a slalom along one side and a ring in each circle. */
export const CONES: readonly (readonly [number, number])[] = [...Array.from({ length: 8 }, (_, k) => [-30 + k * 10, 30] as const), ...[-1, 1].flatMap(s => Array.from({ length: 6 }, (_, k) => [s * EIGHT.x + 5 * Math.cos((k * Math.PI) / 3), 5 * Math.sin((k * Math.PI) / 3)] as const))];
/** What a closed yard is built from, in its own measure. long and wide: its floor, between the walls. */
export interface Plan { long: number; wide: number; eight: Eight; ramps: readonly Ramp[]; cones: readonly (readonly [number, number])[] }
export const WAITING: Plan = { long: LONG, wide: WIDE, eight: EIGHT, ramps: RAMPS, cones: CONES };
/** One place for everyone a room can hold, side by side along one end, facing in. */
export function place(n: number, plan: Plan = WAITING): { x: number; y: number; z: number; tx: number; tz: number } { const k = ((n % ROOM_MOST) + ROOM_MOST) % ROOM_MOST; return { x: YARD.x - plan.long / 2 + 14, y: FLOOR_Y, z: YARD.z + (k - (ROOM_MOST - 1) / 2) * 8.5, tx: 1, tz: 0 }; }

/** A vehicle as the cones know it. */
export interface Box { x: number; z: number; yaw: number; length: number; width: number; vx: number; vz: number }
interface Cone { hx: number; hz: number; x: number; y: number; z: number; vx: number; vy: number; vz: number; lean: number; turn: number; /** Seconds since it was knocked; null: it stands. */ down: number | null }
const /** Half a cone's foot, and seconds until a fallen one is put back. */ FOOT = 0.2, AGAIN = 12;
/** The cones: knocked over by whatever touches them, and back in their places a while later. They stop nobody. Each page works its own out, from the same vehicles. */
export class Cones {
  readonly all: Cone[]; private plan: Plan;
  constructor(plan: Plan = WAITING) { this.plan = plan; this.all = plan.cones.map(([x, z]) => ({ hx: x, hz: z, x, y: 0, z, vx: 0, vy: 0, vz: 0, lean: 0, turn: 0, down: null })); }
  /** Moves them on. boxes: the vehicles, in the yard's own measure. Returns how many were knocked over just now. */
  step(dt: number, boxes: readonly Box[]): number {
    let n = 0;
    for (const c of this.all) {
      const on = (b: Box, x: number, z: number, room: number) => { const fx = -Math.sin(b.yaw), fz = -Math.cos(b.yaw), dx = x - b.x, dz = z - b.z; return Math.abs(dx * fx + dz * fz) < b.length / 2 + room && Math.abs(dz * fx - dx * fz) < b.width / 2 + room; };
      if (c.down === null) {
        const b = boxes.find(o => on(o, c.x, c.z, FOOT)); if (!b) continue; n++; const v = Math.hypot(b.vx, b.vz), away = Math.hypot(c.x - b.x, c.z - b.z) || 1, push = 1 + v * 0.25;
        c.vx = b.vx * 0.9 + ((c.x - b.x) / away) * push; c.vz = b.vz * 0.9 + ((c.z - b.z) / away) * push; c.vy = Math.min(5, 1 + v * 0.18); c.turn = Math.atan2(c.vx, c.vz); c.down = 0;
      }
      c.down += dt; c.vy -= 9.81 * dt; c.y += c.vy * dt; if (c.y <= 0) { c.y = 0; c.vy = c.vy < -1.5 ? -c.vy * 0.3 : 0; const k = Math.exp(-3 * dt); c.vx *= k; c.vz *= k; }
      c.x += c.vx * dt; c.z += c.vz * dt; for (const [p, v, most] of [['x', 'vx', this.plan.long / 2 - 0.5], ['z', 'vz', this.plan.wide / 2 - 0.5]] as const) if (Math.abs(c[p]) > most) { c[p] = Math.sign(c[p]) * most; c[v] *= -0.4; }
      c.lean = Math.min(Math.PI / 2, c.lean + dt * 7);
      if (c.down > AGAIN && !boxes.some(b => on(b, c.hx, c.hz, 2))) Object.assign(c, { x: c.hx, z: c.hz, y: 0, vx: 0, vy: 0, vz: 0, lean: 0, turn: 0, down: null });
    }
    return n;
  }
}

/** A shape in one colour, or one for each face of a box-like shape by which way it looks. */
const tint = (g: THREE.BufferGeometry, hex: number) => { const c = new THREE.Color(hex), q = g.index ? g.toNonIndexed() : g, n = q.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(a, i * 3); q.setAttribute('color', new THREE.BufferAttribute(a, 3)); q.deleteAttribute('uv'); return q; };
/** The eight corners of a ramp, in the yard's own measure. */
export function corners(r: Ramp): THREE.Vector3[] { const long = r.flat / 2 + r.slope, v: THREE.Vector3[] = []; for (const s of [-1, 1]) for (const [a, h] of [[-long, 0], [-r.flat / 2, r.high], [r.flat / 2, r.high], [long, 0]]) { const w = (s * r.wide) / 2; v.push(r.turned ? new THREE.Vector3(r.x - w, h, r.z + a) : new THREE.Vector3(r.x + a, h, r.z + w)); } return v; }

export class Yard {
  readonly group = new THREE.Group(); readonly cones: Cones; private drawn: THREE.InstancedMesh;
  constructor(world: RAPIER.World, R: typeof RAPIER, floor: number, wall: number, plan: Plan = WAITING) {
    const { long, wide, eight, ramps, cones } = plan; this.cones = new Cones(plan);
    this.group.position.set(YARD.x, FLOOR_Y, YARD.z); const body = world.createRigidBody(R.RigidBodyDesc.fixed().setTranslation(YARD.x, FLOOR_Y, YARD.z)), add = (d: RAPIER.ColliderDesc, group: number, friction: number) => world.createCollider(d.setCollisionGroups(group).setFriction(friction), body);
    add(R.ColliderDesc.cuboid(long / 2 + 2, 1.5, wide / 2 + 2).setTranslation(0, -1.5, 0), floor, 0.5);
    /* drawn low, to see the sea, but solid much higher, so that nobody leaves over them */ for (const s of [-1, 1]) { add(R.ColliderDesc.cuboid(long / 2 + 2, 5, 1).setTranslation(0, 5, s * (wide / 2 + 1)), wall, 0.12); add(R.ColliderDesc.cuboid(1, 5, wide / 2 + 2).setTranslation(s * (long / 2 + 1), 5, 0), wall, 0.12); }
    for (const r of ramps) add(R.ColliderDesc.convexHull(new Float32Array(corners(r).flatMap(p => p.toArray())))!, floor, 0.5);

    const box = (w: number, h: number, d: number, x: number, y: number, z: number, hex: number) => tint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), hex), solid: THREE.BufferGeometry[] = [box(long + 2, 12, wide + 2, 0, -6, 0, 0x3c4148)], glow: THREE.BufferGeometry[] = [];
    for (const s of [-1, 1]) { solid.push(box(long + 1.2, WALL, 0.6, 0, WALL / 2, s * (wide / 2 + 0.3), 0xb9bec6), box(0.6, WALL, wide, s * (long / 2 + 0.3), WALL / 2, 0, 0xb9bec6)); glow.push(new THREE.BoxGeometry(long + 1.2, 0.08, 0.16).translate(0, WALL + 0.04, s * (wide / 2 + 0.3)), new THREE.BoxGeometry(0.16, 0.08, wide).translate(s * (long / 2 + 0.3), WALL + 0.04, 0)); }
    const lines: THREE.BufferGeometry[] = [], flat = (pts: THREE.Vector3[], hex: number) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([pts[0], pts[1], pts[2], pts[0], pts[2], pts[3]].flatMap(p => p.toArray()), 3)); g.computeVertexNormals(); return tint(g, hex); }, P = (x: number, z: number) => new THREE.Vector3(x, 0.012, z);
    for (const r of ramps) {
      const c = corners(r), face = (...k: number[]) => flat(k.map(i => c[i]), 0x8b9099); solid.push(face(4, 5, 1, 0), face(5, 6, 2, 1), face(6, 7, 3, 2)); for (const k of [0, 4]) { const q = flat([c[k], c[k + 1], c[k + 2], c[k + 3]], 0x6c7179); if (k) { const a = q.attributes.position.array as Float32Array; for (let i = 0; i < a.length; i += 9) for (let j = 0; j < 3; j++) [a[i + j], a[i + 6 + j]] = [a[i + 6 + j], a[i + j]]; q.computeVertexNormals(); } solid.push(q); }
      /* a yellow edge down each side of the slopes and the top */ const up = (p: THREE.Vector3) => p.clone().setY(p.y + 0.015), at = (a: THREE.Vector3, b: THREE.Vector3, t: number) => up(a.clone().lerp(b, t)); for (const [a, b] of [[0, 1], [1, 2], [2, 3]]) for (const [t, u] of [[0.02, 0.07], [0.93, 0.98]]) lines.push(flat([at(c[a], c[a + 4], u), at(c[b], c[b + 4], u), at(c[b], c[b + 4], t), at(c[a], c[a + 4], t)], 0xe8b923));
    }
    // The figure of eight: both edges of its lane, left out where the other circle's lane crosses, and dashes along the middle.
    for (const s of [-1, 1]) for (const [r, w, step] of [[eight.r - eight.half, 0.16, 3], [eight.r + eight.half, 0.16, 3], [eight.r, 0.14, 12]] as const) for (let a = 0; a < 360; a += step) {
      const q = (deg: number, rad: number) => P(eight.cx + s * eight.x + Math.cos((deg * Math.PI) / 180) * rad, eight.cz + Math.sin((deg * Math.PI) / 180) * rad), mid = q(a + 1.5, r), other = Math.hypot(mid.x - eight.cx + s * eight.x, mid.z - eight.cz); if (Math.abs(other - eight.r) < eight.half) continue; lines.push(flat([q(a + 3, r - w / 2), q(a + 3, r + w / 2), q(a, r + w / 2), q(a, r - w / 2)], 0xe6e8ea)); }
    // The places along the end.
    const end = -long / 2; for (let k = 0; k <= ROOM_MOST; k++) { const z = (k - ROOM_MOST / 2) * 8.5; lines.push(flat([P(end + 4, z + 0.07), P(end + 22, z + 0.07), P(end + 22, z - 0.07), P(end + 4, z - 0.07)], 0xe6e8ea)); }

    const mesh = (parts: THREE.BufferGeometry[], m: THREE.Material, name: string) => { const o = new THREE.Mesh(mergeGeometries(parts), m); o.name = name; o.receiveShadow = true; this.group.add(o); return o; };
    mesh(solid, matt({ vertexColors: true }, 0.9), 'Yard').castShadow = true; mesh(lines, matt({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -0.5, polygonOffsetUnits: -2 }), 'Lines'); mesh(glow, new THREE.MeshBasicMaterial({ color: '#00d8e8' }), 'Light').receiveShadow = false;
    /* the sea: the land's own picture of it stops at the edge of the map */ const sea = new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000).rotateX(-Math.PI / 2).translate(0, 2.2 - FLOOR_Y, 0), indoors({ color: 0x1f5468 }, 0.45)); sea.name = 'Sea'; this.group.add(sea);
    const body2 = (r0: number, r1: number, y0: number, y1: number, hex: number) => tint(new THREE.CylinderGeometry(r1, r0, y1 - y0, 14, 1).translate(0, (y0 + y1) / 2, 0), hex);
    this.drawn = new THREE.InstancedMesh(mergeGeometries([tint(new THREE.BoxGeometry(FOOT * 2, 0.04, FOOT * 2).translate(0, 0.02, 0), 0xd9480f), body2(0.15, 0.108, 0.04, 0.3, 0xe8590c), body2(0.108, 0.072, 0.3, 0.5, 0xf1f3f5), body2(0.072, 0.03, 0.5, 0.74, 0xe8590c)]), matt({ vertexColors: true }, 0.7), cones.length); this.drawn.castShadow = true; this.drawn.frustumCulled = false; this.group.add(this.drawn); this.draw();
  }
  private draw() { const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), axis = new THREE.Vector3(); this.cones.all.forEach((c, k) => { /* it falls the way it goes, and lies on its side with its foot on the ground */ q.setFromAxisAngle(axis.set(Math.cos(c.turn), 0, -Math.sin(c.turn)), c.lean); this.drawn.setMatrixAt(k, m.compose(p.set(c.x, c.y + Math.sin(c.lean) * FOOT * 0.9, c.z), q, one)); }); this.drawn.instanceMatrix.needsUpdate = true; }
  /** Moves the cones on. vehicles: in the world's measure. Returns how many were knocked over just now. */
  update(dt: number, vehicles: Iterable<Box>): number { const n = this.cones.step(Math.min(dt, 0.05), [...vehicles].map(b => ({ ...b, x: b.x - YARD.x, z: b.z - YARD.z }))); this.draw(); return n; }
}

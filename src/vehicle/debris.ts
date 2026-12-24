import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import { GROUP } from '../roads/collision.ts';

type V = { x: number; y: number; z: number };
interface Piece { body: RAPIER.RigidBody; look: THREE.Object3D; age: number }
/** Most pieces lying about at once, how long they stay (seconds), and how far away they are cleared (metres). */
const MOST = 14, STAY = 90, FAR = 220;

/** Bumpers knocked off in a crash. They tumble and slide on the road and against the walls, but cars drive over them: a loose bumper should not flip a car. */
export class Debris {
  readonly group = new THREE.Group(); private pieces: Piece[] = []; private world: RAPIER.World;
  constructor(world: RAPIER.World) { this.world = world; }
  get count() { return this.pieces.length; }
  /** look is centred on its own middle; size is its width, height and depth. */
  add(look: THREE.Object3D, size: V, at: V, turn: { x: number; y: number; z: number; w: number }, speed: V, spin: V) {
    if (this.pieces.length >= MOST) this.drop(0);
    const body = this.world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(at.x, at.y, at.z).setRotation(turn).setLinvel(speed.x, speed.y, speed.z).setAngvel(spin).setCcdEnabled(true).setAngularDamping(0.6).setLinearDamping(0.1));
    this.world.createCollider(RAPIER.ColliderDesc.cuboid(size.x / 2, size.y / 2, size.z / 2).setMass(6).setCollisionGroups(GROUP.debris).setFriction(0.55).setRestitution(0.25), body);
    this.group.add(look); this.pieces.push({ body, look, age: 0 }); this.pose(this.pieces[this.pieces.length - 1]);
  }
  private pose(p: Piece) { const t = p.body.translation(), q = p.body.rotation(); p.look.position.set(t.x, t.y, t.z); p.look.quaternion.set(q.x, q.y, q.z, q.w); }
  private drop(i: number) { const p = this.pieces[i]; this.world.removeRigidBody(p.body); this.group.remove(p.look); p.look.traverse(o => { if (o instanceof THREE.Mesh) o.geometry.dispose(); }); this.pieces.splice(i, 1); }
  /** Once per frame. eye: where the player is. */
  update(dt: number, eye: V) { for (let i = this.pieces.length - 1; i >= 0; i--) { const p = this.pieces[i], t = p.body.translation(); p.age += dt; if (p.age > STAY || t.y < eye.y - 40 || Math.hypot(t.x - eye.x, t.z - eye.z) > FAR) this.drop(i); else this.pose(p); } }
  clear() { while (this.pieces.length) this.drop(0); }
}

/** A plain bumper for a traffic vehicle: a bar with its corners swept back, in the vehicle's paint, over a black lower half. end: -1 front, 1 back. */
export function plainBumper(width: number, height: number, paint: THREE.Color, end: -1 | 1): THREE.Group {
  const g = new THREE.Group(), skin = new THREE.MeshStandardMaterial({ color: paint.clone(), metalness: 0.25, roughness: 0.4, side: THREE.DoubleSide }), black = new THREE.MeshStandardMaterial({ color: 0x0d0e10, roughness: 0.8, side: THREE.DoubleSide });
  const bar = (y0: number, y1: number, out: number, mat: THREE.Material) => { const v: number[] = [], N = 12, at = (i: number) => { const u = (i / N) * 2 - 1, bend = Math.max(0, Math.abs(u) - 0.72) / 0.28; return [u * width / 2 * (1 - 0.02 * bend), end * (0.15 + out - 0.3 * bend ** 1.6)]; };
    for (let i = 0; i < N; i++) { const [ax, az] = at(i), [bx, bz] = at(i + 1); v.push(ax, y0, az, bx, y0, bz, bx, y1, bz, ax, y0, az, bx, y1, bz, ax, y1, az); } const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); o.computeVertexNormals(); const m = new THREE.Mesh(o, mat); m.castShadow = true; g.add(m); };
  bar(-height / 2, height / 2, 0, skin); bar(-height * 0.42, -height * 0.02, 0.012, black); return g;
}

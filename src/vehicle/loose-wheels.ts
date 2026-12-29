/** Wheels that have come off: they fly out with the crash, then roll and tumble until they lie flat. */
import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import { GROUP } from '@thebooleanjulian/world/roads/collision.ts';
import type { CarModel } from '@thebooleanjulian/world/vehicle/model.ts';

type V = { x: number; y: number; z: number };
/** One wheel: how it looks, about its own middle with its axle along x, where that is in the vehicle's axes, and its size (m). */
export interface Wheel { look: THREE.Object3D; at: THREE.Vector3; radius: number; width: number }
/** Seconds they lie about, and how far away they are cleared (m). */
const STAY = 60, FAR = 220;

/** The wheels of a car with a model of its own. They share its shapes, so only the copies are thrown away. */
export const wheelsOn = (m: CarModel, radius: number): Wheel[] => m.wheels.map(w => { const look = w.children[0].clone(); look.rotation.set(0, 0, 0); look.position.set(0, 0, 0); return { look, at: w.position.clone(), radius, width: 0.22 }; });

/** The wheels of a vehicle drawn as traffic is, cut out of its trim: every triangle there that turns about an axle (see onHub in the world's traffic/bodies.ts), sorted by axle and side. */
export function wheelsIn(trim: THREE.BufferGeometry, cg: number): Wheel[] {
  const { position: p, color: c, hub } = trim.attributes as Record<string, THREE.BufferAttribute>, ix = trim.index, n = ix ? ix.count : p.count, sets = new Map<string, number[]>(), id = (k: number) => ix ? ix.getX(k) : k;
  for (let k = 0; k < n; k += 3) { const a = id(k), b = id(k + 1), d = id(k + 2); if (!(hub.getX(a) > 0)) continue; const x = (p.getX(a) + p.getX(b) + p.getX(d)) / 3, key = `${hub.getY(a).toFixed(2)}|${Math.abs(x) < 0.3 ? 0 : Math.sign(x)}`; let s = sets.get(key); if (!s) sets.set(key, (s = [])); s.push(a, b, d); }
  return [...sets.values()].map(s => {
    const y = hub.getX(s[0]), z = hub.getY(s[0]); let lo = Infinity, hi = -Infinity, radius = 0; for (const i of s) { lo = Math.min(lo, p.getX(i)); hi = Math.max(hi, p.getX(i)); radius = Math.max(radius, Math.hypot(p.getY(i) - y, p.getZ(i) - z)); }
    const x = (lo + hi) / 2, g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(s.flatMap(i => [p.getX(i) - x, p.getY(i) - y, p.getZ(i) - z]), 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(s.flatMap(i => [c.getX(i), c.getY(i), c.getZ(i)]), 3)); g.computeVertexNormals();
    const look = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.1, roughness: 0.6, side: THREE.DoubleSide })); look.castShadow = true; return { look, at: new THREE.Vector3(x, y - cg, z), radius, width: Math.max(0.05, hi - lo) };
  });
}

/** Marks a vehicle drawn as traffic is as having no wheels. The fleet's shader has room for only so much per vehicle; a tail leaning further than any knock can bend it is the sign. */
export const NO_WHEELS = 9;
/** Teaches the fleet's trim to leave out the wheels of a vehicle so marked. Harmless to call again: only new materials are changed. */
const taught = new WeakSet<THREE.Material>();
export function teach(fleet: THREE.Object3D): void {
  fleet.traverse(o => {
    if (!(o instanceof THREE.InstancedMesh) || !o.geometry.attributes.hub || !o.geometry.attributes.dent) return; const m = o.material as THREE.Material; if (taught.has(m)) return; taught.add(m);
    const before = m.onBeforeCompile.bind(m), key = m.customProgramCacheKey.bind(m); m.customProgramCacheKey = () => `${key()}-wheelless`; m.needsUpdate = true;
    m.onBeforeCompile = (sh, r) => { before(sh, r); sh.vertexShader = sh.vertexShader.replace('#include <project_vertex>', `#ifdef USE_INSTANCING\nif (hub.x > 0.0 && dent.w > ${(NO_WHEELS - 1).toFixed(1)}) transformed = vec3(0.0, 0.3, 0.0);\n#endif\n#include <project_vertex>`); };
  });
}

export class LooseWheels {
  readonly group = new THREE.Group(); private list: { look: THREE.Object3D; body: RAPIER.RigidBody; age: number }[] = []; private world: RAPIER.World;
  constructor(world: RAPIER.World) { this.world = world; }
  get count() { return this.list.length; }
  /** Throws them off a vehicle at p, turned by q and moving at v (m/s): on with the crash, out to their own side, and up a little. */
  fly(wheels: Wheel[], p: V, q: THREE.Quaternion, v: V, rnd: () => number = Math.random): void {
    this.clear();
    for (const w of wheels) {
      const at = w.at.clone().applyQuaternion(q), out = new THREE.Vector3(Math.sign(w.at.x), 0, Math.sign(w.at.z) * 0.5).applyQuaternion(q), far = 2 + rnd() * 2.5, roll = Math.hypot(v.x, v.z) / w.radius * 0.6, spin = new THREE.Vector3(-roll, (rnd() - 0.5) * 5, (rnd() - 0.5) * 5).applyQuaternion(q);
      const body = this.world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(p.x + at.x + out.x * 0.2, p.y + at.y + 0.1, p.z + at.z + out.z * 0.2).setRotation(q).setLinvel(v.x * 0.85 + out.x * far, Math.max(0, v.y) + 2 + rnd() * 2, v.z * 0.85 + out.z * far).setAngvel(spin).setCcdEnabled(true).setAngularDamping(0.5).setLinearDamping(0.12));
      this.world.createCollider(RAPIER.ColliderDesc.cylinder(w.width / 2, w.radius).setRotation({ x: 0, y: 0, z: Math.SQRT1_2, w: Math.SQRT1_2 }).setMass(18).setCollisionGroups(GROUP.debris).setFriction(0.6).setRestitution(0.4), body);
      this.group.add(w.look); this.list.push({ look: w.look, body, age: 0 });
    }
  }
  /** Once per frame. eye: where the player is. */
  update(dt: number, eye: V) { for (let i = this.list.length - 1; i >= 0; i--) { const w = this.list[i], t = w.body.translation(), q = w.body.rotation(); w.age += dt; if (w.age > STAY || t.y < eye.y - 40 || Math.hypot(t.x - eye.x, t.z - eye.z) > FAR) { this.drop(i); continue; } w.look.position.set(t.x, t.y, t.z); w.look.quaternion.set(q.x, q.y, q.z, q.w); } }
  private drop(i: number) { const [w] = this.list.splice(i, 1); this.world.removeRigidBody(w.body); this.group.remove(w.look); }
  clear() { while (this.list.length) this.drop(0); }
}
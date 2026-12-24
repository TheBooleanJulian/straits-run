import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { VehicleSpec } from './spec.ts';

/**
 * The Aldis from the driver's seat: dashboard, instruments, steering wheel, seats, doors and roof lining. Right-hand drive, as in Singapore.
 * Only the player's car has one, and it is drawn only in the driver's-seat view: the windows are dark from outside, so traffic never pays for it.
 * Parts are merged by material into five meshes, plus the steering wheel, which turns.
 */
export class Interior {
  readonly group = new THREE.Group();
  /** Where the driver's eyes are, in the car's own axes (nose along -z). */
  readonly eye: THREE.Vector3;
  private wheel = new THREE.Group();

  constructor(spec: VehicleSpec) {
    const base = -spec.cgHeight, at = (h: number) => base + h, parts: Record<'plastic' | 'trim' | 'lining' | 'metal' | 'glow', THREE.BufferGeometry[]> = { plastic: [], trim: [], lining: [], metal: [], glow: [] };
    const box = (to: keyof typeof parts, w: number, h: number, d: number, x: number, y: number, z: number, pitch = 0, yaw = 0) => { const g = new THREE.BoxGeometry(w, h, d); g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(pitch, yaw, 0, 'YXZ'))); g.translate(x, at(y), z); parts[to].push(g.toNonIndexed()); };
    const D = 0.37; // the driver sits right of centre
    // Dashboard: a long, low top under the windscreen, a softer lower face, and a hood over the instruments.
    box('plastic', 1.46, 0.2, 0.36, 0, 0.86, -0.78, -0.22); box('trim', 1.42, 0.16, 0.06, 0, 0.74, -0.6, 0.15); box('plastic', 1.4, 0.3, 0.06, 0, 0.58, -0.62);
    box('plastic', 0.38, 0.06, 0.16, D, 1.03, -0.64, 0.25); box('glow', 0.3, 0.1, 0.01, D, 0.96, -0.585, 0.15); // instrument hood and the instruments
    box('plastic', 0.26, 0.17, 0.03, 0, 1.05, -0.69, 0.2); box('glow', 0.23, 0.14, 0.01, 0, 1.05, -0.672, 0.2); // the screen that stands on the dashboard
    for (const x of [-0.58, 0.58]) box('metal', 0.1, 0.05, 0.02, x, 0.82, -0.59); for (const x of [-0.07, 0.07]) box('metal', 0.08, 0.04, 0.02, x, 0.8, -0.59); // air vents
    // Centre console, gear selector and handbrake switch.
    box('plastic', 0.22, 0.26, 0.95, 0, 0.5, -0.08); box('trim', 0.2, 0.06, 0.3, 0, 0.64, 0.28); box('metal', 0.03, 0.09, 0.03, 0, 0.69, -0.22); box('plastic', 0.05, 0.05, 0.06, 0, 0.75, -0.22);
    // Seats: two in front, a bench behind, each with a cushion, a reclined back and a head rest.
    for (const x of [-D, D]) { box('trim', 0.5, 0.13, 0.52, x, 0.43, 0.22); box('trim', 0.5, 0.62, 0.13, x, 0.79, 0.52, -0.22); box('trim', 0.26, 0.17, 0.09, x, 1.2, 0.6, -0.12); }
    box('trim', 1.32, 0.13, 0.5, 0, 0.45, 1.05); box('trim', 1.32, 0.55, 0.13, 0, 0.77, 1.33, -0.25); for (const x of [-0.46, 0, 0.46]) box('trim', 0.24, 0.13, 0.08, x, 1.14, 1.4, -0.15);
    // Doors with an arm rest, the floor, the roof lining and the inside of the pillars.
    for (const s of [-1, 1]) { box('trim', 0.05, 0.48, 2.05, s * 0.73, 0.69, 0.18); box('plastic', 0.09, 0.05, 0.9, s * 0.69, 0.78, -0.1); box('lining', 0.05, 0.32, 0.06, s * 0.66, 1.18, -0.62, 0.95); box('lining', 0.05, 0.36, 0.08, s * 0.67, 1.16, 0.95, -0.7); }
    box('plastic', 1.4, 0.02, 2.1, 0, 0.3, 0.18); box('lining', 1.36, 0.02, 1.5, 0, 1.385, 0.32); box('plastic', 0.2, 0.055, 0.03, 0, 1.3, -0.44); // floor, roof lining, mirror
    const mats = { plastic: new THREE.MeshLambertMaterial({ color: 0x1b1c1f }), trim: new THREE.MeshLambertMaterial({ color: 0x2c2d31 }), lining: new THREE.MeshLambertMaterial({ color: 0xb7b3aa }), metal: new THREE.MeshStandardMaterial({ color: 0x8e949b, metalness: 0.8, roughness: 0.35 }), glow: new THREE.MeshBasicMaterial({ color: 0x15324a }) };
    for (const k of Object.keys(parts) as (keyof typeof parts)[]) { const g = mergeGeometries(parts[k]); g.computeVertexNormals(); this.group.add(new THREE.Mesh(g, mats[k])); }
    // Steering wheel: rim, three spokes and a hub, tilted towards the driver; it turns with the front wheels.
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.185, 0.022, 10, 36), mats.plastic), hub = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.05, 16).rotateX(Math.PI / 2), mats.trim); this.wheel.add(rim, hub);
    for (const a of [Math.PI / 2, Math.PI * 7 / 6, -Math.PI / 6]) { const sp = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.03, 0.02), mats.trim); sp.position.set(Math.cos(a) * 0.1, Math.sin(a) * 0.1, 0); sp.rotation.z = a; this.wheel.add(sp); }
    const column = new THREE.Group(); column.position.set(D, at(0.9), -0.42); column.rotation.x = -0.42; column.add(this.wheel); this.group.add(column);
    this.eye = new THREE.Vector3(D, at(1.16), 0.3);
    this.group.visible = false;
  }
  /** steer: the front wheels' angle; the steering wheel turns about fourteen times as far, up to one and a half turns. */
  update(steer: number) { this.wheel.rotation.z = Math.max(-9.4, Math.min(9.4, -steer * 14)); }
}

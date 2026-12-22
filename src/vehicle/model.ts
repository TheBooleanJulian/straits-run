import * as THREE from 'three';
import type { VehicleSpec } from './spec.ts';

/** A simple original coupe, modelled in code. A stand-in until there is a proper asset. */
export class CarModel {
  readonly group = new THREE.Group();
  readonly wheels: THREE.Group[] = [];
  private brakeLight = new THREE.MeshBasicMaterial({ color: 0x5a0a12 });
  private spin = 0;
  private spec: VehicleSpec;

  constructor(spec: VehicleSpec, paint = 0xd8dde3) {
    this.spec = spec;
    const { width: W, length: L } = spec.body, h = L / 2, floor = -spec.cgHeight + 0.17, wb = spec.wheelbase / 2, R = spec.wheelRadius + 0.06;
    const body = new THREE.MeshStandardMaterial({ color: paint, metalness: 0.45, roughness: 0.32 }), glass = new THREE.MeshStandardMaterial({ color: 0x10161d, metalness: 0.6, roughness: 0.12 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x17191c, roughness: 0.8 }), rim = new THREE.MeshStandardMaterial({ color: 0xb9bec5, metalness: 0.8, roughness: 0.35 });
    // Side profile: +x here is towards the nose; it is turned to face -z below.
    const side = (pts: [number, number][], width: number, mat: THREE.Material, arches = false, bevel = 0.07) => {
      const s = new THREE.Shape(); s.moveTo(pts[0][0], pts[0][1]);
      if (arches) for (const x of [-wb, wb]) { s.lineTo(x - R, pts[0][1]); s.absarc(x, spec.wheelRadius - spec.cgHeight, R, Math.PI + 0.4, -0.4, true); s.lineTo(x + R, pts[0][1]); }
      for (const p of pts.slice(1)) s.lineTo(p[0], p[1]);
      s.closePath();
      const g = new THREE.ExtrudeGeometry(s, { depth: width - bevel * 2, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: 14 });
      g.translate(0, 0, -(width - bevel * 2) / 2); g.rotateY(Math.PI / 2);
      const m = new THREE.Mesh(g, mat); m.castShadow = true; this.group.add(m); return m;
    };
    side([[-h + 0.12, floor + 0.08], [h - 0.12, floor + 0.06], [h - 0.07, floor + 0.32], [h - 0.35, floor + 0.47], [0.75, floor + 0.62], [-1.35, floor + 0.68], [-h + 0.1, floor + 0.64], [-h + 0.07, floor + 0.36]], W, body, true);
    side([[0.82, floor + 0.62], [0.12, floor + 1.03], [-0.62, floor + 1.06], [-1.62, floor + 0.7]], W - 0.34, glass, false, 0.1);
    side([[0.1, floor + 1.07], [-0.02, floor + 1.12], [-0.6, floor + 1.14], [-0.72, floor + 1.09]], W - 0.42, body, false, 0.05);
    const box = (w: number, hh: number, d: number, x: number, y: number, z: number, mat: THREE.Material) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, hh, d), mat); m.position.set(x, y, z); this.group.add(m); return m; };
    box(W - 0.1, 0.12, 0.3, 0, floor + 0.05, -h + 0.13, dark); box(W - 0.16, 0.16, 0.2, 0, floor + 0.1, h - 0.1, dark);
    box(W - 0.24, 0.04, 0.28, 0, floor + 0.92, h - 0.22, body); for (const x of [-0.5, 0.5]) box(0.05, 0.2, 0.14, x, floor + 0.81, h - 0.24, dark);
    const head = new THREE.MeshBasicMaterial({ color: 0xf4f8ff });
    for (const x of [-1, 1]) {
      box(0.36, 0.07, 0.1, x * (W / 2 - 0.3), floor + 0.36, -h - 0.0, head); box(0.44, 0.08, 0.06, x * (W / 2 - 0.32), floor + 0.52, h - 0.02, this.brakeLight);
      box(0.2, 0.11, 0.12, x * (W / 2 + 0.06), floor + 0.72, -0.62, body);
    }
    const tyre = new THREE.CylinderGeometry(spec.wheelRadius, spec.wheelRadius, 0.23, 28), hub = new THREE.CylinderGeometry(spec.wheelRadius * 0.68, spec.wheelRadius * 0.68, 0.235, 20), spoke = new THREE.BoxGeometry(0.05, 0.245, spec.wheelRadius * 1.28);
    for (const g of [tyre, hub, spoke]) g.rotateZ(Math.PI / 2);
    for (let i = 0; i < 4; i++) {
      const steer = new THREE.Group(), roll = new THREE.Group(); steer.add(roll); roll.add(new THREE.Mesh(tyre, dark), new THREE.Mesh(hub, dark));
      for (let k = 0; k < 5; k++) { const s = new THREE.Mesh(spoke, rim); s.rotation.x = (k * Math.PI) / 5; roll.add(s); }
      roll.children.forEach(c => (c.castShadow = true)); this.group.add(steer); this.wheels.push(steer);
    }
  }

  update(anchors: { x: number; y: number; z: number }[], compression: number[], steer: number, forward: number, braking: boolean, dt: number) {
    this.spin -= (forward * dt) / this.spec.wheelRadius;
    this.wheels.forEach((w, i) => {
      const a = anchors[i]; w.position.set(a.x * 0.97, a.y - this.spec.travel + compression[i], a.z);
      w.rotation.y = i < 2 ? -steer : 0; w.children[0].rotation.x = this.spin;
    });
    this.brakeLight.color.setHex(braking ? 0xff2338 : 0x5a0a12);
  }
}

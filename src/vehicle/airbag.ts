import * as THREE from 'three';
/** How full an airbag is, 0 to 1. since: seconds after it went off. moving: seconds the car has been under way again since. It stays full
 * while the car stands, starts to sag two seconds after it moves off, and is a limp cloth six seconds later. */
export const fill = (since: number, moving: number) => since < 0 ? 0 : Math.min(1, since / 0.05) * (1 - 0.93 * Math.min(1, Math.max(0, moving - 2) / 6) ** 0.8);

/** The driver's airbag on the wheel and the passenger's on the dashboard: pale cloth cushions that burst out at the first real knock. */
export class Airbags {
  /** Goes on the steering wheel. */ readonly driver: THREE.Group; /** Goes on the dashboard. */ readonly passenger: THREE.Group;
  /** The cloth of each bag, folded away until it goes off. */ private packed: [THREE.Group, THREE.Object3D[]][] = []; private since = -1; private moving = 0;
  constructor() {
    const cloth = new THREE.MeshStandardMaterial({ color: 0xdedbd2, roughness: 0.95, side: THREE.DoubleSide }), seam = new THREE.MeshStandardMaterial({ color: 0xa8a498, roughness: 1 });
    const bag = (w: number, h: number, d: number) => { const g = new THREE.Group(), s = new THREE.SphereGeometry(1, 28, 18), p = s.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), a = Math.atan2(y, x), r = Math.hypot(x, y), pucker = 1 + 0.035 * Math.sin(a * 14) * r ** 3; p.setXYZ(i, x * pucker * w, y * pucker * h, p.getZ(i) * d); } s.computeVertexNormals(); const ring = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.012, 6, 36).scale(w, h, d), seam); ring.position.z = d * 0.77; this.packed.push([g, [new THREE.Mesh(s, cloth), ring]]); return g; };
    this.driver = bag(0.27, 0.25, 0.13); this.passenger = bag(0.33, 0.27, 0.2);
  }
  get out() { return this.since >= 0; }
  /** Sets them off, once. True if they were still packed. */
  fire() { if (this.out) return false; this.since = 0; this.moving = 0; for (const [g, cloth] of this.packed) g.add(...cloth); return true; }
  pack() { this.since = -1; this.driver.clear(); this.passenger.clear(); }
  update(dt: number, speed: number) {
    if (!this.out) return; this.since += dt; if (this.since > 1.2 && (speed > 2.5 || this.moving > 2)) this.moving += dt; const f = fill(this.since, this.moving), limp = 1 - f;
    for (const [b, deep] of [[this.driver, 0.13], [this.passenger, 0.2]] as const) { b.scale.set(0.35 + 0.65 * Math.sqrt(f), Math.max(0.12, 0.25 + 0.75 * f), Math.max(0.12, f)); b.position.z = 0.03 + deep * f * 0.9; b.position.y = -0.17 * limp; }
  }
}

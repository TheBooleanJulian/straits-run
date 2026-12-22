import * as THREE from 'three';
import type { Telemetry } from './car.ts';

const MOST = 3000, STEP = 0.3, WIDE = 0.1;
/** Rubber left on the road. A fixed number of short strips; the oldest are reused. */
export class Skids {
  readonly mesh: THREE.Mesh;
  private pos: THREE.BufferAttribute; private dark: THREE.BufferAttribute; private next = 0;
  private last: ({ x: number; y: number; z: number; l: number[]; r: number[]; a: number } | null)[] = [null, null, null, null];
  constructor() {
    const g = new THREE.BufferGeometry(), idx = new Uint32Array(MOST * 6);
    for (let i = 0; i < MOST; i++) idx.set([0, 1, 2, 1, 3, 2].map(k => i * 4 + k), i * 6);
    this.pos = new THREE.BufferAttribute(new Float32Array(MOST * 12), 3).setUsage(THREE.DynamicDrawUsage); this.dark = new THREE.BufferAttribute(new Float32Array(MOST * 4), 1).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', this.pos); g.setAttribute('dark', this.dark); g.setIndex(new THREE.BufferAttribute(idx, 1));
    const m = new THREE.MeshBasicMaterial({ color: 0x070707, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
    m.onBeforeCompile = sh => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float dark; varying float vDark;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvDark = dark;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vDark;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.a *= vDark;');
    };
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 1;
  }
  /** Ends every mark, for when the car is moved. */
  lift() { this.last.fill(null); }
  update(t: Telemetry) {
    t.skid.forEach((s, i) => {
      const c = t.contacts[i], was = this.last[i], a = Math.min(0.72, s * 0.85); if (s < 0.08 || !c) { this.last[i] = null; return; }
      const y = c.y + 0.012; if (!was) { this.last[i] = { x: c.x, y, z: c.z, l: [], r: [], a: 0 }; return; }
      const dx = c.x - was.x, dz = c.z - was.z, d = Math.hypot(dx, dz); if (d < STEP) return; if (d > 4) { this.last[i] = null; return; }
      const nx = (-dz / d) * WIDE, nz = (dx / d) * WIDE, l = [c.x - nx, y, c.z - nz], r = [c.x + nx, y, c.z + nz], l0 = was.l.length ? was.l : [was.x - nx, was.y, was.z - nz], r0 = was.r.length ? was.r : [was.x + nx, was.y, was.z + nz], k = this.next;
      (this.pos.array as Float32Array).set([...l0, ...r0, ...l, ...r], k * 12); (this.dark.array as Float32Array).set([was.a, was.a, a, a], k * 4);
      this.pos.addUpdateRange(k * 12, 12); this.dark.addUpdateRange(k * 4, 4); this.pos.needsUpdate = this.dark.needsUpdate = true;
      this.next = (k + 1) % MOST; this.last[i] = { x: c.x, y, z: c.z, l, r, a };
    });
  }
  /** Call after drawing, so the next frame uploads only its own marks. */
  drawn() { this.pos.clearUpdateRanges(); this.dark.clearUpdateRanges(); }
}

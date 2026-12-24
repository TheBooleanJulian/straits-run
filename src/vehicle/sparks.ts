// Sparks: short bright streaks where metal meets something hard. One pool of line segments drawn in one call, each a streak along its own
// velocity that cools from white through orange to dull red, falls, and bounces once off the road.
import * as THREE from 'three';
type V = { x: number; y: number; z: number };
const N = 260;

export class Sparks {
  readonly lines = new THREE.Group(); private geo = new THREE.BufferGeometry(); private next = 0; private carry = 0;
  private at = new Float32Array(N * 3); private vel = new Float32Array(N * 3); private age = new Float32Array(N).fill(9); private life = new Float32Array(N).fill(1); private floor = new Float32Array(N);
  private pos = new Float32Array(N * 6); private col = new Float32Array(N * 6);
  constructor() {
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage)); this.geo.setAttribute('color', new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage));
    const look = { vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false };
    // A line is only ever a pixel wide, so each streak also carries a round grain at its head and tail that has a real size.
    const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d'); if (g) { const r = g.createRadialGradient(16, 16, 0, 16, 16, 16); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.35, 'rgba(255,255,255,.7)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 32, 32); }
    for (const o of [new THREE.LineSegments(this.geo, new THREE.LineBasicMaterial(look)), new THREE.Points(this.geo, new THREE.PointsMaterial({ ...look, map: new THREE.CanvasTexture(c), size: 0.075, sizeAttenuation: true }))]) { o.frustumCulled = false; o.renderOrder = 4; this.lines.add(o); } this.lines.visible = false;
  }
  /** count sparks from a point. along: the velocity they are thrown with, before each goes its own way; spread: how far they scatter, in m/s. floor: the road's height there. */
  burst(p: V, along: V, count: number, spread: number, floor = p.y - 0.5) {
    for (let n = 0; n < count; n++) { const k = this.next, j = k * 3; this.next = (k + 1) % N; const r = () => (Math.random() - 0.5) * 2 * spread;
      this.at[j] = p.x; this.at[j + 1] = p.y; this.at[j + 2] = p.z; this.vel[j] = along.x + r(); this.vel[j + 1] = along.y + Math.abs(r()) * 0.7; this.vel[j + 2] = along.z + r(); this.age[k] = 0; this.life[k] = 0.18 + Math.random() ** 2 * 0.75; this.floor[k] = floor + 0.02; }
  }
  /** A steady stream while something scrapes: rate sparks a second. */
  stream(dt: number, p: V, along: V, rate: number, floor?: number) { this.carry += dt * rate; const n = Math.floor(this.carry); this.carry -= n; if (n) this.burst(p, along, Math.min(n, 24), 1.4 + Math.hypot(along.x, along.z) * 0.12, floor); }
  update(dt: number) {
    let live = 0; for (let k = 0; k < N; k++) { const j = k * 3, i = k * 6; if ((this.age[k] += dt) >= this.life[k]) { if (this.col[i] || this.pos[i + 1]) { this.col.fill(0, i, i + 6); this.pos.fill(0, i, i + 6); } continue; } live++;
      this.vel[j + 1] -= 9.8 * dt; const slow = Math.exp(-1.2 * dt); this.vel[j] *= slow; this.vel[j + 2] *= slow;
      for (let a = 0; a < 3; a++) this.at[j + a] += this.vel[j + a] * dt; if (this.at[j + 1] < this.floor[k]) { this.at[j + 1] = this.floor[k]; this.vel[j + 1] = Math.abs(this.vel[j + 1]) * 0.35; }
      const t = 1 - this.age[k] / this.life[k], len = 0.022; for (let a = 0; a < 3; a++) { this.pos[i + a] = this.at[j + a]; this.pos[i + 3 + a] = this.at[j + a] - this.vel[j + a] * len; }
      this.col[i] = 3.2 * t; this.col[i + 1] = 2.3 * t * t; this.col[i + 2] = 1.2 * t ** 4; this.col[i + 3] = 1.1 * t; this.col[i + 4] = 0.35 * t * t; this.col[i + 5] = 0; }
    this.lines.visible = live > 0; for (const n of ['position', 'color']) this.geo.attributes[n].needsUpdate = true; this.live = live;
  }
  live = 0;
  clear() { this.age.fill(9); this.carry = 0; }
}

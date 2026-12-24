import * as THREE from 'three';
import { WATER } from '../core/drops.ts';
import { SWEEP, wiperAngle, type Rain } from '../core/weather.ts';

/** The two wipers: how far right of the middle each one turns, and how long it is, in metres. This is a right-hand-drive car: they rest pointing left and sweep up to the right. */
const ARMS = [{ x: 0.46, long: 0.66 }, { x: -0.16, long: 0.5 }] as const, FOOT = 0.035;

/** The rain on the windscreen, seen from the driver's seat, and the wipers that clear it. at(x, up): the point on the glass x metres right of the middle
 * and up metres from its foot, and wide(up): half its width there. */
export class Wipers {
  readonly group = new THREE.Group(); private glass: THREE.Mesh; private arms: THREE.Group[] = []; private clock = 0;
  private u = { amount: { value: 0 }, flow: { value: 0 }, time: { value: 0 }, light: { value: 1 }, cycle: { value: new THREE.Vector3() } };
  constructor(at: (x: number, up: number) => THREE.Vector3, tall: number, wide: (up: number) => number) {
    const nx = 20, ny = 12, pos: number[] = [], uv: number[] = [], idx: number[] = []; for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const up = (tall * j) / ny, x = wide(up) * ((2 * i) / nx - 1), p = at(x, up); pos.push(p.x, p.y, p.z); uv.push(x, up); }
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + nx + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
    // For each spot on the glass, how long ago a blade passed: that decides how much rain has gathered there again.
    const wiped = ARMS.map(a => `{ vec2 o = vUv - vec2(${a.x.toFixed(3)}, ${FOOT.toFixed(3)}); float r = length(o), q = atan(o.y, -o.x) / ${SWEEP.toFixed(3)}; if (r > ${(a.long * 0.12).toFixed(3)} && r < ${a.long.toFixed(3)} && q > 0.0 && q < 1.0) { float c = acos(1.0 - 2.0 * q) / 6.28318 * cycle.y, b = cycle.y - c; ago = min(ago, cycle.x >= b ? cycle.x - b : cycle.x >= c ? cycle.x - c : cycle.x + cycle.z - b); } }`).join('\n');
    this.glass = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec2 vUv; uniform float amount, flow, time, light; uniform vec3 cycle; ${WATER}
void main() {
  float ago = 60.0; if (cycle.y > 0.0) { ${wiped} }
  float back = clamp(ago * (0.25 + amount * 1.5), 0.0, 1.0), much = amount * back; vec2 p = vUv * 2.1;
  // The wind pushes the runs up the glass once the car is moving; standing still they come down.
  vec3 a = beads(p, 26.0, time * 0.6, much * 0.85 * (1.0 - 0.75 * flow)), b = beads(p + 4.1, 52.0, time, much * 0.9 * (1.0 - 0.45 * flow)), c = runs(vec2(p.x * (flow > 0.3 ? 1.0 - 0.16 * flow * p.y : 1.0), flow > 0.3 ? p.y : -p.y), vec2(17.0 + 9.0 * flow, 1.9 - 0.9 * flow), 0.0, time * (0.5 + abs(flow - 0.3) * 7.0), much * (0.6 + 0.35 * flow));
  vec2 n = a.xy + b.xy * 0.7 + vec2(c.x, flow > 0.3 ? c.y : -c.y); float m = clamp(max(a.z, max(b.z * 0.85, c.z)), 0.0, 1.0), rim = smoothstep(0.3, 1.0, length(n)), lit = clamp(0.5 - n.y * 0.55, 0.0, 1.0);
  float smear = (1.0 - back) * step(ago, 50.0) * 0.05 * amount;
  gl_FragColor = vec4(mix(vec3(0.05, 0.06, 0.08), vec3(0.8, 0.86, 0.92), lit) * light, m * (0.16 + 0.42 * rim) + smear);
  #include <colorspace_fragment>
}` })); this.glass.renderOrder = 6; this.glass.visible = false; this.group.add(this.glass);
    const black = new THREE.MeshStandardMaterial({ color: 0x0b0c0e, roughness: 0.55 });
    for (const a of ARMS) {
      const foot = at(a.x, FOOT), up = at(a.x, FOOT + 0.3).sub(foot).normalize(), left = at(a.x - 0.2, FOOT).sub(at(a.x + 0.05, FOOT)).normalize(), out = new THREE.Vector3().crossVectors(up, left).normalize(); if (out.y < 0) out.negate(); const across = new THREE.Vector3().crossVectors(out, left).normalize(); if (across.y < 0) across.negate();
      // The arm turns in the plane of the glass: x runs along it at rest, y up the glass, z out of it.
      const seat = new THREE.Group(), arm = new THREE.Group(); seat.position.copy(foot).addScaledVector(out, 0.022); seat.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(left, across, new THREE.Vector3().crossVectors(left, across)));
      const bar = (w: number, h: number, d: number, x: number, y: number, z: number) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), black); m.position.set(x, y, z); arm.add(m); };
      const z = Math.sign(out.dot(new THREE.Vector3().crossVectors(left, across))) || 1; bar(a.long * 0.62, 0.016, 0.01, a.long * 0.31, 0, 0.012 * z); bar(a.long * 0.88, 0.011, 0.016, a.long * 0.56, 0, -0.006 * z); bar(0.035, 0.035, 0.03, 0, 0, 0); seat.add(arm); this.group.add(seat); this.arms.push(arm);
    }
  }
  /** Returns true as the blades turn at either end, for the sound. inside: seen from the driver's seat, where the drops show. */
  update(dt: number, w: Rain, open: number, speed: number, inside: boolean, light: number): boolean {
    const cycle = w.sweep + w.rest, was = this.clock; this.clock = w.sweep ? (this.clock + dt) % cycle : this.clock > 0 && this.clock < 1.2 ? Math.min(1.2, this.clock + dt) : 0; const angle = w.sweep ? wiperAngle(w, this.clock) : 0; for (const a of this.arms) a.rotation.z = angle * (a.parent!.matrix.determinant() < 0 ? -1 : 1);
    const u = this.u, goal = w.rain ? (0.3 + 0.7 * w.rain) * open : 0; u.amount.value += (goal - u.amount.value) * (1 - Math.exp(-dt * 0.9)); u.flow.value = Math.min(1, speed / 34); u.time.value = (u.time.value + dt * (0.6 + w.rain * 0.8)) % 1000; u.light.value = light; u.cycle.value.set(this.clock, w.sweep, cycle); this.glass.visible = inside && u.amount.value > 0.01;
    return !!w.sweep && ((was < w.sweep / 2 && this.clock >= w.sweep / 2) || (was > this.clock && w.rest === 0) || (w.rest > 0 && was < w.sweep && this.clock >= w.sweep));
  }
}

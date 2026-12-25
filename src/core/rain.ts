import * as THREE from 'three';
import type { Rain } from './weather.ts';
import { puffMaterial } from '../vehicle/smoke.ts';

const BOX = new THREE.Vector3(30, 16, 30), MOST = 7000;
/** Falling rain, or snow: thin streaks, or round flakes that sway, in a box that goes with the camera, wrapping round so it never runs out. They lean with the wind and the car's speed. */
export class Rainfall {
  readonly mesh: THREE.Mesh; private mat: THREE.ShaderMaterial; private geo = new THREE.InstancedBufferGeometry(); private drift = new THREE.Vector3(); private was = new THREE.Vector3();
  constructor() {
    const g = this.geo, seed = new Float32Array(MOST * 4); for (let i = 0; i < seed.length; i++) seed[i] = Math.random();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('seed', new THREE.InstancedBufferAttribute(seed, 4)); g.instanceCount = 0;
    this.mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { box: { value: BOX }, shift: { value: new THREE.Vector3() }, vel: { value: new THREE.Vector3() }, tone: { value: new THREE.Color() }, strength: { value: 1 }, flake: { value: 0 }, clock: { value: 0 } },
      vertexShader: `attribute vec4 seed; uniform vec3 box, shift, vel; uniform float strength, flake, clock; varying float vA; varying vec2 vX;
void main() {
  vec3 p = mod(seed.xyz * box + shift, box) - box * 0.5, dir = vel * (0.85 + 0.3 * seed.w); float streak = min(length(dir) * 0.022, 1.5); vec3 along = normalize(dir), side = normalize(cross(along, p) + vec3(1e-4, 0.0, 0.0));
  float far = length(p); if (flake > 0.5) { p += 0.35 * vec3(sin(clock * (0.8 + seed.w) + seed.x * 40.0), 0.0, cos(clock * (0.7 + seed.w) + seed.z * 40.0)); float size = 0.016 + 0.022 * seed.w + far * 0.0016; p += (vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]) * position.x + vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]) * (position.y * 2.0 - 1.0)) * size + along * (position.y - 0.5) * streak * 0.35; } else p += along * position.y * streak + side * position.x * (0.0035 + far * 0.0005);
  vA = strength * smoothstep(1.4, 3.2, far) * smoothstep(15.0, 9.0, far) * (0.5 + 0.5 * seed.w); vX = flake > 0.5 ? vec2(position.x, position.y * 2.0 - 1.0) : vec2(position.x, 0.0); gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * p, 1.0);
}`, fragmentShader: 'uniform vec3 tone; varying float vA; varying vec2 vX; void main() { gl_FragColor = vec4(tone, vA * max(0.0, 1.0 - dot(vX, vX))); }' });
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5; this.mesh.visible = false;
  }
  /** share: how much of the full number of streaks this graphics setting draws. light: how lit the scene is. */
  update(dt: number, w: Rain, open: number, eye: THREE.Vector3, share: number, light: number) {
    const n = Math.round(MOST * share * Math.max(w.rain ** 1.2, w.snow) * open), snow = w.snow > 0; this.mesh.visible = n > 0; if (!n) { this.was.copy(eye); return; }
    this.geo.instanceCount = n; const u = this.mat.uniforms, fall = snow ? -1.5 : -(5.5 + 4 * w.rain), move = this.was.sub(eye).negate(), v = u.vel.value as THREE.Vector3, step = Math.max(dt, 1e-3);
    if (move.length() > 20) move.set(0, 0, 0); // the camera has jumped
    v.lerp(new THREE.Vector3(w.gale - move.x / step, fall - move.y / step, w.gale * 0.4 - move.z / step), dt > 0 ? 0.35 : 0); this.was.copy(eye);
    this.drift.x += w.gale * dt; this.drift.y += fall * dt; this.drift.z += w.gale * 0.4 * dt; for (const k of ['x', 'y', 'z'] as const) { this.drift[k] %= BOX[k] * 64; let s = (this.drift[k] - eye[k]) % BOX[k]; if (s < 0) s += BOX[k]; (u.shift.value as THREE.Vector3)[k] = s; }
    u.flake.value = snow ? 1 : 0; u.clock.value = (u.clock.value + dt) % 1000; u.strength.value = snow ? 0.9 : 0.16 + 0.2 * w.rain; (u.tone.value as THREE.Color).setRGB(snow ? 0.95 : 0.78, snow ? 0.97 : 0.83, snow ? 1 : 0.88).multiplyScalar(0.25 + 0.75 * light);
  }
}

const PUFFS = 420;
/** Spray thrown up behind wheels on a wet road: thin by the car, a wall of it behind a lorry. */
export class Spray {
  readonly points: THREE.Points; private mat = puffMaterial(); private geo = new THREE.BufferGeometry(); private next = 0;
  private a = { position: new Float32Array(PUFFS * 3), size: new Float32Array(PUFFS), alpha: new Float32Array(PUFFS), shade: new Float32Array(PUFFS).fill(0.86) }; private vel = new Float32Array(PUFFS * 3); private age = new Float32Array(PUFFS).fill(9); private big = new Float32Array(PUFFS);
  constructor() { for (const k of ['position', 'size', 'alpha', 'shade'] as const) this.geo.setAttribute(k, new THREE.BufferAttribute(this.a[k], k === 'position' ? 3 : 1)); this.points = new THREE.Points(this.geo, this.mat); this.points.frustumCulled = false; this.points.renderOrder = 3; }
  update(dt: number, wet: number, from: { x: number; y: number; z: number; vx: number; vz: number; length: number; width: number; heavy: boolean }[], scale: number, light: number) {
    this.points.visible = wet > 0; if (!wet) return; this.mat.uniforms.scale.value = scale; this.mat.uniforms.light.value = light; const p = this.a.position;
    for (const c of from) { const v = Math.hypot(c.vx, c.vz); if (v < 9) continue; const fx = c.vx / v, fz = c.vz / v, rate = wet * Math.min(1.4, (v - 7) / 20) * (c.heavy ? 34 : 17) * dt; let n = Math.floor(rate) + (Math.random() < rate % 1 ? 1 : 0);
      while (n-- > 0) { const k = this.next, j = k * 3, side = (Math.random() < 0.5 ? -1 : 1) * c.width * 0.42; this.next = (this.next + 1) % PUFFS; const back = c.length / 2 - 0.5 - Math.random() * 0.8;
        p[j] = c.x - fx * back - fz * side; p[j + 1] = c.y + 0.25; p[j + 2] = c.z - fz * back + fx * side; this.vel[j] = c.vx * 0.55 + (Math.random() - 0.5); this.vel[j + 1] = 0.7 + Math.random() * 1.1; this.vel[j + 2] = c.vz * 0.55 + (Math.random() - 0.5); this.age[k] = 0; this.big[k] = c.heavy ? 1.7 : 1; } }
    const drag = Math.exp(-2.4 * dt); for (let k = 0; k < PUFFS; k++) { const t = (this.age[k] += dt) / 1.1, j = k * 3; if (t >= 1) { this.a.alpha[k] = 0; continue; } this.vel[j] *= drag; this.vel[j + 2] *= drag; this.vel[j + 1] -= 1.1 * dt; p[j] += this.vel[j] * dt; p[j + 1] = Math.max(p[j + 1] + this.vel[j + 1] * dt, 0); p[j + 2] += this.vel[j + 2] * dt;
      this.a.size[k] = (0.35 + 1.9 * Math.sqrt(t)) * this.big[k]; this.a.alpha[k] = Math.min(1, t / 0.08) * (1 - t) ** 1.5 * (0.07 + 0.09 * wet) * this.big[k]; }
    for (const n of ['position', 'size', 'alpha']) (this.geo.attributes[n] as THREE.BufferAttribute).needsUpdate = true;
  }
}

const DROPS = 1500;
/** Water thrown up by a wheel going through a puddle: a sheet that leaves sideways and forwards, arcs over and falls back. */
export class Splash {
  readonly points: THREE.Points; private mat = puffMaterial(); private geo = new THREE.BufferGeometry(); private next = 0; private live = 0;
  private a = { position: new Float32Array(DROPS * 3), size: new Float32Array(DROPS), alpha: new Float32Array(DROPS), shade: new Float32Array(DROPS).fill(0.92) }; private vel = new Float32Array(DROPS * 3); private age = new Float32Array(DROPS).fill(9); private floor = new Float32Array(DROPS); private mist = new Uint8Array(DROPS);
  constructor() { for (const k of ['position', 'size', 'alpha', 'shade'] as const) this.geo.setAttribute(k, new THREE.BufferAttribute(this.a[k], k === 'position' ? 3 : 1)); this.points = new THREE.Points(this.geo, this.mat); this.points.frustumCulled = false; this.points.renderOrder = 4; this.points.visible = false; }
  /** One wheel in the water at (x, y, z) for dt seconds. vx, vz: how the vehicle moves. side: -1 for a wheel on its left, 1 on its right. depth: 0 to 1. big: 1 for a car, more for a lorry. */
  throw(dt: number, x: number, y: number, z: number, vx: number, vz: number, side: number, depth: number, big: number) {
    const v = Math.hypot(vx, vz); if (v < 3 || depth < 0.15) return; const fx = vx / v, fz = vz / v, push = Math.min(1, v / 24), rate = dt * depth * (110 + 620 * push) * big; let n = Math.floor(rate) + (Math.random() < rate % 1 ? 1 : 0);
    while (n-- > 0) { const k = this.next, j = k * 3, p = this.a.position; this.next = (this.next + 1) % DROPS; const lag = Math.random() * dt, out = (1.2 + 5.5 * push * (0.4 + 0.6 * Math.random())) * side * (Math.random() < 0.88 ? 1 : -0.4), on = v * (0.25 + 0.35 * Math.random());
      p[j] = x - vx * lag - fz * side * 0.12; p[j + 1] = y + 0.04; p[j + 2] = z - vz * lag + fx * side * 0.12; this.vel[j] = -fz * out + fx * on; this.vel[j + 1] = (0.8 + 3.6 * push * Math.random()) * Math.sqrt(big); this.vel[j + 2] = fx * out + fz * on; this.age[k] = 0; this.floor[k] = y; this.mist[k] = Math.random() < 0.5 ? 1 : 0; }
    this.live = 1.2; this.points.visible = true;
  }
  update(dt: number, scale: number, light: number) {
    if (this.live <= 0) { this.points.visible = false; return; } this.live -= dt; this.mat.uniforms.scale.value = scale; this.mat.uniforms.light.value = light; const p = this.a.position;
    for (let k = 0; k < DROPS; k++) { const t = (this.age[k] += dt) / (this.mist[k] ? 1 : 0.85), j = k * 3; if (t >= 1 || (p[j + 1] <= this.floor[k] && this.vel[j + 1] < 0)) { this.age[k] = 9; this.a.alpha[k] = 0; continue; } const drag = Math.exp(-(this.mist[k] ? 2.6 : 0.7) * dt); this.vel[j] *= drag; this.vel[j + 2] *= drag; this.vel[j + 1] -= (this.mist[k] ? 3 : 9.8) * dt; for (let q = 0; q < 3; q++) p[j + q] += this.vel[j + q] * dt;
      this.a.size[k] = this.mist[k] ? 0.35 + 1.5 * t : 0.07 + 0.13 * t; this.a.alpha[k] = (1 - t) * (this.mist[k] ? 0.3 : 0.6); }
    for (const n of ['position', 'size', 'alpha']) (this.geo.attributes[n] as THREE.BufferAttribute).needsUpdate = true;
  }
}

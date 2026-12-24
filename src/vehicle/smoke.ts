// Steam and smoke from a damaged engine bay: soft puffs that leave the bonnet's shut line, rise, spread and fade. White steam while only
// the radiator is hurt, turning grey and then dark as the engine itself gives way. One small pool of points, so it costs next to nothing.
import * as THREE from 'three';

const N = 180;

/** Soft round puffs, sized in metres. Shared with the spray behind wheels on a wet road. */
export function puffMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { scale: { value: 600 }, light: { value: 1 }, thin: { value: 1 } },
      vertexShader: `attribute float size; attribute float alpha; attribute float shade; uniform float scale; uniform float thin; varying float vA; varying float vS;
        void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = alpha > 0.0 ? size * scale / max(0.5, -mv.z) : 0.0; vA = alpha * thin * smoothstep(0.6, 3.2, -mv.z); vS = shade; }`,
      fragmentShader: `uniform float light; varying float vA; varying float vS;
        void main() { vec2 p = gl_PointCoord - 0.5; float r = length(p); if (r > 0.5) discard; float soft = smoothstep(0.5, 0.05, r) * (0.8 + 0.2 * sin(p.x * 17.0 + p.y * 11.0));
          gl_FragColor = vec4(vec3(vS) * light, vA * soft); }`,
    });
}

export class Smoke {
  readonly points: THREE.Points;
  private pos = new Float32Array(N * 3); private vel = new Float32Array(N * 3); private age = new Float32Array(N).fill(1e9); private life = new Float32Array(N).fill(1);
  private size = new Float32Array(N); private alpha = new Float32Array(N); private shade = new Float32Array(N); private grow = new Float32Array(N);
  private next = 0; private carry = 0; private geo = new THREE.BufferGeometry(); private mat: THREE.ShaderMaterial;
  constructor() {
    const g = this.geo; g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('size', new THREE.BufferAttribute(this.size, 1)); g.setAttribute('alpha', new THREE.BufferAttribute(this.alpha, 1)); g.setAttribute('shade', new THREE.BufferAttribute(this.shade, 1));
    this.mat = puffMaterial();
    this.points = new THREE.Points(g, this.mat); this.points.frustumCulled = false; this.points.renderOrder = 2;
  }
  /**
   * amount: 0 (none) to 1 (dark smoke, still thin enough to see through). from: where it leaves the car, in the world. drift: the car's velocity; puffs keep a little
   * of it and are left behind. scale: the camera's pixels per metre at one metre away. light: how lit the scene is (dimmer at night).
   * thin: below 1 from inside the car, so the road can still be seen through it.
   */
  update(dt: number, amount: number, from: THREE.Vector3, drift: { x: number; z: number }, scale: number, light = 1, revs = 0, thin = 1) {
    this.mat.uniforms.thin.value = thin;
    this.mat.uniforms.scale.value = scale; this.mat.uniforms.light.value = light;
    if (amount > 0) {
      this.carry += dt * (6 + 20 * amount) * (0.7 + 0.6 * revs);
      while (this.carry >= 1) {
        this.carry -= 1; const k = this.next, j = k * 3; this.next = (this.next + 1) % N;
        this.pos[j] = from.x + (Math.random() - 0.5) * 0.6; this.pos[j + 1] = from.y; this.pos[j + 2] = from.z + (Math.random() - 0.5) * 0.6;
        this.vel[j] = drift.x * 0.35 + (Math.random() - 0.5) * 0.5; this.vel[j + 1] = 0.8 + Math.random() * 0.6; this.vel[j + 2] = drift.z * 0.35 + (Math.random() - 0.5) * 0.5;
        this.age[k] = 0; this.life[k] = 1.1 + amount * 0.7 + Math.random() * 0.5; this.grow[k] = 1.1 + amount * 1.1;
        this.shade[k] = amount < 0.45 ? 0.9 + Math.random() * 0.06 : Math.max(0.3, 0.9 - (amount - 0.45) * 1.1) + Math.random() * 0.05;
      }
    }
    const drag = Math.exp(-1.6 * dt);
    for (let k = 0; k < N; k++) {
      const a = (this.age[k] += dt), t = a / this.life[k], j = k * 3; if (t >= 1) { this.alpha[k] = 0; continue; }
      this.vel[j] *= drag; this.vel[j + 2] *= drag; this.vel[j + 1] = this.vel[j + 1] * drag + 0.9 * dt;
      this.pos[j] += this.vel[j] * dt; this.pos[j + 1] += this.vel[j + 1] * dt; this.pos[j + 2] += this.vel[j + 2] * dt;
      this.size[k] = 0.35 + this.grow[k] * Math.sqrt(t); this.alpha[k] = Math.min(1, a / 0.12) * (1 - t) ** 1.8 * (this.shade[k] > 0.8 ? 0.13 : 0.2);
    }
    for (const n of ['position', 'size', 'alpha', 'shade']) (this.geo.attributes[n] as THREE.BufferAttribute).needsUpdate = true;
  }
  clear() { this.age.fill(1e9); this.alpha.fill(0); (this.geo.attributes.alpha as THREE.BufferAttribute).needsUpdate = true; }
  /** How many puffs are in the air: for tests. */
  get live() { let n = 0; for (let k = 0; k < N; k++) if (this.alpha[k] > 0) n++; return n; }
}

// Water on glass, drawn in a shader: beads that grow, and runs that slide. On the camera's lens the runs go down while the car is slow; with speed the air drives
// them out from the middle of the picture and tears the beads away. Used by the finishing passes (which bend the picture through each drop)
// and, without them, as a light overlay. The windscreen has its own version of it (vehicle/wipers.ts), cleared by the wipers.
import * as THREE from 'three';

/** water(p, amount, flow, t): p is the picture in units of its height, from the middle. Returns the way each drop bends the view (xy) and how much drop there is (z). */
export const WATER = `
vec3 rnd3(vec2 p) { vec3 a = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); a += dot(a, a.yxz + 33.33); return fract((a.xxy + a.yzz) * a.zyx); }
vec3 beads(vec2 p, float n, float t, float amount) {
  vec2 g = p * n, c = floor(g), f = fract(g) - 0.5; vec3 r = rnd3(c + n); float life = fract(t * (0.09 + 0.09 * r.x) + r.y);
  vec2 o = f - (r.xy - 0.5) * 0.55; float R = (0.09 + 0.19 * r.x * r.x) * smoothstep(0.0, 0.06, life) * smoothstep(1.0, 0.7, life) + 1e-4, d = length(o * vec2(1.0, 0.88));
  float m = step(r.z, amount) * smoothstep(R, R * 0.7, d); return vec3(o / R * m, m);
}
// Runs: q.y grows the way the water moves. Each column has a drop that lets go and slides, leaving a thinning trail.
vec3 runs(vec2 q, vec2 n, float wrap, float t, float amount) {
  float col = floor(q.x * n.x), id = wrap > 0.0 ? mod(col, wrap) : col; vec3 r = rnd3(vec2(id, 7.3)); float y = q.y * n.y - t * (0.5 + 0.8 * r.x) + r.y * 9.0, row = floor(y); vec3 s = rnd3(vec2(id, row));
  vec2 f = vec2(fract(q.x * n.x) - 0.5, fract(y)); float sway = (s.x - 0.5) * 0.5 + 0.09 * sin(y * 5.0 + s.y * 6.0), x = f.x - sway, on = step(s.z, amount), head = 0.8;
  vec2 o = vec2(x, (f.y - head) * n.x / n.y); float R = 0.13 + 0.1 * s.y, d = length(o), m = on * smoothstep(R, R * 0.65, d);
  float w = R * 0.55 * smoothstep(0.02, head, f.y), tail = on * step(f.y, head) * smoothstep(w, w * 0.4, abs(x)) * smoothstep(0.0, 0.5, f.y) * 0.55;
  return vec3(o / R * m + vec2(x / max(w, 1e-3), 0.0) * tail * (1.0 - m), max(m, tail));
}
vec3 water(vec2 p, float amount, float flow, float t) {
  float stay = amount * (1.0 - 0.88 * flow); vec3 a = beads(p, 9.0, t, stay * 0.55), b = beads(p + 3.7, 19.0, t * 1.3, stay * 0.7), d = beads(p + 9.1, 38.0, t * 1.7, amount * 0.55 * (1.0 - 0.8 * flow));
  float slow = 1.0 - smoothstep(0.0, 0.3, flow); vec3 fall = runs(vec2(p.x, -p.y), vec2(8.0, 1.6), 0.0, t, amount * 0.6 * slow);
  // Blown up and away: the same runs in spokes that fan out from below the picture, so the air drives them up the glass and off its edges. Faster means
  // more of them, longer and thinner, and fewer beads left standing.
  vec2 from = p + vec2(0.0, 0.62); float l = length(from) + 0.02, push = smoothstep(0.12, 1.0, flow); vec2 e = from / l; float turn = atan(from.y, from.x) / 6.28318 + 0.5;
  vec3 out0 = runs(vec2(turn, log(l)), vec2(74.0, mix(2.6, 1.0, push)), 74.0, t * (1.2 + 5.5 * push), amount * (0.45 + 0.45 * push) * smoothstep(0.05, 0.3, flow)), out1 = runs(vec2(turn + 0.37, log(l) + 4.0), vec2(131.0, mix(3.4, 1.3, push)), 131.0, t * (1.7 + 7.0 * push), amount * 0.7 * push); out0 = out0.z > out1.z ? out0 : out1;
  vec2 v = a.xy + b.xy * 0.7 + d.xy * 0.45 + vec2(fall.x, -fall.y) + e * out0.y + vec2(-e.y, e.x) * out0.x; return vec3(v, clamp(max(max(a.z, b.z), max(d.z * 0.8, max(fall.z, out0.z))), 0.0, 1.0));
}`;

/** The state of the lens: how much water is on it, and how hard the air blows it about. */
export class Lens {
  readonly uniforms = { lensAmount: { value: 0 }, lensFlow: { value: 0 }, lensTime: { value: 0 }, lensAspect: { value: 1.78 } };
  /** rain: what is falling on it now, 0 under cover. speed in m/s. dry: the camera is inside the car, behind the windscreen. */
  update(dt: number, rain: number, speed: number, aspect: number, dry = false) {
    const u = this.uniforms; if (dry) { u.lensAmount.value = 0; return; } const flow = Math.min(1, Math.max(0, (speed - 4) / 34)), goal = rain ? Math.min(1, 0.25 + rain * 0.85) : 0; u.lensFlow.value += (flow - u.lensFlow.value) * (1 - Math.exp(-dt * 1.6));
    // It wets quickly in heavy rain, and clears sooner the faster the car goes.
    const pace = goal > u.lensAmount.value ? 0.25 + rain * 0.9 : 0.35 + flow * 1.1; u.lensAmount.value += (goal - u.lensAmount.value) * (1 - Math.exp(-dt * pace)); if (!goal && u.lensAmount.value < 0.01) u.lensAmount.value = 0;
    u.lensTime.value = (u.lensTime.value + dt * (0.55 + flow * 0.55 + rain * 0.35)) % 1000; u.lensAspect.value = aspect;
  }
  private scene: THREE.Scene | null = null; private flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  /** For the settings without finishing passes: drops as light and shade over the picture. */
  overlay(r: THREE.WebGLRenderer) {
    if (this.uniforms.lensAmount.value <= 0) return;
    if (!this.scene) { this.scene = new THREE.Scene(); const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: this.uniforms, transparent: true, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: `varying vec2 vUv; uniform float lensAmount, lensFlow, lensTime, lensAspect; ${WATER}
void main() { vec3 w = water((vUv - 0.5) * vec2(lensAspect, 1.0), lensAmount, lensFlow, lensTime); float rim = smoothstep(0.35, 1.0, length(w.xy)), lit = clamp(0.5 - w.y * 0.5, 0.0, 1.0); gl_FragColor = vec4(mix(vec3(0.08, 0.1, 0.12), vec3(0.85, 0.9, 0.95), lit), w.z * (0.10 + 0.30 * rim)); }` })); q.frustumCulled = false; this.scene.add(q); }
    const auto = r.autoClear; r.autoClear = false; r.render(this.scene, this.flat); r.autoClear = auto;
  }
}

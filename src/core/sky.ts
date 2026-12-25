import * as THREE from 'three';
import { SunLight } from 'three/addons/lights/SunLight.js';
import { NOISE } from './noise.ts';
import { RICH, SNOW } from './surface.ts';
import type { Time } from './quality.ts';
import type { Rain } from './weather.ts';

interface Look { sun: [number, number, number]; sunColor: number; sunPower: number; sky: number; bounce: number; fill: number; top: number; low: number; cloud: number; cloudAmount: number; exposure: number; night: number; env: number }
const LOOKS: Record<Time, Look> = {
  day: { sun: [0.5, 0.72, 0.42], sunColor: 0xfff0d6, sunPower: 3.3, sky: 0xcfe2f7, bounce: 0x8a8f78, fill: 1.55, top: 0x2f73b8, low: 0xc3d9e6, cloud: 0xffffff, cloudAmount: 0.55, exposure: 0.95, night: 0, env: 0.9 },
  morning: { sun: [0.86, 0.34, -0.2], sunColor: 0xffdca6, sunPower: 3.3, sky: 0xc6d4ea, bounce: 0x8c8672, fill: 1.4, top: 0x4c83bf, low: 0xe9dcc6, cloud: 0xfff1dd, cloudAmount: 0.45, exposure: 0.95, night: 0, env: 0.85 },
  sunset: { sun: [-0.82, 0.24, 0.3], sunColor: 0xffa261, sunPower: 3.4, sky: 0xb9a9c9, bounce: 0x7a6455, fill: 1.25, top: 0x3b4f8a, low: 0xf2b48c, cloud: 0xffc9a3, cloudAmount: 0.62, exposure: 0.95, night: 0.45, env: 0.8 },
  night: { sun: [0.3, 0.8, -0.4], sunColor: 0x9db4e6, sunPower: 0.28, sky: 0x5a6788, bounce: 0x5a4630, fill: 1.5, top: 0x060a18, low: 0x3a3340, cloud: 0x2c2c3c, cloudAmount: 0.5, exposure: 1.15, night: 1, env: 1.6 },
};
/** What rich lighting changes: at sunset the shade is lit by the blue half of the sky, so it goes cool against the warm sun. */
const RICHER: Partial<Record<Time, Partial<Look>>> = { day: { sunColor: 0xfff8ee }, sunset: { sunColor: 0xffb07a, sky: 0x9db2e0, bounce: 0x6e6a66, top: 0x3f5fa6, low: 0xe3b79c, cloud: 0xf6cdb4, env: 0.95 } };
/** Shared by every material that reacts to the time of day. */
export const LIGHT = { night: { value: 0 }, horizon: { value: new THREE.Color() },
  /** How wet the road is, 0 to 1, how hard it is raining on it, and seconds for the ripples. */
  wet: { value: 0 }, rain: { value: 0 }, snow: SNOW, clock: { value: 0 } };

export class Sky {
  /** Its position is only a direction. Its shadows come in two maps, a sharp one close by and a wide one beyond. */
  readonly sun = new SunLight(0xffffff, 1);
  readonly fill = new THREE.HemisphereLight(0xffffff, 0xffffff, 1);
  readonly fog = new THREE.Fog(0xffffff, 200, 2000);
  readonly from = new THREE.Vector3();
  look: Look = LOOKS.day;
  /** How much of the sun gets here: 1 in the open, 0 in a tunnel. */
  open = 1;
  private dome: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>;
  private scene: THREE.Scene;
  private renderer: THREE.WebGLRenderer;
  private env: THREE.WebGLRenderTarget | null = null;

  constructor(scene: THREE.Scene, renderer: THREE.WebGLRenderer) {
    this.scene = scene; this.renderer = renderer;
    const u = { top: { value: new THREE.Color() }, low: LIGHT.horizon, cloud: { value: new THREE.Color() }, sunDir: { value: new THREE.Vector3() }, sunColor: { value: new THREE.Color() }, amount: { value: 0.5 }, night: LIGHT.night, time: { value: 0 }, bright: { value: 1 }, flash: { value: 0 } };
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), new THREE.ShaderMaterial({
      uniforms: u, side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false,
      vertexShader: 'varying vec3 vDir; void main() { vDir = position; gl_Position = (projectionMatrix * vec4(mat3(modelViewMatrix) * position, 1.0)).xyww; }',
      fragmentShader: `varying vec3 vDir; uniform vec3 top, low, cloud, sunDir, sunColor; uniform float amount, night, time, bright, flash; ${NOISE}
void main() {
  vec3 d = normalize(vDir); float h = max(d.y, 0.0), s = max(dot(d, sunDir), 0.0), show = (1.0 - night * night) * bright;
  vec3 c = mix(low, top, pow(smoothstep(0.0, 0.75, h), 0.55));
  c += sunColor * (pow(s, 6.0) * 0.16 + pow(s, 90.0) * 0.35) * show;
  c += sunColor * smoothstep(0.9994, 0.9998, s) * 8.0 * show;
  vec2 p = d.xz / (h + 0.12) * 1.3 + time * 0.004;
  float n = fbm(p), n2 = fbm(p + sunDir.xz * 0.12), m = smoothstep(1.0 - amount, 1.32 - amount, n + 0.12) * smoothstep(0.015, 0.16, h);
  c = mix(c, cloud * (0.78 + 0.5 * clamp((n - n2) * 3.0 + 0.4, 0.0, 1.0)) + sunColor * pow(s, 8.0) * 0.25 * show, m * 0.88);
  vec2 q = floor(d.xz / (h + 0.3) * 260.0); c += step(0.9985, hash21(q)) * smoothstep(0.6, 1.0, night) * smoothstep(0.1, 0.5, h) * (1.0 - m) * 0.6 * bright;
  c += vec3(0.75, 0.82, 1.0) * flash * (0.35 + 0.65 * n);
  gl_FragColor = vec4(c, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}` }));
    this.dome.frustumCulled = false; this.dome.renderOrder = -10; scene.add(this.dome, this.sun, this.fill); scene.fog = this.fog; scene.background = null;
  }

  /** How bright the last lightning still is, 0 to 1. */
  flash = 0;
  /** The time of day under this weather: cloud closes over, the sun goes, and what light is left turns grey. */
  private under(l: Look, g: number): Look {
    if (!g) return l; const hex = (a: number, b: THREE.Color, k: number) => new THREE.Color(a).lerp(b, k).getHex(), lum = (c: number) => { const q = new THREE.Color(c); return q.r * 0.3 + q.g * 0.6 + q.b * 0.1; };
    const grey = (c: number, dim: number) => new THREE.Color(0.93, 0.98, 1.03).multiplyScalar(lum(c) * dim), day = 1 - l.night;
    return { ...l, sunPower: l.sunPower * (1 - 0.95 * g), sunColor: hex(l.sunColor, grey(l.sunColor, 1), g), top: hex(l.top, grey(l.low, 0.5), g), low: hex(l.low, grey(l.low, 0.72 - 0.12 * g), g), cloud: hex(l.cloud, grey(l.low, 0.5), g), cloudAmount: l.cloudAmount + (1.35 - l.cloudAmount) * g, sky: hex(l.sky, grey(l.sky, 1), g), bounce: hex(l.bounce, grey(l.bounce, 0.8), g), fill: l.fill * (1 + 0.35 * g * day), env: l.env * (1 + 0.5 * g * day) };
  }
  private gloom = 0;
  set(time: Time, weather?: Rain) {
    this.gloom = weather?.gloom ?? 0;
    const l = (this.look = this.under(RICH.on ? { ...LOOKS[time], ...RICHER[time] } : LOOKS[time], this.gloom)), u = this.dome.material.uniforms;
    u.top.value.set(l.top); LIGHT.horizon.value.set(l.low); u.cloud.value.set(l.cloud); u.sunColor.value.set(l.sunColor); u.amount.value = l.cloudAmount; u.bright.value = 1 - this.gloom;
    u.sunDir.value.set(...l.sun).normalize(); LIGHT.night.value = l.night; this.fog.color.set(l.low);
    this.sun.color.set(l.sunColor); this.fill.color.set(l.sky); this.fill.groundColor.set(l.bounce); this.from.set(...l.sun).normalize(); this.renderer.toneMappingExposure = l.exposure * (RICH.on ? 0.92 + 0.08 * l.night : 1);
    // Reflections come from the same sky, so the car matches its surroundings.
    const room = new THREE.Scene(), copy = this.dome.clone(); copy.scale.setScalar(50); room.add(copy);
    const floor = new THREE.Mesh(new THREE.CircleGeometry(48, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(l.bounce).multiplyScalar(0.35 * (1 - l.night * 0.8)) })); floor.position.y = -2; room.add(floor);
    const pm = new THREE.PMREMGenerator(this.renderer); this.env?.dispose(); this.env = pm.fromScene(room, 0.02); this.scene.environment = this.env.texture; this.scene.environmentIntensity = l.env; pm.dispose(); floor.geometry.dispose(); floor.material.dispose();
  }
  /** dim: 1 in the open, lower inside a tunnel. */
  update(dim: number, t: number) {
    this.sun.position.copy(this.from); this.open = Math.max(0, dim * 2.22 - 1.22);
    // In rich lighting the sky itself lights every surface, so the flat fill light nearly goes and the sun is stronger; that gap is what gives shape.
    const day = 1 - this.look.night; this.sun.intensity = this.look.sunPower * (RICH.on ? 1 + 0.75 * day : 1) * this.open;
    this.fill.intensity = Math.max(this.look.fill * (RICH.on ? 0.95 - 0.8 * day * (1 - this.gloom * 0.6) : 1) * dim + this.flash * 2.6 * this.open, dim < 0.99 ? 0.95 * (1 - dim) * (RICH.on ? 4.2 : 1.6) : 0);
    if (RICH.on) this.scene.environmentIntensity = this.look.env * (1 - 0.45 * day * (1 - this.gloom)) * (0.25 + 0.75 * this.open); // no sky to reflect in a tunnel
    this.dome.material.uniforms.time.value = t; this.dome.material.uniforms.flash.value = this.flash; LIGHT.clock.value = t % 1000;
  }
}

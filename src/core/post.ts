import * as THREE from 'three';
import { type Lens, WATER } from './drops.ts';

const QUAD = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
/** Distance from the camera of a depth-buffer value, and the point in view space it stands for. */
const DEPTH = `uniform sampler2D depth; uniform vec2 lens; uniform vec2 clip; varying vec2 vUv;
float far(vec2 u) { float z = texture2D(depth, u).r; return clip.x * clip.y / (clip.y - z * (clip.y - clip.x)); }
vec3 spot(vec2 u) { float d = far(u); return vec3((u * 2.0 - 1.0) * lens * d, -d); }`;
const LEVELS = 5;

/**
 * The finishing passes for High and Ultra: contact shadows where surfaces meet (ambient occlusion, worked out from depth at half size),
 * a glow round very bright things, sunlight scattered in the haze, then tone mapping and a light colour grade. The scene is drawn into a
 * floating-point picture first, so lamps and glints keep how bright they really are.
 */
export class Finish {
  private scene: THREE.WebGLRenderTarget; private ao: THREE.WebGLRenderTarget; private soft: THREE.WebGLRenderTarget; private glow: THREE.WebGLRenderTarget[] = [];
  private flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); private quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); private stage = new THREE.Scene(); private size = new THREE.Vector2();
  private shade: THREE.ShaderMaterial; private blur: THREE.ShaderMaterial; private down: THREE.ShaderMaterial; private up: THREE.ShaderMaterial; private last: THREE.ShaderMaterial;

  constructor(lens: Lens) {
    const hdr = (o: THREE.RenderTargetOptions = {}) => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false, ...o }), pass = (uniforms: Record<string, THREE.IUniform>, fragmentShader: string, o: THREE.ShaderMaterialParameters = {}) => new THREE.ShaderMaterial({ uniforms, vertexShader: QUAD, fragmentShader, depthTest: false, depthWrite: false, toneMapped: false, fog: false, ...o });
    this.scene = hdr({ depthBuffer: true, samples: 4 }); this.scene.depthTexture = new THREE.DepthTexture(4, 4, THREE.FloatType);
    this.ao = hdr({ type: THREE.UnsignedByteType }); this.soft = hdr({ type: THREE.UnsignedByteType }); for (let k = 0; k < LEVELS; k++) this.glow.push(hdr());
    const eye = { depth: { value: this.scene.depthTexture }, lens: { value: new THREE.Vector2() }, clip: { value: new THREE.Vector2() } };
    this.shade = pass({ ...eye, px: { value: new THREE.Vector2() } }, `${DEPTH} uniform vec2 px;
void main() {
  vec3 p = spot(vUv); float d = -p.z; if (d > 160.0) { gl_FragColor = vec4(1.0); return; }
  // The surface's facing, from the nearer neighbour on each side so edges stay clean.
  vec3 l = spot(vUv - vec2(px.x, 0.0)), r = spot(vUv + vec2(px.x, 0.0)), b = spot(vUv - vec2(0.0, px.y)), t = spot(vUv + vec2(0.0, px.y));
  vec3 dx = abs(l.z - p.z) < abs(r.z - p.z) ? p - l : r - p, dy = abs(b.z - p.z) < abs(t.z - p.z) ? p - b : t - p, n = normalize(cross(dx, dy));
  float reach = 1.3, turn = 6.2831 * fract(52.9829 * fract(dot(gl_FragCoord.xy, vec2(0.06711, 0.00584)))), sum = 0.0; vec2 span = min(vec2(reach) / (lens * d) * 0.5, vec2(0.16));
  for (int i = 0; i < 14; i++) {
    float k = (float(i) + 0.5) / 14.0, a = turn + float(i) * 2.39996; vec3 v = spot(vUv + vec2(cos(a), sin(a)) * span * k) - p; float m = length(v);
    sum += max(0.0, dot(v, n) / (m + 1e-4) - 0.09 - d * 0.0012) * smoothstep(reach * 1.6, reach * 0.3, m);
  }
  gl_FragColor = vec4(vec3(mix(clamp(1.0 - sum / 14.0 * 2.6, 0.0, 1.0), 1.0, smoothstep(70.0, 160.0, d))), 1.0);
}`);
    this.blur = pass({ ...eye, map: { value: null }, px: { value: new THREE.Vector2() } }, `${DEPTH} uniform sampler2D map; uniform vec2 px;
void main() { float d = far(vUv), sum = 0.0, all = 0.0; for (int x = -2; x < 2; x++) for (int y = -2; y < 2; y++) { vec2 u = vUv + (vec2(float(x), float(y)) + 0.5) * px; float w = exp(-abs(far(u) - d) / (0.04 * d + 0.05)) + 1e-4; sum += texture2D(map, u).r * w; all += w; } gl_FragColor = vec4(vec3(sum / all), 1.0); }`);
    // The glow: smaller and smaller copies of only the brightest light, then added back up, each softened on the way.
    this.down = pass({ map: { value: null }, px: { value: new THREE.Vector2() }, first: { value: 0 } }, `uniform sampler2D map; uniform vec2 px; uniform float first; varying vec2 vUv;
vec3 at(vec2 o) { vec3 c = min(texture2D(map, vUv + o * px).rgb, vec3(24.0)); if (first > 0.5) { float l = max(c.r, max(c.g, c.b)); c *= smoothstep(1.3, 3.2, l) / (1.0 + l * 0.12); } return c; }
void main() { gl_FragColor = vec4(at(vec2(0.0)) * 0.5 + (at(vec2(-1.0)) + at(vec2(1.0)) + at(vec2(-1.0, 1.0)) + at(vec2(1.0, -1.0))) * 0.125, 1.0); }`);
    this.up = pass({ map: { value: null }, px: { value: new THREE.Vector2() } }, `uniform sampler2D map; uniform vec2 px; varying vec2 vUv; vec3 at(float x, float y) { return texture2D(map, vUv + vec2(x, y) * px).rgb; }
void main() { gl_FragColor = vec4((at(-1.0, -1.0) + at(1.0, -1.0) + at(-1.0, 1.0) + at(1.0, 1.0)) * 0.0625 + (at(-1.0, 0.0) + at(1.0, 0.0) + at(0.0, -1.0) + at(0.0, 1.0)) * 0.125 + at(0.0, 0.0) * 0.25, 1.0); }`, { blending: THREE.AdditiveBlending, transparent: true });
    this.last = pass({ ...eye, map: { value: this.scene.texture }, ao: { value: this.soft.texture }, glow: { value: this.glow[0].texture }, sun: { value: new THREE.Vector3() }, sunColor: { value: new THREE.Color() }, strength: { value: 1 }, ...lens.uniforms }, `${DEPTH} uniform sampler2D map, ao, glow; uniform vec3 sun, sunColor; uniform float strength, lensAmount, lensFlow, lensTime, lensAspect; ${WATER}
void main() {
  // Drops on the lens: each shows a small, upside-down piece of the view, bright above and dark round the rim.
  vec3 w = lensAmount > 0.0 ? water((vUv - 0.5) * vec2(lensAspect, 1.0), lensAmount, lensFlow, lensTime) : vec3(0.0); vec2 at = clamp(vUv - w.xy * vec2(0.045 / lensAspect, 0.045) * w.z, 0.001, 0.999);
  vec3 c = texture2D(map, at).rgb, p = spot(at); float d = length(p), sky = step(clip.y * 0.98, -p.z);
  // Contact shadow. Very bright things (lamps, glints, signs at night) keep their light.
  float a = texture2D(ao, at).r; c *= mix(mix(vec3(a), vec3(1.0), 0.25 * (1.0 - vec3(0.55, 0.75, 1.0))), vec3(1.0), smoothstep(1.2, 3.0, max(c.r, max(c.g, c.b))));
  // Sunlight scattered in the haze between here and there, strongest looking towards the sun.
  float s = max(dot(p / d, sun), 0.0); c += sunColor * (pow(s, 5.0) * 0.10 + pow(s, 40.0) * 0.22) * (1.0 - exp(-d / 900.0)) * (1.0 - sky) * strength;
  c += texture2D(glow, vUv).rgb * 0.22;
  c *= 1.0 - 0.4 * w.z * smoothstep(0.55, 1.0, length(w.xy)); c += w.z * smoothstep(0.35, 0.9, -w.y) * smoothstep(1.0, 0.6, length(w.xy)) * (0.06 + 0.1 * c);
  gl_FragColor = vec4(c, 1.0);
  #include <tonemapping_fragment>
  c = gl_FragColor.rgb; float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = mix(vec3(l), c, 1.06); c = mix(c, c * c * (3.0 - 2.0 * c), 0.22);                       // a touch more colour and contrast
  vec2 q = vUv - 0.5; c *= 1.0 - dot(q, q) * 0.28;                                            // darker corners, as through a lens
  gl_FragColor = vec4(c, 1.0);
  #include <colorspace_fragment>
  gl_FragColor.rgb += (fract(52.9829 * fract(dot(gl_FragCoord.xy, vec2(0.06711, 0.00584)))) - 0.5) / 255.0; // hides bands in smooth skies
}`, { toneMapped: true });
    this.quad.frustumCulled = false; this.stage.add(this.quad);
  }

  private run(r: THREE.WebGLRenderer, m: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget | null) { this.quad.material = m; r.setRenderTarget(to); r.render(this.stage, this.flat); }
  private fit(r: THREE.WebGLRenderer) {
    const { x, y } = r.getDrawingBufferSize(this.size); if (this.scene.width === x && this.scene.height === y) return; const half = (v: number, k: number) => Math.max(1, Math.round(v / 2 ** k));
    this.scene.setSize(x, y); this.ao.setSize(half(x, 1), half(y, 1)); this.soft.setSize(half(x, 1), half(y, 1)); this.glow.forEach((g, k) => g.setSize(half(x, k + 1), half(y, k + 1)));
  }
  /** Draws the scene and finishes it on the screen. sun: the way to the sun in the world; strength: how much sunlight there is (0 at night or in a tunnel). */
  render(r: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera, sun: THREE.Vector3, sunColor: THREE.Color, strength: number) {
    this.fit(r); const auto = r.autoClear, shadows = r.shadowMap.autoUpdate; r.setRenderTarget(this.scene); r.render(scene, camera); r.shadowMap.autoUpdate = false; r.autoClear = false;
    const u = this.last.uniforms, tan = Math.tan((camera.fov * Math.PI) / 360); u.lens.value.set(tan * camera.aspect, tan); u.clip.value.set(camera.near, camera.far); u.sun.value.copy(sun).transformDirection(camera.matrixWorldInverse); u.sunColor.value.copy(sunColor); u.strength.value = strength;
    this.shade.uniforms.px.value.set(1 / this.ao.width, 1 / this.ao.height); this.run(r, this.shade, this.ao); this.blur.uniforms.px.value.set(1 / this.ao.width, 1 / this.ao.height); this.blur.uniforms.map.value = this.ao.texture; this.run(r, this.blur, this.soft);
    this.glow.forEach((g, k) => { const from = k ? this.glow[k - 1] : this.scene; this.down.uniforms.map.value = from.texture; this.down.uniforms.px.value.set(1 / from.width, 1 / from.height); this.down.uniforms.first.value = k ? 0 : 1; this.run(r, this.down, g); });
    for (let k = LEVELS - 1; k > 0; k--) { const from = this.glow[k]; this.up.uniforms.map.value = from.texture; this.up.uniforms.px.value.set(1 / from.width, 1 / from.height); this.run(r, this.up, this.glow[k - 1]); }
    this.run(r, this.last, null); r.autoClear = auto; r.shadowMap.autoUpdate = shadows;
  }
  /** Gives the pictures' memory back, when the graphics setting goes down. */
  free() { for (const t of [this.scene, this.ao, this.soft, ...this.glow]) t.dispose(); }
}

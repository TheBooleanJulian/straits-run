import * as THREE from 'three';
import { NOISE } from '../core/noise.ts';
import { LIGHT } from '../core/sky.ts';
import { matt, RICH_PARS, richer } from '../core/surface.ts';
import { FLAG } from './netfile.ts';
import { ACROSS, COVER, SQUARE } from './mapfile.ts';
import type { Island, Listener, Square } from './island.ts';
import { FLAT, GRASS, type Land } from '../roads/land.ts';
import type { Strip } from '../roads/strip.ts';

const SIZE = 1024, CELL = 512, MOVE = 140; // the cut-out map covers SIZE metres around the player, one texel a metre
/** How far the water lies below its banks, in metres, and the most of its width that the near bank may hide. Without that limit a canal 10 m wide could not be seen at all from the road beside it. */
export const DROP = 0.9, HIDE = 2.4;
const WIDE = 512, SNAP = 64; // the land-cover map: 512 cells of 8 m around the player
/** Grid lines, closer together near the player. All are whole steps of 16 m, so the shape stays still as the mesh moves on in steps of SNAP. */
const LINES = (() => { const l = [0]; for (const [step, to] of [[16, 640], [64, 2560], [256, 7168]]) while (l[l.length - 1] < to) l.push(l[l.length - 1] + step); return [...l.slice(1).reverse().map(v => -v), ...l]; })();

/** The land: grass, woods, sand, paving and water as the map has them, following the lie of the land, with slots cut out wherever an open road dips below it. */
export class Ground implements Listener {
  readonly mesh: THREE.Mesh; private broken = false; private easy = false;
  private g: CanvasRenderingContext2D; private map: THREE.CanvasTexture; private at = new THREE.Vector2(1e9, 1e9); private cells = new Map<string, [Strip, number][]>(); private island: Island | null; private land: Land;
  private near = new THREE.DataTexture(new Uint8Array(WIDE * WIDE).fill(255), WIDE, WIDE, THREE.RedFormat); private nearAt = new THREE.Vector2(1e9, 1e9); private seen = -1; private laid = new THREE.Vector2(1e9, 1e9);
  constructor(strips: Strip[], island: Island | null = null) {
    this.island = island; this.land = island?.ground ?? FLAT; for (const st of strips) this.dig(st);
    const c = document.createElement('canvas'); c.width = c.height = SIZE; this.g = c.getContext('2d')!; this.map = new THREE.CanvasTexture(c); this.map.flipY = false; this.map.generateMipmaps = false; this.map.minFilter = THREE.LinearFilter;
    for (const t of [this.near]) { t.minFilter = t.magFilter = THREE.NearestFilter; t.unpackAlignment = 1; t.needsUpdate = true; }
    const f = island?.far, far = new THREE.DataTexture(f ? f.data : new Uint8Array(1), f?.w ?? 1, f?.h ?? 1, THREE.RedFormat); far.minFilter = far.magFilter = THREE.NearestFilter; far.unpackAlignment = 1; far.needsUpdate = true;
    const m = matt({ color: 0xffffff, polygonOffset: true, polygonOffsetFactor: 2.5, polygonOffsetUnits: 4 }), u = { cuts: { value: this.map }, cutAt: { value: this.at }, coverNear: { value: this.near }, nearAt: { value: this.nearAt }, coverFar: { value: far }, farBox: { value: new THREE.Vector4(f?.x ?? 0, f?.z ?? 0, f?.step ?? 1, 0) }, horizon: LIGHT.horizon, clock: LIGHT.clock, night: LIGHT.night };
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, u);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vLand; varying float landY;').replace('#include <fog_vertex>', '#include <fog_vertex>\nvLand = (modelMatrix * vec4(position, 1.0)).xz; landY = (modelMatrix * vec4(position, 1.0)).y;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec2 vLand; varying float landY; uniform sampler2D cuts, coverNear, coverFar; uniform vec2 cutAt, nearAt; uniform vec4 farBox; uniform vec3 horizon; uniform float clock, night; ${NOISE} ${RICH_PARS}
int coverAt(vec2 p) { int v = 255; ${island ? `ivec2 n = ivec2(floor((p - nearAt) / ${COVER.toFixed(1)})); if (n.x >= 0 && n.y >= 0 && n.x < ${WIDE} && n.y < ${WIDE}) v = int(texelFetch(coverNear, n, 0).r * 255.0 + 0.5); if (v < 200) return v;
  ivec2 q = ivec2(floor((p - farBox.xy) / farBox.z)); if (q.x < 0 || q.y < 0 || q.x >= textureSize(coverFar, 0).x || q.y >= textureSize(coverFar, 0).y) return 1; return int(texelFetch(coverFar, q, 0).r * 255.0 + 0.5);` : 'return v - 255;'} }
// Which kinds of land lie round a spot, and how much of each: the edge between two runs smoothly between the cells. a: grass, water, woods, sand. b: town, works, paving.
// Kept in vectors with plain sums: some phones' graphics chips get arrays, or powers of zero, wrong, and one such pixel is black.
void kind(int k, float w, inout vec4 a, inout vec3 b) { if (k < 4) a += w * vec4(k == 0, k == 1, k == 2, k == 3); else b += w * vec3(k == 4, k == 5, k >= 6); }
void kinds(vec2 p, out vec4 a, out vec3 b) { a = vec4(0.0); b = vec3(0.0);
#ifdef PLAIN
  vec2 wob = vec2(0.0),
#else
  vec2 wob = (vec2(vnoise(p * 0.35), vnoise(p * 0.35 + 31.0)) - 0.5) * 3.0,
#endif
  c = (p + wob) / ${COVER.toFixed(1)} - 0.5, o = floor(c), w = smoothstep(0.0, 1.0, c - o);
  kind(coverAt((o + 0.5) * ${COVER.toFixed(1)}), (1.0 - w.x) * (1.0 - w.y), a, b); kind(coverAt((o + vec2(1.5, 0.5)) * ${COVER.toFixed(1)}), w.x * (1.0 - w.y), a, b);
  kind(coverAt((o + vec2(0.5, 1.5)) * ${COVER.toFixed(1)}), (1.0 - w.x) * w.y, a, b); kind(coverAt((o + 1.5) * ${COVER.toFixed(1)}), w.x * w.y, a, b);
  a *= a * a; a *= a; b *= b * b; b *= b; float sum = dot(a, vec4(1.0)) + dot(b, vec3(1.0)); a /= max(sum, 1e-4); b /= max(sum, 1e-4); }`).replace('#include <color_fragment>', `
{ vec2 u = (vLand - cutAt) / ${SIZE.toFixed(1)} + 0.5; if (u.x > 0.0 && u.y > 0.0 && u.x < 1.0 && u.y < 1.0 && texture2D(cuts, u).r > 0.5) discard; }
float water = 0.0;
#ifdef PLAIN
{ vec4 a; vec3 b; kinds(vLand, a, b); water = step(0.5, a.y); vec3 rest = a.x * vec3(0.135, 0.20, 0.055) + a.y * vec3(0.33, 0.32, 0.30) + a.z * vec3(0.06, 0.10, 0.03) + a.w * vec3(0.52, 0.44, 0.30) + b.x * vec3(0.22, 0.235, 0.16) + b.y * vec3(0.27, 0.21, 0.145) + b.z * vec3(0.17);
  diffuseColor.rgb = mix(rest * (0.9 + 0.2 * vnoise(vLand * 0.07)), vec3(0.03, 0.09, 0.09), water); bare = water; rRough = mix(0.96, 0.2, water); }
#else
{ float big = fbm(vLand * 0.006), mid = fbm(vLand * 0.07), px = fwidth(vLand.x) + fwidth(vLand.y), fine = vnoise(vLand * 5.0), close = 1.0 - smoothstep(0.1, 0.8, px); vec4 pa; vec3 pb; kinds(vLand, pa, pb);
  vec3 g = mix(vec3(0.085, 0.15, 0.035), vec3(0.19, 0.25, 0.075), mid); g = mix(g, vec3(0.27, 0.24, 0.13), smoothstep(0.56, 0.74, big) * 0.6); g *= 0.86 + 0.28 * mix(0.5, fine, close);
  vec3 wood = mix(vec3(0.035, 0.07, 0.018), vec3(0.085, 0.125, 0.04), mid) * (0.8 + 0.4 * vnoise(vLand * 0.4)), sand = vec3(0.52, 0.44, 0.30) * (0.88 + 0.2 * mid), works = mix(vec3(0.30, 0.22, 0.14), vec3(0.24, 0.20, 0.15), mid);
  vec3 paving = vec3(0.27, 0.265, 0.25) * (0.86 + 0.24 * mid) * (0.95 + 0.1 * mix(0.5, fine, close)), paved = vec3(0.17, 0.17, 0.17) * (0.86 + 0.28 * mid), town = mix(g, paving, smoothstep(0.38, 0.5, fbm(vLand * 0.045 + 9.0)));
  vec3 rest = g * pa.x + wood * pa.z + sand * pa.w + town * pb.x + works * pb.y + paved * pb.z; float wet = pa.y; rest /= max(0.001, 1.0 - wet);
  // The water lies DROP metres below the land. Looking down through its edge, the eye meets the water itself, or the bank on the far side: worked out here along the line of sight, so it needs no shapes of its own.
  float dryness = 1.0 - smoothstep(0.42, 0.5, wet), kerb = smoothstep(0.03, 0.12, wet) * (1.0 - min(1.0, pa.w / max(0.001, 1.0 - wet))) * (1.0 - min(1.0, pa.z / max(0.001, 1.0 - wet))); vec3 stone = vec3(0.33, 0.32, 0.30) * (0.85 + 0.3 * mid); rest = mix(rest, stone, kerb * 0.85); vec2 at = vLand;
  if (wet > 0.42) { vec3 eye = vec3(vLand.x, landY, vLand.y) - cameraPosition; vec2 run = eye.xz * (${DROP.toFixed(2)} / max(0.02 * length(eye), -eye.y)); float far = length(run); if (far > ${HIDE.toFixed(1)}) run *= ${HIDE.toFixed(1)} / far; vec4 sa; vec3 sb; kinds(vLand + run, sa, sb); at = vLand + run; float t = 1.0, edge = sa.y;
    if (sa.y < 0.5) { float lo = 0.0, hi = 1.0; for (int k = 0; k < 5; k++) { float m = (lo + hi) * 0.5; kinds(vLand + run * m, sa, sb); if (sa.y < 0.5) hi = m; else lo = m; } t = hi; at = vLand + run * t; kinds(at + normalize(run + 1e-4) * 1.5, sa, sb);
      float dry = max(0.001, 1.0 - sa.y), soft = clamp((sa.z + sa.w) / dry, 0.0, 1.0), rows = vnoise(vec2((at.x + at.y) * 1.6, t * 9.0)); vec3 side = mix(stone * (0.62 + 0.5 * rows), mix(wood * 1.6 + vec3(0.05, 0.035, 0.02), sand * 0.86, clamp(sa.w / max(0.001, sa.z + sa.w), 0.0, 1.0)), soft);
      side *= mix(1.0, 0.42, smoothstep(0.55, 0.8, t)); rest = mix(rest, side, 1.0 - dryness); }
    else { water = 1.0 - dryness; rest = mix(rest, stone, 1.0 - dryness); }
    float shore = water * (1.0 - smoothstep(0.55, 0.98, edge)), calm = fbm(at * 0.012 + clock * 0.004), chop = vnoise(at * vec2(0.9, 0.5) + clock * vec2(0.5, 0.3)) * 0.6 + vnoise(at * 2.3 - clock * vec2(0.3, 0.6)) * 0.4;
    vec3 deep = mix(vec3(0.012, 0.050, 0.055), vec3(0.022, 0.078, 0.078), calm); deep = mix(deep, vec3(0.060, 0.135, 0.115), shore * 0.7); deep *= 1.0 + (chop - 0.5) * 0.7 * (1.0 - smoothstep(0.4, 6.0, px)); deep += vec3(0.2) * smoothstep(0.62, 0.8, chop + 0.25 * shore) * shore * (1.0 - smoothstep(0.2, 2.0, px));
    rest = mix(rest, deep, water); }
  diffuseColor.rgb = rest; bare = water;
  rRough = mix(0.96, 0.14, water); rBump = (vnoise(vLand * 7.0) * 0.05 + vnoise(vLand * 23.0) * 0.02) * (1.0 - smoothstep(0.03, 0.4, px)) * (1.0 - smoothstep(0.2, 0.42, wet));
  vec2 a = at * 0.55 + clock * vec2(0.35, 0.22), e = at * 0.21 - clock * vec2(0.12, 0.18); rTilt += water * (vec2(vnoise(a) - vnoise(a + vec2(0.4, 0.0)), vnoise(a) - vnoise(a + vec2(0.0, 0.4))) * 0.16 + vec2(vnoise(e) - vnoise(e + vec2(0.3, 0.0)), vnoise(e) - vnoise(e + vec2(0.0, 0.3))) * 0.2) * (1.0 - smoothstep(0.4, 3.0, px)); }
#endif`)
        .replace('#include <opaque_fragment>', `{ float graze = pow(1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0), 4.0); float bright = dot(horizon, vec3(0.3, 0.55, 0.15)); /* mostly its own blue: an orange sky on green water gave the colour of grass */ vec3 sky = mix(bright * vec3(0.26, 0.50, 0.66), horizon * vec3(0.5, 0.52, 0.6), 0.22) * mix(0.8, 1.15, graze * graze) + night * vec3(0.010, 0.022, 0.034), own = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse; /* only its own dim picture of the sky: the full one is so bright from a car's height that a canal looked like pavement */ outgoingLight = mix(outgoingLight, mix(own, sky, 0.12 + 0.66 * graze) + min(reflectedLight.directSpecular, vec3(0.5)), water); }\n#include <opaque_fragment>`); sh.fragmentShader = richer(sh.fragmentShader);
    };
    const n = LINES.length, g = new THREE.BufferGeometry(), idx: number[] = []; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * n * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * n * 3), 3)); for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) { const a = j * n + i; idx.push(a, a + n, a + 1, a + 1, a + n, a + n + 1); } g.setIndex(idx);
    this.mesh = new THREE.Mesh(g, m); this.mesh.receiveShadow = true; this.mesh.frustumCulled = false;
  }
  /** Plain land, for slow graphics chips and for those that draw the full version wrong. */
  set plain(on: boolean) { this.easy = on; this.dress(); }
  get plain() { return this.easy || this.broken; }
  private dress() { const m = this.mesh.material as THREE.Material, had = !!m.defines?.PLAIN; if (had === this.plain) return; m.defines = { ...m.defines }; if (this.plain) m.defines.PLAIN = ''; else delete m.defines.PLAIN; m.needsUpdate = true; }
  /**
   * Draws a little of the land on its own, brightly lit, and looks at the result: on some phones it came out black. First the plain version takes over, then a flat green.
   * Says what it settled on.
   */
  check(renderer: THREE.WebGLRenderer): 'full' | 'plain' | 'flat' {
    const eye = new THREE.PerspectiveCamera(60, 1, 1, 900), to = new THREE.WebGLRenderTarget(16, 16), stage = new THREE.Scene(), px = new Uint8Array(16 * 16 * 4), home = this.mesh.parent, tone = renderer.toneMapping, p = this.mesh.position; stage.add(new THREE.AmbientLight(0xffffff, 6)); eye.position.set(p.x, this.land.at(p.x, p.z) + 160, p.z); eye.lookAt(p.x + 60, eye.position.y - 160, p.z + 40);
    const black = () => { stage.add(this.mesh); renderer.setRenderTarget(to); renderer.setClearColor(0xff00ff); renderer.clear(); renderer.render(stage, eye); renderer.readRenderTargetPixels(to, 0, 0, 16, 16, px); let dark = 0; for (let i = 0; i < px.length; i += 4) if (px[i] + px[i + 1] + px[i + 2] < 12) dark++; return dark > 256 * 0.12; };
    renderer.toneMapping = THREE.NoToneMapping; let is: 'full' | 'plain' | 'flat' = this.plain ? 'plain' : 'full';
    try { if (black()) { this.broken = true; this.dress(); is = 'plain'; if (black()) { const old = this.mesh.material as THREE.Material; this.mesh.material = new THREE.MeshLambertMaterial({ color: 0x5f7038, polygonOffset: true, polygonOffsetFactor: 2.5, polygonOffsetUnits: 4 }); old.dispose(); is = 'flat'; } } } finally { home?.add(this.mesh); renderer.toneMapping = tone; renderer.setRenderTarget(null); renderer.setClearColor(0x000000); to.dispose(); }
    return is;
  }
  private dig(st: Strip) { for (let i = 0; i < st.n - 1; i++) { if (Math.min(st.up[i], st.up[i + 1]) > 0.95 || (st.flags[i] & FLAG.roof && st.flags[i + 1] & FLAG.roof)) continue; const k = `${Math.floor(st.x[i] / CELL)},${Math.floor(st.z[i] / CELL)}`; let c = this.cells.get(k); if (!c) this.cells.set(k, (c = [])); c.push([st, i]); } }
  add(s: Square) { for (const st of s.strips) this.dig(st); this.at.set(1e9, 1e9); }
  drop(s: Square) { const gone = new Set(s.strips); for (const [k, c] of this.cells) { const l = c.filter(e => !gone.has(e[0])); if (l.length < c.length) { if (l.length) this.cells.set(k, l); else this.cells.delete(k); } } }
  /** Raises the mesh to the land around (x, z). Far off it sinks a little, so it never covers a distant road. */
  private lay(x: number, z: number) {
    const n = LINES.length, p = this.mesh.geometry.attributes.position as THREE.BufferAttribute, q = this.mesh.geometry.attributes.normal as THREE.BufferAttribute, v = p.array as Float32Array, m = q.array as Float32Array;
    for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++, k += 3) { const a = LINES[i], b = LINES[j]; v[k] = a; v[k + 1] = this.land.at(x + a, z + b) + GRASS - Math.min(1.6, Math.max(0, Math.hypot(a, b) - 500) * 0.002); v[k + 2] = b; }
    for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++, k += 3) { const l = i ? k - 3 : k, r = i < n - 1 ? k + 3 : k, u = j ? k - n * 3 : k, d = j < n - 1 ? k + n * 3 : k, sx = (v[r + 1] - v[l + 1]) / (v[r] - v[l]), sz = (v[d + 1] - v[u + 1]) / (v[d + 2] - v[u + 2]), h = Math.hypot(sx, sz, 1); m[k] = -sx / h; m[k + 1] = 1 / h; m[k + 2] = -sz / h; }
    p.needsUpdate = q.needsUpdate = true;
  }
  private paint(x: number, z: number) {
    const d = this.near.image.data as Uint8Array, ax = Math.round((x - (WIDE * COVER) / 2) / COVER), az = Math.round((z - (WIDE * COVER) / 2) / COVER); d.fill(255); this.nearAt.set(ax * COVER, az * COVER);
    for (const s of this.island!.squares.values()) { const ox = s.x / COVER - ax, oz = s.z / COVER - az, from = Math.max(0, -ox), to = Math.min(ACROSS, WIDE - ox); if (from >= to) continue; for (let r = Math.max(0, -oz); r < Math.min(ACROSS, WIDE - oz); r++) d.set(s.tile.cover.subarray(r * ACROSS + from, r * ACROSS + to), (r + oz) * WIDE + ox + from); } this.near.needsUpdate = true; void SQUARE;
  }
  update(x: number, z: number) {
    const sx = Math.round(x / SNAP) * SNAP, sz = Math.round(z / SNAP) * SNAP; if (this.laid.x !== sx || this.laid.y !== sz) { this.laid.set(sx, sz); this.mesh.position.set(sx, 0, sz); this.lay(sx, sz); }
    if (this.island && (this.seen !== this.island.version || Math.hypot(this.nearAt.x + (WIDE * COVER) / 2 - x, this.nearAt.y + (WIDE * COVER) / 2 - z) > 400)) { this.seen = this.island.version; this.paint(x, z); }
    if (Math.hypot(x - this.at.x, z - this.at.y) < MOVE) return;
    this.at.set(Math.round(x), Math.round(z)); const g = this.g, ox = this.at.x - SIZE / 2, oz = this.at.y - SIZE / 2; g.fillStyle = '#000'; g.fillRect(0, 0, SIZE, SIZE); g.fillStyle = g.strokeStyle = '#fff'; g.lineWidth = 0.6; g.beginPath();
    for (let cx = Math.floor(ox / CELL); cx <= Math.floor((ox + SIZE) / CELL); cx++) for (let cz = Math.floor(oz / CELL); cz <= Math.floor((oz + SIZE) / CELL); cz++) for (const [st, i] of this.cells.get(`${cx},${cz}`) ?? []) {
      const p = (k: number, side: number) => { const w = (st.half[k] + 0.22) * side; return [st.x[k] - st.tz[k] * w - ox, st.z[k] + st.tx[k] * w - oz] as const; };
      g.moveTo(...p(i, -1)); g.lineTo(...p(i, 1)); g.lineTo(...p(i + 1, 1)); g.lineTo(...p(i + 1, -1)); g.closePath();
    }
    g.fill(); g.stroke(); this.map.needsUpdate = true;
  }
}

import * as THREE from 'three';
import { NOISE } from '../core/noise.ts';
import { LIGHT } from '../core/sky.ts';
import { matt, RICH, RICH_PARS, richer } from '../core/surface.ts';
import { FLAT, type Land } from '../roads/land.ts';
import { KIND, type Building } from './cityfile.ts';
import type { Listener, Square } from './island.ts';
import { ROOF, roofOver, wallTops } from './shapes.ts';

const CELL = 250;
/** A piece that starts higher than this is out of the way of cars and trees. */
const LOW = 10;
/** One material for every building. Walls carry how far along and up they are, so windows line up with real corners and storeys. */
function material(): THREE.Material {
  const m = matt({ vertexColors: true });
  m.onBeforeCompile = sh => {
    sh.uniforms.night = LIGHT.night;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 wall; attribute vec3 site; varying vec4 vWall; flat varying vec3 vSite;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWall = wall; vSite = site;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec4 vWall; flat varying vec3 vSite; uniform float night; ${NOISE} ${RICH_PARS}
// A row of openings: 1 inside, 0 outside, fading to its average when too small to see.
float bars(float v, float size, float from, float to) { float w = fwidth(v), f = mod(v, size); return mix(smoothstep(from - w, from + w, f) * smoothstep(to + w, to - w, f), (to - from) / size, smoothstep(0.25, 0.7, w / size)); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
vec3 lit = vec3(0.0); float pane = 0.0; vec2 which = vec2(0.0); // how much of this spot is window glass, and which window
{
  // x along the wall from its middle, y up, full width of the wall; site: seed, height, kind (-1 on roofs)
  float x = vWall.x, y = vWall.y, wide = vWall.z, seed = vSite.x, tall = vSite.y, kind = vSite.z, fade = smoothstep(0.8, 2.2, fwidth(y)); vec3 glass = vec3(0.045, 0.065, 0.085), warm = vec3(1.0, 0.66, 0.32), cool = vec3(0.75, 0.88, 1.0);
  if (kind < -2.5) { // metal scales over glass
    vec2 q = vec2(x / 3.2 + mod(floor(y / 2.6), 2.0) * 0.5, y / 2.6), g = fract(q) - vec2(0.5, 0.0); float away = smoothstep(0.35, 0.9, fwidth(y / 2.6)), leaf = smoothstep(0.5, 0.42, abs(g.x) + g.y * 0.55); diffuseColor.rgb = mix(diffuseColor.rgb * (0.55 + 0.6 * g.y) * mix(0.35, 1.25, leaf), diffuseColor.rgb * 0.75, away); lit = warm * (1.0 - leaf) * (1.0 - away) * 0.35;
  } else if (kind < -1.5) { // glass panes in a net of steel
    vec2 q = vec2(x / 4.5 + y / 9.0, y / 4.5); vec3 e = abs(fract(vec3(q.x, q.y, q.x - q.y)) - 0.5); float w = fwidth(y / 4.5) + fwidth(x / 4.5), bar = 1.0 - smoothstep(0.03, 0.045 + w, 0.5 - max(e.x, max(e.y, e.z))), away = smoothstep(0.35, 0.9, w); bar = mix(bar, 0.22, away); which = floor(q) + step(fract(q.y), fract(q.x)) * 0.5;
    diffuseColor.rgb = mix(vec3(0.10, 0.17, 0.18), diffuseColor.rgb, bar); pane = 1.0 - bar; lit = mix(warm, cool, 0.4) * pane * 0.34;
  } else if (kind < -0.5) diffuseColor.rgb *= 0.8 + 0.3 * fbm(vWall.xy * 0.13);
  else if (kind < 0.5) { // flats
    vec3 paint = seed < 0.2 ? vec3(0.50, 0.16, 0.10) : seed < 0.4 ? vec3(0.09, 0.27, 0.42) : seed < 0.6 ? vec3(0.62, 0.36, 0.09) : seed < 0.8 ? vec3(0.13, 0.33, 0.22) : vec3(0.42, 0.40, 0.38);
    vec2 id = floor(vec2(x / 3.0 + 200.0, y / 3.0)); float up = step(3.2, y) * step(y, tall - 0.6);
    if (wide < 15.0) { // end wall: painted band and a column of small windows
      diffuseColor.rgb = mix(diffuseColor.rgb, paint, step(abs(x), min(1.3, wide * 0.16)) * step(6.0, wide)); float w = bars(x + 150.0, 5.2, 1.9, 3.1) * bars(y, 3.0, 1.2, 2.3) * up * step(3.5, wide);
      diffuseColor.rgb = mix(diffuseColor.rgb, glass, w * 0.8); lit = warm * w * step(0.6, hash21(id + seed * 91.0)) * 0.8; pane = w; which = id;
    } else {
      float corridor = step(0.45, seed), shade = bars(y, 3.0, 1.05, 2.85) * up, win = bars(x + 300.0, 3.0, 0.55, 2.35) * bars(y, 3.0, 1.15, 2.5) * up;
      diffuseColor.rgb = mix(diffuseColor.rgb, paint * 1.3, step(tall - 3.4, y) * 0.75); diffuseColor.rgb *= 1.0 - 0.55 * shade * corridor; diffuseColor.rgb = mix(diffuseColor.rgb, glass, win * (0.72 - 0.25 * corridor));
      float on = mix(step(0.52, hash21(id + seed * 91.0)), 0.48, fade); lit = mix(warm, cool, step(0.7, hash21(id + 5.0))) * win * on * 1.05 + vec3(0.9, 0.95, 0.8) * shade * corridor * 0.03; pane = win * (1.0 - 0.6 * corridor); which = id;
    }
    float ground = step(y, 3.0), post = bars(x + 300.0, 6.0, 0.0, 0.7); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * mix(0.22, 0.8, post), ground); lit = mix(lit, vec3(0.85, 0.9, 0.75) * 0.08 * (1.0 - post), ground);
  } else if (kind < 1.5) { // houses
    float w = bars(x + 300.0, 4.2, 1.0, 3.2) * bars(y, 3.0, 0.9, 2.3); vec2 id = floor(vec2(x / 4.2 + 200.0, y / 3.0)); diffuseColor.rgb = mix(diffuseColor.rgb, glass, w * 0.75); lit = warm * w * step(0.55, hash21(id + seed * 57.0)) * 0.7; pane = w; which = id;
  } else if (kind < 2.5) { // offices, shops, hotels: glass in bands
    float w = bars(y, 3.6, 0.9, 3.3) * (1.0 - 0.8 * bars(x + 300.0, 1.6, 0.0, 0.12)); vec2 id = floor(vec2(x / 6.4 + 100.0, y / 3.6)); vec3 tint = mix(vec3(0.05, 0.10, 0.13), vec3(0.09, 0.12, 0.15), seed);
    diffuseColor.rgb = mix(diffuseColor.rgb, tint + 0.10 * smoothstep(0.0, 1.0, y / max(tall, 1.0)), w * 0.9); lit = mix(cool, warm, step(0.75, seed)) * w * mix(step(0.55, hash21(id + seed * 33.0)), 0.45, fade) * 0.65; pane = w; which = id;
  } else if (kind < 3.5) { // factories, depots, car parks
    float rib = bars(x + 300.0, 1.1, 0.0, 0.5), w = bars(y, 4.5, 2.9, 3.9) * bars(x + 300.0, 7.5, 0.8, 6.7); vec3 band = seed < 0.35 ? vec3(0.10, 0.25, 0.42) : seed < 0.6 ? vec3(0.45, 0.13, 0.10) : vec3(0.30, 0.33, 0.35); vec2 id = floor(vec2(x / 7.5 + 100.0, y / 4.5));
    diffuseColor.rgb *= 0.92 + 0.08 * rib; diffuseColor.rgb = mix(diffuseColor.rgb, band, step(tall - 1.6, y) * 0.8); diffuseColor.rgb = mix(diffuseColor.rgb, glass, w * 0.7); lit = cool * w * step(0.6, hash21(id + seed * 21.0)) * 0.4; pane = w; which = id;
  } else if (kind < 4.5) { // everything else
    float w = bars(x + 300.0, 3.6, 0.8, 2.8) * bars(y, 3.2, 1.0, 2.4); vec2 id = floor(vec2(x / 3.6 + 200.0, y / 3.2)); diffuseColor.rgb = mix(diffuseColor.rgb, glass, w * 0.7); lit = mix(warm, cool, step(0.5, seed)) * w * step(0.62, hash21(id + seed * 77.0)) * 0.6; pane = w; which = id;
  }
  if (kind > -0.5) diffuseColor.rgb *= (0.86 + 0.26 * fbm(vec2(x * 0.22, y * 0.05) + seed * 40.0)) * mix(0.8, 1.0, smoothstep(0.0, 2.5, y));
${RICH.on ? `  // Rich lighting: glass mirrors the sky, each pane hung a hair out of true so neighbours catch it differently; some have curtains drawn.
  float drawn = step(0.72, hash21(which + seed * 13.0)) * (1.0 - fade), g = pane * (1.0 - 0.75 * drawn); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.58, 0.50), pane * drawn * 0.45);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.30, 0.35, 0.40), g * 0.8); rMetal = g * 0.85; rRough = mix(0.9, 0.16, g); rTilt = (vec2(hash21(which + 3.0), hash21(which + 9.0)) - 0.5) * 0.09 * g * (1.0 - fade);` : ''}
}`).replace('#include <opaque_fragment>', 'outgoingLight += lit * night * night;\n#include <opaque_fragment>'); sh.fragmentShader = richer(sh.fragmentShader);
  };
  return m;
}

const WALLS = [[0.78, 0.76, 0.71], [0.80, 0.78, 0.74], [0.72, 0.73, 0.73], [0.74, 0.70, 0.62], [0.66, 0.67, 0.67], [0.7, 0.71, 0.72], [0.74, 0.74, 0.73]], ROOFS = [[0.42, 0.42, 0.41], [0.36, 0.15, 0.09], [0.4, 0.41, 0.42], [0.55, 0.57, 0.58], [0.45, 0.44, 0.42], [0.6, 0.61, 0.6], [0.6, 0.6, 0.59]];
const hash = (x: number, z: number) => { const v = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453; return v - Math.floor(v); };
const inside = (r: number[], x: number, z: number) => { let c = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if (r[i + 1] > z !== r[j + 1] > z && x < ((r[j] - r[i]) * (z - r[i + 1])) / (r[j + 1] - r[i + 1]) + r[i]) c = !c; return c; };

/** Every building on the map near the car, built in squares around it. */
export class Buildings implements Listener {
  readonly group = new THREE.Group();
  private cells = new Map<string, Building[]>(); private live = new Map<string, THREE.Mesh | null>(); private near = new Map<string, Building[]>(); private skin = material();
  private land: Land;
  constructor(land: Land = FLAT) { this.land = land; }
  /** Calls f with each square of `size` metres that a building's outline comes near. */
  private cover(b: Building, size: number, room: number, f: (key: string) => void) { let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity; for (let i = 0; i < b.ring.length; i += 2) { x0 = Math.min(x0, b.ring[i]); x1 = Math.max(x1, b.ring[i]); z0 = Math.min(z0, b.ring[i + 1]); z1 = Math.max(z1, b.ring[i + 1]); } if (!room) return f(`${Math.floor((x0 + x1) / 2 / size)},${Math.floor((z0 + z1) / 2 / size)}`); for (let a = Math.floor((x0 - room) / size); a <= Math.floor((x1 + room) / size); a++) for (let c = Math.floor((z0 - room) / size); c <= Math.floor((z1 + room) / size); c++) f(`${a},${c}`); }
  /** Its buildings and the pieces of the finer ones. */
  private all(s: Square): Building[] { return s.tile.parts ? s.tile.buildings.concat(s.tile.parts) : s.tile.buildings; }
  add(s: Square) { const put = (m: Map<string, Building[]>, k: string, b: Building) => { const l = m.get(k); if (l) l.push(b); else m.set(k, [b]); }; for (const b of this.all(s)) { this.cover(b, CELL, 0, k => { put(this.cells, k, b); this.scrap(k); }); if ((b.base ?? 0) < LOW) this.cover(b, 50, 5, k => put(this.near, k, b)); } }
  drop(s: Square) { const every = this.all(s), gone = new Set(every), cut = (m: Map<string, Building[]>, k: string) => { const l = m.get(k)?.filter(o => !gone.has(o)); if (l?.length) m.set(k, l); else m.delete(k); }, cells = new Set<string>(), near = new Set<string>(); for (const b of every) { this.cover(b, CELL, 0, k => cells.add(k)); this.cover(b, 50, 5, k => near.add(k)); } for (const k of cells) { cut(this.cells, k); this.scrap(k); } for (const k of near) cut(this.near, k); }
  private scrap(k: string) { const m = this.live.get(k); if (m) { this.group.remove(m); m.geometry.dispose(); } this.live.delete(k); }
  /** The outlines of buildings in the square of 50 m that this spot is in. */
  round(x: number, z: number): Building[] { return this.near.get(`${Math.floor(x / 50)},${Math.floor(z / 50)}`) ?? []; }
  get count() { return this.live.size; }
  /** Is this spot inside a building, or right against one? */
  covers(x: number, z: number, room = 3): boolean { return !!this.near.get(`${Math.floor(x / 50)},${Math.floor(z / 50)}`)?.some(b => [[0, 0], [room, 0], [-room, 0], [0, room], [0, -room]].some(([a, c]) => inside(b.ring, x + a, z + c))); }

  private build(key: string): THREE.Mesh | null {
    const list = this.cells.get(key); if (!list) return null; const [cx, cz] = key.split(',').map(Number), ox = cx * CELL, oz = cz * CELL, pos: number[] = [], nor: number[] = [], col: number[] = [], wall: number[] = [], site: number[] = [], idx: number[] = [];
    const paint = new THREE.Color(), rgb = (hex: number | undefined, usual: number[]) => hex === undefined ? usual : (paint.setHex(hex), [paint.r, paint.g, paint.b]), flat = (r: number[]) => THREE.ShapeUtils.triangulateShape(Array.from({ length: r.length / 2 }, (_, i) => new THREE.Vector2(r[i * 2], r[i * 2 + 1])), []);
    for (const b of list) { const r = b.ring, n = r.length / 2, seed = hash(r[0], r[1]), base = b.kind === KIND.canopy ? b.height - 0.5 : b.base ?? 0, heights = [0, n >> 2, n >> 1, (3 * n) >> 2].map(q => this.land.at(r[q * 2], r[q * 2 + 1])), lie = heights.reduce((p, q) => p + q, 0) / 4 + 0.9, foot = base > 0 ? base + lie : Math.min(...heights) - 0.5, crest = b.roof?.height ?? 0, roof = lie + b.height - crest, shade = b.paint === undefined ? 0.9 + seed * 0.16 : 1, w = rgb(b.paint, WALLS[b.kind]), f = rgb(b.top, ROOFS[b.kind]), wheel = (b.roof?.shape ?? 0) >= ROOF.wheel && b.roof?.shape !== ROOF.shell;
      const top = b.roof ? wallTops(r, b.roof) : { ring: r, up: null }, m = wheel ? 0 : top.ring.length / 2, R = top.ring;
      for (let i = 0; i < m; i++) { const j = (i + 1) % m, ax = R[i * 2], az = R[i * 2 + 1], bx = R[j * 2], bz = R[j * 2 + 1], d = Math.hypot(bx - ax, bz - az), ya = roof + (top.up?.[i] ?? 0), yb = roof + (top.up?.[j] ?? 0); if (d < 0.05 || Math.max(ya, yb) - foot < 0.05) continue; const nx = (bz - az) / d, nz = -(bx - ax) / d, k = pos.length / 3;
        pos.push(ax - ox, foot, az - oz, bx - ox, foot, bz - oz, bx - ox, yb, bz - oz, ax - ox, ya, az - oz); for (let q = 0; q < 4; q++) { nor.push(nx, 0, nz); col.push(w[0] * shade, w[1] * shade, w[2] * shade); site.push(seed, b.height - crest, b.kind); }
        wall.push(-d / 2, foot - lie, d, 0, d / 2, foot - lie, d, 0, d / 2, yb - lie, d, 0, -d / 2, ya - lie, d, 0); idx.push(k, k + 2, k + 1, k, k + 3, k + 2); }
      const cap = (y: number, up: boolean, c: number[]) => { const k = pos.length / 3; for (let i = 0; i < n; i++) { pos.push(r[i * 2] - ox, y, r[i * 2 + 1] - oz); nor.push(0, up ? 1 : -1, 0); col.push(c[0] * shade, c[1] * shade, c[2] * shade); site.push(seed, b.height, -1); wall.push(r[i * 2], r[i * 2 + 1], 0, 0); } for (const [p, q, t] of flat(r)) idx.push(k + p, k + (up ? t : q), k + (up ? q : t)); };
      if (b.roof) { const skin = roofOver(r, b.roof, roof, flat), k = pos.length / 3, count = skin.v.length / 3; for (let i = 0; i < count; i++) { pos.push(skin.v[i * 3] - ox, skin.v[i * 3 + 1], skin.v[i * 3 + 2] - oz); nor.push(skin.n[i * 3], skin.n[i * 3 + 1], skin.n[i * 3 + 2]); col.push(f[0] * shade, f[1] * shade, f[2] * shade); if (b.skin === 3) { site.push(seed, b.height, KIND.office); wall.push(skin.t[i * 2], skin.t[i * 2 + 1], 40, 0); } else { site.push(seed, b.height, -1 - (b.skin ?? 0)); wall.push(skin.t[i * 2], skin.t[i * 2 + 1], 0, 0); } idx.push(k + i); } } else cap(roof, true, f);
      if (base > 0 && !wheel) cap(foot, false, w); // seen from below
    }
    const g = new THREE.BufferGeometry(), set = (name: string, v: number[], size: number) => g.setAttribute(name, new THREE.Float32BufferAttribute(v, size)); set('position', pos, 3); set('normal', nor, 3); set('color', col, 3); set('wall', wall, 4); set('site', site, 3); g.setIndex(idx);
    const m = new THREE.Mesh(g, this.skin); m.position.set(ox, 0, oz); m.castShadow = m.receiveShadow = true; m.updateMatrix(); m.matrixAutoUpdate = false; return m;
  }
  /** budget: most squares to build now. */
  update(x: number, z: number, draw: number, budget = 1) {
    const reach = draw + CELL * 0.71, n = Math.ceil(reach / CELL), cx = Math.floor(x / CELL), cz = Math.floor(z / CELL), want: [number, string][] = [], far = (k: string) => { const [a, b] = k.split(',').map(Number); return Math.hypot((a + 0.5) * CELL - x, (b + 0.5) * CELL - z); };
    for (let a = cx - n; a <= cx + n; a++) for (let b = cz - n; b <= cz + n; b++) { const k = `${a},${b}`; if (this.cells.has(k) && !this.live.has(k)) { const d = far(k); if (d < reach) want.push([d, k]); } }
    want.sort((p, q) => p[0] - q[0]); for (const [, k] of want.slice(0, budget)) { const m = this.build(k); this.live.set(k, m); if (m) this.group.add(m); }
    for (const [k, m] of this.live) if (far(k) > reach * 1.15) { if (m) { this.group.remove(m); m.geometry.dispose(); } this.live.delete(k); }
  }
}

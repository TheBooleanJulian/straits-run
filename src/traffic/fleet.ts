import * as THREE from 'three';
import { LEG, LEG_PARS } from './pedals.ts';
import { build, buildTrailer, type Panel, type Shape } from './bodies.ts';
import { CONTAINERS, DESIGNS, TRAILERS, type Design, type Group } from './designs.ts';
import type { Vehicle } from './traffic.ts';
import { at, tube } from './round.ts';
import { RIVALS } from './rivals.ts';
import { isOn } from './temper.ts';
import { OFF, SIGNS } from './services.ts';
import { NUMBER } from './buses.ts';
import { pool } from '../core/glow.ts';
import { RICH, snowy } from '../core/surface.ts';

const COMMON = [0xe8e9e8, 0xe8e9e8, 0xe8e9e8, 0xaeb3b8, 0xaeb3b8, 0x55595e, 0x1a1c1f, 0x1a1c1f, 0x7d1518, 0x24416e, 0x5b4a3a], WORK = [0xeeeeea, 0xeeeeea, 0xeeeeea, 0xb9bdc0];
const TINTS: Record<Group, number[]> = { saloon: COMMON, suv: COMMON, mpv: COMMON, van: WORK, lorry: WORK, bus: [0x4a9e3c], moto: COMMON, cycle: COMMON, pmd: COMMON };

/** The front of a taxi's roof sign, white on black, lit green or red by the vehicle's colour. The rest of the sign is the taxi's own colour. */
function taxiSign(): THREE.Texture { const c = document.createElement('canvas'); c.width = 128; c.height = 48; const g = c.getContext('2d')!; g.fillStyle = '#101010'; g.fillRect(0, 0, 128, 48); g.fillStyle = '#ffffff'; g.font = "700 34px 'Chakra Petch', sans-serif"; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('TAXI', 64, 26); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
/** Where a taxi's roof is highest, as a fraction from the nose and a height. */
function roofTop(d: Design): [number, number] { const b = d.body; if (b.type !== 'car') return [0.5, 1.5]; return b.roof.reduce((best, k) => (k[1] > best[1] ? k : best), [0.5, 0] as [number, number]); }

/** Where a model's outer lamps are at the front (-1) or back (1): how far out from the middle and how high, in metres. */
const clusters = new Map<Design, [number, number][]>();
function cluster(d: Design, end: number): [number, number] {
  let c = clusters.get(d); if (!c) { const b = d.body as { W?: number; front?: Panel[]; rear?: Panel[] }, half = (b.W ?? 2.3) / 2;
    c = [b.front, b.rear].map((list, k): [number, number] => { const p = list?.filter(o => o.c === (k ? 'tail' : 'head')).sort((m, n) => n.x[1] - m.x[1])[0]; return p ? [Math.min(half - 0.08, p.x[0] * 0.35 + p.x[1] * 0.65), (p.y[0] + p.y[1]) / 2] : [half - 0.16, d.group === 'lorry' || d.group === 'bus' ? 0.95 : 0.74]; }); clusters.set(d, c); }
  return c[end < 0 ? 0 : 1];
}

/** Sixteen made-up number plates, one under another, in the Singapore style: white letters on black. Each vehicle shows one of them. */
const PLATES = 16;
function plateSheet(): THREE.Texture {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128 * PLATES; const g = c.getContext('2d')!, letters = 'ABCDEFGHJKLMPRSTUXYZ';
  let seed = 4175; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, pick = (s: string) => s[Math.floor(rnd() * s.length)];
  for (let i = 0; i < PLATES; i++) { const y = i * 128; g.fillStyle = '#0c0c0c'; g.fillRect(0, y, 512, 128); g.strokeStyle = '#d8d8d8'; g.lineWidth = 4; g.strokeRect(8, y + 8, 496, 112);
    const text = `S${pick(letters)}${pick(letters)} ${1 + Math.floor(rnd() * 9998)} ${pick(letters)}`; g.fillStyle = '#f0f0f0'; g.font = '700 74px "IBM Plex Sans", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 256, y + 66, 470); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
/** The bus signs in use now, one under another: the service number on the left, where it goes on the right, in amber on black. There are hundreds of signs, so each is
 * written when a bus first shows it, over the one that has gone unseen the longest. */
class SignBoard {
  static readonly ROWS = 64; readonly texture: THREE.CanvasTexture; private g: CanvasRenderingContext2D; private rows = new Map<number, number>(); private seen: number[] = new Array(SignBoard.ROWS).fill(-1); private clock = 0;
  constructor() { const c = document.createElement('canvas'); c.width = 384; c.height = 36 * SignBoard.ROWS; this.g = c.getContext('2d')!; this.g.fillStyle = '#080604'; this.g.fillRect(0, 0, c.width, c.height); this.texture = new THREE.CanvasTexture(c); this.texture.colorSpace = THREE.SRGBColorSpace; this.texture.anisotropy = 4; }
  /** The row that shows this sign. */
  slot(sign: number): number { let i = this.rows.get(sign); if (i === undefined) { i = this.seen.indexOf(Math.min(...this.seen)); for (const [k, v] of this.rows) if (v === i) this.rows.delete(k); this.rows.set(sign, i); this.write(SIGNS[sign] ?? SIGNS[OFF], i); } this.seen[i] = ++this.clock; return i; }
  private write(s: { no: string; text: string }, i: number) { const g = this.g, w = g.canvas.width, y = i * 36 + 20; g.fillStyle = '#080604'; g.fillRect(0, i * 36, w, 36); g.fillStyle = '#ffb02a'; g.textAlign = 'center'; g.textBaseline = 'middle'; if (s.no) { g.font = '700 32px "Chakra Petch", Arial, sans-serif'; g.fillText(s.no, w * NUMBER * 0.5, y, w * NUMBER - 12); g.font = '600 24px "Chakra Petch", Arial, sans-serif'; g.fillText(s.text, w * (1 + NUMBER) * 0.5, y, w * (1 - NUMBER) - 14); } else { g.font = '700 28px "Chakra Petch", Arial, sans-serif'; g.fillText(s.text, w / 2, y, w - 20); } this.texture.needsUpdate = true; }
}
/** The advertisements: the space is for sale, and this says whom to ask. */
const ADS = 3;
function adSheet(): THREE.Texture {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 256 * ADS; const g = c.getContext('2d')!; g.textAlign = 'center'; g.textBaseline = 'middle';
  ([['#05060d', '#19e6ff', '#e8ecff'], ['#ffd23c', '#14161c', '#14161c'], ['#c81e5a', '#ffffff', '#ffe3ee']] as const).forEach(([back, big, small], i) => { const y = i * 256; g.fillStyle = back; g.fillRect(0, y, 1024, 256); g.fillStyle = big; g.fillRect(0, y + 236, 1024, 20); g.font = '700 118px "Chakra Petch", Arial, sans-serif'; g.fillText('YOUR AD HERE', 512, y + 92, 980); g.fillStyle = small; g.font = '600 54px "Chakra Petch", Arial, sans-serif'; g.fillText('Contact TheBooleanJulian', 512, y + 184, 940); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
/** A material that shows one row of a sheet, picked per vehicle by the `row` attribute (counted from 0; below 0 hides it). */
function rowMaterial(m: THREE.MeshBasicMaterial | THREE.MeshStandardMaterial, rows: number, key: string): THREE.Material {
  m.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float row;').replace('#include <uv_vertex>', `#include <uv_vertex>\n#ifdef USE_MAP\nvMapUv.y = (vMapUv.y * 0.98 + 0.01 + ${rows - 1}.0 - max(row, 0.0)) / ${rows}.0;\n#endif`).replace('#include <project_vertex>', 'if (row < -0.5) transformed = vec3(0.0);\n#include <project_vertex>'); };
  m.customProgramCacheKey = () => `rows-${key}`; return m;
}
/** A material that reads one plate from the sheet, picked per vehicle by the `plate` attribute. */
function plateMaterial(): THREE.Material {
  const m = new THREE.MeshStandardMaterial({ map: plateSheet(), roughness: 0.5, side: THREE.DoubleSide });
  m.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float plate;').replace('#include <uv_vertex>', `#include <uv_vertex>\n#ifdef USE_MAP\nvMapUv.y = (vMapUv.y + ${PLATES - 1}.0 - plate) / ${PLATES}.0;\n#endif`); };
  m.customProgramCacheKey = () => 'plate-sheet'; return m;
}


/**
 * Bends each instance by its dents (see dents.ts), in the vertex shader, so a crushed vehicle costs no more to draw than a whole one.
 * dent: front and rear crush in metres, and which side of each took more; flank: left push and where along, right push and where;
 * give: glass, lamps and trim give a little less than the panel they sit on, so the panel never comes through them.
 * size: half length and half width. The body's own axes: -z forward, +x right.
 */
const BEND = (give: string) => `
float hl = max(size.x, 0.5), hw = max(size.y, 0.3), zone = min(1.1, hl * 0.45);
float dF = transformed.z + hl, dR = hl - transformed.z;
if (dent.x > 0.0 && dF < zone) { float t = dF / zone, sd = clamp(1.0 + dent.z * sign(transformed.x) * 0.65, 0.35, 1.65), w = pow(1.0 - t, 1.3) * sd;
  transformed.z += dent.x * w * ${give}; transformed.x *= 1.0 + 0.06 * dent.x * w; transformed.y += 0.18 * dent.x * sin(t * 3.14159) * step(0.75, transformed.y); }
if (dent.y > 0.0 && dR < zone) { float t = dR / zone, sd = clamp(1.0 + dent.w * sign(transformed.x) * 0.65, 0.35, 1.65), w = pow(1.0 - t, 1.3) * sd;
  transformed.z -= dent.y * w * ${give}; transformed.x *= 1.0 + 0.06 * dent.y * w; transformed.y += 0.15 * dent.y * sin(t * 3.14159) * step(0.75, transformed.y); }
float nearL = clamp(1.0 - (transformed.x + hw) / 0.7, 0.0, 1.0), nearR = clamp(1.0 - (hw - transformed.x) / 0.7, 0.0, 1.0);
if (flank.x > 0.0) transformed.x += ${give} * flank.x * nearL * exp(-pow((transformed.z - flank.y) / 0.95, 2.0));
if (flank.z > 0.0) transformed.x -= ${give} * flank.z * nearR * exp(-pow((transformed.z - flank.w) / 0.95, 2.0));
`;
/** Turns the wheels: every point on one (hub: its axle's height and place along the body) goes round by the vehicle's spin, in radians. */
const HUB = 'float hubC = cos(spin), hubS = sin(spin);';
/** Hides a bumper that has come off: everything at that end below the lamps (lost: how high it reached at the front and the back; 0 while it is on). The hollow behind looks dark. */
const LOST_V = 'vBody = transformed; vLost = lost; vEnd = size.x;', LOST = 'if ((vLost.x > 0.0 && vBody.z < -vEnd + 0.34 && vBody.y < vLost.x) || (vLost.y > 0.0 && vBody.z > vEnd - 0.34 && vBody.y < vLost.y)) discard;';
/** How high a car's bumpers reach: to just under its lamps. */
const reaches = new Map<Design, [number, number]>();
export function bumperTops(d: Design): [number, number] {
  let r = reaches.get(d); if (!r) { const b = d.body; r = [0.6, 0.6]; if (b.type === 'car') r = [b.front, b.rear].map((list, k) => Math.max(0.42, Math.min(0.72, ...list.filter(p => p.c === (k ? 'tail' : 'head')).map(p => p.y[0] - 0.03)))) as [number, number]; reaches.set(d, r); } return r;
}
/** Paint finishes, told apart by a number per vehicle (see FINISHES): 0 gloss, 1 metallic with flakes, 2 matte, 3 pearl, whose colour turns with the angle it is seen at. */
function coated(f: string) {
  return f.replace('#include <common>', '#include <common>\nvarying float vCoat;').replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nfloat isMetal = step(0.5, vCoat) * step(vCoat, 1.5), isMatte = step(1.5, vCoat) * step(vCoat, 2.5), isPearl = step(2.5, vCoat); roughnessFactor = mix(roughnessFactor, mix(0.27, 0.92, isMatte), max(isMetal, isMatte));')
    .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = mix(mix(metalnessFactor, 0.85, isMetal), 0.05, max(isMatte, isPearl));')
    .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nif (isPearl > 0.5) { float edge = pow(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), 1.6); vec3 sheen = 0.5 + 0.5 * cos(6.28318 * (edge * 0.9 + vec3(0.0, 0.33, 0.67))); diffuseColor.rgb = mix(diffuseColor.rgb, sheen * (0.35 + 0.65 * max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b))), 0.55 * smoothstep(0.08, 0.75, edge)); }')
    .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n#ifdef USE_CLEARCOAT\nmaterial.clearcoat *= 1.0 - isMatte;\n#endif');
}
function bendable(m: THREE.Material, key: string) {
  const before = m.onBeforeCompile.bind(m);
  m.onBeforeCompile = (sh, r) => { before(sh, r); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 dent;\nattribute vec4 flank;\nattribute vec2 size;\nattribute vec2 lost;\nvarying vec3 vBody;\nvarying vec2 vLost;\nvarying float vEnd;' + (key === 'trim' ? `\nattribute vec2 hub;\nattribute vec4 limb;\nattribute float spin;${LEG_PARS}` : key === 'paint' ? '\nattribute float coat;\nvarying float vCoat;' : '')).replace('#include <begin_vertex>', `#include <begin_vertex>\n#ifdef USE_INSTANCING\n${LOST_V}\n${key === 'trim' ? 'if (abs(limb.x) > 0.5) transformed.yz = legTo + legRound(transformed.yz - legFrom, legTurn); else if (hub.x > 0.0) { vec2 o = transformed.yz - hub; transformed.yz = hub + vec2(o.x * hubC - o.y * hubS, o.x * hubS + o.y * hubC); }' : ''}\n${BEND(key === 'paint' ? '1.0' : '0.9')}\n#endif${key === 'paint' ? '\nvCoat = coat;' : ''}`);
    if (key === 'paint') sh.fragmentShader = coated(sh.fragmentShader);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vBody;\nvarying vec2 vLost;\nvarying float vEnd;').replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\n${LOST}`).replace('#include <color_fragment>', '#include <color_fragment>\nif (!gl_FrontFacing && vLost.x + vLost.y > 0.0) diffuseColor.rgb *= 0.05;');
    if (key === 'trim') sh.vertexShader = sh.vertexShader.replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\n#ifdef USE_INSTANCING\n${HUB}\n${LEG}\nif (abs(limb.x) > 0.5) objectNormal.yz = legRound(objectNormal.yz, legTurn); else if (hub.x > 0.0) objectNormal.yz = vec2(objectNormal.y * hubC - objectNormal.z * hubS, objectNormal.y * hubS + objectNormal.z * hubC);\n#endif`); };
  const old = m.customProgramCacheKey.bind(m); m.customProgramCacheKey = () => `${old()}-bend-${key}`;
}
/** Rich lighting: the parts of the trim in the window colour (bluer than any black plastic, see TONES) shine like glass, and chrome like metal. */
function glazed(m: THREE.Material) {
  if (!RICH.on) return; m.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <roughnessmap_fragment>', 'float glass = step(vColor.r * 2.2, vColor.b) * step(vColor.b, 0.02), shiny = step(0.5, vColor.b) * step(vColor.r, vColor.b * 0.97); float roughnessFactor = mix(mix(roughness, 0.05, glass), 0.18, shiny);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = mix(metalness, 0.9, shiny);'); };
}
/** Gives a geometry the dent attributes it needs to be drawn with a bendable material (all zero: not bent). */
function unbent(g: THREE.BufferGeometry, room: number) { g.setAttribute('lost', new THREE.InstancedBufferAttribute(new Float32Array(room * 2), 2)); g.setAttribute('dent', new THREE.InstancedBufferAttribute(new Float32Array(room * 4), 4)); g.setAttribute('flank', new THREE.InstancedBufferAttribute(new Float32Array(room * 4), 4)); g.setAttribute('size', new THREE.InstancedBufferAttribute(new Float32Array(room * 2), 2)); g.setAttribute('spin', new THREE.InstancedBufferAttribute(new Float32Array(room), 1).setUsage(THREE.DynamicDrawUsage)); }

/** The instanced meshes for one version of one model. */
interface Kit { meshes: THREE.InstancedMesh[]; paint: THREE.InstancedMesh; tail: THREE.InstancedMesh; plate?: THREE.InstancedMesh; sign?: THREE.InstancedMesh; ad?: THREE.InstancedMesh; dent: THREE.InstancedBufferAttribute; flank: THREE.InstancedBufferAttribute; size: THREE.InstancedBufferAttribute; lost: THREE.InstancedBufferAttribute; /** How far round the wheels are, in radians. */ spin: THREE.InstancedBufferAttribute }

/** Draws every traffic vehicle: each of the sixty models has a handful of instanced meshes, hidden while none of it is on the road. The few
 * vehicles nearest the camera are drawn from a detailed version of their model, with wrapped lamps, grilles, plates and spoked wheels. */
export class Fleet {
  readonly group = new THREE.Group(); private board = new SignBoard();
  private sets = new Map<Design, { far: Kit; near: Kit | null; room: number; tints: THREE.Color[] }>();
  /** Detailed versions are built the first time a model comes close, one per frame, so the game starts no slower and memory goes only to models that are seen. */
  private wanted = new Set<Design>(); private kit!: (s: Shape, room: number) => Kit;
  /** How many of the nearest vehicles get the detailed version (0 turns it off), and how close they must be. */
  close = 12; private reach = 60;
  /** The glare of headlamps on high beam, as a driver flashes them: a bright disc at each lamp, turned to face the camera. */
  private glare: THREE.InstancedMesh;
  private shade: THREE.InstancedMesh; private beam: THREE.InstancedMesh; private blink: THREE.InstancedMesh; /** The coloured light under each race rival. */ private neon: THREE.InstancedMesh; private headMat = new THREE.MeshBasicMaterial({ color: 0xffffff }); private dark = 0;
  /** Semi-trailers by container size, and the taxis' roof signs. */
  private trailers = new Map<20 | 40, { meshes: THREE.InstancedMesh[]; paint: THREE.InstancedMesh; tail: THREE.InstancedMesh }>(); private signs: THREE.InstancedMesh; private signBox: THREE.InstancedMesh;

  constructor(most: number) {
    // Double-sided, so a panel built facing the wrong way still shows; the models are small enough that it costs little.
    const side = THREE.DoubleSide, paint = RICH.on ? new THREE.MeshPhysicalMaterial({ metalness: 0.25, roughness: 0.42, clearcoat: 1, clearcoatRoughness: 0.05, side }) : new THREE.MeshStandardMaterial({ metalness: 0.35, roughness: 0.35, side }), trim = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.1, roughness: 0.45, side }), tail = new THREE.MeshBasicMaterial({ side });
    this.headMat.side = side; snowy(paint, 0.68, true); glazed(trim);
    const plates = plateMaterial(); bendable(paint, 'paint'); bendable(trim, 'trim'); bendable(tail, 'tail'); bendable(this.headMat, 'head'); bendable(plates, 'plate'); const busSigns = rowMaterial(new THREE.MeshBasicMaterial({ map: this.board.texture, color: new THREE.Color(1.5, 1.5, 1.5), side }), SignBoard.ROWS, 'sign'), adverts = rowMaterial(new THREE.MeshStandardMaterial({ map: adSheet(), roughness: 0.6, side }), ADS, 'ad'); bendable(busSigns, 'sign'); bendable(adverts, 'ad');
    const inst = (g: THREE.BufferGeometry, m: THREE.Material, shadow: boolean, room = most) => { const o = new THREE.InstancedMesh(g, m, room); o.frustumCulled = false; o.castShadow = shadow; if (shadow) m.shadowSide = THREE.DoubleSide; /* the bodies have no floor, so tops must cast too */ o.count = 0; o.visible = false; o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.group.add(o); return o; };
    const kit = this.kit = (s: Shape, room: number): Kit => {
      // One set of dent attributes, shared by every part of this kit.
      const dent = new THREE.InstancedBufferAttribute(new Float32Array(room * 4), 4).setUsage(THREE.DynamicDrawUsage), flank = new THREE.InstancedBufferAttribute(new Float32Array(room * 4), 4).setUsage(THREE.DynamicDrawUsage), size = new THREE.InstancedBufferAttribute(new Float32Array(room * 2), 2).setUsage(THREE.DynamicDrawUsage);
      const lost = new THREE.InstancedBufferAttribute(new Float32Array(room * 2), 2).setUsage(THREE.DynamicDrawUsage);
      for (const g of [s.paint, s.trim, s.tail, s.head, s.plate, s.sign, s.ad]) if (g) { g.setAttribute('lost', lost); g.setAttribute('dent', dent); g.setAttribute('flank', flank); g.setAttribute('size', size); }
      const spin = new THREE.InstancedBufferAttribute(new Float32Array(room), 1).setUsage(THREE.DynamicDrawUsage); s.trim.setAttribute('spin', spin);
      s.paint.setAttribute('coat', new THREE.InstancedBufferAttribute(new Float32Array(room), 1).setUsage(THREE.DynamicDrawUsage)); const p = inst(s.paint, paint, true, room), t = inst(s.tail, tail, false, room); const lamps = inst(s.head, this.headMat, false, room); for (const o of [p, t, lamps]) o.setColorAt(0, new THREE.Color());
      const k: Kit = { paint: p, tail: t, meshes: [p, inst(s.trim, trim, true, room), t, lamps], dent, flank, size, lost, spin };
      if (s.plate) { s.plate.setAttribute('plate', new THREE.InstancedBufferAttribute(new Float32Array(room), 1).setUsage(THREE.DynamicDrawUsage)); k.plate = inst(s.plate, plates, false, room); k.meshes.push(k.plate); }
      for (const [name, mat] of [['sign', busSigns], ['ad', adverts]] as const) { const g = s[name]; if (!g) continue; g.setAttribute('row', new THREE.InstancedBufferAttribute(new Float32Array(room), 1).setUsage(THREE.DynamicDrawUsage)); k.meshes.push((k[name] = inst(g, mat, false, room))); } return k; };
    for (const d of [...DESIGNS, ...RIVALS.map(r => r.design)]) { const room = d.weight === 0 && d.id.startsWith('race-') ? 10 : d.group === 'lorry' || d.group === 'bus' ? Math.ceil(most / 2) : most, body = d.body.type === 'car' ? { ...d.body, ev: d.power === 'ev' } : d.body;
      this.sets.set(d, { far: kit(build(body), room), near: null, room: Math.min(room, 6), tints: (d.tints ?? TINTS[d.group]).map(c => new THREE.Color(c)) }); }
    const flat = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), ground = { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 };
    this.shade = inst(flat, new THREE.MeshBasicMaterial({ ...ground, color: 0x000000, map: pool('rgba(0,0,0,.75)', 'rgba(0,0,0,0)') }), false, most * 2); this.beam = inst(flat, new THREE.MeshBasicMaterial({ ...ground, map: pool('rgba(255,235,200,.32)', 'rgba(255,235,200,0)'), blending: THREE.AdditiveBlending, fog: false }), false, most * 2);
    this.blink = inst(new THREE.CircleGeometry(0.5, 16), new THREE.MeshBasicMaterial({ map: pool('rgba(255,190,80,1)', 'rgba(255,120,0,0)'), color: new THREE.Color(2.4, 1.5, 0.7), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }), false, most * 4); this.blink.renderOrder = 3;
    this.glare = inst(new THREE.CircleGeometry(0.5, 20), new THREE.MeshBasicMaterial({ map: pool('rgba(255,255,250,1)', 'rgba(255,250,235,0)'), color: new THREE.Color(2.2, 2.2, 2.1), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false }), false, most); this.glare.renderOrder = 3;
    this.neon = inst(flat, new THREE.MeshBasicMaterial({ ...ground, map: pool('rgba(255,255,255,1)', 'rgba(255,255,255,0)'), blending: THREE.AdditiveBlending, fog: false, toneMapped: false }), false, 12); this.neon.setColorAt(0, new THREE.Color()); this.neon.renderOrder = 2;
    this.shade.renderOrder = this.beam.renderOrder = 1;
    for (const box of [20, 40] as const) { const s = buildTrailer(TRAILERS[box]), room = Math.ceil(most / 3); for (const g of [s.paint, s.trim, s.tail, s.head]) unbent(g, room); const p = inst(s.paint, paint, true, room), t = inst(s.tail, tail, false, room); for (const o of [p, t]) o.setColorAt(0, new THREE.Color());
      this.trailers.set(box, { paint: p, tail: t, meshes: [p, inst(s.trim, trim, true, room), t, inst(s.head, this.headMat, false, room)] }); }
    // A taxi's roof sign: a rounded block in the taxi's own colour, with the lit word on its front face only.
    this.signs = inst(new THREE.PlaneGeometry(0.56, 0.155).rotateY(Math.PI).rotateX(0.12).translate(0, 0, -0.1385), new THREE.MeshBasicMaterial({ map: taxiSign(), toneMapped: false }), false, Math.ceil(most / 4)); this.signs.setColorAt(0, new THREE.Color());
    const block = tube([at(0, 0, -0.045, 0.31, 0.1), at(0, -0.01, 0.07, 0.29, 0.085)], 20, 1, 6, 0.9); this.signBox = inst(block, new THREE.MeshStandardMaterial({ roughness: 0.4, metalness: 0.2 }), true, Math.ceil(most / 4)); this.signBox.setColorAt(0, new THREE.Color());
  }
  /** A vehicle's body colour. */
  paintOf(a: Vehicle, c = new THREE.Color()): THREE.Color { const t = this.sets.get(a.model)?.tints; return a.paint !== undefined ? c.setHex(a.paint) : a.racer ? c.setHex(a.racer.paint) : a.taxi ? c.setHex(a.taxi.paint) : t ? c.copy(t[Math.floor(((a.tint * 9973) % 1) * t.length)]) : c.setHex(0xcccccc); }
  night(n: number) { this.dark = n; this.headMat.color.setScalar(0.8 + n * 3); }
  /** back: seconds between the last physics step and the picture being drawn. */
  update(cars: Vehicle[], back: number, eye?: { x: number; y?: number; z: number }, clock = 0) {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), s = new THREE.Vector3(), c = new THREE.Color(), on = performance.now() % 760 < 400; let all = 0, lit = 0, blinks = 0, glares = 0; const look = new THREE.Matrix4(), seat = new THREE.Vector3(), to = new THREE.Vector3(eye?.x ?? 0, eye?.y ?? 1.5, eye?.z ?? 0), up = new THREE.Vector3(0, 1, 0);
    // The nearest few, within reach of the camera, get the detailed version while there is room for them.
    const close = new Set<Vehicle>(); if (eye && this.close > 0) { const d2 = (a: Vehicle) => (a.x - eye.x) ** 2 + (a.z - eye.z) ** 2; for (const a of cars.filter(a => d2(a) < this.reach ** 2).sort((p, q) => d2(p) - d2(q)).slice(0, this.close)) close.add(a); }
    const used = new Map<Kit, number>(), hauled = new Map<20 | 40, number>(), local = new THREE.Matrix4(), q2 = new THREE.Quaternion(); let cabs = 0, neons = 0;
    for (const a of cars) {
      const set = this.sets.get(a.model); if (!set) continue; if (close.has(a) && !set.near) this.wanted.add(a.model); const o = close.has(a) && set.near && (used.get(set.near) ?? 0) < set.near.paint.instanceMatrix.count ? set.near : set.far; const n = used.get(o) ?? 0; if (n >= o.paint.instanceMatrix.count) continue; used.set(o, n + 1);
      // Traffic nods too: a little nose-down under braking, nose-up pulling away. Slowly for heavy vehicles.
      { const to = a.loose ? 0 : Math.max(-0.016, Math.min(0.011, (a.braking ? Math.min(a.accel, -1.5) : a.accel) * 0.0045)), was = a.nod ?? 0; a.nod = was + (to - was) * (a.kind.slow ? 0.05 : 0.1); }
      e.set(a.pitch + a.nod!, a.yaw, a.roll); q.setFromEuler(e); const x = a.x - a.vx * back, z = a.z - a.vz * back, fx = -Math.sin(a.yaw), fz = -Math.cos(a.yaw);
      m.compose(v.set(x, a.y, z), q, one); for (const g of o.meshes) g.setMatrixAt(n, m);
      // The model was picked from the first digits of tint; the paint comes from later ones, so the two do not go together.
      o.paint.setColorAt(n, this.paintOf(a, c)); (o.paint.geometry.attributes.coat as THREE.InstancedBufferAttribute).setX(n, a.finish ?? 0);
      const dn = a.dents; o.dent.setXYZW(n, dn?.front ?? 0, dn?.rear ?? 0, dn?.frontLean ?? 0, dn?.rearLean ?? 0); o.flank.setXYZW(n, dn?.left ?? 0, dn?.leftAt ?? 0, dn?.right ?? 0, dn?.rightAt ?? 0); o.size.setXY(n, a.length / 2, a.width / 2); { const top = dn && (dn.frontOff || dn.rearOff) ? bumperTops(a.model) : null; o.lost.setXY(n, top && dn!.frontOff ? top[0] : 0, top && dn!.rearOff ? top[1] : 0); } const rolled = (a.rolled ?? 0) - a.speed * back; o.spin.setX(n, -(rolled / a.model.body.r) % (16 * Math.PI)); // whole turns of both the wheels and the pedals
      if (o.plate) (o.plate.geometry.attributes.plate as THREE.InstancedBufferAttribute).setX(n, Math.floor(((a.tint * 7919 + a.id * 0.618) % 1) * PLATES));
      if (o.sign) (o.sign.geometry.attributes.row as THREE.InstancedBufferAttribute).setX(n, this.board.slot(a.sign ?? OFF)); if (o.ad) (o.ad.geometry.attributes.row as THREE.InstancedBufferAttribute).setX(n, (a.ad ?? 0) - 1);
      o.tail.setColorAt(n, a.braking ? c.setRGB(1.7, 0.02, 0.03) : c.setRGB(0.22 + (a.parked ? 0 : this.dark * 0.8), 0.01, 0.015)); o.meshes[3].setColorAt(n, c.setScalar(a.parked ? 0.5 / (0.8 + this.dark * 3) : 1));
      // A taxi's roof sign: green while it's free, red once it's hired.
      if (a.taxi && cabs < this.signs.instanceMatrix.count) { const [at, top] = roofTop(a.model); local.makeTranslation(0, top + 0.1, -a.length / 2 + a.length * at); this.signs.setMatrixAt(cabs, local.premultiply(m)); this.signBox.setMatrixAt(cabs, local); this.signBox.setColorAt(cabs, this.paintOf(a, c)); this.signs.setColorAt(cabs++, a.taxi.hired ? c.setRGB(2.4, 0.15, 0.1) : c.setRGB(0.15, 2.4, 0.4)); }
      // A prime mover's trailer, posed where the traffic dragged it.
      const tr = a.trailer, h = tr ? this.trailers.get(tr.box) : undefined; if (tr && h) { const k = hauled.get(tr.box) ?? 0; if (k < h.paint.instanceMatrix.count) { hauled.set(tr.box, k + 1); { const td = tr.dents; for (const g of h.meshes) { const q = g.geometry.attributes as Record<string, THREE.InstancedBufferAttribute>; q.dent.setXYZW(k, td?.front ?? 0, td?.rear ?? 0, td?.frontLean ?? 0, td?.rearLean ?? 0); q.flank.setXYZW(k, td?.left ?? 0, td?.leftAt ?? 0, td?.right ?? 0, td?.rightAt ?? 0); q.size.setXY(k, TRAILERS[tr.box].L / 2, TRAILERS[tr.box].W / 2); q.dent.needsUpdate = q.flank.needsUpdate = q.size.needsUpdate = true; } } e.set(tr.pitch, tr.yaw, 0); q2.setFromEuler(e);
        local.compose(v.set(tr.x - tr.vx * back, tr.y, tr.z - tr.vz * back), q2, one); for (const g of h.meshes) g.setMatrixAt(k, local); (h.meshes[1].geometry.attributes.spin as THREE.InstancedBufferAttribute).setX(k, -(rolled / TRAILERS[tr.box].r) % (2 * Math.PI)); h.paint.setColorAt(k, c.setHex(CONTAINERS[Math.floor(((a.tint * 6151) % 1) * CONTAINERS.length)])); h.tail.setColorAt(k, a.braking ? c.setRGB(1.7, 0.02, 0.03) : c.setRGB(0.22 + this.dark * 0.8, 0.01, 0.015));
        this.shade.setMatrixAt(all++, local.compose(v.set(tr.x, tr.y + 0.03, tr.z), q2, s.set(TRAILERS[tr.box].W * 1.3, 1, TRAILERS[tr.box].L * 1.1))); } }
      if (a.model.body.type === 'car' && a.model.body.race && neons < 12) { this.neon.setMatrixAt(neons, m.compose(v.set(x, a.y + 0.045, z), q, s.set(a.width * 2.1, 1, a.length * 1.42))); this.neon.setColorAt(neons++, c.setHex(a.model.body.race.glow).multiplyScalar(1.1 + this.dark * 0.7)); }
      const small = a.kind.id === 'motorcycle' || a.kind.id === 'bicycle' || a.kind.id === 'pmd';
      this.shade.setMatrixAt(all++, m.compose(v.set(x, a.y + 0.03, z), q, s.set(a.width * 1.45, 1, a.length * 1.25)));
      if ((a.lit ?? on) && !small && (a.signal || a.loose || a.hazard)) for (const side of a.loose || a.hazard ? [-1, 1] : [a.signal]) for (const end of [-1, 1]) {
        // A glow on the lamp cluster itself, at that model's own lamp height, facing the camera and pulled in with a crushed end. end: -1 front, 1 back.
        const [out, high] = cluster(a.model, end), r = side * out, d = end * (a.length / 2 - 0.05 - (end < 0 ? dn?.front ?? 0 : dn?.rear ?? 0)); seat.set(x - fz * r - fx * d, a.y + high - Math.sin(a.pitch) * d, z + fx * r - fz * d);
        look.lookAt(to, seat, up); q2.setFromRotationMatrix(look); this.blink.setMatrixAt(blinks++, m.compose(seat, q2, s.set(0.42, 0.34, 1))); }
      // High beams flashed: a glare disc at each headlamp facing the camera, and a long bright pool on the road ahead.
      const flashing = !!a.beams || !!a.flash && isOn(a.flash.pattern, clock - a.flash.at); if (a.flash && clock - a.flash.at > 6) a.flash = undefined;
      if (flashing && eye) { const lamps = small ? [0] : [-1, 1], y = a.y + (a.kind.slow ? 1.0 : 0.72); for (const side of lamps) { if (glares >= this.glare.instanceMatrix.count) break; const r = side * (a.width / 2 - 0.32), d = a.length / 2 + 0.05; seat.set(x - fz * r + fx * d, y, z + fx * r + fz * d);
        look.lookAt(to, seat, up); q2.setFromRotationMatrix(look); const k = 0.9 + 0.6 * Math.min(1, Math.hypot(seat.x - to.x, seat.z - to.z) / 40); this.glare.setMatrixAt(glares++, m.compose(seat, q2, s.set(k, k, k))); }
        const d = a.length / 2 + 12; if (lit < this.beam.instanceMatrix.count) this.beam.setMatrixAt(lit++, m.compose(v.set(x + fx * d, a.y + 0.05, z + fz * d), q, s.set(7, 1, 26))); }
      if (this.dark > 0 && a.kind.id !== 'bicycle' && !a.parked) { const d = a.length / 2 + (small ? 5 : 7); this.beam.setMatrixAt(lit++, m.compose(v.set(x + fx * d, a.y + 0.04 + Math.sin(a.pitch) * d, z + fz * d), q, small ? s.set(2.6, 1, 10) : s.set(6, 1, 17))); }
    }
    for (const set of this.sets.values()) for (const o of set.near ? [set.far, set.near] : [set.far]) { const n = used.get(o) ?? 0; for (const g of o.meshes) { g.count = n; g.visible = n > 0; if (n) { g.instanceMatrix.needsUpdate = true; if (g.instanceColor) g.instanceColor.needsUpdate = true; } } if (n) o.paint.geometry.attributes.coat.needsUpdate = true; if (n && o.plate) o.plate.geometry.attributes.plate.needsUpdate = true; if (n) for (const g of [o.sign, o.ad]) if (g) g.geometry.attributes.row.needsUpdate = true; if (n) o.dent.needsUpdate = o.flank.needsUpdate = o.size.needsUpdate = o.lost.needsUpdate = o.spin.needsUpdate = true; }
    const next = this.wanted.values().next(); if (!next.done) { const d = next.value, set = this.sets.get(d)!; this.wanted.delete(d); if (!set.near) set.near = this.kit(build(d.body.type === 'car' ? { ...d.body, ev: d.power === 'ev' } : d.body, true), set.room); }
    for (const [box, o] of this.trailers) { const n = hauled.get(box) ?? 0; if (n) o.meshes[1].geometry.attributes.spin.needsUpdate = true; for (const g of o.meshes) { g.count = n; g.visible = n > 0; if (n) { g.instanceMatrix.needsUpdate = true; if (g.instanceColor) g.instanceColor.needsUpdate = true; } } }
    for (const g of [this.signs, this.signBox]) { g.count = cabs; g.visible = cabs > 0; if (cabs) { g.instanceMatrix.needsUpdate = true; if (g.instanceColor) g.instanceColor.needsUpdate = true; } }
    this.neon.count = neons; this.neon.visible = neons > 0; if (neons) { this.neon.instanceMatrix.needsUpdate = true; this.neon.instanceColor!.needsUpdate = true; }
    for (const g of [this.blink, this.shade, this.beam]) g.visible = true;
    this.glare.count = glares; this.glare.visible = glares > 0; if (glares) this.glare.instanceMatrix.needsUpdate = true;
    this.blink.count = blinks; this.blink.instanceMatrix.needsUpdate = true; this.shade.count = all; this.beam.count = lit; this.shade.instanceMatrix.needsUpdate = this.beam.instanceMatrix.needsUpdate = true;
  }
}

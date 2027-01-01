import * as THREE from 'three';
import type RAPIER from '@dimforge/rapier3d-compat';
import { indoors, matt } from '@thebooleanjulian/world/core/surface.ts';
import { GRASS, type Land } from '@thebooleanjulian/world/roads/land.ts';
import { frameAt, type Strip } from '@thebooleanjulian/world/roads/strip.ts';
import PLAN from '../../models/garage/plan.json' with { type: 'json' };

/** The garage by the road where drives begin: on the grass beside northbound Sengkang East Road, some 20 m past the footbridge and before the TPE junction into Punggol. Invented; there is nothing like it there. A spot on the road before its middle door. */
export const DEPOT = { x: 9093.1, z: -6615.7, name: 'Sengkang East Road' };
export { PLAN };
/** The slab stands a hair over the pavement at the kerb, so vehicles roll straight out. */
export const OVER = 0.13;
const F = PLAN.forecourt, B = PLAN.pad, HALF = PLAN.wide / 2, FRONT = -HALF, STEP = (F.x1 - F.x0) / 10;

/**
 * Where it stands: the middle of the building's floor, and the way traffic goes. In its own measure x runs along the road, y away from it, and heights count from the floor, which is level.
 * The road there is only loaded near the place, so this is kept as numbers; tests/depot.test.ts checks them against the map.
 */
export interface Plot { x: number; y: number; z: number; tx: number; tz: number; /** How far the slab's edge at the kerb lies above the floor, at eleven even steps along the forecourt. */ kerb: number[] }
export const PLOT: Plot = { x: 9055.09, y: 14.298, z: -6630.19, tx: 0.3554, tz: -0.9347, kerb: [0.192, 0.145, 0.094, 0.042, 0.001, -0.035, -0.074, -0.114, -0.156, -0.2, -0.246] };
/** The same, worked out from the road, s metres along it being before the middle of the building. */
export function plotOf(st: Strip, s: number): Plot {
  const a = frameAt(st, s + F.x0), b = frameAt(st, s + F.x1), m = frameAt(st, s), l = Math.hypot(b.x - a.x, b.z - a.z), tx = (b.x - a.x) / l, tz = (b.z - a.z) / l, /* left of the way traffic goes is (tz, -tx) */ off = m.half - 0.15 - F.y0, y = m.y + OVER;
  return { x: m.x + tz * off, y, z: m.z - tx * off, tx, tz, kerb: Array.from({ length: 11 }, (_, k) => frameAt(st, s + F.x0 + k * STEP).y + OVER - y) };
}
/** A spot of the map in the garage's own measure, and back. */
export function within(p: Plot, x: number, z: number): { x: number; y: number } { const dx = x - p.x, dz = z - p.z; return { x: dx * p.tx + dz * p.tz, y: dx * p.tz - dz * p.tx }; }
export const onMap = (p: Plot, x: number, y: number): { x: number; z: number } => ({ x: p.x + p.tx * x + p.tz * y, z: p.z + p.tz * x - p.tx * y });
/** On its slab: the forecourt, the building or the path round it. */
export const covers = (p: Plot, x: number, z: number, room = 0) => { const q = within(p, x, z); return (q.x > F.x0 - room && q.x < F.x1 + room && q.y > F.y0 - room && q.y < F.y1 + room) || (q.x > B.x0 - room && q.x < B.x1 + room && q.y > F.y1 - room && q.y < B.y1 + room); };
/** Under its roof. */
export const roofed = (p: Plot, x: number, z: number) => { const q = within(p, x, z); return Math.abs(q.x) < HALF && Math.abs(q.y) < HALF; };
/** Height of the slab over the floor: level in the building and for a few metres before the doors, then an even slope to the kerb. */
export function rise(p: Plot, x: number, y: number): number { const k = Math.max(0, Math.min(9.999, (x - F.x0) / STEP)), i = Math.floor(k), t = Math.max(0, Math.min(1, (F.y1 - PLAN.level - y) / (F.y1 - PLAN.level - F.y0))); return (p.kerb[i] + (p.kerb[i + 1] - p.kerb[i]) * (k - i)) * t; }
/** A solid part of the garage in its own measure: x and y ranges, then heights above the floor. */
type Solid = readonly [x0: number, x1: number, y0: number, y1: number, low: number, high: number];
const WALL_T = PLAN.inset + PLAN.wall, INNER = HALF - WALL_T, DOOR_HALF = PLAN.door.wide / 2, DOOR_HIGH = PLAN.door.high, RIB = 0.25;
/** Walls, piers between the doors, their inner headers and the ribs along the side walls. A chase camera stays out of these. */
const SOLIDS: Solid[] = (() => {
  const out: Solid[] = [[-HALF, HALF, HALF - WALL_T, HALF, 0, PLAN.high], [-HALF, FRONT + WALL_T, -HALF, HALF, 0, PLAN.high], [HALF - WALL_T, HALF, -HALF, HALF, 0, PLAN.high], [-HALF, HALF, FRONT, FRONT + WALL_T, DOOR_HIGH, PLAN.high]], doors = [...PLAN.doors].sort((a, b) => a - b);
  let x = FRONT; for (const d of doors) { if (d - DOOR_HALF > x) out.push([x, d - DOOR_HALF, FRONT, FRONT + WALL_T, 0, DOOR_HIGH]); x = d + DOOR_HALF; } if (x < HALF) out.push([x, HALF, FRONT, FRONT + WALL_T, 0, DOOR_HIGH]);
  for (const d of PLAN.doors) out.push([d - DOOR_HALF - 0.25, d + DOOR_HALF + 0.25, FRONT + WALL_T, FRONT + WALL_T + 0.75, DOOR_HIGH, DOOR_HIGH + 0.8]);
  const n = Math.max(1, Math.round((INNER * 2) / 5)); for (let k = 1; k < n; k++) { const y = -INNER + (INNER * 2 * k) / n; out.push([-INNER, -INNER + RIB, y - 0.15, y + 0.15, 0, 8], [INNER - RIB, INNER, y - 0.15, y + 0.15, 0, 8]); }
  return out;
})();
/** How far the camera's near plane reaches, kept clear of a wall. */
const CAMERA_PAD = 0.35;
/**
 * Pulls a chase camera's wanted spot back between the vehicle (from, at the camera's height) and where it would stand, so it is never inside a wall, pillar or shutter. Returns whether it moved. Walls and posts of the hall only matter where the vehicle or the wanted spot is near the garage.
 */
export function clearGarageCamera(from: THREE.Vector3, to: THREE.Vector3, open: readonly number[], plot = PLOT): boolean {
  const a = within(plot, from.x, from.z), b = within(plot, to.x, to.z), h = to.y - plot.y;
  if (Math.abs(a.x) > HALF + 1 && Math.abs(b.x) > HALF + 1 || Math.abs(a.y) > HALF + 1 && Math.abs(b.y) > HALF + 1) return false;
  const dx = b.x - a.x, dy = b.y - a.y; let best = 1;
  // Where the ray enters a box grown by pad, or -1 if it starts inside it, or Infinity if it misses. A ray already in the pad stops at the solid face instead of passing through.
  const enter = (s: Solid, pad: number): number => {
    const x0 = s[0] - pad, x1 = s[1] + pad, y0 = s[2] - pad, y1 = s[3] + pad; let lo = -Infinity, hi = Infinity;
    if (Math.abs(dx) < 1e-9) { if (a.x < x0 || a.x > x1) return Infinity; } else { let t0 = (x0 - a.x) / dx, t1 = (x1 - a.x) / dx; if (t0 > t1) { const t = t0; t0 = t1; t1 = t; } lo = Math.max(lo, t0); hi = Math.min(hi, t1); }
    if (Math.abs(dy) < 1e-9) { if (a.y < y0 || a.y > y1) return Infinity; } else { let t0 = (y0 - a.y) / dy, t1 = (y1 - a.y) / dy; if (t0 > t1) { const t = t0; t0 = t1; t1 = t; } lo = Math.max(lo, t0); hi = Math.min(hi, t1); }
    if (lo > hi || hi <= 0) return Infinity;
    return lo > 1e-6 ? lo : -1;
  };
  const test = (s: Solid) => {
    if (h < s[4] - 0.15 || h > s[5] + 0.15) return;
    const t = enter(s, CAMERA_PAD); const hit = t < 0 ? enter(s, 0) : t;
    if (hit > 0 && hit < best) best = hit;
  };
  for (const s of SOLIDS) test(s);
  PLAN.doors.forEach((d, k) => { const low = Math.min(1, Math.max(0, open[k])) * DOOR_HIGH; if (low < DOOR_HIGH - 0.01) test([d - DOOR_HALF, d + DOOR_HALF, FRONT + 0.3, FRONT + 0.44, low, DOOR_HIGH]); });
  if (best >= 1) return false;
  const t = Math.max(0, best - 0.01 / Math.max(0.001, Math.hypot(to.x - from.x, to.z - from.z)));
  to.x = from.x + (to.x - from.x) * t; to.z = from.z + (to.z - from.z) * t; return true;
}
/** How many vehicles of this length can start here with a clear way out each: one behind every door, and cars in the charging places too. */
export const baysFor = (length: number) => PLAN.doors.length + (length <= 5.6 ? PLAN.stalls.x.length : 0);
/** A place to stand, nose towards the road. */
export function bay(p: Plot, length: number, pick: number): { x: number; y: number; z: number; tx: number; tz: number } {
  const n = pick % baysFor(length), d = PLAN.doors.length, x = n < d ? PLAN.doors[n] : PLAN.stalls.x[n - d], y = n < d ? FRONT + (length > 7.5 ? 1 : 1.8) + length / 2 : PLAN.stalls.y1 - 0.2 - length / 2; return { ...onMap(p, x, y), y: p.y + rise(p, x, y), tx: -p.tz, tz: p.tx };
}

/** Seconds a shutter takes to roll up, and how near a door a vehicle opens it, in metres across and before or behind it. */
const ROLL = 1.5, ACROSS = 4.8, NEAR = 17, SLATS = 30;
export class Depot {
  readonly group = new THREE.Group(); /** The grass bank from the slab down to the land. It takes the land's own material, which main.ts gives it. */ readonly bank: THREE.Mesh;
  /** How far each shutter is up, 0 to 1. */ readonly open = PLAN.doors.map(() => 0);
  private shutters: { solid: RAPIER.Collider; mesh?: THREE.Mesh; spill?: THREE.Object3D }[]; private lamps: { m: THREE.MeshBasicMaterial; base: THREE.Color; day: number; night: number }[] = []; private dark = 0; private plot: Plot;
  constructor(world: RAPIER.World, R: typeof RAPIER, floor: number, wall: number, land: Land, plot = PLOT) {
    const p = (this.plot = plot), g = this.group; g.position.set(p.x, p.y, p.z); g.rotation.y = Math.atan2(-p.tz, p.tx);
    // In the scene the garage's y runs along -z.
    const body = world.createRigidBody(R.RigidBodyDesc.fixed().setTranslation(p.x, p.y, p.z).setRotation(new THREE.Quaternion().setFromEuler(g.rotation)));
    const add = (d: RAPIER.ColliderDesc, group: number) => world.createCollider(d.setCollisionGroups(group).setFriction(0.5), body), box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, group = wall) => add(R.ColliderDesc.cuboid((x1 - x0) / 2, (z1 - z0) / 2, (y1 - y0) / 2).setTranslation((x0 + x1) / 2, (z0 + z1) / 2, -(y0 + y1) / 2), group);
    // The slab: level under and round the building, bent down to the kerb before it.
    box(B.x0, B.x1, F.y1, B.y1, -2.4, 0, floor); { const rows = [F.y1, F.y1 - PLAN.level, F.y0], v: number[] = [], i: number[] = []; for (const y of rows) for (let k = 0; k <= 10; k++) v.push(F.x0 + k * STEP, rise(p, F.x0 + k * STEP, y), -y); for (let r = 0; r < 2; r++) for (let k = 0; k < 10; k++) { const a = r * 11 + k; i.push(a, a + 11, a + 1, a + 1, a + 11, a + 12); } add(R.ColliderDesc.trimesh(new Float32Array(v), new Uint32Array(i)), floor); }
    // Walls, with the three openings. Over the doors they start a little above what is drawn, so that a double-decker's springs never catch its roof.
    const T = PLAN.inset + PLAN.wall, H = PLAN.high, half = PLAN.door.wide / 2, ends = [-HALF, ...PLAN.doors.flatMap(x => [x - half, x + half]), HALF]; box(-HALF, -HALF + T, -HALF, HALF, 0, H); box(HALF - T, HALF, -HALF, HALF, 0, H); box(-HALF, HALF, HALF - T, HALF, 0, H); for (let k = 0; k < ends.length; k += 2) box(ends[k], ends[k + 1], FRONT, FRONT + T, 0, H); box(-HALF, HALF, FRONT, FRONT + T, PLAN.door.high + 0.25, H); box(-HALF, HALF, -HALF, HALF, H - 0.6, H);
    for (const [x, y] of PLAN.bollards) add(R.ColliderDesc.cylinder(0.525, 0.12).setTranslation(x, 0.525 + rise(p, x, y), -y), wall); for (const [x, y] of PLAN.chargers) box(x - 0.42, x + 0.42, y - 0.28, y + 0.28, 0, 1.95);
    this.shutters = PLAN.doors.map(x => ({ solid: box(x - half, x + half, FRONT + 0.3, FRONT + 0.44, 0, PLAN.door.high) }));
    this.bank = this.grass(land); g.add(this.bank); const { array } = this.bank.geometry.attributes.position; add(R.ColliderDesc.trimesh(new Float32Array(array), new Uint32Array(this.bank.geometry.index!.array)), floor);
  }
  /** Regrades the land round the slab: a bank from its edge, one in 2.2, into the ground. */
  private grass(land: Land): THREE.Mesh {
    const p = this.plot, ring = [[F.x0, F.y0 + 3], [F.x0, B.y1], [B.x1, B.y1], [B.x1, F.y1], [F.x1, F.y1], [F.x1, F.y0 + 3]], out = [[-1, 0], [-1, 1], [1, 1], [1, 1], [1, 1], [1, 0]], v: number[] = [], i: number[] = [];
    for (let e = 0; e < 5; e++) { const [a, b] = [ring[e], ring[e + 1]], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 4); for (let k = e ? 1 : 0; k <= n; k++) { const t = k / n, x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t, side = [b[1] > a[1] ? -1 : b[1] < a[1] ? 1 : 0, b[1] === a[1] ? 1 : 0], o = k === 0 ? out[e] : k === n ? out[e + 1] : side, top = rise(p, x, y), grass = (u: number, w: number) => { const q = onMap(p, u, w); return land.at(q.x, q.z) + GRASS - p.y; }, wide = Math.max(0.4, (top - grass(x + o[0], y + o[1])) * 2.2 + 0.4), ox = x + o[0] * wide, oy = y + o[1] * wide; v.push(x, top - 0.03, -y, ox, grass(ox, oy) - 0.15, -oy); } }
    for (let k = 0; k + 3 < v.length / 3; k += 2) i.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(i); g.computeVertexNormals(); const m = new THREE.Mesh(g); m.receiveShadow = true; m.name = 'Bank'; return m;
  }
  /** Fetches the building as drawn: models/garage/garage.glb. Until then it is solid but unseen. */
  async load() { const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js'); this.wear((await new GLTFLoader().loadAsync(new URL('../../models/garage/garage.glb', import.meta.url).href)).scene); }
  /** Puts the drawn building in place, each part in the game's own materials, by the name of the one it was given in Blender. */
  wear(scene: THREE.Object3D) {
    const flat = { vertexColors: true }, glow = (o: THREE.MeshBasicMaterialParameters, day: number, night: number, name: string) => { const m = new THREE.MeshBasicMaterial(o); m.name = name; this.lamps.push({ m, base: m.color.clone(), day, night }); return m; };
    const mats = new Map<string, THREE.Material>(), make: Record<string, (was: THREE.MeshStandardMaterial) => THREE.Material> = {
      Paint: () => { const m = matt(flat, 0.85, 0.1); m.shadowSide = THREE.DoubleSide; /* the roof is one sheet: both its sides must keep the sun out */ return m; }, Ground: () => matt(flat, 0.9), Lines: () => matt({ ...flat, polygonOffset: true, polygonOffsetFactor: -0.5, polygonOffsetUnits: -2 }), Floor: () => indoors({ ...flat, color: 0xdcd2c4, emissive: 0x25272b }, 0.6), Room: () => glow({ ...flat, side: THREE.DoubleSide }, 2.3, 2, 'Room'),
      Cyan: () => glow({ color: '#00d8e8' }, 1.1, 1.45, 'Cyan'), White: () => glow({ color: '#e6f4ff' }, 1.1, 2.2, 'White'), Sign: was => glow({ map: was.map, transparent: true, depthWrite: false }, 1, 1.25, 'Sign'),
      Wash: () => { const m = glow({ ...flat, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -0.5, polygonOffsetUnits: -4 }, 0, 0.6, 'Wash'); return m; }, Glass: () => matt({ color: 0x0b0f15, transparent: true, opacity: 0.8, side: THREE.DoubleSide }, 0.25), Pane: () => glow({ color: 0x9fd8ea, transparent: true, opacity: 0.09, depthWrite: false }, 1, 1, 'Pane') };
    scene.updateMatrixWorld(true); const all: THREE.Mesh[] = []; scene.traverse(o => { if (o instanceof THREE.Mesh) all.push(o); });
    for (const o of all) {
      const was = o.material as THREE.MeshStandardMaterial, name = was.name; if (!mats.has(name)) mats.set(name, (make[name] ?? make.Paint)(was)); o.material = mats.get(name)!; o.castShadow = name === 'Paint'; o.receiveShadow = !['Cyan', 'White', 'Sign', 'Wash', 'Room', 'Pane'].includes(name);
      if (/^Forecourt/.test(o.name) || /^Forecourt/.test(o.parent?.name ?? '')) { const v = o.geometry.attributes.position; for (let k = 0; k < v.count; k++) v.setY(k, v.getY(k) + rise(this.plot, v.getX(k), -v.getZ(k))); }
      const n = /^Shutter_(\d)/.exec(o.name); if (n) this.shutters[Number(n[1]) - 1].mesh = o; const lit = /^Spill_(\d)/.exec(o.name); if (lit) this.shutters[Number(lit[1]) - 1].spill = o;
    }
    this.group.add(scene); this.night(this.dark); this.open.forEach((_, k) => this.roll(k));
  }
  /** After dark its lights are brighter and fall on the walls and the ground. */
  night(n: number) { this.dark = n; for (const l of this.lamps) { const k = l.day + (l.night - l.day) * n; l.m.color.copy(l.base).multiplyScalar(k); l.m.visible = k > 0; } }
  /** Draws a shutter as far up as it is. Slats that have gone into the drum over the door are left out: the model has them from the bottom up, after the rail. */
  private roll(k: number) { const s = this.shutters[k], up = this.open[k] * PLAN.door.high; s.solid.setEnabled(this.open[k] < 0.35); if (s.spill) s.spill.visible = this.open[k] > 0.3; if (!s.mesh) return; s.mesh.position.y = up; const left = Math.max(1, Math.min(SLATS, Math.floor((PLAN.door.high + 0.35 - up) / (PLAN.door.high / SLATS)))); s.mesh.geometry.setDrawRange(0, 36 + (left - 1) * 24); }
  /** Opens the doors that vehicles stand or drive at, at once if one was just put down there, and closes the others. */
  update(dt: number, vehicles: Iterable<{ x: number; z: number }>, eye?: { x: number; z: number }, draw = 1500) {
    if (eye) { this.group.visible = Math.hypot(eye.x - this.plot.x, eye.z - this.plot.z) < draw; if (!this.group.visible) return; }
    const want = PLAN.doors.map(() => false); for (const o of vehicles) { const q = within(this.plot, o.x, o.z); PLAN.doors.forEach((x, k) => { if (Math.abs(q.x - x) < ACROSS && Math.abs(q.y - FRONT) < NEAR) want[k] = true; }); }
    want.forEach((w, k) => { const to = Math.max(0, Math.min(1, this.open[k] + (w ? dt : -dt) / ROLL)); if (to !== this.open[k]) { this.open[k] = to; this.roll(k); } });
  }
  /** Rolls the doors by a spot up at once: a drive begins there. */
  ready(x: number, z: number) { this.update(ROLL, [{ x, z }]); }
}

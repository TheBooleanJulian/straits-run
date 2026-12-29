import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import { DT, island, land } from './helpers.ts';
import { bay, baysFor, covers, DEPOT, Depot, onMap, PLAN, PLOT, plotOf, rise, roofed, within } from '../src/game/depot.ts';
import { specOf, RIDES } from '../src/vehicle/garage.ts';
import { frameAt } from '@thebooleanjulian/world/roads/strip.ts';
import { GRASS } from '@thebooleanjulian/world/roads/land.ts';
import { GROUP } from '@thebooleanjulian/world/roads/collision.ts';
import { Car, rotate } from '@thebooleanjulian/world/vehicle/car.ts';

const F = PLAN.forecourt, B = PLAN.pad, SPECS = RIDES.map(r => ({ id: r.id, spec: specOf(r) }));
test('the garage keeps the size it was given: 30 by 30 m, about 10 m high, with doors 4.5 m wide and high', () => {
  assert.deepEqual([PLAN.wide, PLAN.deep, PLAN.door.wide, PLAN.door.high], [30, 30, 4.5, 4.5]); assert.ok(PLAN.high > 9.5 && PLAN.tower.high < 10.5);
  for (const { id, spec } of SPECS) assert.ok(spec.body.height < PLAN.door.high && spec.body.width < PLAN.door.wide - 1.5, `${id} does not fit the doors`);
});
test('it stands beside northbound Sengkang East Road on open grass, level with the road, clear of roads, buildings, the footbridge and bus stops', () => {
  const { all, tiles } = island(), h = all.at(DEPOT.x, DEPOT.z, 40).filter(q => q.strip.street?.name === DEPOT.name).sort((a, b) => Math.abs(a.lateral) - Math.abs(b.lateral))[0], p = plotOf(h.strip, h.s); assert.ok(p.tz < -0.5, 'heading north');
  for (const k of ['x', 'y', 'z', 'tx', 'tz'] as const) assert.ok(Math.abs(p[k] - PLOT[k]) < (k === 'x' || k === 'z' ? 1.5 : 0.05), `${k}: ${p[k]} against ${PLOT[k]}`); PLOT.kerb.forEach((v, k) => assert.ok(Math.abs(v - p.kerb[k]) < 0.05, `kerb ${k}: ${p.kerb[k]} against ${v}`));
  for (let x = F.x0; x <= F.x1; x += 1.5) for (let y = F.y0 + 1; y <= B.y1; y += 2) { const q = onMap(PLOT, x, y); if (!covers(PLOT, q.x, q.z)) continue; assert.equal(all.at(q.x, q.z, 0).length, 0, `a road at ${x}, ${y}`); const over = PLOT.y + rise(PLOT, x, y) - land.at(q.x, q.z) - GRASS; assert.ok(over > 0.1 && over < 1.6, `the ground is ${over.toFixed(2)} m under the slab at ${x}, ${y}`); }
  for (const t of tiles.values()) { for (const b of [...t.buildings, ...(t.parts ?? [])]) for (let i = 0; i < b.ring.length; i += 2) assert.ok(!covers(PLOT, b.ring[i], b.ring[i + 1], 3), 'a building in the way'); for (const s of t.stops) assert.ok(!covers(PLOT, s.x, s.z, 5), `bus stop ${s.code} in the way`); for (const d of t.decks) for (const [x, z] of d.pts) assert.ok(!covers(PLOT, x, z, d.wide / 2 + 1), 'a footbridge in the way'); }
  for (let s = h.s + F.x0; s <= h.s + F.x1; s += 2) { const f = frameAt(h.strip, s), q = within(PLOT, f.x, f.z), step = PLOT.y + rise(PLOT, q.x, F.y0) - f.y; assert.ok(step > 0.03 && step < 0.2, `a step of ${step.toFixed(2)} m at ${s}`); assert.ok(Math.abs(q.y + f.half - F.y0 - 0.15) < 0.12, 'the slab meets the kerb'); }
});
test('every vehicle has room where it starts, and nobody who starts there stands in the way of another', () => {
  for (const { id, spec: { body } } of SPECS) for (let k = 0; k < 6; k++) { const b = bay(PLOT, body.length, k), q = within(PLOT, b.x, b.z); for (const e of [-1, 1]) assert.ok(covers(PLOT, b.x + (b.tx * body.length * e) / 2, b.z + (b.tz * body.length * e) / 2), id); assert.ok(roofed(PLOT, b.x, b.z) ? q.y - body.length / 2 > -14.4 && q.y + body.length / 2 < 14 : q.y + body.length / 2 < -16, `${id} at ${k}`); }
  // Straight ahead of each place, all the way to the road, there is no other place.
  for (const L of [4.6, 12.1]) { const at = Array.from({ length: baysFor(L) }, (_, k) => { const b = bay(PLOT, L, k); return within(PLOT, b.x, b.z); }); assert.equal(at.length, L < 6 ? 6 : 3); at.forEach((a, i) => at.forEach((b, k) => assert.ok(i === k || Math.abs(a.x - b.x) > 2.6, `${i} and ${k}`))); }
});

/** The garage with the road before it, and one vehicle put down in a bay. */
function yard(id: string, pick: number) {
  const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 }); world.timestep = DT; const depot = new Depot(world, RAPIER, GROUP.floor, GROUP.wall, land), v: number[] = [], i: number[] = [], road = 15.6;
  for (let k = -2; k <= 14; k++) { const x = F.x0 + (k * (F.x1 - F.x0)) / 10, y = PLOT.y - 0.13 + (k < 0 ? PLOT.kerb[0] : k > 10 ? PLOT.kerb[10] - (k - 10) * 0.043 : PLOT.kerb[k]); for (const d of [0.1, -road]) { const q = onMap(PLOT, x, F.y0 + d); v.push(q.x, y, q.z); } } for (let k = 0; k < 16; k++) { const a = k * 2; i.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
  world.createCollider(RAPIER.ColliderDesc.trimesh(new Float32Array(v), new Uint32Array(i)).setCollisionGroups(GROUP.floor));
  const spec = SPECS.find(s => s.id === id)!.spec, car = new Car(world, spec), b = bay(PLOT, spec.body.length, pick); depot.ready(b.x, b.z); world.step(); car.place(b.x, b.y, b.z, b.tx, b.tz); return { world, depot, car, spec, start: within(PLOT, b.x, b.z) };
}
/** Drives out and left into the nearest lane. Says how close it came to a door post, how far over the road it swung and what it hit. */
function driveOut(id: string, pick: number) {
  const { world, depot, car, spec, start } = yard(id, pick), L = spec.body.length, W = spec.body.width, lane = F.y0 - 2.4, R = L > 7.5 ? 14 : 9, bend = lane + R; let post = 9, roof = 9, far = 0, east = 0, hit = '';
  const want = (y: number, x: number) => { /* a point on the way a little further on */ const g = L > 7.5 ? 6.5 : 4.5; if (y - g > bend) return { x: start.x, y: y - g }; const a = Math.min(Math.PI / 2, Math.max(0, Math.atan2(bend - y, start.x + R - x)) + g / R); return a >= Math.PI / 2 - 0.02 ? { x: Math.max(x, start.x + R) + g, y: lane } : { x: start.x + R - R * Math.cos(a), y: bend - R * Math.sin(a) }; };
  for (let n = 0; n < 120 * 30; n++) {
    const p = car.body.translation(), q = car.body.rotation(), me = within(PLOT, p.x, p.z), fw = rotate(q, { x: 0, y: 0, z: -1 }), rt = rotate(q, { x: 1, y: 0, z: 0 }), up = rotate(q, { x: 0, y: 1, z: 0 });
    const to = want(me.y, me.x), m = onMap(PLOT, to.x, to.y), dx = m.x - p.x, dz = m.z - p.z, a = dx * rt.x + dz * rt.z, f = dx * fw.x + dz * fw.z, v = car.telemetry.forward, turn = Math.atan((2 * a * spec.wheelbase) / (a * a + f * f)); depot.update(DT, [p]);
    car.update(DT, { steer: Math.max(-1, Math.min(1, turn / spec.steerMax)), throttle: v < 4 ? 0.45 : 0, brake: v > 5 ? 0.3 : 0, handbrake: false }); world.step();
    for (const s of [-1, 1]) for (const e of [-1, -0.5, 0, 0.5, 1]) { const c = within(PLOT, p.x + (rt.x * s * W) / 2 + (fw.x * e * L) / 2, p.z + (rt.z * s * W) / 2 + (fw.z * e * L) / 2); if (c.y > -15 && c.y < -14.4) { post = Math.min(post, PLAN.door.wide / 2 - Math.abs(c.x - start.x)); roof = Math.min(roof, PLOT.y + PLAN.door.high - (p.y + (rt.y * s * W) / 2 + (fw.y * e * L) / 2 + up.y * (spec.body.height - spec.cgHeight))); } far = Math.max(far, F.y0 - c.y); if (c.y > F.y0) east = Math.max(east, c.x); }
    for (let k = 0; k < car.body.numColliders(); k++) world.contactPairsWith(car.body.collider(k), o => { if (o.collisionGroups() === GROUP.wall) world.contactPair(car.body.collider(k), o, c => { if (c.numContacts() && c.contactDist(0) < 0) hit ||= `a wall or a post at ${me.x.toFixed(1)}, ${me.y.toFixed(1)}`; }); });
    const along = fw.x * PLOT.tx + fw.z * PLOT.tz; if (me.y < F.y0 && along > 0.985) return { hit, post, roof, far, east, seconds: n * DT };
  }
  return { hit: hit || 'never reached the road', post, roof, far, east, seconds: 30 };
}
test('a car, a double-decker and the longest lorry drive out from every place, through the doors and onto the road, without touching anything', () => {
  const lorry = SPECS.filter(s => /lorry|tanker|rangar|forwerd|refuse/.test(s.id)).sort((a, b) => b.spec.body.length - a.spec.body.length)[0].id;
  for (const id of ['envyro-89d', 'a95-105d', lorry, RIDES[0].id]) for (let k = 0; k < baysFor(SPECS.find(s => s.id === id)!.spec.body.length); k++) {
    const r = driveOut(id, k); console.log(`${id} from ${k}: ${r.post > 8 ? 'outdoors' : `${r.post.toFixed(2)} m beside, ${r.roof.toFixed(2)} m above`}, ${r.far.toFixed(1)} m of the road used, slab to ${r.east.toFixed(1)}, ${r.seconds.toFixed(0)} s`);
    assert.equal(r.hit, '', `${id} from ${k}`); assert.ok(r.post > 0.5, 'close to the post'); assert.ok(r.roof > 0, 'under the lintel'); assert.ok(r.far < 11, 'stays on its side of the road');
  }
});
test('shutters stay shut until a vehicle is at the door, then open before it gets there', () => {
  const { depot, world } = yard(RIDES[0].id, 0); assert.deepEqual(depot.open, [1, 0, 0]); depot.update(5, []); assert.deepEqual(depot.open, [0, 0, 0]);
  const road = onMap(PLOT, 3.35, F.y0 - 3), near = onMap(PLOT, 3.35, -27); depot.update(1, [road]); assert.deepEqual(depot.open, [0, 0, 0], 'passing traffic opens nothing'); depot.update(1.6, [near]); assert.deepEqual(depot.open, [0, 1, 0]); void world;
});

/** The meshes of the .glb by object, with their points in the garage's own measure. */
function model() {
  const f = readFileSync(new URL('../models/garage/garage.glb', import.meta.url)), n = f.readUInt32LE(12), j = JSON.parse(f.subarray(20, 20 + n).toString()), bin = f.subarray(28 + n), out: { name: string; mat: string; v: THREE.Vector3[] }[] = [];
  const read = (k: number) => { const a = j.accessors[k], b = j.bufferViews[a.bufferView], at = (b.byteOffset ?? 0) + (a.byteOffset ?? 0), wide = a.type === 'VEC3' ? 3 : 1, size = a.componentType === 5126 || a.componentType === 5125 ? 4 : 2; return Array.from({ length: a.count * wide }, (_, i) => { const o = at + i * size; return a.componentType === 5126 ? bin.readFloatLE(o) : a.componentType === 5125 ? bin.readUInt32LE(o) : bin.readUInt16LE(o); }); };
  for (const o of j.nodes) { const [x, y, z] = o.translation ?? [0, 0, 0]; for (const p of j.meshes[o.mesh].primitives) { const q = read(p.attributes.POSITION); out.push({ name: o.name, mat: j.materials[p.material].name, v: read(p.indices).map(i => new THREE.Vector3(q[i * 3] + x, -(q[i * 3 + 2] + z), q[i * 3 + 1] + y)) }); } } return { parts: out, bytes: f.length };
}
test('the model matches the plan: its size, clear doorways, shutters that can roll up, and few enough triangles', () => {
  const { parts, bytes } = model(), shell = parts.filter(p => p.name === 'Shell' && p.mat === 'Paint').flatMap(p => p.v), box = new THREE.Box3().setFromPoints(shell);
  for (const [k, v] of [['x', 15], ['y', 15]] as const) assert.ok(Math.abs(box.min[k] + v) < 0.35 && Math.abs(box.max[k] - v) < 0.35, `${k} ${box.min[k]} ${box.max[k]}`); assert.ok(box.max.z < 10.6);
  for (const { name, mat, v } of parts) if (!/^Shutter/.test(name) && mat !== 'Wash') for (let i = 0; i < v.length; i += 3) { const c = v[i].clone().add(v[i + 1]).add(v[i + 2]).divideScalar(3); for (const x of PLAN.doors) assert.ok(!(Math.abs(c.x - x) < 2.2 && c.y > -24 && c.y < -13.3 && c.z > 0.05 && c.z < 4.45), `${name} ${mat} in a doorway at ${c.toArray().map(q => q.toFixed(1))}`); }
  PLAN.doors.forEach((x, k) => { const s = parts.filter(p => p.name === `Shutter_${k + 1}`); assert.equal(s.length, 1, 'one draw'); const v = s[0].v; assert.equal(v.length, 36 + 29 * 24, 'a rail and 29 slats'); for (let i = 36; i < v.length; i += 24) { const zs = v.slice(i, i + 24).map(q => q.z), n = (i - 36) / 24 + 1; assert.ok(Math.min(...zs) > n * 0.15 - 0.01 && Math.max(...zs) < (n + 1) * 0.15 + 0.01, `slat ${n} is out of order`); } assert.ok(Math.abs(v.reduce((a, q) => a + q.x, 0) / v.length - x) < 0.1); });
  const tris = parts.reduce((a, p) => a + p.v.length / 3, 0); console.log(`${tris} triangles, ${parts.length} pieces, ${(bytes / 1024).toFixed(0)} KB`); assert.ok(tris < 9000 && bytes < 1024 * 1024);
});

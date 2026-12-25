import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { island, net } from './helpers.ts';
import type { Building } from '@thebooleanjulian/world/game/cityfile.ts';
import { covers, PLOT } from '../src/game/depot.ts';
import { packTile, unpackTile } from '@thebooleanjulian/world/game/mapfile.ts';
import { areaOf, middleOf, ROOF, roofOver, wallTops } from '@thebooleanjulian/world/game/shapes.ts';
const { tiles } = island(), parts = [...tiles.values()].flatMap(t => t.parts ?? []), plain = [...tiles.values()].flatMap(t => t.buildings), near = (x: number, z: number, r: number) => parts.filter(b => { const [a, c] = middleOf(b.ring); return Math.hypot(a - x, c - z) < r; });
const flat = (r: number[]) => THREE.ShapeUtils.triangulateShape(Array.from({ length: r.length / 2 }, (_, i) => new THREE.Vector2(r[i * 2], r[i * 2 + 1])), []);

test('the finer buildings are there, at heights that make sense, and off the roads', () => {
  assert.ok(parts.length > 9000, `${parts.length} pieces`); assert.ok([...plain, ...parts].filter(b => b.roof).length > 6000); const bad: string[] = [];
  parts.forEach((b, k) => { const base = b.base ?? 0; if (!(b.height >= 1 && b.height < 300 && base < b.height) || b.ring.length < 6 || areaOf(b.ring) <= 0) bad.push(`odd piece at ${b.ring[0]},${b.ring[1]}: ${base} to ${b.height}`); for (let i = 0; i < b.ring.length; i += 2) if (base < 5 && covers(PLOT, b.ring[i], b.ring[i + 1], 1)) bad.push('in the garage');
    if (k % 3 === 0) for (let i = 0; i < b.ring.length; i += 2) for (const h of net.index.at(b.ring[i], b.ring[i + 1], 0.3)) { const up = h.strip.up[h.i]; if (up > -6 && up < b.height + 1 && up + 4.4 > base) bad.push(`on ${h.strip.id}`); } }); assert.deepEqual(bad.slice(0, 8), []);
});
test('landmarks have their own shape and height', () => {
  const tower = near(19578, -2342, 16), top = Math.max(...tower.map(b => b.height)), shaft = tower.filter(b => !b.base), cab = tower.filter(b => (b.base ?? 0) > 50); assert.ok(top > 78 && top < 84, `control tower ${top} m`); assert.ok(Math.max(...cab.map(b => areaOf(b.ring))) > 8 * Math.max(...shaft.map(b => areaOf(b.ring))), 'the cab is far wider than the shaft');
  const one = (shape: number) => parts.filter(b => b.roof?.shape === shape); assert.equal(one(ROOF.ring).length, 1); assert.equal(one(ROOF.wheel).length, 1); assert.equal(one(ROOF.wheel)[0].height, 165); assert.equal(one(ROOF.legs).length, 3); assert.equal(one(ROOF.lotus).length, 1); assert.equal(one(ROOF.shell).length, 2); assert.equal(one(ROOF.tree).length, 12);
  assert.ok(near(5245, 6001, 60).some(b => b.height > 200 && b.base! > 185), 'the SkyPark lies on top'); assert.equal(plain.filter(b => { const [x, z] = middleOf(b.ring); return Math.hypot(x - 3092, z - 6799) < 190 && b.height === 150; }).length, 7, 'the towers under the Pinnacle\'s bridges');
});
test('every shape of roof stands on its outline, looks outwards and reaches its height', () => {
  const box = [0, 0, 20, 0, 20, 10, 0, 10], many = Array.from({ length: 24 }, (_, i) => [Math.cos((i / 24) * Math.PI * 2) * 30, Math.sin((i / 24) * Math.PI * 2) * 30]).flat(), ell = [0, 0, 20, 0, 20, 8, 9, 8, 9, 20, 0, 20];
  for (const [name, shape] of Object.entries(ROOF)) { if (!shape) continue; for (const ring of [box, many, ...(shape === ROOF.gabled || shape === ROOF.slope || shape === ROOF.round ? [ell] : [])]) { if ((shape === ROOF.legs && ring !== box) || (shape === ROOF.lotus && ring !== many)) continue; const tall = shape === ROOF.lotus ? 40 : 9, s = roofOver(ring, { shape, height: tall, way: 60 }, 3, flat), n = s.v.length / 3; assert.ok(n >= 6 && n % 3 === 0 && s.n.length === n * 3 && s.t.length === n * 2, name); assert.ok([...s.v, ...s.n, ...s.t].every(Number.isFinite), `${name} has holes`);
    let hi = -Infinity, turned = 0; for (let i = 0; i < n; i++) hi = Math.max(hi, s.v[i * 3 + 1]); assert.ok(hi > tall * 0.93 + 3 && hi < tall + 4.2, `${name} reaches ${hi}`);
    for (let i = 0; i < n; i += 3) { const p = (k: number) => new THREE.Vector3(...s.v.slice((i + k) * 3, (i + k) * 3 + 3)), face = p(1).sub(p(0)).cross(p(2).sub(p(0))); if (face.dot(new THREE.Vector3(...s.n.slice(i * 3, i * 3 + 3))) < 0) turned++; } assert.equal(turned, 0, `${name}: faces against their normals`); } }
  const w = wallTops(box, { shape: ROOF.gabled, height: 4 }); assert.equal(w.ring.length, 12); assert.equal(Math.max(...w.up), 4);
});
test('the finer buildings survive being packed', () => {
  const b: Building = { kind: 6, height: 57.5, seen: true, ring: [100, 200, 120, 200, 120, 230.5], base: 12.5, roof: { shape: ROOF.slope, height: 3.5, way: 135, across: true }, paint: 0xe9e4ea, top: 0, skin: 2 }, t = [...tiles.values()].find(q => q.parts && q.buildings.length)!, back = unpackTile(packTile({ ...t, parts: [...t.parts!, b] })); assert.deepEqual(back.parts!.at(-1), b); assert.deepEqual(back.buildings, t.buildings); assert.deepEqual(back.streets, t.streets);
});

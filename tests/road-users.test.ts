import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { buildTrailer } from '@thebooleanjulian/world/traffic/bodies.ts';
import { DESIGNS, FIFTH, size, TAXI_MODELS, TRAILERS } from '@thebooleanjulian/world/traffic/designs.ts';
import { frameAt } from '@thebooleanjulian/world/roads/strip.ts';
import { Traffic, type Vehicle } from '@thebooleanjulian/world/traffic/traffic.ts';
import { net, place } from './helpers.ts';

function dice(seed: number) { return () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const run = (id: string, s: number, seed: number, seconds: number, each: (t: Traffic) => void, cars = 70) => {
  const t = new Traffic(net.index, null, dice(seed)), to = place(id, s), f = frameAt(to.strip, to.s), p = { x: f.x, y: f.y + 30, z: f.z, vx: 0, vz: 0, length: 4.3, width: 1.8 }; t.target = cars; t.populate(p, true);
  for (let i = 0; i < seconds * 30; i++) { t.step(1 / 30, p); if (i % 15 === 0) { t.populate(p); each(t); } } return t;
};

test('motorcycles and taxis turn up in the traffic, and taxis wear a fleet colour', () => {
  const seen = new Map<number, Vehicle>(); run('PIE-W', 21500, 11, 60, t => { for (const c of t.cars) seen.set(c.id, c); });
  const all = [...seen.values()], motos = all.filter(c => c.kind.id === 'motorcycle'), taxis = all.filter(c => c.taxi);
  assert.ok(motos.length / all.length > 0.05 && motos.length / all.length < 0.25, `${motos.length} of ${all.length} are motorcycles`);
  assert.ok(taxis.length > 0 && taxis.every(c => c.kind.id === 'saloon' && TAXI_MODELS.some(m => m.id === c.model.id && m.colours.some(o => o.hex === c.taxi!.paint))), 'taxis are saloon-sized taxi models');
  assert.ok(motos.every(c => c.model.group === 'moto' && Math.abs(c.ride) <= 0.8), 'motorcycles ride somewhere in their lane');
});

test('bicycles, e-scooters and scooters are never met on the road network: expressways, slip roads and semi-expressways', () => {
  let bikes = 0; const off = new Set<string>(); for (const [id, s, seed] of [['LBR-E', 2500, 21], ['PIE-W', 21500, 22], ['CTE-S', 8800, 23]] as [string, number, number][]) run(id, s, seed, 60, t => { for (const c of t.cars) { const b = c.model.body, scooter = b.type === 'rider' && b.style === 'scooter'; if (c.kind.id === 'motorcycle' && !scooter) bikes++; if (c.town || scooter) off.add(`${c.model.id} on ${c.strip.id}`); } });
  assert.ok(bikes > 20, `${bikes} motorcycle sightings`); assert.deepEqual([...off], []);
});

test('a prime mover\'s trailer bends behind it and stays coupled', () => {
  let checked = 0, bent = 0; const bad: string[] = [];
  run('PIE-W', 21500, 32, 120, t => { for (const c of t.cars) { const tr = c.trailer; if (!tr || c.loose) continue; checked++;
    const T = TRAILERS[tr.box], k = FIFTH - size(c.model).length / 2, kx = c.x + Math.sin(c.yaw) * k, kz = c.z + Math.cos(c.yaw) * k, front = Math.hypot(kx - (tr.x - Math.sin(tr.yaw) * (T.L / 2 - T.kingpin)), kz - (tr.z - Math.cos(tr.yaw) * (T.L / 2 - T.kingpin)));
    if (front > 0.05) bad.push(`coupling ${front.toFixed(2)} m apart`); let a = Math.abs(c.yaw - tr.yaw); a = Math.min(a, 2 * Math.PI - a); if (a > 0.01) bent++; if (a > 1.2) bad.push(`folded ${a.toFixed(2)} rad`);
    if (!net.index.at(tr.ax, tr.az, 1.5).some(h => Math.abs(h.y - tr.y) < 3)) bad.push(`trailer axles off the road at ${c.strip.id}@${c.s.toFixed(0)}`); } }, 120);
  assert.ok(checked > 50, `${checked} trailer sightings`); assert.ok(bent > 0, 'trailers turn on bends'); assert.deepEqual(bad.slice(0, 5), []);
});

test('trailers and their containers are built to size', () => {
  for (const T of Object.values(TRAILERS)) { const s = buildTrailer(T), box = new THREE.Box3(); for (const g of Object.values(s)) { const p = g.attributes.position; assert.ok(p.count > 0); for (let i = 0; i < p.count; i++) box.expandByPoint(new THREE.Vector3(p.getX(i), p.getY(i), p.getZ(i))); }
    assert.ok(Math.abs(box.max.z - box.min.z - T.L) < 0.1, `${T.box} ft trailer length`); assert.ok(box.max.y > 3.9 && box.max.y < 4.3, `${T.box} ft trailer is ${box.max.y.toFixed(2)} m tall`); assert.ok(box.min.y > -0.01); }
  assert.ok(DESIGNS.filter(d => d.trailer).length >= 2);
});

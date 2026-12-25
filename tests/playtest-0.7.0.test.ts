import { test } from 'node:test';
import assert from 'node:assert/strict';
(globalThis as any).document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => new Proxy({}, { get: () => () => {}, set: () => true }) }) };
const THREE = await import('three');
import { build, buildTrailer } from '@thebooleanjulian/world/traffic/bodies.ts';
import { DESIGNS, TRAILERS } from '@thebooleanjulian/world/traffic/designs.ts';
import { frameAt } from '@thebooleanjulian/world/roads/strip.ts';
import { laneAt, Traffic } from '@thebooleanjulian/world/traffic/traffic.ts';
import { net, place } from './helpers.ts';
const { Interior } = await import('@thebooleanjulian/world/vehicle/interior.ts');
const { TUNER } = await import('@thebooleanjulian/world/vehicle/spec.ts');

test('every vehicle has wheels that can turn, round their own axles', () => {
  for (const [id, r, s] of [...DESIGNS.flatMap(d => [false, true].map(f => [d.id, d.body.r, build(d.body, f)] as const)), ...([20, 40] as const).map(k => [`trailer ${k}`, TRAILERS[k].r, buildTrailer(TRAILERS[k])] as const)]) {
    const p = s.trim.attributes.position, h = s.trim.attributes.hub; assert.ok(h, `${id}: no hubs`); const axles = new Set<number>(); let still = 0;
    for (let i = 0; i < p.count; i++) { if (h.getX(i) <= 0) { still++; continue; } axles.add(Math.round(h.getY(i) * 1000)); assert.ok(Math.abs(h.getX(i) - r) < 1e-5 && Math.hypot(p.getY(i) - h.getX(i), p.getZ(i) - h.getY(i)) < r * 1.03, `${id}: part of a wheel is not on it`); }
    assert.ok(axles.size >= 2 && still > 0, `${id}: ${axles.size} axles`);
  }
});

test('a vehicle that is not rolling does not slide sideways; one that is moves over and turns its wheels', () => {
  let seed = 3; const t = new Traffic(net.index, null, () => (seed = (seed * 16807) % 2147483647) / 2147483647), { strip: st, s } = place('TPE-E', 3000), f = frameAt(st, s), p = { x: f.x, y: f.y + 30, z: f.z, vx: 0, vz: 0, length: 4.6, width: 1.8 };
  t.target = 1; for (let k = 0; k < 50 && !t.cars.some(c => !c.town); k++) t.populate(p, true); const c = t.cars.find(o => !o.town)!; t.cars.length = 0; t.cars.push(c);
  Object.assign(c, { strip: st, s, lane: 1, want: 0, lat: laneAt(st, s, 1), speed: 0, ride: 0, nextLook: 1e9, hazard: false }); (t as any).think = (v: typeof c) => { v.accel = 0; }; const lat = c.lat;
  for (let k = 0; k < 600; k++) t.step(1 / 60, p); assert.equal(c.lat, lat, 'stopped: stays put'); assert.equal(c.rolled ?? 0, 0);
  c.speed = 10; for (let k = 0; k < 360; k++) t.step(1 / 60, p); assert.ok(Math.abs(c.lat - lat) > 3 && Math.abs(c.rolled! - 60) < 1, `moved ${(c.lat - lat).toFixed(1)} m across, rolled ${c.rolled!.toFixed(0)} m`);
});

test('the glass of lorries and buses leans back with the cab, and lies just in front of it', () => {
  for (const d of DESIGNS) if (d.body.type === 'lorry') { // the windscreen is the widest piece of glass near the nose
    const g = build(d.body).trim, p = g.attributes.position, c = g.attributes.color, b = d.body, z0 = -b.L / 2, glass = new THREE.Color(0x0b1118), top: number[] = [], low: number[] = [];
    for (let i = 0; i < p.count; i++) if (Math.abs(c.getX(i) - glass.r) + Math.abs(c.getZ(i) - glass.b) < 1e-4 && Math.abs(p.getX(i)) < b.cab.W / 2 - 0.05 && p.getZ(i) < z0 + b.cab.slope + 0.3) (p.getY(i) > (b.cab.screen + b.cab.H) / 2 ? top : low).push(p.getZ(i));
    assert.ok(top.length && low.length && Math.min(...top) > Math.min(...low) + b.cab.slope * 0.5, `${d.id}: windscreen top at ${Math.min(...top).toFixed(2)}, foot at ${Math.min(...low).toFixed(2)}`); }
});

test('from the driver\'s seat, both dials and the warning lamps show through the steering wheel', () => {
  const car = new Interior(TUNER), at = (y: number) => y - TUNER.cgHeight; car.group.visible = true; car.group.updateMatrixWorld(true);
  const ray = new THREE.Raycaster(), D = car.eye.x; ray.far = 5; let hidden = 0, all = 0; const what: string[] = [];
  const look = (x: number, y: number, z: number) => { const to = new THREE.Vector3(x, at(y), z), d = to.clone().sub(car.eye); ray.set(car.eye, d.clone().normalize()); const hit = ray.intersectObject(car.group, true)[0]; all++; if (hit && hit.distance < d.length() - 0.012) { hidden++; what.push(`${(x - D).toFixed(2)},${y.toFixed(2)}`); } };
  for (const x of [-0.078, 0.078]) for (let k = 0; k < 24; k++) for (const r of [0.02, 0.047]) look(D + x + Math.cos((k / 12) * Math.PI) * r, 0.965 + Math.sin((k / 12) * Math.PI) * r, -0.5845);
  for (let k = -4; k <= 4; k++) look(D + k * 0.024, 0.896, -0.5735);
  assert.ok(hidden / all < 0.04, `${hidden} of ${all} hidden: ${what.join(' ')}`);
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { frameAt } from '@thebooleanjulian/world/roads/strip.ts';
import { laneAt, Traffic, type Vehicle } from '@thebooleanjulian/world/traffic/traffic.ts';
import { TUNER } from '@thebooleanjulian/world/vehicle/spec.ts';
import { DT, land, net, place, setup, start } from './helpers.ts';

function dice(seed: number) { return () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
/** True when two vehicles' footprints overlap by more than a few centimetres. */
function overlap(a: Vehicle, b: Vehicle): boolean {
  if (Math.abs(a.y - b.y) > 2.5 || Math.hypot(a.x - b.x, a.z - b.z) > (a.length + b.length) / 2) return false;
  const box = (c: Vehicle) => { const f = [-Math.sin(c.yaw), -Math.cos(c.yaw)], r = [-f[1], f[0]]; return { f, r, l: c.length / 2 - 0.05, w: c.width / 2 - 0.05 }; }, A = box(a), B = box(b), dx = b.x - a.x, dz = b.z - a.z;
  return [A.f, A.r, B.f, B.r].every(n => { const reach = (o: typeof A) => Math.abs(o.f[0] * n[0] + o.f[1] * n[1]) * o.l + Math.abs(o.r[0] * n[0] + o.r[1] * n[1]) * o.w; return Math.abs(dx * n[0] + dz * n[1]) < reach(A) + reach(B); });
}

test('traffic keeps to the road and never drives through itself', () => {
  const crashes: string[] = [], lost: string[] = [], strayed: string[] = []; let moved = 0, exits = 0, changes = 0, most = 0, jam = 0; const where = new Map<string, number>();
  const runs: [string, number, number][] = process.env.SOAK ? [['TPE-E', 6900, +process.env.SOAK], ['KPE-S', 1200, +process.env.SOAK + 50], ['BKE-S', 6000, +process.env.SOAK + 60], ['PIE-W', 21500, +process.env.SOAK + 70], ['CTE-S', 9000, +process.env.SOAK + 80]] : [['TPE-E', 6900, 1], ['KPE-S', 700, 2], ['PIE-W', 21500, 3], ['AYE-E', 12000, 4], ['CTE-S', 9000, 5], ['BKE-S', 6000, 6]]; // SOAK=n tries other random traffic
  for (const [id, s, seed] of runs) {
    const t = new Traffic(net.index, null, dice(seed)), to = place(id, s), f = frameAt(to.strip, to.s), p = { x: f.x, y: f.y + 30, z: f.z, vx: 0, vz: 0, length: 4.3, width: 1.8 }; t.target = Number(process.env.CARS ?? 56); t.populate(p, true); most = Math.max(most, t.cars.length);
    const lanes = new Map<number, number>(), bad = new Set<string>();
    for (let i = 0; i < 150 * 30; i++) {
      t.step(1 / 30, p); if (i % 15 === 0) t.populate(p);
      if (i % 3 === 0) for (const c of t.cars) { moved += c.speed; if (c.strip.kind === 'ramp') exits++; if (lanes.has(c.id) && lanes.get(c.id) !== c.want) changes++; lanes.set(c.id, c.want); if (c.still > 20) { jam++; const k = `${c.strip.id}@${Math.round(c.s / 20) * 20} lane ${c.lane}>${c.want}`; where.set(k, (where.get(k) ?? 0) + 1); }
        if (!net.index.at(c.x, c.z, 0).some(h => Math.abs(h.y - c.y) < 0.6)) (c.town ? strayed : lost).push(`${id}: ${c.strip.id}@${c.s.toFixed(0)}`);
        for (const o of t.cars) if (o.id > c.id && overlap(c, o)) bad.add(`${id}: ${c.kind.id} ${c.strip.id}@${c.s.toFixed(0)} lat ${c.lat.toFixed(1)} v ${c.speed.toFixed(0)} / ${o.kind.id} ${o.strip.id}@${o.s.toFixed(0)} lat ${o.lat.toFixed(1)} v ${o.speed.toFixed(0)}`); }
    }
    crashes.push(...bad);
  }
  assert.deepEqual([crashes.slice(0, 8), crashes.length], [[], 0]); assert.deepEqual(lost.slice(0, 5), []); assert.ok(strayed.length <= 3, `bicycles off the road: ${strayed.slice(0, 5)}`); // a bicycle can clip the inside of a junction's corner for a moment
  assert.ok(most > 25 && moved > 0 && exits > 20 && changes > 5, JSON.stringify({ most, exits, changes })); assert.equal(jam, 0, `stuck: ${[...where].sort((a, b) => b[1] - a[1]).slice(0, 8).map(w => w.join(' x')).join(', ')}`);
});
test('new traffic never appears close to a moving player', () => {
  const t = new Traffic(net.index, null, dice(5)), to = place('TPE-E', 2000), st = to.strip; t.target = 36; let s = to.s; const seen = new Set<number>();
  for (let i = 0; i < 60 * 30; i++) { s += 55 / 30; const f = frameAt(st, s), p = { x: f.x, y: f.y + 30, z: f.z, vx: f.tx * 55, vz: f.tz * 55, length: 4.3, width: 1.8 }; if (i % 15 === 0) t.populate(p, i === 0);
    for (const c of t.cars) if (!seen.has(c.id)) { seen.add(c.id); if (i) assert.ok(Math.hypot(c.x - f.x, c.z - f.z) > 300, `appeared ${Math.hypot(c.x - f.x, c.z - f.z).toFixed(0)} m away`); } t.step(1 / 30, p); }
  assert.ok(seen.size > 40);
});
test('hitting traffic knocks it aside and leaves both on the road', () => {
  const { strip: st, s } = place('TPE-E', 3000), room = setup(), { world, car } = room, t = new Traffic(net.index, world, dice(9)); start(room, st, s, 50, laneAt(st, s, 1)); t.target = 30;
  const at = () => { const p = car.body.translation(), v = car.body.linvel(); return { x: p.x, y: p.y, z: p.z, vx: v.x, vz: v.z, length: TUNER.body.length, width: TUNER.body.width }; }; t.populate(at(), true);
  const c = t.cars.find(o => !o.town && o.kind.id === 'saloon')!, lat = laneAt(st, s + 60, 1), g = frameAt(st, s + 60); Object.assign(c, { strip: st, s: s + 60, lat, lane: 1, want: 1, speed: 20, x: g.x - g.tz * lat, z: g.z + g.tx * lat }); let hit = false, top = 0;
  for (let i = 0; i < 6 / DT; i++) { if (i % 30 === 0) room.near(at().x, at().z); car.update(DT, { steer: 0, throttle: 0.3, brake: 0, handbrake: false }); t.step(DT, at()); world.step(); t.after(); hit ||= c.loose; top = Math.max(top, at().y - land.at(at().x, at().z)); }
  assert.ok(hit, 'the crash was noticed'); assert.ok(top < 6, `player was thrown to ${top.toFixed(1)} m`);
  // Hit from behind: its tail is crushed, and its collision box is shorter to match (dents.ts).
  assert.ok((c.dents?.rear ?? 0) > 0.05, `tail crushed by ${(c.dents?.rear ?? 0).toFixed(2)} m`); assert.ok((c.dents?.front ?? 0) < (c.dents?.rear ?? 0), 'the nose less than the tail');
  if (c.body) { const half = (c.body.collider(0).shape as unknown as { halfExtents: { z: number } }).halfExtents.z; assert.ok(half < c.length / 2 - 0.15, `box half length ${half.toFixed(2)} for a ${c.length.toFixed(2)} m body`); }
  for (const [n, x, y, z] of [['player', at().x, at().y, at().z], ['traffic', c.x, c.y, c.z]] as [string, number, number, number][]) assert.ok(net.index.at(x, z, 1).some(h => y > h.y - 0.4 && y < h.y + 2.5), `${n} left the road`);
  world.free();
});

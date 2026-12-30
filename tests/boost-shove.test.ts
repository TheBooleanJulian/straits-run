import { test } from 'node:test';
import assert from 'node:assert/strict';
import { frameAt } from '@thebooleanjulian/world/roads/strip.ts';
import { laneAt, Traffic, type Vehicle } from '@thebooleanjulian/world/traffic/traffic.ts';
import { SHOVE } from '@thebooleanjulian/world/traffic/shove.ts';
import { TUNER } from '@thebooleanjulian/world/vehicle/spec.ts';
import { DT, net, place, setup, start } from './helpers.ts';

function dice(seed: number) { return () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
interface At { x: number; y: number; z: number; vx: number; vz: number; length: number; width: number; boost?: boolean; mass?: number }

/** Ram a traffic vehicle at 50 m/s on the TPE, with or without the boost, and run until the outcome. */
function ram(boost: boolean, kind: 'saloon' | 'motorcycle' = 'saloon') {
  const { strip: st, s } = place('TPE-E', 3000), room = setup(), { world, car } = room, t = new Traffic(net.index, world, dice(9));
  start(room, st, s, 50, laneAt(st, s, 1)); t.target = 30;
  const at = (): At => { const p = car.body.translation(), v = car.body.linvel(); return { x: p.x, y: p.y, z: p.z, vx: v.x, vz: v.z, length: TUNER.body.length, width: TUNER.body.width, boost, mass: TUNER.mass }; };
  t.populate(at(), true);
  const c = t.cars.find(o => !o.town && (kind === 'saloon' ? o.kind.id === 'saloon' : o.kind.id === 'motorcycle'))!;
  const lat = laneAt(st, s + 60, 1), g = frameAt(st, s + 60);
  Object.assign(c, { strip: st, s: s + 60, lat, lane: 1, want: 1, speed: 20, x: g.x - g.tz * lat, z: g.z + g.tx * lat });
  let hit = false, first: NonNullable<Vehicle['shove']> | undefined, dents = 0, sparks = 0, peak = 0;
  for (let i = 0; i < 12 / DT; i++) {
    if (i % 30 === 0) room.near(at().x, at().z);
    car.update(DT, { steer: 0, throttle: 0.3, brake: 0, handbrake: false });
    t.step(DT, at()); world.step(); t.after();
    if (!hit && (c.loose || c.shove)) hit = true;
    if (!first && c.shove) { first = { ...c.shove }; peak = Math.hypot(first.vx, first.vz); }
    if (c.shove) peak = Math.max(peak, Math.hypot(c.shove.vx, c.shove.vz));
    if (c.shove) dents = Math.max(dents, (c.dents?.front ?? 0) + (c.dents?.rear ?? 0) + (c.dents?.left ?? 0) + (c.dents?.right ?? 0));
    for (const b of t.bangs) if (b.own && b.hard >= 3) sparks++;
    t.bangs.length = 0;
    if (hit && !t.cars.includes(c)) break;
    if (hit && !c.loose && !c.shove) break;
  }
  world.free();
  return { t, c, hit, first, dents, sparks, peak, stillThere: t.cars.includes(c) };
}

test('a normal hit on traffic still just slides it, as before', () => {
  const r = ram(false);
  assert.ok(r.hit, 'the crash was noticed'); assert.equal(r.first, undefined, 'no ragdoll without the boost');
  assert.ok(Math.abs(r.c.roll) < 0.01 && r.c.shove === undefined);
});

test('a boosted hit shoves and damages a car, then it recovers or is removed', () => {
  const r = ram(true);
  assert.ok(r.first, 'the boost started a shove'); assert.ok(['tumble', 'skid'].includes(r.first!.phase));
  assert.ok(r.first!.vy > 0 || r.first!.phase === 'skid');
  assert.ok(r.peak <= SHOVE.maxSpeed + 1e-6, `speed is capped (${r.peak.toFixed(1)} m/s)`);
  assert.ok(r.dents > 0.02, `dents left a mark (${r.dents.toFixed(2)} m)`);
  assert.ok(r.sparks > 0, 'a strong bang was raised for sparks and sound');
  if (r.stillThere) { assert.equal(r.c.shove, undefined); assert.ok(!r.c.loose); assert.ok(Math.abs(r.c.roll) < 0.1); assert.ok(net.index.at(r.c.x, r.c.z, 1).some(h => Math.abs(h.y - r.c.y) < 1.5), 'recovered onto the road'); }
});

test('a boosted hit sends a motorcycle down on its side and clears it away', () => {
  const r = ram(true, 'motorcycle');
  assert.ok(r.first, 'the motorcycle was shoved'); assert.equal(r.dents, 0, 'two-wheelers are not dented');
  assert.ok(r.sparks > 0); assert.equal(r.stillThere, false, 'it is removed after resting');
});

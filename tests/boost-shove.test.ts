import { test } from 'node:test';
import assert from 'node:assert/strict';
import { frameAt } from '@thebooleanjulian/world/roads/strip.ts';
import { KINDS, laneAt, RIDERS, Traffic, type Vehicle } from '@thebooleanjulian/world/traffic/traffic.ts';
import { beginShove, SHOVE, shoveImpulse, stepShove, type ShoveTarget } from '@thebooleanjulian/world/traffic/shove.ts';
import { TUNER } from '@thebooleanjulian/world/vehicle/spec.ts';
import { DT, net, place, setup, start } from './helpers.ts';

function dice(seed: number) { return () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
interface At { x: number; y: number; z: number; vx: number; vz: number; length: number; width: number; boost?: boolean; mass?: number }

/** Ram a traffic vehicle at 50 m/s on the TPE, with or without the boost, and run until the outcome. Then, for `after` seconds more, the player waits `away` metres from it. */
function ram(boost: boolean, kind: 'saloon' | 'van' | 'lorry' | 'bus' | 'motorcycle' = 'saloon', after = 0, away = 0) {
  const { strip: st, s } = place('TPE-E', 3000), room = setup(), { world, car } = room, t = new Traffic(net.index, world, dice(9));
  start(room, st, s, 50, laneAt(st, s, 1)); t.target = 30;
  const at = (): At => { const p = car.body.translation(), v = car.body.linvel(); return { x: p.x, y: p.y, z: p.z, vx: v.x, vz: v.z, length: TUNER.body.length, width: TUNER.body.width, boost, mass: TUNER.mass }; };
  t.populate(at(), true);
  const c = t.cars.find(o => !o.town && o.kind.id === kind)!; assert.ok(c, `a ${kind} is about`);
  const lat = laneAt(st, s + 60, 1), g = frameAt(st, s + 60);
  Object.assign(c, { strip: st, s: s + 60, lat, lane: 1, want: 1, speed: 20, x: g.x - g.tz * lat, z: g.z + g.tx * lat });
  let hit = false, first: NonNullable<Vehicle['shove']> | undefined, dents = 0, sparks = 0, peak = 0;
  for (let i = 0; i < 25 / DT; i++) {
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
  const rested = { x: c.x, z: c.z }; for (let i = 0; i < after / DT; i++) { if (i % 30 === 0) room.near(c.x, c.z); t.step(DT, { x: rested.x + away, y: c.y, z: rested.z, vx: 0, vz: 0, length: TUNER.body.length, width: TUNER.body.width }); world.step(); t.after(); }
  const moved = Math.hypot(c.x - rested.x, c.z - rested.z), sane = t.cars.every(o => [o.x, o.y, o.z, o.yaw, o.speed, o.vx, o.vz].every(Number.isFinite)), moving = t.cars.filter(o => !o.loose && o.speed > 8).length;
  world.free();
  return { t, c, moved, sane, moving, hit, first, dents, sparks, peak, stillThere: t.cars.includes(c) };
}

test('a normal hit on traffic still just slides it, as before', () => {
  const r = ram(false);
  assert.ok(r.hit, 'the crash was noticed'); assert.equal(r.first, undefined, 'no ragdoll without the boost');
  assert.ok(Math.abs(r.c.roll) < 0.01 && r.c.shove === undefined);
});

test('a boosted hit shoves and damages a car, then it drives on or stays where it stopped', () => {
  const r = ram(true);
  assert.ok(r.first, 'the boost started a shove'); assert.ok(['tumble', 'skid'].includes(r.first!.phase));
  assert.ok(r.first!.vy > 0 || r.first!.phase === 'skid');
  assert.ok(r.peak > 22, `thrown on faster than the 20 m/s it was doing (${r.peak.toFixed(1)} m/s)`); assert.ok(r.peak <= SHOVE.maxTotal + 1e-6, `speed is capped (${r.peak.toFixed(1)} m/s)`);
  assert.ok(r.dents > 0.02, `dents left a mark (${r.dents.toFixed(2)} m)`);
  assert.ok(r.sparks > 0, 'a strong bang was raised for sparks and sound');
  assert.ok(r.stillThere, 'it is never taken away'); if (!r.c.shove) { assert.ok(!r.c.loose); assert.ok(Math.abs(r.c.roll) < 0.1); assert.ok(net.index.at(r.c.x, r.c.z, 1).some(h => Math.abs(h.y - r.c.y) < 1.5), 'recovered onto the road'); }
});

test('a boosted hit sends a motorcycle down on its side and leaves it there', () => {
  const r = ram(true, 'motorcycle');
  assert.ok(r.first, 'the motorcycle was shoved'); assert.equal(r.dents, 0, 'two-wheelers are not dented');
  assert.ok(r.sparks > 0); assert.ok(r.stillThere, 'it is never taken away'); assert.equal(r.c.shove?.phase, 'rest'); assert.equal(Math.abs(r.c.roll), Math.PI / 2);
});

const target = (id: string): ShoveTarget => { const k = [...KINDS, ...Object.values(RIDERS)].find(o => o.id === id)!; return { mass: k.mass, length: k.length, width: k.width, height: k.height, twoWheel: id === 'motorcycle', heavy: id === 'lorry' || id === 'bus' }; };
const blow = { speed: 40, x: 1, z: 0, yaw: 0, side: 0.5 };

test('the heavier the vehicle, the smaller the impulse, and every impulse is bounded', () => {
  const v = (id: string, speed = 40) => { const i = shoveImpulse(target(id), { ...blow, speed }); return Math.hypot(i.vx, i.vz); };
  assert.ok(v('saloon') >= v('van') && v('van') > v('lorry') && v('lorry') > v('bus') && v('bus') > 0.5, ['saloon', 'van', 'lorry', 'bus'].map(k => `${k} ${v(k).toFixed(1)}`).join(', '));
  for (const id of ['saloon', 'van', 'lorry', 'bus', 'motorcycle']) for (const speed of [0, 20, 90, 1e6]) { const i = shoveImpulse(target(id), { ...blow, speed }); assert.ok(Math.hypot(i.vx, i.vz) <= SHOVE.maxSpeed + 1e-9 && i.vy <= SHOVE.maxLift && [i.yawRate, i.pitchRate, i.rollRate].every(r => Math.abs(r) <= SHOVE.maxSpin)); }
});

test('every kind of vehicle settles: heavy ones on their wheels, two-wheelers on their side', () => {
  for (const id of ['saloon', 'van', 'lorry', 'bus', 'motorcycle']) {
    const s = beginShove(target(id), blow, { x: 0, z: 0, yaw: 0, pitch: 0, roll: 0, vz: -20 }); for (let i = 0; i < 15 * 60 && s.phase !== 'rest'; i++) stepShove(s, 1 / 60);
    assert.equal(s.phase, 'rest', id); assert.deepEqual([s.vx, s.vz, s.lift, s.yawRate, s.pitchRate, s.rollRate], [0, 0, 0, 0, 0, 0]);
    if (id === 'lorry' || id === 'bus') assert.equal(s.restRoll, 0, id); if (id === 'motorcycle') assert.equal(Math.abs(s.restRoll), Math.PI / 2);
  }
});

for (const kind of ['van', 'lorry', 'bus'] as const) test(`a boosted hit on a ${kind} in traffic is stable and leaves the traffic driving`, () => {
  const r = ram(true, kind); assert.ok(r.first, 'it was shoved'); assert.ok(r.peak <= SHOVE.maxTotal + 1e-6); assert.ok(r.dents > 0.02 && r.sparks > 0);
  assert.ok(r.stillThere, 'it is never taken away'); assert.ok(r.c.shove ? r.c.shove.phase === 'rest' : !r.c.loose, 'driving on or at rest'); assert.ok(r.sane, 'no vehicle was thrown to nowhere'); assert.ok(r.moving > 5, `${r.moving} vehicles still driving`);
});

for (const away of [15, 150]) test(`a shoved vehicle that has stopped is not despawned, with the player ${away} m away`, () => {
  const r = ram(true, 'motorcycle', 40, away); assert.ok(r.stillThere, 'still there 40 s later'); assert.ok(r.c.shove!.rest > 30, 'at rest all that time'); assert.ok(r.moved < 1e-6, 'where it stopped');
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import RAPIER from '@dimforge/rapier3d-compat';
import { DESIGNS, pick, size } from '@thebooleanjulian/world/traffic/designs.ts';
import { FRAMES, SHELLS } from '@thebooleanjulian/world/vehicle/shell.ts';
import { RIVALS } from '@thebooleanjulian/world/traffic/rivals.ts';
import { GROUP } from '@thebooleanjulian/world/roads/collision.ts';
import { Car } from '@thebooleanjulian/world/vehicle/car.ts';
import { asSeen, MAKES, OWN, OWN_HYBRID_ID, RIDES, rideName, rideOf, specOf, standIn, twoWheeled, voiceOf } from '../src/vehicle/garage.ts';
import { ratings, RATINGS, sprint, topSpeed } from '@thebooleanjulian/world/vehicle/ratings.ts';
import { voiceFor } from '@thebooleanjulian/world/audio/engines.ts';
import { TUNER } from '@thebooleanjulian/world/vehicle/spec.ts';
await RAPIER.init();
const STEP = 1 / 120;
const flat = () => { const w = new RAPIER.World({ x: 0, y: -9.81, z: 0 }); w.timestep = STEP; w.createCollider(RAPIER.ColliderDesc.cuboid(4000, 1, 4000).setTranslation(0, -1, 0).setCollisionGroups(GROUP.floor)); w.step(); return w; };

test('the garage holds every vehicle in the game once, each with a name', () => {
  assert.equal(new Set(RIDES.map(r => r.id)).size, RIDES.length); for (const d of DESIGNS) assert.ok(RIDES.some(r => r.design === d), d.id); assert.ok(RIDES.some(r => r.id === OWN_HYBRID_ID)); for (const r of RIDES) assert.ok(r.name.length > 3);
  assert.equal(rideOf('nothing like this').id, OWN); assert.equal(specOf(rideOf(OWN)), TUNER); assert.equal(RIDES.filter(r => r.group === 'race').length, 5);
});

test('every vehicle can be driven: it pulls away, stays upright through a turn, reaches a speed that suits it, and stops', () => {
  const world = flat(), car = new Car(world, TUNER), run = (s: number, c: { steer?: number; throttle?: number; brake?: number }) => { for (let i = 0; i < s / STEP; i++) { car.update(STEP, { steer: 0, throttle: 0, brake: 0, handbrake: false, ...c }); world.step(); } }, bad: string[] = [];
  for (const r of RIDES) {
    const s = specOf(r); car.swap(s); car.place(0, 0, 0, 0, -1); run(1, {}); const ride = car.body.translation().y - s.cgHeight; if (Math.abs(ride) > 0.08) bad.push(`${r.id} sits ${ride.toFixed(2)} m off the road`);
    run(4, { throttle: 1 }); const v4 = car.telemetry.speed; run(3, { throttle: 0.5, steer: 0.6 }); const q = car.body.rotation(), up = 1 - 2 * (q.x * q.x + q.z * q.z); if (up < 0.93) bad.push(`${r.id} leans over in a turn: ${up.toFixed(2)}`);
    run(45, { throttle: 1 }); const top = car.telemetry.speed; run(14, { brake: 0.8 }); if (v4 < 3.5) bad.push(`${r.id} is slow away: ${v4.toFixed(1)} m/s after 4 s`);
    const heavy = r.group === 'lorry' || r.group === 'bus', most = heavy ? 29 : r.group === 'cycle' ? 13 : r.group === 'pmd' ? 9 : r.group === 'sport' ? 100 : 90, least = heavy ? 20 : r.group === 'cycle' ? 7 : r.group === 'pmd' ? 5 : r.id === OWN ? 50 : r.group === 'moto' ? 28 : 34; /* a real 125 cc motorcycle does about 105 km/h */ if (top > most || top < least) bad.push(`${r.id} tops out at ${top.toFixed(1)} m/s`);
  }
  assert.deepEqual(bad, []);
});

test('the stand-in the fleet draws has the size and paint of its model', () => {
  for (const r of RIDES) if (r.design) { const v = standIn(r), s = specOf(r); assert.equal(v.length, s.body.length); assert.equal(v.model, r.design); assert.ok(DESIGNS.includes(v.model) || RIVALS.some(o => o.design === v.model), `${r.id} would not be drawn`); if (r.paint) assert.equal(v.paint, r.paint); assert.equal(twoWheeled(r.design.group), s.shape === 'thin'); }
});

test('electric vehicles have one gear, pull at once, and slow themselves by giving power back; hybrids do some of each', () => {
  const world = flat(), car = new Car(world, TUNER), run = (s: number, c: { throttle?: number; brake?: number }) => { let gears = 0; for (let i = 0; i < s / STEP; i++) { car.update(STEP, { steer: 0, throttle: 0, brake: 0, handbrake: false, ...c }); world.step(); gears = Math.max(gears, car.telemetry.gear); } return gears; };
  const pull = (id: string) => { car.swap(specOf(rideOf(id))); car.place(0, 0, 0, 0, -1); run(1, {}); const g = run(1.5, { throttle: 1 }); return { g, v: car.telemetry.speed }; }, find = (power: string) => RIDES.find(r => r.design?.power === power && r.group === 'saloon')!.id;
  const petrol = pull(find('petrol')), ev = pull(find('ev')); assert.equal(ev.g, 1); assert.ok(ev.v > petrol.v * 1.15, `${ev.v} against ${petrol.v}`); assert.ok(car.charge > 0.95);
  run(6, { throttle: 1 }); assert.equal(car.telemetry.gear, 1); const v = car.telemetry.speed; run(2, {}); assert.ok(car.telemetry.speed < v - 3.5, 'lifting off slows it'); assert.ok(car.charge < -0.4 && car.charge > -0.6); run(0.5, { brake: 1 }); assert.ok(car.charge < -0.9); for (let k = 0; k < 200 && car.telemetry.forward > 0.5; k++) run(0.05, { brake: 1 }); car.body.setLinvel({ x: 0, y: 0, z: 0 }, true); run(0.5, {}); assert.ok(car.charge > -0.2, 'nothing to give back at a standstill');
  pull(find('hybrid')); run(6, { throttle: 1 }); assert.ok(car.telemetry.gear > 1); run(1, {}); assert.ok(car.charge < -0.3); pull(find('petrol')); run(3, { throttle: 1 }); run(1, {}); assert.equal(car.charge < -0.3, false);
});

test('ratings are out of 10 and put the obvious ones the right way round', () => {
  const q = (id: string) => ratings(specOf(rideOf(id))); for (const r of RIDES) for (const n of RATINGS) { const v = ratings(specOf(r))[n]; assert.ok(v >= 1 && v <= 10, `${r.id} ${n} ${v}`); }
  const race = q(RIDES.find(r => r.group === 'race')!.id), bus = q(RIDES.find(r => r.group === 'bus')!.id), cycle = q(RIDES.find(r => r.group === 'cycle')!.id), ev = q(RIDES.find(r => r.design?.power === 'ev' && r.group === 'saloon')!.id), petrol = q(RIDES.find(r => r.design?.power === 'petrol' && r.group === 'saloon')!.id);
  assert.ok(race['Top speed'] > petrol['Top speed'] && petrol['Top speed'] > bus['Top speed'] && bus['Top speed'] > cycle['Top speed']); assert.ok(race.Handling > petrol.Handling && petrol.Handling > bus.Handling); assert.ok(ev.Acceleration > petrol.Acceleration && petrol.Acceleration > bus.Acceleration); assert.ok(cycle.Power < 2); assert.ok(sprint(TUNER) < 5 && topSpeed(TUNER) > 60);
});

test('a model sold with several powertrains is several vehicles, each with its own figures and sound', () => {
  const by = new Map<string, typeof RIDES>(); for (const r of RIDES) if (r.variant) { const k = `${r.make} ${r.model}`; by.set(k, [...(by.get(k) ?? []), r]); } assert.ok([...by.values()].filter(l => l.length > 1).length > 12);
  for (const [name, l] of by) { assert.equal(new Set(l.map(r => voiceOf(r))).size, l.length, name); assert.equal(new Set(l.map(r => `${specOf(r).mass}/${topSpeed(specOf(r)).toFixed(1)}/${sprint(specOf(r)).toFixed(2)}`)).size, l.length, name); }
  const petrol = rideOf(OWN), hybrid = rideOf(OWN_HYBRID_ID); for (const r of RIDES) if (r.variant) { const v = topSpeed(specOf(r)) * 3.6; assert.ok(Math.abs(v / r.variant.top - 1) < 0.05, `${r.id} does ${v} km/h`); } assert.equal(petrol.name, 'Doyoda Aldis 1.6L Petrol'); assert.equal(hybrid.name, 'Doyoda Aldis 1.8L Hybrid'); assert.equal(specOf(hybrid).motor, 'hybrid'); assert.deepEqual(specOf(hybrid).body, TUNER.body); assert.ok(asSeen(hybrid).design);
});

test('every vehicle has a voice the world package knows, a make it is listed under, and an id the server takes', () => {
  for (const r of RIDES) { const v = voiceOf(r); if (v) assert.ok(voiceFor(v, r.id)); else assert.equal(r.power, 'none', r.id); assert.match(r.id, /^[a-z0-9-]{1,32}$/); } assert.equal(MAKES.flatMap(m => m.rides).length, RIDES.length); assert.equal(MAKES[0].name, 'Doyoda');
});

test('a vehicle chosen before the split still opens, and its old times are named apart', () => {
  assert.equal(rideOf('cyvic').id, 'cyvic-16'); assert.equal(rideOf('taxi-pryus').group, 'taxi'); assert.equal(rideName('cyvic'), 'Honta Cyvic (Legacy)'); assert.equal(rideName('cyvic-16'), 'Honta Cyvic 1.6L Petrol');
  for (const [old, now, name] of [['cyvic-15t', 'cyvicfe-15t', 'Honta Cyvic 1.5L Turbo Petrol'], ['vesel-15h', 'vesel2-15h', 'Honta Vesel 1.5L Hybrid'], ['vesel-15', 'vesel2-15', 'Honta Vesel 1.5L Petrol'], ['hyace-30d', 'hyace-30dl', 'Doyoda Hyace 3.0L Diesel'], ['hyace-27', 'hyace-27l', 'Doyoda Hyace 2.7L Petrol']]) { assert.equal(rideOf(old).id, now); assert.equal(rideName(old), `${name} (Legacy)`); assert.ok(!RIDES.some(r => r.id === old)); }
  assert.equal(rideOf('taxi-pryus-18h').id, 'taxi-pryus50-18h'); assert.equal(rideOf('taxi-pryus').id, 'taxi-pryus50-18h'); assert.equal(rideName('taxi-pryus-18h'), 'Doyoda Pryus Taxi 1.8L Hybrid (Legacy)');
});

test('the electric Konna is listed with the others and has its own nose, and the taxi-only models are listed only as taxis', () => {
  const ev = rideOf('konna-ev'); assert.equal(ev.name, 'Hyunday Konna Electric'); assert.equal(ev.model, 'Konna'); assert.equal(ev.design!.id, 'konna_ev'); assert.equal(rideOf('konna-16h').design!.id, 'konna'); assert.equal(rideOf('taxi-konna-ev').name, 'Hyunday Konna Taxi Electric');
  for (const id of ['pryus50', 'ioneq', 'esix', 'latytude', 'eklass', 'ng5', 'vellfyre', 'vyano']) { const l = RIDES.filter(r => r.design?.id === id); assert.equal(l.length, 1, id); assert.ok(l[0].taxi && specOf(l[0]).mass === l[0].variant!.kg); }
});

test('the fire, army and police vehicles and the electric buses are rides, drawn as traffic is and never by the car model', () => {
  const ids = ['r1250-police-125', 'f800-police-08', 'redscorpyon-04', 'redrhyno-20d', 'pump-ladder-93d', 'cpl60-127d', 'fivetonner-69d', 'f55-ambulance-67d', 'b12-ev', 'c6-ev', 'lm312-ev', 'k9-ev', 'fireeng-69d'];
  assert.deepEqual(ids.map(id => rideOf(id).design!.id).sort(), Object.keys(FRAMES).sort());
  for (const id of ids) { const r = rideOf(id), d = r.design!; assert.equal(r.id, id); assert.ok(FRAMES[d.id] && !SHELLS[d.id], id); assert.equal(!!d.service, d.group !== 'bus' && d.id !== 'fireeng' /* the older fire engine is part of the traffic */, id); assert.notEqual(r.make, 'Other', id); assert.equal(r.power === 'ev', d.group === 'bus', id); if (d.service) { let hits = 0; for (let i = 0; i < 20000; i++) if (pick(d.group, (i + 0.5) / 20000) === d) hits++; assert.ok(d.weight > 0 && hits > 0, `${id} never turns up in ordinary traffic`); } }
  assert.equal(rideName('b12-ev'), 'BYT B12 Electric', 'a change of looks keeps its times');
});

test('every vehicle is as tall to the things it hits as it is drawn, so none slides underneath them', async () => {
  await RAPIER.init();
  const car = new Car(new RAPIER.World({ x: 0, y: 0, z: 0 }), specOf(RIDES[0])); let seen = 0;
  for (const r of RIDES) { const s = specOf(r); car.swap(s); const v = (car as any).collider.shape.vertices as Float32Array | undefined; if (!v) continue; seen++; let top = -9; for (let i = 1; i < v.length; i += 3) top = Math.max(top, v[i]);
    const tall = top + s.cgHeight, drawn = r.design ? size(r.design).height : 1.43; assert.ok(Math.abs(tall - drawn) < 0.15, `${r.id}: ${tall.toFixed(2)} m to hit, ${drawn.toFixed(2)} m drawn`); }
  assert.ok(seen > 50);
});

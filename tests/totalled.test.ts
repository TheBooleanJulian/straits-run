import assert from 'node:assert/strict';
import { test } from 'node:test';
import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import { toCorners } from '../shared/damage.ts';
import { fitted, inWords, levels, totalled, type Lamps } from '../src/game/lamps.ts';
import { slide } from '../src/game/totalled.ts';
import { Wreck } from '../src/game/wreck.ts';
import { LooseWheels, NO_WHEELS, teach, wheelsIn } from '../src/vehicle/loose-wheels.ts';
import { GROUP } from '@thebooleanjulian/world/roads/collision.ts';
import { build } from '@thebooleanjulian/world/traffic/bodies.ts';
import { DESIGNS, type Power } from '@thebooleanjulian/world/traffic/designs.ts';
import { Fleet } from '@thebooleanjulian/world/traffic/fleet.ts';
import { AIRBAG, Damage } from '@thebooleanjulian/world/vehicle/damage.ts';
import { Car } from '@thebooleanjulian/world/vehicle/car.ts';
import { TUNER } from '@thebooleanjulian/world/vehicle/spec.ts';
(globalThis as any).document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => new Proxy({}, { get: () => () => ({ addColorStop() {} }), set: () => true }) }) };

const KINDS: [Power, boolean][] = [['petrol', false], ['diesel', false], ['hybrid', false], ['ev', false], ['petrol', true], ['ev', true], ['none', true], ['none', false]];
const hurt = (...z: number[]) => { const d = new Damage(); z.forEach((v, i) => (d.zones[i] = v)); return d; };
const blinking = (l: Lamps) => Object.values(l).every(v => v === 3);

test('an undamaged vehicle of any kind has lamps, and all of them are dark', () => {
  for (const [p, two] of KINDS) { const on = fitted(p, two); assert.ok(on.length >= 3, `${p} ${two}`); assert.ok(Object.values(levels(hurt(0, 0, 0, 0), on)).every(v => v === 0)); }
  assert.ok(!fitted('ev', false).includes('oil')); assert.ok(!fitted('petrol', true).includes('airbag'));
});
test('every lamp goes dark, yellow, red, blinking as damage mounts, and never back', () => {
  for (const [p, two] of KINDS) { const on = fitted(p, two), seen = on.map(() => [0]); for (let v = 0; v <= 1.0001; v += 0.01) { const l = levels(hurt(...Array(4).fill(Math.min(1, v))), on); on.forEach((k, i) => { if (l[k] !== seen[i].at(-1)) seen[i].push(l[k]!); }); } seen.forEach((s, i) => assert.deepEqual(s, [0, 1, 2, 3], `${p} ${on[i]}`)); }
});
test('all lamps blink at 100% and only then, whichever corners are hurt', () => {
  const steps = [0, 0.5, 0.9, 0.98, 0.994, 0.996, 1];
  for (const [p, two] of KINDS) { const on = fitted(p, two); for (const a of steps) for (const b of steps) for (const c of steps) for (const d of steps) for (const hard of [0, AIRBAG + 9]) for (const stalled of [false, true]) {
    const h = hurt(a, b, c, d); h.hardest = hard; h.parts.wheels.fill(hard > 0); const all = toCorners(h.zones).every(v => v === 100);
    assert.equal(blinking(levels(h, on, stalled)), all, `${p} ${two} ${[a, b, c, d]}`); assert.equal(totalled(h.zones), all, 'the same as what the shared damage calls 100%'); } }
});
test('a lamp follows the part it stands for', () => {
  const on = fitted('petrol', false), rear = levels(hurt(0, 0, 1, 1), on); assert.equal(rear.engine, 0); assert.equal(rear.temp, 0); assert.equal(rear.tyre, 3); assert.equal(rear.abs, 1);
  const nose = levels(hurt(1, 1, 0, 0), on); assert.equal(nose.engine, 3); assert.equal(nose.abs, 1, 'half the car is still whole'); const left = levels(hurt(1, 0, 0, 0), on); assert.equal(left.battery, 3); assert.equal(left.oil, 0);
  const bang = hurt(0, 0, 0, 0); bang.hardest = AIRBAG; assert.equal(levels(bang, on).airbag, 2); assert.equal(levels(hurt(0, 0, 0, 0), on, true).oil, 2, 'a stalled engine');
});
test('the lamps are told in words', () => {
  const on = fitted('petrol', false), say = (d: Damage) => inWords(levels(d, on), k => k); assert.equal(say(hurt(0, 0, 0, 0)), 'No warning lamps'); assert.match(say(hurt(0.25, 0.25, 0, 0)), /engine yellow/); assert.match(say(hurt(1, 1, 0, 0)), /engine blinking red.*abs yellow/); assert.match(say(hurt(1, 1, 1, 1)), /^All warning lamps blinking red/);
});

const ground = () => { const w = new RAPIER.World({ x: 0, y: -9.81, z: 0 }); w.timestep = 1 / 60; const b = w.createRigidBody(RAPIER.RigidBodyDesc.fixed()); w.createCollider(RAPIER.ColliderDesc.cuboid(600, 1, 600).setTranslation(0, -1, 0).setCollisionGroups(GROUP.floor).setFriction(0.5), b); return w; };
const PEDAL = { steer: 0, throttle: 1, brake: 0, handbrake: false };
test('below 100% a damaged car still pulls away; totalled, it slides to rest with the pedal down, the way back glows, and a repair lets it drive again', async () => {
  await RAPIER.init(); const w = ground(), car = new Car(w, TUNER), z = (v: number) => car.damage.zones.fill(v); car.place(0, 0, 0, 0, -1); z(0.99); assert.ok(!totalled(car.damage.zones)); for (let i = 0; i < 360; i++) { car.update(1 / 60, PEDAL); w.step(); } assert.ok(car.telemetry.speed > 8, `${car.telemetry.speed} m/s`);
  z(1); assert.ok(totalled(car.damage.zones)); const wreck = new Wreck(); let calls = -1, back = false;
  for (let i = 0; i < 900; i++) { slide(car, 1 / 60); w.step(); const v = car.body.linvel(), s = car.body.angvel(); back ||= wreck.step({ upright: true, wheels: car.telemetry.grounded, road: true, sunk: false, above: 0, race: true, speed: Math.hypot(v.x, v.y, v.z), turning: Math.hypot(s.x, s.y, s.z) }, 1 / 60); if (wreck.calling && calls < 0) calls = i / 60; }
  assert.ok(car.telemetry.speed < 0.1, `still at ${car.telemetry.speed}`); assert.ok(calls > 0.7, `glows after ${calls} s`); assert.equal(back, false, 'never put back by itself'); assert.ok(car.body.translation().y > 0.1, 'lies on the road, not in it');
  car.damage.clear(); wreck.clear(); assert.ok(!totalled(car.damage.zones) && !wreck.calling); car.place(0, 0, 0, 0, -1); for (let i = 0; i < 240; i++) { car.update(1 / 60, PEDAL); w.step(); } assert.ok(car.telemetry.speed > 8, 'drives again');
});
test('changing vehicle clears it', async () => { await RAPIER.init(); const car = new Car(ground(), TUNER); car.damage.zones.fill(1); car.swap(TUNER); assert.ok(!totalled(car.damage.zones)); });

test('every vehicle drawn as traffic has wheels to lose: whole, round and on the road', () => {
  for (const d of DESIGNS) { const all = wheelsIn(build(d.body, true).trim, 0.5), two = ['moto', 'cycle', 'pmd'].includes(d.group); assert.ok(two ? all.length >= 2 : all.length >= 4, `${d.id} has ${all.length}`);
    for (const o of all) { const b = new THREE.Box3().setFromObject(o.look), h = b.max.y - b.min.y, l = b.max.z - b.min.z; assert.ok(Math.abs(h - l) < 0.06, `${d.id} ${h} by ${l}`); assert.ok(Math.abs(o.at.y + 0.5 - o.radius) < 0.06, `${d.id} stands on the road`); } }
});
test('wheels fly out with the crash, roll to rest on the road, and are gone after a repair', async () => {
  await RAPIER.init(); const w = ground(), l = new LooseWheels(w), before = w.bodies.len(), d = DESIGNS.find(o => o.id === 'hylux')!; l.fly(wheelsIn(build(d.body, true).trim, 0.5), { x: 0, y: 0.6, z: 0 }, new THREE.Quaternion(), { x: 0, y: 0, z: -20 }, () => 0.5); assert.equal(l.count, 4);
  for (let i = 0; i < 60; i++) { w.step(); l.update(1 / 60, { x: 0, y: 0, z: 0 }); } const at = l.group.children.map(o => o.position.clone()); assert.ok(at.every(p => p.z < -6), 'carried on forwards'); assert.ok(at.some(p => p.x < -1.5) && at.some(p => p.x > 1.5), 'out to both sides');
  for (let i = 0; i < 1200; i++) { w.step(); l.update(1 / 60, { x: 0, y: 0, z: 0 }); } assert.ok(l.group.children.every(o => o.position.y > 0 && o.position.y < 0.6)); l.clear(); assert.equal(l.group.children.length, 0); assert.equal(w.bodies.len(), before);
});
test('the fleet leaves the wheels out of a vehicle marked as having none, and the mark fits the shader of the world package', () => {
  const f = new Fleet(2); teach(f.group); let n = 0; f.group.traverse(o => { if (!(o instanceof THREE.InstancedMesh) || !o.geometry.attributes.hub || !o.geometry.attributes.dent) return; const m = o.material as THREE.Material; if (n++) return;
    const sh = { vertexShader: THREE.ShaderLib.physical.vertexShader, fragmentShader: THREE.ShaderLib.physical.fragmentShader, uniforms: {} }; m.onBeforeCompile(sh as never, null as never); assert.match(sh.vertexShader, /hub\.x > 0\.0 && dent\.w > 8\.0/); assert.match(sh.vertexShader, /attribute vec4 dent/); assert.match(m.customProgramCacheKey(), /wheelless$/); });
  assert.ok(n > 10); assert.ok(NO_WHEELS > 1, 'no knock leans a tail this far');
});
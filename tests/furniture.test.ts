import assert from 'node:assert/strict';
import { test } from 'node:test';
import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import { DT, place, setup, start } from './helpers.ts';
import { frameAt } from '@thebooleanjulian/world/roads/strip.ts';
import { Solids } from '@thebooleanjulian/world/game/solids.ts';
import { Knockables, type KnockDef } from '@thebooleanjulian/world/game/knockables.ts';
import { rotate } from '@thebooleanjulian/world/vehicle/car.ts';
import { TUNER } from '@thebooleanjulian/world/vehicle/spec.ts';

test('a lamppost hit at speed is uprooted, tumbles to rest, does not stop the car, and reset stands it up again', () => {
  const at = setup(), p = place('TPE-E', 3000), ahead = frameAt(p.strip, 3040), owner = {}, motion = new THREE.Matrix4(), hidden: boolean[] = [];
  const solids = new Solids(RAPIER, at.world), knockables = new Knockables(); knockables.solids = solids;
  const post = { x: ahead.x, y: ahead.y - 0.3, z: ahead.z, r: 0.14, tall: 10, key: 'lamp-test' };
  const def: KnockDef = { id: 'lamp-test', kind: 'lamp', x: ahead.x, y: ahead.y - 0.3, z: ahead.z, height: 10, radius: 0.14, posts: [post], apply: m => motion.copy(m), hide: h => hidden.push(h) };
  solids.set(owner, [post]); knockables.register(owner, [def]);
  start(at, p.strip, 2980, 18); const from = at.car.body.translation(); solids.update(from.x, from.z); at.world.step();
  const ray = () => { const r = new RAPIER.Ray({ x: ahead.x - ahead.tx * 3, y: ahead.y + 1, z: ahead.z - ahead.tz * 3 }, { x: ahead.tx, y: 0, z: ahead.tz }); return !!at.world.castRay(r, 8, true); };
  assert.equal(ray(), true, 'the post is solid to begin with');

  let far = 0, hit = false;
  for (let i = 0; i < 120 * 4; i++) {
    const t = at.car.body.translation(), v = at.car.body.linvel(), q = at.car.body.rotation(), f = rotate(q, { x: 0, y: 0, z: -1 }), yaw = Math.atan2(-f.x, -f.z);
    const n = knockables.strikeBox(t.x, t.z, t.y - TUNER.cgHeight, yaw, TUNER.body.length, TUNER.body.width, v.x, v.z); hit ||= n > 0;
    at.car.update(DT, { steer: 0, throttle: 0.35, brake: 0, handbrake: false } as never); at.world.step(); knockables.update(DT);
    const n2 = at.car.body.translation(); far = Math.max(far, (n2.x - from.x) * ahead.tx + (n2.z - from.z) * ahead.tz);
  }
  assert.equal(hit, true, 'the car hit the lamp');
  const item = knockables.get('lamp-test')!;
  assert.equal(item.mode, 'uproot');
  assert.ok(far > 45, `the car drove well past the fallen post (went ${far.toFixed(1)} m)`);
  assert.equal(knockables.down, 1);
  knockables.update(10);
  assert.equal(item.state, 'resting');
  assert.equal(ray(), false, 'a fallen post no longer blocks the road');
  const restTop = new THREE.Vector3(def.x, def.y + 10, def.z).applyMatrix4(motion);
  assert.ok(restTop.y < def.y + 2, 'it lies on the ground, no longer standing');

  knockables.reset();
  at.world.step();
  assert.equal(item.state, 'standing');
  assert.equal(knockables.down, 0);
  assert.ok(motion.equals(new THREE.Matrix4()), 'drawn upright again');
  assert.equal(hidden.at(-1), false, 'its light is back on');
  assert.equal(ray(), true, 'and it is solid again');
  solids.update(from.x, from.z);
});

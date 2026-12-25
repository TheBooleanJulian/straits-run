import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Damage } from '@thebooleanjulian/world/vehicle/damage.ts';
import { DT, net, place, setup, start } from './helpers.ts';

test('a knock damages the corners it lands on, and damage costs power, grip and a straight line', () => {
  const d = new Damage(), front = d.hit(0, 12, 0.9, 2.3, 0.1)!; // pushed back hard: a hit at the front
  assert.ok(front.point.z < -2.2 && front.dir.z > 0.9, 'dents the front, pushed inwards'); assert.ok(d.zones[0] > 0.5 && d.zones[1] > 0.5 && d.zones[2] === 0 && d.zones[3] === 0);
  assert.ok(d.power() < 0.8 && d.drag() > 1.15 && d.grip(0) < 0.9 && d.grip(3) === 1); assert.equal(d.hit(0.3, 0.2, 0.9, 2.3, 0.1), null, 'a light brush does nothing');
  const side = new Damage(); side.hit(5, -5, 0.9, 2.3, 0.1); assert.ok(side.zones[0] > side.zones[1] && side.pull() < 0, 'a hit on the front left pulls left');
  d.clear(); assert.deepEqual(d.zones, [0, 0, 0, 0]); assert.equal(d.power(), 1);
});

test('driving into the end of a closed exit dents the front, and a damaged car is slower', () => {
  const st = net.strips.find(s => s.dead && s.kind === 'ramp' && s.shut[1] && s.s[s.n - 1] > 85 && Math.abs(Math.atan2(s.tx[s.n - 1] * s.tz[s.n - 18] - s.tz[s.n - 1] * s.tx[s.n - 18], s.tx[s.n - 1] * s.tx[s.n - 18] + s.tz[s.n - 1] * s.tz[s.n - 18])) < 0.05)!;
  assert.ok(st, 'a straight closed exit'); const room = setup(), { world, car } = room; start(room, st, st.s[st.n - 1] - 70, 17);
  for (let i = 0; i < 4 / DT; i++) { const p = car.body.translation(); if (i % 30 === 0) room.near(p.x, p.z); car.update(DT, { steer: 0, throttle: 0.6, brake: 0, handbrake: false }); const was = car.body.linvel(); world.step(); car.collide(was); }
  assert.ok(car.damage.front > 0.15, `front damage ${car.damage.front.toFixed(2)}`); assert.ok(car.damage.rear < car.damage.front / 2);
  world.free();
  const run = (front: number) => { const r = setup(), to = place('PIE-W', 5000); start(r, to.strip, to.s, 10); r.car.damage.zones[0] = r.car.damage.zones[1] = front; let top = 0;
    for (let i = 0; i < 8 / DT; i++) { const p = r.car.body.translation(); if (i % 30 === 0) r.near(p.x, p.z); r.car.update(DT, { steer: 0, throttle: 1, brake: 0, handbrake: false }); r.world.step(); top = Math.max(top, r.car.telemetry.speed); } r.world.free(); return top; };
  const fine = run(0), hurt = run(0.8); assert.ok(hurt < fine - 2, `as new ${(fine * 3.6).toFixed(0)} km/h, damaged ${(hurt * 3.6).toFixed(0)} km/h`);
});

test('the collision shape is the car\'s outline, reaching up to the roof, and it shortens where the nose is crushed', () => {
  const p = setup(), { car } = p; start(p, place('PIE-E', 3000).strip, 3000);
  const [nose, tail] = car.reach(), L = car.spec.body.length;
  assert.ok(Math.abs(nose + L / 2) < 0.06 && Math.abs(tail - L / 2) < 0.06, `new car spans ${nose.toFixed(2)} to ${tail.toFixed(2)}`);
  const v = (car as any).collider.shape.vertices as Float32Array; let top = -9; for (let i = 1; i < v.length; i += 3) top = Math.max(top, v[i]);
  assert.ok(top + car.spec.cgHeight > 1.35, `roof at ${(top + car.spec.cgHeight).toFixed(2)} m`);
  car.reshape([0.4, 0], [1, 0]); const [crushed, same] = car.reach();
  assert.ok(crushed > nose + 0.1, `nose went in from ${nose.toFixed(2)} to ${crushed.toFixed(2)}`); assert.ok(Math.abs(same - tail) < 1e-3, 'tail untouched');
  // The right side took it, so the right front corner is further back than the left.
  let left = 9, right = 9;
  const w = (car as any).collider.shape.vertices as Float32Array; for (let i = 0; i < w.length; i += 3) { if (w[i] < -0.5) left = Math.min(left, w[i + 2]); if (w[i] > 0.5) right = Math.min(right, w[i + 2]); }
  assert.ok(right > left + 0.1, `right corner at ${right.toFixed(2)}, left at ${left.toFixed(2)}`);
  car.reshape([0, 0], [0, 0]); assert.ok(Math.abs(car.reach()[0] - nose) < 1e-3, 'repair restores it');
  for (let k = 0; k < 120; k++) { car.update({ steer: 0, throttle: 0, brake: 0, handbrake: false }, DT); p.world.step(); } assert.ok(car.telemetry.grounded > 0, 'still sits on its wheels');
});

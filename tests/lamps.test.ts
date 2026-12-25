import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AIRBAG, Damage, LAMPS } from '@thebooleanjulian/world/vehicle/damage.ts';

test('a new car shows no warning lamps and no smoke', () => {
  const d = new Damage(); assert.deepEqual(LAMPS.filter(k => d.lamps()[k]), []); assert.equal(d.smoke(), 0);
});

test('as the nose crumples, the lamps come on in the order the engine bay gives way, and the smoke thickens', () => {
  const d = new Damage(), order: string[] = [], smoke: number[] = [];
  for (let f = 0; f <= 1.0001; f += 0.05) { d.zones[0] = d.zones[1] = Math.min(1, f); for (const k of LAMPS) if (d.lamps()[k] && !order.includes(k)) order.push(k); smoke.push(d.smoke()); }
  const at = (k: string) => order.indexOf(k);
  assert.ok(at('engine') >= 0 && at('engine') < at('temp') && at('temp') < at('battery') && at('battery') < at('oil'), order.join(', '));
  assert.ok(smoke.every((s, i) => i === 0 || s >= smoke[i - 1]), 'smoke never thins as damage grows'); assert.equal(smoke.at(-1), 1);
});

test('a bent corner lights ABS and tyre pressure, a lopsided front the power steering, and only a hard hit the airbag', () => {
  const d = new Damage(); d.zones[2] = 0.5; let l = d.lamps(); assert.ok(l.abs && l.tyre && !l.engine && !l.steering);
  d.clear(); d.zones[1] = 0.4; assert.ok(d.lamps().steering);
  d.clear(); d.hit(0, 4, 0.9, 2.3, -0.2); assert.ok(!d.lamps().airbag, 'a 4 m/s knock leaves the airbag lamp off');
  d.hit(0, AIRBAG + 1, 0.9, 2.3, -0.2); assert.ok(d.lamps().airbag, 'a hard knock lights it'); d.clear(); assert.ok(!d.lamps().airbag, 'repair puts it out');
});

test('a smoking engine puts puffs in the air that rise and fade, and a sound one puts out none', async () => {
  const THREE = await import('three'); const { Smoke } = await import('@thebooleanjulian/world/vehicle/smoke.ts');
  const s = new Smoke(), at = new THREE.Vector3(0, 1, 0);
  for (let k = 0; k < 60; k++) s.update(1 / 60, 0, at, { x: 0, z: 0 }, 600); assert.equal(s.live, 0);
  for (let k = 0; k < 60; k++) s.update(1 / 60, 0.8, at, { x: 0, z: 20 }, 600); assert.ok(s.live > 8 && s.live < 40, `${s.live} puffs`);
  const p = s.points.geometry.attributes.position as THREE.BufferAttribute; let high = 0; for (let i = 0; i < p.count; i++) high = Math.max(high, p.getY(i)); assert.ok(high > 1.5, 'they rise');
  for (let k = 0; k < 400; k++) s.update(1 / 60, 0, at, { x: 0, z: 0 }, 600); assert.equal(s.live, 0, 'and fade once it stops');
});

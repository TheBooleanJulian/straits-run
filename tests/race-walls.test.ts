import { test } from 'node:test';
import assert from 'node:assert/strict';
import RAPIER from '@dimforge/rapier3d-compat';
import { FLAG } from '@thebooleanjulian/world/game/netfile.ts';
import { spotAt } from '@thebooleanjulian/world/roads/route.ts';
import { frameAt, levelAt } from '@thebooleanjulian/world/roads/strip.ts';
import { follow } from '@thebooleanjulian/world/vehicle/autopilot.ts';
import { forks, type Fork } from '../src/game/forks.ts';
import { plan } from '../src/game/route.ts';
import { COURSES } from '../src/game/routes.ts';
import { WallBlocks } from '../src/game/wall-blocks.ts';
import { DT, net, setup, start } from './helpers.ts';

const routes = COURSES.map(c => { const r = plan(net, c.from, c.to); return { c, r, list: forks(net, r) }; }), name = (id: string, f: Fork) => `${id}: ${f.wall!.strip.id} at ${f.wall!.s.toFixed(0)}`;
test('every wall of every race stops a car that drives at it, in the middle and near both edges', () => {
  const through: string[] = []; let hit = 0; for (const { c, r, list } of routes) for (const f of list) { const { strip, s } = f.wall!, half = frameAt(strip, s).half;
    for (const side of [-0.6, 0, 0.6]) for (const v of [14, 45]) { const at = setup(), blocks = new WallBlocks(at.world, RAPIER, [f]); blocks.show(0, true); const from = Math.max(2, s - 22), w = frameAt(strip, s); start(at, strip, from, v, half * side); let far = -99; const sent = [...r.legs]; /* a car that slides back onto the route before the wall has nothing to stop it */
      for (let i = 0; i < 2.5 / DT; i++) { at.car.update(DT, { ...follow(at.car, strip, net.index, v), steer: 0 }); at.world.step(); const p = at.car.body.translation(); if (net.index.at(p.x, p.z).some(h => Math.abs(h.y - p.y) < 2 && sent.some(l => l.strip === h.strip && h.s > l.a && h.s < l.b))) break; far = Math.max(far, (p.x - w.x) * w.tx + (p.z - w.z) * w.tz); } hit++; if (far > 0.5) through.push(`${name(c.id, f)} at ${v} m/s, side ${side}: ${far.toFixed(1)} m past`); at.world.free(); } }
  assert.ok(hit > 300, `${hit}`); assert.deepEqual(through, []);
});
test('no wall reaches into the route, so a car that stays on it meets none', () => {
  const bad: string[] = []; for (const { c, r, list } of routes) for (const f of list) { const { strip, s, left, right } = f.wall!, w = frameAt(strip, s); for (let x = -left; x <= right; x += 0.1) for (const along of [0, 0.8]) { const px = w.x - w.tz * x + w.tx * along, pz = w.z + w.tx * x + w.tz * along, y = levelAt(strip, w, px, pz);
    for (const h of net.index.at(px, pz)) if (Math.abs(h.y - y) < 4 && h.strip !== strip && r.legs.some(l => l.strip === h.strip && h.s > l.a && h.s < l.b) && h.strip.half[h.i] - Math.abs(h.lateral) > 0.25) bad.push(name(c.id, f)); } }
  assert.deepEqual([...new Set(bad)], []);
});
test('a wall that is not shown, or whose race is over, is not there', () => {
  const { list, r } = routes[0], f = list[0], { strip, s } = f.wall!, go = (ready: (b: WallBlocks) => void) => { const at = setup(), b = new WallBlocks(at.world, RAPIER, [f]); ready(b); start(at, strip, s - 20, 20); const w = frameAt(strip, s); let far = -99; for (let i = 0; i < 2 / DT; i++) { const p0 = at.car.body.translation(); at.near(p0.x, p0.z); at.car.update(DT, follow(at.car, strip, net.index, 20)); at.world.step(); const p = at.car.body.translation(); far = Math.max(far, (p.x - w.x) * w.tx + (p.z - w.z) * w.tz); } return far; };
  assert.ok(spotAt(r, f.at)); assert.ok(go(b => { b.show(0, true); }) < 0.5); assert.ok(go(b => { b.show(0, true); b.show(0, false); }) > 5); assert.ok(go(b => { b.show(0, true); b.dispose(); }) > 5);
});
test('there is no way round a wall: at both its ends a barrier stands, or nothing is left to drive on, or the route itself goes by', () => {
  const open: string[] = [], wide: string[] = []; for (const { c, r, list } of routes) for (const f of list) { const { strip, s, left, right } = f.wall!, w = frameAt(strip, s); if (left > w.half + 1 || right > w.half + 1) wide.push(name(c.id, f));
    for (const x of [-left - 0.4, right + 0.4]) { const i = strip.s.findIndex(v => v >= s), bit = x < 0 ? FLAG.wallL : FLAG.wallR; if (strip.flags[i] & bit) continue; const px = w.x - w.tz * x, pz = w.z + w.tx * x, y = levelAt(strip, w, px, pz); for (const h of net.index.at(px, pz)) if (Math.abs(h.y - y) < 1 && !r.legs.some(l => l.strip === h.strip && h.s > l.a - 5 && h.s < l.b + 5)) open.push(`${name(c.id, f)}: ${h.strip.id}`); } }
  assert.deepEqual(open, []); assert.ok(wide.some(w => w.includes('KPE>exit 1 ')) && wide.some(w => w.includes('TPE>exit 11')), wide.join());
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ahead, cue, forks } from '../src/game/forks.ts';
import { plan } from '../src/game/route.ts';
import { COURSES } from '../src/game/routes.ts';
import { RIVALS } from '@thebooleanjulian/world/traffic/rivals.ts';
import { build, type CarBody } from '@thebooleanjulian/world/traffic/bodies.ts';
import { DESIGNS } from '@thebooleanjulian/world/traffic/designs.ts';
import { frameAt } from '@thebooleanjulian/world/roads/strip.ts';
import { spotAt } from '@thebooleanjulian/world/roads/route.ts';
import { net } from './helpers.ts';

test('every road off a race route is closed with a wall, and none stands on the route', () => {
  for (const c of COURSES) { const r = plan(net, c.from, c.to), list = forks(net, r); assert.equal(list.filter(f => f.take).length, r.legs.filter(l => l.exit).length, c.id);
    for (const f of list) { const what = `${c.id} exit ${f.exit.num} ${f.exit.lines[0]}`; assert.ok(f.wall, `${what} has no wall`);
      const w = frameAt(f.wall.strip, f.wall.s); for (let d = Math.max(0, f.at - 250); d < Math.min(r.length, f.at + 250); d += 2) { const p = spotAt(r, d), q = frameAt(p.strip, p.s); if (Math.abs(q.y - w.y) < 3) assert.ok(Math.hypot(q.x - w.x, q.z - w.z) > 4, `the wall at ${what} stands on the route`); } } }
});
test('the directions name every turn in good time, on the right side', () => {
  for (const c of COURSES) { const r = plan(net, c.from, c.to), list = forks(net, r); for (const f of list.filter(o => o.take)) { const q = cue(r, list, f.at - 300); assert.equal(q.turn, f.exit.side); assert.ok(q.soon && Math.abs(q.left - 300) < 1); assert.equal(Math.round(ahead(r, list, f.at - 300).left), 300); }
    for (const f of list.filter(o => !o.take)) { const q = cue(r, list, f.at - 100); assert.ok(q.turn === 0 || list.some(o => o.take && o.at > f.at - 100 && o.at - f.at < 600), `${c.id} exit ${f.exit.num}`); } assert.equal(cue(r, list, r.length - 50).text, 'to the finish'); }
});
test('rivals have their own numbers and body kits, which ordinary traffic never gets', () => {
  assert.equal(new Set(RIVALS.map(r => (r.design.body as CarBody).race!.number)).size, 5); assert.ok(DESIGNS.every(d => d.body.type !== 'car' || !d.body.race));
  for (const r of RIVALS) for (const fine of [false, true]) { const g = build(r.design.body, fine), plain = build({ ...(r.design.body as CarBody), race: undefined }, fine); assert.ok(g.trim.attributes.position.count > plain.trim.attributes.position.count); g.trim.computeBoundingBox(); g.paint.computeBoundingBox(); for (const b of [g.trim.boundingBox!, g.paint.boundingBox!]) assert.ok(b.min.y > -0.01 && b.max.y < 1.75 && b.max.x < r.design.body.W! / 2 + 0.35, `${r.name} ${b.min.y} ${b.max.y} ${b.max.x}`); }
});

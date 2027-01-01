import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spotAt } from '@thebooleanjulian/world/roads/route.ts';
import { frameAt, type Hit } from '@thebooleanjulian/world/roads/strip.ts';
import { Traffic } from '@thebooleanjulian/world/traffic/traffic.ts';
import { Race, rejoin } from '../src/game/race.ts';
import { COURSES } from '../src/game/routes.ts';
import { net } from './helpers.ts';

const DT = 0.1, race = (id: string, versus?: ConstructorParameters<typeof Race>[3]) => { const r = new Race(net, COURSES.find(c => c.id === id)!, new Traffic(net.index, null), versus ?? null); if (!versus) r.clock = 0; return r; };
const at = (r: Race, d: number): Hit[] => { const p = spotAt(r.route, d), f = frameAt(p.strip, p.s); return net.index.at(f.x, f.z, 0.5).filter(h => Math.abs(h.y - f.y) < 1.5); };
const off = (r: Race, seconds: number) => { for (let t = 0; t < seconds; t += DT) r.step(DT, []); };
test('off the route and back on it further along: on the route again at once, there', () => {
  for (const c of COURSES) { const r = race(c.id); r.step(DT, at(r, 1000 - 280)); for (const d of [1000, 1250]) r.step(DT, at(r, d)); const left = r.d; off(r, 20); assert.ok(r.lost > 19, c.id); assert.equal(r.d, left, 'it keeps its place while away');
    for (const d of [3000, 3010]) r.step(DT, at(r, d)); assert.equal(r.lost, 0, c.id); assert.ok(Math.abs(r.d - 3010) < 45, `${c.id}: ${r.d}`); assert.ok(Math.abs(r.left - (r.route.length - r.d)) < 1); const b = r.back; assert.ok(b.leg === spotAt(r.route, r.d).leg, 'put back where it is now, not where it left'); }
});
test('back on it far behind counts as well', () => { const r = race('coast'); r.step(DT, at(r, 250)); for (let d = 500; d <= 6000; d += 250) r.step(DT, at(r, d)); off(r, 5); r.step(DT, at(r, 4000)); assert.equal(r.lost, 0); assert.ok(Math.abs(r.d - 4000) < 45, `${r.d}`); });
test('a car that never left the route can\'t jump along it', () => { const r = race('coast'); r.step(DT, at(r, 250)); const was = r.d; r.step(DT, at(r, 5000)); assert.equal(r.d, was); off(r, 0.5); r.step(DT, at(r, 5000)); assert.equal(r.d, was, 'nor after a bump'); });
test('a road off the route, or the other way beside it, is not the route', () => {
  const r = race('coast'); for (const s of [3000, 6000, 9000]) { const p = net.strips.find(x => x.id.startsWith('ECP-E'))!, f = frameAt(p, Math.min(s, p.s[p.n - 1] - 10)); assert.equal(rejoin(r.route, net.index.at(f.x, f.z, 0).filter(h => h.strip === p), 0), null); } assert.equal(rejoin(r.route, [], 0), null);
});
test('another player who comes back further along is followed there too', () => {
  const r = race('coast', { slot: 0, foes: [{ id: 7, name: 'Ann' }], go: performance.now() - 60_000 }), f = r.foes[0]; r.see(7, at(r, 200)); assert.ok(Math.abs(f.d - 200) < 45); r.see(7, at(r, 5000)); assert.ok(Math.abs(f.d - 200) < 45, 'not in one step'); off(r, 4); r.see(7, at(r, 5000)); assert.ok(Math.abs(f.d - 5000) < 45, `${f.d}`);
});

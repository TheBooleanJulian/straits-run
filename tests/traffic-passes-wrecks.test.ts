import assert from 'node:assert/strict';
import { test } from 'node:test';
import { lightAt } from '@thebooleanjulian/world/game/furniture.ts';
import { Town, type Block, type Townsman } from '@thebooleanjulian/world/traffic/town.ts';
import type { Strip } from '@thebooleanjulian/world/roads/strip.ts';
import { island } from './helpers.ts';

const isl = island(), byId = new Map(isl.streets.map(s => [s.id, s])), blocks: Block[] = [...isl.tiles].map(([key, tile]) => ({ key, tile, strips: tile.streets.map(s => byId.get(`street ${s.id}`)!) }));
const near = (x: number, z: number) => blocks.filter(b => { const [a, c] = b.key.split('_').map(Number); return Math.hypot(Math.max(0, a * 2000 - x, x - a * 2000 - 2000), Math.max(0, c * 2000 - z, z - c * 2000 - 2000)) < 900; });
/** Turns one car on a street of this kind into a wreck, and counts who comes up behind it and who gets past. */
function run(x: number, z: number, twoWay: boolean, start: number) {
  let seed = start * 7919, clock = 0; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }, t = new Town(isl.all, null, (g, a) => lightAt(clock, g, a), rnd), me = { x, y: 1e3, z, vx: 0, vz: 0, length: 4.6, width: 1.8 }; for (const b of near(x, z)) t.add(b); t.target = 60; t.populate(me, true);
  const inner = t as unknown as { under(c: Townsman): { leg: { strip: Strip; dir: number }; dist: number } | null; slide(): void; recover(): void }; inner.slide = inner.recover = () => {}; // no physics here: the wreck stays where it is put
  let w: Townsman | undefined, at = { x: 0, z: 0, yaw: 0 }, inside = 0; const came = new Set<number>(), past = new Set<number>();
  for (let i = 0; i < 260 * 30; i++) {
    clock += 1 / 30; t.step(1 / 30, me); if (i % 15 === 0) t.populate(me);
    if (!w && i > 1200 && i % 30 === 0) w = t.cars.find(c => { const u = c.kind.id === 'saloon' && inner.under(c); if (!u) return false; const st = u.leg.strip, k = Math.floor(st.n / 2), [mine, other] = u.leg.dir > 0 ? [st.street!.f[k], st.street!.b[k]] : [st.street!.b[k], st.street!.f[k]]; if (u.dist < 55 || st.s[st.n - 1] - u.dist < 45 || (twoWay ? mine !== 1 || st.street!.one || !other : mine < 2)) return false; at = { x: c.x, z: c.z, yaw: c.yaw }; return true; });
    if (!w) continue; Object.assign(w, at, { speed: 0, vx: 0, vz: 0, loose: true, still: 1 }); const fx = -Math.sin(at.yaw), fz = -Math.cos(at.yaw);
    for (const c of t.cars) { if (c === w) continue; const dx = c.x - at.x, dz = c.z - at.z, d = dx * fx + dz * fz, a = dx * -fz + dz * fx, same = Math.cos(c.yaw - at.yaw); if (Math.abs(same) > 0.7 && Math.abs(d) < (c.length + w.length) / 2 - 0.1 && Math.abs(a) < (c.width + w.width) / 2 - 0.1) inside++; if (same > 0.9 && Math.abs(a) < 9) { if (d < -8 && d > -60) came.add(c.id); else if (d > 8 && d < 40 && came.has(c.id)) past.add(c.id); } }
  }
  return { came: came.size, past: past.size, inside };
}
for (const [name, x, z, twoWay, seed] of [['Punggol, two lanes', 9794, -6200, false, 1], ['Orchard Road, five lanes', 2741, 4015, false, 2], ['Punggol, one lane each way', 9794, -6200, true, 4]] as const)
  test(`streets: traffic gets round a wreck in its lane (${name})`, () => { const r = run(x, z, twoWay, seed); assert.ok(r.came >= 8, `${r.came} came up behind it`); assert.ok(r.past >= r.came * 0.8, `${r.past} of ${r.came} got past`); assert.equal(r.inside, 0, 'nobody drives through it'); });

import { test } from 'node:test';
import assert from 'node:assert/strict';
import RAPIER from '@dimforge/rapier3d-compat';
import { island, land } from './helpers.ts';
import { bay, covers, DEEP, DEPOT, LONG, PLOT, plotOf } from '../src/game/depot.ts';
import { specOf, RIDES } from '../src/vehicle/garage.ts';
import { frameAt } from '@thebooleanjulian/world/roads/strip.ts';
void RAPIER;
test('the garage stands beside northbound Sengkang East Road, past the bus stop opposite Blk 293D, on open grass, level with the road', () => {
  const { all, tiles } = island(), h = all.at(DEPOT.x, DEPOT.z, 40).filter(q => q.strip.street?.name === DEPOT.name).sort((a, b) => Math.abs(a.lateral) - Math.abs(b.lateral))[0], p = plotOf(h.strip, h.s); assert.ok(p.tz < -0.5, 'heading north');
  for (const k of ['x', 'y', 'z', 'tx', 'tz', 'fall'] as const) assert.ok(Math.abs(p[k] - PLOT[k]) < (k === 'x' || k === 'z' ? 1.5 : 0.05), `${k}: ${p[k]} against ${PLOT[k]}`);
  for (let a = -LONG / 2; a <= LONG / 2; a += 2) for (let b = 1; b <= DEEP; b += 2) { const o = b - DEEP / 2, x = PLOT.x + PLOT.tx * a + PLOT.tz * o, z = PLOT.z + PLOT.tz * a - PLOT.tx * o; assert.ok(covers(PLOT, x, z)); assert.equal(all.at(x, z, 0).length, 0, `a road at ${a}, ${b}`); assert.ok(PLOT.y - 0.01 > land.at(x, z) + 0.5); }
  for (const t of tiles.values()) for (const b of t.buildings) for (let i = 0; i < b.ring.length; i += 2) assert.ok(!covers(PLOT, b.ring[i], b.ring[i + 1], 1), 'a building in the way');
  for (let s = h.s - LONG / 2 + 2; s < h.s + LONG / 2; s += 4) { const f = frameAt(h.strip, s), on = (f.x - PLOT.x) * PLOT.tx + (f.z - PLOT.z) * PLOT.tz; assert.ok(Math.abs(PLOT.y - PLOT.fall * on - f.y - 0.13) < 0.12, `a step of ${(PLOT.y - PLOT.fall * on - f.y).toFixed(2)} m at ${s}`); }
});
test('every vehicle has room in its bay', () => { for (const r of RIDES) for (let k = 0; k < 6; k++) { const L = specOf(r).body.length, b = bay(PLOT, L, k); for (const e of [-1, 1]) assert.ok(covers(PLOT, b.x + (PLOT.tx * L * e) / 2, b.z + (PLOT.tz * L * e) / 2), `${r.id} ${L}`); } });

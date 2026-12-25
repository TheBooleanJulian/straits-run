import assert from 'node:assert/strict';
import { test } from 'node:test';
import RAPIER from '@dimforge/rapier3d-compat';
import { DT, island, place, setup, start } from './helpers.ts';
import { frameAt } from '@thebooleanjulian/world/roads/strip.ts';
import { LINE, spotAt, within } from '@thebooleanjulian/world/game/junctions.ts';
import { packTile, unpackTile } from '@thebooleanjulian/world/game/mapfile.ts';
import { Solids } from '@thebooleanjulian/world/game/solids.ts';
import { ankle, knee, shank } from '@thebooleanjulian/world/traffic/pedals.ts';
import { buildStreets, cut, type Run } from '@thebooleanjulian/world/roads/street-chunk.ts';
const { tiles, streets, all } = island(), signals = [...tiles.values()].flatMap(t => t.signals), boxes = [...tiles.values()].flatMap(t => t.boxes ?? []);

test('traffic lights stand beside the road, not on it', () => {
  const on = signals.filter(s => all.at(s.x, s.z, 0).some(h => h.strip.street && Math.abs(h.strip.up[h.i] - 1.2) < 1.2)); assert.ok(signals.length > 7000, `${signals.length}`); assert.ok(on.length < signals.length * 0.004, `${on.length} of ${signals.length} on a road`);
});
test('every way in that stops at a junction has a light near its stop line, facing it', () => {
  let ways = 0, bare = 0; for (const st of streets) for (const e of [0, 1] as const) { const t = st.street!, m = t.mouths?.[e]; if (!m || !(t.lit & (e + 1))) continue; ways++; const p = spotAt(st, e ? st.s[st.n - 1] - m - LINE : m + LINE), w = e ? 1 : -1; if (!signals.some(s => Math.abs(s.x - p.x) < 30 && Math.hypot(s.x - p.x, s.z - p.z) < p.half + 8 && Math.sin(s.yaw) * p.tx * w + Math.cos(s.yaw) * p.tz * w > 0.9)) bare++; }
  assert.ok(ways > 4000, `${ways}`); assert.ok(bare < ways * 0.012, `${bare} of ${ways} without a light`);
});
test('junction areas cover where roads cross, and the pieces between them', () => {
  assert.ok(boxes.filter(b => b.hatch).length > 1300); let out = 0, n = 0; for (const st of streets) if (st.street!.inner) { n++; const m = spotAt(st, st.s[st.n - 1] / 2); if (!all.boxes!.at(m.x, m.z, m.up, 1)) out++; } assert.ok(n > 2000, `${n}`); assert.ok(out < n * 0.02, `${out} of ${n} outside`);
  for (const b of boxes) assert.ok(within(b, b.x, b.z), 'its middle is inside');
});
test('the junctions survive packing', () => { const t = [...tiles.values()].find(o => o.boxes && o.streets.some(s => s.cross))!; assert.deepEqual(unpackTile(packTile(t)), t); });
test('a divided road has a railing, and a junction has its box, paving without holes and crossings', () => {
  const near = (x: number, z: number) => { const runs = new Map<string, Run[]>(); cut(streets.filter(s => Math.hypot(s.x[0] - x, s.z[0] - z) < 700), (k, r) => { const l = runs.get(k); if (l) l.push(r); else runs.set(k, [r]); }); return [...runs].filter(([k]) => { const [a, b] = k.split(',').map(Number); return Math.hypot((a + 0.5) * 160 - x, (b + 0.5) * 160 - z) < 180; }).map(([k, r]) => { const [a, b] = k.split(',').map(Number), ox = (a + 0.5) * 160, oz = (b + 0.5) * 160; return buildStreets(r, all, ox, oz, boxes.filter(q => Math.floor(q.x / 160) === a && Math.floor(q.z / 160) === b)); }); };
  const made = near(4597, -4181); assert.ok(made.some(m => m.rail.idx.length > 0), 'a railing'); const kinds = new Set(made.flatMap(m => m.patch.mark.filter((_, i) => i % 4 === 0))); assert.ok(kinds.has(1) && kinds.has(2), [...kinds].join()); for (const m of made) for (const l of [m.patch.pos, m.patch.nor, m.rail.pos, m.solid.nor, m.solid.pos]) assert.ok(l.every(Number.isFinite));
});
test('knees bend the right way and legs keep their length all the way round', () => {
  for (const [hip, r] of [[[1.07, 0.08], 0.34], [[1.04, 0.07], 0.22], [[1.01, 0.1], 0.26]] as [[number, number], number][]) { const half = shank(hip, r); for (let k = 0; k < 36; k++) for (const s of [1, -1]) { const f = ankle(r, s, (k * Math.PI) / 18), q = knee(hip, f, half); assert.ok(Math.abs(Math.hypot(q[0] - hip[0], q[1] - hip[1]) - half) < 1e-6); assert.ok(Math.abs(Math.hypot(q[0] - f[0], q[1] - f[1]) - half) < 1e-6); assert.ok(q[1] < (hip[1] + f[1]) / 2 + 1e-9, 'the knee is in front'); } }
});
test('a lamp post stops a car, and is let go when the car is far away', () => {
  const at = setup(), p = place('TPE-E', 3000), ahead = frameAt(p.strip, 3040), solids = new Solids(RAPIER, at.world), owner = {}; solids.set(owner, [{ x: ahead.x, y: ahead.y - 0.3, z: ahead.z, r: 0.14, tall: 9 }]); start(at, p.strip, 3000, 16); const from = at.car.body.translation(); solids.update(from.x, from.z); assert.equal(solids.count, 1);
  let far = 0; for (let i = 0; i < 120 * 5; i++) { at.car.update(DT, { steer: 0, throttle: 0.3, brake: 0, handbrake: false } as never); at.world.step(); const q = at.car.body.translation(); far = Math.max(far, (q.x - from.x) * ahead.tx + (q.z - from.z) * ahead.tz); } assert.ok(far > 30 && far < 41, `went ${far.toFixed(1)} m`);
  solids.update(from.x + 500, from.z); assert.equal(solids.count, 0); solids.drop(owner);
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import RAPIER from '@dimforge/rapier3d-compat';
import { solids } from '@thebooleanjulian/world/roads/collision.ts';
import { BLOCKS, buildStreets, cut, type Run } from '@thebooleanjulian/world/roads/street-chunk.ts';
import { Car } from '@thebooleanjulian/world/vehicle/car.ts';
import { TUNER } from '@thebooleanjulian/world/vehicle/spec.ts';
import { DT, island } from './helpers.ts';

// The world's own tests try railings and walls all over the island. This makes sure the version the game uses has solid ones.
test('a green railing stops a car from either carriageway', () => {
  const { streets, all } = island(), blocks = new Map<string, Run[]>(); cut(streets, (key, r) => { const l = blocks.get(key); if (l) l.push(r); else blocks.set(key, [r]); }); let tried = 0, n = 0; const out: string[] = [];
  for (const [key, runs] of blocks) { if (n++ % 400) continue; const [i, j] = key.split(',').map(Number), ox = (i + 0.5) * BLOCKS, oz = (j + 0.5) * BLOCKS, d = buildStreets(runs, all, ox, oz), p = d.rail.pos; if (!p.length) continue;
    const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 }); world.timestep = DT; solids(world, d, ox, oz); const car = new Car(world, TUNER), bars = Array.from({ length: p.length / 12 }, (_, q) => q).filter(q => d.rail.uv[q * 8 + 2] === 3).map(q => q * 12);
    for (let k = bars.length >> 1; k < bars.length; k += 15) { const o = bars[k], dx = p[o + 3] - p[o], dz = p[o + 5] - p[o + 2], l = Math.hypot(dx, dz), x = ox + (p[o] + p[o + 3]) / 2, z = oz + (p[o + 2] + p[o + 5]) / 2, y = (p[o + 1] + p[o + 4]) / 2 - 0.14;
      for (const side of [1, -1]) for (const speed of [14, 45]) { const nx = (-dz / l) * side, nz = (dx / l) * side; world.step(); car.place(x + nx * 3.4, y, z + nz * 3.4, -nx, -nz, speed); tried++; for (let f = 0; f < 60; f++) { car.update(DT, { steer: 0, throttle: 0.3, brake: 0, handbrake: false }); world.step(); const q = car.body.translation(); if ((q.x - x) * nx + (q.z - z) * nz < -0.5) { out.push(`${x.toFixed(0)},${z.toFixed(0)} at ${speed} m/s`); break; } } } }
    world.free(); }
  assert.ok(tried > 100, `${tried} runs`); assert.deepEqual(out, []);
});

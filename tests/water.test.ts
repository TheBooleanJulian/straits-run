import assert from 'node:assert/strict';
import { test } from 'node:test';
import { island, net, place } from './helpers.ts';
import { ACROSS, COVER, LAND, SQUARE } from '@thebooleanjulian/world/game/mapfile.ts';
import { buildChunk, chunksOf } from '@thebooleanjulian/world/roads/chunk.ts';
const { tiles } = island(), wet = (x: number, z: number) => { const a = Math.floor(x / SQUARE), b = Math.floor(z / SQUARE), t = tiles.get(`${a}_${b}`); return !!t && t.cover[Math.floor((z - b * SQUARE) / COVER) * ACROSS + Math.floor((x - a * SQUARE) / COVER)] === LAND.water; };
test('an expressway bridge over a river has rails to look through, and still keeps cars on it', () => {
  // The TPE over the Serangoon river, and a flyover with land below.
  for (const [s, river] of [[7700, true], [6000, false]] as const) { const p = place('TPE-E', s), at = p.strip.x, k = [...at.keys()].reduce((a, i) => Math.abs(p.strip.s[i] - p.s) < Math.abs(p.strip.s[a] - p.s) ? i : a, 0), ref = chunksOf([p.strip]).find(c => c.from <= k && c.to > k)!, plain = buildChunk(ref, net.index), real = buildChunk(ref, net.index, wet);
    assert.deepEqual(real.walls, plain.walls, 'what stops a car is the same'); if (river) assert.ok(real.metal.pos.length > plain.metal.pos.length + 1000, 'rails'); else assert.deepEqual(real.solid.pos, plain.solid.pos); }
});

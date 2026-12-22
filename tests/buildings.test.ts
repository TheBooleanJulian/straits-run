import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { packCity, unpackCity } from '../src/game/cityfile.ts';
import { net } from './helpers.ts';

const raw = gunzipSync(readFileSync(new URL('../public/roads/buildings.bin', import.meta.url))), city = unpackCity(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength) as ArrayBuffer);

test('buildings survive packing', () => {
  const one = { kind: 2, height: 41.5, seen: true, ring: [-15000.2, 9000.1, -14980, 9000.1, -14980, 9030.7] }; assert.deepEqual(unpackCity(packCity(net.source, [one]).buffer).list, [one]);
});
test('no building stands on a road, and heights make sense', () => {
  const bad: string[] = []; assert.ok(city.list.length > 12000);
  for (const b of city.list) { if (!(b.height >= 1 && b.height < 300) || b.ring.length < 6) bad.push(`odd building at ${b.ring[0]},${b.ring[1]}: ${b.height} m`);
    for (let i = 0; i < b.ring.length; i += 2) for (const h of net.index.at(b.ring[i], b.ring[i + 1], 0.5)) if (h.y > -6.6 && h.y < b.height + 1) bad.push(`${h.strip.id}@${h.s.toFixed(0)}`); }
  assert.deepEqual(bad.slice(0, 10), []);
});

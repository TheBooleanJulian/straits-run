import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { net } from './helpers.ts';
import { readCameras, Watch } from '@thebooleanjulian/world/game/cameras.ts';
const all = readCameras(JSON.parse(readFileSync(new URL('../public/map/cameras.json', import.meta.url), 'utf8')), net.shift);

test('speed cameras stand by the roads of the map, some of them on the expressways', () => {
  assert.ok(all.length > 150); const by = all.filter(c => net.index.at(c.x, c.z, 14).length); assert.ok(by.length >= 15, `${by.length} by an expressway`); for (const c of all) assert.ok(c.limit === 0 || (c.limit >= 40 && c.limit <= 90), String(c.limit));
});

test('a camera shows on the way to it, and goes off once for a car over its limit', () => {
  const drive = (kmh: number, across = 0) => { const w = new Watch([{ x: 0, z: 0, limit: 70, light: false }]); let seen = Infinity, flashes = 0; for (let z = 500, t = 0; z > -100; z -= kmh / 3.6 / 15, t += 1 / 15) { const s = w.step(across, z, 0, kmh, false, t); if (s.ahead) { seen = Math.min(seen, 1e9); assert.equal(s.limit, 70); } if (s.flash) flashes++; if (z < -6) assert.equal(s.ahead, null, 'behind the car it is gone'); } return { seen, flashes }; };
  assert.deepEqual(drive(100, 5), { seen: 1e9, flashes: 1 }); assert.equal(drive(72, 5).flashes, 0, 'a little over is let go'); assert.deepEqual(drive(100, 60), { seen: Infinity, flashes: 0 });
});

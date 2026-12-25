import { test } from 'node:test';
import assert from 'node:assert/strict';
import { moves } from '../src/game/moves.ts';
import { follow } from '@thebooleanjulian/world/vehicle/autopilot.ts';
import { DT, net, onRoad, setup, start } from './helpers.ts';

const all = moves(net);
/** Known to fail, listed so that a new one is noticed. Empty: BKE southbound to KJE westbound was only ever found by running backwards along a slip road. */
const KNOWN = new Set<string>([]);
test('interchanges link the expressways', () => {
  const pairs = new Set(all.map(m => `${m.from}>${m.to}`));
  // A few that were shut before slip roads splitting off other slip roads counted as open.
  for (const p of ['PIE-E>CTE-N', 'PIE-E>KPE-N', 'PIE-W>CTE-S', 'KPE-S>ECP-E', 'BKE-N>SLE-E', 'TPE-E>KPE-S']) assert.ok(pairs.has(p), `${p} is missing`);
  assert.ok(pairs.size >= 40, `only ${pairs.size} movements`);
});
test('every movement from one expressway to another can be driven', () => {
  const at = setup(), { world, car } = at, failed: string[] = [];
  for (const m of all) { if (KNOWN.has(`${m.from}>${m.to}>${m.path[0].id}`)) continue;
    const first = m.exit.strip, path = [first, ...m.path], last = path.length - 1, begin = Math.max(5, m.exit.s - 160); let k = 0, land = -1, stuck = 0, ok = false;
    start(at, first, begin, 22);
    for (let i = 0; i < 120 * 240; i++) {
      const p = car.body.translation(); if (i % 30 === 0) at.near(p.x, p.z);
      const hits = net.index.at(p.x, p.z, 1).filter(h => Math.abs(h.y + 0.46 - p.y) < 1.5), now = hits.find(h => h.strip === path[k]);
      // Steer for the exit just before it, and for each next slip road once the car is on it or the last one ends.
      if (k === 0 ? now && now.s > m.exit.s - 60 : k < last && (hits.some(h => h.strip === path[k + 1]) || (now && now.s > path[k].s[path[k].n - 1] - 8))) k++;
      const here = hits.find(h => h.strip === path[k]);
      if (k === last && here) { if (land < 0) land = here.s; if (here.s > land + 120 || here.s > path[k].s[path[k].n - 1] - 10) { ok = true; break; } }
      const c = follow(car, path[k], net.index, path[k].kind === 'carriageway' ? 27 : 20); car.update(DT, c); world.step();
      if (i % 12 === 0 && !onRoad(car)) break;
      stuck = car.telemetry.speed < 1 && i > 400 ? stuck + 1 : 0; if (stuck > 120) break;
    }
    if (!ok) { const p = car.body.translation(); failed.push(`${m.from} to ${m.to} by ${m.path.map(q => q.id).join(', ')}: stopped on ${path[k].id} at (${p.x.toFixed(0)}, ${p.z.toFixed(0)})`); }
  }
  world.free(); assert.deepEqual(failed, []);
});

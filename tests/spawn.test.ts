import { test } from 'node:test';
import assert from 'node:assert/strict';
import { frameAt, lanesAt } from '@thebooleanjulian/world/roads/strip.ts';
import { EDGE, LANE_W } from '@thebooleanjulian/world/game/streets.ts';
import { laneAt, Traffic, type Vehicle } from '@thebooleanjulian/world/traffic/traffic.ts';
import { TRAILERS } from '@thebooleanjulian/world/traffic/designs.ts';
import { find } from '@thebooleanjulian/world/game/network.ts';
import { Race } from '../src/game/race.ts';
import { COURSES } from '../src/game/routes.ts';
import { PLACES } from '../src/game/places.ts';
import { boxesOverlap, clearNear, clearOverlapping, spawnLat } from '../src/game/spawn.ts';
import { island, net } from './helpers.ts';

const dice = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

test('every start place is put in the middle of a lane on its road', () => {
  const { all } = island();
  for (const p of PLACES) {
    if (p.street) {
      const h = all.at(p.street.x, p.street.z, 40).filter(q => q.strip.street?.name === p.street!.name).sort((a, b) => Math.abs(a.lateral) - Math.abs(b.lateral))[0];
      assert.ok(h, p.name); const st = h.strip, f = frameAt(st, h.s), i = Math.max(0, st.s.findIndex(v => v >= h.s)), lanes = st.street!.f[i];
      const lat = spawnLat(st, h.s), centres = Array.from({ length: lanes }, (_, k) => -f.half + EDGE + (k + 0.5) * LANE_W);
      assert.ok(centres.some(c => Math.abs(c - lat) < 1e-6), `${p.name}: ${lat.toFixed(2)} is between lanes ${centres.map(c => c.toFixed(2)).join(', ')}`);
    } else {
      const at = find(net, ...p.at)!, st = at.strip, n = lanesAt(st, at.s), lat = spawnLat(st, at.s);
      assert.ok(Array.from({ length: n }, (_, k) => laneAt(st, at.s, k)).some(c => Math.abs(c - lat) < 1e-6), `${p.name}: ${lat.toFixed(2)} is not a lane centre`);
    }
  }
});

test('race grids put the player in their lane and clear of every rival', () => {
  for (const [k, c] of COURSES.entries()) {
    const t = new Traffic(net.index, null, dice(k + 1)), r = new Race(net, c, t), g = r.grid, f = frameAt(g.strip, g.s), lat = spawnLat(g.strip, g.s, g.lane);
    assert.ok(Math.abs(lat - laneAt(g.strip, g.s, g.lane)) < 1e-6, `${c.id}: grid lane`);
    const me = { x: f.x - f.tz * lat, z: f.z + f.tx * lat, yaw: Math.atan2(-f.tx, -f.tz), length: 4.6, width: 1.8 };
    for (const o of t.cars) assert.ok(!boxesOverlap(me, o), `${c.id}: a rival starts on the player`);
  }
});

test('clearing around the player catches a trailer even when the cab is further away', () => {
  const t = new Traffic(net.index, null, () => 0.5), trailer = { box: 40 as const, x: 6.15, y: 0, z: 0, ax: 0, az: 0, yaw: 0, pitch: 0, vx: 0, vz: 0, body: null };
  const mk = (id: number, x: number, tr?: typeof trailer) => ({ id, kind: { id: 'lorry' }, model: { id: 'skania' }, x, z: 0, y: 0, yaw: 0, length: 6.1, width: 2.5, spots: [], body: null, racer: undefined, trailer: tr, speed: 0 } as unknown as Vehicle);
  t.cars.push(mk(1, 13, trailer), mk(2, 30));
  clearNear(t, 0, 0, 12);
  assert.deepEqual(t.cars.map(c => c.id), [2], 'the lorry whose cab is 13 m away still has its trailer 6 m from the player');
});

test('a vehicle or trailer overlapping the player is removed before play resumes', () => {
  const t = new Traffic(net.index, null, () => 0.5), trailer = { box: 40 as const, x: 0, y: 0, z: -5.15, ax: 0, az: 0, yaw: 0, pitch: 0, vx: 0, vz: 0, body: null };
  const truck = { id: 1, kind: { id: 'lorry' }, model: { id: 'skania' }, x: 0, z: -12, y: 0, yaw: 0, length: 6.1, width: TRAILERS[40].W, spots: [], body: null, racer: undefined, trailer, speed: 0 } as unknown as Vehicle;
  const far = { ...truck, id: 2, z: -40, trailer: { ...trailer, z: -33.15 } } as unknown as Vehicle;
  t.cars.push(truck, far);
  const me = { x: 0, z: 0, yaw: 0, length: 4.6, width: 1.8 };
  assert.ok(boxesOverlap(me, { x: trailer.x, z: trailer.z, yaw: trailer.yaw, length: TRAILERS[40].L, width: TRAILERS[40].W }), 'the trailer itself overlaps the player');
  clearOverlapping(t, me);
  assert.deepEqual(t.cars.map(c => c.id), [2]);
});

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { island, net, place } from './helpers.ts';
import { frameAt } from '@thebooleanjulian/world/roads/strip.ts';
import { lightAt } from '@thebooleanjulian/world/game/furniture.ts';
import { Buses, type BusFile, busFor, FIRST, OFF, SIGNS } from '@thebooleanjulian/world/traffic/services.ts';
import { Town, type Block, type Townsman } from '@thebooleanjulian/world/traffic/town.ts';
import { Traffic } from '@thebooleanjulian/world/traffic/traffic.ts';
const file = JSON.parse(readFileSync(new URL('../public/map/buses.json', import.meta.url), 'utf8')) as BusFile, buses = new Buses(file, net.strips), no = (k: number) => file.services[k][0], here = (id: string, s: number) => { const p = place(id, s); return new Set(buses.at(p.strip, p.s).map(no)); };
const decks = (m: { body: { type: string } }) => m.body.type === 'bus' ? (m.body as unknown as { decks: number }).decks : 0; let seed = 11; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

test('services are where they run: 858 along the whole TPE to the airport, 161 only at its western end, 36 on the ECP', () => {
  assert.ok(file.services.length > 700); assert.ok(here('TPE-E', 11000).has('858') && here('TPE-E', 14800).has('858')); assert.ok(here('TPE-E', 4000).has('161') && !here('TPE-E', 11000).has('161')); assert.ok(here('ECP-E', 11000).has('36') && !here('ECP-E', 11000).has('858'));
});
test('no double-decker runs on a service that has none, and none at all where every service is single-deck', () => {
  for (const [id, s] of [['TPE-E', 14800], ['TPE-W', 700]] as const) { const p = place(id, s); assert.ok(buses.at(p.strip, p.s).length > 3); for (let i = 0; i < 400; i++) { const b = busFor(buses, p.strip, p.s, rnd(), rnd()); assert.notEqual(decks(b.model), 2, `${id} ${s}: ${SIGNS[b.sign].no}`); } }
  let two = 0; for (let i = 0; i < 400; i++) { const p = place('TPE-E', 4000), b = busFor(buses, p.strip, p.s, rnd(), rnd()); if (decks(b.model) === 2) { two++; assert.equal(file.services[b.service!][2], 0); } } assert.ok(two > 20, `${two} where 161 and 168 run`);
});
test('buses on the expressways show a service of that road', () => {
  for (const [id, s] of [['TPE-E', 12500], ['SLE-E', 6000], ['KJE-E', 2000]] as const) { const p = place(id, s), f = frameAt(p.strip, p.s), t = new Traffic(net.index, null, rnd); t.buses = buses; t.target = 140; t.populate({ x: f.x, y: f.y, z: f.z, vx: 0, vz: 0, length: 4.6, width: 1.8 } as never, true); const list = t.cars.filter(c => c.kind.id === 'bus'); assert.ok(list.length > 3, `${id}: ${list.length} buses`);
    for (const c of list) if (c.service !== undefined) { assert.ok(buses.runs(c.service, c.strip, c.s), `${no(c.service)} on ${c.strip.id}`); assert.equal(c.sign, FIRST + c.service); if (decks(c.model) === 2) assert.equal(file.services[c.service][2], 0); } }
});
test('in town a bus follows its route from street to street', () => { seed = 11; // its own start, so that it doesn't hang on what the tests before it drew
  const isl = island(), byId = new Map(isl.streets.map(s => [s.id, s])), blocks: Block[] = [...isl.tiles].map(([key, tile]) => ({ key, tile, strips: tile.streets.map(s => byId.get(`street ${s.id}`)!) })), x = 9794, z = -6200; let clock = 0; const t = new Town(isl.all, null, (g, a) => lightAt(clock, g, a), rnd), me = { x, y: 1e3, z, vx: 0, vz: 0, length: 4.6, width: 1.8 };
  t.buses = buses; for (const b of blocks) { const [a, c] = b.key.split('_').map(Number); if (Math.hypot(a * 2000 + 1000 - x, c * 2000 + 1000 - z) < 2400) t.add(b); } t.target = 60; t.populate(me, true); let on = 0, off = 0; const seen = new Set<number>();
  const known = new Map<number, unknown>(); let kept = 0, bridged = 0;
  for (let i = 0; i < 400 * 30; i++) { clock += 1 / 30; t.step(1 / 30, me); if (i % 15 === 0) t.populate(me);
    for (const c of t.cars as Townsman[]) { if (c.service === undefined) continue; seen.add(c.id); const moved = known.has(c.id) && known.get(c.id) !== c.leg; known.set(c.id, c.leg); if (moved && c.sign !== OFF) { if (buses.runs(c.service, c.leg.strip, 0, c.leg.dir)) kept++; else bridged++; } if (i % 30 === 0) { if (c.sign === OFF) off++; else on++; } } }
  assert.ok(seen.size >= 4, `${seen.size} buses`); assert.ok(kept > 30 && bridged <= kept * 0.05, `${kept} turns on the route, ${bridged} across a gap`); assert.ok(on > off * 4, `${on} on their route, ${off} past its end`);
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Street } from '@thebooleanjulian/world/game/mapfile.ts';
import { frameAt } from '@thebooleanjulian/world/roads/strip.ts';
import { GpsGraph, OFF_ROUTE, distanceText, gpsCue, gpsFacing, gpsProgress, timeText } from '../src/game/gps.ts';
import { DEPOT } from '../src/game/depot.ts';
import { island, land, net, place } from './helpers.ts';

const loaded = island();
const raw: Street[] = [...loaded.tiles.values()].flatMap(t => t.streets);
const graph = new GpsGraph(net, raw, land);

test('the GPS graph has the whole island and joins the expressways to the streets', () => {
  assert.ok(graph.counts.streets > 30000, `${graph.counts.streets} streets`);
  assert.ok(graph.counts.strips > 500, `${graph.counts.strips} expressway strips`);
  // Every open end of a slip road should find a street to join.
  const open = net.strips.filter(s => s.kind === 'ramp' && !s.dead).length;
  assert.ok(open > 500);
  assert.ok(graph.match(DEPOT.x, DEPOT.z, 80)?.name.includes('Sengkang East Road'), 'the garage has a road beside it');
});

test('a route across the island is drivable, continuous and uses the expressways', () => {
  const to = place('PIE-W', 12000), f = frameAt(to.strip, to.s), r = graph.route({ x: DEPOT.x, z: DEPOT.z }, { x: f.x, z: f.z });
  assert.ok(r.length > 8000, `length ${r.length}`);
  assert.ok(r.legs.some(l => l.kind === 'expressway'), 'uses an expressway');
  assert.ok(r.legs.some(l => l.kind === 'street'), 'uses the streets');
  assert.ok(r.legs.some(l => l.kind === 'ramp'), 'uses a slip road');
  assert.ok(r.steps.length >= 2 && r.steps[r.steps.length - 1].title === 'Destination');
  let line = 0; for (let i = 1; i < r.points.length; i++) line += Math.hypot(r.points[i].x - r.points[i - 1].x, r.points[i].z - r.points[i - 1].z);
  assert.ok(Math.abs(line - r.length) / r.length < 0.02, `the line is the route (${line.toFixed(0)} against ${r.length.toFixed(0)})`);
  for (let i = 1; i < r.legs.length; i++) { const a = r.legs[i - 1].points, b = r.legs[i].points; assert.ok(Math.hypot(a[a.length - 1].x - b[0].x, a[a.length - 1].z - b[0].z) < 35, 'legs join up'); }
  assert.ok(Math.hypot(r.destination.x - f.x, r.destination.z - f.z) < 15, 'ends on the road where it was asked');
  let total = 0; for (const l of r.legs) { total += l.length; assert.ok(l.length > 0 && l.points.length >= 2); }
  assert.ok(Math.abs(total - r.length) < 0.1, 'legs add up to the route');
  assert.ok(r.time > 0 && r.time < 3600);
  // A point in the middle of the route is on a real road, and the guide names the next turn and its distance.
  const mid = r.points[Math.floor(r.points.length / 2)], near = loaded.all.at(mid.x, mid.z, 8);
  assert.ok(near.length > 0, 'the line lies on a road');
  const turn = r.steps[0], cue = gpsCue(r, turn.at - 120);
  assert.equal(cue.turn, turn.turn); assert.ok(Math.abs(cue.left - 120) < 2); assert.ok(cue.soon);
  assert.equal(gpsCue(r, r.length - 2).title, 'Destination');
});

test('the guide says to continue when there are no turns left, and to arrive at the end', () => {
  const to = place('PIE-W', 12000), f = frameAt(to.strip, to.s), r = graph.route({ x: DEPOT.x, z: DEPOT.z }, { x: f.x, z: f.z });
  const after = r.steps.length >= 2 ? r.steps[r.steps.length - 2].at + 1 : 0, cue = gpsCue(r, after);
  assert.equal(cue.turn, 0); assert.match(cue.title, /Stay on|Continue/); assert.ok(cue.left > 0);
  assert.equal(gpsCue(r, r.length + 5).text, 'You have arrived');
  assert.equal(distanceText(480), '480 m'); assert.equal(distanceText(12400), '12.4 km');
  assert.equal(timeText(50), '1 min'); assert.equal(timeText(3900), '1 h 5 min');
});

test('a one-way street is never driven the wrong way', () => {
  const A = [50000, 50000], B = [50100, 50000], C = [50100, 50100];
  const streets: Street[] = [
    { id: 900001, name: 'One Way', rank: 2, link: false, one: true, lit: 0, pts: [[A[0], A[1], 0, 2, 0, 0], [B[0], B[1], 0, 2, 0, 0]] },
    { id: 900002, name: 'East Side', rank: 2, link: false, one: false, lit: 0, pts: [[B[0], B[1], 0, 1, 1, 0], [C[0], C[1], 0, 1, 1, 0]] },
    { id: 900003, name: 'North Side', rank: 2, link: false, one: false, lit: 0, pts: [[C[0], C[1], 0, 1, 1, 0], [A[0], A[1], 0, 1, 1, 0]] },
  ];
  const g = new GpsGraph(net, streets);
  const there = g.route({ x: A[0], z: A[1] }, { x: B[0], z: B[1] });
  assert.equal(there.legs.length, 1); assert.equal(there.legs[0].name, 'One Way'); assert.ok(Math.abs(there.length - 100) < 1);
  const back = g.route({ x: B[0], z: B[1] }, { x: A[0], z: A[1] });
  assert.ok(back.length > 200, `went round (${back.length})`);
  assert.ok(back.legs.every(l => l.name !== 'One Way'), 'did not reverse along the one-way');
});

test('leaving the route is noticed, and a new route starts from where the car is', () => {
  const to = place('PIE-W', 12000), f = frameAt(to.strip, to.s), r = graph.route({ x: DEPOT.x, z: DEPOT.z }, { x: f.x, z: f.z });
  const first = gpsProgress(r, r.points[0].x, r.points[0].z, 0); assert.ok(first.dist < 2);
  // Well off the line: the nearest point is farther than the off-route limit.
  const away = gpsProgress(r, DEPOT.x + 600, DEPOT.z + 600, 10); assert.ok(away.dist > OFF_ROUTE);
  // From there the planner makes a fresh route whose first point is near the car.
  const again = graph.route({ x: DEPOT.x + 600, z: DEPOT.z + 600 }, { x: f.x, z: f.z });
  assert.ok(Math.hypot(again.points[0].x - (DEPOT.x + 600), again.points[0].z - (DEPOT.z + 600)) < 260);
  assert.ok(again.length > 1000);
});

test('a click far from any road is refused, and nearby roads snap', () => {
  let threw = false; try { graph.route({ x: DEPOT.x, z: DEPOT.z }, { x: 60000, z: 60000 }); } catch (e) { threw = /No road near there/.test((e as Error).message); }
  assert.ok(threw, 'open sea refuses a destination');
  const m = graph.match(DEPOT.x, DEPOT.z, 80); assert.ok(m && m.dist < 80 && /Sengkang East Road/.test(m.name));
});

const road = (id: number, name: string, one: boolean, ...at: [number, number][]): Street => ({ id, name, rank: 2, link: false, one, lit: 0, pts: at.map(([x, z]) => [x, z, 0, one ? 2 : 1, one ? 0 : 1, 0]) });

test('a one-way street is used the wrong way only when there is no other way', () => {
  const g = new GpsGraph(net, [road(900011, 'Trap', true, [50000, 50000], [50200, 50000])]);
  const r = g.route({ x: 50150, z: 50000 }, { x: 50050, z: 50000 });
  assert.ok(Math.abs(r.length - 100) < 1); assert.equal(r.legs.length, 1);
});

test('directions name real turns only, not every block of the same road', () => {
  // Main Road in three blocks, then left (north) into Side Street. North is -z.
  const g = new GpsGraph(net, [road(900021, 'Main Road', false, [50000, 50000], [50100, 50000]), road(900022, 'Main Road', false, [50100, 50000], [50200, 50000]), road(900023, 'Main Road', false, [50200, 50000], [50300, 50000]), road(900024, 'Side Street', false, [50300, 50000], [50300, 49800])]);
  const r = g.route({ x: 50010, z: 50000 }, { x: 50300, z: 49850 });
  assert.deepEqual(r.steps.map(s => s.title), ['Turn left', 'Destination']); assert.equal(r.steps[0].turn, -1); assert.match(r.steps[0].text, /Side Street/); assert.ok(Math.abs(r.steps[0].at - 290) < 1);
});

test('a car facing away from the route is told so, or sent to the next junction to turn round', () => {
  const g = new GpsGraph(net, [road(900031, 'Long Road', false, [50000, 50000], [50400, 50000])]), east = -Math.PI / 2, west = Math.PI / 2;
  const far = g.route({ x: 50100, z: 50000, yaw: east }, { x: 50010, z: 50000 }); assert.equal(far.legs.length, 1); assert.ok(gpsFacing(far, 0, east) < -0.9); assert.ok(gpsFacing(far, 0, west) > 0.9);
  // The junction is 20 m ahead: turning there is quicker than stopping to turn round.
  const near = g.route({ x: 50380, z: 50000, yaw: east }, { x: 50010, z: 50000 }); assert.equal(near.steps[0].title, 'Make a U-turn'); assert.equal(near.steps[0].turn, 1); assert.ok(gpsFacing(near, 0, east) > 0.9);
  // Coming back over the same tarmac, the way the car faces says which half of the route it is on.
  const out = gpsProgress(near, 50390, 50000, 0, east), home = gpsProgress(near, 50390, 50000, 0, west); assert.ok(out.d < 15); assert.ok(home.d > 25, `${home.d}`);
});

test('building the graph a little at a time gives the same routes', async () => {
  const g = await GpsGraph.load(net, raw, land), at = place('PIE-W', 12000), f = frameAt(at.strip, at.s), to = { x: f.x, z: f.z }; assert.deepEqual(g.counts, graph.counts);
  assert.equal(g.route({ x: DEPOT.x, z: DEPOT.z }, to).length, graph.route({ x: DEPOT.x, z: DEPOT.z }, to).length);
});

test('nearly every trip between two streets has a legal way', () => {
  let seed = 7, none = 0; const next = () => (seed = (seed * 16807) % 2147483647) / 2147483647, pick = () => { const s = raw[Math.floor(next() * raw.length)], p = s.pts[s.pts.length >> 1]; return { x: p[0], z: p[1] }; };
  for (let i = 0; i < 100; i++) try { graph.route(pick(), pick()); } catch { none++; }
  assert.ok(none <= 3, `${none} of 100 had no way`);
});

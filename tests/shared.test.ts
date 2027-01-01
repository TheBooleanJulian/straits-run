import assert from 'node:assert/strict';
import { test } from 'node:test';
import RAPIER from '@dimforge/rapier3d-compat';
import { World } from '../server/world.ts';
import { parseClient, type State, type ToClient, type ToServer } from '../shared/online.ts';
import { lightAt } from '@thebooleanjulian/world/game/furniture.ts';
import { Crowd, overlap } from '../src/online/crowd.ts';
import { arc, Clock, Link, placeAt } from '../src/online/link.ts';
import { Shared } from '../src/online/share.ts';
import { frameAt } from '@thebooleanjulian/world/roads/strip.ts';
import { Traffic, type Vehicle } from '@thebooleanjulian/world/traffic/traffic.ts';
import { Town, type Block } from '@thebooleanjulian/world/traffic/town.ts';
import { Car } from '@thebooleanjulian/world/vehicle/car.ts';
import { TUNER } from '@thebooleanjulian/world/vehicle/spec.ts';
import { DT, island, net, place } from './helpers.ts';

const dice = (seed: number) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
/** The internet between some pages and one server: every message takes 40 to 110 ms each way, in order, and every page's clock is its own. */
class Net {
  now = 0; private mail: { at: number; go: () => void }[] = []; private lines = new Map<string, number>(); private rnd = dice(5); links = new Map<number, Wire>(); world = new World((id, m) => { const text = JSON.stringify(m); this.post(`s${id}`, () => { const l = this.links.get(id); l?.hear(JSON.parse(text) as ToClient, l.here()); }); }); private beat = 0; bytes = 0; sent = 0;
  post(line: string, go: () => void) { const at = Math.max(this.lines.get(line) ?? 0, this.now + 40 + this.rnd() * 70); this.lines.set(line, at + 0.01); this.mail.push({ at, go }); }
  run(ms: number) { this.now += ms; const due = this.mail.filter(m => m.at <= this.now).sort((a, b) => a.at - b.at); this.mail = this.mail.filter(m => m.at > this.now); for (const m of due) m.go(); if (this.now - this.beat > 66) { this.beat = this.now; this.world.tick(this.now + 1e6); } }
}
class Wire extends Link {
  net: Net; id: number; skew: number; constructor(n: Net, id: number, skew: number) { super('x'); this.net = n; this.id = id; this.skew = skew; n.links.set(id, this); }
  here() { return this.net.now + this.skew; }
  protected override send(m: ToServer) { const text = JSON.stringify(m); this.net.bytes += text.length; this.net.sent++; this.net.post(`c${this.id}`, () => { const got = parseClient(text); assert.ok(got, `the server took ${text.slice(0, 200)}`); this.net.world.hear(this.id, got, this.net.now + 1e6); }); }
  enter() { this.net.world.join({ t: 'join', name: `P${this.id}`, ride: 'cyvic', v: 'x', colour: -1, finish: 0 }, this.net.now + 1e6, this.id); }
}
const isl = island(), byId = new Map(isl.streets.map(s => [s.id, s])), blocks: Block[] = [...isl.tiles].map(([key, tile]) => ({ key, tile, strips: tile.streets.map(s => byId.get(`street ${s.id}`)!) })), near = (x: number, z: number) => blocks.filter(b => { const [a, c] = b.key.split('_').map(Number); return Math.hypot(Math.max(0, a * 2000 - x, x - a * 2000 - 2000), Math.max(0, c * 2000 - z, z - c * 2000 - 2000)) < 900; });
/** One player's page: its connection, its traffic, and the player, who moves along as told. */
class Page {
  link: Wire; traffic: Traffic; town: Town; shared: Shared; crowd: Crowd; me = { x: 0, y: 0, z: 0, vx: 0, vz: 0, length: 4.6, width: 1.8 }; yaw = 0; paused = false; t = 0; steps = 0;
  constructor(n: Net, id: number, at: (t: number) => [number, number, number, number, number], target: number, streets: number) {
    this.link = new Wire(n, id, id * 12345); this.at = at; this.traffic = new Traffic(net.index, null, dice(id)); this.town = new Town(isl.all, null, (g, a) => lightAt(n.now / 1000, g, a), dice(id + 50)); this.shared = new Shared(this.link, this.traffic, this.town, net.strips); this.crowd = new Crowd(this.link, null); this.traffic.target = target; this.town.target = streets; this.move(0); if (streets) for (const b of near(this.me.x, this.me.z)) this.town.add(b); this.traffic.populate(this.me, true); this.town.populate(this.me, true);
  }
  at: (t: number) => [number, number, number, number, number];
  private move(t: number) { const [x, y, z, yaw, v] = this.at(t); Object.assign(this.me, { x, y, z, vx: -Math.sin(yaw) * v, vz: -Math.cos(yaw) * v }); this.yaw = yaw; this.v = v; } v = 0;
  step(dt: number) {
    const l = this.link, here = l.here(); l.moment = here; if (!this.paused) this.move((this.t += dt)); this.shared.sweep(here, { ...this.me, paused: this.paused }); this.traffic.guests = this.town.guests = this.crowd.solid;
    { const me = this.paused ? { ...this.me, y: this.me.y + 1000 } : this.me; this.traffic.step(dt, me); this.town.step(dt, me); } if (!this.paused) { if (++this.steps % 15 === 0) { this.traffic.populate(this.me); this.town.populate(this.me); } } this.crowd.step(dt, { ...this.me, yaw: this.yaw }, false);
    const s: State = [this.me.x, this.me.y, this.me.z, this.yaw, 0, this.paused ? 0 : this.v, this.paused ? 16 : 0]; l.tell(s, here, () => this.shared.goods(here, { ...this.me, paused: this.paused })); l.moment = null;
  }
  get cars(): Vehicle[] { return [...this.traffic.cars, ...this.town.cars]; }
}
const along = (id: string, s0: number, v: number, lat = -2) => { const st = place(id, s0).strip, from = place(id, s0).s; return (t: number): [number, number, number, number, number] => { const f = frameAt(st, from + v * t); return [f.x - f.tz * lat, f.y, f.z + f.tx * lat, Math.atan2(-f.tx, -f.tz), v]; }; };
/** How well the pages agree about the traffic near both players. */
function compare(a: Page, b: Page, r = 260) {
  const close = (c: Vehicle) => Math.hypot(c.x - a.me.x, c.z - a.me.z) < r && Math.hypot(c.x - b.me.x, c.z - b.me.z) < r, there = new Map(b.cars.map(c => [c.net, c])), off: number[] = []; let alone = 0, both = 0, twice = 0, none = 0;
  for (const c of a.cars) if (close(c)) { const o = c.net === undefined ? undefined : there.get(c.net); if (!o) { alone++; continue; } both++; off.push(Math.hypot(o.x - c.x, o.z - c.z)); if (c.from === undefined && o.from === undefined) twice++; if (c.from !== undefined && o.from !== undefined) none++; } off.sort((p, q) => p - q); return { alone, both, twice, none, mid: off[off.length >> 1] ?? 0, most: off[Math.floor(off.length * 0.95)] ?? 0 };
}

for (const [name, spots, target, streets, wide] of [['an expressway', [along('TPE-E', 5000, 24), along('TPE-E', 5120, 24, -5.5)], 70, 0, 300], ['streets', [(): [number, number, number, number, number] => [9794, 15, -6200, 0, 0], (): [number, number, number, number, number] => [9850, 15, -6120, 0, 0]], 0, 45, 300]] as const) test(`two players on ${name} meet the same traffic, moving smoothly`, () => {
  const n = new Net(), pages = spots.map((at, i) => new Page(n, i + 1, at as Page['at'], target, streets)), was = new Map<Vehicle, { x: number; z: number; v: number }>(); let jumps = 0, looks = 0, worst = 0; const seen: ReturnType<typeof compare>[] = [];
  pages[0].link.enter(); for (let i = 0; i < 60 * 40; i++) { if (i === 120) pages[1].link.enter(); n.run(1000 / 60); for (const p of pages) p.step(1 / 60); const [a, b] = pages;
    if (i > 600) for (const p of pages) for (const c of p.cars) { if (c.from === undefined || Math.hypot(c.x - p.me.x, c.z - p.me.z) > 250) { was.delete(c); continue; } const o = was.get(c); if (o) { looks++; const by = Math.abs(Math.hypot(c.x - o.x, c.z - o.z) - (c.speed + o.v) / 120); worst = Math.max(worst, by); if (by > 0.35) jumps++; } was.set(c, { x: c.x, z: c.z, v: c.speed }); }
    if (i > 600 && i % 30 === 0) seen.push(compare(a, b, wide)); }
  const sum = (k: 'alone' | 'both' | 'twice' | 'none') => seen.reduce((t, s) => t + s[k], 0), mid = Math.max(...seen.map(s => s.mid)), most = seen.map(s => s.most).sort((a, b) => a - b)[Math.floor(seen.length * 0.9)], owned = pages.map(p => p.cars.filter(c => c.from === undefined).length), all = pages.map(p => p.cars.length);
  console.log(`${name}: ${sum('both')} in both, ${sum('alone')} in one only, ${sum('twice')} run twice, ${sum('none')} by nobody; apart ${mid.toFixed(2)} m in the middle, ${most.toFixed(2)} at most; ${jumps} jumps in ${looks} looks, worst ${worst.toFixed(2)} m; run ${owned} of ${all}; ${(n.bytes / n.now).toFixed(1)} kB/s, ${(n.sent / n.now * 1000).toFixed(0)} messages/s up in all`);
  assert.ok(sum('both') > 200); assert.ok(sum('alone') < sum('both') * 0.04, 'the same vehicles'); assert.ok(sum('twice') + sum('none') < sum('both') * 0.03, 'each run by one page'); assert.ok(mid < 0.8 && most < 2.5, 'in the same places'); assert.ok(jumps < looks * 0.002, 'no jumps');
  // One pauses: the other runs it all, and it drives on. Then the one who paused leaves altogether.
  const [a, b] = pages; b.paused = true; for (let i = 0; i < 900; i++) { n.run(1000 / 60); a.step(1 / 60); b.step(1 / 60); } const kept = a.cars.filter(c => Math.hypot(c.x - a.me.x, c.z - a.me.z) < 300); assert.ok(kept.filter(c => c.from !== undefined).length <= kept.length * 0.1, `${kept.filter(c => c.from !== undefined).length} of ${kept.length} still with the one who paused`);
  const before = a.cars.length; n.world.leave(2); n.links.delete(2); for (let i = 0; i < 300; i++) { n.run(1000 / 60); a.step(1 / 60); } assert.equal(a.cars.filter(c => c.from !== undefined).length, 0); assert.ok(a.cars.length > before * 0.8, `${a.cars.length} of ${before}`);
});

test('another player is drawn where they are now, without going back and forth', () => {
  const n = new Net(), a = new Page(n, 1, along('TPE-E', 5000, 28), 0, 0), b = new Page(n, 2, along('TPE-E', 5030, 28), 0, 0); a.link.enter(); b.link.enter(); let worst = 0, back = 0, rough = 0, looks = 0, was: { x: number; z: number } | null = null; const off: number[] = [];
  for (let i = 0; i < 60 * 25; i++) { n.run(1000 / 60); a.step(1 / 60); b.step(1 / 60); const v = a.crowd.vehicle(2); if (!v || i < 300) continue; const e = Math.hypot(v.x - b.me.x, v.z - b.me.z); off.push(e); worst = Math.max(worst, e); const f = [-Math.sin(b.yaw), -Math.cos(b.yaw)], d = (o: { x: number; z: number }) => (v.x - o.x) * f[0] + (v.z - o.z) * f[1]; if (was) { looks++; const by = d(was); if (by < 0) back++; if (Math.abs(by - 28 / 60) > 0.2) rough++; } was = { x: v.x, z: v.z }; }
  off.sort((x, y) => x - y); console.log(`others at 100 km/h: ${off[off.length >> 1].toFixed(2)} m off in the middle, ${worst.toFixed(2)} at worst, ${rough} rough steps of ${looks}`); assert.ok(looks > 1000); assert.equal(back, 0); assert.ok(rough < looks * 0.02); assert.ok(off[off.length >> 1] < 1.2 && worst < 3);
});

test('another player close by, who can be touched, speeds up and brakes without swinging to and fro', () => {
  // Side by side and then apart, one page with the physics on: full throttle, hard braking and steady driving in turn.
  const n = new Net(), a = new Wire(n, 1, 12345), b = new Wire(n, 2, 24690), world = new RAPIER.World({ x: 0, y: -9.81, z: 0 }); world.timestep = DT; a.enter(); b.enter(); const crowd = new Crowd(a, world), step = DT; let z = 0, v = 20, was = NaN, wasV = NaN, swings = 0, way = 0, looks = 0, turnAt = 0; const off: number[] = [], jolts: number[] = [];
  for (let i = 0; i * step < 40; i++) {
    const t = i * step, phase = t % 8, pull = phase < 3 ? 6 : phase < 4 ? 0 : phase < 6 ? -9 : 0; v = Math.max(5, Math.min(40, v + pull * step)); z -= v * step; n.run(step * 1000); a.moment = a.here(); b.moment = b.here();
    b.tell([3, 0, z, 0, 0, v, 0], b.here()); a.tell([0, 0, z, 0, 0, v, 0], a.here()); crowd.step(step, { x: 0, y: 0, z, vx: 0, vz: -v, length: 4.6, width: 1.8, yaw: 0 }); world.step(); crowd.after(); const c = crowd.vehicle(2); if (!c || t < 5) { was = NaN; continue; } assert.ok(crowd.touchable(2), 'solid all along');
    const gap = c.z - z; off.push(Math.abs(gap)); if (Number.isFinite(was)) { const dv = (gap - was) / step; if (Number.isFinite(wasV)) jolts.push(Math.abs(dv - wasV)); wasV = dv; looks++; } /* a swing: back again by more than 15 cm */ if (!way) { way = 1; turnAt = gap; } else if ((gap - turnAt) * way > 0) turnAt = gap; else if (Math.abs(gap - turnAt) > 0.15) { swings++; way = -way; turnAt = gap; } was = gap;
  }
  const mid = (l: number[], q: number) => l.sort((x, y) => x - y)[Math.floor(l.length * q)]; console.log(`solid beside you: ${mid(off, 0.5).toFixed(2)} m off in the middle, ${mid(off, 0.95).toFixed(2)} for 95%, ${(swings / (looks * step)).toFixed(2)} swings a second, jolts of ${mid(jolts, 0.95).toFixed(2)} m/s`);
  assert.ok(swings / (looks * step) < 1.2, `${swings} swings`); assert.ok(mid(jolts, 0.95) < 0.4); assert.ok(mid(off, 0.95) < 0.6);
});

test('the server\'s clock is worked out from the quickest answer, and curves are carried on', () => {
  const c = new Clock(); c.guess(5000, 100); assert.equal(c.off, 4900); c.heard(1000, 6400, 1200); c.heard(2000, 7010, 2020); c.heard(3000, 8500, 3400); assert.equal(c.off, 5000);
  const [x, z, yaw] = arc(0, 0, 0, 10, 1, Math.PI / 2); assert.ok(Math.abs(x + 10) < 0.01 && Math.abs(z + 10) < 0.01 && Math.abs(yaw - Math.PI / 2) < 1e-9, 'a quarter turn to the left');
  const s = (t: number): { t: number; s: State } => { const [px, pz, py] = arc(0, 0, 0, 15, 0.5, t); return { t: t * 1000, s: [px, 0, pz, py, 0, 15, 0] }; }, got = placeAt([s(1), s(1.1)], 1300)!, want = s(1.3).s; assert.ok(Math.hypot(got[0] - want[0], got[2] - want[2]) < 0.05);
  assert.ok(overlap({ x: 0, z: 0, yaw: 0, length: 4, width: 2 }, { x: 1.9, z: 0, yaw: 0, length: 4, width: 2 })); assert.ok(!overlap({ x: 0, z: 0, yaw: 0, length: 4, width: 2 }, { x: 2.1, z: 0, yaw: 0, length: 4, width: 2 }));
});

test('players touch: a car that runs into another is stopped by it and pushes it, and one that appears on top of you can be driven out of', () => {
  const run = (gap: number, v: number, lights = 0) => { const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 }); world.timestep = DT; world.createCollider(RAPIER.ColliderDesc.cuboid(500, 1, 500).setTranslation(0, -1, 0)); const car = new Car(world, TUNER); car.place(0, 0, 0, 0, -1); for (let i = 0; i < 60; i++) { car.update(DT, { steer: 0, throttle: 0, brake: 0, handbrake: false }); world.step(); } const p0 = car.body.translation(); car.body.setLinvel({ x: 0, y: 0, z: -v }, true);
    const link = new Link(); link.hear({ t: 'who', list: [[4, 'Ann', 'cyvic', -1, 0]] }, 0); const crowd = new Crowd(link, world); let slow = v, pushed = 0; const z0 = p0.z - gap;
    for (let i = 0; i < 240; i++) { link.moment = i * DT * 1000; if (i % 12 === 0) link.hear({ t: 'near', list: [[4, link.moment, 0, 0, z0, 0, 0, 0, lights]] }, link.moment); const b = car.body.translation(), l = car.body.linvel(); crowd.step(DT, { x: b.x, y: b.y - TUNER.cgHeight, z: b.z, vx: l.x, vz: l.z, length: TUNER.body.length, width: TUNER.body.width, yaw: 0 }); car.update(DT, { steer: 0, throttle: 0, brake: 0, handbrake: false }); world.step(); crowd.after(); slow = Math.min(slow, Math.hypot(car.body.linvel().x, car.body.linvel().z)); pushed = Math.max(pushed, z0 - crowd.vehicle(4)!.z); }
    return { slow, pushed, end: p0.z - car.body.translation().z, rest: Math.abs(crowd.vehicle(4)!.z - z0) }; };
  const hit = run(12, 14); console.log(`hit at 50 km/h: down to ${(hit.slow * 3.6).toFixed(0)} km/h, pushed it ${hit.pushed.toFixed(1)} m, ${hit.rest.toFixed(1)} m from its place after 2 s`); assert.ok(hit.slow < 9 && hit.pushed > 0.3); assert.ok(hit.end < 24, 'not through it');
  const ghost = run(12, 14, 16); assert.ok(ghost.slow > 12 && ghost.pushed === 0, 'someone who has paused is driven through'); const on = run(1, 8), clear = run(200, 8); assert.ok(on.slow > clear.slow - 0.2, `${on.slow} and ${clear.slow}: free to drive out of someone`);
});

// Faults an independent check found in the new driving screen, each with the test that would have caught it.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import * as THREE from 'three';
import * as wrecks from '../src/game/wreck.ts';
import * as gamify from '../src/game/gamify.ts';
import { Ignition } from '../src/game/ignition.ts';
import * as trail from '../src/vehicle/brake-trail.ts';
import * as mirrors from '../src/ui/mirror.ts';
import { Crowd } from '../src/online/crowd.ts';
import { RIDES, specOf } from '../src/vehicle/garage.ts';
import { size } from '@thebooleanjulian/world/traffic/designs.ts';
import { Link, placeAt } from '../src/online/link.ts';
import { World } from '../server/world.ts';
import { parseClient, type State, type ToClient } from '../shared/online.ts';

const DT = 1 / 60, { Wreck, WAIT } = wrecks;
const lie = { upright: true, wheels: 0, road: false, sunk: false, above: 0.5, race: false, speed: 0, turning: 0 };
const run = (l: object, seconds: number) => { const w = new Wreck(); for (let t = 0; t < seconds; t += DT) if (w.step({ ...lie, ...l }, DT)) return { put: t, calling: w.calling }; return { put: null, calling: w.calling }; };

test('1. a car in the air inside a tunnel is not under the ground; one that fell under the road still is', () => {
  for (const race of [false, true]) assert.equal(run({ above: -14, over: true, speed: 20, race }, 20).put, null);
  const put = run({ above: -14, over: false, speed: 20 }, 20).put; assert.ok(put !== null && Math.abs(put - WAIT.under) < 0.05);
  const road = [{ y: -15 }]; assert.equal(wrecks.roadUnder(road, -12), true, '3 m up in the tunnel'); assert.equal(wrecks.roadUnder(road, -15.1), true, 'on it'); assert.equal(wrecks.roadUnder(road, -17), false, 'fallen through it'); assert.equal(wrecks.roadUnder([], -12), false); assert.equal(wrecks.roadUnder([{ y: -60 }], -12), false, 'far below is another road');
});
test('2. a pause takes nothing off the boost', () => {
  const c = new gamify.GameClock(); let g = gamify.newGamify(), on = 0; g = { ...g, score: { ...g.score, nitro: g.score.nitro.add(100) } }; g = gamify.useNitro(g, c.now);
  for (let i = 0; i < 600; i++) { const paused = i >= 30 && i < 210; c.step(DT, paused); g = gamify.tick(g, c.now); if (!paused && gamify.speedFactor(g, c.now) > 1) on += DT; } assert.ok(Math.abs(on - 2) < 0.06, `${on} s of boost`);
  const src = readFileSync(new URL('../src/main.ts', import.meta.url), 'utf8'); assert.doesNotMatch(src, /(useNitro|openBox|speedFactor|renderGamify)\(gamify, (t|performance\.now\(\))\b/, 'the page asks by the game clock');
});
test('3. others see a car roll over, and pages and servers from before roll was sent still work', () => {
  const s: State = [10, 5, 20, 1, 0.1, 0, 0], at = (more: object) => parseClient(JSON.stringify({ t: 'at', w: 1e6, s, ...more }));
  assert.deepEqual(at({}), { t: 'at', w: 1e6, s }, 'an old page'); assert.deepEqual(at({ r: 3.1 }), { t: 'at', w: 1e6, s, r: 3.1 }); for (const r of [9, 'x', null, [1]]) assert.equal(at({ r }), null, `roll ${r}`);
  const got: ToClient[] = [], w = new World((id, m) => { if (id === 2) got.push(m); }); for (const id of [1, 2]) w.join({ t: 'join', name: `P${id}`, ride: 'cyvic', v: '', colour: -1, finish: 0 }, 1e6, id); w.hear(2, { t: 'at', w: 1e6, s }, 1e6);
  const seen = (r?: number) => { got.length = 0; w.hear(1, { t: 'at', w: 1e6, s, ...(r !== undefined && { r }) }, 1e6); w.tick(1e6); return got.find(m => m.t === 'near')!.list[0] as number[]; }; assert.deepEqual(seen(), [1, 1e6, ...s], 'just as before'); assert.deepEqual(seen(3.1), [1, 1e6, ...s, 3.1], 'added at the end, where an old page does not look');
  const mid = placeAt([{ t: 0, s: [...s, 3.1] }, { t: 100, s: [...s, -3.1] }], 50)!; assert.ok(Math.abs(Math.abs(mid[7]!) - Math.PI) < 0.01, 'the short way round'); assert.equal(placeAt([{ t: 0, s }, { t: 100, s }], 50)!.length, 7);
  const link = new Link(), sent: { s: number[]; r?: number }[] = []; Object.assign(link, { state: 'on', send: (m: { t: string }) => { if (m.t === 'at') sent.push(m as never); } }); link.tell([...s, 3.14159], 5000); link.tell([...s, 0.001], 9000); assert.equal(sent[0].s.length, 7, 'an old server takes it'); assert.equal(sent[0].r, 3.142); assert.equal('r' in sent[1], false);
  const crowd = new Crowd(link, null); link.others.set(1, { id: 1, name: 'P1', ride: 'cyvic', colour: -1, finish: 0, trail: [{ t: link.time(0), s: [...s, Math.PI] }], x: 10, z: 20, seen: 0 }); link.moment = 0; crowd.step(DT, { x: 0, y: 0, z: 0, vx: 0, vz: 0, length: 4, width: 2, yaw: 0 }); const v = crowd.vehicle(1)!; assert.equal(v.roll, Math.PI); assert.ok(v.y > 5.6 && v.y < 6.6, `turned about its middle: ${v.y}`); for (let i = 0; i < 60; i++) crowd.step(DT, { x: 0, y: 0, z: 0, vx: 0, vz: 0, length: 4, width: 2, yaw: 0 }); assert.ok(v.y < 6.6, 'and stays there');
});
test('4. changing vehicle on the road starts its engine', () => {
  const heard = (playing: boolean, same: boolean) => { const g = new Ignition(); g.change('petrol', playing, same); let n = 0, crank = 0; for (let t = 0; t < 3; t += DT) { const k = g.step(DT, 'petrol', false); if (k.chime) n++; if (k.cranking) crank += DT; } return [n, crank > 0.8]; };
  assert.deepEqual(heard(true, false), [1, true]); assert.deepEqual(heard(false, false), [0, false], 'choosing in the garage is silent'); assert.deepEqual(heard(true, true), [0, false], 'the same one, whose body has just loaded');
});
test('5. an achievement is told below the rear-view mirror', () => {
  const css = ['style', 'drive'].map(f => readFileSync(new URL(`../src/ui/${f}.css`, import.meta.url), 'utf8')).join('\n'); const rule = css.match(/html\.mirror-on(?::not\(\.touch\))? #ach-toast \{ top: calc\(([^;]+)\);/); assert.ok(rule, 'it has a place of its own while the mirror shows'); assert.match(rule[1], /min\(360px, 28vw\) \/ 4/); assert.match(css, /\.touch\.mirror-on #ach-toast \{ top: calc\([^;]*232 \* var\(--u\)/);
});
test('6. the brake trail reads red over pale paint and bright evening road alike', () => {
  for (const behind of [[1, 0.86, 0.72], [0.75, 0.6, 0.5], [0.2, 0.16, 0.14]] as const) { const [r, g, b] = trail.seenOver(behind); assert.ok(g < r * 0.62 && b < r * 0.62, `${[r, g, b].map(v => v.toFixed(2))} over ${behind}`); }
});
test('7. no boost while the starter turns, on the roof or in a totalled car, and none after being put back', () => {
  const fine = { starting: false, upright: true, gone: false }; assert.equal(gamify.mayBoost(fine), true); for (const k of [{ starting: true }, { upright: false }, { gone: true }]) assert.equal(gamify.mayBoost({ ...fine, ...k }), false);
  let g = gamify.newGamify(); g = gamify.useNitro({ ...g, score: { ...g.score, nitro: g.score.nitro.add(100) } }, 0); assert.ok(gamify.speedFactor(g, 100) > 1); const left = g.score.nitro.level; g = gamify.stopBoost(g); assert.equal(gamify.speedFactor(g, 100), 1); assert.equal(g.score.nitro.level, left);
});
test('8. a wreck that only creeps calls after a short while, and one that slides does not', () => {
  const creep = { upright: false, speed: 0.7, turning: 0.4 }; assert.equal(run(creep, 1).calling, false); assert.equal(run(creep, 3).calling, true); assert.equal(run({ ...creep, speed: 3 }, 20).calling, false);
});
test('9. the slower the device, the fewer frames between two pictures in a mirror, and a drawing that fails leaves the last one', () => {
  for (const frame of [8, 16.7, 33, 66, 120, 250, 500]) for (const brisk of [true, false]) for (const inside of [true, false]) { const p = mirrors.plan(frame, brisk, inside, true); assert.ok(p.rear * frame <= Math.max(70, frame), `rear ${p.rear * frame} ms at ${frame}`); assert.ok(p.doors * frame * (p.both ? 1 : 2) <= Math.max(300, frame), `doors at ${frame}`); if (frame >= 66) assert.ok(p.near && p.both); }
  const calls: unknown[] = [], r = { shadowMap: { autoUpdate: true }, setRenderTarget: (t: unknown) => calls.push(t), render: () => { throw new Error('lost'); } }, m = new mirrors.RearMirror(); assert.doesNotThrow(() => m.draw(r as never, {} as never, 1)); assert.equal(calls.at(-1), null, 'the main picture goes to the screen again'); assert.equal(r.shadowMap.autoUpdate, true);
});test('10. a car on its roof lies on the road for the others too, whatever it is', () => {
  for (const r of RIDES) { const link = new Link(), crowd = new Crowd(link, null), low = specOf(r).cgHeight, look = (y: number, roll?: number) => { link.others.set(1, { id: 1, name: 'P1', ride: r.id, colour: -1, finish: 0, trail: [{ t: link.time(0), s: roll === undefined ? [10, y, 20, 1, 0, 0, 0] : [10, y, 20, 1, 0, 0, 0, roll] }], x: 10, z: 20, seen: 0 }); link.moment = 0; crowd.clearAll(); crowd.step(DT, { x: 0, y: 0, z: 0, vx: 0, vz: 0, length: 4, width: 2, yaw: 0 }); return crowd.vehicle(1)!; };
    const high = size(look(5).model).height; assert.equal(look(5).y, 5, 'upright, it stands on the road'); /* on its roof on a road at 5: its middle is as far up as the roof is from it, and a page sends that less the height of the middle */ const v = look(5 + (high - low) - low, Math.PI); assert.ok(Math.abs(v.y - high - 5) < 0.01, `${r.id}: the roof is ${(v.y - high - 5).toFixed(2)} m above the road`); }
});
test('11. a door mirror is never drawn into the picture its own glass is showing, which WebGL refuses (error 1282)', () => {
  const scene = new THREE.Scene(), car = new THREE.Group(), glasses = [-1, 1].map(x => { const glass = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.1)); glass.position.set(x, 1, 0); car.add(glass); return { glass, at: new THREE.Vector3(x, 1, 0), off: false }; }); scene.add(car);
  let target: THREE.WebGLRenderTarget | null = null, drawn = 0; const loops: number[] = [], r = { shadowMap: { autoUpdate: true }, setRenderTarget: (t: THREE.WebGLRenderTarget | null) => { target = t; }, render: (s: THREE.Scene) => { drawn++; s.traverseVisible(o => { if (o instanceof THREE.Mesh && (o.material as THREE.MeshBasicMaterial).map === target!.texture) loops.push(drawn); }); if (drawn === 7) throw new Error('lost'); } };
  const doors = new mirrors.DoorMirrors(); for (let i = 0; i < 6; i++) doors.draw(r as never, scene, car, glasses, 1, true, false); assert.ok(drawn >= 8); assert.deepEqual(loops, []); assert.ok(glasses.every(g => g.glass.visible), 'and the glass is back afterwards, also when a drawing fails');
});
test('12. a mirror sees the car where it is now, not where it was a frame ago', () => {
  const scene = new THREE.Scene(), car = new THREE.Group(), tail = new THREE.Mesh(), glasses = [-1, 1].map(x => { const glass = new THREE.Mesh(); glass.position.set(x, 1, 0); car.add(glass); return { glass, at: new THREE.Vector3(x, 1, 0), off: false }; }); car.add(tail); scene.add(car);
  let drawn = 0, behind = 0; const r = { shadowMap: { autoUpdate: true }, setRenderTarget: () => {}, render: (s: THREE.Scene) => { drawn++; if (s.matrixWorldAutoUpdate) s.updateMatrixWorld(); behind = Math.max(behind, Math.abs(tail.matrixWorld.elements[14] - car.position.z)); } }, doors = new mirrors.DoorMirrors(), rear = new mirrors.RearMirror();
  for (let i = 0; i < 6; i++) { car.position.z -= 1.4; /* 30 m/s at 20 frames a second */ if (i % 2) { rear.aim(car, 1.4, 0.7); rear.draw(r as never, scene, 1); } else doors.draw(r as never, scene, car, glasses, 1, true); } assert.ok(drawn >= 6); assert.ok(behind < 1e-6, `${behind.toFixed(1)} m behind`);
});

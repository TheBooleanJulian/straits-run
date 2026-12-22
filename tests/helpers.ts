import { readFileSync } from 'node:fs';
import RAPIER from '@dimforge/rapier3d-compat';
import { buildNetwork } from '../src/game/network.ts';
import { buildChunk, chunksOf, edgesOf } from '../src/roads/chunk.ts';
import { addChunkColliders } from '../src/roads/collision.ts';
import { frameAt, type Strip } from '../src/roads/strip.ts';
import { follow } from '../src/vehicle/autopilot.ts';
import { Car, rotate } from '../src/vehicle/car.ts';
import { TUNER } from '../src/vehicle/spec.ts';

await RAPIER.init();
export const net = buildNetwork(JSON.parse(readFileSync(new URL('../data/roads/osm.json', import.meta.url), 'utf8')));
export const edges = new Map(net.strips.map(s => [s, edgesOf(s, net.index)] as const));
export const strip = (id: string) => net.strips.find(s => s.id === id)!;
export const DT = 1 / 120;

export function setup(near?: { x: number; z: number; r: number }) {
  const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 }); world.timestep = DT;
  for (const ref of chunksOf(net.strips)) if (!near || Math.hypot(ref.x - near.x, ref.z - near.z) < near.r + ref.radius) addChunkColliders(world, buildChunk(ref, edges.get(ref.strip)!, net.index));
  world.step();
  return { world, car: new Car(world, TUNER) };
}
export function start(car: Car, st: Strip, s: number, speed = 0, lateral = 0) { const f = frameAt(st, s); car.place(f.x - f.tz * lateral, f.y, f.z + f.tx * lateral, f.tx, f.tz, speed); }
/** The car is over a road surface, upright and at the right height. */
export function onRoad(car: Car) {
  const p = car.body.translation(), up = rotate(car.body.rotation(), { x: 0, y: 1, z: 0 });
  return up.y > 0.8 && net.index.at(p.x, p.z, 0.5).some(h => Math.abs(p.y - h.y - TUNER.cgHeight) < 0.6);
}
/** Drives each strip from end to end and lists what went wrong. */
export function driveAll(strips: Strip[], say: (line: string) => void): string[] {
  const { world, car } = setup(); const failed: string[] = [];
  for (const st of strips) {
    const v = st.kind === 'carriageway' ? 38 : st.kind === 'ramp' ? 25 : 10; let worst = 0, last = 0;
    start(car, st, 5, v);
    for (let i = 0; i < 120 * 700; i++) {
      const c = follow(car, st, net.index, v); car.update(DT, c); world.step();
      if (c.done) { last = 1; break; }
      worst = Math.max(worst, Math.abs(c.lateral));
      if (i % 12 === 0 && !onRoad(car)) { failed.push(`${st.id} left the road at s=${c.s.toFixed(0)}`); last = 1; break; }
      if (i > 600 && car.telemetry.speed < 1) { failed.push(`${st.id} stuck at s=${c.s.toFixed(0)}`); last = 1; break; }
    }
    if (!last) failed.push(`${st.id} did not finish`);
    say(`${st.id}: worst offset ${worst.toFixed(2)} m`);
    if (worst > 2.5) failed.push(`${st.id} wandered ${worst.toFixed(1)} m`);
  }
  return failed;
}

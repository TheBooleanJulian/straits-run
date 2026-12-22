import { readFileSync } from 'node:fs';
import RAPIER from '@dimforge/rapier3d-compat';
import { buildNetwork } from '../src/game/network.ts';
import { buildChunk, chunksOf, edgesOf } from '../src/roads/chunk.ts';
import { addChunkColliders } from '../src/roads/collision.ts';
import { frameAt, type Strip } from '../src/roads/strip.ts';
import { Car, rotate } from '../src/vehicle/car.ts';
import { TUNER } from '../src/vehicle/spec.ts';

await RAPIER.init();
export const net = buildNetwork(JSON.parse(readFileSync(new URL('../data/roads/network.json', import.meta.url), 'utf8')));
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


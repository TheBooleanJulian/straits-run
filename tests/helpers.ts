import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import RAPIER from '@dimforge/rapier3d-compat';
import { unpackTerrain, unpackTile, type Tile } from '@thebooleanjulian/world/game/mapfile.ts';
import { buildNetwork, find } from '@thebooleanjulian/world/game/network.ts';
import { streetStrip } from '@thebooleanjulian/world/game/streets.ts';
import { Boxes } from '@thebooleanjulian/world/game/junctions.ts';
import { landOf } from '@thebooleanjulian/world/roads/land.ts';
import { buildChunk, chunksOf, type ChunkRef } from '@thebooleanjulian/world/roads/chunk.ts';
import { addChunkColliders } from '@thebooleanjulian/world/roads/collision.ts';
import { frameAt, raise, StripIndex, type Strip } from '@thebooleanjulian/world/roads/strip.ts';
import { follow } from '@thebooleanjulian/world/vehicle/autopilot.ts';
import { Car, rotate } from '@thebooleanjulian/world/vehicle/car.ts';
import { TUNER } from '@thebooleanjulian/world/vehicle/spec.ts';

await RAPIER.init();
const packed = gunzipSync(readFileSync(new URL('../public/roads/network.bin', import.meta.url)));
export const net = buildNetwork(packed.buffer.slice(packed.byteOffset, packed.byteOffset + packed.byteLength) as ArrayBuffer);
const mapFile = (name: string) => { const b = gunzipSync(readFileSync(new URL(`../public/map/${name}`, import.meta.url))); return new Uint8Array(b.buffer, b.byteOffset, b.byteLength); };
/** The lie of the land, with the expressways laid on it as in the game. */
export const land = landOf(unpackTerrain(mapFile('terrain.bin'))); for (const st of net.strips) raise(st, land);
/** Every square of the real map with its streets, and one lookup of all roads. Takes a few seconds, so only for tests that need it. */
export function island(): { tiles: Map<string, Tile>; streets: Strip[]; all: StripIndex } {
  const names = (JSON.parse(readFileSync(new URL('../public/map/index.json', import.meta.url), 'utf8')) as { tiles: string[] }).tiles, tiles = new Map(names.map(n => [n, unpackTile(mapFile(`${n}.bin`))])), streets = [...tiles.values()].flatMap(t => t.streets.map(s => streetStrip(s, land))), all = new StripIndex([...net.strips, ...streets]); all.boxes = new Boxes(); for (const t of tiles.values()) for (const b of t.boxes ?? []) all.boxes.add(b); return { tiles, streets, all };
}
/** A place by road name (TPE-E) and metres along it. */
export const place = (id: string, s: number) => find(net, id, s)!;
export const strip = (id: string) => place(id, 0).strip;
export const DT = 1 / 120;

const CELL = 400, cells = new Map<string, ChunkRef[]>(); for (const ref of chunksOf(net.strips)) { const k = `${Math.floor(ref.x / CELL)},${Math.floor(ref.z / CELL)}`; const c = cells.get(k); if (c) c.push(ref); else cells.set(k, [ref]); }
/** A world with one car. Call near() as it moves: it loads the roads around a point and drops the ones left behind. */
export function setup() {
  const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 }); world.timestep = DT; const live = new Map<ChunkRef, RAPIER.RigidBody>(); let ax = Infinity, az = Infinity;
  const near = (x: number, z: number) => { if (Math.hypot(x - ax, z - az) < 60) return; ax = x; az = z; const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL);
    for (let a = cx - 1; a <= cx + 1; a++) for (let b = cz - 1; b <= cz + 1; b++) for (const ref of cells.get(`${a},${b}`) ?? []) if (!live.has(ref) && Math.hypot(ref.x - x, ref.z - z) < 130 + ref.radius) live.set(ref, addChunkColliders(world, buildChunk(ref, net.index)));
    for (const [ref, body] of live) if (Math.hypot(ref.x - x, ref.z - z) > 260 + ref.radius) { world.removeRigidBody(body); live.delete(ref); } };
  return { world, near, car: new Car(world, TUNER) };
}
export type Place = ReturnType<typeof setup>;
export function start({ world, near, car }: Place, st: Strip, s: number, speed = 0, lateral = 0) { const f = frameAt(st, s); near(f.x, f.z); world.step(); car.place(f.x - f.tz * lateral, f.y, f.z + f.tx * lateral, f.tx, f.tz, speed); }
/** The car is over a road surface, upright and at the right height. */
export function onRoad(car: Car) {
  const p = car.body.translation(), up = rotate(car.body.rotation(), { x: 0, y: 1, z: 0 });
  return up.y > 0.8 && net.index.at(p.x, p.z, 0.5).some(h => Math.abs(p.y - h.y - TUNER.cgHeight) < 0.6);
}
/** Drives each strip from end to end and lists what went wrong. */
export function driveAll(strips: Strip[], say: (line: string) => void): string[] {
  const at = setup(), { world, car } = at, failed: string[] = [];
  for (const st of strips) {
    const v = st.kind === 'carriageway' ? 38 : st.junction ? 8 /* a U-turn across a street */ : st.kind === 'ramp' ? 22 : 10, end = st.s[st.n - 1] - (st.shut[1] ? 26 : 6); let worst = 0, last = '', far = 0, stuck = 0;
    start(at, st, st.shut[0] ? 22 : 5, Math.min(v, 16));
    for (let i = 0; i < 120 * 1500; i++) {
      const p = car.body.translation(); if (i % 30 === 0) at.near(p.x, p.z);
      const c = follow(car, st, net.index, v); car.update(DT, c); world.step(); if (c.s > far) far = c.s;
      if (c.done || c.s > end) { last = 'done'; break; } if (c.lateral !== Infinity) worst = Math.max(worst, Math.abs(c.lateral));
      if (i % 12 === 0 && !onRoad(car)) { last = `left the road at s=${far.toFixed(0)}`; break; }
      stuck = i > 400 && car.telemetry.speed < 1 ? stuck + 1 : 0; if (stuck > 120) { if (st.shut[1] && far > st.s[st.n - 1] - 42) { last = 'done'; break; } last = `stuck at s=${far.toFixed(0)}`; break; }
    }
    if (last !== 'done') { const f = frameAt(st, far); failed.push(`${st.id} ${last || 'did not finish'} of ${st.s[st.n - 1].toFixed(0)} (${f.x.toFixed(0)}, ${f.y.toFixed(1)}, ${f.z.toFixed(0)})`); } else if (worst > (st.junction ? 3 : 2.7)) failed.push(`${st.id} wandered ${worst.toFixed(1)} m`); // links across streets have tight turns
    say(`${st.id}: worst offset ${worst.toFixed(2)} m`);
  }
  return failed;
}

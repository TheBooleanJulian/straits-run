// The rest of the island round the expressways: loads the map squares near the player and lets them go again. Unpacking is spread over frames.
import { FLAT, type Land, landOf } from '../roads/land.ts';
import { raise, StripIndex, type Strip } from '../roads/strip.ts';
import { ACROSS, COVER, LAND, SQUARE, type Street, type Tile, unpacking, unpackTerrain, unpackTile } from './mapfile.ts';
import type { Network } from './network.ts';
import { streetStrip } from './streets.ts';
import { Boxes } from './junctions.ts';
import { bays, type ParkingFile } from './parking.ts';

export interface Square { key: string; x: number; z: number; tile: Tile; strips: Strip[] }
export interface Far { x: number; z: number; step: number; w: number; h: number; data: Uint8Array<ArrayBuffer> }
export interface Listener { add(s: Square): void; drop(s: Square): void }
const bytes = async (url: string) => { const r = await fetch(url); if (!r.ok || !r.body) throw new Error(`${url} did not load (${r.status})`); return new Uint8Array(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()); };
/** How far past its square a street can reach. */
const SPILL = 420;

export class Island {
  readonly all: StripIndex; readonly squares = new Map<string, Square>(); readonly listeners: Listener[] = [];
  /** Goes up whenever a square arrives or leaves. */
  version = 0; private names: Set<string>; private asked = new Map<string, Promise<void>>(); private jobs: { key: string; run: Generator<void> }[] = []; private failed = new Map<string, number>(); private land: Land;
  /** The roadside lots; without them, as when the file did not load, no street has any. */ parking: ParkingFile | null = null;
  readonly far: Far; readonly streets: Street[];
  private constructor(net: Network, land: Land, names: string[], far: Far, streets: Street[]) { this.land = land; this.names = new Set(names); this.far = far; this.streets = streets; this.all = new StripIndex(net.strips); this.all.boxes = new Boxes(); net.all = this.all; for (const st of net.strips) raise(st, land); }
  static async load(net: Network, base = '/map/'): Promise<Island> {
    const [index, land, cover, wide, parking] = await Promise.all([fetch(`${base}index.json`).then(r => { if (!r.ok) throw new Error(`The map did not load (${r.status})`); return r.json() as Promise<{ tiles: string[]; cover: Omit<Far, 'data'> }>; }), bytes(`${base}terrain.bin`), bytes(`${base}cover.bin`), bytes(`${base}overview.bin`), fetch(`${base}parking.json`).then(r => r.ok ? r.json() as Promise<ParkingFile> : null).catch(() => null)]);
    const it = new Island(net, landOf(unpackTerrain(land)), index.tiles, { ...index.cover, data: cover as Uint8Array<ArrayBuffer> }, unpackTile(wide).streets); it.parking = parking; return it;
  }
  get ground(): Land { return this.land ?? FLAT; }
  private near(x: number, z: number, reach: number): string[] { const out: [number, string][] = []; for (let a = Math.floor((x - reach) / SQUARE); a <= Math.floor((x + reach) / SQUARE); a++) for (let b = Math.floor((z - reach) / SQUARE); b <= Math.floor((z + reach) / SQUARE); b++) { const k = `${a}_${b}`; if (!this.names.has(k)) continue; const d = Math.hypot(Math.max(0, a * SQUARE - x, x - (a + 1) * SQUARE), Math.max(0, b * SQUARE - z, z - (b + 1) * SQUARE)); if (d < reach) out.push([d, k]); } return out.sort((p, q) => p[0] - q[0]).map(o => o[1]); }
  /** Everything that could lie within `room` metres of this spot is loaded. */
  covers(x: number, z: number, room: number): boolean { return this.near(x, z, room + SPILL).every(k => this.squares.has(k)); }
  private ask(k: string): Promise<void> {
    let p = this.asked.get(k); if (!p) this.asked.set(k, (p = bytes(`/map/${k}.bin`).then(b => { this.jobs.push({ key: k, run: this.unpack(k, b) }); }).catch(e => { console.warn(e); this.asked.delete(k); this.failed.set(k, performance.now()); }))); return p;
  }
  private *unpack(key: string, b: Uint8Array): Generator<void> {
    const tile = yield* unpacking(b), [a, c] = key.split('_').map(Number), strips: Strip[] = []; yield;
    for (const [i, s] of tile.streets.entries()) { const st = streetStrip(s, this.land, bays(this.parking, s.id)); strips.push(st); this.all.add(st); if (i % 12 === 11) yield; }
    for (const b of tile.boxes ?? []) this.all.boxes!.add(b); const sq: Square = { key, x: a * SQUARE, z: c * SQUARE, tile, strips }; for (const l of this.listeners) { l.add(sq); yield; } this.squares.set(key, sq); this.version++;
  }
  /** Squares are on their way. */
  get busy() { return this.jobs.length > 0 || this.asked.size > this.squares.size; }
  /** Spends up to `ms` on squares that have arrived, asks for those now in reach and drops those well out of it. */
  update(x: number, z: number, reach: number, ms = 3) {
    const now = performance.now(); for (const k of this.near(x, z, reach)) if (!this.squares.has(k) && !this.asked.has(k) && now - (this.failed.get(k) ?? -1e9) > 5000) void this.ask(k);
    while (this.jobs.length && performance.now() - now < ms) if (this.jobs[0].run.next().done) this.jobs.shift();
    for (const [k, s] of this.squares) if (Math.hypot(Math.max(0, s.x - x, x - s.x - SQUARE), Math.max(0, s.z - z, z - s.z - SQUARE)) > reach + 900) { this.squares.delete(k); this.asked.delete(k); this.version++; for (const st of s.strips) this.all.remove(st); for (const b of s.tile.boxes ?? []) this.all.boxes!.remove(b); for (const l of this.listeners) l.drop(s); }
  }
  /** Loads what is round a spot straight away, for the start and for jumps across the map. */
  async arrive(x: number, z: number, room: number): Promise<void> {
    const keys = this.near(x, z, room + SPILL); await Promise.all(keys.map(k => this.squares.has(k) ? null : this.ask(k)));
    this.jobs = this.jobs.filter(j => { if (!keys.includes(j.key)) return true; while (!j.run.next().done); return false; });
  }
  /** What the land is here: one of LAND. */
  cover(x: number, z: number): number {
    const a = Math.floor(x / SQUARE), b = Math.floor(z / SQUARE), s = this.squares.get(`${a}_${b}`); if (s) return s.tile.cover[Math.floor((z - b * SQUARE) / COVER) * ACROSS + Math.floor((x - a * SQUARE) / COVER)];
    const f = this.far, i = Math.floor((x - f.x) / f.step), j = Math.floor((z - f.z) / f.step); return i < 0 || j < 0 || i >= f.w || j >= f.h ? LAND.water : f.data[j * f.w + i];
  }
}

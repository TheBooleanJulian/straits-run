// The real map in squares of 2 km: streets, buildings, water and land, traffic lights, bus stops and viaducts. tools/build-map.ts writes the files and the game
// reads the few round the car. Everything is whole numbers, each stored as the difference from the one before in as few bytes as it needs, then zipped.
import type { Building } from './cityfile.ts';

export const SQUARE = 2000, COVER = 8, ACROSS = SQUARE / COVER;
/** One street between two junctions. pts: x, z (metres), h (metres above the lie of the land; an ordinary street is 1.2), lanes along the line and against it,
 * and 1 for a bridge, -1 for a tunnel. rank: 0 trunk road to 6 service road. lit: traffic lights at its start (1) and end (2). */
export interface Street { id: number; name: string; rank: number; link: boolean; one: boolean; lit: number; pts: [x: number, z: number, h: number, f: number, b: number, level: number][];
  /** Metres from each end to the edge of the junction area there; 0 where there is none. */ mouths?: [number, number]; /** Lies wholly inside a junction area. */ inner?: boolean;
  /** Pedestrian crossings away from junctions, by metres along the street. zebra: striped, with beacons; otherwise it has traffic lights. */ cross?: { s: number; zebra: boolean }[] }
/** The open middle of a junction, where its roads run over one another. ring: corners in order, seen from its middle, with their height above the land. hatch: has a yellow box. yaw: of its main road. */
export interface Box { x: number; z: number; ring: [x: number, z: number, h: number][]; hatch: boolean; yaw: number }
/** yaw: the way the traffic it stops is heading. group: lights with the same number work together; axis: 0 or 1, which of its two turns this one has. */
export interface Signal { x: number; z: number; yaw: number; group: number; axis: number; /** How far its arm reaches over the road, in metres; 0: a plain post. */ arm?: number }
export interface Stop { x: number; z: number; name: string; code: string }
/** A footbridge or railway viaduct: scenery. */
export interface Deck { rail: boolean; wide: number; pts: [x: number, z: number, h: number][] }
/** cover: what the land is, a cell of 8 m at a time: see LAND. */
export interface Tile { streets: Street[]; buildings: Building[]; signals: Signal[]; stops: Stop[]; decks: Deck[]; cover: Uint8Array; boxes?: Box[]; /** Pieces that make up the finer buildings, by tools/build-parts.ts. */ parts?: Building[] }
export const LAND = { grass: 0, water: 1, wood: 2, sand: 3, town: 4, works: 5, paved: 6 };

class Out { private b = new Uint8Array(1 << 16); private n = 0; private words = new Map<string, number>(); readonly list: string[] = [];
  byte(v: number) { if (this.n === this.b.length) { const c = new Uint8Array(this.b.length * 2); c.set(this.b); this.b = c; } this.b[this.n++] = v; }
  u(v: number) { v = Math.round(v); if (v < 0) throw new Error(`${v} is below 0`); while (v > 127) { this.byte((v % 128) | 128); v = Math.floor(v / 128); } this.byte(v); }
  i(v: number) { v = Math.round(v); this.u(v < 0 ? -v * 2 - 1 : v * 2); }
  word(s: string) { let k = this.words.get(s); if (k === undefined) { this.words.set(s, (k = this.list.length)); this.list.push(s); } this.u(k); }
  done() { const head = new TextEncoder().encode(JSON.stringify(this.list)), out = new Uint8Array(4 + head.length + this.n); new DataView(out.buffer).setUint32(0, head.length, true); out.set(head, 4); out.set(this.b.subarray(0, this.n), 4 + head.length); return out; } }
class In { private at: number; private b: Uint8Array; private words: string[];
  constructor(b: Uint8Array) { this.b = b; const n = new DataView(b.buffer, b.byteOffset).getUint32(0, true); this.words = JSON.parse(new TextDecoder().decode(b.subarray(4, 4 + n))); this.at = 4 + n; }
  u() { let r = 0, k = 1, c; do { c = this.b[this.at++]; r += (c & 127) * k; k *= 128; } while (c > 127); return r; }
  i() { const v = this.u(); return v % 2 ? -(v + 1) / 2 : v / 2; }
  word() { return this.words[this.u()]; } get over() { return this.at >= this.b.length; } }

const CM = 100, DM = 10, FINE = (b: Building) => !!(b.base || b.roof || b.paint !== undefined || b.top !== undefined || b.skin);
export function packTile(t: Tile): Uint8Array<ArrayBuffer> {
  const o = new Out(), run = (p: number[][], scale: number[]) => { let was = scale.map(() => 0); o.u(p.length); for (const q of p) { const now = scale.map((s, k) => Math.round(q[k] * s)); now.forEach((v, k) => o.i(v - was[k])); was = now; } };
  o.u(t.streets.length); let last = 0; for (const s of t.streets) { o.i(s.id - last); last = s.id; o.word(s.name); o.u(s.rank + (s.link ? 8 : 0) + (s.one ? 16 : 0) + s.lit * 32); run(s.pts, [CM, CM, CM, 1, 1, 1]); }
  const put = (l: Building[]) => { o.u(l.length); for (const b of l) { o.u(b.kind); o.u(b.height * DM); const p: number[][] = []; for (let i = 0; i < b.ring.length; i += 2) p.push([b.ring[i], b.ring[i + 1]]); run(p, [DM, DM]); } }; put(t.buildings);
  run(t.signals.map(s => [s.x, s.z, s.yaw, s.group, s.axis]), [DM, DM, CM, 1, 1]); run(t.stops.map(s => [s.x, s.z]), [DM, DM]); for (const s of t.stops) { o.word(s.name); o.word(s.code); }
  o.u(t.decks.length); for (const d of t.decks) { o.u((d.rail ? 1 : 0) + Math.round(d.wide * 2) * 2); run(d.pts, [DM, DM, DM]); }
  for (let i = 0; i < t.cover.length;) { let j = i; while (j < t.cover.length && t.cover[j] === t.cover[i]) j++; o.u((j - i) * 8 + t.cover[i]); i = j; }
  // Junctions, added later: a map without them ends here.
  const more = t.streets.flatMap((s, i) => s.mouths || s.inner || s.cross?.length ? [i] : []); if (more.length || t.boxes?.length || t.signals.some(s => s.arm) || t.parts?.length || t.buildings.some(FINE)) {
    o.u(more.length); for (const i of more) { const s = t.streets[i]; o.u(i); o.u((s.inner ? 1 : 0) + (s.mouths ? 2 : 0) + (s.cross?.length ?? 0) * 4); if (s.mouths) for (const v of s.mouths) o.u(v * DM); for (const c of s.cross ?? []) { o.u(c.zebra ? 1 : 0); o.u(c.s * DM); } }
    o.u(t.boxes?.length ?? 0); for (const b of t.boxes ?? []) { o.u(b.hatch ? 1 : 0); o.i(b.yaw * CM); run([[b.x, b.z, 0], ...b.ring], [DM, DM, CM]); } for (const s of t.signals) o.u((s.arm ?? 0) * DM);
    // Finer buildings, added later still.
    if (t.parts?.length || t.buildings.some(FINE)) { put(t.parts ?? []); const all = [...t.buildings, ...t.parts ?? []], list = all.flatMap((b, i) => FINE(b) ? [i] : []); o.u(list.length); let was = 0; for (const i of list) { const b = all[i], r = b.roof; o.u(i - was); was = i; o.u((b.base ? 1 : 0) + (r ? 2 : 0) + (b.paint !== undefined ? 4 : 0) + (b.top !== undefined ? 8 : 0) + (b.skin ?? 0) * 16); if (b.base) o.u(b.base * DM); if (r) { o.u(r.shape * 4 + (r.way !== undefined ? 1 : 0) + (r.across ? 2 : 0)); o.u(r.height * DM); if (r.way !== undefined) o.u(r.way); } if (b.paint !== undefined) o.u(b.paint); if (b.top !== undefined) o.u(b.top); } } }
  return o.done();
}
export function unpackTile(b: Uint8Array): Tile { const g = unpacking(b); for (;;) { const r = g.next(); if (r.done) return r.value; } }
/** The same, a little at a time. */
export function* unpacking(b: Uint8Array): Generator<void, Tile> {
  const r = new In(b), run = (scale: number[]) => { const n = r.u(), was = scale.map(() => 0), out: number[][] = []; for (let i = 0; i < n; i++) out.push(scale.map((s, k) => (was[k] += r.i()) / s)); return out; }; let last = 0;
  const streets: Street[] = [], buildings: Building[] = []; yield;
  for (let n = r.u(), i = 0; i < n; i++) { last += r.i(); const name = r.word(), f = r.u(); streets.push({ id: last, name, rank: f & 7, link: !!(f & 8), one: !!(f & 16), lit: f >> 5, pts: run([CM, CM, CM, 1, 1, 1]) as Street['pts'] }); if (i % 60 === 59) yield; }
  for (let n = r.u(), i = 0; i < n; i++) { const kind = r.u(), height = r.u() / DM; buildings.push({ kind, height, seen: true, ring: run([DM, DM]).flat() }); if (i % 200 === 199) yield; }
  const signals = run([DM, DM, CM, 1, 1]).map(([x, z, yaw, group, axis]) => ({ x, z, yaw, group, axis })), stops = run([DM, DM]).map(([x, z]) => ({ x, z, name: r.word(), code: r.word() })); yield;
  const decks = Array.from({ length: r.u() }, () => { const f = r.u(); return { rail: f % 2 === 1, wide: Math.floor(f / 2) / 2, pts: run([DM, DM, DM]) as Deck['pts'] }; }), cover = new Uint8Array(ACROSS * ACROSS); for (let i = 0; i < cover.length;) { const v = r.u(), n = Math.floor(v / 8); cover.fill(v % 8, i, i + n); i += n; }
  const tile: Tile = { streets, buildings, signals, stops, decks, cover }; if (r.over) return tile;
  for (let n = r.u(); n > 0; n--) { const s = streets[r.u()], f = r.u(); if (f & 1) s.inner = true; if (f & 2) s.mouths = [r.u() / DM, r.u() / DM]; if (f > 3) s.cross = Array.from({ length: f >> 2 }, () => ({ zebra: r.u() === 1, s: r.u() / DM })); }
  const boxes = Array.from({ length: r.u() }, () => { const hatch = r.u() === 1, yaw = r.i() / CM, [[x, z], ...ring] = run([DM, DM, CM]) as Box['ring']; return { x, z, ring, hatch, yaw }; }); if (boxes.length) tile.boxes = boxes; for (const s of signals as Signal[]) { const arm = r.u() / DM; if (arm) s.arm = arm; } if (r.over) return tile; yield;
  const parts: Building[] = Array.from({ length: r.u() }, () => { const kind = r.u(), height = r.u() / DM; return { kind, height, seen: true, ring: run([DM, DM]).flat() }; }), all = [...buildings, ...parts]; if (parts.length) tile.parts = parts;
  for (let n = r.u(), i = 0; n > 0; n--) { const b = all[(i += r.u())], f = r.u(); if (f & 1) b.base = r.u() / DM; if (f & 2) { const k = r.u(); b.roof = { shape: k >> 2, height: r.u() / DM }; if (k & 1) b.roof.way = r.u(); if (k & 2) b.roof.across = true; } if (f & 4) b.paint = r.u(); if (f & 8) b.top = r.u(); if (f > 15) b.skin = f >> 4; } return tile;
}

/** The lie of the land: ground heights on a grid, smoothed so that everything built on it can simply be raised by it. */
export interface Terrain { x: number; z: number; step: number; nx: number; nz: number; v: Int16Array }
export function packTerrain(t: Terrain): Uint8Array<ArrayBuffer> { const o = new Out(); for (const v of [t.x, t.z]) o.i(v); for (const v of [t.step, t.nx, t.nz]) o.u(v); for (let j = 0; j < t.nz; j++) { let w = 0; for (let i = 0; i < t.nx; i++) { const a = t.v[j * t.nx + i]; o.i(a - w); w = a; } } return o.done(); }
export function unpackTerrain(b: Uint8Array): Terrain { const r = new In(b), x = r.i(), z = r.i(), step = r.u(), nx = r.u(), nz = r.u(), v = new Int16Array(nx * nz); for (let j = 0; j < nz; j++) { let w = 0; for (let i = 0; i < nx; i++) v[j * nx + i] = w += r.i(); } return { x, z, step, nx, nz, v }; }
/** Height of the land at a place, in metres: smooth in slope and in curve, so roads laid on it have no kinks. Flat beyond the edge. */
export function landAt(t: Terrain, x: number, z: number): number {
  const u = Math.max(1, Math.min(t.nx - 3.001, (x - t.x) / t.step)), w = Math.max(1, Math.min(t.nz - 3.001, (z - t.z) / t.step)), i = Math.floor(u), j = Math.floor(w), a = u - i, b = w - j;
  const s = (q: number) => [(1 - q) ** 3 / 6, (3 * q ** 3 - 6 * q * q + 4) / 6, (-3 * q ** 3 + 3 * q * q + 3 * q + 1) / 6, q ** 3 / 6], p = s(a), q = s(b); let sum = 0;
  for (let m = 0; m < 4; m++) { const o = (j - 1 + m) * t.nx + i - 1; sum += q[m] * (p[0] * t.v[o] + p[1] * t.v[o + 1] + p[2] * t.v[o + 2] + p[3] * t.v[o + 3]); } return sum / 100;
}

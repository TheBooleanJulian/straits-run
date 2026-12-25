// Finds the roadside parking lots and writes public/map/parking.json. Run after build:junctions; running it again changes nothing.
// Two sources. The streets that OpenStreetMap says have parking beside them (parking:left, parking:lane:left and so on), filled with lots end to end. And, when it is there,
// data/source/ura-parking.geojson: "URA Parking Lot (GEOJSON)" from data.gov.sg (d_d959102fa76d58f2de276bfbb7e8f68e), which has the outline of every public roadside lot.
// Where that file has lots on a side of a street, they are used in place of the guess.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { Boxes, spotAt } from '../src/game/junctions.ts';
import { LAND, COVER, ACROSS, SQUARE, unpackTerrain, unpackTile, type Tile } from '../src/game/mapfile.ts';
import { buildNetwork } from '../src/game/network.ts';
import { LOT, type ParkingFile } from '../src/game/parking.ts';
import { streetStrip } from '../src/game/streets.ts';
import { landOf } from '../src/roads/land.ts';
import { raise, StripIndex, type Strip } from '../src/roads/strip.ts';
import { asTagged, lotOf, type Kerb } from './parking.ts';
import { readPbf } from './pbf.mjs';
import { svy21 } from './svy21.mjs';
type Tags = Record<string, string>; const at = (p: string) => new URL(p, import.meta.url), PBF = process.env.PBF ?? at('../data/source/singapore.osm.pbf').pathname, URA = process.env.URA ?? at('../data/source/ura-parking.geojson').pathname, open = (p: string) => { const b = gunzipSync(readFileSync(at(`../public/${p}`))); return new Uint8Array(b.buffer, b.byteOffset, b.byteLength); };
const packed = gunzipSync(readFileSync(at('../public/roads/network.bin'))), net = buildNetwork(packed.buffer.slice(packed.byteOffset, packed.byteOffset + packed.byteLength) as ArrayBuffer), land = landOf(unpackTerrain(open('map/terrain.bin'))); for (const st of net.strips) raise(st, land);
const origin = JSON.parse(readFileSync(at('./roads.config.json'), 'utf8')).origin as { e: number; n: number }, plan = (lat: number, lon: number): [number, number] => { const [e, n] = svy21(lat, lon); return [e - origin.e - net.shift[0], origin.n - n - net.shift[1]]; };
const names = (JSON.parse(readFileSync(at('../public/map/index.json'), 'utf8')) as { tiles: string[] }).tiles, tiles = new Map<string, Tile>(names.map(n => [n, unpackTile(open(`map/${n}.bin`))])), idOf = new Map<Strip, number>(), roads = new StripIndex(net.strips), boxes = new Boxes(); for (const t of tiles.values()) { for (const s of t.streets) { const st = streetStrip(s, land); idOf.set(st, s.id); roads.add(st); } for (const b of t.boxes ?? []) boxes.add(b); }

// What a lot must keep clear of.
const grid = <T>(cell: number) => { const m = new Map<string, T[]>(); return { put: (x: number, z: number, v: T) => { const k = `${Math.floor(x / cell)},${Math.floor(z / cell)}`, l = m.get(k); if (l) { if (!l.includes(v)) l.push(v); } else m.set(k, [v]); }, near: (x: number, z: number) => { const out: T[] = []; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) out.push(...m.get(`${Math.floor(x / cell) + a},${Math.floor(z / cell) + b}`) ?? []); return out; }, here: (x: number, z: number) => m.get(`${Math.floor(x / cell)},${Math.floor(z / cell)}`) ?? [] }; };
const houses = grid<number[]>(40), stops = grid<{ x: number; z: number }>(20), taken = grid<{ x: number; z: number }>(6);
for (const t of tiles.values()) { for (const b of [...t.buildings, ...t.parts ?? []]) { if ((b.base ?? 0) > 3) continue; const xs = b.ring.filter((_, i) => i % 2 === 0), zs = b.ring.filter((_, i) => i % 2); for (let x = Math.floor(Math.min(...xs) / 40); x <= Math.floor(Math.max(...xs) / 40); x++) for (let z = Math.floor(Math.min(...zs) / 40); z <= Math.floor(Math.max(...zs) / 40); z++) houses.put(x * 40, z * 40, b.ring); } for (const s of t.stops) stops.put(s.x, s.z, s); }
const inside = (r: number[], x: number, z: number) => { let on = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if (r[i + 1] > z !== r[j + 1] > z && x < ((r[j] - r[i]) * (z - r[i + 1])) / (r[j + 1] - r[i + 1]) + r[i]) on = !on; return on; };
const cover = (x: number, z: number) => { const t = tiles.get(`${Math.floor(x / SQUARE)}_${Math.floor(z / SQUARE)}`); return t ? t.cover[Math.floor((z - Math.floor(z / SQUARE) * SQUARE) / COVER) * ACROSS + Math.floor((x - Math.floor(x / SQUARE) * SQUARE) / COVER)] : LAND.grass; };
const why: Record<string, number> = {}, no = (k: string) => { why[k] = (why[k] ?? 0) + 1; return false; };
/** Is there room for a lot whose near corners are at s and s + along? */
function fits(st: Strip, s: number, side: number, kind: 0 | 1): boolean {
  const { along, deep } = LOT[kind], t = st.street!, all = st.s[st.n - 1], m = t.mouths ?? [0, 0]; if (t.inner || t.link) return no('slip road'); if (s < Math.max(m[0] + 9, 8) || s + along > all - Math.max(m[1] + 9, 8)) return no('too near a junction'); if (t.cross?.some(c => c.s > s - 8 && c.s < s + along + 8)) return no('at a crossing');
  for (const f of [0, 0.5, 1]) { const p = spotAt(st, s + f * along); if (Math.abs(p.up - 1.2) > 0.35 || st.flags[p.i]) return no('bridge or slope'); for (const o of [0.6, deep + 0.35]) { const r = side * (p.half + o), x = p.x - p.tz * r, z = p.z + p.tx * r;
    if (roads.at(x, z, 0.4).some(h => h.strip !== st && Math.abs(h.strip.up[h.i] - p.up) < 3)) return no('another road'); if (boxes.at(x, z, p.up, 5)) return no('too near a junction'); if (houses.here(x, z).some(q => inside(q, x, z))) return no('a building'); if (cover(x, z) === LAND.water) return no('water'); } }
  const p = spotAt(st, s + along / 2), r = side * (p.half + deep / 2), x = p.x - p.tz * r, z = p.z + p.tx * r; if (stops.near(x, z).some(o => Math.hypot(o.x - x, o.z - z) < 15)) return no('a bus stop'); if (taken.near(x, z).some(o => Math.hypot(o.x - x, o.z - z) < 2.3)) return no('another lot'); taken.put(x, z, { x, z }); return true;
}
/** Sides of streets that have lots, and where along them. exact: these are the lots themselves, by their near end; otherwise stretches to fill. */
const sides = new Map<string, { st: Strip; side: -1 | 1; exact: { s: number; kind: 0 | 1 }[]; bins: Map<number, 0 | 1> }>(), sideOf = (st: Strip, side: -1 | 1) => { const k = `${idOf.get(st)}/${side}`; let o = sides.get(k); if (!o) sides.set(k, (o = { st, side, exact: [], bins: new Map() })); return o; };

let outlines = 0, lost = 0; if (existsSync(URA)) for (const f of (JSON.parse(readFileSync(URA, 'utf8')) as { features: unknown[] }).features) {
  const l = lotOf(f, plan); if (!l) continue; outlines++; // to the street it lies along or beside: the nearest kerb that runs the same way as one of its sides
  const h = roads.at(l.x, l.z, 6).filter(q => q.strip.street && idOf.has(q.strip) && !q.strip.street.link).map(q => ({ q, off: Math.abs(Math.abs(q.lateral) - q.strip.half[q.i]), dot: Math.abs(q.strip.tx[q.i] * l.tx + q.strip.tz[q.i] * l.tz) })).filter(o => o.off < 6).sort((a, b) => a.off - b.off)[0]; if (!h) { lost++; continue; }
  const kind = h.dot > 0.72 ? 0 : 1; sideOf(h.q.strip, h.q.lateral < 0 ? -1 : 1).exact.push({ s: h.q.s - LOT[kind].along / 2, kind }); }
const ways: { refs: number[]; k: Kerb }[] = [], nodes = new Set<number>(), pos = new Map<number, [number, number]>();
readPbf(PBF, { way(_: number, refs: number[], t: Tags) { if (!t?.highway) return; const k = asTagged(t); if (k.left === null && k.right === null) return; ways.push({ refs, k }); for (const r of refs) nodes.add(r); } } as never); readPbf(PBF, { node(id: number, lat: number, lon: number) { if (nodes.has(id)) pos.set(id, plan(lat, lon)); } } as never);
const STEP = 3; for (const { refs, k } of ways) { const p = refs.flatMap(r => { const q = pos.get(r); return q ? [q] : []; }); for (let j = 1; j < p.length; j++) { const [a, b] = [p[j - 1], p[j]], d = Math.hypot(b[0] - a[0], b[1] - a[1]); for (let q = STEP / 2; q < d; q += STEP) { const x = a[0] + ((b[0] - a[0]) * q) / d, z = a[1] + ((b[1] - a[1]) * q) / d, h = roads.at(x, z, 0.5).filter(o => idOf.has(o.strip) && Math.abs((o.strip.tx[o.i] * (b[0] - a[0]) + o.strip.tz[o.i] * (b[1] - a[1])) / d) > 0.9).sort((m, o) => Math.abs(m.lateral) - Math.abs(o.lateral))[0]; if (!h) continue;
  const way = h.strip.tx[h.i] * (b[0] - a[0]) + h.strip.tz[h.i] * (b[1] - a[1]) > 0 ? 1 : -1; for (const [kind, side] of [[k.left, -way], [k.right, way]] as const) if (kind !== null) sideOf(h.strip, side as -1 | 1).bins.set(Math.floor(h.s / STEP), kind); } } }

const out: ParkingFile = {}, tally = { exact: 0, filled: 0 }, r1 = (v: number) => Math.round(v * 10) / 10;
const sorted = [...sides.values()].sort((a, b) => idOf.get(a.st)! - idOf.get(b.st)! || a.side - b.side);
for (const real of [true, false]) for (const o of sorted) { if (real !== o.exact.length > 0) continue; const runs: { kind: 0 | 1; from: number; many: number }[] = [], id = idOf.get(o.st)!, put = (s: number, kind: 0 | 1) => { const w = runs[runs.length - 1], { along } = LOT[kind]; if (w && w.kind === kind && Math.abs(w.from + w.many * along - s) < along * 0.6) w.many++; else if (w && s < w.from + w.many * LOT[w.kind].along - 0.05) return; else runs.push({ kind, from: r1(s), many: 1 }); };
  if (real) for (const l of o.exact.sort((a, b) => a.s - b.s)) { const w = runs[runs.length - 1], s = w && w.kind === l.kind && Math.abs(w.from + w.many * LOT[l.kind].along - l.s) < LOT[l.kind].along * 0.6 ? w.from + w.many * LOT[l.kind].along : l.s; if (fits(o.st, s, o.side, l.kind)) put(s, l.kind); }
  else { const b = [...o.bins.keys()].sort((m, n) => m - n); for (let i = 0; i < b.length;) { let j = i; while (j + 1 < b.length && b[j + 1] - b[j] <= 2 && o.bins.get(b[j + 1]) === o.bins.get(b[i])) j++; const kind = o.bins.get(b[i])!, { along } = LOT[kind], end = (b[j] + 1) * STEP; for (let s = b[i] * STEP; s + along <= end + 0.01;) if (fits(o.st, s, o.side, kind)) { put(s, kind); s += along; } else s += 1; i = j + 1; } }
  // A stretch of one or two lots on its own is more likely a gap in the map than a real one.
  for (const w of runs) { if (!real && w.many < 3) continue; tally[real ? 'exact' : 'filled'] += w.many; (out[id] ??= []).push(o.side, w.kind, w.from, w.many); } }
writeFileSync(at('../public/map/parking.json'), JSON.stringify(out));
console.log(`${tally.exact} lots from URA's outlines (${outlines} read, ${lost} away from any street), ${tally.filled} along ${ways.length} tagged roads; ${Object.keys(out).length} streets. No room:`, why);

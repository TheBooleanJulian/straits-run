// Works out the junctions from the streets in the map squares and the OpenStreetMap file, and puts them into the squares: the open area where roads cross (paved as one, with a
// yellow box where there are lights), where each road's stop line is, one traffic light at the left kerb of each way in, and pedestrian crossings between junctions.
// Everything else in the squares stays as it is. Run after build:map. Running it again gives the same result.
import { readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync, gzipSync } from 'node:zlib';
import { packTile, SQUARE, unpackTerrain, unpackTile, type Box, type Signal, type Street, type Tile } from '../src/game/mapfile.ts';
import { LINE, LINE_OFF, spotAt, within } from '../src/game/junctions.ts';
import { buildNetwork } from '../src/game/network.ts';
import { streetStrip } from '../src/game/streets.ts';
import { landOf } from '../src/roads/land.ts';
import { raise, StripIndex, type Strip } from '../src/roads/strip.ts';
import { readPbf } from './pbf.mjs';
import { svy21 } from './svy21.mjs';
const at = (p: string) => new URL(p, import.meta.url), PBF = process.env.PBF ?? at('../data/source/singapore.osm.pbf').pathname, open = (p: string) => { const b = gunzipSync(readFileSync(at(`../public/${p}`))); return new Uint8Array(b.buffer, b.byteOffset, b.byteLength); };
const packed = gunzipSync(readFileSync(at('../public/roads/network.bin'))), net = buildNetwork(packed.buffer.slice(packed.byteOffset, packed.byteOffset + packed.byteLength) as ArrayBuffer), land = landOf(unpackTerrain(open('map/terrain.bin'))); for (const st of net.strips) raise(st, land);
const origin = JSON.parse(readFileSync(at('./roads.config.json'), 'utf8')).origin as { e: number; n: number }, plan = (lat: number, lon: number): [number, number] => { const [e, n] = svy21(lat, lon); return [e - origin.e - net.shift[0], origin.n - n - net.shift[1]]; };
const names = (JSON.parse(readFileSync(at('../public/map/index.json'), 'utf8')) as { tiles: string[] }).tiles, tiles = new Map<string, Tile>(names.map(n => [n, unpackTile(open(`map/${n}.bin`))]));
interface Road { st: Strip; s: Street | null; all: number } const roads: Road[] = net.strips.map(st => ({ st, s: null, all: st.s[st.n - 1] })); for (const t of tiles.values()) { t.signals = []; delete t.boxes; for (const s of t.streets) { s.lit = 0; delete s.mouths; delete s.inner; delete s.cross; const st = streetStrip(s, land); roads.push({ st, s, all: st.s[st.n - 1] }); } }
const index = new StripIndex(roads.map(r => r.st)), of = new Map(roads.map(r => [r.st, r]));

// Where roads end, and what meets there.
interface End { r: Road; e: 0 | 1 } interface Node { x: number; z: number; ends: End[]; crossing: boolean; lit: boolean; group: number }
const nodes = new Map<string, Node>(), key = (x: number, z: number) => `${Math.round(x * 5)},${Math.round(z * 5)}`, nodeOf = (r: Road, e: 0 | 1) => { const i = e ? r.st.n - 1 : 0; return nodes.get(key(r.st.x[i], r.st.z[i])); };
for (const r of roads) if (r.s) for (const e of [0, 1] as const) { const i = e ? r.st.n - 1 : 0, k = key(r.st.x[i], r.st.z[i]), n = nodes.get(k); if (n) n.ends.push({ r, e }); else nodes.set(k, { x: r.st.x[i], z: r.st.z[i], ends: [{ r, e }], crossing: false, lit: false, group: -1 }); }
const cells = new Map<string, Node[]>(); for (const n of nodes.values()) { const k = `${Math.floor(n.x / 50)},${Math.floor(n.z / 50)}`; cells.set(k, [...(cells.get(k) ?? []), n]); } const round = (x: number, z: number, d: number) => { const out: Node[] = [], q = Math.ceil(d / 50); for (let a = -q; a <= q; a++) for (let b = -q; b <= q; b++) for (const n of cells.get(`${Math.floor(x / 50) + a},${Math.floor(z / 50) + b}`) ?? []) if (Math.hypot(n.x - x, n.z - z) < d) out.push(n); return out; };
for (const r of roads) if (!r.s) for (const e of [0, 1] as const) { const i = e ? r.st.n - 1 : 0, n = round(r.st.x[i], r.st.z[i], 1.5)[0]; if (n) n.ends.push({ r, e }); }
/** The way out of a node along one of its roads, taken a little way off, where the road has straightened. */
const away = ({ r, e }: End): [number, number] => { const d = Math.min(9, r.all * 0.5), p = spotAt(r.st, e ? r.all - d : d), i = e ? r.st.n - 1 : 0, l = Math.hypot(p.x - r.st.x[i], p.z - r.st.z[i]) || 1; return [(p.x - r.st.x[i]) / l, (p.z - r.st.z[i]) / l]; };
const main = (o: End) => !!o.r.s && !o.r.s.link && o.r.s.rank < 6; const crosses = (l: End[]) => { const d = l.map(away); return l.length > 2 && d.some((a, i) => d.some((b, j) => j > i && Math.abs(a[0] * b[0] + a[1] * b[1]) < 0.75)); };
for (const n of nodes.values()) n.crossing = crosses(n.ends.filter(main));

// Traffic lights on the map belong to the crossing roads next to them. One that has none near it is a pedestrian crossing along a road.
const lights: [number, number][] = [], zebras: [number, number][] = [], lone: [number, number][] = []; readPbf(PBF, { node(_: number, lat: number, lon: number, t: Record<string, string> | null) { if (t?.highway === 'traffic_signals') lights.push(plan(lat, lon)); else if (t?.highway === 'crossing' && t.crossing !== 'unmarked' && (t.crossing_ref === 'zebra' || t['crossing:markings'] === 'zebra' || t.crossing === 'zebra' || t.crossing === 'uncontrolled')) zebras.push(plan(lat, lon)); else if (t?.highway === 'crossing' && (t.crossing === 'traffic_signals' || t['crossing:signals'] === 'yes')) lone.push(plan(lat, lon)); } } as never);
const far: [number, number][] = [];
for (const [x, z] of lights) { const near = round(x, z, 42).filter(n => n.crossing).sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z)); const here = round(x, z, 1)[0]; if (here && !here.crossing && here.ends.length > 2 && (!near.length || Math.hypot(near[0].x - x, near[0].z - z) > 24) && crosses(here.ends)) { here.crossing = here.lit = true; continue; } if (near.length) near[0].lit = true; else far.push([x, z]); }

// Crossings of the same junction: joined by a short piece of road, as where a street crosses both sides of a divided road.
const groups: Node[][] = []; for (const n of nodes.values()) { if (!n.crossing || n.group >= 0) continue; const g = [n], todo = [n]; n.group = groups.length; while (todo.length) { const a = todo.pop()!; for (const o of a.ends) { if (!main(o) || o.r.all > 40) continue; const b = nodeOf(o.r, o.e ? 0 : 1); if (!b?.crossing || b.group >= 0 || g.some(q => Math.hypot(q.x - b.x, q.z - b.z) > 62)) continue; /* two streets that each cross a road, one after the other, stay apart unless the piece between them is the gap in a divided road */ if (!o.r.s!.one && o.r.all > 26) continue; b.group = groups.length; g.push(b); todo.push(b); } } groups.push(g); }
const tally = { lit: 0, plain: 0, single: 0, odd: 0, lights: 0, moved: 0, none: 0, zebra: 0, walk: 0, far: 0 }; let id = 0; const tileOf = (x: number, z: number) => tiles.get(`${Math.floor(x / SQUARE)}_${Math.floor(z / SQUARE)}`);
const boxes: Box[] = []; const post = (x: number, z: number, yaw: number, group: number, axis: number, arm = 0) => { tileOf(x, z)?.signals.push({ x, z, yaw: Math.atan2(Math.sin(yaw), Math.cos(yaw)), group, axis, ...(arm ? { arm } : {}) } as Signal); tally.lights++; };
const onRoad = (x: number, z: number, up: number, room = 0.25) => index.at(x, z, room).some(h => Math.abs(h.strip.up[h.i] - up) < 2.5);
interface Arm { end: End; s: number; dx: number; dz: number; px: number; pz: number; half: number; up: number }
for (const g of groups) {
  const lit = g.some(n => n.lit), inner = new Set<Road>(), arms: Arm[] = []; for (const n of g) for (const o of n.ends) { const b = nodeOf(o.r, o.e ? 0 : 1); if (o.r.s && b && b !== n && b.group === n.group && o.r.all < 62) inner.add(o.r); }
  if (!lit && !inner.size) { tally.single++; continue; }
  const list = g.flatMap(n => n.ends.filter(o => !inner.has(o.r) && !(o.r.s?.rank === 6 && o.r.all < 12))); const cross = new Set([...inner, ...list.map(o => o.r)].filter(r => !r.s?.link));
  const place = (a: Arm, s: number) => { const p = spotAt(a.end.r.st, a.end.e ? a.end.r.all - s : s), w = a.end.e ? -1 : 1; Object.assign(a, { s, px: p.x, pz: p.z, dx: p.tx * w, dz: p.tz * w, half: p.half, up: p.up }); };
  for (const end of list) { const { r, e } = end, a: Arm = { end, s: 0, dx: 0, dz: 0, px: 0, pz: 0, half: 0, up: 0 }, most = Math.min(36, r.all * 0.6); let s = 0; for (; s < most; s += 0.5) { place(a, s); if (![-1, -0.6, 0, 0.6, 1].some(u => { const x = a.px - a.dz * u * a.half, z = a.pz + a.dx * u * a.half; return index.some(x, z, (o, j) => { const q = of.get(o)!; return q !== r && cross.has(q) && Math.abs(o.up[j] - a.up) < 1.5 && Math.abs(o.tx[j] * a.dx + o.tz[j] * a.dz) < 0.93; }); })) break; } if (e >= 0) place(a, Math.min(most, s + 0.6)); arms.push(a); }
  // The two sides of a divided road open into the junction along one line.
  for (const a of arms) for (const b of arms) if (a !== b && a.dx * b.dx + a.dz * b.dz > 0.95) { const on = (a.px - b.px) * b.dx + (a.pz - b.pz) * b.dz; if (on > 0.3 && on < 9 && Math.abs((a.px - b.px) * -b.dz + (a.pz - b.pz) * b.dx) < 30 && b.s + on < b.end.r.all * 0.7) place(b, b.s + on); }
  if (arms.length < 2) { tally.odd++; continue; }
  const pts = arms.flatMap(a => [-1, 1].map(u => [a.px - a.dz * u * a.half, a.pz + a.dx * u * a.half, a.up] as [number, number, number])), cx = pts.reduce((s, p) => s + p[0], 0) / pts.length, cz = pts.reduce((s, p) => s + p[1], 0) / pts.length;
  // Round the outside, corner to corner. Corners that lie inside the line between their neighbours stay where they are not cut off by it.
  const hull = (() => { const p = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]), turn = (o: number[], a: number[], b: number[]) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), half = (l: typeof p) => { const h: typeof p = []; for (const q of l) { while (h.length > 1 && turn(h[h.length - 2], h[h.length - 1], q) <= 0) h.pop(); h.push(q); } h.pop(); return h; }; return [...half(p), ...half([...p].reverse())]; })();
  if (hull.length < 3) { tally.odd++; continue; } let area = 0; hull.forEach((p, i) => { const q = hull[(i + 1) % hull.length]; area += p[0] * q[1] - q[0] * p[1]; }); if (Math.abs(area) / 2 < 20) { tally.odd++; continue; }
  const lead = [...arms].sort((a, b) => (a.end.r.s?.rank ?? 9) - (b.end.r.s?.rank ?? 9) || b.half - a.half)[0], yaw = Math.atan2(lead.dx, lead.dz), group = id++;
  const b: Box = { x: cx, z: cz, ring: hull, hatch: lit, yaw }; const home = tileOf(cx, cz); if (!home) { tally.odd++; continue; } (home.boxes ??= []).push(b); boxes.push(b);
  // A road whose mouth lies back inside that outline begins where it leaves it.
  for (const a of arms) while (a.s < Math.min(48, a.end.r.all * 0.75) && [-0.85, 0, 0.85].some(u => within(b, a.px - a.dz * u * a.half + a.dx * 0.6, a.pz + a.dx * u * a.half + a.dz * 0.6))) place(a, a.s + 0.5);
  tally[lit ? 'lit' : 'plain']++;
  for (const r of inner) r.s!.inner = true; for (const a of arms) { const s = a.end.r.s; if (s) { s.mouths ??= [0, 0]; s.mouths[a.end.e] = Math.max(0.1, a.s); } }
  if (!lit) continue;
  for (const a of arms) { const { r, e } = a.end, s = r.s, inward = !s ? e === 1 : e === 1 || !s.one; if (!inward || (s && s.rank === 6) || r.all - a.s < LINE + 3) continue; if (s) s.lit |= e ? 2 : 1;
    const p = spotAt(r.st, e ? r.all - a.s - LINE : a.s + LINE), w = e ? 1 : -1, hx = p.tx * w, hz = p.tz * w, lanes = s ? (e ? s.pts.at(-1)![3] : s.pts[0][4]) : 2, head = Math.atan2(hx, hz); // it drives this way, and its left is (hz, -hx)
    let done = false; for (const back of [0, -1.5, -3, 1.5, 3, 5, -4.5]) { const x = p.x + hz * (p.half + 0.75) - hx * back, z = p.z - hx * (p.half + 0.75) - hz * back; if (onRoad(x, z, p.up)) continue; post(x, z, head, group, Math.abs(Math.cos(head - yaw)) > 0.707 ? 0 : 1, lanes > 2 ? 5.4 : 0); done = true; if (back) tally.moved++; break; }
    // On a divided road another stands on the divider; it is also the only one where a slip road runs along the kerb.
    if ((!s || s.one) && (lanes > 1 || !done)) for (const back of [0, -1.5, -3, 2]) { const x = p.x - hz * (p.half + 0.55) - hx * back, z = p.z + hx * (p.half + 0.55) - hz * back; if (onRoad(x, z, p.up)) continue; post(x, z, head, group, Math.abs(Math.cos(head - yaw)) > 0.707 ? 0 : 1); done = true; break; } if (!done) tally.none++;
    // Another across the junction, where a driver waiting at the line can see it: at the left kerb of the road straight ahead, or facing the end of a side road.
    const axis = Math.abs(Math.cos(head - yaw)) > 0.707 ? 0 : 1, beyond = arms.filter(o => o !== a && o.dx * hx + o.dz * hz > 0.8 && Math.abs((o.px - p.x) * -hz + (o.pz - p.z) * hx) < 24).sort((o, q) => Math.abs((o.px - p.x) * -hz + (o.pz - p.z) * hx) - Math.abs((q.px - p.x) * -hz + (q.pz - p.z) * hx))[0], tries: [number, number][] = [];
    if (beyond) for (const on of [0.6, 5, 2, 7]) for (const u of [-1, 1]) tries.push([beyond.px + beyond.dx * on - beyond.dz * u * (beyond.half + 0.75), beyond.pz + beyond.dz * on + beyond.dx * u * (beyond.half + 0.75)]);
    else { let d = LINE; while (d < 90 && !within(b, p.x + hx * d, p.z + hz * d)) d++; while (d < 90 && within(b, p.x + hx * d, p.z + hz * d)) d += 0.5; for (const side of [0, -2, 2, -4, 4, -6, 6]) tries.push([p.x + hx * (d + 0.9) - hz * side, p.z + hz * (d + 0.9) + hx * side]); }
    const spot = tries.find(([x, z]) => !onRoad(x, z, p.up) && !within(b, x, z, 0.4)); if (spot) { post(spot[0], spot[1], head, group, axis); tally.far++; } }
}
// Crossings along the road, away from junctions. Lights a few metres apart on the two sides of a road work together.
const spots: { x: number; z: number; zebra: boolean }[] = [...[...far, ...lone].map(([x, z]) => ({ x, z, zebra: false })), ...zebras.map(([x, z]) => ({ x, z, zebra: true }))], taken: { r: Road; s: number }[] = [], placed: { x: number; z: number; group: number }[] = [];
for (const { x, z, zebra } of spots) { const h = index.at(x, z, 0).filter(o => o.strip.street).sort((a, b) => Math.abs(a.lateral) - Math.abs(b.lateral))[0], r = h && of.get(h.strip); if (!r?.s || Math.abs(h.lateral) > Math.max(2.5, h.strip.half[h.i] * 0.6) || r.s.inner || r.s.rank > 5) continue; const edge = r.s.link && zebra ? 5 : 9, p = spotAt(r.st, h.s), m = r.s.mouths ?? [0, 0]; if (Math.abs(p.up - 1.2) > 1.5 || h.s < edge + (m[0] ? m[0] + 9 : 0) || h.s > r.all - edge - (m[1] ? m[1] + 9 : 0) || taken.some(o => o.r === r && Math.abs(o.s - h.s) < 22)) continue;
  // Not where another road runs in.
  if ((r.s.link ? [-2.5, 0, 2.5] : [-6, -3, 0, 3, 6]).some(d => { const q = spotAt(r.st, h.s + d); return [-1, 0, 1].some(u => index.at(q.x - q.tz * u * (q.half + 0.3), q.z + q.tx * u * (q.half + 0.3), 0).some(o => o.strip !== r.st && Math.abs(o.strip.up[o.i] - q.up) < 1)); })) continue;
  taken.push({ r, s: h.s }); (r.s.cross ??= []).push({ s: h.s, zebra }); if (zebra) { tally.zebra++; continue; } tally.walk++; const group = placed.find(o => Math.hypot(o.x - x, o.z - z) < 40)?.group ?? id++; placed.push({ x, z, group });
  for (const w of r.s.one ? [1] : [1, -1]) { const q = spotAt(r.st, h.s + w * 2.6), hx = q.tx * w, hz = q.tz * w; for (const u of r.s.one ? [1, -1] : [1]) { const px = q.x + hz * (q.half + 0.75) * u, pz = q.z - hx * (q.half + 0.75) * u; if (!onRoad(px, pz, q.up)) post(px, pz, Math.atan2(hx, hz), group, 0); } } }
for (const r of roads) r.s?.cross?.sort((a, b) => a.s - b.s);
// Packing rounds to 10 cm, so read back what the game will read.
for (const [k, t] of tiles) writeFileSync(at(`../public/map/${k}.bin`), gzipSync(packTile(t), { level: 9 }));
console.log(tally, `${lights.length} lights on the map, ${far.length} of them away from a junction; ${zebras.length} zebra crossings and ${lone.length} with lights; ${boxes.length} junction areas`);

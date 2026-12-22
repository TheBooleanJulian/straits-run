// Turns building outlines from OpenStreetMap into public/roads/buildings.bin. Usage: npm run build:buildings
// Input: data/source/buildings-N.json, downloaded by tools/fetch-buildings.sh. Build the road network first: anything standing on a road is left out.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync, gzipSync } from 'node:zlib';
import { KIND, packCity, type Building } from '../src/game/cityfile.ts';
import { buildNetwork } from '../src/game/network.ts';
// @ts-expect-error plain JavaScript shared with the importers
import { svy21 } from './svy21.mjs';

interface Way { id: number; tags: Record<string, string>; geometry: { lat: number; lon: number }[] }
const at = (p: string) => new URL(p, import.meta.url), raw = gunzipSync(readFileSync(at('../public/roads/network.bin'))), net = buildNetwork(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength) as ArrayBuffer);
const origin = JSON.parse(readFileSync(at('../tools/roads.config.json'), 'utf8')).origin as { e: number; n: number }, ways = new Map<number, Way>(); let stamp = '';
for (const f of readdirSync(at('../data/source/')).filter(f => /^buildings-\d+\.json$/.test(f))) { const j = JSON.parse(readFileSync(at(`../data/source/${f}`), 'utf8')); stamp = j.osm3s.timestamp_osm_base; for (const w of j.elements as Way[]) if (w.geometry) ways.set(w.id, w); }

const STOREY = 3, number = (s?: string) => { const m = /^\d+(\.\d+)?/.exec(s ?? ''); return m && Number(m[0]) > 0 ? Number(m[0]) : undefined; }; // some are tagged 0
const area = (r: number[]) => { let a = 0; for (let i = 0; i < r.length; i += 2) { const j = (i + 2) % r.length; a += r[i] * r[j + 1] - r[j] * r[i + 1]; } return a / 2; };
/** Drops corners that move the outline by less than `by` metres. */
function simplify(p: [number, number][], by: number): [number, number][] {
  const keep = (a: number, b: number): [number, number][] => { let far = 0, k = -1; const [ax, az] = p[a], dx = p[b][0] - ax, dz = p[b][1] - az, l = Math.hypot(dx, dz); for (let i = a + 1; i < b; i++) { const d = l ? Math.abs((p[i][0] - ax) * dz - (p[i][1] - az) * dx) / l : Math.hypot(p[i][0] - ax, p[i][1] - az); if (d > far) { far = d; k = i; } } return far > by ? [...keep(a, k), ...keep(k, b)] : [p[a]]; };
  return keep(0, p.length - 1);
}
const kindOf = (t: Record<string, string>, levels: number | undefined, size: number) => { const b = t.building;
  if (/^(roof|carport|canopy)$/.test(b)) return KIND.canopy; if (/^(house|terrace|semidetached_house|detached|bungalow|hut|temple|church|mosque)$/.test(b)) return KIND.house;
  if (/^(industrial|warehouse|garage|garages|service|parking|train_station|transportation|hangar|construction)$/.test(b) || t.man_made === 'works') return KIND.works; if (/^(commercial|office|retail|hotel|hospital)$/.test(b)) return KIND.office;
  if (/^(apartments|dormitory)$/.test(b) || (b === 'residential' && (levels ?? 0) > 4)) return KIND.flats; if (b === 'residential') return size < 420 ? KIND.house : KIND.flats;
  if (levels && levels >= 6) return t.office || t.shop || size > 1600 ? KIND.office : KIND.flats; return size > 2500 ? KIND.works : KIND.plain; };

interface Draft extends Building { x: number; z: number; size: number; levels?: number }
const drafts: Draft[] = [], lost = { small: 0, below: 0, road: 0, shape: 0, far: 0 };
// Expressways in Johor are in the download too: keep only what stands near our own roads.
const beside = new Set<string>(); for (const st of net.strips) for (let i = 0; i < st.n; i += 20) for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) beside.add(`${Math.floor(st.x[i] / 300) + a},${Math.floor(st.z[i] / 300) + b}`);
for (const w of ways.values()) { const t = w.tags; if ((number(t.layer) ?? 0) < 0 || t.layer?.startsWith('-') || t.location === 'underground') { lost.below++; continue; }
  const p = w.geometry.map(g => { const [e, n] = svy21(g.lat, g.lon); return [e - origin.e - net.shift[0], origin.n - n - net.shift[1]] as [number, number]; }); if (Math.hypot(p[0][0] - p[p.length - 1][0], p[0][1] - p[p.length - 1][1]) > 0.01) { lost.shape++; continue; }
  if (!beside.has(`${Math.floor(p[0][0] / 300)},${Math.floor(p[0][1] / 300)}`)) { lost.far++; continue; }
  let ring = simplify(p, 0.5).flat(); if (ring.length < 6) { lost.small++; continue; } const size = Math.abs(area(ring)); if (size < 30) { lost.small++; continue; }
  if (area(ring) < 0) { const q: number[] = []; for (let i = ring.length - 2; i >= 0; i -= 2) q.push(ring[i], ring[i + 1]); ring = q; }
  const levels = number(t['building:levels']), tall = number(t.height), kind = kindOf(t, levels ?? (tall && tall / STOREY), size);
  drafts.push({ kind, ring, size, levels: levels ?? (tall && tall / STOREY), height: tall ?? (levels ? levels * STOREY + (kind === KIND.works ? levels * 2 : 1) : 0), seen: !!(tall || levels), x: ring[0], z: ring[1] }); }

// Buildings with no height on the map take the usual height of similar ones close by, or a plain guess for their type.
const cells = new Map<string, Draft[]>(), cell = (x: number, z: number) => `${Math.floor(x / 200)},${Math.floor(z / 200)}`; for (const b of drafts) if (b.seen) { const k = cell(b.x, b.z), l = cells.get(k); if (l) l.push(b); else cells.set(k, [b]); }
let copied = 0; for (const b of drafts) if (!b.seen) { const near: number[] = []; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const o of cells.get(cell(b.x + i * 200, b.z + j * 200)) ?? []) if (o.kind === b.kind && o.size > b.size * 0.5 && o.size < b.size * 2 && Math.hypot(o.x - b.x, o.z - b.z) < 220) near.push(o.height);
  if (near.length >= 2) { copied++; b.height = near.sort((p, q) => p - q)[near.length >> 1]; } else b.height = [b.size > 700 ? 36 : 13, 8, b.size > 900 ? 16 : 10, b.size > 4000 ? 13 : 9, b.size > 900 ? 10 : 6.5, 4][b.kind]; }

const clash = (b: Draft) => { for (let i = 0; i < b.ring.length; i += 2) { const j = (i + 2) % b.ring.length, dx = b.ring[j] - b.ring[i], dz = b.ring[j + 1] - b.ring[i + 1], n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 3));
  for (let k = 0; k < n; k++) for (const h of net.index.at(b.ring[i] + (dx * k) / n, b.ring[i + 1] + (dz * k) / n, 1)) if (h.y > -6.6 && h.y < b.height + 1.5) return true; } return false; };
const list = drafts.filter(b => { if (!clash(b)) return true; lost.road++; return false; }), packed = gzipSync(packCity({ ...net.source, timestamp: stamp }, list), { level: 9 });
writeFileSync(at('../public/roads/buildings.bin'), packed);
console.log(`${list.length} of ${ways.size} buildings, ${list.reduce((s, b) => s + b.ring.length / 2, 0)} corners, ${(packed.length / 1024).toFixed(0)} KB; heights: ${list.filter(b => b.seen).length} mapped, ${copied} from neighbours, rest by type; kinds ${Object.entries(KIND).map(([k, v]) => `${k} ${list.filter(b => b.kind === v).length}`).join(', ')}; left out`, lost, 'tallest', Math.max(...list.map(b => b.height)));

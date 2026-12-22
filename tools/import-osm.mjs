// Turns an OpenStreetMap extract into data/roads/osm.json: real carriageways and expressway-to-expressway ramps,
// with lane counts, bridges and tunnels. Node standard library only.
// Usage: npm run import:osm   (expects data/source/osm-expressways.json; the query is in tools/osm-query.txt)
import { readFileSync, writeFileSync } from 'node:fs';

const at = p => new URL(p, import.meta.url);
const raw = JSON.parse(readFileSync(at('../data/source/osm-expressways.json'), 'utf8'));
const { origin } = JSON.parse(readFileSync(at('./roads.config.json'), 'utf8'));

/** WGS84 to SVY21 (EPSG:3414), standard transverse Mercator series. */
function svy21(latDeg, lonDeg) {
  const r = Math.PI / 180, a = 6378137, f = 1 / 298.257223563, e2 = 2 * f - f * f, e4 = e2 * e2, e6 = e4 * e2, lat0 = 1.366666 * r, lon0 = 103.833333 * r;
  const A0 = 1 - e2 / 4 - (3 * e4) / 64 - (5 * e6) / 256, A2 = (3 / 8) * (e2 + e4 / 4 + (15 * e6) / 128), A4 = (15 / 256) * (e4 + (3 * e6) / 4), A6 = (35 * e6) / 3072;
  const M = q => a * (A0 * q - A2 * Math.sin(2 * q) + A4 * Math.sin(4 * q) - A6 * Math.sin(6 * q));
  const lat = latDeg * r, s = Math.sin(lat), c = Math.cos(lat), t = Math.tan(lat), rho = (a * (1 - e2)) / (1 - e2 * s * s) ** 1.5, nu = a / Math.sqrt(1 - e2 * s * s), psi = nu / rho, w = lonDeg * r - lon0;
  const n = 38744.572 + M(lat) - M(lat0) + nu * s * c * (w ** 2 / 2 + (w ** 4 / 24) * c ** 2 * (4 * psi ** 2 + psi - t ** 2));
  const e = 28001.642 + nu * w * c * (1 + (w ** 2 / 6) * c ** 2 * (psi - t ** 2));
  return [e, n];
}
const round = v => Math.round(v * 100) / 100, xz = g => { const [e, n] = svy21(g.lat, g.lon); return [round(e - origin.e), round(origin.n - n)]; };

const ways = raw.elements.filter(w => w.type === 'way' && w.tags.oneway === 'yes'), starts = new Map(), ends = new Map();
const push = (m, k, v) => m.has(k) ? m.get(k).push(v) : m.set(k, [v]);
for (const w of ways) { push(starts, w.nodes[0], w); push(ends, w.nodes.at(-1), w); }
const level = t => t.tunnel === 'yes' ? -1 : t.bridge ? Math.max(1, Number(t.layer) || 1) : 0;

/** Points as [x, z, lanes, level], where the last two describe the section that starts at the point. */
function join(chain) {
  const out = []; let last = 2;
  for (const w of chain) { const lanes = Number(w.tags.lanes) || last; last = lanes; w.geometry.forEach((g, i) => { if (i === w.geometry.length - 1 && w !== chain.at(-1)) return; out.push([...xz(g), lanes, level(w.tags)]); }); }
  return out;
}
const length = pts => { let d = 0; for (let i = 1; i < pts.length; i++) d += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); return d; };

const mains = [];
for (const ref of ['TPE', 'KPE']) {
  const set = new Set(ways.filter(w => w.tags.highway === 'motorway' && w.tags.ref === ref));
  for (const w of set) {
    if ((ends.get(w.nodes[0]) ?? []).some(p => set.has(p))) continue;
    const chain = [w]; for (;;) { const next = (starts.get(chain.at(-1).nodes.at(-1)) ?? []).filter(x => set.has(x) && !chain.includes(x)); if (!next.length) break; if (next.length > 1) throw new Error(`${ref} forks at node ${chain.at(-1).nodes.at(-1)}`); chain.push(next[0]); }
    const points = join(chain), a = points[0], b = points.at(-1);
    const id = ref === 'TPE' ? (b[0] > a[0] ? 'TPE-E' : 'TPE-W') : (b[1] > a[1] ? 'KPE-S' : 'KPE-N');
    if (mains.some(m => m.id === id)) throw new Error(`Two chains for ${id}`);
    mains.push({ id, road: ref, points, nodes: new Set(chain.flatMap(c => c.nodes)) });
  }
}
/** Shortest run of slip roads from one road to another. */
function link(from, to) {
  let best = null;
  const walk = (w, path) => {
    const p = [...path, w], e = w.nodes.at(-1), len = p.reduce((s, x) => s + length(x.geometry.map(xz)), 0); if (len > 2500 || (best && len > best.len)) return;
    if (to.nodes.has(e)) { best = { chain: p, len }; return; } if (mains.some(m => m.nodes.has(e))) return;
    for (const x of starts.get(e) ?? []) if (!p.includes(x) && x.tags.highway === 'motorway_link') walk(x, p);
  };
  for (const w of ways) if (w.tags.highway === 'motorway_link' && from.nodes.has(w.nodes[0])) walk(w, []);
  return best;
}
const road = id => mains.find(m => m.id === id), ramps = [];
for (const [a, b] of [['TPE-E', 'KPE-S'], ['TPE-W', 'KPE-S'], ['KPE-N', 'TPE-E'], ['KPE-N', 'TPE-W']]) {
  const r = link(road(a), road(b)); if (!r) { console.log(`${a} to ${b}: no slip road found`); continue; }
  ramps.push({ id: `${a}>${b}`, from: a, to: b, ways: r.chain.map(w => w.id), points: join(r.chain) }); console.log(`${a} to ${b}: ${r.len.toFixed(0)} m, lanes ${r.chain.map(w => w.tags.lanes).join()}, levels ${r.chain.map(w => level(w.tags)).join()}`);
}
for (const m of mains) console.log(`${m.id}: ${m.points.length} points, ${(length(m.points) / 1000).toFixed(2)} km, ${m.points[0].slice(0, 2)} to ${m.points.at(-1).slice(0, 2)}`);
const out = { version: 1, crs: 'SVY21 (EPSG:3414), relative to origin, x east, z south', origin,
  source: { dataset: 'OpenStreetMap', provider: 'OpenStreetMap contributors', timestamp: raw.osm3s.timestamp_osm_base, licence: 'Open Database License (ODbL) 1.0', licenceUrl: 'https://opendatacommons.org/licenses/odbl/1-0/', attributionUrl: 'https://www.openstreetmap.org/copyright' },
  point: ['x', 'z', 'lanes', 'level'], mains: mains.map(({ id, road, points }) => ({ id, road, points })), ramps };
writeFileSync(at('../data/roads/osm.json'), JSON.stringify(out) + '\n');

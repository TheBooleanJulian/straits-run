// Turns an OpenStreetMap extract into data/roads/osm.json: real carriageways and expressway-to-expressway ramps,
// with lane counts, bridges and tunnels. Node standard library only.
// Usage: npm run import:osm   (expects data/source/osm-expressways.json; the query is in tools/osm-query.txt;
// data/source/osm-streets.json from tools/osm-streets-query.txt adds the exits that use ordinary streets)
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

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

const streetFile = at('../data/source/osm-streets.json'), streets = existsSync(streetFile) ? JSON.parse(readFileSync(streetFile, 'utf8')).elements : [];
const isLink = w => w.tags.highway === 'motorway_link';
// Streets are cut at every junction so that routes can turn there.
const meet = new Map(); for (const w of [...raw.elements, ...streets]) if (w.type === 'way') for (const n of new Set(w.nodes)) meet.set(n, (meet.get(n) ?? 0) + 1);
const cut = w => { const out = []; let from = 0; for (let i = 1; i < w.nodes.length; i++) if (i === w.nodes.length - 1 || meet.get(w.nodes[i]) > 1) { out.push({ ...w, id: from || i < w.nodes.length - 1 ? `${w.id}:${from}` : w.id, nodes: w.nodes.slice(from, i + 1), geometry: w.geometry.slice(from, i + 1) }); from = i; } return out; };
const oneWay = w => w.tags.oneway === 'yes' || (/^motorway/.test(w.tags.highway) && w.tags.oneway !== 'no');
const ways = [...raw.elements.filter(w => w.type === 'way' && oneWay(w)).flatMap(w => isLink(w) ? cut(w) : [w]), ...streets.filter(w => w.type === 'way' && oneWay(w)).flatMap(cut)], starts = new Map(), ends = new Map();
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

// The other exits. Each runs until it meets an expressway or a slip road already on the map; then each remaining way on is
// traced back to one. Anything that would need a turn sharper than a slip road's is left out.
// The shortest way through these crosses or faces other traffic at lights, which the game does not have yet. The second pass
// below may still find a longer way through that does not.
const LIGHTS = [['TPE-E', /^Pasir Ris Drive 1,/], ['TPE-W', /^Pasir Ris Drive 1,/], ['KPE-N', /^Tampines Road/]];
const SHARP = 38, onRamp = new Map(); // node -> ramp id
const name = p => { const t = p.map(w => w.tags.destination).find(Boolean); return t ? t.split(';').slice(0, 2) : []; };
const sharpest = p => { const q = join(p).filter((a, i, all) => !i || Math.hypot(a[0] - all[i - 1][0], a[1] - all[i - 1][1]) > 3); let worst = 0; for (let i = 1; i < q.length - 1; i++) { const ax = q[i][0] - q[i - 1][0], az = q[i][1] - q[i - 1][1], bx = q[i + 1][0] - q[i][0], bz = q[i + 1][1] - q[i][1]; if (i > 1 && i < q.length - 2) worst = Math.max(worst, Math.abs(Math.atan2(ax * bz - az * bx, ax * bx + az * bz)) * 180 / Math.PI); } return worst; };
const claim = r => { for (const id of r.ways) for (const n of ways.find(w => w.id === id).nodes) if (!mains.some(m => m.nodes.has(n)) && !onRamp.has(n)) onRamp.set(n, r.id); };
ramps.forEach(claim);
const links = ways.filter(w => w.tags.highway === 'motorway_link'), used = new Set(ramps.flatMap(r => r.ways)), owner = n => mains.find(m => m.nodes.has(n))?.id ?? onRamp.get(n);
function trace(first, next, node) { // breadth by length, so the shortest route wins
  const queue = [{ p: [first], len: length(first.geometry.map(xz)) }];
  let tries = 0; while (queue.length) { queue.sort((a, b) => a.len - b.len); const { p, len } = queue.shift(), e = node(p.at(-1)); if (len > 2600 || ++tries > 6000) return null; if (owner(e)) { const all = next === starts ? p : [...p].reverse(); if (sharpest(all) < SHARP) return { chain: all, end: owner(e) }; continue; } for (const x of next.get(e) ?? []) if (x.tags.highway !== 'motorway' && !p.includes(x)) queue.push({ p: [...p, x], len: len + length(x.geometry.map(xz)) }); }
  return null;
}
/** True where a route leaves another slip road by turning at a junction. */
const turnsOff = r => { const own = ramps.find(x => x.id === r.end), before = own && (ends.get(r.chain[0].nodes[0]) ?? []).find(w => own.ways.includes(w.id)); if (!before) return false;
  const p = before.geometry.map(xz), q = join(r.chain), way = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]), far = q.find(k => Math.hypot(k[0] - q[0][0], k[1] - q[0][1]) > 30) ?? q.at(-1), d = way(p.at(-2), p.at(-1)) - way(q[0], far);
  return Math.abs(Math.atan2(Math.sin(d), Math.cos(d))) * 180 / Math.PI >= SHARP; };
const add = (from, to, chain) => { let id = `${from.split('>')[0]}>${(name(chain)[0] ?? 'slip').replace(/[^A-Za-z0-9 ]/g, '')}`, k = 2; const base = id; while (ramps.some(r => r.id === id)) id = `${base} ${k++}`; const r = { id, from, to, name: name(chain), ways: chain.map(w => w.id), points: join(chain) }; ramps.push(r); chain.forEach(w => used.add(w.id)); claim(r); console.log(`${id}: ${from} to ${to}, ${length(r.points).toFixed(0)} m, sharpest ${sharpest(chain).toFixed(0)} deg`); };
for (const w of links) { const m = mains.find(x => x.nodes.has(w.nodes[0])); if (!m || used.has(w.id)) continue; if (LIGHTS.some(([id, to]) => id === m.id && to.test(w.tags.destination ?? ''))) { console.log(`needs traffic lights: ${m.id} exit to ${w.tags.destination}`); continue; } const r = trace(w, starts, x => x.nodes.at(-1)); if (r) add(m.id, r.end, r.chain); else console.log(`no through route: ${m.id} exit to ${w.tags.destination ?? '?'} at ${xz(w.geometry[0])}`); }
for (const w of links) { const m = mains.find(x => x.nodes.has(w.nodes.at(-1))); if (!m || used.has(w.id)) continue; const r = trace(w, ends, x => x.nodes[0]); if (r && turnsOff(r)) { console.log(`needs traffic lights: ${r.end} to ${m.id}`); continue; } if (r) add(r.end, m.id, r.chain); else console.log(`no way back from: entry to ${m.id} at ${xz(w.geometry.at(-1))}`); }
for (const m of mains) console.log(`${m.id}: ${m.points.length} points, ${(length(m.points) / 1000).toFixed(2)} km, ${m.points[0].slice(0, 2)} to ${m.points.at(-1).slice(0, 2)}`);
const out = { version: 1, crs: 'SVY21 (EPSG:3414), relative to origin, x east, z south', origin,
  source: { dataset: 'OpenStreetMap', provider: 'OpenStreetMap contributors', timestamp: raw.osm3s.timestamp_osm_base, licence: 'Open Database License (ODbL) 1.0', licenceUrl: 'https://opendatacommons.org/licenses/odbl/1-0/', attributionUrl: 'https://www.openstreetmap.org/copyright' },
  point: ['x', 'z', 'lanes', 'level'], mains: mains.map(({ id, road, points }) => ({ id, road, points })), ramps };
writeFileSync(at('../data/roads/osm.json'), JSON.stringify(out) + '\n');

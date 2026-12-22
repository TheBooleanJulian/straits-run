// Turns two OpenStreetMap extracts into data/roads/island.json: every Singapore expressway and slip road, plus Lornie Highway
// and Braddell Road between the PIE and CTE, as continuous one-way strips that say where each splits off, joins or stops.
// Node standard library only. Usage: npm run import:island
//   data/source/osm-island.json     from tools/osm-island-query.txt
//   data/source/osm-junctions.json  from tools/osm-junctions-query.txt
//   data/source/osm-inner.json      from tools/osm-inner-query.txt
import { readFileSync, writeFileSync } from 'node:fs';

const at = p => new URL(p, import.meta.url), read = p => JSON.parse(readFileSync(at(p), 'utf8'));
const raw = read('../data/source/osm-island.json'), extra = read('../data/source/osm-junctions.json'), { origin } = read('./roads.config.json');
const ROADS = ['PIE', 'AYE', 'CTE', 'ECP', 'BKE', 'SLE', 'KJE', 'KPE', 'MCE', 'TPE'];

/** WGS84 to SVY21 (EPSG:3414), standard transverse Mercator series. */
function svy21(latDeg, lonDeg) {
  const r = Math.PI / 180, a = 6378137, f = 1 / 298.257223563, e2 = 2 * f - f * f, e4 = e2 * e2, e6 = e4 * e2, lat0 = 1.366666 * r, lon0 = 103.833333 * r;
  const A0 = 1 - e2 / 4 - (3 * e4) / 64 - (5 * e6) / 256, A2 = (3 / 8) * (e2 + e4 / 4 + (15 * e6) / 128), A4 = (15 / 256) * (e4 + (3 * e6) / 4), A6 = (35 * e6) / 3072;
  const M = q => a * (A0 * q - A2 * Math.sin(2 * q) + A4 * Math.sin(4 * q) - A6 * Math.sin(6 * q));
  const lat = latDeg * r, s = Math.sin(lat), c = Math.cos(lat), t = Math.tan(lat), rho = (a * (1 - e2)) / (1 - e2 * s * s) ** 1.5, nu = a / Math.sqrt(1 - e2 * s * s), psi = nu / rho, w = lonDeg * r - lon0;
  return [28001.642 + nu * w * c * (1 + (w ** 2 / 6) * c ** 2 * (psi - t ** 2)), 38744.572 + M(lat) - M(lat0) + nu * s * c * (w ** 2 / 2 + (w ** 4 / 24) * c ** 2 * (4 * psi ** 2 + psi - t ** 2))];
}
const round = v => Math.round(v * 100) / 100, xz = g => { const [e, n] = svy21(g.lat, g.lon); return [round(e - origin.e), round(origin.n - n)]; };
const level = t => t.tunnel === 'yes' ? Math.min(-1, Number(t.layer) || -1) : t.bridge ? Math.max(1, Number(t.layer) || 1) : 0;
const push = (m, k, v) => m.has(k) ? m.get(k).push(v) : m.set(k, [v]);

const junction = new Map(), gantry = [], signals = new Set(), street = new Map();
for (const e of extra.elements) {
  if (e.type === 'way') { for (const n of new Set(e.nodes)) push(street, n, e); continue; }
  const k = e.tags.highway; if (k === 'motorway_junction') junction.set(e.id, e.tags.ref ?? ''); if (k === 'traffic_signals') signals.add(e.id); if (k === 'toll_gantry') gantry.push(xz(e));
}

// 1. The ways to keep, cut wherever one starts or ends part-way along another.
/** Tiny links whose mapped levels contradict the roads around them: a crossover by the KJE flyover, a stub under the PIE at Pioneer Road North, and a gap in the AYE's median at Tuas. */
const SKIP = new Set([702815554, 44786152, 123267197]);
const all = raw.elements.filter(w => w.type === 'way' && !SKIP.has(w.id) && /^motorway/.test(w.tags.highway)), streets = read('../data/source/osm-inner.json').elements.filter(w => w.type === 'way');
const expressway = w => w.tags.highway === 'motorway' && ROADS.includes(w.tags.ref);
const inner = w => /^(trunk|primary)$/.test(w.tags.highway) && w.tags.oneway === 'yes', NAMES = /^(Lornie|Braddell|Adam Road)/;
const tips = new Set([...all, ...streets].flatMap(w => [w.nodes[0], w.nodes.at(-1)]));
const cut = w => { const out = []; let from = 0; for (let i = 1; i < w.nodes.length; i++) if (i === w.nodes.length - 1 || tips.has(w.nodes[i])) { out.push({ id: `${w.id}${from ? `:${from}` : ''}`, tags: w.tags, nodes: w.nodes.slice(from, i + 1), pts: w.geometry.slice(from, i + 1).map(xz) }); from = i; } return out; };
const size = w => { let d = 0; for (let i = 1; i < w.pts.length; i++) d += Math.hypot(w.pts[i][0] - w.pts[i - 1][0], w.pts[i][1] - w.pts[i - 1][1]); return d; };

/** The inner road is the shortest way along its named streets between the PIE and the CTE, once in each direction. */
function innerRoad(pieces) {
  const next = new Map(); pieces.forEach(w => push(next, w.nodes[0], w)); const cost = w => size(w) * (NAMES.test(w.tags.name ?? '') ? 1 : 2.5) * (w.tags.highway === 'trunk' ? 1 : 1.4), near = (w, end) => end ? w.pts.at(-1) : w.pts[0];
  // Ends beside the PIE at Adam Road (south-west) and the CTE at Braddell Road (east), found from the two expressways.
  const lines = ref => all.filter(w => w.tags.ref === ref && w.tags.highway === 'motorway').flatMap(w => w.geometry.map(xz)), gap = (p, line) => Math.min(...line.map(q => Math.hypot(p[0] - q[0], p[1] - q[1])));
  const pie = lines('PIE'), cte = lines('CTE'), walk = (from, to) => { let best = null;
    const heap = pieces.filter(w => gap(near(w, 0), from) < 60).map(w => ({ w, d: cost(w), path: [w] })), done = new Map();
    while (heap.length) { heap.sort((a, b) => a.d - b.d); const c = heap.shift(); if (done.has(c.w)) continue; done.set(c.w, 1); if (c.d > 3000 && gap(near(c.w, 1), to) < 60) { best = c.path; break; } for (const n of next.get(c.w.nodes.at(-1)) ?? []) if (!done.has(n)) heap.push({ w: n, d: c.d + cost(n), path: [...c.path, n] }); }
    return best; };
  return [walk(pie, cte), walk(cte, pie)];
}
const innerPieces = streets.filter(inner).flatMap(cut), both = innerRoad(innerPieces); both.forEach((p, i) => { if (p) console.log(i ? 'west' : 'east', [...new Set(p.map(w => `${w.tags.name} (${w.tags.highway})`))].join(', '), (p.reduce((s, w) => s + size(w), 0) / 1000).toFixed(1), 'km'); if (!p) throw new Error(`No inner road ${i ? 'westbound' : 'eastbound'}`); p.forEach(w => { w.main = i ? 'LBR-W' : 'LBR-E'; w.road = 'LBR'; }); });
// Braddell Road's surface lanes run beside its underpass and carry the slip roads of the CTE.
const byCte = p => p[0] > -7200 && p[0] < -6120 && p[1] > 4340 && p[1] < 4440, used = new Set(both.flat().map(w => w.id));
const surface = streets.filter(w => w.tags.highway === 'trunk' && w.tags.oneway === 'yes' && w.geometry.every(g => byCte(xz(g))));
const links = [...surface, ...all.filter(w => w.tags.highway === 'motorway_link'), ...streets.filter(w => /_link$/.test(w.tags.highway) && w.tags.oneway === 'yes')].flatMap(cut).filter(w => !used.has(w.id));
const ways = [...all.filter(expressway).flatMap(cut), ...both.flat(), ...links]; ways.forEach(w => { if (w.tags.highway === 'motorway') w.road = w.tags.ref; });

// 2. At each node, pair the way in with the way that carries straight on.
const ins = new Map(), outs = new Map(); for (const w of ways) { push(outs, w.nodes[0], w); push(ins, w.nodes.at(-1), w); }
const dir = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]), off = (p, list) => list.find(q => Math.hypot(p[0] - q[0], p[1] - q[1]) > 12) ?? list.at(-1);
const bend = (a, b) => { const n = b.pts[0], d = dir(off(n, a.pts.toReversed()), n) - dir(n, off(n, b.pts)); return Math.abs(Math.atan2(Math.sin(d), Math.cos(d))) * 180 / Math.PI; };
/** Ordinary traffic crosses or joins here, so slip roads stop. */
/** The lights where Braddell Road meets the CTE slip roads: in the game the two stay joined, so the link runs from the PIE to the CTE. */
const through = new Set(ways.flatMap(w => w.nodes.filter((_, i) => Math.hypot(w.pts[i][0] + 6050, w.pts[i][1] - 4400) < 650 || byCte(w.pts[i]))));
const stops = n => !through.has(n) && signals.has(n) || !through.has(n) && (street.get(n) ?? []).some(w => { const i = w.nodes.indexOf(n); return i > 0 && i < w.nodes.length - 1; });
const after = new Map(), before = new Map();
for (const n of new Set([...ins.keys(), ...outs.keys()])) {
  const pairs = []; for (const a of ins.get(n) ?? []) for (const b of outs.get(n) ?? []) { const same = a.road && a.road === b.road, both = a.road && b.road; if (!both && stops(n) || bend(a, b) > (same ? 90 : 50)) continue; pairs.push([a, b, (same ? 500 : both ? 200 : 0) + (a.road ? 0 : 5) - bend(a, b) + Math.min(4, Number(b.tags.lanes) || 1) * 3]); }
  pairs.sort((p, q) => q[2] - p[2]); for (const [a, b] of pairs) if (!after.has(a) && !before.has(b)) { after.set(a, b); before.set(b, a); }
}
// 3. Follow the pairs into chains.
const chains = [], home = new Map();
const follow = w => { const c = { ways: [w] }; home.set(w, c); for (let x = after.get(w); x && !home.has(x); x = after.get(x)) { c.ways.push(x); home.set(x, c); } chains.push(c); };
for (const w of ways) if (!before.has(w)) follow(w); for (const w of ways) if (!home.has(w)) follow(w);
for (const c of chains) {
  const a = c.ways[0], b = c.ways.at(-1), n = a.nodes[0], m = b.nodes.at(-1), go = (list, sharp) => list.filter(w => home.get(w) !== c && !sharp(w)).sort((p, q) => (q.road ? 1 : 0) - (p.road ? 1 : 0))[0];
  // A strip that does not carry on from another either leaves one that passes through this node or starts at a street.
  const from = go(ins.get(n) ?? [], w => (stops(n) && !w.road) || bend(w, a) > 60), to = go(outs.get(m) ?? [], w => (stops(m) && !w.road) || bend(b, w) > 60);
  c.from = from && home.get(from); c.to = to && home.get(to); c.fromNode = n; c.toNode = m;
}
// 4. Keep what connects to a main road.
const keep = new Set(chains.filter(c => c.ways.some(w => w.road))); for (let grew = true; grew;) { grew = false; for (const c of chains) { if (keep.has(c)) { for (const o of [c.from, c.to]) if (o && !keep.has(o)) { keep.add(o); grew = true; } } else if ([c.from, c.to].some(o => o && keep.has(o))) { keep.add(c); grew = true; } } }
const chosen = chains.filter(c => keep.has(c) && c.ways.reduce((s, w) => s + size(w), 0) > 25);

// 5. Name the parts. A chain is cut into parts where the road's name changes, so the SLE can run straight into the CTE.
const turns = [], turnOf = t => { if (!t) return -1; let i = turns.indexOf(t); if (i < 0) i = turns.push(t) - 1; return i; }, taken = new Set(), unique = id => { let k = 2, out = id; while (taken.has(out)) out = `${id} ${k++}`; taken.add(out); return out; };
const span = w => w.reduce((s, x) => s + size(x), 0), list = v => (v ?? '').split(';').map(s => s.trim()).filter(Boolean);
for (const c of chosen) {
  c.parts = []; for (const w of c.ways) { const key = w.main ?? w.road ?? ''; if (c.parts.at(-1)?.key !== key) c.parts.push({ key, ways: [] }); c.parts.at(-1).ways.push(w); }
  for (const p of c.parts) p.size = span(p.ways); }
for (const p of chosen.flatMap(c => c.parts).sort((a, b) => b.size - a.size)) { const a = p.ways[0].pts[0], b = p.ways.at(-1).pts.at(-1), ns = /^(CTE|BKE|KPE)$/.test(p.key); if (p.key) p.id = unique(p.key.includes('-') ? p.key : `${p.key}-${ns ? (b[1] > a[1] ? 'S' : 'N') : b[0] > a[0] ? 'E' : 'W'}`); }
const holds = (c, n) => c.parts.find(p => p.ways.some(w => w.nodes.includes(n))) ?? c.parts[0];
for (const c of chosen) for (const p of c.parts) if (!p.key) {
  const tags = p.ways.map(w => w.tags).find(t => t.destination || t['destination:ref']) ?? {}, f = c.from && holds(c.from, c.fromNode), t = c.to && holds(c.to, c.toNode);
  p.dest = list(tags.destination).slice(0, 3); p.refs = list(tags['destination:ref']).slice(0, 3); p.exit = junction.get(p.ways[0].nodes[0]) || undefined; p.first = f; p.last = t;
}
for (const c of chosen) for (const p of c.parts) if (!p.key) { const i = c.parts.indexOf(p), f = p.first?.key || c.parts[i - 1]?.key, what = p.exit ? `exit ${p.exit}` : p.refs[0] ?? p.dest[0] ?? 'slip'; p.id = unique(`${f || 'in'}>${what}`.replace(/-[NSEW]>/, '>')); }
const out = chosen.map(c => {
  const points = []; let lanes = 2; c.parts.forEach(p => { p.at = points.length; for (const w of p.ways) { lanes = Number(w.tags.lanes) || lanes; w.pts.forEach((q, i) => { if (i === w.pts.length - 1 && w !== c.ways.at(-1)) return; points.push([...q, Math.min(7, lanes), level(w.tags), turnOf(w.tags['turn:lanes'])]); }); } });
  const link = (o, n) => o && chosen.includes(o) ? { strip: holds(o, n).id } : null;
  return { parts: c.parts.map(p => ({ id: p.id, road: p.key ? p.key.split('-')[0] : '', at: p.at, ...(p.key ? {} : { exit: p.exit, dest: p.dest, refs: p.refs }) })), from: link(c.from, c.fromNode), to: link(c.to, c.toNode), points };
});
const file = { version: 2, source: { dataset: 'OpenStreetMap', provider: 'OpenStreetMap contributors', timestamp: raw.osm3s.timestamp_osm_base, licence: 'Open Database Licence 1.0', licenceUrl: 'https://opendatacommons.org/licenses/odbl/1-0/', attributionUrl: 'https://www.openstreetmap.org/copyright' }, turns, gantries: gantry, chains: out };
writeFileSync(at('../data/roads/island.json'), JSON.stringify(file).replaceAll('{"parts"', '\n{"parts"') + '\n');
const len = c => { let d = 0; for (let i = 1; i < c.points.length; i++) d += Math.hypot(c.points[i][0] - c.points[i - 1][0], c.points[i][1] - c.points[i - 1][1]); return d / 1000; };
console.log(`${out.length} chains, ${out.reduce((s, c) => s + len(c), 0).toFixed(0)} km; left out ${chains.length - out.length} pieces that only serve streets`);
for (const c of out) if (c.parts.some(p => p.road)) console.log(c.parts.map(p => p.id).join(' + '), `${len(c).toFixed(1)} km`, 'from', c.from?.strip ?? '-', 'to', c.to?.strip ?? '-');
const slips = out.filter(c => !c.parts.some(p => p.road)); if (process.argv.includes('--ends')) for (const c of chosen) { const a = c.parts[0].id; if (/^(LBR|in>CTE|in>slip 47|CTE>)/.test(a) || c.ways.some(w => w.nodes.some(n => through.has(n)))) console.log(a, c.ways.map(w => w.id).join(','), 'from', c.from && holds(c.from, c.fromNode).id, 'to', c.to && holds(c.to, c.toNode).id, c.ways[0].pts[0], c.ways.at(-1).pts.at(-1)); }
console.log(slips.length, 'slip chains:', slips.filter(c => c.from && c.to).length, 'through,', slips.filter(c => c.from && !c.to).length, 'exits to streets,', slips.filter(c => !c.from && c.to).length, 'entries from streets,', slips.filter(c => !c.from && !c.to).length, 'loose');

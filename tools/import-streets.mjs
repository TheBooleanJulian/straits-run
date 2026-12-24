// Turns data/source/osm-streets.json into data/roads/streets.json: the streets around every slip road, as lines with their nodes, so that
// tools/streets.ts can lead an exit along them to the way back up. Node standard library only. Usage: npm run import:streets
//   data/source/osm-streets.json  from tools/osm-streets-query.txt (npm run fetch:osm)
//   data/source/osm-lanes.json    from tools/osm-lanes-query.txt: small streets at two exits
//   data/source/osm-island.json   for the slip roads that only serve streets, which island.json leaves out
import { readFileSync, writeFileSync } from 'node:fs';
import { svy21 } from './svy21.mjs';

const at = p => new URL(p, import.meta.url), read = p => JSON.parse(readFileSync(at(p), 'utf8'));
const { origin } = read('./roads.config.json'), raw = read('../data/source/osm-streets.json'), lanes = read('../data/source/osm-lanes.json').elements.filter(w => !/^(driveway|parking_aisle|drive-through|emergency_access)$/.test(w.tags?.service ?? '')), island = read('../data/source/osm-island.json'), { chains } = read('../data/roads/island.json');
// The same rounding as import-island.mjs, so that a node has the same place in both files.
const round = v => Math.round(v * 100) / 100, xz = g => { const [e, n] = svy21(g.lat, g.lon); return [round(e - origin.e), round(origin.n - n)]; };
const level = t => t.tunnel === 'yes' ? Math.min(-1, Number(t.layer) || -1) : t.bridge && t.bridge !== 'no' ? Math.max(1, Number(t.layer) || 1) : 0;
// Stretches the road network already has: slip roads, Lornie Highway and Braddell Road.
const have = new Set(); for (const c of chains) for (let i = 1; i < c.points.length; i++) have.add(`${c.points[i - 1][0]},${c.points[i - 1][1]}>${c.points[i][0]},${c.points[i][1]}`);
const nodes = [], number = new Map(), node = p => { const k = `${p[0]},${p[1]}`; let i = number.get(k); if (i === undefined) { i = nodes.length; number.set(k, i); nodes.push(p); } return i; };
const names = [], nameOf = t => { const n = t.name ?? ''; let i = names.indexOf(n); if (i < 0) i = names.push(n) - 1; return i; }, ways = [], seen = new Set();
for (const w of [...raw.elements, ...lanes, ...island.elements.filter(e => e.type === 'way' && e.tags.highway === 'motorway_link')]) {
  if (w.type !== 'way' || !w.geometry || seen.has(w.id) || /^(private|no)$/.test(w.tags.access ?? '')) continue; seen.add(w.id);
  let pts = w.geometry.map(xz); const one = w.tags.oneway === '-1' ? (pts.reverse(), 1) : w.tags.oneway === 'yes' || w.tags.junction === 'roundabout' || w.tags.highway === 'motorway_link' ? 1 : 0;
  // Cut out what the network has already.
  for (let i = 1, from = 0; i <= pts.length; i++) { const stop = i === pts.length || have.has(`${pts[i - 1]}>${pts[i]}`); if (!stop) continue; if (i - from > 1) ways.push([nameOf(w.tags), one, level(w.tags), ...pts.slice(from, i).map(node)]); from = i; }
}
writeFileSync(at('../data/roads/streets.json'), `{"source":"OpenStreetMap contributors, Open Database Licence 1.0","timestamp":${JSON.stringify(raw.osm3s.timestamp_osm_base)},\n"about":"ways: name, one-way (1) or both (0), level, then node numbers",\n"names":${JSON.stringify(names)},\n"nodes":${JSON.stringify(nodes)},\n"ways":${JSON.stringify(ways)}}\n`);
console.log(`${ways.length} streets, ${nodes.length} nodes, ${names.length} names`);

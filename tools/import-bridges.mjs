// Turns data/source/osm-bridges.json (from tools/osm-bridges-query.txt, fetched by npm run fetch:osm) into public/roads/bridges.json:
// the footbridges, road bridges and rail viaducts that cross the expressways, as plan lines in the game's metres. The game works out
// where each crosses an expressway and how high it stands (src/game/bridges.ts). Node standard library only. Usage: npm run import:bridges
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { svy21 } from './svy21.mjs';

const at = p => new URL(p, import.meta.url), file = at('../data/source/osm-bridges.json');
if (!existsSync(file)) { console.error('data/source/osm-bridges.json is missing: run npm run fetch:osm first.'); process.exit(1); }
const { origin } = JSON.parse(readFileSync(at('./roads.config.json'), 'utf8')), raw = JSON.parse(readFileSync(file, 'utf8'));
const round = v => Math.round(v * 10) / 10, xz = g => { const [e, n] = svy21(g.lat, g.lon); return [round(e - origin.e), round(origin.n - n)]; };
const kindOf = t => t.railway ? 'rail' : /^(footway|path|pedestrian|steps|cycleway)$/.test(t.highway ?? '') || t.man_made === 'bridge' ? 'foot' : 'road';
const widthOf = (t, kind) => Number.parseFloat(t.width) || (kind === 'foot' ? 2.8 : kind === 'rail' ? 9 : Math.max(7, (Number(t.lanes) || 2) * 3.4 + 2));
const out = [];
for (const w of raw.elements) {
  if (w.type !== 'way' || !w.geometry || w.geometry.length < 2) continue; const kind = kindOf(w.tags ?? {});
  out.push({ id: w.id, kind, w: round(widthOf(w.tags ?? {}, kind)), name: w.tags?.name ?? '', pts: w.geometry.map(xz) });
}
writeFileSync(at('../public/roads/bridges.json'), JSON.stringify({ source: 'OpenStreetMap contributors, ODbL', bridges: out }));
const n = k => out.filter(b => b.kind === k).length; console.log(`public/roads/bridges.json: ${out.length} bridges (${n('foot')} foot, ${n('road')} road, ${n('rail')} rail)`);

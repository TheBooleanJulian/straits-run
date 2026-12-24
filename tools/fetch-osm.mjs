// Downloads the OpenStreetMap extracts the road build needs into data/source/, one Overpass query at a time. Node 18 or newer, no packages.
// Usage: npm run fetch:osm   (then npm run import:island and npm run build:network)
// osm-streets.json is new: the streets within 350 m of every slip road, so exits can lead to real junctions where you can U-turn.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const at = p => new URL(p, import.meta.url), API = 'https://overpass-api.de/api/interpreter';
const jobs = [['osm-island-query.txt', 'osm-island.json'], ['osm-junctions-query.txt', 'osm-junctions.json'], ['osm-inner-query.txt', 'osm-inner.json'], ['osm-streets-query.txt', 'osm-streets.json']];
mkdirSync(at('../data/source/'), { recursive: true });
for (const [query, file] of jobs) {
  process.stdout.write(`${file}: asking Overpass… `);
  const r = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'straits-run road build' }, body: 'data=' + encodeURIComponent(readFileSync(at(query), 'utf8')) });
  if (!r.ok) throw new Error(`${file}: Overpass answered ${r.status}. Wait a minute and run it again.`);
  const text = await r.text(), n = JSON.parse(text).elements.length; writeFileSync(at(`../data/source/${file}`), text);
  console.log(`${n} elements, ${(text.length / 1048576).toFixed(1)} MB`);
  await new Promise(done => setTimeout(done, 5000)); // Overpass asks for a pause between queries
}
console.log('Done. The files are in data/source/.');

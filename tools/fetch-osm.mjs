// Downloads the OpenStreetMap extracts the road build needs into data/source/, one Overpass query at a time. Node 18 or newer, no packages.
// Usage: npm run fetch:osm   (then npm run import:island and npm run build:network)
// osm-streets.json: the streets within 900 m of every slip road (the first place to turn is often that far), so exits can lead to real junctions where you can U-turn.
// osm-lanes.json: the small streets at two exits that lead to nothing bigger (CTE 7B and the East Coast Park slip road).
// osm-bridges.json: footbridges, road and rail bridges that cross the expressways.
// Overpass servers get busy. Each query tries the main server and two public mirrors, a few times with pauses, and a file already
// downloaded is kept, so running it again picks up where it stopped.
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';

const at = p => new URL(p, import.meta.url);
const SERVERS = ['https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter'];
const jobs = [['osm-island-query.txt', 'osm-island.json'], ['osm-junctions-query.txt', 'osm-junctions.json'], ['osm-inner-query.txt', 'osm-inner.json'], ['osm-streets-query.txt', 'osm-streets.json'], ['osm-lanes-query.txt', 'osm-lanes.json'], ['osm-bridges-query.txt', 'osm-bridges.json']];
const pause = s => new Promise(done => setTimeout(done, s * 1000));
mkdirSync(at('../data/source/'), { recursive: true });

async function ask(query, file) {
  for (let round = 0; round < 3; round++) for (const api of SERVERS) {
    process.stdout.write(`${file}: asking ${new URL(api).host}… `);
    try {
      const r = await fetch(api, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'straits-run road build' }, body: 'data=' + encodeURIComponent(readFileSync(at(query), 'utf8')), signal: AbortSignal.timeout(360_000) });
      if (!r.ok) { console.log(`busy (${r.status})`); await pause(10); continue; }
      const text = await r.text(), n = JSON.parse(text).elements?.length ?? 0;
      if (!n) { console.log('came back empty'); await pause(10); continue; }
      return [text, n];
    } catch (e) { console.log(`no answer (${e.message})`); await pause(10); }
    if (round) await pause(20);
  }
  throw new Error(`${file}: no Overpass server answered. Wait a few minutes and run it again; files already downloaded are kept.`);
}

for (const [query, file] of jobs) {
  const out = at(`../data/source/${file}`);
  if (existsSync(out) && statSync(out).size > 1000) { console.log(`${file}: already downloaded, kept`); continue; }
  const [text, n] = await ask(query, file); writeFileSync(out, text);
  console.log(`${n} elements, ${(text.length / 1048576).toFixed(1)} MB`);
  await pause(5); // Overpass asks for a pause between queries
}
console.log('Done. The files are in data/source/. Send all six.');

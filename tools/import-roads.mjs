// Turns LTA's Road Section Line shapefile into data/roads/network.json. Node standard library only.
// Usage: npm run import:roads   (expects the zip named in roads.config.json inside data/source/)
import { readFileSync, writeFileSync } from 'node:fs';
import { inflateRawSync } from 'node:zlib';
import { createHash } from 'node:crypto';

const at = p => new URL(p, import.meta.url);
const config = JSON.parse(readFileSync(at('./roads.config.json'), 'utf8'));
const zip = readFileSync(at(`../data/source/${config.source.file}`));
const sha = createHash('sha256').update(zip).digest('hex');
if (config.source.sha256 && sha !== config.source.sha256) throw new Error(`Source file changed: sha256 is ${sha}`);

function unzip(buf) {
  let end = buf.length - 22;
  while (end >= 0 && buf.readUInt32LE(end) !== 0x06054b50) end--;
  if (end < 0) throw new Error('Not a zip file');
  const files = new Map();
  let p = buf.readUInt32LE(end + 16);
  for (let i = buf.readUInt16LE(end + 10); i > 0; i--) {
    const method = buf.readUInt16LE(p + 10), size = buf.readUInt32LE(p + 20), local = buf.readUInt32LE(p + 42);
    const n = buf.readUInt16LE(p + 28), skip = buf.readUInt16LE(p + 30) + buf.readUInt16LE(p + 32);
    const start = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28);
    const raw = buf.subarray(start, start + size);
    files.set(buf.toString('utf8', p + 46, p + 46 + n).split('.').pop().toLowerCase(),
      () => method === 0 ? raw : method === 8 ? inflateRawSync(raw) : (() => { throw new Error(`zip method ${method}`); })());
    p += 46 + n + skip;
  }
  return files;
}

const files = unzip(zip);
const prj = files.get('prj')().toString('utf8');
if (!/PROJCS\["SVY21"/.test(prj) || !/UNIT\["Meter",1/i.test(prj)) throw new Error(`Unexpected projection: ${prj}`);

function readDbf(b) {
  const count = b.readUInt32LE(4), head = b.readUInt16LE(8), rec = b.readUInt16LE(10), fields = [];
  for (let o = 32; b[o] !== 13; o += 32) fields.push([b.toString('latin1', o, o + 11).split('\0')[0], b[o + 16]]);
  return Array.from({ length: count }, (_, i) => {
    let p = head + i * rec + 1; const row = {};
    for (const [name, w] of fields) { row[name] = b.toString('utf8', p, p + w).trim(); p += w; }
    return row;
  });
}
function readLines(b) {
  const out = [];
  for (let o = 100; o < b.length;) {
    const len = b.readInt32BE(o + 4) * 2, c = b.subarray(o + 8, o + 8 + len); o += 8 + len;
    if (c.readInt32LE(0) !== 3) { out.push([]); continue; }
    const parts = c.readInt32LE(36), total = c.readInt32LE(40), base = 44 + 4 * parts, lines = [];
    for (let k = 0; k < parts; k++) {
      const from = c.readInt32LE(44 + 4 * k), to = k + 1 < parts ? c.readInt32LE(48 + 4 * k) : total, line = [];
      for (let i = from; i < to; i++) line.push([c.readDoubleLE(base + 16 * i), c.readDoubleLE(base + 16 * i + 8)]);
      lines.push(line);
    }
    out.push(lines);
  }
  return out;
}

const rows = readDbf(files.get('dbf')()), shapes = readLines(files.get('shp')());
if (rows.length !== shapes.length) throw new Error('Attribute and geometry counts differ');
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const round = v => Math.round(v * 100) / 100;
const JOIN = 5; // metres: parts of one road whose ends are this close are the same place

const roads = config.roads.map(road => {
  let pieces = [];
  rows.forEach((row, i) => {
    if (row.RD_CD === road.code) shapes[i].forEach((points, part) => pieces.push({ source: `${i}.${part}`, points }));
  });
  if (!pieces.length) throw new Error(`No sections found for ${road.code}`);
  // Start from the loose end nearest the requested side, then walk the chain.
  const ends = pieces.flatMap(p => [p.points[0], p.points.at(-1)]);
  const loose = ends.filter((e, i) => !ends.some((o, j) => i !== j && dist(e, o) < JOIN));
  if (loose.length !== 2) throw new Error(`${road.id}: expected one continuous line, found ${loose.length} loose ends`);
  loose.sort(road.start === 'west' ? (a, b) => a[0] - b[0] : (a, b) => b[1] - a[1]);
  let here = loose[0]; const line = [], sources = []; let worstGap = 0;
  while (pieces.length) {
    const next = pieces.map(p => ({ p, head: dist(p.points[0], here), tail: dist(p.points.at(-1), here) }))
      .sort((a, b) => Math.min(a.head, a.tail) - Math.min(b.head, b.tail))[0];
    const gap = Math.min(next.head, next.tail);
    if (gap > JOIN) throw new Error(`${road.id}: ${round(gap)} m gap in the line`);
    worstGap = Math.max(worstGap, gap);
    const pts = next.head <= next.tail ? next.p.points : [...next.p.points].reverse();
    for (const q of pts) if (!line.length || dist(q, line.at(-1)) > 0.5) line.push(q);
    sources.push(next.p.source); here = pts.at(-1); pieces = pieces.filter(p => p !== next.p);
  }
  let length = 0; for (let i = 1; i < line.length; i++) length += dist(line[i], line[i - 1]);
  console.log(`${road.id}: ${sources.length} sections, ${line.length} points, ${(length / 1000).toFixed(2)} km, worst join ${round(worstGap)} m`);
  // Game space: x = east, z = south, metres from the origin. Heights are not in the source.
  return { id: road.id, name: road.name, code: road.code, sources, length: round(length),
    line: line.map(([e, n]) => [round(e - config.origin.e), round(config.origin.n - n)]) };
});

const out = { version: 1, crs: 'SVY21 (EPSG:3414)', origin: config.origin, source: { ...config.source, sha256: sha }, roads };
writeFileSync(at('../data/roads/network.json'), JSON.stringify(out) + '\n');

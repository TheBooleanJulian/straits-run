// The Straits Run stretch, built from OpenStreetMap: real carriageways, lane counts, slip roads, bridges and tunnel.
// Heights, sign wording, lamps and the turnarounds at the ends are ours. LTA's centrelines are used in the tests as a second source.
import type { XZ } from '../roads/line.ts';
import { buildTurnaround } from '../roads/ramp.ts';
import { between, carriageway, slipRoads, type RawPoint } from '../roads/real.ts';
import { frameAt, LAMP_EVERY, StripIndex, type Strip } from '../roads/strip.ts';

export interface NetworkFile {
  version: number;
  source: { dataset: string; provider: string; timestamp: string; licence: string; licenceUrl: string; attributionUrl: string };
  mains: { id: string; road: string; points: RawPoint[] }[];
  ramps: { id: string; from: string; to: string; points: RawPoint[] }[];
}
export interface Network { strips: Strip[]; index: StripIndex; centre: Record<string, XZ[]>; names: Record<string, string>; signs: Sign[] }
/** An overhead direction sign. Exits are where the real ones are; wording is simplified. */
export interface Sign { strip: Strip; s: number; exit: [string, string]; ahead: [string, string]; now: boolean }

/** Where the playable stretch stops: near the SLE, near Loyang, and inside the KPE tunnel. */
const WEST: XZ = [-6800, -1620], EAST: XZ = [4900, 2950], SOUTH: XZ = [-2230, 3850];

export function buildNetwork(file: NetworkFile): Network {
  if (file.version !== 1) throw new Error(`Unsupported road data version ${file.version}`);
  const raw = (id: string) => { const m = file.mains.find(r => r.id === id); if (!m) throw new Error(`Road data has no ${id}`); return m.points; };
  const eb = carriageway('TPE-E', 'TPE', between(raw('TPE-E'), WEST, EAST)), wb = carriageway('TPE-W', 'TPE', between(raw('TPE-W'), EAST, WEST));
  const sb = carriageway('KPE-S', 'KPE', between(raw('KPE-S'), null, SOUTH)), nb = carriageway('KPE-N', 'KPE', between(raw('KPE-N'), SOUTH, null));
  const mains: Record<string, Strip> = { 'TPE-E': eb, 'TPE-W': wb, 'KPE-S': sb, 'KPE-N': nb };
  const ramps = slipRoads(file.ramps.map(r => ({ id: r.id.replace(/^KPE-N>/, 'KPE>').replace(/>KPE-S$/, '>KPE'), road: mains[r.to].road, from: mains[r.from], to: mains[r.to], raw: r.points })));
  const loops = [buildTurnaround('TPE-turn-east', 'TPE', eb, wb), buildTurnaround('TPE-turn-west', 'TPE', wb, eb), buildTurnaround('KPE-turn-south', 'KPE', sb, nb)];
  if (sb.tunnel && nb.tunnel) loops[2].tunnel = [0, loops[2].n - 1];

  // Shared lamps stand in the median, so both sides use the first side's spacing.
  const centre: Record<string, XZ[]> = {};
  for (const [road, a, b] of [['TPE', eb, wb], ['KPE', sb, nb]] as [string, Strip, Strip][]) {
    const ia = new StripIndex([a]), ib = new StripIndex([b]); a.lamps = { side: 1, posts: true, phase: Float64Array.from({ length: a.n }, (_, i) => i / LAMP_EVERY) };
    b.lamps = { side: 1, posts: false, phase: Float64Array.from({ length: b.n }, (_, i) => { const h = ia.at(b.x[i], b.z[i], 40)[0]; return h ? (h.i + (h.s - a.s[h.i]) / (a.s[h.i + 1] - a.s[h.i] || 1)) / LAMP_EVERY : i / LAMP_EVERY; }) };
    centre[road] = Array.from({ length: a.n }, (_, i): XZ => { const h = ib.at(a.x[i], a.z[i], 40)[0]; if (!h) return [a.x[i], a.z[i]]; const f = frameAt(b, h.s), gap = Math.hypot(f.x - a.x[i], f.z - a.z[i]), k = (a.half[i] + (gap - f.half)) / 2; return [a.x[i] - a.tz[i] * k, a.z[i] + a.tx[i] * k]; }); // the middle of the median
  }
  for (const r of [...ramps, ...loops]) r.lamps = { side: -1, posts: true, phase: Float64Array.from({ length: r.n }, (_, i) => i / LAMP_EVERY) };

  const strips = [eb, wb, sb, nb, ...ramps, ...loops], index = new StripIndex(strips);
  /** Where a slip road has slid far enough out to be an exit. */
  const leaves = (id: string, from: Strip) => { const r = ramps.find(q => q.id === id)!, ix = new StripIndex([from]); for (let i = 0; i < r.n; i++) { const h = ix.at(r.x[i], r.z[i], 20)[0]; if (!h) return from.s[from.n - 1]; if (Math.abs(h.lateral) > frameAt(from, h.s).half) return h.s; } return from.s[from.n - 1]; };
  const exits: [Strip, string, [string, string], [string, string]][] = [[eb, 'TPE-E>KPE', ['KPE', 'City'], ['TPE', 'Changi']], [wb, 'TPE-W>KPE', ['KPE', 'City'], ['TPE', 'Seletar']], [nb, 'KPE>TPE-W', ['TPE', 'Seletar'], ['TPE', 'Changi']]];
  const signs = exits.flatMap(([strip, id, exit, ahead]) => { const s = leaves(id, strip); return [{ strip, s: s - 480, exit, ahead, now: false }, { strip, s: s - 40, exit, ahead, now: true }]; });
  return { strips, index, centre, names: { TPE: 'Tampines Expressway', KPE: 'Kallang-Paya Lebar Expressway' }, signs };
}

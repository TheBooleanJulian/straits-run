// The Straits Run stretch, built from OpenStreetMap: real carriageways, lane counts, slip roads, bridges and tunnel.
// Heights, sign wording, lamps and the turnarounds at the ends are ours. LTA's centrelines are used in the tests as a second source.
import type { XZ } from '../roads/line.ts';
import { buildTurnaround } from '../roads/ramp.ts';
import { between, carriageway, partOpposites, slipRoads, type RawPoint } from '../roads/real.ts';
import { frameAt, LAMP_EVERY, StripIndex, type Strip } from '../roads/strip.ts';

export interface NetworkFile {
  version: number;
  source: { dataset: string; provider: string; timestamp: string; licence: string; licenceUrl: string; attributionUrl: string };
  mains: { id: string; road: string; points: RawPoint[] }[];
  ramps: { id: string; from: string; to: string; name?: string[]; points: RawPoint[] }[];
}
export interface Network { strips: Strip[]; index: StripIndex; centre: Record<string, XZ[]>; names: Record<string, string>; labels: Record<string, string>; signs: Sign[]; exits: { x: number; z: number; name: string }[] }
/** An overhead direction sign. Exits are where the real ones are; wording is simplified. */
export interface Sign { strip: Strip; s: number; exit: [string, string]; ahead: [string, string]; now: boolean }

/** Where the playable stretch stops: near the SLE, near Loyang, and inside the KPE tunnel. */
const WEST: XZ = [-6800, -1620], EAST: XZ = [4900, 2950], SOUTH: XZ = [-2230, 3850];

export function buildNetwork(file: NetworkFile): Network {
  if (file.version !== 1) throw new Error(`Unsupported road data version ${file.version}`);
  const raw = (id: string) => { const m = file.mains.find(r => r.id === id); if (!m) throw new Error(`Road data has no ${id}`); return m.points; };
  const eb = carriageway('TPE-E', 'TPE', between(raw('TPE-E'), WEST, EAST)), wb = carriageway('TPE-W', 'TPE', between(raw('TPE-W'), EAST, WEST));
  const sb = carriageway('KPE-S', 'KPE', between(raw('KPE-S'), null, SOUTH)), nb = carriageway('KPE-N', 'KPE', between(raw('KPE-N'), SOUTH, null));
  partOpposites([eb, wb]); partOpposites([sb, nb]);
  const mains: Record<string, Strip> = { 'TPE-E': eb, 'TPE-W': wb, 'KPE-S': sb, 'KPE-N': nb };
  // Expressway to expressway first, then each other exit in the order it was traced, since some join earlier ones.
  const built: Record<string, Strip> = { ...mains }, ix = new StripIndex(Object.values(mains)), labels: Record<string, string> = {}, inside = (r: NetworkFile['ramps'][0]) => built[r.from] && built[r.to] && [[r.from, r.points[0]], [r.to, r.points[r.points.length - 1]]].every(([id, p]) => !mains[id as string] || ix.at((p as RawPoint)[0], (p as RawPoint)[1], 6).some(h => h.strip === mains[id as string] && h.s > 150 && h.s < h.strip.s[h.strip.n - 1] - 150) || !(r.name));
  const slip = (r: NetworkFile['ramps'][0], id: string) => ({ id, road: built[r.to].road, from: built[r.from], to: built[r.to], raw: r.points, climb: r.id === 'TPE-E>Tampines Avenue 12' ? 0.08 : undefined });
  const ramps = slipRoads(file.ramps.filter(r => !r.name).map(r => slip(r, r.id.replace(/^KPE-N>/, 'KPE>').replace(/>KPE-S$/, '>KPE')))), taken: [string, string, Strip][] = [];
  for (const r of file.ramps) if (r.name && inside(r)) { const [st] = slipRoads([slip(r, r.id)], ramps); ramps.push(st); built[r.id] = st; labels[r.id] = r.name.length ? `Towards ${r.name.join(', ')}` : 'Slip road'; if (mains[r.from] && r.name.length) taken.push([r.id, r.from, st]); }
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
  const towards: Record<string, [string, string]> = { 'TPE-E': ['TPE', 'Changi'], 'TPE-W': ['TPE', 'Seletar'], 'KPE-S': ['KPE', 'City'], 'KPE-N': ['KPE', 'TPE'] };
  for (const [id, from] of taken) { const n = file.ramps.find(r => r.id === id)!.name!; exits.push([mains[from], id, [n[0], n[1] ?? ''], towards[from]]); }
  const signs = exits.flatMap(([strip, id, exit, ahead]) => { const s = leaves(id, strip); return [{ strip, s: s - 480, exit, ahead, now: false }, { strip, s: s - 40, exit, ahead, now: true }]; }).filter((a, i, all) => !all.slice(0, i).some(b => b.strip === a.strip && Math.abs(b.s - a.s) < 90) && a.s > 60);
  const where = exits.map(([strip, id, exit]) => { const f = frameAt(strip, leaves(id, strip)); return { x: f.x, z: f.z, name: exit[0].length > 3 ? exit[0] : `${exit[0]} (${exit[1]})` }; });
  return { strips, index, centre, labels, exits: where.filter((e, i) => !where.slice(0, i).some(o => o.name === e.name && Math.hypot(o.x - e.x, o.z - e.z) < 1500)), names: { TPE: 'Tampines Expressway', KPE: 'Kallang-Paya Lebar Expressway' }, signs };
}

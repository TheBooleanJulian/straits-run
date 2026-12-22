// The Straits Run test stretch. Centrelines are LTA data. Lanes, widths, ramps and heights here are authored for play:
// they are NOT in the LTA dataset and are not claimed to match the real roads.
import { resample, smooth, type XZ } from '../roads/line.ts';
import { buildRamp, buildTurnaround } from '../roads/ramp.ts';
import { offsetStrip, StripIndex, widthFor, type Strip } from '../roads/strip.ts';

export interface NetworkFile {
  version: number;
  source: { dataset: string; provider: string; accessed: string; licence: string; licenceUrl: string };
  roads: { id: string; name: string; length: number; line: number[][] }[];
}
export interface Network { strips: Strip[]; index: StripIndex; centre: Record<string, XZ[]>; names: Record<string, string>; signs: Sign[] }
/** An overhead direction sign. Wording and positions are ours, not copied from real signs. */
export interface Sign { strip: Strip; s: number; exit: [string, string]; ahead: [string, string]; now: boolean }

const BASE = 1.2, LANES = 3, MEDIAN = 3, KPE_START = 380, KPE_END = 3380, TUNNEL = [2500, 3180];

export function buildNetwork(file: NetworkFile): Network {
  if (file.version !== 1) throw new Error(`Unsupported road data version ${file.version}`);
  const centre: Record<string, XZ[]> = {}, names: Record<string, string> = {};
  for (const r of file.roads) { centre[r.id] = smooth(resample(r.line as XZ[], 4), 7); names[r.id] = r.name; }
  if (!centre.TPE || !centre.KPE) throw new Error('Road data must contain the TPE and KPE');

  const side = MEDIAN / 2 + widthFor(LANES) / 2;
  centre.KPE = centre.KPE.slice(0, Math.round(KPE_END / 4)); // the data jogs sharply after this
  const kpe = centre.KPE.slice(Math.round(KPE_START / 4));
  // Lines run TPE west to east and KPE north to south. Traffic keeps left.
  const eb = offsetStrip('TPE-E', 'TPE', centre.TPE, -side, LANES, BASE, false);
  const wb = offsetStrip('TPE-W', 'TPE', centre.TPE, side, LANES, BASE, true);
  const sb = offsetStrip('KPE-S', 'KPE', kpe, -side, LANES, BASE, false);
  const nb = offsetStrip('KPE-N', 'KPE', kpe, side, LANES, BASE, true);

  // The southbound side starts high, where the flyover from the TPE lands, and comes down over 260 m.
  for (let i = 0; i < sb.n; i++) { const t = Math.min(1, sb.s[i] / 260); sb.y[i] = BASE + 7 * (1 - t * t * (3 - 2 * t)); }
  const total = sb.s[sb.n - 1], inTunnel = (from: number, to: number, st: Strip): [number, number] =>
    [st.s.findIndex(s => s >= from), st.s.findIndex(s => s >= to)];
  sb.tunnel = inTunnel(TUNNEL[0] - KPE_START, TUNNEL[1] - KPE_START, sb);
  nb.tunnel = inTunnel(total - (TUNNEL[1] - KPE_START), total - (TUNNEL[0] - KPE_START), nb);

  // The origin is where the KPE meets the TPE.
  const nearest = (st: Strip) => { let b = 0; for (let i = 1; i < st.n; i++) if (Math.hypot(st.x[i], st.z[i]) < Math.hypot(st.x[b], st.z[b])) b = i; return st.s[b]; };
  const je = nearest(eb), jw = nearest(wb);
  const ramps = [
    buildRamp({ id: 'TPE-E>KPE', road: 'KPE', lanes: 2, from: { strip: eb, at: je - 960, how: 'left', lift: 7 }, to: { strip: sb, how: 'end' } }),
    buildRamp({ id: 'KPE>TPE-E', road: 'TPE', lanes: 2, from: { strip: nb, how: 'end' }, to: { strip: eb, at: je + 1150, how: 'left', lift: 7 }, heights: [[0.15, 1.2], [0.5, 8.2]] }),
    buildRamp({ id: 'TPE-W>KPE', road: 'KPE', lanes: 2, from: { strip: wb, at: jw - 800, how: 'left' }, to: { strip: sb, at: 560, how: 'left' } }),
    buildRamp({ id: 'KPE>TPE-W', road: 'TPE', lanes: 2, from: { strip: nb, at: nb.s[nb.n - 1] - 420, how: 'left' }, to: { strip: wb, at: jw + 760, how: 'left' } }),
  ];
  const loops = [buildTurnaround('TPE-turn-east', 'TPE', eb, wb), buildTurnaround('TPE-turn-west', 'TPE', wb, eb), buildTurnaround('KPE-turn-south', 'KPE', sb, nb)];
  eb.lamps = sb.lamps = { side: 1, flip: false }; wb.lamps = nb.lamps = { side: 1, flip: true };
  for (const r of [...ramps, ...loops]) r.lamps = { side: -1, flip: false };
  const exits: [Strip, number, [string, string], [string, string]][] = [
    [eb, je - 960, ['KPE', 'City'], ['TPE', 'Changi']], [wb, jw - 800, ['KPE', 'City'], ['TPE', 'Seletar']], [nb, nb.s[nb.n - 1] - 420, ['TPE', 'Seletar'], ['TPE', 'Changi']]];
  const signs = exits.flatMap(([strip, s, exit, ahead]) => [{ strip, s: s - 480, exit, ahead, now: false }, { strip, s: s - 40, exit, ahead, now: true }]);
  const strips = [eb, wb, sb, nb, ...ramps, ...loops];
  return { strips, index: new StripIndex(strips), centre, names, signs };
}

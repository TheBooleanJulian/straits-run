// The Singapore expressway network as the game uses it. tools/build-network.ts makes the file from OpenStreetMap.
import { frameAt, makeStrip, StripIndex, type Strip } from '../roads/strip.ts';
import { unpack, type Exit, type Part, type Source } from './netfile.ts';

export interface Turnoff extends Omit<Exit, 'strip' | 'to'> { strip: Strip; to: Strip }
export interface Network { strips: Strip[]; index: StripIndex; /** The expressways and the streets round the player, once there are any. */ all?: StripIndex; source: Source; shift: [number, number]; exits: Turnoff[]; gantries: [number, number][] }

export const NAMES: Record<string, string> = {
  PIE: 'Pan-Island Expressway', AYE: 'Ayer Rajah Expressway', CTE: 'Central Expressway', ECP: 'East Coast Parkway', BKE: 'Bukit Timah Expressway', SLE: 'Seletar Expressway',
  KJE: 'Kranji Expressway', KPE: 'Kallang-Paya Lebar Expressway', MCE: 'Marina Coastal Expressway', TPE: 'Tampines Expressway', LBR: 'Lornie Highway and Braddell Road',
};
const TOWARDS: Record<string, string> = {
  'PIE-E': 'Changi Airport', 'PIE-W': 'Tuas', 'AYE-E': 'the city', 'AYE-W': 'Tuas', 'CTE-N': 'Yishun', 'CTE-S': 'the city', 'ECP-E': 'Changi Airport', 'ECP-W': 'the city', 'BKE-N': 'Woodlands', 'BKE-S': 'the PIE',
  'SLE-E': 'the CTE', 'SLE-W': 'Woodlands', 'KJE-E': 'the BKE', 'KJE-W': 'Tuas', 'KPE-N': 'the TPE', 'KPE-S': 'the city', 'MCE-E': 'Changi', 'MCE-W': 'the AYE', 'TPE-E': 'Changi', 'TPE-W': 'Seletar', 'LBR-E': 'the CTE', 'LBR-W': 'the PIE',
};
const BOUND: Record<string, string> = { N: 'Northbound', S: 'Southbound', E: 'Eastbound', W: 'Westbound' };

export function buildNetwork(buffer: ArrayBuffer): Network {
  const { head, columns: c } = unpack(buffer); let at = 0;
  const strips = head.strips.map(h => {
    const a = at; at += h.n; const st = makeStrip(h.id, h.parts.find(p => p.road)?.road ?? '', h.kind, 0, Array.from({ length: h.n }, (_, i) => ({ x: c.x[a + i], y: c.y[a + i], z: c.z[a + i], half: c.half[a + i] })));
    st.flags = c.flags.slice(a, at); st.phase = c.phase.slice(a, at); st.median = c.median.slice(a, at); st.parts = h.parts; st.arrows = h.arrows; st.shut = [h.from === -1, h.to === -1]; return st;
  });
  // -2 is a street that carries on where the network stops. Traffic keeps to the expressways, so it stays off slip roads that only lead there.
  // A slip road is dead when every way on from it, straight on or by a slip road that leaves it, only reaches a street, where a barrier stops the player.
  const leaves = head.strips.map(() => [] as number[]); for (const e of head.exits) leaves[e.strip].push(e.to);
  const opens = (k: number, seen: Set<number>): boolean => { if (seen.has(k)) return false; seen.add(k); const to = head.strips[k].to; return to === -2 || (to >= 0 && opens(to, seen)) || leaves[k].some(m => opens(m, seen)); };
  const dead = head.strips.map(h => h.kind === 'ramp'); for (let again = true; again;) { again = false; head.strips.forEach((h, k) => { if (dead[k] && ((h.to >= 0 && !dead[h.to]) || leaves[k].some(m => !dead[m]))) { dead[k] = false; again = true; } }); }
  const quiet = head.strips.map((h, k) => dead[k] || !!h.quiet); dead.forEach((d, k) => { if (d && opens(k, new Set())) dead[k] = false; }); for (let again = true; again;) { again = false; head.strips.forEach((h, k) => { if (!quiet[k] && h.kind === 'ramp' && quiet[h.to] && head.strips[h.to].kind === 'ramp') quiet[k] = again = true; }); }
  strips.forEach((st, k) => { const h = head.strips[k]; st.dead = dead[k]; st.quiet = quiet[k]; st.junction = !!h.junction; if (h.from >= 0) st.from = strips[h.from]; if (h.to >= 0) st.to = strips[h.to]; });
  return { strips, index: new StripIndex(strips), source: head.source, shift: head.shift, exits: head.exits.map(e => ({ ...e, lines: e.lines.map(l => l.replace('Bradell', 'Braddell')) as typeof e.lines, /* misspelt in the map data */ strip: strips[e.strip], to: strips[e.to], closed: dead[e.to] })), gantries: head.gantries };
}
/** The file is stored compressed. */
export async function loadNetwork(url: string): Promise<Network> {
  const r = await fetch(url); if (!r.ok || !r.body) throw new Error(`The road network did not load (${r.status})`);
  return buildNetwork(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
}
export const partAt = (st: Strip, i: number): Part => { let p = st.parts[0]; for (const q of st.parts) if (q.at <= i) p = q; return p; };

/** A place by road name, such as PIE-E, and metres from where that name starts. Negative counts back from its end. */
export function find(net: Network, id: string, s: number): { strip: Strip; s: number } | null {
  let best: { strip: Strip; a: number; b: number } | undefined; /* a short slip road can carry the same name: the longest stretch is the expressway */
  for (const strip of net.strips) strip.parts.forEach((p, k) => { if (p.id !== id) return; const a = strip.s[p.at], b = strip.s[strip.parts[k + 1]?.at ?? strip.n - 1]; if (!best || b - a > best.b - best.a) best = { strip, a, b }; });
  return best ? { strip: best.strip, s: Math.max(best.a, Math.min(best.b, s < 0 ? best.b + s : best.a + s)) } : null;
}

/** What the display says about a place: road badge, name and direction. */
export function describe(net: Network, st: Strip, i: number): { code: string; name: string; heading: string } {
  if (st.street) return { code: '', name: st.street.name || (st.street.rank < 5 ? 'Unnamed road' : 'Side road'), heading: st.street.level[i] < 0 ? 'Underpass' : st.street.level[i] > 0 ? 'Flyover' : st.street.one ? 'One way' : '' };
  const p = partAt(st, i);
  if (st.kind === 'turnaround') return { code: p.road === 'LBR' ? '' : p.road, name: NAMES[p.road], heading: 'End of the map: turning back' };
  if (p.road) return { code: p.road === 'LBR' ? '' : p.road, name: NAMES[p.road], heading: `${BOUND[p.id.slice(-1)]}, towards ${TOWARDS[p.id] ?? '…'}` };
  if (st.junction && p.id.startsWith('street>')) { // street>PIE-E,PIE-W>Adam Road
    const [, leads, name] = p.id.split('>'), roads = [...new Set(leads.split(',').map(w => w.split('-')[0]))].map(r => r === 'LBR' ? 'main road' : r), one = leads.includes(',') ? undefined : TOWARDS[leads];
    return { code: '', name: name.replace(/ ?\d+$/, '') || 'Junction', heading: `Back to the ${roads.slice(0, 2).join(' and the ')}${one ? `, towards ${one}` : ''}` }; }
  if (st.junction) { const [kind, rest] = p.id.split('>'), to = rest?.split(' ')[0] ?? '', road = to.split('-')[0]; return { code: '', name: kind === 'U-turn' ? 'U-turn' : 'Junction', heading: road ? `Back onto the ${road === 'LBR' ? 'main road' : road}${TOWARDS[to] ? `, towards ${TOWARDS[to]}` : ''}` : 'Back onto the expressway' }; }
  const e = net.exits.find(o => o.to === st), next = st.parts.find(q => q.at > i && q.road)?.road ?? into(st);
  if (e) return { code: '', name: e.num ? `Exit ${e.num}` : 'Slip road', heading: `Towards ${e.lines.filter(Boolean).join(', ')}` };
  return { code: '', name: 'Slip road', heading: next ? `Joining the ${next === 'LBR' ? 'main road' : next}` : 'Leaving the expressway' };
}
/** The expressway a slip road ends up on. */
function into(st: Strip): string { for (let k = 0, q: Strip | undefined = st.to; q && k < 8; k++, q = q.to) if (q.kind !== 'ramp') { const e = q.n > 1 && st.to === q ? new StripIndex([q]).at(st.x[st.n - 1], st.z[st.n - 1], 8)[0] : undefined; return partAt(q, e?.i ?? 0).road || q.road; } return ''; }

/** Somewhere useful to put the car: past the exit, if the way ahead only reaches a closed street. */
export function wayBack(net: Network, st: Strip, s: number): { strip: Strip; s: number } {
  for (let k = 0; k < 8 && st.dead && st.kind === 'ramp'; k++) { const e = net.exits.find(o => o.to === st); if (!e) break; st = e.strip; s = Math.min(e.s + 90, st.s[st.n - 1] - 30); }
  if (st.dead && st.kind === 'ramp') { const f = frameAt(st, s); let best = Infinity, to = { strip: net.strips[0], s: 0 }; for (const q of net.strips) if (q.kind === 'carriageway') for (let i = 5; i < q.n - 40; i += 10) { const d = Math.hypot(q.x[i] - f.x, q.z[i] - f.z); if (d < best) { best = d; to = { strip: q, s: q.s[i] }; } } return to; }
  return { strip: st, s };
}

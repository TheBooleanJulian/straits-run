// City streets from the map squares as drivable ribbons: one ribbon per street, both ways on it, traffic keeping left.
import { FLAT, type Land } from '../roads/land.ts';
import { makeStrip, raise, type Sample, type Strip } from '../roads/strip.ts';
import type { Street } from './mapfile.ts';
import { FLAG } from './netfile.ts';
import { type Bay, endOf } from './parking.ts';

export const LANE_W = 3.6, EDGE = 0.6, NEAR = 18;
export const halfOf = (f: number, b: number) => (f + b) * (LANE_W / 2) + EDGE;
/** Above this a street is a bridge with parapets; below SUNK it runs in a cutting, and with the map calling it a tunnel, deeper than ROOFED, under a roof. */
export const RAISED = 2.3, SUNK = 0.7, ROOFED = -4.4;

/** Points every 9 m at most, and every 2 m near the ends, where kerbs open for the junction. */
export function streetStrip(s: Street, land: Land = FLAT, park?: Bay[]): Strip {
  const breaks = (park ?? []).flatMap(b => [b.from, endOf(b)]); // the kerb steps back at these, so there is a point at each
  const p = s.pts, d = [0]; for (let i = 1; i < p.length; i++) d.push(d[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); const all = d[d.length - 1], out: Sample[] = [], from: number[] = [];
  for (let i = 1; i < p.length; i++) { let at = d[i - 1]; const a = p[i - 1], b = p[i], len = d[i] - at; if (len < 0.02) continue;
    while (at < d[i] - 1e-6) { const t = (at - d[i - 1]) / len, left = Math.min(at, all - at), grain = left < NEAR ? 2 : 9, half = halfOf(a[3], a[4]) + (halfOf(b[3], b[4]) - halfOf(a[3], a[4])) * t; out.push({ x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t, y: a[2] + (b[2] - a[2]) * t, half }); from.push(t > 0.5 ? i : i - 1); let next = at + grain; if (at < all - NEAR && next > all - NEAR + 1) next = all - NEAR; for (const b of breaks) if (b > at + 0.05 && b < next) next = b; at = next > d[i] - 0.7 && !breaks.includes(next) ? d[i] : next; } }
  const e = p[p.length - 1]; out.push({ x: e[0], z: e[1], y: e[2], half: halfOf(e[3], e[4]) }); from.push(p.length - 1); if (out.length < 2) { out.unshift({ ...out[0], x: out[0].x - 0.1 }); from.unshift(0); }
  const st = makeStrip(`street ${s.id}`, '', 'street', Math.max(...p.map(q => q[3] + q[4])), out), info = { name: s.name, rank: s.rank, link: s.link, one: s.one, lit: s.lit, f: new Uint8Array(st.n), b: new Uint8Array(st.n), level: new Int8Array(st.n), mouths: s.mouths, inner: s.inner, cross: s.cross, park };
  from.forEach((k, i) => { info.f[i] = p[k][3]; info.b[i] = p[k][4]; info.level[i] = p[k][5]; if (p[k][5] < 0 && st.up[i] < ROOFED) st.flags[i] |= FLAG.roof; if (st.up[i] > RAISED && p[k][5] > 0) st.flags[i] |= FLAG.deck; });
  st.street = info; st.quiet = true; raise(st, land); return st;
}

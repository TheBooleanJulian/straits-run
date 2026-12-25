import { FLAG } from '../game/netfile.ts';
import { GRASS } from './land.ts';
import { lerp } from './line.ts';
import { headroom, LANE, MARGIN, SHOULDER, type Strip, type StripIndex } from './strip.ts';

export interface Mesh { pos: number[]; nor: number[]; idx: number[]; uv: number[]; extra: number[]; mark: number[] }
export interface ChunkRef { strip: Strip; from: number; to: number; x: number; z: number; radius: number }
/** Plain arrays, relative to the chunk's origin, so both the renderer and headless tests can use them. */
/** fence: the glowing screen where the drivable area ends, with uv in metres across and 0 to 1 up. */
export interface ChunkData { ref: ChunkRef; road: Mesh; solid: Mesh; glow: Mesh; /** Coloured lights: lane signals and exit signs in tunnels, with a colour per point in `extra`. */ lit: Mesh; /** Guardrails, fans and other bare metal. */ metal: Mesh; paint: Mesh; fence: Mesh; floor: { v: number[]; i: number[] }; walls: { v: number[]; i: number[] } }

const SAMPLES = 40, FENCE_H = 2.2, WALL_H = 0.95, WALL_T = 0.35, DECK = 1.2, TUNNEL_H = 5.6, BLOCK_H = 3.2;
export { TUNNEL_H };
export const FLYOVER = 3.2; // decks above this stand on piers; lower ones sit on an embankment

export function chunksOf(strips: Strip[]): ChunkRef[] {
  return strips.flatMap(strip => {
    const out: ChunkRef[] = [];
    for (let from = 0; from < strip.n - 1; from += SAMPLES) {
      const to = Math.min(strip.n - 1, from + SAMPLES), m = (from + to) >> 1, x = strip.x[m], z = strip.z[m];
      let radius = 0;
      for (let i = from; i <= to; i++) radius = Math.max(radius, Math.hypot(strip.x[i] - x, strip.z[i] - z) + strip.half[i]);
      out.push({ strip, from, to, x, z, radius });
    }
    return out;
  });
}

const mesh = (): Mesh => ({ pos: [], nor: [], idx: [], uv: [], extra: [], mark: [] });
type V = [number, number, number];

/** Adds a quad a-b-c-d, facing the side from which those corners read anticlockwise. */
function quad(m: Mesh, a: V, b: V, c: V, d: V, tone: number) {
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
  let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1;
  nx /= l; ny /= l; nz /= l;
  const k = m.pos.length / 3;
  for (const p of [a, b, c, d]) { m.pos.push(p[0], p[1], p[2]); m.nor.push(nx, ny, nz); m.extra.push(tone); }
  m.idx.push(k, k + 1, k + 2, k, k + 2, k + 3);
}

/** Metres apart, along a tunnel: jet fans, lane signals, and the exit signs with their cabinets on the left wall. */
export const FANS = 72, SIGNALS = 160, EXITS = 96;
/** A guardrail's profile, from its foot up: how far out from the road (m) and how high. Two waves, as on real W-beam rails. */
const BEAM: [number, number][] = [[0.13, 0.42], [0.05, 0.46], [0.05, 0.51], [0.14, 0.56], [0.14, 0.6], [0.05, 0.65], [0.05, 0.7], [0.13, 0.74]];
type RGB = [number, number, number];

/** wet: whether there is water at a place on the map; a bridge over it has rails to look through instead of a wall. */
export function buildChunk(ref: ChunkRef, index: StripIndex, wet?: (x: number, z: number) => boolean): ChunkData {
  const { strip: st, from, to } = ref;
  const road = mesh(), solid = mesh(), glow = mesh(), lit = mesh(), metal = mesh(), paint = mesh(), fence = mesh(), floor = { v: [] as number[], i: [] as number[] }, walls = { v: [] as number[], i: [] as number[] };
  /** Point at sample i, `right` metres right of centre and `up` metres above the surface. */
  const at = (i: number, right: number, up: number): V => { const x = st.x[i] - st.tz[i] * right, z = st.z[i] + st.tx[i] * right; return [x - ref.x, st.up[i] + st.land.at(x, z) + up, z - ref.z]; };

  for (let i = from; i <= to; i++) {
    const h = st.half[i], k = (i - from) * 2, l = at(i, -h, 0), r = at(i, h, 0);
    const a = Math.max(0, i - 1), b = Math.min(st.n - 1, i + 1), slope = (st.y[b] - st.y[a]) / (st.s[b] - st.s[a] || 1), nl = Math.hypot(slope, 1);
    for (const [p, u] of [[l, 0], [r, h * 2]] as [V, number][]) {
      road.pos.push(...p); road.nor.push((-slope * st.tx[i]) / nl, 1 / nl, (-slope * st.tz[i]) / nl);
      road.uv.push(u, st.s[i]);
      const f = st.flags[i]; road.extra.push(h * 2, 0, st.phase[i], f & FLAG.roof ? 0 : -1 /* lamps stand on the left edge, so their light falls there */); road.mark.push(f & FLAG.bareL ? 3 : f & FLAG.goreL ? 2 : f & FLAG.dashL ? 1 : 0, f & FLAG.bareR ? 3 : f & FLAG.goreR ? 2 : f & FLAG.dashR ? 1 : 0); floor.v.push(...p);
    }
    if (i < to) { const q = [k, k + 1, k + 3, k, k + 3, k + 2]; road.idx.push(...q); floor.i.push(...q); }
  }

  /** A point part of the way (u) from sample i to i + 1. */
  const along = (i: number, u: number, right: number, up: number): V => { const a = at(i, right, up), b = at(i + 1, right, up); return [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)]; };
  /** The part of the edge from i to i + 1 that needs a barrier, when only one end of it does: up to where a neighbouring road on the same level begins. */
  const reach = (i: number, j: number, side: -1 | 1, bit: number): [number, number] => {
    const a = !!(st.flags[i] & bit), b = !!(st.flags[j] & bit); if (a === b) return [0, 1];
    const open = (u: number) => { const p = along(i, u, (lerp(st.half[i], st.half[j], u) + 0.4) * side, 0), y = lerp(st.y[i], st.y[j], u); return index.at(p[0] + ref.x, p[2] + ref.z).some(o => o.strip !== st && Math.abs(o.y - y) < 0.5); };
    let lo = 0, hi = 1; for (let k = 0; k < 5; k++) { const m = (lo + hi) / 2; if (!open(m) === a) lo = m; else hi = m; } // where it changes from walled to open, or back
    return a ? [0, Math.max(0.05, (lo + hi) / 2)] : [Math.min(0.95, (lo + hi) / 2), 1];
  };
  const over = (i: number, side: number) => [5, 16].some(o => { const p = at(i, (st.half[i] + o) * side, 0); return wet!(p[0] + ref.x, p[2] + ref.z); });
  for (let i = from; i < to; i++) {
    const j = i + 1, roofed = (k: number) => k >= 0 && k < st.n - 1 && !!(st.flags[k] & FLAG.roof), tunnel = roofed(i), either = st.flags[i] | st.flags[j], high = st.up[i] > FLYOVER || (!tunnel && !!(st.flags[i] & FLAG.deck));
    for (const side of [-1, 1] as const) {
      const bit = side < 0 ? FLAG.wallL : FLAG.wallR, need = either & bit;
      // Order corners so each face looks the right way on either side of the road.
      const face = (a: V, b: V, c: V, d: V, tone: number, m = solid) => side < 0 ? quad(m, b, a, d, c, tone) : quad(m, a, b, c, d, tone);
      // On the ground a steel guardrail does; walls of concrete are for bridges, cuttings and tunnels.
      const rail = need && !tunnel && !high && Math.min(st.up[i], st.up[j]) > 0.75 && Math.max(st.up[i], st.up[j]) <= FLYOVER;
      if (rail) {
        const [u0, u1] = reach(i, j, side, bit), r0 = lerp(st.half[i], st.half[j], u0), r1 = lerp(st.half[i], st.half[j], u1), p = (u: number, r: number, out: number, up: number) => along(i, u, (r + out) * side, up);
        for (let q = 1; q < BEAM.length; q++) { const [o0, h0] = BEAM[q - 1], [o1, h1] = BEAM[q]; face(p(u1, r1, o0, h0), p(u0, r0, o0, h0), p(u0, r0, o1, h1), p(u1, r1, o1, h1), 0.86, metal); }
        const w = 0.05 / Math.max(1, st.s[j] - st.s[i]); for (const u of [u0 + 0.02, (u0 + u1) / 2]) { const r = lerp(st.half[i], st.half[j], u), a = p(u - w, r, 0.17, -0.5), b = p(u + w, r, 0.17, -0.5), c = p(u + w, r, 0.17, 0.72), d = p(u - w, r, 0.17, 0.72), e = p(u - w, r, 0.3, -0.5), f = p(u - w, r, 0.3, 0.72); face(b, a, d, c, 0.6, metal); quad(metal, a, e, f, d, 0.5); quad(metal, e, a, d, f, 0.5); }
        const k = walls.v.length / 3, hi = r0 * side, hj = r1 * side; walls.v.push(...along(i, u1, hj, -0.4), ...along(i, u0, hi, -0.4), ...along(i, u0, hi, BLOCK_H), ...along(i, u1, hj, BLOCK_H)); walls.i.push(...(side < 0 ? [k + 1, k, k + 3, k + 1, k + 3, k + 2] : [k, k + 1, k + 2, k, k + 2, k + 3]));
      } else if (need) {
        // Where the barrier ends because another road begins beside this one, it stops where that road's surface does, not a sample later inside its lanes.
        const [u0, u1] = reach(i, j, side, bit), p0 = (right: number, up: number) => along(i, u0, right, up), p1 = (right: number, up: number) => along(i, u1, right, up);
        const hi = lerp(st.half[i], st.half[j], u0) * side, hj = lerp(st.half[i], st.half[j], u1) * side;
        const lid = !tunnel && Math.min(st.up[i], st.up[j]) < 0 ? Math.min(headroom(index, st, i, st.half[i] * side), headroom(index, st, j, st.half[j] * side)) - 0.4 : Infinity, lip = (u: number) => tunnel ? TUNNEL_H : Math.min(lid, Math.max(WALL_H, GRASS + 0.9 - lerp(st.up[i], st.up[j], u))), top = lip(u0), topJ = lip(u1), t = WALL_T * side; // below ground the wall holds back the earth
        if (tunnel) { // a dark kerb, pale enamel panels with a coloured line along the top, and bare concrete above
          face(p1(hj, -0.05), p0(hi, -0.05), p0(hi, 0.85), p1(hj, 0.85), 0.42); face(p1(hj, 0.85), p0(hi, 0.85), p0(hi, 3.3), p1(hj, 3.3), i % 2 ? 0.98 : 0.92); face(p1(hj, 3.5), p0(hi, 3.5), p0(hi, top), p1(hj, topJ), 0.4);
          const line = (a: V, b: V, c: V, d: V, col: RGB) => { const m = lit.pos.length; face(a, b, c, d, 0, lit); lit.extra.splice(lit.extra.length - 4, 4); for (let q = m; q < lit.pos.length; q += 3) lit.extra.push(...col); }; line(p1(hj, 3.3), p0(hi, 3.3), p0(hi, 3.5), p1(hj, 3.5), [0.02, 0.2, 0.42]);
          // Cable tray and pipes high on the wall.
          face(p1(hj - 0.28 * side, 4.35), p0(hi - 0.28 * side, 4.35), p0(hi - 0.28 * side, 4.5), p1(hj - 0.28 * side, 4.5), 0.5, metal); quad(metal, ...(side < 0 ? [p0(hi, 4.35), p1(hj, 4.35), p1(hj - 0.28 * side, 4.35), p0(hi - 0.28 * side, 4.35)] : [p1(hj, 4.35), p0(hi, 4.35), p0(hi - 0.28 * side, 4.35), p1(hj - 0.28 * side, 4.35)]) as [V, V, V, V], 0.35);
          if (side < 0 && Math.floor(st.s[i] / EXITS) !== Math.floor(st.s[j] / EXITS)) { const inn = hi + 0.06; quad(solid, along(i, 0.2, inn, 0.9), along(i, 0.48, inn, 0.9), along(i, 0.48, inn, 2.05), along(i, 0.2, inn, 2.05), 0.3); line(along(i, 0.9, inn, 2.5), along(i, 0.55, inn, 2.5), along(i, 0.55, inn, 3.0), along(i, 0.9, inn, 3.0), [0.04, 0.85, 0.3]); line(along(i, 0.46, inn, 1.0), along(i, 0.22, inn, 1.0), along(i, 0.22, inn, 1.4), along(i, 0.46, inn, 1.4), [0.75, 0.06, 0.05]); }
        } else if (high && wet && over(i, side) && over(j, side)) { // a low kerb with two rails on posts
          const box = (a: V, b: V, c: V, d: V, e: V, f: V, g: V, h: V, tone: number, m: typeof solid) => { face(b, a, d, c, tone, m); face(e, f, g, h, tone * 0.8, m); face(c, d, h, g, tone * 1.1, m); face(a, b, f, e, tone * 0.6, m); }, beam = (lo: number, hiUp: number, inn: number, out: number, tone: number, m: typeof solid) => box(p0(hi + inn * side, lo), p1(hj + inn * side, lo), p1(hj + inn * side, hiUp), p0(hi + inn * side, hiUp), p0(hi + out * side, lo), p1(hj + out * side, lo), p1(hj + out * side, hiUp), p0(hi + out * side, hiUp), tone, m);
          beam(-0.05, 0.32, 0, WALL_T, 0.8, solid); beam(0.52, 0.62, 0.1, 0.2, 0.86, metal); beam(0.86, 0.98, 0.08, 0.22, 0.9, metal); const len = Math.max(1, st.s[j] - st.s[i]), many = Math.max(1, Math.round(len / 2.5)); for (let q = 0; q < many; q++) { const u = u0 + ((u1 - u0) * (q + 0.5)) / many, w = 0.05 / len, r = lerp(st.half[i], st.half[j], u), p = (v: number, o: number, up: number) => along(i, v, (r + o) * side, up); box(p(u - w, 0.1, 0.3), p(u + w, 0.1, 0.3), p(u + w, 0.1, 0.9), p(u - w, 0.1, 0.9), p(u - w, 0.2, 0.3), p(u + w, 0.2, 0.3), p(u + w, 0.2, 0.9), p(u - w, 0.2, 0.9), 0.7, metal); quad(metal, p(u - w, 0.1, 0.3), p(u - w, 0.2, 0.3), p(u - w, 0.2, 0.9), p(u - w, 0.1, 0.9), 0.6); quad(metal, p(u - w, 0.2, 0.3), p(u - w, 0.1, 0.3), p(u - w, 0.1, 0.9), p(u - w, 0.2, 0.9), 0.6); }
        } else face(p1(hj, -0.05), p0(hi, -0.05), p0(hi, top), p1(hj, topJ), 0.72);
        if (!tunnel && !(high && wet && over(i, side) && over(j, side))) {
          face(p1(hj, topJ), p0(hi, top), p0(hi + t, top), p1(hj + t, topJ), 0.85);
          face(p0(hi + t, -0.05), p1(hj + t, -0.05), p1(hj + t, topJ), p0(hi + t, top), 0.6);
        }
        // A plain end where the barrier stops, so it reads as finished rather than cut off.
        for (const [u, h, lid, open] of [[u0, hi, top, u0 > 0], [u1, hj, topJ, u1 < 1]] as [number, number, number, boolean][]) if (open) { const q = (right: number, up: number) => along(i, u, right, up), e: [V, V, V, V] = [q(h, -0.05), q(h + t, -0.05), q(h + t, lid), q(h, lid)]; if (u === u0) face(e[1], e[0], e[3], e[2], 0.78); else face(e[0], e[1], e[2], e[3], 0.78); }
        const k = walls.v.length / 3, up = tunnel ? TUNNEL_H : BLOCK_H;
        walls.v.push(...p1(hj, -0.4), ...p0(hi, -0.4), ...p0(hi, up), ...p1(hj, up));
        walls.i.push(...(side < 0 ? [k + 1, k, k + 3, k + 1, k + 3, k + 2] : [k, k + 1, k + 2, k, k + 2, k + 3]));
      }
      const hi = st.half[i] * side, hj = st.half[j] * side;
      const out = WALL_T * side, drop = high ? DECK : Math.max(0.3, st.up[i] + 0.3), dropJ = high ? DECK : Math.max(0.3, st.up[j] + 0.3);
      if (rail) face(at(i, hi + out * 1.6, -drop), at(j, hj + out * 1.6, -dropJ), at(j, hj, 0), at(i, hi, 0), 0.36); else if (need || high) face(at(i, hi + out, -drop), at(j, hj + out, -dropJ), at(j, hj + out, 0), at(i, hi + out, 0), high ? 0.62 : 0.4);
      if (tunnel) face(at(i, hi + out, -drop), at(j, hj + out, -dropJ), at(j, hj + out, TUNNEL_H + 0.8), at(i, hi + out, TUNNEL_H + 0.8), 0.45);
    }
    const h = st.half[i], g = st.half[j];
    if (high) quad(solid, at(i, h, -DECK), at(i, -h, -DECK), at(j, -g, -DECK), at(j, g, -DECK), 0.45);
    if (st.up[i] > FLYOVER && i % 8 === 0 && !index.at(st.x[i], st.z[i], 3).some(o => o.y < st.y[i] - 1)) {
      const foot = st.land.at(st.x[i], st.z[i]) - 0.5; for (const [a, b, c, d] of [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]]) {
        const p = (u: number, v: number, y: number): V => [st.x[i] - st.tz[i] * u * 1.3 + st.tx[i] * v * 0.7 - ref.x, y, st.z[i] + st.tx[i] * u * 1.3 + st.tz[i] * v * 0.7 - ref.z];
        const f = [p(a, b, foot), p(c, d, foot), p(c, d, st.y[i] - DECK), p(a, b, st.y[i] - DECK)];
        quad(solid, f[1], f[0], f[3], f[2], 0.6); quad(solid, f[0], f[1], f[2], f[3], 0.6);
      }
    }
    if (tunnel) {
      const T = TUNNEL_H;
      quad(solid, at(i, h, T), at(i, -h, T), at(j, -g, T), at(j, g, T), 0.24);
      quad(solid, at(i, -h - 0.4, T + 0.8), at(i, h + 0.4, T + 0.8), at(j, g + 0.4, T + 0.8), at(j, -g - 0.4, T + 0.8), 0.45);
      // Lights in two rows, jet fans in pairs between them, and a signal over every lane.
      if (i % 3 !== 2) for (const u of [-h * 0.62, h * 0.62]) quad(glow, along(i, 0.06, u + 0.16, T - 0.1), along(i, 0.06, u - 0.16, T - 0.1), along(i, 0.94, u - 0.16, T - 0.1), along(i, 0.94, u + 0.16, T - 0.1), 1);
      const lanes = Math.max(1, Math.floor((2 * h - SHOULDER - MARGIN) / LANE + 0.12));
      if (Math.floor(st.s[i] / FANS) !== Math.floor(st.s[j] / FANS)) for (const u of h > 6 ? [-h * 0.24, h * 0.24] : [0]) { // a drum hung from the roof, darker inside
        const R = 0.52, y = T - 0.72, N = 14, ring = (f: number, r: number, k: number): V => along(i, f, u + Math.cos((k / N) * 2 * Math.PI) * r, y + Math.sin((k / N) * 2 * Math.PI) * r);
        for (let k = 0; k < N; k++) { const tone = 0.62 + 0.25 * Math.sin((k / N) * 2 * Math.PI); quad(metal, ring(0.02, R, k), ring(0.02, R, k + 1), ring(0.98, R, k + 1), ring(0.98, R, k), tone); quad(metal, ring(0.02, R, k + 1), ring(0.02, R, k), ring(0.02, R * 0.84, k), ring(0.02, R * 0.84, k + 1), 0.95); quad(metal, ring(0.98, R, k), ring(0.98, R, k + 1), ring(0.98, R * 0.84, k + 1), ring(0.98, R * 0.84, k), 0.95);
          for (const [f, flip] of [[0.1, 0], [0.9, 1]]) { const a = ring(f, R * 0.84, k), b = ring(f, R * 0.84, k + 1), c = along(i, f, u, y), dark = k % 2 ? 0.05 : 0.22; if (flip) quad(metal, a, b, c, c, dark); else quad(metal, b, a, c, c, dark); } }
        for (const f of [0.2, 0.8]) for (const s of [-1, 1]) { const x = u + s * R * 0.6, w = 0.012; quad(metal, along(i, f - w, x, y + 0.3), along(i, f + w, x, y + 0.3), along(i, f + w, x, T), along(i, f - w, x, T), 0.5); quad(metal, along(i, f + w, x, y + 0.3), along(i, f - w, x, y + 0.3), along(i, f - w, x, T), along(i, f + w, x, T), 0.5); } }
      if (Math.floor((st.s[i] + 40) / SIGNALS) !== Math.floor((st.s[j] + 40) / SIGNALS)) for (let k = 0; k < lanes; k++) { const mid = h - MARGIN - (k + 0.5) * LANE, y = T - 0.75, box = (x0: number, x1: number, y0: number, y1: number, f: number): [V, V, V, V] => [along(i, f, mid + x0, y + y0), along(i, f, mid + x1, y + y0), along(i, f, mid + x1, y + y1), along(i, f, mid + x0, y + y1)];
        quad(solid, ...box(-0.42, 0.42, -0.42, 0.42, 0.5), 0.04); { const b = box(-0.42, 0.42, -0.42, 0.42, 0.53); quad(solid, b[1], b[0], b[3], b[2], 0.08); } for (const s of [-0.3, 0.3]) quad(metal, ...box(s - 0.03, s + 0.03, 0.42, 0.75, 0.51), 0.5);
        // The arrow that says this lane is open: a stem and a point, facing the traffic.
        const from0 = lit.pos.length; quad(lit, ...box(-0.06, 0.06, -0.05, 0.3, 0.49), 0); const tip = box(-0.24, 0.24, -0.05, -0.05, 0.49), low = along(i, 0.49, mid, y - 0.32); quad(lit, low, tip[1], tip[0], tip[0], 0); lit.extra.length -= 8; for (let q = from0; q < lit.pos.length; q += 3) lit.extra.push(0.12, 2.2, 0.5); }
      for (const flip of [false, true]) if (!roofed(flip ? i + 1 : i - 1) && i > 0 && j < st.n - 1) { // portal headwall
        const p = flip ? j : i, w = st.half[p] + 0.4, q: [V, V, V, V] = [at(p, -w, T), at(p, w, T), at(p, w, T + 0.8), at(p, -w, T + 0.8)];
        if (flip) quad(solid, q[1], q[0], q[3], q[2], 0.75); else quad(solid, q[0], q[1], q[2], q[3], 0.75);
      }
    }
  }
  for (let q = 0; q < st.arrows.length; q += 3) { const i = st.arrows[q]; if (i < from || i >= to) continue;
    const mid = st.half[i] - MARGIN - (st.arrows[q + 1] + 0.5) * LANE, way = st.arrows[q + 2], p = (right: number, along: number): V => { const t = along / 4, a = Math.min(st.n - 2, Math.max(0, i + Math.floor(t))), u = i + t - a, l = at(a, mid + right, 0.012), r = at(a + 1, mid + right, 0.012); return [l[0] + (r[0] - l[0]) * u, l[1] + (r[1] - l[1]) * u, l[2] + (r[2] - l[2]) * u]; };
    const flat = (a: V, b: V, c: V, d: V) => quad(paint, a, b, c, d, 1), top = way & 1 ? 2.4 : 0.4; flat(p(-0.1, -2.6), p(0.1, -2.6), p(0.1, top), p(-0.1, top)); if (way & 1) flat(p(-0.42, 2.4), p(0.42, 2.4), p(0, 4.2), p(0, 4.2));
    for (const [bit, d] of [[2, -1], [4, 1]]) if (way & bit) { const turn = (a: V, b: V, c: V, e: V) => d < 0 ? flat(b, a, e, c) : flat(a, b, c, e); turn(p(0, -0.2), p(0, 0.25), p(0.75 * d, 1.35), p(0.75 * d, 0.9)); turn(p(0.55 * d, 1.75), p(1.05 * d, 0.45), p(1.45 * d, 1.9), p(1.45 * d, 1.9)); } }
  // Where a slip road reaches a street the network stops at a barrier.
  for (const [shut, i] of [[st.shut[0], 3], [st.shut[1], st.n - 5]] as [boolean, number][]) if (shut && i >= from && i < to) {
    // Leave room for any road that shares this surface and carries on.
    // Where one only cuts the corner, the barrier stands at the very end of the road instead.
    const last = i === 3 ? 0 : st.n - 1, free = (r: number, i: number) => !index.at(st.x[i] - st.tz[i] * r, st.z[i] + st.tx[i] * r, 0.3).some(o => o.strip !== st && Math.abs(o.y - st.y[i]) < 1 && !(o.strip.shut[0] && o.i < 12) && !(o.strip.shut[1] && o.strip.n - o.i < 12));
    for (const w of [i, last]) for (let r = -st.half[w]; r < st.half[w]; r += 1) { if (!free(r + 0.5, w) || (w === last && free(r + 0.5, i))) continue; const e = Math.min(r + 1, st.half[w]), k = walls.v.length / 3; walls.v.push(...at(w, r, -0.4), ...at(w, e, -0.4), ...at(w, e, BLOCK_H), ...at(w, r, BLOCK_H)); walls.i.push(k, k + 1, k + 2, k, k + 2, k + 3, k + 1, k, k + 3, k + 1, k + 3, k + 2);
      // ...which the player now sees: a glowing screen across the road.
      const q = fence.pos.length / 3, nx = st.tx[w], nz = st.tz[w]; for (const [p, u, v] of [[at(w, r, 0), r, 0], [at(w, e, 0), e, 0], [at(w, e, FENCE_H), e, 1], [at(w, r, FENCE_H), r, 1]] as [V, number, number][]) { fence.pos.push(...p); fence.nor.push(-nx, 0, -nz); fence.uv.push(u, v); }
      fence.idx.push(q, q + 1, q + 2, q, q + 2, q + 3); }
  }
  return { ref, road, solid, glow, lit, metal, paint, fence, floor, walls };
}

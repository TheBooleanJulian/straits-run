import { FLAG } from '../game/netfile.ts';
import { LANE, MARGIN, type Strip, type StripIndex } from './strip.ts';

export interface Mesh { pos: number[]; nor: number[]; idx: number[]; uv: number[]; extra: number[]; mark: number[] }
export interface ChunkRef { strip: Strip; from: number; to: number; x: number; z: number; radius: number }
/** Plain arrays, relative to the chunk's origin, so both the renderer and headless tests can use them. */
export interface ChunkData { ref: ChunkRef; road: Mesh; solid: Mesh; glow: Mesh; paint: Mesh; floor: { v: number[]; i: number[] }; walls: { v: number[]; i: number[] } }

const SAMPLES = 40, WALL_H = 0.95, WALL_T = 0.35, DECK = 1.2, TUNNEL_H = 5.6, BLOCK_H = 3.2;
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

export function buildChunk(ref: ChunkRef, index: StripIndex): ChunkData {
  const { strip: st, from, to } = ref;
  const road = mesh(), solid = mesh(), glow = mesh(), paint = mesh(), floor = { v: [] as number[], i: [] as number[] }, walls = { v: [] as number[], i: [] as number[] };
  /** Point at sample i, `right` metres right of centre and `up` metres above the surface. */
  const at = (i: number, right: number, up: number): V => [st.x[i] - st.tz[i] * right - ref.x, st.y[i] + up, st.z[i] + st.tx[i] * right - ref.z];

  for (let i = from; i <= to; i++) {
    const h = st.half[i], k = (i - from) * 2, l = at(i, -h, 0), r = at(i, h, 0);
    const a = Math.max(0, i - 1), b = Math.min(st.n - 1, i + 1), slope = (st.y[b] - st.y[a]) / (st.s[b] - st.s[a] || 1), nl = Math.hypot(slope, 1);
    for (const [p, u] of [[l, 0], [r, h * 2]] as [V, number][]) {
      road.pos.push(...p); road.nor.push((-slope * st.tx[i]) / nl, 1 / nl, (-slope * st.tz[i]) / nl);
      road.uv.push(u, st.s[i]);
      const f = st.flags[i]; road.extra.push(h * 2, 0, st.phase[i], f & FLAG.roof ? 0 : st.median[i] === 255 ? -1 : 1); road.mark.push(f & FLAG.goreL ? 2 : f & FLAG.dashL ? 1 : 0, f & FLAG.goreR ? 2 : f & FLAG.dashR ? 1 : 0); floor.v.push(...p);
    }
    if (i < to) { const q = [k, k + 1, k + 3, k, k + 3, k + 2]; road.idx.push(...q); floor.i.push(...q); }
  }

  for (let i = from; i < to; i++) {
    const j = i + 1, roofed = (k: number) => k >= 0 && k < st.n - 1 && !!(st.flags[k] & FLAG.roof), tunnel = roofed(i), either = st.flags[i] | st.flags[j], high = st.y[i] > FLYOVER || (!tunnel && !!(st.flags[i] & FLAG.deck));
    for (const side of [-1, 1] as const) {
      const hi = st.half[i] * side, hj = st.half[j] * side, need = either & (side < 0 ? FLAG.wallL : FLAG.wallR);
      // Order corners so each face looks the right way on either side of the road.
      const face = (a: V, b: V, c: V, d: V, tone: number, m = solid) => side < 0 ? quad(m, b, a, d, c, tone) : quad(m, a, b, c, d, tone);
      if (need) {
        const lip = (k: number) => tunnel ? TUNNEL_H : Math.max(WALL_H, 0.9 - st.y[k]), top = lip(i), topJ = lip(j), t = WALL_T * side; // below ground the wall holds back the earth
        face(at(j, hj, -0.05), at(i, hi, -0.05), at(i, hi, top), at(j, hj, topJ), tunnel ? 0.8 : 0.72);
        if (!tunnel) {
          face(at(j, hj, topJ), at(i, hi, top), at(i, hi + t, top), at(j, hj + t, topJ), 0.85);
          face(at(i, hi + t, -0.05), at(j, hj + t, -0.05), at(j, hj + t, topJ), at(i, hi + t, top), 0.6);
        }
        const k = walls.v.length / 3, up = tunnel ? TUNNEL_H : BLOCK_H;
        walls.v.push(...at(j, hj, -0.4), ...at(i, hi, -0.4), ...at(i, hi, up), ...at(j, hj, up));
        walls.i.push(...(side < 0 ? [k + 1, k, k + 3, k + 1, k + 3, k + 2] : [k, k + 1, k + 2, k, k + 2, k + 3]));
      }
      const out = WALL_T * side, drop = high ? DECK : Math.max(0.3, st.y[i] + 0.3), dropJ = high ? DECK : Math.max(0.3, st.y[j] + 0.3);
      if (need || high) face(at(i, hi + out, -drop), at(j, hj + out, -dropJ), at(j, hj + out, 0), at(i, hi + out, 0), high ? 0.62 : 0.4);
      if (tunnel) face(at(i, hi + out, -drop), at(j, hj + out, -dropJ), at(j, hj + out, TUNNEL_H + 0.8), at(i, hi + out, TUNNEL_H + 0.8), 0.45);
    }
    const h = st.half[i], g = st.half[j];
    if (high) quad(solid, at(i, h, -DECK), at(i, -h, -DECK), at(j, -g, -DECK), at(j, g, -DECK), 0.45);
    if (st.y[i] > FLYOVER && i % 8 === 0 && !index.at(st.x[i], st.z[i], 3).some(o => o.y < st.y[i] - 1)) {
      for (const [a, b, c, d] of [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]]) {
        const p = (u: number, v: number, y: number): V => [st.x[i] - st.tz[i] * u * 1.3 + st.tx[i] * v * 0.7 - ref.x, y, st.z[i] + st.tx[i] * u * 1.3 + st.tz[i] * v * 0.7 - ref.z];
        const f = [p(a, b, -0.3), p(c, d, -0.3), p(c, d, st.y[i] - DECK), p(a, b, st.y[i] - DECK)];
        quad(solid, f[1], f[0], f[3], f[2], 0.6); quad(solid, f[0], f[1], f[2], f[3], 0.6);
      }
    }
    if (tunnel) {
      const T = TUNNEL_H;
      quad(solid, at(i, h, T), at(i, -h, T), at(j, -g, T), at(j, g, T), 0.5);
      quad(solid, at(i, -h - 0.4, T + 0.8), at(i, h + 0.4, T + 0.8), at(j, g + 0.4, T + 0.8), at(j, -g - 0.4, T + 0.8), 0.45);
      if (i % 3 === 0) for (const u of [-h * 0.55, h * 0.55]) quad(glow, at(i, u + 0.18, T - 0.06), at(i, u - 0.18, T - 0.06), at(j, u - 0.18, T - 0.06), at(j, u + 0.18, T - 0.06), 1);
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
  // Where a slip road reaches a street the network stops at a barrier nobody can see.
  for (const [shut, i] of [[st.shut[0], 3], [st.shut[1], st.n - 5]] as [boolean, number][]) if (shut && i >= from && i < to) {
    // Leave room for any road that shares this surface and carries on.
    const free = (r: number) => !index.at(st.x[i] - st.tz[i] * r, st.z[i] + st.tx[i] * r, 0.3).some(o => o.strip !== st && Math.abs(o.y - st.y[i]) < 1 && !(o.strip.shut[0] && o.i < 12) && !(o.strip.shut[1] && o.strip.n - o.i < 12));
    for (let r = -st.half[i]; r < st.half[i]; r += 1) { if (!free(r + 0.5)) continue; const e = Math.min(r + 1, st.half[i]), k = walls.v.length / 3; walls.v.push(...at(i, r, -0.4), ...at(i, e, -0.4), ...at(i, e, BLOCK_H), ...at(i, r, BLOCK_H)); walls.i.push(k, k + 1, k + 2, k, k + 2, k + 3, k + 1, k, k + 3, k + 1, k + 3, k + 2); }
  }
  return { ref, road, solid, glow, paint, floor, walls };
}

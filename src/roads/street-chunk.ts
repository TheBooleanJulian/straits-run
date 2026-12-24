// The shape of the streets in one small square of the map: road surface, kerbs and footpaths, bridges with parapets and piers, cuttings and tunnels.
import { FLAG } from '../game/netfile.ts';
import { RAISED, ROOFED, SUNK } from '../game/streets.ts';
import { GRASS } from './land.ts';
import { headroom, type Strip, type StripIndex } from './strip.ts';

/** Part of a street: its pieces from sample `from` to sample `to`. */
export interface Run { strip: Strip; from: number; to: number }
/** Cuts streets into the pieces that lie in each square of BLOCKS metres; the key is `column,row`. */
export const BLOCKS = 160;
export function cut(strips: Strip[], f: (key: string, r: Run) => void) { for (const st of strips) for (let i = 0; i < st.n - 1;) { const key = `${Math.floor(st.x[i] / BLOCKS)},${Math.floor(st.z[i] / BLOCKS)}`; let j = i + 1; while (j < st.n - 1 && key === `${Math.floor(st.x[j] / BLOCKS)},${Math.floor(st.z[j] / BLOCKS)}`) j++; f(key, { strip: st, from: i, to: j }); i = j; } }
type V = [number, number, number];
export interface StreetMesh { road: { pos: number[]; nor: number[]; uv: number[]; lane: number[]; join: number[]; /** 1 where another road carries on past this one's edge, so no line belongs there. */ open: number[]; idx: number[] }; solid: { pos: number[]; nor: number[]; tone: number[]; idx: number[] }; glow: { pos: number[]; nor: number[]; tone: number[]; idx: number[] }; floor: { v: number[]; i: number[] }; walls: { v: number[]; i: number[] } }
const KERB = 0.12, PATH = 2, WALL = 1.0, BLOCK = 3.2, DECK = 1.0, ROOF = 5.4, FAR = 99;

/** Is this spot on another road at the same level? turn: only one that runs another way, as at a junction. */
export function crossed(index: StripIndex, st: Strip, i: number, right: number, turn: boolean): boolean {
  const x = st.x[i] - st.tz[i] * right, z = st.z[i] + st.tx[i] * right, y = st.up[i];
  return index.some(x, z, (o, j) => o !== st && Math.abs(o.up[j] - y) < 0.9 && (!turn || Math.abs(o.tx[j] * st.tx[i] + o.tz[j] * st.tz[i]) < 0.93));
}
/** Which of two roads that run into each other keeps its paint: the more important one, then the wider, then the longer. */
const over = (a: Strip, i: number, b: Strip, j: number) => { const ra = a.street?.rank ?? -1, rb = b.street?.rank ?? -1; return ra !== rb ? ra < rb : Math.abs(a.half[i] - b.half[j]) > 0.1 ? a.half[i] > b.half[j] : a.s[a.n - 1] !== b.s[b.n - 1] ? a.s[a.n - 1] > b.s[b.n - 1] : a.id < b.id; };
/** Where a slip road runs into a road going much the same way, their surfaces lie on each other for a while. 0: nothing there. 1: another road lies here and this one keeps its paint. 2: this spot is the other's to paint.
 * Roads that only meet end to end, or touch along their edges, don't count. */
export function shared(index: StripIndex, st: Strip, i: number, right: number): 0 | 1 | 2 {
  const x = st.x[i] - st.tz[i] * right, z = st.z[i] + st.tx[i] * right, y = st.up[i]; let found: 0 | 1 | 2 = 0;
  if (!index.some(x, z, (o, j) => o !== st && Math.abs(o.up[j] - y) < 0.9)) return 0;
  for (const h of index.at(x, z)) { const o = h.strip; if (o === st || Math.abs(o.up[h.i] - y) > 0.9 || Math.abs(o.tx[h.i] * st.tx[i] + o.tz[h.i] * st.tz[i]) < 0.93 || h.s < 3 || h.s > o.s[o.n - 1] - 3 || o.half[h.i] - Math.abs(h.lateral) < 1) continue; if (over(o, h.i, st, i)) return 2; found = 1; }
  return found;
}
/** Metres from each end to where the junction there is behind you. */
export function throats(index: StripIndex, st: Strip): [number, number] {
  const all = st.s[st.n - 1], look = (from: number, by: number) => { for (let i = from; i >= 0 && i < st.n; i += by) { const d = Math.abs(st.s[i] - st.s[from]); if (d > 30 || d > all * 0.45) return Math.min(d, all * 0.45); if (![-0.8, 0, 0.8].some(u => crossed(index, st, i, u * st.half[i], true))) return d; } return 0; };
  return [look(0, 1), look(st.n - 1, -1)];
}
export function buildStreets(runs: Run[], index: StripIndex, ox: number, oz: number): StreetMesh {
  const out: StreetMesh = { road: { pos: [], nor: [], uv: [], lane: [], join: [], open: [], idx: [] }, solid: { pos: [], nor: [], tone: [], idx: [] }, glow: { pos: [], nor: [], tone: [], idx: [] }, floor: { v: [], i: [] }, walls: { v: [], i: [] } }, { road, solid, glow, floor, walls } = out;
  const quad = (m: StreetMesh['solid'], a: V, b: V, c: V, d: V, tone: number) => { const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2]; let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l; const k = m.pos.length / 3; for (const p of [a, b, c, d]) { m.pos.push(...p); m.nor.push(nx, ny, nz); m.tone.push(tone); } m.idx.push(k, k + 1, k + 2, k, k + 2, k + 3); };
  const slab = (a: V, b: V, c: V, d: V) => { const k = floor.v.length / 3; floor.v.push(...a, ...b, ...c, ...d); floor.i.push(k, k + 1, k + 2, k, k + 2, k + 3); }, block = (a: V, b: V, c: V, d: V) => { const k = walls.v.length / 3; walls.v.push(...a, ...b, ...c, ...d); walls.i.push(k, k + 1, k + 2, k, k + 2, k + 3); };
  for (const { strip: st, from, to } of runs) {
    const info = st.street!, end = st.s[st.n - 1], land = st.land, last = st.n - 1, at = (i: number, right: number, up: number): V => { const x = st.x[i] - st.tz[i] * right, z = st.z[i] + st.tx[i] * right; return [x - ox, st.up[i] + land.at(x, z) + up, z - oz]; };
    const mouth = throats(index, st), stopA = info.lit & 1 && !info.one ? mouth[0] + 1.6 : -FAR, stopB = info.lit & 2 ? end - mouth[1] - 1.6 : end + FAR, first = road.pos.length / 3;
    const add = (p: V, i: number, u: number, s: number, cover: number, n: V, open = 0) => { road.open.push(open); road.pos.push(...p); road.nor.push(...n); road.uv.push(u, s); road.lane.push(info.f[i], info.b[i], st.half[i], info.rank); road.join.push(cover, s - stopA, stopB - s, st.flags[i] & FLAG.roof ? 0 : 1); }, normal = (i: number): V => { const a = Math.max(0, i - 1), b = Math.min(last, i + 1), g = (st.y[b] - st.y[a]) / (st.s[b] - st.s[a] || 1), l = Math.hypot(g, 1); return [(-g * st.tx[i]) / l, 1 / l, (-g * st.tz[i]) / l]; };
    // The surface: five points across, so paint stops where another road's surface begins.
    const ACROSS = [-1, -0.5, 0, 0.5, 1]; for (let i = from; i <= to; i++) { const n = normal(i), nearEnd = st.s[i] < 34 || end - st.s[i] < 34; for (const u of ACROSS) { const r = u * st.half[i], who = shared(index, st, i, r * 0.96); /* the one that gives way lies a finger lower, so the two never flicker */ add(at(i, r, who === 2 ? -0.02 : 0), i, r, st.s[i], who === 2 || (nearEnd && crossed(index, st, i, r * 0.96, true)) ? 1 : 0, n, who && Math.abs(u) === 1 ? 1 : 0); }
      if (i < to) { const k = first + (i - from) * 5; for (let q = 0; q < 4; q++) road.idx.push(k + q, k + q + 1, k + 6 + q, k + q, k + 6 + q, k + 5 + q); } }
    for (let i = from; i < to; i++) slab(at(i, -st.half[i], 0), at(i, st.half[i], 0), at(i + 1, st.half[i + 1], 0), at(i + 1, -st.half[i + 1], 0));
    // A round end, which fills the outside of the corner where streets meet at an angle.
    for (const [e, way] of [[0, -1], [last, 1]]) if (e >= from && e <= to) { const c = road.pos.length / 3, n = normal(e), r = st.half[e], low = shared(index, st, e, 0) === 2 ? -0.024 : -0.004, cap: V[] = []; add(at(e, 0, low < -0.01 ? low : 0), e, 0, st.s[e], 1, n); for (let q = 0; q <= 6; q++) { const a = -Math.PI / 2 + (Math.PI * q) / 6, right = Math.sin(a) * r, on = Math.cos(a) * r * way, x = st.x[e] - st.tz[e] * right + st.tx[e] * on, z = st.z[e] + st.tx[e] * right + st.tz[e] * on, p: V = [x - ox, st.up[e] + land.at(x, z) + low, z - oz]; cap.push(p); add(p, e, right, st.s[e], 1, n); if (q) { if (way > 0) road.idx.push(c, c + q + 1, c + q); else road.idx.push(c, c + q, c + q + 1); const k = floor.v.length / 3; floor.v.push(...at(e, 0, 0), ...cap[q - 1], ...p); floor.i.push(k, k + 1, k + 2); } } }
    const edge = (i: number, side: number) => { const y = st.up[i], tunnel = !!(st.flags[i] & FLAG.roof); return { open: crossed(index, st, i, (st.half[i] + 0.45) * side, false), path: !crossed(index, st, i, (st.half[i] + 1.9) * side, false), y, tunnel, high: !tunnel && y > RAISED && info.level[i] > 0, sunk: y < SUNK }; };
    for (const side of [-1, 1]) { let a = edge(from, side); for (let i = from; i < to; i++) { const j = i + 1, b = edge(j, side), was = a; a = b; if (was.open || b.open) continue; const h = st.half[i] * side, g = st.half[j] * side, face = (p: V, q: V, r: V, s: V, tone: number) => side < 0 ? quad(solid, q, p, s, r, tone) : quad(solid, p, q, r, s, tone);
      if (was.tunnel || b.tunnel) { face(at(j, g, -0.05), at(i, h, -0.05), at(i, h, ROOF), at(j, g, ROOF), 0.78); block(at(i, h, -0.4), at(j, g, -0.4), at(j, g, ROOF), at(i, h, ROOF)); continue; }
      if (was.high || b.high || was.sunk || b.sunk) { // a parapet, or the wall that holds back the earth
        const lid = was.sunk || b.sunk ? Math.min(headroom(index, st, i, h), headroom(index, st, j, g)) - 0.4 : Infinity, top = Math.min(lid, Math.max(WALL, GRASS + 0.9 - was.y)), topJ = Math.min(lid, Math.max(WALL, GRASS + 0.9 - b.y)), t = 0.28 * side, foot = was.high ? -DECK : 0, footJ = b.high ? -DECK : 0;
        face(at(j, g, -0.05), at(i, h, -0.05), at(i, h, top), at(j, g, topJ), 0.74); face(at(j, g, topJ), at(i, h, top), at(i, h + t, top), at(j, g + t, topJ), 0.86); face(at(i, h + t, foot), at(j, g + t, footJ), at(j, g + t, topJ), at(i, h + t, top), 0.62);
        block(at(i, h, -0.4), at(j, g, -0.4), at(j, g, Math.min(lid, Math.max(BLOCK, topJ))), at(i, h, Math.min(lid, Math.max(BLOCK, top)))); continue; }
      const w = was.path && b.path && info.rank < 6 ? PATH : 0.3, tone = 0.42, drop = Math.min(GRASS - was.y, 0) - 0.35, dropJ = Math.min(GRASS - b.y, 0) - 0.35;
      face(at(j, g, -0.02), at(i, h, -0.02), at(i, h, KERB), at(j, g, KERB), 0.55); face(at(j, g, KERB), at(i, h, KERB), at(i, h + w * side, KERB), at(j, g + w * side, KERB), tone); face(at(i, h + w * side, drop), at(j, g + w * side, dropJ), at(j, g + w * side, KERB), at(i, h + w * side, KERB), 0.38);
      if (side < 0) slab(at(i, h - w, KERB), at(i, h, KERB), at(j, g, KERB), at(j, g - w, KERB)); else slab(at(i, h, KERB), at(i, h + w, KERB), at(j, g + w, KERB), at(j, g, KERB)); } }
    // Decks, piers and roofs.
    let pier = Math.ceil((st.s[from] + 1) / 28) * 28; for (let i = from; i < to; i++) { const j = i + 1, h = st.half[i] + 0.28, g = st.half[j] + 0.28, y = st.up[i];
      if (y > RAISED && info.level[i] > 0) { quad(solid, at(i, h, -DECK), at(i, -h, -DECK), at(j, -g, -DECK), at(j, g, -DECK), 0.45);
        if (st.s[j] > pier) { pier += 28; if (y > 3.4 && !index.at(st.x[i], st.z[i], 1.6).some(o => o.strip !== st && o.y < st.y[i] - 1.5)) { const foot = land.at(st.x[i], st.z[i]) - 0.4, wide = Math.min(1.6, h * 0.4), top = st.y[i] - DECK, p = (u: number, v: number, q: number): V => [st.x[i] - st.tz[i] * u * wide + st.tx[i] * v * 0.6 - ox, q, st.z[i] + st.tx[i] * u * wide + st.tz[i] * v * 0.6 - oz];
          for (const [a, b, c, d] of [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]]) { quad(solid, p(c, d, foot), p(a, b, foot), p(a, b, top), p(c, d, top), 0.6); quad(solid, p(a, b, foot), p(c, d, foot), p(c, d, top), p(a, b, top), 0.6); } } } }
      if (st.flags[i] & FLAG.roof) { quad(solid, at(i, h, ROOF), at(i, -h, ROOF), at(j, -g, ROOF), at(j, g, ROOF), 0.5); quad(solid, at(i, -h, ROOF + 0.6), at(i, h, ROOF + 0.6), at(j, g, ROOF + 0.6), at(j, -g, ROOF + 0.6), 0.45); if (i % 2 === 0) for (const u of [-0.4, 0.4]) quad(glow, at(i, u * h + 0.15, ROOF - 0.05), at(i, u * h - 0.15, ROOF - 0.05), at(j, u * h - 0.15, ROOF - 0.05), at(j, u * h + 0.15, ROOF - 0.05), 1);
        for (const [k, flip] of [[i, 0], [j, 1]] as const) if (!(st.flags[flip ? j : Math.max(0, i - 1)] & FLAG.roof) || (i === 0 && !flip && st.up[0] > ROOFED + 1)) { const w = st.half[k] + 0.4, q: [V, V, V, V] = [at(k, -w, ROOF), at(k, w, ROOF), at(k, w, ROOF + 1.2), at(k, -w, ROOF + 1.2)]; if (flip) quad(solid, q[1], q[0], q[3], q[2], 0.72); else quad(solid, q[0], q[1], q[2], q[3], 0.72); } } }
  }
  return out;
}

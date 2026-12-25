import { setback } from './parking.ts';
import * as THREE from 'three';
import { matt } from '../core/surface.ts';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { type Frame, frameAt, LAMP_EVERY, type Strip } from '../roads/strip.ts';
import { LAMP_H, lampAt, REACH } from './lamps.ts';
import { bush, foliageMaterial, rainTree, random, tallTree } from './foliage.ts';
import { FLAG } from './netfile.ts';
import type { Island, Listener, Square } from './island.ts';
import { LAND } from './mapfile.ts';
import { FLAT, GRASS } from '../roads/land.ts';
import { LAMPS } from '../roads/street-material.ts';
import type { Network } from './network.ts';
import type { Post, Solids } from './solids.ts';

const CELL = 300, WHITE = new THREE.Color(1, 1, 1), HEDGE = new THREE.Color(0x5f7a42), PETALS = [0xc23d80, 0xd0669c, 0xa53a78, 0xd884ae].map(c => new THREE.Color(c));
/** Street lamp, foot at the origin, arm along +x. Double lamps stand in the median. */
function lampShape(double: boolean) {
  const pole = new THREE.CylinderGeometry(0.07, 0.13, LAMP_H, 8); pole.translate(0, LAMP_H / 2, 0); const parts: THREE.BufferGeometry[] = [pole];
  for (const d of double ? [-1, 1] : [1]) { const arm = new THREE.CylinderGeometry(0.045, 0.06, 2.6, 6); arm.rotateZ(Math.PI / 2 + 0.1 * d); arm.translate(d * 1.25, LAMP_H + 0.02, 0); parts.push(arm); }
  return mergeGeometries(parts);
}
function headShape(double: boolean) { return mergeGeometries((double ? [-1, 1] : [1]).map(d => { const h = new THREE.BoxGeometry(0.95, 0.13, 0.32); h.translate(d * REACH, LAMP_H + 0.1, 0); return h; })); }
function glowTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d')!, r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  for (let i = 0; i <= 10; i++) r.addColorStop(i / 10, `rgba(255,176,92,${(0.85 * (1 - i / 10) ** 3.2).toFixed(3)})`); g.fillStyle = r; g.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

interface Plant { m: THREE.Matrix4; c: THREE.Color }
type Kind = 'rain' | 'tall' | 'bushes' | 'double' | 'single';
interface Tile { x: number; z: number; group: THREE.Group; plants: THREE.InstancedMesh[]; /** What a car can hit: the lamps, and each kind of tree in the order it is drawn. */ lamps: Post[]; trunks: Post[][]; shown: number }

/** How far a street's kerb is from the trees and lamps along it. */
const VERGE = 2.9;
/** Trees, hedges and lamps, made cell by cell around the player. Positions are invented but always the same. */
export class Scenery implements Listener {
  readonly group = new THREE.Group();
  private tiles = new Map<string, Tile>(); private cells = new Map<string, [Strip, number][]>(); private net: Network;
  private head = new THREE.MeshBasicMaterial({ color: 0xffffff }); private leaves = foliageMaterial(); private steel = matt({ color: 0x9aa0a6 });
  private glow = new THREE.PointsMaterial({ map: glowTexture(), size: 7, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 });
  private shapes = { rain: rainTree(), tall: tallTree(), bushes: bush(), double: lampShape(true), single: lampShape(false) }; private heads = { double: headShape(true), single: headShape(false) };

  /** Where trunks and lamp posts are listed, so that cars hit them. */ solids: Solids | null = null;
  private island: Island | null;
  constructor(net: Network, island: Island | null = null) {
    this.net = net; this.island = island; for (const st of net.strips) this.note(st);
  }
  add(s: Square) { for (const st of s.strips) this.note(st); for (const [k, c] of this.cells) if (!c.length) this.cells.delete(k); }
  drop(s: Square) { const gone = new Set(s.strips); for (const [k, c] of this.cells) { const l = c.filter(e => !gone.has(e[0])); if (l.length === c.length) continue; if (l.length) this.cells.set(k, l); else this.cells.delete(k); } }
  private note(st: Strip) { for (let i = 0; i < st.n; i++) { const k = `${Math.floor(st.x[i] / CELL)},${Math.floor(st.z[i] / CELL)}`; let c = this.cells.get(k); if (!c) this.cells.set(k, (c = [])); const last = c[c.length - 1]; if (!last || last[0] !== st || i % 40 === 0 || i === 0) c.push([st, i]); }
  }
  private build(key: string): Tile {
    const net = this.net, [cx, cz] = key.split(',').map(Number), ox = (cx + 0.5) * CELL, oz = (cz + 0.5) * CELL, rnd = random(((cx * 7919 + cz * 104729) >>> 0) + 1965), sets: Record<Kind, Plant[]> = { rain: [], tall: [], bushes: [], double: [], single: [] }, glows: number[] = [];
    const all = net.all ?? net.index, land = this.island?.ground ?? FLAT, clear = (x: number, z: number, m: number) => all.at(x, z, m).length === 0 && !all.boxes?.at(x, z, 1.2, m + 0.3), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), s = new THREE.Vector3();
    const add = (kind: Kind, x: number, y: number, z: number, yaw: number, sx: number, sy: number, sz: number, c = WHITE) => sets[kind].push({ m: new THREE.Matrix4().compose(v.set(x - ox, y + land.at(x, z), z - oz), q.setFromAxisAngle(up, yaw), s.set(sx, sy, sz)), c });
    const leaf = () => new THREE.Color().setHSL(0.24 + rnd() * 0.07, 0.12, 0.72 + rnd() * 0.22);
    for (const [st, i0] of this.cells.get(key)!) for (let i = i0; i < st.n && (i === i0 || i % 40); i++) {
      if (Math.floor(st.x[i] / CELL) !== cx || Math.floor(st.z[i] / CELL) !== cz) break;
      const rx = -st.tz[i], rz = st.tx[i], y = st.up[i], gap = st.median[i], shared = gap !== 255, yaw = Math.atan2(-st.tx[i], -st.tz[i]), main = st.kind === 'carriageway';
      if (st.street) { this.line(st, i, rnd, clear, add, glows, ox, oz, leaf); continue; }
      const lamp = lampAt(net, st, i);
      if (lamp) { add(lamp.double ? 'double' : 'single', lamp.x, lamp.foot - land.at(lamp.x, lamp.z), lamp.z, lamp.yaw, 1, (lamp.top - lamp.foot) / LAMP_H, 1); for (const [hx, hz] of lamp.heads) glows.push(hx - ox, lamp.top - 0.1, hz - oz); }
      if (!main) continue; const beds = Math.sin(i * 0.045) + Math.sin(i * 0.017 + 2), along = yaw;
      // The median: trees, trimmed high enough for lorries, wherever it is wide enough and at ground level; low planting stays on bridges and by the signs.
      const planted = shared && !!(st.flags[i] & FLAG.median) && gap >= 16 && y < 1.5 && y > 0.9 && !(st.flags[i] & FLAG.deck), signed = planted && this.signed(st.x[i], st.z[i]), mine = st.tx[i] + st.tz[i] * 1e-3 > 0; // one side plants it, not both
      if (planted && mine && !signed && i % (gap > 60 ? 4 : 3) === 1 && i % LAMP_EVERY) { const off = st.half[i] + gap / 20, x = st.x[i] + rx * off, z = st.z[i] + rz * off, wide = gap > 60 && rnd() < 0.55, k = wide ? 0.95 + rnd() * 0.2 : 1 + rnd() * 0.25;
        if (clear(x, z, -0.2) && !all.at(x, z, 4).some(h => h.strip.up[h.i] > y + 2.5)) add(wide ? 'rain' : 'tall', x, GRASS, z, rnd() * 6.3, k * (wide ? 1 : 0.92), k, k * (wide ? 1 : 0.92), leaf()); }
      if (planted && mine && signed && gap >= 22 && beds > -0.3 && i % LAMP_EVERY) { const off = st.half[i] + gap / 20, x = st.x[i] + rx * off, z = st.z[i] + rz * off; if (clear(x, z, -0.2)) add('bushes', x, GRASS, z, along, Math.min(1.2, gap / 32), 0.8 + rnd() * 0.45, 0.9, beds > 0.9 ? HEDGE : PETALS[Math.floor((i * 0.05) % 4)]); }
      for (const side of shared ? [-1] : [-1, 1]) {
        const off = side * (st.half[i] + 2.4 + rnd() * 1.2), bx = st.x[i] + rx * off, bz = st.z[i] + rz * off;
        if (y < 3 && Math.sin(i * 0.03 + side) > -0.2 && clear(bx, bz, 1.2) && this.dry(bx, bz)) add('bushes', bx, GRASS, bz, along, 1.4, 1.5 + rnd() * 0.9, 1.3, rnd() < 0.22 ? PETALS[0] : HEDGE);
        if (i % 3 === 0) for (const o of [8, 19, 31]) { if (rnd() < 0.36) continue; const far = side * (st.half[i] + o + rnd() * 8), tx = st.x[i] + rx * far, tz = st.z[i] + rz * far, k = 0.8 + rnd() * 0.5, tall = rnd() < 0.4, tint = leaf(), turn = rnd() * 6.3; if (clear(tx, tz, 4.5) && !this.blocked(tx, tz) && this.dry(tx, tz)) add(tall ? 'tall' : 'rain', tx, GRASS, tz, turn, k, k * (0.9 + rnd() * 0.25), k, tint); }
      }
    }
    // Where the map has woods, trees fill the strip beside the road.
    if (this.island) for (let a = 0; a < 18; a++) for (let b = 0; b < 18; b++) { const x = cx * CELL + (a + rnd()) * (CELL / 18), z = cz * CELL + (b + rnd()) * (CELL / 18), k = 0.85 + rnd() * 0.5, tall = rnd() < 0.45, turn = rnd() * 6.3, tint = leaf(); if (this.island.cover(x, z) === LAND.wood && !clear(x, z, 75) && clear(x, z, 6)) add(tall ? 'tall' : 'rain', x, GRASS, z, turn, k, k * (0.95 + rnd() * 0.3), k, tint); }
    const g = new THREE.Group(), plants: THREE.InstancedMesh[] = []; g.position.set(ox, 0, oz);
    const inst = (geo: THREE.BufferGeometry, mat: THREE.Material, ps: Plant[], shadow = true, tinted = true) => {
      if (!ps.length) return null; const m = new THREE.InstancedMesh(geo, mat, ps.length); ps.forEach((p, i) => { m.setMatrixAt(i, p.m); if (tinted) m.setColorAt(i, p.c); });
      m.computeBoundingSphere(); m.castShadow = shadow; g.add(m); return m;
    };
    // Shuffled so that lower settings thin the planting evenly.
    for (const k of ['rain', 'tall', 'bushes'] as const) { const ps = sets[k]; for (let i = ps.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [ps[i], ps[j]] = [ps[j], ps[i]]; } const m = inst(this.shapes[k], this.leaves, ps, k !== 'bushes'); if (m) plants.push(m); }
    for (const k of ['double', 'single'] as const) { inst(this.shapes[k], this.steel, sets[k], true, false); inst(this.heads[k], this.head, sets[k], false, false); }
    if (glows.length) { const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.Float32BufferAttribute(glows, 3)); g.add(new THREE.Points(pg, this.glow)); }
    const posts = (k: Kind, r: number, tall: number): Post[] => sets[k].map(({ m: { elements: e } }) => ({ x: e[12] + ox, y: e[13] - 0.4, z: e[14] + oz, r: r * Math.hypot(e[0], e[1], e[2]), tall: tall * e[5] + 0.4 }));
    return { x: ox, z: oz, group: g, plants, lamps: [...posts('single', 0.14, LAMP_H), ...posts('double', 0.14, LAMP_H)], trunks: [posts('rain', 0.32, 3.6), posts('tall', 0.24, 6)], shown: -1 };
  }
  /** Along a street: a lamp every so often on the left, matching the light the road shows, and trees between them on both sides, where the pavement has room. */
  private line(st: Strip, i: number, rnd: () => number, clear: (x: number, z: number, m: number) => boolean, add: (kind: Kind, x: number, y: number, z: number, yaw: number, sx: number, sy: number, sz: number, c?: THREE.Color) => void, glows: number[], ox: number, oz: number, leaf: () => THREE.Color) {
    if (i >= st.n - 1 || Math.abs(st.up[i] - 1.2) > 0.6) return; const s0 = st.s[i], s1 = st.s[i + 1], rank = st.street!.rank;
    const spot = (s: number, side: number, off: number) => { const t = (s - s0) / (s1 - s0), h = (st.half[i] + off + (st.street!.park ? setback(st, s, side) : 0)) * side; /* behind the parked cars */ return [st.x[i] + (st.x[i + 1] - st.x[i]) * t - st.tz[i] * h, st.z[i] + (st.z[i + 1] - st.z[i]) * t + st.tx[i] * h]; };
    for (let k = Math.ceil((s0 - LAMPS / 2) / LAMPS); k * LAMPS + LAMPS / 2 < s1; k++) { const [x, z] = spot(k * LAMPS + LAMPS / 2, -1, 0.7); if (!clear(x, z, 0.1) || this.blocked(x, z)) continue; const tall = rank < 4 ? 1 : 0.75, yaw = Math.atan2(-st.tx[i], -st.tz[i]); add('single', x, 1.25, z, yaw, tall, tall, tall); glows.push(x - st.tz[i] * REACH * tall - ox, 1.2 + LAMP_H * tall + this.island!.ground.at(x, z), z + st.tx[i] * REACH * tall - oz); }
    const every = rank < 4 ? 12 : 17; for (let k = Math.ceil(s0 / every); k * every < s1; k++) for (const side of [-1, 1]) { const r = rnd(), size = 0.62 + rnd() * 0.35, turn = rnd() * 6.3, tint = leaf(); if (r < 0.3 || Math.abs(((k * every) % LAMPS) - LAMPS / 2) < 3) continue; const [x, z] = spot(k * every, side, VERGE + r * 0.8); if (clear(x, z, 1.4) && !this.blocked(x, z) && this.dry(x, z)) add(r > 0.62 ? 'rain' : 'tall', x, GRASS, z, turn, size, size, size, tint); }
  }
  private dry(x: number, z: number) { return !this.island || this.island.cover(x, z) !== LAND.water; }
  /** Near an overhead sign on either side of the median, where a tree would hide it: 95 m before it, 20 m after. */
  private signed(x: number, z: number): boolean {
    this.boards ??= this.net.exits.flatMap(e => [e.s - 40, e.s - 480].filter(s => s > 40).map(s => frameAt(e.strip, s)));
    return this.boards.some(f => { const dx = f.x - x, dz = f.z - z, on = dx * f.tx + dz * f.tz; return on > -20 && on < 95 && Math.abs(dx * -f.tz + dz * f.tx) < 24; });
  }
  private boards: Frame[] | null = null;
  /** Set by the buildings, so trees do not grow through them. */
  blocked: (x: number, z: number) => boolean = () => false;
  night(n: number) { this.head.color.setRGB(0.75 + n * 2.4, 0.74 + n * 1.6, 0.7 + n * 0.7); this.glow.opacity = n * 0.6; this.glow.visible = n > 0; }
  /** budget: most cells to build now. */
  update(x: number, z: number, draw: number, density: number, budget = 1) {
    const reach = draw + CELL * 0.71, want: [number, string][] = [], n = Math.ceil(reach / CELL), cx = Math.floor(x / CELL), cz = Math.floor(z / CELL);
    for (let a = cx - n; a <= cx + n; a++) for (let b = cz - n; b <= cz + n; b++) { const k = `${a},${b}`, d = Math.hypot((a + 0.5) * CELL - x, (b + 0.5) * CELL - z); if (d < reach && !this.tiles.has(k) && this.cells.has(k) && (!this.island || this.island.covers((a + 0.5) * CELL, (b + 0.5) * CELL, CELL / 2))) want.push([d, k]); }
    want.sort((p, q) => p[0] - q[0]); for (const [, k] of want.slice(0, budget)) { const t = this.build(k); this.tiles.set(k, t); this.group.add(t.group); }
    for (const [k, t] of this.tiles) {
      const d = Math.hypot(t.x - x, t.z - z); t.group.visible = d < reach; for (const m of t.plants) m.count = Math.floor(m.instanceMatrix.count * density);
      if (this.solids && d < 420 && t.shown !== density) { t.shown = density; this.solids.set(t, [...t.lamps, ...t.trunks.flatMap(l => l.slice(0, Math.floor(l.length * density)))]); } // only the trees that are drawn
      if (d > reach + CELL) { this.group.remove(t.group); this.solids?.drop(t); for (const o of t.group.children) { if (o instanceof THREE.InstancedMesh) o.dispose(); else if (o instanceof THREE.Points) o.geometry.dispose(); } this.tiles.delete(k); }
    }
  }
}

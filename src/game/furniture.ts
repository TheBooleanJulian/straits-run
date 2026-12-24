// What stands along the streets: working traffic lights, bus shelters, covered footbridges and railway viaducts, all where the map has them.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { matt } from '../core/surface.ts';
import type { Island, Listener, Square } from './island.ts';
import { covers, PLOT } from './depot.ts';
import type { Deck } from './mapfile.ts';
import { GRASS } from '../roads/land.ts';
import { concreteMaterial } from '../roads/material.ts';

/** Seconds: each of a junction's two turns has green, then amber, then everyone waits a moment. */
export const GREEN = 20, AMBER = 3, CLEAR = 2, TURN = GREEN + AMBER + CLEAR;
/** 0 red, 1 amber, 2 green, for one junction's turn at this moment. */
export function lightAt(clock: number, group: number, axis: number): 0 | 1 | 2 { const t = (((clock + group * 7.3 - axis * TURN) % (TURN * 2)) + TURN * 2) % (TURN * 2); return t < GREEN ? 2 : t < GREEN + AMBER ? 1 : 0; }

const RED = new THREE.Color(3.2, 0.12, 0.06), YELLOW = new THREE.Color(3, 1.5, 0.08), GO = new THREE.Color(0.1, 2.6, 1.0), OFF = new THREE.Color(0.02, 0.02, 0.02);
const box = (w: number, h: number, d: number, x: number, y: number, z: number, r = 0) => { const g = new THREE.BoxGeometry(w, h, d); if (r) g.rotateX(r); g.translate(x, y, z); return g; };
/** Origin at the foot, facing +z: the driver it stops looks at that side. The arm, on the taller kind, reaches over the road to the right (-x seen from here is left). */
function pole() { return mergeGeometries([new THREE.CylinderGeometry(0.07, 0.09, 3.3, 8).translate(0, 1.65, 0), box(0.34, 1.02, 0.24, 0, 2.95, 0.05), box(0.5, 1.2, 0.03, 0, 2.95, 0.0)]); }
function shelter() { return { steel: mergeGeometries([-2.2, 2.2].flatMap(x => [box(0.12, 2.5, 0.12, x, 1.25, -0.55), box(0.1, 0.1, 1.7, x, 2.5, 0.1)])), roof: mergeGeometries([box(5.4, 0.12, 2.1, 0, 2.62, 0.15), box(3.4, 0.08, 0.42, 0, 0.5, -0.45), box(0.08, 0.5, 0.36, -1.4, 0.25, -0.45), box(0.08, 0.5, 0.36, 1.4, 0.25, -0.45)]), sign: mergeGeometries([new THREE.CylinderGeometry(0.04, 0.04, 2.7, 6).translate(3.3, 1.35, 0.7), box(0.62, 0.62, 0.05, 3.3, 2.75, 0.7)]) }; }

interface Live { group: THREE.Group; lamps: THREE.InstancedMesh | null; heads: { group: number; axis: number; was: number }[]; decks: { m: THREE.Mesh; x: number; z: number }[]; x: number; z: number }
export class Furniture implements Listener {
  readonly group = new THREE.Group(); clock = 0; private live = new Map<string, Live>(); private wait: Square[] = []; private todo: (() => void)[] = []; private island: Island;
  private mats = { steel: matt({ color: 0x565c62 }), dark: matt({ color: 0x1d2126 }), roof: matt({ color: 0xb9bfc4 }), sign: matt({ color: 0x1f5fa8 }), lamp: new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), solid: concreteMaterial() }; private shapes = { pole: pole(), ...shelter(), lens: new THREE.CircleGeometry(0.13, 14) };
  constructor(island: Island) { this.island = island; }
  add(s: Square) { this.wait.push(s); }
  drop(s: Square) { this.wait = this.wait.filter(o => o !== s); const l = this.live.get(s.key); if (!l) return; this.group.remove(l.group); l.group.traverse(o => { if (o instanceof THREE.InstancedMesh) o.dispose(); else if (o instanceof THREE.Mesh) o.geometry.dispose(); }); this.live.delete(s.key); }
  private build(s: Square) {
    const g = new THREE.Group(), land = this.island.ground, up = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1), inst = (geo: THREE.BufferGeometry, mat: THREE.Material, ms: THREE.Matrix4[], shadow = true) => { if (!ms.length) return null; const m = new THREE.InstancedMesh(geo, mat, ms.length); ms.forEach((x, i) => m.setMatrixAt(i, x)); m.castShadow = shadow; m.computeBoundingSphere(); g.add(m); return m; };
    const place = (x: number, y: number, z: number, yaw: number) => new THREE.Matrix4().compose(new THREE.Vector3(x - s.x, y, z - s.z), q.setFromAxisAngle(up, yaw), one), poles: THREE.Matrix4[] = [], lenses: THREE.Matrix4[] = [], heads: Live['heads'] = [];
    for (const l of s.tile.signals) { const floor = this.floor(l.x, l.z), m = place(l.x, floor, l.z, l.yaw + Math.PI); poles.push(m); heads.push({ group: l.group, axis: l.axis, was: -1 }); for (let k = 0; k < 3; k++) lenses.push(m.clone().multiply(new THREE.Matrix4().makeTranslation(0, 3.27 - k * 0.32, 0.185))); }
    inst(this.shapes.pole, this.mats.dark, poles); const lamps = inst(this.shapes.lens, this.mats.lamp, lenses, false); if (lamps) for (let i = 0; i < lenses.length; i++) lamps.setColorAt(i, OFF);
    const stops = s.tile.stops.flatMap(o => { const near = this.island.all.at(o.x, o.z, 14).filter(h => h.strip.street && Math.abs(h.strip.up[h.i] - 1.2) < 1).sort((a, b) => Math.abs(a.lateral) - a.strip.half[a.i] - Math.abs(b.lateral) + b.strip.half[b.i])[0]; if (!near) return []; const st = near.strip, i = near.i, side = near.lateral < 0 || st.street!.one ? -1 : 1, off = (st.half[i] + 3.1) * side, x = st.x[i] - st.tz[i] * off, z = st.z[i] + st.tx[i] * off; if (this.island.all.at(x, z, 1.2).length) return []; return [place(x, land.at(x, z) + 1.3, z, Math.atan2(st.tz[i] * side, -st.tx[i] * side))]; });
    inst(this.shapes.steel, this.mats.steel, stops); inst(this.shapes.roof, this.mats.roof, stops); inst(this.shapes.sign, this.mats.sign, stops);
    // Bridges in blocks of 400 m, so only those nearby are drawn.
    const near = new Map<string, Deck[]>(), decks: Live['decks'] = []; for (const d of s.tile.decks) { const [x, z] = d.pts[d.pts.length >> 1], k = `${Math.floor(x / 400)},${Math.floor(z / 400)}`, l = near.get(k); if (l) l.push(d); else near.set(k, [d]); }
    this.todo.push(...[...near].map(([k, list]) => () => { if (!this.live.has(s.key)) return; const geo = this.decks(list, s.x, s.z); if (!geo) return; const m = new THREE.Mesh(geo, this.mats.solid), [a, b] = k.split(',').map(Number); m.castShadow = m.receiveShadow = true; g.add(m); decks.push({ m, x: (a + 0.5) * 400, z: (b + 0.5) * 400 }); }));
    g.position.set(s.x, 0, s.z); this.group.add(g); this.live.set(s.key, { group: g, lamps, heads, decks, x: s.x + 1000, z: s.z + 1000 });
  }
  private floor(x: number, z: number) { const near = this.island.all.at(x, z, 2.5).filter(h => h.strip.street)[0]; return near ? near.y + 0.1 : this.island.ground.at(x, z) + GRASS; }
  /** Footbridges with railings, a roof and stairs at both ends; viaducts with parapets. Both on pillars that keep off the road. */
  private decks(list: Deck[], ox: number, oz: number): THREE.BufferGeometry | null {
    const pos: number[] = [], nor: number[] = [], col: number[] = [], idx: number[] = [], land = this.island.ground; type V = [number, number, number];
    const quad = (a: V, b: V, c: V, d: V, tone: number) => { const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2]; const n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx], l = Math.hypot(...n) || 1, k = pos.length / 3; for (const p of [a, b, c, d]) { pos.push(...p); nor.push(n[0] / l, n[1] / l, n[2] / l); col.push(tone, tone, tone * 0.96); } idx.push(k, k + 1, k + 2, k, k + 2, k + 3); };
    /** A beam between two points, from side to side and from bottom to top, open at the ends. */
    const beam = (a: V, b: V, tx: number, tz: number, l: number, r: number, lo: number, hi: number, tone: number) => { const p = (o: V, s: number, y: number): V => [o[0] - tz * s, o[1] + y, o[2] + tx * s], [a0, a1, a2, a3] = [p(a, l, lo), p(a, r, lo), p(a, r, hi), p(a, l, hi)], [b0, b1, b2, b3] = [p(b, l, lo), p(b, r, lo), p(b, r, hi), p(b, l, hi)]; quad(a3, a2, b2, b3, tone); quad(a1, a0, b0, b1, tone * 0.65); quad(a0, a3, b3, b0, tone * 0.85); quad(a2, a1, b1, b2, tone * 0.85); };
    const pillar = (x: number, z: number, top: number, w: number) => { const foot = land.at(x, z) + 0.4, p = (a: number, b: number, y: number): V => [x - ox + a * w, y, z - oz + b * w]; for (const [a, b, c, d] of [[1, -1, -1, -1], [1, 1, 1, -1], [-1, 1, 1, 1], [-1, -1, -1, 1]]) quad(p(a, b, foot), p(c, d, foot), p(c, d, top), p(a, b, top), 0.62); };
    for (const d of list) { const w = d.wide / 2, P = d.pts.map(([x, z, h]): V => [x - ox, h + land.at(x, z), z - oz]); /* a bridge that lies level over water has rails, but no roof or pillars */ const raised = d.rail || d.pts.some(p => p[2] > 3); let run = 0, next = d.rail ? 14 : 4; for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i], len = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1, tx = (b[0] - a[0]) / len, tz = (b[2] - a[2]) / len;
        if (d.rail) { beam(a, b, tx, tz, -w, w, -0.9, -0.3, 0.68); beam(a, b, tx, tz, -w * 0.5, w * 0.5, -2.1, -0.9, 0.6); for (const s of [-1, 1]) beam(a, b, tx, tz, s * w - 0.12, s * w + 0.12, -0.3, 0.9, 0.76); for (const s of [-1.3, 1.3]) for (const r of [-0.72, 0.72]) beam(a, b, tx, tz, s * w * 0.5 + r - 0.04, s * w * 0.5 + r + 0.04, -0.3, -0.12, 0.25); }
        else { beam(a, b, tx, tz, -w, w, -0.45, 0, 0.66); for (const s of [-1, 1]) { beam(a, b, tx, tz, s * w - 0.05, s * w + 0.05, 0, 0.35, 0.72); beam(a, b, tx, tz, s * w - 0.04, s * w + 0.04, 0.95, 1.08, 0.5); } if (raised) beam(a, b, tx, tz, -w - 0.3, w + 0.3, 2.65, 2.78, 0.8); }
        for (; next < run + len; next += d.rail ? 32 : raised ? 14 : 3) { const t = (next - run) / len, x = a[0] + (b[0] - a[0]) * t + ox, z = a[2] + (b[2] - a[2]) * t + oz; if (raised && !covers(PLOT, x, z, 0.5) && !this.island.all.at(x, z, d.rail ? 0.9 : 0.4).length) pillar(x, z, a[1] + (b[1] - a[1]) * t - (d.rail ? 2.0 : 0.4), d.rail ? 0.85 : 0.28); if (!d.rail) for (const s of [-1, 1]) { const px = x - tz * s * w, pz = z + tx * s * w, y = a[1] + (b[1] - a[1]) * t; beam([px - ox, y, pz - oz], [px - ox + tx * 0.08, y, pz - oz + tz * 0.08], tx, tz, -0.04, 0.04, 0, raised ? 2.7 : 1, 0.5); } } run += len; }
      if (!d.rail && P.length > 1) for (const [e, o] of [[P[0], P[1]], [P[P.length - 1], P[P.length - 2]]]) { // stairs run on from the end where that is clear, else turn along the road
        const len = Math.hypot(e[0] - o[0], e[2] - o[2]) || 1, fx = (e[0] - o[0]) / len, fz = (e[2] - o[2]) / len, rise = e[1] - land.at(e[0] + ox, e[2] + oz) - GRASS; if (rise < 2) continue; const long = rise * 1.7, way = [[fx, fz], [-fz, fx], [fz, -fx]].find(([a, b]) => [0.25, 0.5, 0.75, 1].every(t => !covers(PLOT, e[0] + ox + a * (long * t + w), e[2] + oz + b * (long * t + w), w + 0.5) && !this.island.all.at(e[0] + ox + a * (long * t + w), e[2] + oz + b * (long * t + w), w).length)); if (!way) continue;
        const start: V = [e[0] + way[0] * (way[0] === fx ? 0 : w), e[1], e[2] + way[1] * (way[1] === fz ? 0 : w)], foot: V = [start[0] + way[0] * long, e[1] - rise, start[2] + way[1] * long]; beam(start, foot, way[0], way[1], -w, w, -0.4, 0, 0.64); for (const s of [-1, 1]) beam(start, foot, way[0], way[1], s * w - 0.05, s * w + 0.05, 0, 1.05, 0.55); beam(start, foot, way[0], way[1], -w - 0.3, w + 0.3, 2.65, 2.78, 0.8); } }
    if (!idx.length) return null; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); return g;
  }
  private ticked = -1;
  update(dt: number, x: number, z: number, draw: number) {
    this.clock += dt; this.todo.shift()?.(); const s = this.wait.findIndex(() => !this.island.busy); if (s >= 0) this.build(this.wait.splice(s, 1)[0]);
    const tick = Math.floor(this.clock * 4), turn = tick !== this.ticked; this.ticked = tick;
    for (const l of this.live.values()) { const d = Math.hypot(l.x - x, l.z - z) - 1414; l.group.visible = d < draw; for (const o of l.decks) o.m.visible = Math.hypot(o.x - x, o.z - z) < Math.min(draw, 1000) + 280; if (!turn || !l.lamps || d > 300) continue; let changed = false; l.heads.forEach((h, i) => { const now = lightAt(this.clock, h.group, h.axis); if (now === h.was) return; h.was = now; changed = true; l.lamps!.setColorAt(i * 3, now === 0 ? RED : OFF); l.lamps!.setColorAt(i * 3 + 1, now === 1 ? YELLOW : OFF); l.lamps!.setColorAt(i * 3 + 2, now === 2 ? GO : OFF); }); if (changed) l.lamps.instanceColor!.needsUpdate = true; }
  }
}

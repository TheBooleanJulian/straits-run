import type RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import { KIND, type Building } from './cityfile.ts';
import { FLAG } from './netfile.ts';
import { LAND, type Box } from './mapfile.ts';
import type { Island, Listener, Square } from './island.ts';
import { solids } from '../roads/collision.ts';
import { GRASS } from '../roads/land.ts';
import { concreteMaterial } from '../roads/material.ts';
import { BLOCKS, buildStreets, cut, type Run, type StreetMesh } from '../roads/street-chunk.ts';
import { railMaterial, streetMaterial } from '../roads/street-material.ts';

const CELL = BLOCKS, SOLID = 200, PATCH = 64, FINE = 8;
/** How far a car settles into water, in metres: up to its doors. */
const WADE = 0.9;
interface Cell { runs: Run[]; boxes: Box[]; x: number; z: number; live: { group: THREE.Group; data: StreetMesh; body: RAPIER.RigidBody | null } | null }

/** Draws the streets near the car and makes them, and the open ground round it, solid. */
export class StreetWorld implements Listener {
  readonly group = new THREE.Group(); private cells = new Map<string, Cell>(); private patches = new Map<string, RAPIER.RigidBody>();
  private mats = { road: streetMaterial(), patch: streetMaterial(true), rail: railMaterial(), solid: concreteMaterial(), glow: new THREE.MeshBasicMaterial({ color: 0xfff1d0, fog: false }) }; private island: Island; private physics: RAPIER.World;
  /** Buildings near a spot, whose walls stop a car. */
  walls: { round(x: number, z: number): Building[] } | null = null;
  constructor(island: Island, physics: RAPIER.World) { this.island = island; this.physics = physics; }
  get count() { let n = 0; for (const c of this.cells.values()) if (c.live) n++; return n; }
  private cell(key: string) { let c = this.cells.get(key); if (!c) { const [a, b] = key.split(',').map(Number); this.cells.set(key, (c = { runs: [], boxes: [], x: (a + 0.5) * CELL, z: (b + 0.5) * CELL, live: null })); } if (c.live) this.scrap(c); return c; }
  add(s: Square) { cut(s.strips, (key, r) => this.cell(key).runs.push(r)); for (const b of s.tile.boxes ?? []) this.cell(`${Math.floor(b.x / CELL)},${Math.floor(b.z / CELL)}`).boxes.push(b); }
  drop(s: Square) { const gone = new Set(s.strips), old = new Set(s.tile.boxes), keys = new Set<string>(); for (const b of old) keys.add(`${Math.floor(b.x / CELL)},${Math.floor(b.z / CELL)}`); cut(s.strips, key => keys.add(key)); for (const key of keys) { const c = this.cells.get(key); if (!c) continue; this.scrap(c); c.runs = c.runs.filter(r => !gone.has(r.strip)); c.boxes = c.boxes.filter(b => !old.has(b)); if (!c.runs.length && !c.boxes.length) this.cells.delete(key); } }
  private scrap(c: Cell) { if (!c.live) return; this.group.remove(c.live.group); for (const m of c.live.group.children) (m as THREE.Mesh).geometry.dispose(); if (c.live.body) this.physics.removeRigidBody(c.live.body); c.live = null; }
  private build(c: Cell) {
    const data = buildStreets(c.runs, this.island.all, c.x, c.z, c.boxes, (x, z) => this.island.cover(x, z) === LAND.water), group = new THREE.Group(); group.position.set(c.x, 0, c.z);
    const add = (mat: THREE.Material, idx: number[], attrs: Record<string, [number[], number]>, shadow: boolean) => { if (!idx.length) return; const g = new THREE.BufferGeometry(); for (const [k, [v, n]] of Object.entries(attrs)) g.setAttribute(k, new THREE.Float32BufferAttribute(v, n)); g.setIndex(idx); const o = new THREE.Mesh(g, mat); o.receiveShadow = true; o.castShadow = shadow; o.matrixAutoUpdate = false; group.add(o); };
    const r = data.road, s = data.solid, l = data.glow, grey = (t: number[]) => t.flatMap(v => [v * 0.98, v * 0.97, v * 0.93]);
    add(this.mats.road, r.idx, { position: [r.pos, 3], normal: [r.nor, 3], uv: [r.uv, 2], lane: [r.lane, 4], join: [r.join, 4], open: [r.open, 1] }, false); add(this.mats.solid, s.idx, { position: [s.pos, 3], normal: [s.nor, 3], color: [grey(s.tone), 3] }, true); add(this.mats.glow, l.idx, { position: [l.pos, 3], normal: [l.nor, 3], color: [grey(l.tone), 3] }, false);
    const h = data.patch, f = data.rail; add(this.mats.patch, h.idx, { position: [h.pos, 3], normal: [h.nor, 3], uv: [h.uv, 2], mark: [h.mark, 4] }, false); add(this.mats.rail, f.idx, { position: [f.pos, 3], normal: [f.nor, 3], uv: [f.uv, 2] }, true);
    this.group.add(group); c.live = { group, data, body: null };
  }
  /** Is there a road in a cutting here, with nothing over it? */
  private open(x: number, z: number, room: number) { return this.island.all.at(x, z, room).some(h => h.strip.up[h.i] < 0.95 && !(h.strip.flags[h.i] & FLAG.roof)); }
  update(x: number, z: number, draw: number, budget: number) {
    const want: [number, Cell][] = [], n = Math.ceil(draw * 1.15 / CELL) + 1, cx = Math.floor(x / CELL), cz = Math.floor(z / CELL);
    for (const c of this.cells.values()) if (c.live) { const d = Math.hypot(c.x - x, c.z - z); if (d > draw * 1.15 + CELL) this.scrap(c); else if (c.live.body && d > SOLID * 1.5 + CELL) { this.physics.removeRigidBody(c.live.body); c.live.body = null; } }
    for (let a = cx - n; a <= cx + n; a++) for (let b = cz - n; b <= cz + n; b++) { const c = this.cells.get(`${a},${b}`); if (!c) continue; const d = Math.hypot(c.x - x, c.z - z); if (!c.live) { if (d < draw + CELL * 0.7 && this.island.covers(c.x, c.z, CELL)) want.push([d, c]); } else if (!c.live.body && d < SOLID + CELL * 0.7) c.live.body = solids(this.physics, c.live.data, c.x, c.z); }
    want.sort((p, q) => p[0] - q[0]); want.forEach(([d, c], k) => { if (k < budget || d < SOLID) this.build(c); });
    // The ground itself, in small patches, with holes where a road runs in a cutting.
    const m = Math.ceil(SOLID / PATCH), px = Math.floor(x / PATCH), pz = Math.floor(z / PATCH); let made = 0; for (let r = 0; r <= m; r++) for (let a = px - r; a <= px + r; a++) for (let b = pz - r; b <= pz + r; b++) { if (Math.max(Math.abs(a - px), Math.abs(b - pz)) !== r || (r > 1 && made > 1)) continue; const key = `${a},${b}`; if (this.patches.has(key) || !this.island.covers(a * PATCH, b * PATCH, PATCH)) continue; made++; this.patches.set(key, this.lay(a * PATCH, b * PATCH)); }
    for (const [key, body] of this.patches) { const [a, b] = key.split(',').map(Number); if (Math.max(Math.abs(a - px), Math.abs(b - pz)) > m + 2) { this.physics.removeRigidBody(body); this.patches.delete(key); } }
  }
  private lay(x: number, z: number): RAPIER.RigidBody {
    const sea = (px: number, pz: number) => [-1, 1].every(i => [-1, 1].every(j => this.island.cover(px + i, pz + j) === LAND.water)), k = PATCH / FINE, v: number[] = [], i: number[] = [], land = this.island.ground, any = this.open(x + PATCH / 2, z + PATCH / 2, PATCH * 0.75); for (let b = 0; b <= k; b++) for (let a = 0; a <= k; a++) v.push(a * FINE, land.at(x + a * FINE, z + b * FINE) + GRASS - (sea(x + a * FINE, z + b * FINE) ? WADE : 0), b * FINE);
    for (let b = 0; b < k; b++) for (let a = 0; a < k; a++) { if (any && this.open(x + (a + 0.5) * FINE, z + (b + 0.5) * FINE, FINE * 0.55)) continue; const q = b * (k + 1) + a; i.push(q, q + k + 1, q + 1, q + 1, q + k + 1, q + k + 2); }
    // The walls of the buildings whose outline starts in this patch.
    const w = { v: [] as number[], i: [] as number[] }, seen = new Set<Building>(); if (this.walls) for (const a of [0, PATCH / 2, PATCH - 0.01]) for (const b of [0, PATCH / 2, PATCH - 0.01]) for (const o of this.walls.round(x + a, z + b)) { const r = o.ring; if (seen.has(o) || o.kind === KIND.canopy || (o.base ?? 0) > 3 || Math.floor(r[0] / PATCH) * PATCH !== x || Math.floor(r[1] / PATCH) * PATCH !== z) continue; seen.add(o); const lo = land.at(r[0], r[1]) - 2, n = r.length / 2, k0 = w.v.length / 3; for (let q = 0; q < n; q++) w.v.push(r[q * 2] - x, lo, r[q * 2 + 1] - z, r[q * 2] - x, lo + 9, r[q * 2 + 1] - z); for (let q = 0; q < n; q++) { const p = k0 + q * 2, m = k0 + ((q + 1) % n) * 2; w.i.push(p, m + 1, m, p, p + 1, m + 1); } }
    return solids(this.physics, { floor: { v, i }, walls: w }, x, z);
  }
}

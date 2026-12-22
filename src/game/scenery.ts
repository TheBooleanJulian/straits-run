import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { LAMP_EVERY, type Strip } from '../roads/strip.ts';
import { blockMaterial } from './buildings.ts';
import { bush, foliageMaterial, rainTree, random, tallTree } from './foliage.ts';
import type { Network } from './network.ts';

const CELL = 600, LAMP_H = 10;
/** Street lamp, foot at the origin, arm along +x. Double lamps stand in the median. */
function lampShape(double: boolean) {
  const pole = new THREE.CylinderGeometry(0.07, 0.13, LAMP_H, 8); pole.translate(0, LAMP_H / 2, 0); const parts: THREE.BufferGeometry[] = [pole];
  for (const d of double ? [-1, 1] : [1]) { const arm = new THREE.CylinderGeometry(0.045, 0.06, 2.6, 6); arm.rotateZ(Math.PI / 2 + 0.1 * d); arm.translate(d * 1.25, LAMP_H + 0.02, 0); parts.push(arm); }
  return mergeGeometries(parts);
}
function headShape(double: boolean) { return mergeGeometries((double ? [-1, 1] : [1]).map(d => { const h = new THREE.BoxGeometry(0.95, 0.13, 0.32); h.translate(d * 2.7, LAMP_H + 0.1, 0); return h; })); }
function glowTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d')!, r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  for (let i = 0; i <= 10; i++) r.addColorStop(i / 10, `rgba(255,176,92,${(0.85 * (1 - i / 10) ** 3.2).toFixed(3)})`); g.fillStyle = r; g.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

interface Plant { m: THREE.Matrix4; c: THREE.Color }
interface Cell { x: number; z: number; rain: Plant[]; tall: Plant[]; bushes: Plant[]; double: Plant[]; single: Plant[]; blocks: Plant[]; caps: Plant[]; glows: number[] }
interface Tile { x: number; z: number; group: THREE.Group; plants: THREE.InstancedMesh[] }

/** Trees, lamps and simplified housing blocks. Positions are invented: none of this is mapped from real buildings. */
export class Scenery {
  readonly group = new THREE.Group();
  private tiles: Tile[] = [];
  private head = new THREE.MeshBasicMaterial({ color: 0xffffff });
  private glow = new THREE.PointsMaterial({ map: glowTexture(), size: 7, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 });

  constructor(net: Network) {
    const rnd = random(1965), clear = (x: number, z: number, m: number) => net.index.at(x, z, m).length === 0;
    const cells = new Map<string, Cell>();
    const cell = (x: number, z: number) => { const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL), k = `${cx},${cz}`; let c = cells.get(k); if (!c) cells.set(k, (c = { x: (cx + 0.5) * CELL, z: (cz + 0.5) * CELL, rain: [], tall: [], bushes: [], double: [], single: [], blocks: [], caps: [], glows: [] })); return c; };
    const q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), s = new THREE.Vector3(), white = new THREE.Color(1, 1, 1);
    const add = (kind: 'rain' | 'tall' | 'bushes' | 'double' | 'single' | 'blocks' | 'caps', x: number, y: number, z: number, yaw: number, sx: number, sy: number, sz: number, c = white) => { const t = cell(x, z); t[kind].push({ m: new THREE.Matrix4().compose(v.set(x - t.x, y, z - t.z), q.setFromAxisAngle(up, yaw), s.set(sx, sy, sz)), c }); };
    const leaf = () => new THREE.Color().setHSL(0.24 + rnd() * 0.07, 0.12, 0.72 + rnd() * 0.22);
    const petals = [0xc23d80, 0xd0669c, 0xa53a78, 0xd884ae].map(c => new THREE.Color(c)), hedge = new THREE.Color(0x5f7a42);
    const tones = [0xf1ebdf, 0xe6d8c4, 0xd8e0e3, 0xefdfd0, 0xdfe5d5].map(c => new THREE.Color(c)), taken: [number, number, number][] = [];

    // The shader lights the road every LAMP_EVERY samples, so the posts stand at the same samples.
    const lamps = (st: Strip) => { for (let i = 0; i < st.n; i += LAMP_EVERY) {
      if (st.tunnel && i >= st.tunnel[0] - 2 && i <= st.tunnel[1] + 2) continue;
      const side = st.lamps!.side, off = side > 0 ? st.half[i] + 1.5 : -st.half[i] - 0.8, x = st.x[i] - st.tz[i] * off, z = st.z[i] + st.tx[i] * off, y = st.y[i];
      if (net.index.at(x, z, side > 0 ? 0 : 0.3).length || net.index.at(x, z, 4).some(h => h.y > y + 3)) continue;
      const yaw = Math.atan2(-st.tx[i], -st.tz[i]), rx = -st.tz[i], rz = st.tx[i], foot = side > 0 ? -0.1 : Math.min(0, -y); // edge lamps stand on the ground
      add(side > 0 ? 'double' : 'single', x, y + foot, z, yaw, 1, side > 0 || y < 0 ? 1 : (LAMP_H + y) / LAMP_H, 1);
      const c = cell(x, z); for (const d of side > 0 ? [-1, 1] : [1]) c.glows.push(x + rx * d * 2.7 - c.x, y + LAMP_H - 0.1, z + rz * d * 2.7 - c.z);
    } };
    for (const st of net.strips) if (st.lamps?.posts) lamps(st);

    for (const line of Object.values(net.centre)) for (let i = 4; i < line.length - 4; i++) {
      const [x, z] = line[i], dx = line[i + 1][0] - line[i - 1][0], dz = line[i + 1][1] - line[i - 1][1], d = Math.hypot(dx, dz), rx = -dz / d, rz = dx / d, yaw = Math.atan2(-rz, rx), along = yaw + Math.PI / 2;
      const beds = Math.sin(i * 0.045) + Math.sin(i * 0.017 + 2);
      if (beds > -0.3 && i % LAMP_EVERY !== 0 && clear(x, z, 0) && net.index.at(x, z, 3).length > 1 && net.index.at(x, z, 3).every(h => h.y < 1.5 && h.y > 0.9)) add('bushes', x, 1, z, along, 1.05, 0.8 + rnd() * 0.45, 0.8, beds > 0.9 ? hedge : petals[Math.floor((i * 0.05) % 4)]);
      for (const side of [-1, 1]) {
        const off = side * (18.6 + rnd() * 1.2), bx = x + rx * off, bz = z + rz * off;
        if (Math.sin(i * 0.03 + side) > -0.2 && clear(bx, bz, 1.2)) add('bushes', bx, 0, bz, along, 1.3, 1.5 + rnd() * 0.9, 1.4, rnd() < 0.22 ? petals[0] : hedge);
      }
      if (i % 3 === 0) for (const side of [-1, 1]) for (const o of [25, 36]) {
        if (rnd() < 0.34) continue; const off = side * (o + rnd() * 8), tx = x + rx * off, tz = z + rz * off, k = 0.8 + rnd() * 0.5;
        if (clear(tx, tz, 5)) add(rnd() < 0.6 ? 'rain' : 'tall', tx, 0, tz, rnd() * 6.3, k, k * (0.9 + rnd() * 0.25), k, leaf());
      }
      if (i % 12 === 0) for (const side of [-1, 1]) for (const o of [80, 155, 240]) {
        if (rnd() < 0.35) continue;
        const off = side * (o + rnd() * 25), bx = x + rx * off, bz = z + rz * off, len = 38 + rnd() * 50, tall = (11 + Math.floor(rnd() * 9)) * 3, turn = yaw + (rnd() < 0.5 ? 0 : Math.PI / 2), r = len / 2 + 9;
        if (!clear(bx, bz, r + 8) || taken.some(t => Math.hypot(t[0] - bx, t[1] - bz) < t[2] + r)) continue;
        taken.push([bx, bz, r]); const tone = tones[Math.floor(rnd() * tones.length)]; add('blocks', bx, 0, bz, turn, len, tall, 12, tone);
        for (const e of [-0.3, 0.3]) add('caps', bx + Math.cos(turn) * len * e, tall, bz - Math.sin(turn) * len * e, turn, 7, 4.2, 8, tone); // lift and tank rooms
        add('caps', bx, tall, bz, turn, len + 0.6, 0.7, 12.6, tone);
      }
    }
    const leaves = foliageMaterial(), steel = new THREE.MeshLambertMaterial({ color: 0x9aa0a6 }), wall = blockMaterial(), roof = new THREE.MeshLambertMaterial({ color: 0xb9b5ab }), box = new THREE.BoxGeometry(1, 1, 1); box.translate(0, 0.5, 0);
    const shapes = { rain: rainTree(), tall: tallTree(), bushes: bush(), double: lampShape(true), single: lampShape(false) }, heads = { double: headShape(true), single: headShape(false) };
    for (const c of cells.values()) {
      const g = new THREE.Group(), plants: THREE.InstancedMesh[] = []; g.position.set(c.x, 0, c.z);
      const inst = (geo: THREE.BufferGeometry, mat: THREE.Material | THREE.Material[], ps: Plant[], shadow = true, tinted = true) => {
        if (!ps.length) return null; const m = new THREE.InstancedMesh(geo, mat, ps.length); ps.forEach((p, i) => { m.setMatrixAt(i, p.m); if (tinted) m.setColorAt(i, p.c); });
        m.computeBoundingSphere(); m.castShadow = shadow; g.add(m); return m;
      };
      // Shuffled so that lower settings thin the planting evenly.
      for (const k of ['rain', 'tall', 'bushes'] as const) { const ps = c[k]; for (let i = ps.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [ps[i], ps[j]] = [ps[j], ps[i]]; } const m = inst(shapes[k], leaves, ps, k !== 'bushes'); if (m) plants.push(m); }
      for (const k of ['double', 'single'] as const) { inst(shapes[k], steel, c[k], true, false); inst(heads[k], this.head, c[k], false, false); }
      inst(box, [wall, wall, roof, roof, wall, wall], c.blocks, false); inst(box, roof, c.caps, false);
      if (c.glows.length) { const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.Float32BufferAttribute(c.glows, 3)); g.add(new THREE.Points(pg, this.glow)); }
      this.group.add(g); this.tiles.push({ x: c.x, z: c.z, group: g, plants });
    }
  }
  night(n: number) { this.head.color.setRGB(0.75 + n * 2.4, 0.74 + n * 1.6, 0.7 + n * 0.7); this.glow.opacity = n * 0.6; this.glow.visible = n > 0; }
  update(x: number, z: number, draw: number, density: number) {
    for (const t of this.tiles) {
      t.group.visible = Math.hypot(t.x - x, t.z - z) < draw + CELL * 0.71;
      for (const m of t.plants) m.count = Math.floor(m.instanceMatrix.count * density);
    }
  }
}

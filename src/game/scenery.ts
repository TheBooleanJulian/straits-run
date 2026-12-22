import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Network } from './network.ts';

function random(seed: number) { return () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function tint(g: THREE.BufferGeometry, hex: number) {
  const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); const out = g.index ? g.toNonIndexed() : g; out.deleteAttribute('uv'); return out;
}

function treeShape() {
  const trunk = new THREE.CylinderGeometry(0.18, 0.32, 4.5, 5); trunk.translate(0, 2.2, 0);
  const parts = [tint(trunk, 0x6b5644)];
  for (const [x, y, z, r, c] of [[0, 6.3, 0, 3.3, 0x3f7a3a], [1.9, 5.5, 0.9, 2.2, 0x4a8a41], [-1.7, 5.7, -1, 2.4, 0x366e35]]) { const b = new THREE.IcosahedronGeometry(r, 1); b.scale(1, 0.62, 1); b.translate(x, y, z); parts.push(tint(b, c)); }
  return mergeGeometries(parts);
}
function lampShape() {
  const pole = new THREE.CylinderGeometry(0.07, 0.13, 10, 6); pole.translate(0, 5, 0); const arm = new THREE.BoxGeometry(5, 0.1, 0.14); arm.translate(0, 9.9, 0);
  const heads = [-2.4, 2.4].map(x => { const h = new THREE.BoxGeometry(0.9, 0.12, 0.3); h.translate(x, 9.82, 0); return tint(h, 0xf2efe2); });
  return mergeGeometries([tint(pole, 0x9aa0a6), tint(arm, 0x9aa0a6), ...heads]);
}
/** Window bands for the blocks, drawn once and shared by every block. */
function facade() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 64; const g = c.getContext('2d')!;
  g.fillStyle = '#fff'; g.fillRect(0, 0, 128, 64); g.fillStyle = '#d9d6cf'; g.fillRect(0, 50, 128, 14);
  for (let x = 6; x < 128; x += 32) { g.fillStyle = '#5d6b78'; g.fillRect(x, 14, 20, 26); g.fillStyle = '#8a97a3'; g.fillRect(x + 9, 14, 2, 26); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

interface Tile { x: number; z: number; group: THREE.Group }

/** Trees, lamps and simplified housing blocks. Positions are invented: none of this is mapped from real buildings. */
export class Scenery {
  readonly group = new THREE.Group();
  private tiles: Tile[] = [];

  constructor(net: Network) {
    const rnd = random(1965), tree = treeShape(), lamp = lampShape(), flat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
    const wall = new THREE.MeshLambertMaterial({ map: facade() }), roof = new THREE.MeshLambertMaterial({ color: 0x9c9890 });
    const clear = (x: number, z: number, m: number) => net.index.at(x, z, m).length === 0;
    const box = new THREE.BoxGeometry(1, 1, 1); box.translate(0, 0.5, 0);
    // Repeat the facade by real size: 3 m a storey, 12 m a window group.
    wall.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace('#include <uv_vertex>', `#include <uv_vertex>
#ifdef USE_INSTANCING
  vec3 size = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
  vMapUv = vec2(position.x * size.x * abs(normal.z) + position.z * size.z * abs(normal.x), position.y * size.y) / vec2(12.0, 3.0);
#endif`); };
    const tones = [0xf3efe6, 0xe9dccb, 0xdfe6e8, 0xf0e2d6, 0xe4e8dc].map(c => new THREE.Color(c));
    const cells = new Map<string, { x: number; z: number; trees: THREE.Matrix4[]; lamps: THREE.Matrix4[]; blocks: { m: THREE.Matrix4; c: THREE.Color }[] }>();
    const cell = (x: number, z: number) => { const cx = Math.floor(x / 600), cz = Math.floor(z / 600), k = `${cx},${cz}`; let c = cells.get(k); if (!c) cells.set(k, (c = { x: (cx + 0.5) * 600, z: (cz + 0.5) * 600, trees: [], lamps: [], blocks: [] })); return c; };
    const q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), s = new THREE.Vector3();
    const put = (x: number, z: number, y: number, yaw: number, sx: number, sy: number, sz: number) => { const c = cell(x, z); return new THREE.Matrix4().compose(v.set(x - c.x, y, z - c.z), q.setFromAxisAngle(up, yaw), s.set(sx, sy, sz)); };
    const taken: [number, number, number][] = [];
    for (const [id, line] of Object.entries(net.centre)) for (let i = 4; i < line.length - 4; i++) {
      const [x, z] = line[i], dx = line[i + 1][0] - line[i - 1][0], dz = line[i + 1][1] - line[i - 1][1], d = Math.hypot(dx, dz), rx = -dz / d, rz = dx / d, yaw = Math.atan2(-rz, rx);
      if (i % 10 === 0 && id === 'TPE' && !net.index.at(x, z, 4).some(h => h.y > 3)) cell(x, z).lamps.push(put(x, z, 1.1, yaw, 1, 1, 1));
      if (i % 3 === 0) for (const side of [-1, 1]) for (const o of [25, 34]) {
        if (rnd() < 0.3) continue; const off = side * (o + rnd() * 8), tx = x + rx * off, tz = z + rz * off, k = 0.75 + rnd() * 0.6;
        if (clear(tx, tz, 5)) cell(tx, tz).trees.push(put(tx, tz, 0, rnd() * 6.3, k, k, k));
      }
      if (i % 12 === 0) for (const side of [-1, 1]) for (const o of [75, 150, 235]) {
        if (rnd() < 0.35) continue;
        const off = side * (o + rnd() * 25), bx = x + rx * off, bz = z + rz * off, len = 38 + rnd() * 50, storeys = 10 + Math.floor(rnd() * 9), turn = yaw + (rnd() < 0.5 ? 0 : Math.PI / 2), r = len / 2 + 9;
        if (!clear(bx, bz, r + 8) || taken.some(t => Math.hypot(t[0] - bx, t[1] - bz) < t[2] + r)) continue;
        taken.push([bx, bz, r]); cell(bx, bz).blocks.push({ m: put(bx, bz, 0, turn, len, storeys * 3, 12), c: tones[Math.floor(rnd() * tones.length)] });
      }
    }
    for (const c of cells.values()) {
      const g = new THREE.Group(); g.position.set(c.x, 0, c.z);
      const inst = (geo: THREE.BufferGeometry, mat: THREE.Material | THREE.Material[], ms: THREE.Matrix4[], name: string) => { if (!ms.length) return null; const m = new THREE.InstancedMesh(geo, mat, ms.length); ms.forEach((x, i) => m.setMatrixAt(i, x)); m.computeBoundingSphere(); m.name = name; g.add(m); return m; };
      inst(tree, flat, c.trees, 'trees'); inst(lamp, flat, c.lamps, 'lamps');
      const b = inst(box, [wall, wall, roof, roof, wall, wall], c.blocks.map(x => x.m), 'blocks'); c.blocks.forEach((x, i) => b!.setColorAt(i, x.c));
      this.group.add(g); this.tiles.push({ x: c.x, z: c.z, group: g });
    }
  }
  update(x: number, z: number, draw: number, density: number) {
    for (const t of this.tiles) {
      t.group.visible = Math.hypot(t.x - x, t.z - z) < draw + 420;
      const trees = t.group.getObjectByName('trees') as THREE.InstancedMesh | undefined;
      if (trees) trees.count = Math.floor(trees.instanceMatrix.count * density);
    }
  }
}

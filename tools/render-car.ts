// Draws the player's car from four sides into a PNG, without a browser: `npm run render:car` (CLOSE=1 for the nose and tail up close, SIDE=1 for the side and the top, PAINT=0x... for a colour, DENT=1 to crash it first).
import { writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
(globalThis as any).document = { createElement: () => ({ width: 0, height: 0, getContext: () => new Proxy({}, { get: () => () => {} , set: () => true }) }) };
import * as THREE from 'three';
const { CarModel } = await import('@thebooleanjulian/world/vehicle/model.ts');
const { TUNER } = await import('@thebooleanjulian/world/vehicle/spec.ts');
const CLOSE = !!process.env.CLOSE, CW = 640, CH = CLOSE ? 420 : 400, COLS = 2, VIEWS: [number, number, string][] = CLOSE ? [[Math.PI, 0.05, 'front'], [0, 0.05, 'rear']] : process.env.SIDE ? [[Math.PI / 2, 0, 'side'], [Math.PI / 2, Math.PI / 2, 'top'], [Math.PI - 0.5, 0.12, 'door mirror from ahead'], [-0.35, 0.12, 'door mirror from behind']] : [[Math.PI - 0.7, 0.18, 'front three-quarter'], [-0.7, 0.18, 'rear three-quarter'], [Math.PI, 0.04, 'front'], [0, 0.04, 'rear']];
const W = CW * COLS, H = CH * Math.ceil(VIEWS.length / COLS), img = new Uint8Array(W * H * 3).fill(232), depth = new Float32Array(W * H).fill(-1e9);
const car = new CarModel(TUNER, process.env.PAINT ? Number(process.env.PAINT) : undefined);
// DENT=1: a few hard knocks to the front left and the back, as a crash would leave them, to look at the crumple zones.
if (process.env.DENT) { const hw = TUNER.body.width / 2, hl = TUNER.body.length / 2; for (let i = 0; i < 4; i++) car.dent({ x: -hw * 0.45, y: -0.1, z: -hl }, { x: 0.15, y: 0, z: 0.99 }, 0.12); for (let i = 0; i < 2; i++) car.dent({ x: hw * 0.3, y: -0.1, z: hl }, { x: 0, y: 0, z: -1 }, 0.1); }
if (process.env.BARE) { car.shed(0); car.shed(1); } // BARE=1: with both bumpers off
car.group.updateMatrixWorld(true);
const anchors = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z]) => ({ x: x * TUNER.track / 2, y: -TUNER.cgHeight + TUNER.wheelRadius + TUNER.travel * 0.5, z: z * TUNER.wheelbase / 2 }));
car.update(anchors, [0, 0, 0, 0], 0, 0, false, 0); car.group.updateMatrixWorld(true);
type T = { p: THREE.Vector3[]; c: THREE.Color };
const list: T[] = [];
car.group.traverseVisible(o => {
  const m = o as THREE.Mesh; if (!m.isMesh) return; const mats = Array.isArray(m.material) ? m.material : [m.material];
  if ((mats[0] as any).transparent) return;
  const g = m.geometry, p = g.attributes.position, idx = g.index ? Array.from(g.index.array) : Array.from({ length: p.count }, (_, i) => i);
  const groups = g.groups.length ? g.groups : [{ start: 0, count: idx.length, materialIndex: 0 }];
  for (const gr of groups) { const mat = (mats[gr.materialIndex ?? 0] ?? mats[0]) as any; const c = (mat.color as THREE.Color).clone(); if (mat.isMeshBasicMaterial) c.multiplyScalar(1.6); if (mat.map) c.setHex(0x111111);
    for (let i = gr.start; i + 2 < gr.start + gr.count; i += 3) list.push({ p: [0, 1, 2].map(k => new THREE.Vector3().fromBufferAttribute(p, idx[i + k]).applyMatrix4(m.matrixWorld)), c }); }
});
const light = new THREE.Vector3(-0.4, 0.8, 0.45).normalize();
VIEWS.forEach(([yaw, pitch], v) => {
  const ox = (v % COLS) * CW, oy = Math.floor(v / COLS) * CH, rot = new THREE.Matrix4().makeRotationX(pitch).multiply(new THREE.Matrix4().makeRotationY(yaw)), scale = CLOSE ? 300 : process.env.SIDE && v < 2 ? 130 : v < 2 ? 118 : process.env.SIDE ? 260 : 175, lift = CLOSE ? -0.05 : 0;
  for (const t of list) {
    const q = t.p.map(x => x.clone().applyMatrix4(rot)), n = new THREE.Vector3().crossVectors(new THREE.Vector3().subVectors(t.p[1], t.p[0]), new THREE.Vector3().subVectors(t.p[2], t.p[0])).normalize();
    const lit = 0.38 + 0.62 * Math.abs(n.dot(light)), col = [t.c.r, t.c.g, t.c.b].map(x => Math.min(255, Math.pow(Math.min(1, x), 1 / 2.2) * 255 * lit));
    const s = q.map(x => [ox + CW / 2 + x.x * scale, oy + CH * 0.55 - (x.y - lift) * scale, x.z] as const);
    const area = (s[1][0] - s[0][0]) * (s[2][1] - s[0][1]) - (s[2][0] - s[0][0]) * (s[1][1] - s[0][1]); if (Math.abs(area) < 1e-9) continue;
    const x0 = Math.max(ox, Math.floor(Math.min(...s.map(a => a[0])))), x1 = Math.min(ox + CW - 1, Math.ceil(Math.max(...s.map(a => a[0])))), y0 = Math.max(oy, Math.floor(Math.min(...s.map(a => a[1])))), y1 = Math.min(oy + CH - 1, Math.ceil(Math.max(...s.map(a => a[1]))));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const px = x + 0.5, py = y + 0.5, w0 = ((s[1][0] - px) * (s[2][1] - py) - (s[2][0] - px) * (s[1][1] - py)) / area, w1 = ((s[2][0] - px) * (s[0][1] - py) - (s[0][0] - px) * (s[2][1] - py)) / area, w2 = 1 - w0 - w1;
      if (w0 < 0 || w1 < 0 || w2 < 0) continue; const z = w0 * s[0][2] + w1 * s[1][2] + w2 * s[2][2], k = y * W + x; if (z <= depth[k]) continue; depth[k] = z; img.set(col, k * 3); }
  }
});
const raw = Buffer.alloc((W * 3 + 1) * H); for (let y = 0; y < H; y++) Buffer.from(img.buffer, y * W * 3, W * 3).copy(raw, y * (W * 3 + 1) + 1);
const table = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = (b: Buffer) => { let c = 0xffffffff; for (const x of b) c = table[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const chunk = (type: string, data: Buffer) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]), c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([len, td, c]); };
const head = Buffer.alloc(13); head.writeUInt32BE(W, 0); head.writeUInt32BE(H, 4); head[8] = 8; head[9] = 2;
const out = process.argv[2] ?? 'docs/car.png'; writeFileSync(out, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))])); console.log('wrote', out);

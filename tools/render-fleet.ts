// Draws every traffic design from the front and the back into one picture, without a browser: `npm run render:fleet`.
// Writes docs/fleet.png (or the path given), so a change to designs.ts can be looked at before driving.
import { writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import * as THREE from 'three';
import { build, buildTrailer, type G } from '@thebooleanjulian/world/traffic/bodies.ts';
import { DESIGNS as ALL, FIFTH, TRAILERS } from '@thebooleanjulian/world/traffic/designs.ts';
import { bendPoint, fresh } from '@thebooleanjulian/world/traffic/dents.ts';
const only = process.argv[3]?.split(","), DESIGNS = only ? ALL.filter(d => only.includes(d.group) || only.includes(d.id)) : ALL;

const BIG = !!process.env.BIG, HUGE = !!process.env.HUGE, CELL_W = HUGE ? 1100 : BIG ? 600 : 300, CELL_H = HUGE ? 620 : BIG ? 330 : 170, COLS = BIG || HUGE ? 2 : 4, VIEWS = [[-0.75, 0.22], [Math.PI - 0.85, 0.22]] as const;
const VIEW_SET = process.env.FRONT ? [[Math.PI, 0.08], [0, 0.08]] as const : VIEWS;
const PAINT = [0x2f62a8, 0xb02a2a, 0xd8d8d4, 0x404448, 0x3f8f3a];
const rows = Math.ceil(DESIGNS.length * 2 / COLS), W = CELL_W * COLS, H = CELL_H * rows + 20;
const img = new Uint8Array(W * H * 3).fill(236), depth = new Float32Array(W * H);

// 5 x 7 letters for the labels.
const FONT: Record<string, string> = {
  A: '0e11111f111111', B: '1e11111e11111e', C: '0e11101010110e', D: '1c12111111121c', E: '1f10101e10101f', F: '1f10101e101010', G: '0e11101711110f', H: '1111111f111111', I: '0e04040404040e', J: '0702020202120c', K: '11121418141211', L: '1010101010101f',
  M: '111b1515111111', N: '11111915131111', O: '0e11111111110e', P: '1e11111e101010', Q: '0e111111151209', R: '1e11111e141211', S: '0f10100e01011e', T: '1f040404040404', U: '1111111111110e', V: '11111111110a04', W: '11111115151b11', X: '11110a040a1111', Y: '11110a04040404', Z: '1f01020408101f',
  '0': '0e11131519110e', '1': '040c040404040e', '2': '0e11010204081f', '3': '1f02040201110e', '4': '02060a121f0202', '5': '1f101e0101110e', '6': '0608101e11110e', '7': '1f010204080808', '8': '0e11110e11110e', '9': '0e11110f01020c', '-': '0000001f000000', ' ': '00000000000000', '.': '0000000000000c',
};
function text(s: string, x: number, y: number) {
  for (const ch of s.toUpperCase()) { const code = (FONT[ch] ?? FONT[' ']).replace(/ /g, ''); for (let r = 0; r < 7; r++) { const bits = parseInt(code.slice(r * 2, r * 2 + 2), 16) || 0; for (let c = 0; c < 5; c++) if (bits & (16 >> c)) for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const px = x + c * 2 + dx, py = y + r * 2 + dy; if (px >= 0 && px < W && py >= 0 && py < H) img.set([30, 30, 34], (py * W + px) * 3); } } x += 12; }
}
function tris(g: G, hex: number | null, out: { p: THREE.Vector3[]; c: THREE.Color }[]) {
  const p = g.attributes.position, col = g.attributes.color, idx = g.index ? Array.from(g.index.array) : Array.from({ length: p.count }, (_, i) => i);
  for (let i = 0; i + 2 < idx.length; i += 3) { const v = [0, 1, 2].map(k => new THREE.Vector3().fromBufferAttribute(p, idx[i + k])); const c = hex !== null ? new THREE.Color(hex) : col ? new THREE.Color().fromBufferAttribute(col, idx[i]) : new THREE.Color(0x777777); out.push({ p: v, c }); }
}
function draw(list: { p: THREE.Vector3[]; c: THREE.Color }[], ox: number, oy: number, yaw: number, pitch: number, scale: number, cy: number) {
  const m = new THREE.Matrix4().makeRotationX(pitch).multiply(new THREE.Matrix4().makeRotationY(yaw)), light = new THREE.Vector3(-0.4, 0.8, 0.45).normalize(), n = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3();
  for (const t of list) {
    const q = t.p.map(v => v.clone().applyMatrix4(m)); n.crossVectors(a.subVectors(q[1], q[0]), b.subVectors(q[2], q[0])).normalize(); if (n.z < 0) n.negate();
    const world = n.clone().applyMatrix4(new THREE.Matrix4().copy(m).invert()), lit = 0.42 + 0.58 * Math.abs(world.dot(light)), r = Math.min(255, t.c.r * 255 * lit), g = Math.min(255, t.c.g * 255 * lit), bl = Math.min(255, t.c.b * 255 * lit);
    const s = q.map(v => [ox + CELL_W / 2 + v.x * scale, oy + CELL_H * 0.62 - (v.y - cy) * scale, v.z] as const);
    const x0 = Math.max(ox, Math.floor(Math.min(...s.map(v => v[0])))), x1 = Math.min(ox + CELL_W - 1, Math.ceil(Math.max(...s.map(v => v[0])))), y0 = Math.max(oy, Math.floor(Math.min(...s.map(v => v[1])))), y1 = Math.min(oy + CELL_H - 1, Math.ceil(Math.max(...s.map(v => v[1]))));
    const area = (s[1][0] - s[0][0]) * (s[2][1] - s[0][1]) - (s[2][0] - s[0][0]) * (s[1][1] - s[0][1]); if (Math.abs(area) < 1e-9) continue;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const px = x + 0.5, py = y + 0.5, w0 = ((s[1][0] - px) * (s[2][1] - py) - (s[2][0] - px) * (s[1][1] - py)) / area, w1 = ((s[2][0] - px) * (s[0][1] - py) - (s[0][0] - px) * (s[2][1] - py)) / area, w2 = 1 - w0 - w1;
      if (w0 < 0 || w1 < 0 || w2 < 0) continue; const z = w0 * s[0][2] + w1 * s[1][2] + w2 * s[2][2], k = y * W + x; if (z <= depth[k]) continue; depth[k] = z; img.set([r, g, bl], k * 3);
    }
  }
}
depth.fill(-1e9);
DESIGNS.forEach((d, i) => {
  const shape = build(process.env.FINE ? { ...d.body, ev: d.power === 'ev' } as typeof d.body : d.body, !!process.env.FINE), list: { p: THREE.Vector3[]; c: THREE.Color }[] = [];
  const tints = d.tints ?? PAINT; tris(shape.paint, tints[i % tints.length], list); tris(shape.trim, null, list); tris(shape.tail, 0xc01020, list); tris(shape.head, 0xfafaf0, list); if (shape.plate) tris(shape.plate, 0xe8e8e8, list);
  // DENT=1: each body crushed at the front (more on its right) and pushed in on its left flank, as the fleet's shader bends it after a crash.
  if (process.env.DENT && d.group !== 'moto' && d.group !== 'cycle' && d.group !== 'pmd') { const dn = { ...fresh(), front: Math.min(0.45, d.body.L * 0.1), frontLean: 0.7, left: 0.22, leftAt: d.body.L * 0.12 }; for (const t of list) t.p.forEach(v => v.fromArray(bendPoint([v.x, v.y, v.z], dn, d.body.L / 2, d.body.W / 2))); }
  // A prime mover is drawn with its trailer, bent a little at the coupling to show that it turns.
  if (d.trailer) { const T = TRAILERS[d.trailer], t = buildTrailer(T), k = -d.body.L / 2 + FIFTH, bend = new THREE.Matrix4().makeTranslation(0, 0, k).multiply(new THREE.Matrix4().makeRotationY(0.25)).multiply(new THREE.Matrix4().makeTranslation(0, 0, T.L / 2 - T.kingpin)), more: typeof list = [];
    tris(t.paint, 0xc8622a, more); tris(t.trim, null, more); tris(t.tail, 0xc01020, more); tris(t.head, 0xfafaf0, more); for (const x of more) { x.p.forEach(v => v.applyMatrix4(bend)); list.push(x); } }
  const box = new THREE.Box3(); for (const t of list) for (const v of t.p) box.expandByPoint(v); const span = Math.max(box.max.z - box.min.z, (box.max.y - box.min.y) * 1.8), scale = (CELL_W * 0.78) / Math.max(4.4, span * 0.95), cy = (box.max.y + box.min.y) / 2;
  VIEW_SET.forEach(([yaw, pitch], v) => { const k = i * 2 + v, ox = (k % COLS) * CELL_W, oy = Math.floor(k / COLS) * CELL_H; draw(list, ox, oy, yaw, pitch, scale, cy); if (v === 0) text(`${d.name}`, ox + 8, oy + 6); });
});
text(`${DESIGNS.length} traffic designs. Made-up names; no real badges.`, 8, H - 18);

function png(): Buffer {
  const raw = Buffer.alloc((W * 3 + 1) * H); for (let y = 0; y < H; y++) { raw[y * (W * 3 + 1)] = 0; Buffer.from(img.buffer, y * W * 3, W * 3).copy(raw, y * (W * 3 + 1) + 1); }
  const table = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc = (b: Buffer) => { let c = 0xffffffff; for (const x of b) c = table[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (type: string, data: Buffer) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]), c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([len, td, c]); };
  const head = Buffer.alloc(13); head.writeUInt32BE(W, 0); head.writeUInt32BE(H, 4); head[8] = 8; head[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
const out = process.argv[2] ?? 'docs/fleet.png'; writeFileSync(out, png()); console.log(`wrote ${out} (${W} x ${H})`);

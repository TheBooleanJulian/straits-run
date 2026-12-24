import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { bare, box, cyl, finePanel, fineWheels, panel, slab, sort, TONES, wheels, type BusBody, type G, type Shape, type Tone } from './bodies.ts';
import { at, tube } from './round.ts';

/** How much of the sign sheet's width holds the service number; the rest is where the bus is going. */
export const NUMBER = 0.3;
/** A flat pane with rounded corners. On a side it lies along the bus (side 1 right, -1 left); on an end it faces out and can lean back. */
function pane(w: number, h: number, corner: number, fine: boolean): G { const s = new THREE.Shape(), x = w / 2, y = h / 2, r = Math.min(corner, x, y); s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.quadraticCurveTo(x, -y, x, -y + r); s.lineTo(x, y - r); s.quadraticCurveTo(x, y, x - r, y); s.lineTo(-x + r, y); s.quadraticCurveTo(-x, y, -x, y - r); s.lineTo(-x, -y + r); s.quadraticCurveTo(-x, -y, -x + r, -y); return new THREE.ShapeGeometry(s, fine ? 4 : 1).toNonIndexed(); }
/** A piece of the sign sheet: u0 to u1 of its row. */
function sign(w: number, h: number, u0: number, u1: number): G { const g = new THREE.PlaneGeometry(w, h).toNonIndexed(), uv = g.attributes.uv as THREE.BufferAttribute; for (let i = 0; i < uv.count; i++) uv.setX(i, u0 + (u1 - u0) * uv.getX(i)); return g; }
const onSide = (g: G, side: number, x: number, y: number, z: number) => g.rotateY((side * Math.PI) / 2).translate(side * x, y, z), onBack = (g: G, x: number, y: number, z: number) => g.translate(x, y, z), onFront = (g: G, x: number, y: number, z: number, lean: number) => g.rotateY(Math.PI).rotateX(lean).translate(x, y, z);

/**
 * Buses and coaches. The glass is one dark band down each side, divided by thin posts, at the height of the seats; the windscreen sits in a
 * black surround with the service number and destination above it; the number shows again beside the front door and at the top of the back.
 */
export function busShape(b: BusBody, fine = false): Shape {
  const { L, W, H, r } = b, h = L / 2, parts: { g: G; c: Tone }[] = [], plates: G[] = [], signs: G[] = [], add = (g: G | G[] | null, t: Tone, hex?: number) => { for (const x of [g].flat()) if (x) parts.push({ g: hex === undefined ? x : bare(x, hex), c: t }); };
  const small = H < 2.9, floor = b.coach ? 0.5 : small ? 0.42 : 0.3, two = b.decks === 2, lean = Math.atan2(b.rake, H - 1.0), dz = (y: number) => -h + b.rake * Math.max(0, (y - 1.0) / (H - 1.0));
  add(slab([[-h, floor], [-h, 1.0], [-h + (b.rake * (H - 1.15)) / (H - 1.0), H - 0.15], [-h + b.rake + 0.25, H], [h - 0.15, H], [h, H - 0.2], [h, floor]], W, b.round), 'paint');
  if (b.pod) add(slab([[-h + b.pod[0], H - 0.05], [-h + b.pod[1], H - 0.05], [-h + b.pod[1] - 0.15, H + b.pod[2]], [-h + b.pod[0] + 0.15, H + b.pod[2]]], W - 0.5, 0.05), 'paint');
  const glass = (g: G) => add(bare(g, TONES.glass), 'glass'), black = (g: G, hex: number = TONES.black) => add(bare(g, hex), 'black'), x = W / 2;
  // Side glass. Heights are where a seated passenger looks out: from the elbow to a little above the head.
  const decks: [number, number, number][] = two ? [[1.02, 1.92, 0.95], [2.62, 3.52, 0.45]] : [[b.coach ? 1.75 : small ? 1.2 : 1.05, b.coach ? Math.min(H - 0.55, 2.95) : small ? H - 0.42 : 2.15, small ? 0.75 : 0.95]];
  for (const [y0, y1, from] of decks) for (const s of [-1, 1]) { const zA = -h + from, zB = h - (two && y0 < 2 ? 1.6 : 0.35), n = Math.max(3, Math.round((zB - zA) / 1.45)); glass(onSide(pane(zB - zA, y1 - y0, 0.14, fine), s, x + 0.004, (y0 + y1) / 2, (zA + zB) / 2)); for (let k = 1; k < n; k++) add(box(0.012, y1 - y0 - 0.02, 0.045, s * (x + 0.006), (y0 + y1) / 2, zA + (k * (zB - zA)) / n, 0x20262d), 'dark'); if (!b.coach && fine) for (let k = 0; k < n; k++) add(box(0.012, 0.014, (zB - zA) / n - 0.08, s * (x + 0.007), y1 - 0.28, zA + ((k + 0.5) * (zB - zA)) / n, 0x20262d), 'dark'); }
  // The front: a black surround, the windscreen, the sign above it and, on a double-decker, the upper windscreen.
  const face = (w: number, y0: number, y1: number, corner: number, lift: number, dark = false) => { const y = (y0 + y1) / 2, g = onFront(pane(w, (y1 - y0) / Math.cos(lean), corner, fine), 0, y, dz(y) - lift, lean); if (dark) black(g); else glass(g); };
  const screen: [number, number] = two ? [0.95, 2.0] : small ? [1.12, H - 0.5] : b.coach ? [1.05, H - 0.72] : [0.95, H - 0.72], signY = two ? 2.26 : H - (small ? 0.34 : 0.45), signH = small ? 0.2 : 0.3, signW = small ? 1.1 : 1.75;
  face(W - 0.12, screen[0] - 0.06, two ? 2.46 : H - (small ? 0.2 : 0.24), 0.14, 0.012, true); face(W - 0.24, ...screen, 0.12, 0.018); if (two) { face(W - 0.12, 2.56, 3.72, 0.14, 0.012, true); face(W - 0.24, 2.62, 3.66, 0.12, 0.018); }
  signs.push(onFront(sign(signW, signH, 0, 1), 0, signY, dz(signY) - 0.026, lean));
  // The back: a window, the number above it, and an engine cover with slats; a double-decker's lower back is all engine.
  const rear = two ? [2.7, 3.5] : small ? [1.2, H - 0.45] : b.coach ? [2.05, 2.95] : [1.55, 2.3], back = h + 0.006; black(onBack(pane(W - 0.3, rear[1] - rear[0] + 0.1, 0.12, fine), 0, (rear[0] + rear[1]) / 2, back)); glass(onBack(pane(W - 0.42, rear[1] - rear[0], 0.1, fine), 0, (rear[0] + rear[1]) / 2, back + 0.005));
  const ry = two ? 2.3 : small ? H - 0.28 : b.coach ? 1.8 : 2.56, rw = small ? 0.9 : 0.66, rh = small ? 0.16 : 0.26; if (b.school || small || b.coach) { black(onBack(pane(1.15, rh + 0.05, 0.03, fine), 0, ry, back)); signs.push(onBack(sign(1.1, rh, 0, 1), 0, ry, back + 0.012)); } else { black(onBack(pane(rw + 0.08, rh + 0.08, 0.04, fine), 0, ry, back)); signs.push(onBack(sign(rw, rh, 0, NUMBER), 0, ry, back + 0.012)); }
  if (!small) { const top = two ? 1.7 : b.coach ? 1.35 : 1.35; black(onBack(pane(W - 0.75, top - 0.62, 0.06, fine), 0, (top + 0.62) / 2, back)); if (fine) for (let y = 0.7; y < top - 0.05; y += 0.06) add(box(W - 0.85, 0.018, 0.02, 0, y, back + 0.008, 0x2c3036), 'dark'); }
  // Doors: two glazed leaves in a black frame. The number shows in the window behind the front door.
  const dt = b.coach ? 2.5 : small ? 2.2 : 2.2; for (const [d0, d1] of b.doors) { const z = -h + (d0 + d1) / 2, w = d1 - d0; black(onSide(pane(w + 0.06, dt - floor, 0.05, fine), -1, x + 0.01, (dt + floor) / 2, z)); for (const s of [-1, 1]) glass(onSide(pane(w / 2 - 0.09, dt - floor - 0.3, 0.05, fine), -1, x + 0.015, (dt + floor) / 2, z + (s * w) / 4)); if (fine) for (const s of [-1, 1]) add(box(0.03, dt - floor - 0.7, 0.025, -(x + 0.03), (dt + floor) / 2, z + s * 0.07, 0xd8b021), 'orange'); }
  if (!b.coach && !small && !b.school) { const z = -h + b.doors[0][1] + 0.6, y = decks[0][1] - 0.17; black(onSide(pane(0.74, 0.28, 0.03, fine), -1, x + 0.012, y, z)); signs.push(onSide(sign(0.68, 0.23, 0, NUMBER), -1, x + 0.018, y, z)); }
  if (b.skirt) for (const s of [-1, 1]) add(box(0.014, 0.42, L - 0.4, s * (x + 0.002), floor + 0.22, 0, b.skirt), 'grey'); if (b.band) for (const s of [-1, 1]) add(box(0.012, two ? 0.2 : 0.1, L - 0.9, s * (x + 0.002), two ? 2.3 : b.coach ? 1.5 : 0.86, 0.1, b.band), 'grey');
  for (const p of b.front) if (fine) finePanel(p, -1, (_x, y) => dz(Math.max(0, y)) - 0.004, x, -h, () => x, add, plates); else add(panel(p, -1, (_x, y) => dz(Math.max(0, y)) - 0.004), p.c);
  for (const p of b.rear.filter(p => p.c !== 'black' && p.c !== 'glass')) if (fine) finePanel(p, 1, () => h, x, h, () => x, add, plates); else add(panel(p, 1, () => h), p.c);
  // A high brake light above the rear window.
  add(box(0.5, 0.035, 0.02, 0, rear[1] + (two ? 0.14 : 0.08), back + 0.012), 'tail');
  // Mirrors on arms, the underside with its axles, tanks and exhaust, wheels in black arches.
  for (const s of [-1, 1]) { const y = small ? 1.75 : two ? 1.95 : 2.2; add(bare(tube([at(s * (x - 0.05), y + 0.25, -h + 0.1, 0.022), at(s * (x + 0.2), y + 0.22, -h - 0.12, 0.022), at(s * (x + 0.22), y, -h - 0.12, 0.022)], fine ? 7 : 4, 1, 2, 0.2), TONES.black), 'black'); add(bare(tube([at(s * (x + 0.22), y + 0.05, -h - 0.1, 0.09, 0.045), at(s * (x + 0.22), y - 0.3, -h - 0.08, 0.09, 0.045)], fine ? 10 : 5, 1, 4, 0.3), TONES.black), 'black'); }
  const zs = b.axles.map(a => -h + a); add(box(W - 0.4, 0.2, L - 1, 0, floor + 0.05, 0, TONES.black), 'black'); for (const z of zs) add(cyl(0.09, W - 0.5, 0, r, z, TONES.dark, 'x', fine ? 10 : 6), 'dark'); if (fine) { add(cyl(0.05, L * 0.35, 0.5, floor - 0.02, h - L * 0.2, TONES.grey, 'z', 8), 'grey'); add(box(0.6, 0.3, 1.3, -0.6, floor - 0.05, 0, TONES.grey), 'grey'); }
  // Wheel arches: a black opening in the side, with the wheel standing in it.
  for (const z of zs) for (const s of [-1, 1]) { const q = Math.min(r + 0.08, 0.62), a0 = Math.asin(Math.max(0, (floor - r) / q)); black(onSide(new THREE.CircleGeometry(q, fine ? 24 : 10, a0, Math.PI - 2 * a0), s, x + 0.013, r, z)); }
  const twin = zs.slice(1); if (!fine) { add(wheels(x + 0.03, r, zs, 'grey', 0.3, twin), 'dark'); return { ...sort(parts), sign: mergeGeometries(signs) }; }
  for (const w of fineWheels(x + 0.03, r, zs, 'silver', 0.3, 0, twin)) parts.push(w);
  for (const q of [-0.28 * W, 0.2 * W]) add(box(W * 0.36, 0.025, 0.04, q, screen[0] + 0.06, dz(screen[0] + 0.06) - 0.03, TONES.black, 0.08, lean), 'black');
  for (const s of [-1, 1]) for (let z = -h + 1.5; z < h - 1; z += 2.4) add(box(0.03, 0.05, 0.1, s * (x + 0.008), floor + 0.1, z, TONES.amber), 'amber');
  return { ...sort(parts, plates), sign: mergeGeometries(signs) };
}

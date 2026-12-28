import * as THREE from 'three';

/** Colours of the workshop, dull on purpose so that the vehicle stands out. */
const WALL = 0x39424c, WALL_LOW = 0x2a3139, STEEL = 0x59636d, DARK = 0x1c2127, RED = 0x9c2a26, WOOD = 0x76583c, CARD = 0x94744c, YELLOW = 0xd9a514, BLACK = 0x16181b, SHEET = 0x8d949b, BLUE = 0x2f5878, WHITE = 0xb9c0c6, RUBBER = 0x1f2225, GREEN = 0x3c6b4c;
type V3 = [number, number, number];

/** Flat-shaded boxes, cylinders and loose faces, joined into one mesh with the light painted on, so a whole room is a single draw. */
class Props {
  private at: number[] = []; private tint: number[] = []; private m = new THREE.Matrix4();
  /** Everything added next stands here, turned by yaw. */
  place(x: number, y: number, z: number, yaw = 0) { this.m.makeRotationY(yaw).setPosition(x, y, z); return this; }
  face(pts: V3[], colour: number, glow = 0) {
    const p = pts.map(q => new THREE.Vector3(...q).applyMatrix4(this.m)), n = p[1].clone().sub(p[0]).cross(p[2].clone().sub(p[0])).normalize(), light = glow || 0.62 + 0.3 * Math.max(0, n.y) + 0.14 * Math.abs(n.z) - 0.2 * Math.max(0, -n.y), c = new THREE.Color(colour).multiplyScalar(light);
    for (let k = 1; k < p.length - 1; k++) for (const q of [p[0], p[k], p[k + 1]]) { this.at.push(q.x, q.y, q.z); this.tint.push(c.r, c.g, c.b); }
  }
  /** A box w wide, h tall and d deep, standing on (x, y, z). */
  box(w: number, h: number, d: number, x: number, y: number, z: number, colour: number, glow = 0) {
    const a = x - w / 2, b = x + w / 2, e = y + h, f = z - d / 2, g = z + d / 2;
    this.face([[a, y, g], [b, y, g], [b, e, g], [a, e, g]], colour, glow); this.face([[b, y, f], [a, y, f], [a, e, f], [b, e, f]], colour, glow); this.face([[b, y, g], [b, y, f], [b, e, f], [b, e, g]], colour, glow); this.face([[a, y, f], [a, y, g], [a, e, g], [a, e, f]], colour, glow); this.face([[a, e, g], [b, e, g], [b, e, f], [a, e, f]], colour, glow); this.face([[a, y, f], [b, y, f], [b, y, g], [a, y, g]], colour, glow);
    return this;
  }
  /** An upright drum or, with a hole, a tyre lying flat. */
  drum(r: number, h: number, x: number, y: number, z: number, colour: number, hole = 0, n = 10) {
    const at = (k: number, q: number, up: number): V3 => [x + Math.cos((k / n) * Math.PI * 2) * q, up, z + Math.sin((k / n) * Math.PI * 2) * q];
    for (let k = 0; k < n; k++) { this.face([at(k + 1, r, y), at(k, r, y), at(k, r, y + h), at(k + 1, r, y + h)], colour); this.face([at(k, r, y + h), at(k, hole, y + h), at(k + 1, hole, y + h), at(k + 1, r, y + h)], colour); if (hole) this.face([at(k, hole, y + h * 0.4), at(k + 1, hole, y + h * 0.4), at(k + 1, hole, y + h), at(k, hole, y + h)], BLACK); } return this;
  }
  mesh() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.at, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.tint, 3)); return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false })); }
}

/** A tool chest on castors. */
const chest = (p: Props, x: number, z: number, yaw: number, colour: number) => { p.place(x, 0, z, yaw).box(1.1, 0.95, 0.5, 0, 0.12, 0, colour).box(1.0, 0.45, 0.42, 0, 1.07, -0.02, colour); for (let k = 0; k < 5; k++) p.box(1.0, 0.02, 0.02, 0, 0.26 + k * 0.17, 0.26, STEEL); for (const a of [-0.45, 0.45]) p.box(0.1, 0.12, 0.4, a, 0, 0, BLACK); };
/** Shelving, with boxes, cans and parts on it. */
const shelf = (p: Props, x: number, z: number, yaw: number, seed: number) => {
  p.place(x, 0, z, yaw); for (const a of [-1.2, 1.2]) for (const b of [-0.25, 0.25]) p.box(0.06, 2.6, 0.06, a, 0, b, BLUE);
  for (let k = 0; k < 4; k++) { const y = 0.2 + k * 0.75; p.box(2.4, 0.05, 0.56, 0, y, 0, STEEL); let at = -1.05; for (let i = 0; at < 0.95; i++) { const r = (seed * 7 + k * 13 + i * 29) % 11, w = 0.22 + (r % 5) * 0.08; if (r === 3) at += 0.25; else if (r === 7) p.drum(0.12, 0.3, at + 0.12, y + 0.05, 0, [RED, YELLOW, GREEN][(seed + i) % 3], 0, 8); else p.box(w, 0.2 + (r % 4) * 0.09, 0.4, at + w / 2, y + 0.05, 0, [CARD, CARD, WHITE, BLUE, WOOD][(r + seed) % 5]); at += w + 0.07; } }
};
const bench = (p: Props, x: number, z: number, yaw: number) => { p.place(x, 0, z, yaw).box(2.6, 0.08, 0.75, 0, 0.88, 0, WOOD).box(2.4, 0.05, 0.6, 0, 0.3, 0, STEEL).box(0.24, 0.2, 0.3, -0.9, 0.96, 0.1, BLUE).box(0.5, 0.26, 0.26, 0.6, 0.96, 0, RED); for (const a of [-1.2, 1.2]) p.box(0.08, 0.88, 0.65, a, 0, 0, STEEL); p.box(2.5, 1.1, 0.05, 0, 1.35, -0.38, DARK); for (let k = 0; k < 9; k++) p.box(0.05, 0.28 + ((k * 5) % 4) * 0.1, 0.03, -1.05 + k * 0.26, 1.55 + (k % 2) * 0.12, -0.34, k % 3 ? STEEL : YELLOW); };
const tyres = (p: Props, x: number, z: number, high: number) => { p.place(x, 0, z); for (let k = 0; k < high; k++) p.drum(0.33, 0.21, (k % 2) * 0.03, k * 0.22, 0, RUBBER, 0.2); };
/** A car asleep under a dust sheet. */
const covered = (p: Props, x: number, z: number, yaw: number) => {
  p.place(x, 0, z, yaw); const rows = ([[-2.3, 0.55, 0.62], [-2.1, 0.78, 0.8], [-0.95, 0.98, 0.86], [-0.2, 1.42, 0.62], [0.75, 1.42, 0.62], [1.6, 1.08, 0.84], [2.2, 0.98, 0.8], [2.35, 0.6, 0.66]] as const).map(([a, h, w]): V3[] => [[-w - 0.12, 0.06, a], [-w - 0.03, Math.min(h, 0.72), a], [-w * 0.86, h - 0.03, a], [w * 0.86, h - 0.03, a], [w + 0.03, Math.min(h, 0.72), a], [w + 0.12, 0.06, a]]);
  for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < 5; j++) p.face([rows[i][j], rows[i + 1][j], rows[i + 1][j + 1], rows[i][j + 1]], SHEET); p.face([...rows[0]], SHEET); p.face([...rows[rows.length - 1]].reverse(), SHEET);
};
/** A two-post lift, its arms down. */
const lift = (p: Props, x: number, z: number, yaw: number) => { p.place(x, 0, z, yaw); for (const s of [-1, 1]) p.box(0.32, 3.4, 0.36, s * 1.55, 0, 0, BLUE).box(0.5, 0.04, 0.7, s * 1.55, 0, 0, STEEL).box(0.12, 0.1, 1.5, s * 1.2, 0.12, 0.5, YELLOW); p.box(3.4, 0.16, 0.3, 0, 3.4, 0, BLUE); };

/** One workshop: half its width in metres, and how high it is. Bigger vehicles get a bigger one, with more in it. */
function workshop(half: number, high: number): THREE.Group {
  const p = new Props(), H = half, step = 3.6; p.place(0, 0, 0);
  // Walls face inwards only, so a view from outside looks straight in.
  const wall = (yaw: number) => { p.place(0, 0, 0, yaw); p.face([[-H, 0, -H], [H, 0, -H], [H, 1.3, -H], [-H, 1.3, -H]], WALL_LOW, 0.85); p.face([[-H, 1.3, -H], [H, 1.3, -H], [H, 1.4, -H], [-H, 1.4, -H]], YELLOW, 0.62); p.face([[-H, 1.4, -H], [H, 1.4, -H], [H, high, -H], [-H, high, -H]], WALL, 0.85); for (let x = -H + step; x < H - 1; x += step * 1.5) p.box(0.3, high, 0.22, x, 0, -H + 0.1, STEEL); };
  for (let k = 0; k < 4; k++) wall((k * Math.PI) / 2);
  p.place(0, 0, 0); p.face([[-H, high, -H], [H, high, -H], [H, high, H], [-H, high, H]], DARK, 0.6);
  for (let z = -H + 2; z < H; z += 4) p.box(H * 2, 0.28, 0.16, 0, high - 0.34, z, STEEL);
  for (let x = -H * 0.6; x <= H * 0.61; x += H * 0.6) for (let z = -H * 0.6; z <= H * 0.61; z += H * 0.6) { p.box(0.3, 0.1, 3, x, high - 0.75, z, STEEL).box(0.2, 0.03, 2.8, x, high - 0.79, z, 0xffffff, 1.25); for (const a of [-1.2, 1.2]) p.box(0.02, 0.4, 0.02, x, high - 0.68, z + a, BLACK); }
  // The far wall: a roller door between shelves. The others: benches, chests, tyres, a lift and a car under a sheet.
  const door = H > 20 ? 5 : 2.4, tall = Math.min(high - 1.2, H > 20 ? 6 : 3.4); p.place(0, 0, -H + 0.12); p.box(door * 2 + 0.4, tall + 0.2, 0.1, 0, 0, 0, YELLOW); for (let y = 0; y < tall; y += 0.28) p.box(door * 2, 0.24, 0.08, 0, y, 0.06, y % 0.56 < 0.28 ? STEEL : 0x4d565f);
  const back = -H + 0.6; for (let k = 0, x = door + 2; x < H - 2; k++, x += 2.9) { shelf(p, x, back, 0, k + 1); if (k % 2) chest(p, -x, back, 0, k % 4 === 1 ? RED : BLUE); else shelf(p, -x, back, 0, k + 5); }
  for (let k = 0, z = -H + 4; z < H - 3; k++, z += 3.4) { if (k % 3 === 0) { bench(p, -H + 0.65, z, Math.PI / 2); shelf(p, H - 0.6, z, -Math.PI / 2, k + 9); } else if (k % 3 === 1) { chest(p, -H + 0.5, z, Math.PI / 2, RED); tyres(p, H - 0.7, z, 5); tyres(p, H - 0.8, z + 0.8, 3); } else { tyres(p, -H + 0.7, z, 4); p.place(H - 0.8, 0, z).drum(0.3, 0.88, 0, 0, 0, BLUE).drum(0.3, 0.88, 0, 0, 0.75, RED); } }
  for (let k = 0, x = -H + 4; x < H - 3; k++, x += 4) if (k % 2) chest(p, x, H - 0.5, Math.PI, BLUE); else shelf(p, x, H - 0.6, Math.PI, k + 3);
  covered(p, -H * 0.72, -H * 0.52, 0.5); lift(p, H * 0.7, -H * 0.62, -0.5);
  const g = new THREE.Group(); g.add(p.mesh()); g.visible = false; return g;
}

/** The concrete floor: slabs, stains, tyre marks, and yellow and black tape round the turntable and beside the bays. */
function concrete(): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = c.height = 1024; const g = c.getContext('2d')!; let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647; g.fillStyle = '#404347'; g.fillRect(0, 0, 1024, 1024);
  for (let k = 0; k < 2600; k++) { g.fillStyle = `rgba(${rnd() > 0.5 ? '255,255,255' : '0,0,0'},${0.006 + rnd() * 0.014})`; g.fillRect(rnd() * 1024, rnd() * 1024, 2 + rnd() * 26, 2 + rnd() * 9); }
  for (let k = 0; k < 22; k++) { const x = rnd() * 1024, y = rnd() * 1024, r = 14 + rnd() * 46, q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(14,15,17,${0.18 + rnd() * 0.25})`); q.addColorStop(1, 'rgba(14,15,17,0)'); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); }
  g.strokeStyle = 'rgba(12,13,15,.5)'; g.lineWidth = 2; for (let k = 0; k <= 8; k++) { g.beginPath(); g.moveTo(k * 128, 0); g.lineTo(k * 128, 1024); g.moveTo(0, k * 128); g.lineTo(1024, k * 128); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

/** The garage: a workshop with a turntable in the middle, shelves, benches and tool chests round it. The sun lights what stands on the floor, so vehicles look as they do on the road. */
export class Showroom {
  readonly group = new THREE.Group(); private table = new THREE.Group(); private rooms: [size: number, room: THREE.Group][]; private floor: THREE.Mesh;
  /** How far from the middle the camera may go before it leaves the room. */
  reach = 14;
  constructor(cyan: string) {
    this.rooms = [[15, workshop(15, 5.6)], [29, workshop(29, 11)]]; this.floor = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: concrete(), roughness: 0.7 })); this.floor.receiveShadow = true;
    const plate = new THREE.Mesh(new THREE.CircleGeometry(1, 64).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x53585e, roughness: 0.5, metalness: 0.35 })); plate.position.y = 0.012; plate.receiveShadow = true;
    const ring = (r: number, w: number, y: number, m: THREE.Material, from = 0, n = 72, turn = Math.PI * 2) => { const o = new THREE.Mesh(new THREE.RingGeometry(r, r + w, n, 1, from, turn).rotateX(-Math.PI / 2), m); o.position.y = y; return o; }, black = new THREE.MeshStandardMaterial({ color: BLACK, roughness: 0.8 }), yellow = new THREE.MeshStandardMaterial({ color: YELLOW, roughness: 0.7 });
    this.table.add(plate, ring(1.0, 0.07, 0.013, black), ring(0.93, 0.008, 0.016, new THREE.MeshBasicMaterial({ color: cyan }))); for (let k = 0; k < 28; k++) this.table.add(ring(1.0, 0.07, 0.016, yellow, (k / 28) * Math.PI * 2, 3, Math.PI / 28));
    this.group.add(this.floor, this.table, ...this.rooms.map(r => r[1])); this.group.visible = false;
  }
  /** Sizes the turntable and the room to the vehicle. */
  fit(length: number) { const r = length / 2 + 0.7; this.table.scale.set(r, 1, r); const big = length > 6.5 ? 1 : 0, half = this.rooms[big][0]; this.rooms.forEach(([, g], k) => { g.visible = k === big; }); this.floor.scale.set(half * 2, 1, half * 2); this.reach = half - 1.6; }
}

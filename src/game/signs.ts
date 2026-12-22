import * as THREE from 'three';
import { frameAt } from '../roads/strip.ts';
import { FLAG } from './netfile.ts';
import type { Network, Turnoff } from './network.ts';

function board(lines: [string, string], note: string, arrow: 'left' | 'up' | 'right'): THREE.Texture {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const g = c.getContext('2d')!, face = '"IBM Plex Sans", Arial, sans-serif';
  g.fillStyle = '#0b5f3c'; g.fillRect(0, 0, 1024, 512); g.strokeStyle = '#fff'; g.lineWidth = 12; g.beginPath(); g.roundRect(18, 18, 988, 476, 34); g.stroke();
  g.fillStyle = '#fff'; g.textBaseline = 'middle'; const write = (text: string, y: number, most: number, weight: number) => { let big = most; do g.font = `${weight} ${big}px ${face}`; while (g.measureText(text).width > 640 && (big -= 6) > 56); g.fillText(text, 70, y, 650); };
  if (lines[1]) { write(lines[0], 150, 160, 700); write(lines[1], 300, 118, 600); } else write(lines[0], 220, 170, 700);
  g.font = `600 76px ${face}`; g.fillText(note, 70, 418, 650);
  g.translate(840, 262); if (arrow !== 'up') g.rotate(arrow === 'left' ? -Math.PI / 4 : Math.PI / 4);
  g.beginPath(); g.moveTo(0, -165); g.lineTo(95, -45); g.lineTo(32, -45); g.lineTo(32, 160); g.lineTo(-32, 160); g.lineTo(-32, -45); g.lineTo(-95, -45); g.closePath(); g.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
interface Spot { exit: Turnoff; s: number; now: boolean; x: number; z: number; group: THREE.Group | null; boards: THREE.MeshLambertMaterial[] }

/** Overhead gantries before each exit, built as the player comes near. */
export class Signs {
  readonly group = new THREE.Group();
  private spots: Spot[] = []; private net: Network; private lit = 0.04;
  private steel = new THREE.MeshLambertMaterial({ color: 0x8f969c }); private back = new THREE.MeshLambertMaterial({ color: 0x6d7378 }); private unit = new THREE.BoxGeometry(1, 1, 1); private face = new THREE.PlaneGeometry(1, 1);
  constructor(net: Network) {
    this.net = net;
    for (const e of net.exits) for (const now of [true, false]) { const s = e.s - (now ? 40 : 480); if (s < 60 || (!now && e.strip.kind === 'ramp') || this.spots.some(o => o.exit.strip === e.strip && Math.abs(o.s - s) < 90)) continue; const f = frameAt(e.strip, s); this.spots.push({ exit: e, s, now, x: f.x, z: f.z, group: null, boards: [] }); }
  }
  update(x: number, z: number, reach: number) {
    let built = 0;
    for (const o of this.spots) { const d = Math.hypot(o.x - x, o.z - z);
      if (!o.group && d < reach && built < 1) { built++; o.group = this.build(o); this.group.add(o.group); }
      else if (o.group && d > reach * 1.3) { this.group.remove(o.group); for (const m of o.boards) { m.map?.dispose(); m.dispose(); } o.boards = []; o.group = null; } }
  }
  private build(o: Spot): THREE.Group {
    const g = new THREE.Group(), spot = this.place(o); if (!spot) return g;
    const { f, s } = spot, e = o.exit; g.position.set(f.x, f.y, f.z); g.rotation.y = Math.atan2(-f.tx, -f.tz); // local +x is right of travel, +z faces oncoming drivers
    const box = (w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material) => { const b = new THREE.Mesh(this.unit, m); b.scale.set(w, h, d); b.position.set(x, y, z); b.castShadow = true; g.add(b); };
    const l = -f.half - 0.55, r = f.half + 0.55;
    for (const x of [l, r]) box(0.34, 8.6, 0.34, x, 3.7, 0, this.steel);
    for (const y of [6.4, 7.9]) box(r - l, 0.2, 0.2, (l + r) / 2, y, 0, this.steel);
    for (let x = l + 1.2; x < r; x += 1.5) box(0.09, 1.5, 0.09, x, 7.15, 0, this.steel);
    const away = Math.max(100, Math.round((e.s - s) / 100) * 100), num = e.num ? `Exit ${e.num}` : 'Exit', w = Math.min(6, f.half - 0.4), out = e.side * (f.half - w / 2 - 0.3);
    const boards: [number, THREE.Texture][] = [[out, board(e.lines, o.now ? num : `${num}, ${away} m`, o.now ? (e.side < 0 ? 'left' : 'right') : 'up')]]; if (e.ahead[0] && f.half > 5) boards.push([-out, board(e.ahead, 'Straight on', 'up')]);
    for (const [x, t] of boards) { const m = new THREE.MeshLambertMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: this.lit }), b = new THREE.Mesh(this.face, m); o.boards.push(m); b.scale.set(w, w / 2, 1); b.position.set(x, 7.2, 0.24); g.add(b); box(w + 0.1, w / 2 + 0.1, 0.08, x, 7.2, 0.18, this.back); }
    return g;
  }
  /** Steps back up the road until both posts stand clear and nothing passes overhead. */
  private place(o: Spot) {
    const st = o.exit.strip;
    for (let k = 0; k < 10; k++) {
      const s = o.s - k * 15; if (s < 20) return null; const f = frameAt(st, s), at = (r: number) => this.net.index.at(f.x - f.tz * r, f.z + f.tx * r, 0.3), i = Math.max(1, st.s.findIndex(v => v >= s));
      if ([-4, 0, 4].some(d => (st.flags[i + d] ?? 0) & FLAG.roof)) continue; const near = (h: { y: number }) => h.y > f.y - 2 && h.y < f.y + 12;
      if (!at(-f.half - 0.75).some(near) && !at(f.half + 0.75).some(h => near(h) && Math.abs(h.lateral) < h.strip.half[h.i]) && [-0.5, 0, 0.5].every(u => at(u * f.half).every(h => h.strip === st || !near(h) || Math.abs(h.y - f.y) < 0.4))) return { f, s };
    }
    return null;
  }
  night(n: number) { this.lit = 0.04 + n * 0.5; for (const o of this.spots) for (const m of o.boards) m.emissiveIntensity = this.lit; }
}

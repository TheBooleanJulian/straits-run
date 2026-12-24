import * as THREE from 'three';
import { frameAt, lanesAt, type Strip } from '../roads/strip.ts';
const st0 = (o: { exit: Turnoff }): Strip => o.exit.strip;
import { FLAG } from './netfile.ts';
import type { Network, Turnoff } from './network.ts';

/** The expressways, whose names go in a blue box with the expressway symbol, as on Singapore's signs. */
const CODES = new Set(['AYE', 'BKE', 'CTE', 'ECP', 'KJE', 'KPE', 'MCE', 'PIE', 'SLE', 'TPE', 'NSC']);
const isCode = (t: string) => CODES.has(t.trim().split(/[\s(]/)[0]);
/**
 * A direction sign after the ones over Singapore's expressways: white on green, a white border, place names in white, and an expressway
 * as a blue panel with the expressway symbol. kind: 'advance' for the one some way before an exit (a bent arrow, the exit number and
 * the distance), 'exit' for the one at the exit (arrows down to the lanes that leave), 'ahead' for the road straight on (arrows down).
 */
function board(lines: [string, string], kind: 'advance' | 'exit' | 'ahead', side: -1 | 1, num: string, away: number, lanes: number): THREE.Texture {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const g = c.getContext('2d')!, face = '"IBM Plex Sans", Arial, sans-serif', GREEN = '#0e6b43', BLUE = '#1c4fa6';
  g.fillStyle = GREEN; g.fillRect(0, 0, 1024, 512); g.strokeStyle = '#fff'; g.lineWidth = 10; g.beginPath(); g.roundRect(14, 14, 996, 484, 26); g.stroke();
  g.textBaseline = 'middle'; const arrowRoom = kind === 'advance' ? 230 : 0, left = kind === 'advance' && side < 0 ? 70 + arrowRoom : 60, right = kind === 'advance' && side > 0 ? 964 - arrowRoom : 964, room = right - left;
  const fit = (text: string, most: number, weight: number, width: number) => { let big = most; do g.font = `${weight} ${big}px ${face}`; while (g.measureText(text).width > width && (big -= 4) > 40); return g.measureText(text).width; };
  /** The expressway symbol: a white square with a road running up into the distance. */
  const symbol = (x: number, y: number, size: number) => { g.fillStyle = '#fff'; g.fillRect(x, y, size, size); g.fillStyle = BLUE; g.beginPath(); g.moveTo(x + size * 0.18, y + size * 0.9); g.lineTo(x + size * 0.44, y + size * 0.2); g.lineTo(x + size * 0.56, y + size * 0.2); g.lineTo(x + size * 0.82, y + size * 0.9); g.closePath(); g.fill(); g.fillStyle = '#fff'; g.fillRect(x + size * 0.48, y + size * 0.3, size * 0.04, size * 0.5); };
  const shown = kind === 'ahead' && lines[0] && isCode(lines[0]) && lines[1] && !isCode(lines[1]) ? [`${lines[0]} (${lines[1]})`] : lines.filter(Boolean), rows = Math.max(1, shown.length), rowH = kind === 'ahead' || kind === 'exit' ? 300 / rows : 340 / rows;
  shown.forEach((text, k) => { const y = 44 + rowH * (k + 0.5);
    if (isCode(text)) { const w = fit(text, Math.min(110, rowH * 0.62), 700, room - 170); const boxW = w + 150, bx = kind === 'advance' && side < 0 ? right - boxW : left; g.fillStyle = BLUE; g.beginPath(); g.roundRect(bx, y - rowH * 0.4, boxW, rowH * 0.8, 10); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 5; g.stroke();
      g.fillStyle = '#fff'; g.textAlign = 'left'; g.fillText(text, bx + 28, y + 4); symbol(bx + boxW - 100, y - rowH * 0.27, rowH * 0.54); }
    else { fit(text, Math.min(118, rowH * 0.7), 600, room); g.fillStyle = '#fff'; g.textAlign = kind === 'advance' && side < 0 ? 'right' : 'left'; g.fillText(text, kind === 'advance' && side < 0 ? right : left, y + 4); } });
  g.fillStyle = '#fff';
  if (kind === 'advance') {
    // Exit number at the bottom on the side away from the arrow, the distance in a box beside it, and an arrow that bends off towards the exit.
    g.font = `600 58px ${face}`; g.textAlign = side > 0 ? 'left' : 'right'; g.fillText(num, side > 0 ? 60 : 964, 446);
    const d = `${away}m`; g.font = `700 54px ${face}`; const dw = g.measureText(d).width + 34, dx = side > 0 ? right - dw : left; g.strokeStyle = '#fff'; g.lineWidth = 5; g.strokeRect(dx, 412, dw, 70); g.textAlign = 'left'; g.fillText(d, dx + 17, 449);
    g.save(); g.translate(side > 0 ? 880 : 144, 300); g.scale(side, 1); g.lineWidth = 34; g.strokeStyle = '#fff'; g.lineCap = 'butt'; g.beginPath(); g.moveTo(-30, 170); g.lineTo(-30, -20); g.quadraticCurveTo(-30, -90, 40, -110); g.stroke();
    g.beginPath(); g.moveTo(95, -125); g.lineTo(20, -175); g.lineTo(35, -40); g.closePath(); g.fill(); g.restore();
  } else {
    // Arrows down to the lanes, along the bottom; at an exit, the exit number at the left.
    const n = Math.max(1, Math.min(4, lanes)), from = kind === 'exit' ? 330 : 160, step = (900 - from) / n;
    if (kind === 'exit') { g.font = `600 56px ${face}`; g.textAlign = 'left'; g.fillText(num, 60, 448); }
    for (let k = 0; k < n; k++) { const x = from + step * (k + 0.5); g.beginPath(); g.moveTo(x - 20, 382); g.lineTo(x + 20, 382); g.lineTo(x + 20, 430); g.lineTo(x + 52, 430); g.lineTo(x, 490); g.lineTo(x - 52, 430); g.lineTo(x - 20, 430); g.closePath(); g.fill(); }
  }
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
    const away = Math.max(100, Math.round((e.s - s) / 50) * 50), num = e.num ? `EXIT ${e.num}` : 'EXIT', w = Math.min(6, f.half - 0.4), out = e.side * (f.half - w / 2 - 0.3), all = lanesAt(st0(o), s);
    const side = (e.side < 0 ? -1 : 1) as -1 | 1, boards: [number, THREE.Texture][] = [[out, board(e.lines, o.now ? 'exit' : 'advance', side, num, away, o.now ? 1 : 0)]];
    if (e.ahead[0] && f.half > 5) boards.push([-out, board(e.ahead, 'ahead', side, '', 0, Math.max(1, all - 1))]);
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

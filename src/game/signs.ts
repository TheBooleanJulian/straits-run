import * as THREE from 'three';
import type { Solids } from './solids.ts';
import { matt } from '../core/surface.ts';
import { frameAt, LANE, lanesAt, MARGIN, type Strip } from '../roads/strip.ts';
import { FANS, TUNNEL_H } from '../roads/chunk.ts';
const st0 = (o: { exit: Turnoff }): Strip => o.exit.strip;
import { FLAG } from './netfile.ts';
import type { Network, Turnoff } from './network.ts';

/** The expressways, whose names go in a blue box with the expressway symbol, as on Singapore's signs. */
const CODES = new Set(['AYE', 'BKE', 'CTE', 'ECP', 'KJE', 'KPE', 'MCE', 'PIE', 'SLE', 'TPE', 'NSC']);
const isCode = (t: string) => CODES.has(t.trim().split(/[\s(]/)[0]);
/** One panel of a gantry: from x0 to x1 across the road (metres right of its middle), with a down arrow at each of these places. */
export interface Panel { kind: 'advance' | 'exit' | 'ahead'; x0: number; x1: number; arrows: number[] }
/** Cuts the whole width of a road into panels: the lanes that leave and the lanes that carry on, each lane with its own arrow over its middle.
 * half: half the road's width; lanes: how many there are; out: how many of them the exit takes; now: at the exit, rather than some way before it. */
export function panels(half: number, lanes: number, side: -1 | 1, out: number, now: boolean, ahead: boolean): Panel[] {
  const l = -half + 0.15, r = half - 0.15, at = (k: number) => half - MARGIN - (k + 0.5) * LANE, all = Array.from({ length: lanes }, (_, k) => k), kind = now ? 'exit' as const : 'advance' as const;
  if (!ahead) return [{ kind, x0: l, x1: r, arrows: now ? all.map(at) : [] }];
  if (lanes < 2) { const m = side * 0.1; return side < 0 ? [{ kind, x0: l, x1: m, arrows: now ? [(l + m) / 2] : [] }, { kind: 'ahead', x0: m, x1: r, arrows: [(m + r) / 2] }] : [{ kind: 'ahead', x0: l, x1: m, arrows: [(l + m) / 2] }, { kind, x0: m, x1: r, arrows: now ? [(m + r) / 2] : [] }]; }
  const n = Math.min(out, lanes - 1), off = side < 0 ? all.slice(lanes - n) : all.slice(0, n), on = all.filter(k => !off.includes(k)), cut = side < 0 ? half - MARGIN - (lanes - n) * LANE : half - MARGIN - n * LANE;
  const leave: Panel = { kind, x0: side < 0 ? l : cut, x1: side < 0 ? cut : r, arrows: now ? off.map(at) : [] }, stay: Panel = { kind: 'ahead', x0: side < 0 ? cut : l, x1: side < 0 ? r : cut, arrows: on.map(at) }; return side < 0 ? [leave, stay] : [stay, leave];
}
const TALL = 3.1;
/**
 * The face of a panel, after the signs over Singapore's expressways: white on green, a white border, place names in white, and an expressway
 * as a blue panel with the expressway symbol. 'advance' stands some way before an exit (a bent arrow, the exit number and the distance),
 * 'exit' at the exit and 'ahead' over the road straight on (both with an arrow down to each lane).
 */
function board(p: Panel, lines: [string, string], side: -1 | 1, num: string, away: number): THREE.Texture {
  const ppm = Math.min(120, 2048 / (p.x1 - p.x0)), W = Math.round((p.x1 - p.x0) * ppm), H = Math.round(TALL * ppm), c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d')!, face = '"IBM Plex Sans", Arial, sans-serif', GREEN = '#0e6b43', BLUE = '#1c4fa6', u = H / 100; // u: a hundredth of its height
  g.fillStyle = GREEN; g.fillRect(0, 0, W, H); g.strokeStyle = '#fff'; g.lineWidth = 2 * u; g.beginPath(); g.roundRect(2.6 * u, 2.6 * u, W - 5.2 * u, H - 5.2 * u, 5 * u); g.stroke(); g.textBaseline = 'middle';
  // The bent arrow stands over the lane to be in; the names take the room beside it.
  const bend = p.kind === 'advance' ? Math.min(W * 0.3, 40 * u) : 0, x0 = 8 * u + (side < 0 ? bend : 0), x1 = W - 8 * u - (side > 0 ? bend : 0), mid = (x0 + x1) / 2, room = x1 - x0;
  const fit = (text: string, most: number, weight: number, width: number) => { let big = most; do g.font = `${weight} ${big}px ${face}`; while (g.measureText(text).width > width && (big -= u) > 7 * u); return g.measureText(text).width; };
  /** The expressway symbol: a white square with a road running up into the distance. */
  const symbol = (x: number, y: number, size: number) => { g.fillStyle = '#fff'; g.fillRect(x, y, size, size); g.fillStyle = BLUE; g.beginPath(); g.moveTo(x + size * 0.18, y + size * 0.9); g.lineTo(x + size * 0.44, y + size * 0.2); g.lineTo(x + size * 0.56, y + size * 0.2); g.lineTo(x + size * 0.82, y + size * 0.9); g.closePath(); g.fill(); g.fillStyle = '#fff'; g.fillRect(x + size * 0.48, y + size * 0.3, size * 0.04, size * 0.5); };
  const shown = p.kind === 'ahead' && lines[0] && isCode(lines[0]) && lines[1] && !isCode(lines[1]) ? [`${lines[0]} (${lines[1]})`] : lines.filter(Boolean), rows = Math.max(1, shown.length), rowH = (62 * u) / rows;
  shown.forEach((text, k) => { const y = 6 * u + rowH * (k + 0.5), big = Math.min(23 * u, rowH * 0.62);
    if (isCode(text)) { const w = fit(text, big, 700, room - 34 * u), box = w + 32 * u, h = Math.min(rowH * 0.86, 30 * u), x = mid - box / 2; g.fillStyle = BLUE; g.beginPath(); g.roundRect(x, y - h / 2, box, h, 2 * u); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = u; g.stroke(); g.fillStyle = '#fff'; g.textAlign = 'left'; g.fillText(text, x + 5 * u, y + u); symbol(x + box - h * 0.82, y - h * 0.34, h * 0.68); }
    else { fit(text, big, 600, room); g.fillStyle = '#fff'; g.textAlign = 'center'; g.fillText(text, mid, y + u); } });
  g.fillStyle = '#fff'; const small = (text: string, x: number, y: number) => { g.font = `600 ${11 * u}px ${face}`; const w = g.measureText(text).width + 6 * u, left = Math.max(5 * u, Math.min(W - w - 5 * u, x - w / 2)); g.lineWidth = 0.9 * u; g.strokeStyle = '#fff'; g.strokeRect(left, y - 8 * u, w, 16 * u); g.textAlign = 'left'; g.fillText(text, left + 3 * u, y + 0.6 * u); return [left, left + w]; };
  if (p.kind === 'advance') {
    small(`${num} · ${away} m`.trim(), mid, 82 * u); const x = side < 0 ? bend * 0.55 + 4 * u : W - bend * 0.55 - 4 * u, k = Math.min(1, bend / (34 * u));
    g.save(); g.translate(x, 52 * u); g.scale(side * k, 1); g.lineWidth = 7.5 * u; g.strokeStyle = '#fff'; g.beginPath(); g.moveTo(-8 * u, 38 * u); g.lineTo(-8 * u, -4 * u); g.quadraticCurveTo(-8 * u, -20 * u, 5 * u, -24 * u); g.stroke(); g.beginPath(); g.moveTo(17 * u, -28 * u); g.lineTo(1 * u, -38 * u); g.lineTo(6 * u, -9 * u); g.closePath(); g.fill(); g.restore();
  } else {
    // An arrow down over the middle of each lane, and at an exit its number where no arrow is.
    const xs = p.arrows.map(a => (a - p.x0) * ppm); for (const x of xs) { g.beginPath(); for (const [a, b] of [[-3.6, 70], [3.6, 70], [3.6, 82], [10, 82], [0, 95], [-10, 82], [-3.6, 82]]) g.lineTo(x + a * u, b * u); g.closePath(); g.fill(); }
    if (p.kind === 'exit' && num) small(num, side < 0 ? Math.min(...xs) - 34 * u : Math.max(...xs) + 34 * u, 83 * u);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
/** In a tunnel there is only a metre or so under the roof: one long low board, lit from inside, with the exit on its own side and the road ahead on the other. */
const LOW = 1.0;
function lowBoard(p: Panel, lines: [string, string], side: -1 | 1, num: string, away: number): THREE.Texture {
  const ppm = Math.min(170, 2048 / (p.x1 - p.x0)), W = Math.round((p.x1 - p.x0) * ppm), H = Math.round(LOW * ppm), c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d')!, u = H / 100, face = '"IBM Plex Sans", Arial, sans-serif';
  g.fillStyle = '#0e6b43'; g.fillRect(0, 0, W, H); g.strokeStyle = '#fff'; g.lineWidth = 3 * u; g.strokeRect(4 * u, 4 * u, W - 8 * u, H - 8 * u); g.fillStyle = '#fff'; g.textBaseline = 'middle'; const leave = p.kind !== 'ahead', arrow = 74 * u, room = W - arrow - 34 * u, x0 = side < 0 && leave ? arrow + 18 * u : 18 * u;
  // The arrow: down to the lanes that carry on, or up and out to the side the exit is on.
  g.save(); g.translate(side < 0 && leave ? 14 * u + arrow / 2 : W - 14 * u - arrow / 2, H / 2); if (leave) g.rotate(side * Math.PI / 4); else g.rotate(Math.PI); g.beginPath(); for (const [a, b] of [[-6, 30], [6, 30], [6, -6], [20, -6], [0, -32], [-20, -6], [-6, -6]]) g.lineTo(a * u, b * u); g.closePath(); g.fill(); g.restore();
  const names = lines.filter(Boolean), fit = (text: string, size: number, weight: number, width: number) => { let z = size; do g.font = `${weight} ${z}px ${face}`; while (g.measureText(text).width > width && (z -= u) > 12 * u); return g.measureText(text).width; };
  if (leave) { const text = names.join(' · '); fit(text, 44 * u, 700, room); g.fillText(text, x0, 36 * u); fit(`${num} · ${p.kind === 'exit' ? 'now' : `${away} m`}`, 27 * u, 600, room); g.fillText(p.kind === 'exit' ? num : `${num} · ${away} m`, x0, 74 * u); }
  else { const text = names.join(' · '); let x = x0; if (isCode(names[0] ?? '')) { const w = fit(names[0], 46 * u, 700, room * 0.5); g.fillStyle = '#1c4fa6'; g.fillRect(x, 20 * u, w + 20 * u, 60 * u); g.lineWidth = 2 * u; g.strokeRect(x, 20 * u, w + 20 * u, 60 * u); g.fillStyle = '#fff'; g.fillText(names[0], x + 10 * u, H / 2 + u); x += w + 36 * u; if (names[1]) { fit(names[1], 42 * u, 600, room - (x - x0)); g.fillText(names[1], x, H / 2 + u); } } else { fit(text, 46 * u, 700, room); g.fillText(text, x, H / 2 + u); } }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
interface Spot { exit: Turnoff; s: number; ahead: number; x: number; z: number; now: boolean; group: THREE.Group | null; boards: ReturnType<typeof matt>[] }

/** Overhead gantries before each exit, built as the player comes near. */
export class Signs {
  readonly group = new THREE.Group(); solids: Solids | null = null;
  private spots: Spot[] = []; private net: Network; private lit = 0.04;
  private steel = matt({ color: 0x8f969c }); private back = matt({ color: 0x6d7378 }); private unit = new THREE.BoxGeometry(1, 1, 1); private face = new THREE.PlaneGeometry(1, 1);
  constructor(net: Network) {
    this.net = net;
    for (const back of [40, 480, 1000]) for (const e of net.exits) { const now = back === 40, s = e.s - back; if (s < 60 || (!now && e.strip.kind === 'ramp') || this.spots.some(o => o.exit.strip === e.strip && Math.abs(o.s - s) < (back === 1000 ? 260 : 90))) continue; const f = frameAt(e.strip, s); this.spots.push({ exit: e, s, ahead: back, now, x: f.x, z: f.z, group: null, boards: [] }); }
  }
  update(x: number, z: number, reach: number) {
    let built = 0;
    for (const o of this.spots) { const d = Math.hypot(o.x - x, o.z - z);
      if (!o.group && d < reach && built < 1) { built++; o.group = this.build(o); this.group.add(o.group); }
      else if (o.group && d > reach * 1.3) { this.group.remove(o.group); this.solids?.drop(o); for (const m of o.boards) { m.map?.dispose(); m.dispose(); } o.boards = []; o.group = null; } }
  }
  private build(o: Spot): THREE.Group {
    const g = new THREE.Group(), spot = this.place(o); if (!spot) return g;
    const { f, s, roof } = spot, e = o.exit; g.position.set(f.x, f.y, f.z); g.rotation.y = Math.atan2(-f.tx, -f.tz); // local +x is right of travel, +z faces oncoming drivers
    const box = (w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material) => { const b = new THREE.Mesh(this.unit, m); b.scale.set(w, h, d); b.position.set(x, y, z); b.castShadow = true; g.add(b); };
    if (roof) { this.hang(g, o, f, s); return g; }
    const l = -f.half - 0.55, r = f.half + 0.55;
    for (const x of [l, r]) box(0.34, 8.6, 0.34, x, 3.7, 0, this.steel); this.solids?.set(o, [l, r].map(x => ({ x: f.x - f.tz * x, y: f.y - 0.6, z: f.z + f.tx * x, r: 0.2, tall: 8.6 })));
    for (const y of [6.4, 7.9]) box(r - l, 0.2, 0.2, (l + r) / 2, y, 0, this.steel);
    for (let x = l + 1.2; x < r; x += 1.5) box(0.09, 1.5, 0.09, x, 7.15, 0, this.steel);
    const away = Math.max(100, Math.round((e.s - s) / 50) * 50), num = e.num ? `EXIT ${e.num}` : 'EXIT', all = lanesAt(st0(o), s), side = (e.side < 0 ? -1 : 1) as -1 | 1, out = all > 3 ? Math.min(2, lanesAt(e.to, Math.min(60, e.to.s[e.to.n - 1] / 2))) : 1;
    // The panels meet edge to edge from one post to the other.
    for (const p of panels(f.half, all, side, out, o.now, !!e.ahead[0])) { const t = board(p, p.kind === 'ahead' ? e.ahead : e.lines, side, num, away), m = matt({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: this.lit }), b = new THREE.Mesh(this.face, m), w = p.x1 - p.x0 - 0.06, x = (p.x0 + p.x1) / 2; o.boards.push(m); b.scale.set(w, TALL, 1); b.position.set(x, 7.25, 0.24); g.add(b); box(w + 0.04, TALL + 0.08, 0.08, x, 7.25, 0.18, this.back); }
    return g;
  }
  /** In a tunnel the boards hang from the roof, one lit panel over the lanes that leave and one over those that carry on. */
  private hang(g: THREE.Group, o: Spot, f: { half: number }, s: number) {
    const e = o.exit, all = lanesAt(st0(o), s), side = (e.side < 0 ? -1 : 1) as -1 | 1, out = all > 3 ? Math.min(2, lanesAt(e.to, Math.min(60, e.to.s[e.to.n - 1] / 2))) : 1, away = Math.max(100, Math.round((e.s - s) / 50) * 50), num = e.num ? `EXIT ${e.num}` : 'EXIT', y = TUNNEL_H - 0.12 - LOW / 2;
    for (const p of panels(f.half - 0.5, all, side, out, o.now, !!e.ahead[0])) { const t = lowBoard(p, p.kind === 'ahead' ? e.ahead : e.lines, side, num, away), m = matt({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.55 }), b = new THREE.Mesh(this.face, m), w = p.x1 - p.x0 - 0.08, x = (p.x0 + p.x1) / 2; o.boards.push(m); b.scale.set(w, LOW, 1); b.position.set(x, y, 0.1); g.add(b);
      const box = new THREE.Mesh(this.unit, this.back); box.scale.set(w + 0.05, LOW + 0.06, 0.16); box.position.set(x, y, 0); g.add(box); }
  }
  /** Steps back up the road until both posts stand clear and nothing passes overhead. */
  private place(o: Spot) {
    const st = o.exit.strip;
    for (let k = 0; k < 10; k++) {
      const s = o.s - k * 15; if (s < 20) return null; const f = frameAt(st, s), at = (r: number) => this.net.index.at(f.x - f.tz * r, f.z + f.tx * r, 0.3), i = Math.max(1, st.s.findIndex(v => v >= s));
      if ([-4, 0, 4].some(d => (st.flags[i + d] ?? 0) & FLAG.roof)) { const clear = Math.floor(s / FANS) * FANS - 6; for (const q of [clear, s]) { /* just before a pair of fans, so none hangs in front of it */ const n = st.s.findIndex(v => v >= q); if (n > 0 && [-1, 0, 1].every(d => (st.flags[n + d] ?? 0) & FLAG.roof)) return { f: frameAt(st, q), s: q, roof: true }; } continue; } const near = (h: { y: number }) => h.y > f.y - 2 && h.y < f.y + 12;
      if (!at(-f.half - 0.75).some(near) && !at(f.half + 0.75).some(h => near(h) && Math.abs(h.lateral) < h.strip.half[h.i]) && [-0.5, 0, 0.5].every(u => at(u * f.half).every(h => h.strip === st || !near(h) || Math.abs(h.y - f.y) < 0.4))) return { f, s, roof: false };
    }
    return null;
  }
  night(n: number) { this.lit = 0.04 + n * 0.5; for (const o of this.spots) for (const m of o.boards) if (m.emissiveIntensity !== 0.55) m.emissiveIntensity = this.lit; }
}

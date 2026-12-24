import type { Spot } from '../game/checks.ts';
import type { Island } from '../game/island.ts';
import { LAND } from '../game/mapfile.ts';
import type { Network } from '../game/network.ts';
import { frameAt } from '../roads/strip.ts';

interface Label { x: number; z: number; text: string; road: boolean }
/** The whole map, north up. Drag to move, wheel or pinch to zoom. */
export class Atlas {
  private g: CanvasRenderingContext2D; private canvas: HTMLCanvasElement;
  private main = new Path2D(); private slip = new Path2D(); private labels: Label[] = [];
  private box = { x0: Infinity, z0: Infinity, x1: -Infinity, z1: -Infinity };
  private view = { x: 0, z: 0, k: 1 }; private fit = 1; private me = { x: 0, z: 0, yaw: 0 };
  /** The race route, if there is one. */
  route: Path2D | null = null;
  /** Spots to go and look at, and the one picked on the map or in the list. */
  /** Other players: magenta arrows with their names above. */ others: Iterable<{ x: number; z: number; name?: string; yaw?: number }> = [];
  checks: Spot[] = []; picked: Spot | null = null;
  /** Called when a spot is tapped on the map. */
  onPick: (s: Spot | null) => void = () => {};
  private moved = 0;
  private touches = new Map<number, { x: number; y: number }>();
  /** Where a mouse is over the map. The map draws its own pointer there, so it can never be lost against the roads. */
  private hover: { x: number; y: number } | null = null;

  private land: { image: HTMLCanvasElement; x: number; z: number; step: number } | null = null; private streets: [Path2D, Path2D] = [new Path2D(), new Path2D()];
  /** The coast, water and woods as a picture, and the streets worth showing at this size. */
  private under(island: Island) {
    const f = island.far, c = document.createElement('canvas'); c.width = f.w; c.height = f.h; const g = c.getContext('2d')!, d = g.createImageData(f.w, f.h), tone: Record<number, [number, number, number]> = { [LAND.water]: [14, 34, 58], [LAND.wood]: [22, 44, 38], [LAND.sand]: [52, 48, 46], [LAND.grass]: [28, 42, 46], [LAND.town]: [36, 40, 58], [LAND.works]: [44, 42, 50], [LAND.paved]: [40, 44, 60] };
    for (let i = 0; i < f.data.length; i++) { const t = tone[f.data[i]] ?? tone[LAND.water]; d.data.set([t[0], t[1], t[2], 255], i * 4); } g.putImageData(d, 0, 0); this.land = { image: c, x: f.x, z: f.z, step: f.step };
    for (const s of island.streets) { const p = this.streets[s.rank < 2 ? 0 : 1]; s.pts.forEach((q, i) => { if (i) p.lineTo(q[0], q[1]); else p.moveTo(q[0], q[1]); }); }
  }
  constructor(canvas: HTMLCanvasElement, net: Network, island?: Island) {
    this.canvas = canvas; this.g = canvas.getContext('2d')!; if (island) this.under(island);
    for (const s of net.strips) {
      const p = s.kind === 'carriageway' ? this.main : this.slip;
      for (let i = 0; i < s.n; i++) { if (i % 3 && i < s.n - 1) continue; if (i) p.lineTo(s.x[i], s.z[i]); else p.moveTo(s.x[i], s.z[i]); const b = this.box; b.x0 = Math.min(b.x0, s.x[i]); b.x1 = Math.max(b.x1, s.x[i]); b.z0 = Math.min(b.z0, s.z[i]); b.z1 = Math.max(b.z1, s.z[i]); }
    }
    for (const s of net.strips) s.parts.forEach((p, k) => { if (!/-[NE]$/.test(p.id)) return; const end = s.parts[k + 1]?.at ?? s.n - 1; for (const q of end - p.at > 3500 ? [0.15, 0.5, 0.85] : [0.5]) { const i = Math.floor(p.at + (end - p.at) * q); this.labels.push({ x: s.x[i], z: s.z[i], text: p.road === 'LBR' ? 'Lornie–Braddell' : p.road, road: true }); } });
    for (const e of net.exits) if (e.strip.kind === 'carriageway') { const f = frameAt(e.strip, e.s); this.labels.push({ x: f.x, z: f.z, text: `${e.num ? `${e.num} ` : ''}${e.lines[0]}`, road: false }); }
    canvas.addEventListener('wheel', e => { e.preventDefault(); this.zoom(Math.exp(-e.deltaY * 0.0015), e.offsetX, e.offsetY); }, { passive: false });
    canvas.addEventListener('pointerdown', e => { canvas.setPointerCapture(e.pointerId); this.touches.set(e.pointerId, { x: e.offsetX, y: e.offsetY }); canvas.classList.add('dragging'); this.moved = 0; });
    canvas.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse') return; this.hover = { x: e.offsetX, y: e.offsetY }; if (!this.touches.size) this.draw(); });
    canvas.addEventListener('pointerleave', () => { this.hover = null; this.draw(); });
    canvas.addEventListener('pointermove', e => {
      const was = this.touches.get(e.pointerId); if (!was) return; const other = [...this.touches].find(([id]) => id !== e.pointerId)?.[1], now = { x: e.offsetX, y: e.offsetY };
      if (other) this.zoom(Math.hypot(now.x - other.x, now.y - other.y) / Math.max(20, Math.hypot(was.x - other.x, was.y - other.y)), other.x, other.y);
      else { this.view.x -= (now.x - was.x) / this.view.k; this.view.z -= (now.y - was.y) / this.view.k; this.draw(); }
      this.moved += Math.hypot(now.x - was.x, now.y - was.y);
      this.touches.set(e.pointerId, now);
    });
    for (const n of ['pointerup', 'pointercancel'] as const) canvas.addEventListener(n, e => { const one = this.touches.size === 1; this.touches.delete(e.pointerId); if (!this.touches.size) canvas.classList.remove('dragging');
      // A tap, not a drag: pick the spot under it, or clear the pick.
      if (n === 'pointerup' && one && this.moved < 8 && this.checks.length) { const v = this.view, w = canvas.clientWidth / 2, h = canvas.clientHeight / 2; let best: Spot | null = null, d = 22;
        for (const c of this.checks) { const e2 = Math.hypot((c.x - v.x) * v.k + w - e.offsetX, (c.z - v.z) * v.k + h - e.offsetY); if (e2 < d) { d = e2; best = c; } } this.pick(best); this.onPick(best); } });
    addEventListener('resize', () => { if (canvas.clientWidth) this.whole(); });
  }
  /** Call once the canvas is on screen. */
  show(x: number, z: number, yaw: number) { this.me = { x, z, yaw }; this.touches.clear(); this.hover = null; this.canvas.classList.remove('dragging'); this.whole(); }
  /** Highlights a spot and brings it into view. */
  pick(s: Spot | null, centre = false) { this.picked = s; if (s && centre) this.view = { x: s.x, z: s.z, k: Math.max(this.view.k, this.fit * 6) }; this.draw(); }
  whole() { const b = this.box, w = this.canvas.clientWidth, h = this.canvas.clientHeight; this.fit = Math.min((w - 80) / (b.x1 - b.x0), (h - 80) / (b.z1 - b.z0)); this.view = { x: (b.x0 + b.x1) / 2, z: (b.z0 + b.z1) / 2, k: this.fit }; this.draw(); }
  zoomBy(f: number) { this.zoom(f, this.canvas.clientWidth / 2, this.canvas.clientHeight / 2); }
  centreOnMe() { this.view = { x: this.me.x, z: this.me.z, k: Math.max(this.view.k, this.fit * 4) }; this.draw(); }
  /** Zooms while keeping the place under (px, py) still. */
  private zoom(f: number, px: number, py: number) {
    const v = this.view, w = this.canvas.clientWidth / 2, h = this.canvas.clientHeight / 2, k = Math.max(this.fit * 0.8, Math.min(1.5, v.k * f));
    v.x += (px - w) / v.k - (px - w) / k; v.z += (py - h) / v.k - (py - h) / k; v.k = k; this.draw();
  }
  private draw() {
    const c = this.canvas, w = c.clientWidth, h = c.clientHeight, dpr = Math.min(2, devicePixelRatio), g = this.g, v = this.view; if (!w) return;
    if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
    const css = getComputedStyle(document.documentElement), ink = (n: string) => css.getPropertyValue(n).trim(), at = (x: number, z: number): [number, number] => [(x - v.x) * v.k + w / 2, (z - v.z) * v.k + h / 2];
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.fillStyle = ink('--bg'); g.fillRect(0, 0, w, h);
    g.setTransform(dpr * v.k, 0, 0, dpr * v.k, dpr * (w / 2 - v.x * v.k), dpr * (h / 2 - v.z * v.k)); g.lineJoin = g.lineCap = 'round';
    if (this.land) { g.imageSmoothingEnabled = true; g.drawImage(this.land.image, this.land.x, this.land.z, this.land.image.width * this.land.step, this.land.image.height * this.land.step); g.strokeStyle = ink('--ink-muted'); g.globalAlpha = 0.45; g.lineWidth = Math.max(10, 0.9 / v.k); g.stroke(this.streets[0]); if (v.k > this.fit * 1.6) { g.globalAlpha = 0.35; g.lineWidth = Math.max(8, 0.7 / v.k); g.stroke(this.streets[1]); } g.globalAlpha = 1; }
    g.strokeStyle = ink('--ink-muted'); g.lineWidth = Math.max(8, 1.6 / v.k); g.stroke(this.slip);
    g.strokeStyle = ink('--ink'); g.lineWidth = Math.max(12, 2.6 / v.k); g.stroke(this.main); if (this.route) { g.strokeStyle = ink('--cyan'); g.lineWidth = Math.max(16, 4 / v.k); g.stroke(this.route); }
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.textBaseline = 'middle'; g.textAlign = 'center';
    const [mx, my] = at(this.me.x, this.me.z), taken: [number, number, number, number][] = [[mx - 14, my - 14, mx + 14, my + 14]];
    for (const l of this.labels) {
      const [x, y] = at(l.x, l.z); if (x < -80 || y < -20 || x > w + 80 || y > h + 20 || (!l.road && v.k < this.fit * 3.2)) continue; // exit names appear once zoomed in
      g.font = l.road ? `700 14px ${ink('--font-display')}` : `500 13px ${ink('--font-sans')}`; const half = g.measureText(l.text).width / 2 + 7;
      // Try beside, above and below the spot, further out each time, and leave it out if nothing is free.
      const tries: [number, number][] = l.road ? [[0, 0]] : [18, 36, 54].flatMap(d => [[0, -d], [0, d], [half + 8, -d / 2], [-half - 8, -d / 2]] as [number, number][]);
      const spot = tries.map(([dx, dy]): [number, number, number, number] => [x + dx - half, y + dy - 11, x + dx + half, y + dy + 11]).find(b => b[0] > 2 && b[2] < w - 2 && b[1] > 2 && b[3] < h - 2 && !taken.some(t => b[0] < t[2] && b[2] > t[0] && b[1] < t[3] && b[3] > t[1])); if (!spot) continue;
      taken.push(spot); const cx = (spot[0] + spot[2]) / 2, cy = (spot[1] + spot[3]) / 2;
      if (!l.road) { g.strokeStyle = ink('--line-strong'); g.lineWidth = 1; g.beginPath(); g.moveTo(x, y); g.lineTo(cx, cy); g.stroke(); }
      g.fillStyle = ink(l.road ? '--surface-raised' : '--surface'); g.strokeStyle = ink('--line-strong'); g.lineWidth = 1; g.beginPath(); g.roundRect(spot[0], spot[1], half * 2, 22, 5); g.fill(); g.stroke(); g.fillStyle = ink('--ink'); g.fillText(l.text, cx, cy + 1);
    }
    // Spots to check: a numbered pin each, the picked one larger with its note beside it.
    for (const o of this.others) if (Number.isFinite(o.x)) { const [x, y] = at(o.x, o.z); if (x < -40 || y < -20 || x > w + 40 || y > h + 20) continue; g.fillStyle = ink('--magenta'); g.strokeStyle = ink('--bg'); g.lineWidth = 3; g.save(); g.translate(x, y); g.beginPath(); if (o.yaw === undefined) g.arc(0, 0, 6, 0, Math.PI * 2); else { g.rotate(-o.yaw); g.moveTo(0, -11); g.lineTo(7.5, 8.5); g.lineTo(0, 4); g.lineTo(-7.5, 8.5); g.closePath(); } g.stroke(); g.fill(); g.restore();
      if (o.name) { g.font = `600 13px ${ink('--font-display')}`; g.textAlign = 'center'; g.lineJoin = 'round'; g.lineWidth = 4; g.strokeText(o.name, x, y - 21); g.fillStyle = ink('--magenta-ink') || ink('--magenta'); g.fillText(o.name, x, y - 21); } }
    g.save(); g.translate(mx, my); g.rotate(-this.me.yaw); g.fillStyle = ink('--cyan'); g.strokeStyle = ink('--bg'); g.lineWidth = 3; g.beginPath(); g.moveTo(0, -13); g.lineTo(9, 10); g.lineTo(0, 5); g.lineTo(-9, 10); g.closePath(); g.stroke(); g.fill(); g.restore();
    for (const c of this.checks) { const [x, y] = at(c.x, c.z); if (x < -20 || y < -20 || x > w + 20 || y > h + 20) continue; const big = c === this.picked, r = big ? 13 : 10;
      g.fillStyle = ink('--magenta'); g.strokeStyle = ink('--bg'); g.lineWidth = 3; g.beginPath(); g.moveTo(x, y); g.arc(x, y - r - 6, r, Math.PI * 0.75, Math.PI * 2.25); g.closePath(); g.stroke(); g.fill();
      g.fillStyle = ink('--on-accent'); g.font = `700 ${big ? 13 : 11}px ${ink('--font-mono')}`; g.fillText(String(c.n), x, y - r - 5); }
    if (this.hover) { const { x, y } = this.hover; g.strokeStyle = ink('--bg'); g.lineWidth = 4; g.beginPath(); g.arc(x, y, 9, 0, Math.PI * 2); g.stroke(); g.strokeStyle = ink('--cyan'); g.lineWidth = 2; g.beginPath(); g.arc(x, y, 9, 0, Math.PI * 2); for (const [a, b, c, d] of [[x - 16, y, x - 5, y], [x + 5, y, x + 16, y], [x, y - 16, x, y - 5], [x, y + 5, x, y + 16]]) { g.moveTo(a, b); g.lineTo(c, d); } g.stroke(); }
    // Scale bar and north.
    const step = [100, 200, 500, 1000, 2000, 5000].find(m => m * v.k > 70) ?? 5000, len = step * v.k; g.strokeStyle = g.fillStyle = ink('--ink-muted'); g.lineWidth = 2; g.beginPath(); g.moveTo(16, h - 22); g.lineTo(16, h - 16); g.lineTo(16 + len, h - 16); g.lineTo(16 + len, h - 22); g.stroke();
    g.font = `500 12px ${ink('--font-mono')}`; g.fillText(step < 1000 ? `${step} m` : `${step / 1000} km`, 16 + len / 2, h - 30); g.fillText('N', w - 22, 36); g.beginPath(); g.moveTo(w - 22, 10); g.lineTo(w - 16, 25); g.lineTo(w - 28, 25); g.closePath(); g.fill();
  }
}

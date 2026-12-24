import type { Spot } from '../game/checks.ts';
import type { Listener, Square } from '../game/island.ts';
import { ACROSS, LAND, SQUARE } from '../game/mapfile.ts';
import type { Network } from '../game/network.ts';

const CELL = 1000;
export class Minimap implements Listener {
  private g: CanvasRenderingContext2D;
  private cells = new Map<string, Path2D>();
  private size = 0;
  private canvas: HTMLCanvasElement;
  /** The race route, if there is one. */
  route: Path2D | null = null;
  /** Spots to check, drawn as small pins. */
  checks: Spot[] = [];
  /** Other players. */
  others: Iterable<{ x: number; z: number; name?: string }> = [];
  private ink = '#e8ecff'; private accent = '#19e6ff'; private pin = '#ff2bd6'; private sea = '#14538a';
  constructor(canvas: HTMLCanvasElement, net: Network) {
    this.canvas = canvas; this.g = canvas.getContext('2d')!;
    for (const s of net.strips) for (let i = 0; i < s.n - 1; i += 3) { const j = Math.min(i + 3, s.n - 1), k = `${Math.floor(s.x[i] / CELL)},${Math.floor(s.z[i] / CELL)}`; let p = this.cells.get(k); if (!p) this.cells.set(k, (p = new Path2D())); p.moveTo(s.x[i], s.z[i]); p.lineTo(s.x[j], s.z[j]); }
    const css = getComputedStyle(canvas); this.ink = css.getPropertyValue('--ink-muted').trim() || this.ink; this.accent = css.getPropertyValue('--cyan-ink').trim() || this.accent; this.pin = css.getPropertyValue('--magenta').trim() || this.pin; const sea = css.getPropertyValue('--map-water').trim(); if (/^#[0-9a-f]{6}$/i.test(sea)) this.sea = sea;
  }
  private streets = new Map<string, [Path2D, Path2D]>();
  /** Water, a texel for each cell of the map. */
  private seas = new Map<string, HTMLCanvasElement>();
  add(s: Square) {
    if (s.tile.cover.includes(LAND.water)) { const c = document.createElement('canvas'), n = parseInt(this.sea.slice(1), 16); c.width = c.height = ACROSS; const g = c.getContext('2d')!, d = g.createImageData(ACROSS, ACROSS); s.tile.cover.forEach((v, i) => { d.data.set([n >> 16, (n >> 8) & 255, n & 255, v === LAND.water ? 255 : 0], i * 4); }); g.putImageData(d, 0, 0); this.seas.set(s.key, c); }
    const big = new Path2D(), small = new Path2D(); for (const st of s.tile.streets) { const p = st.rank < 4 ? big : small; st.pts.forEach((q, i) => { if (i) p.lineTo(q[0], q[1]); else p.moveTo(q[0], q[1]); }); } this.streets.set(s.key, [big, small]);
  }
  drop(s: Square) { this.streets.delete(s.key); this.seas.delete(s.key); }
  draw(x: number, z: number, yaw: number) {
    const css = this.canvas.clientWidth, dpr = Math.min(2, devicePixelRatio), size = Math.round(css * dpr);
    if (!size) return; if (size !== this.size) this.canvas.width = this.canvas.height = this.size = size;
    const g = this.g, k = size / 1300, r = size / 2 - 11 * dpr; // about 1.3 km across, car's heading upwards
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, size, size);
    g.translate(size / 2, size * 0.62); g.rotate(yaw); g.scale(k, k); g.translate(-x, -z);
    g.globalAlpha = 0.85; for (const [key, c] of this.seas) { const [a, b] = key.split('_').map(Number); if (Math.hypot(Math.max(0, a * SQUARE - x, x - (a + 1) * SQUARE), Math.max(0, b * SQUARE - z, z - (b + 1) * SQUARE)) < 1400) g.drawImage(c, a * SQUARE, b * SQUARE, SQUARE, SQUARE); } g.globalAlpha = 1;
    g.strokeStyle = this.ink; g.lineCap = 'round'; g.globalAlpha = 0.5; for (const [key, [big, small]] of this.streets) { const [a, b] = key.split('_').map(Number); if (Math.hypot(Math.max(0, a * 2000 - x, x - a * 2000 - 2000), Math.max(0, b * 2000 - z, z - b * 2000 - 2000)) > 1400) continue; g.lineWidth = 6; g.stroke(small); g.lineWidth = 11; g.stroke(big); } g.globalAlpha = 1;
    g.lineWidth = 16; const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL); for (let a = cx - 1; a <= cx + 1; a++) for (let b = cz - 1; b <= cz + 1; b++) { const p = this.cells.get(`${a},${b}`); if (p) g.stroke(p); } if (this.route) { g.lineWidth = 22; g.lineJoin = 'round'; g.strokeStyle = this.accent; g.stroke(this.route); }
    g.fillStyle = this.pin; for (const c of this.checks) if (Math.abs(c.x - x) < 900 && Math.abs(c.z - z) < 900) { g.beginPath(); g.arc(c.x, c.z, 34, 0, Math.PI * 2); g.fill(); }
    g.fillStyle = this.pin; for (const o of this.others) if (Math.abs(o.x - x) < 900 && Math.abs(o.z - z) < 900) { g.beginPath(); g.arc(o.x, o.z, 30, 0, Math.PI * 2); g.fill(); }
    // Their names stay upright, so they are written once the turn is undone.
    { const c = Math.cos(yaw), s = Math.sin(yaw); g.setTransform(1, 0, 0, 1, 0, 0); g.font = `600 ${11 * dpr}px 'Chakra Petch', sans-serif`; g.textAlign = 'center'; g.textBaseline = 'bottom'; g.lineWidth = 3 * dpr; g.lineJoin = 'round'; g.strokeStyle = 'rgba(5,6,13,.85)'; g.fillStyle = this.pin;
      for (const o of this.others) { if (!o.name || !(Math.abs(o.x - x) < 900 && Math.abs(o.z - z) < 900)) continue; const a = (o.x - x) * k, b = (o.z - z) * k, px = size / 2 + a * c - b * s, py = size * 0.62 + a * s + b * c - 32 * k; if (Math.hypot(px - size / 2, py - size / 2) > size / 2 - 8 * dpr) continue; g.strokeText(o.name, px, py); g.fillText(o.name, px, py); } }
    // North rides round the rim, because the map turns with the car.
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#e8ecff'; g.font = `700 ${13 * dpr}px 'Chakra Petch', sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('N', size / 2 + Math.sin(yaw) * r, size / 2 - Math.cos(yaw) * r);
    g.setTransform(dpr, 0, 0, dpr, size / 2, size * 0.62); g.fillStyle = this.accent; g.beginPath(); g.moveTo(0, -8); g.lineTo(5.5, 6); g.lineTo(0, 3); g.lineTo(-5.5, 6); g.fill();
  }
}

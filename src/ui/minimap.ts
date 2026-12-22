import type { Network } from '../game/network.ts';

export class Minimap {
  private g: CanvasRenderingContext2D;
  private path = new Path2D();
  private size = 0;
  private canvas: HTMLCanvasElement;
  private ink = '#e8ecff'; private accent = '#19e6ff';
  constructor(canvas: HTMLCanvasElement, net: Network) {
    this.canvas = canvas; this.g = canvas.getContext('2d')!;
    for (const s of net.strips) for (let i = 0; i < s.n; i += 3) if (i) this.path.lineTo(s.x[i], s.z[i]); else this.path.moveTo(s.x[i], s.z[i]);
    const css = getComputedStyle(canvas); this.ink = css.getPropertyValue('--ink-muted').trim() || this.ink; this.accent = css.getPropertyValue('--cyan-ink').trim() || this.accent;
  }
  draw(x: number, z: number, yaw: number) {
    const css = this.canvas.clientWidth, dpr = Math.min(2, devicePixelRatio), size = Math.round(css * dpr);
    if (!size) return; if (size !== this.size) this.canvas.width = this.canvas.height = this.size = size;
    const g = this.g, k = size / 1300, r = size / 2 - 11 * dpr; // about 1.3 km across, car's heading upwards
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, size, size);
    g.translate(size / 2, size * 0.62); g.rotate(yaw); g.scale(k, k); g.translate(-x, -z);
    g.lineWidth = 16; g.strokeStyle = this.ink; g.lineJoin = 'round'; g.stroke(this.path);
    // North rides round the rim, because the map turns with the car.
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#e8ecff'; g.font = `700 ${13 * dpr}px 'Chakra Petch', sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('N', size / 2 + Math.sin(yaw) * r, size / 2 - Math.cos(yaw) * r);
    g.setTransform(dpr, 0, 0, dpr, size / 2, size * 0.62); g.fillStyle = this.accent; g.beginPath(); g.moveTo(0, -8); g.lineTo(5.5, 6); g.lineTo(0, 3); g.lineTo(-5.5, 6); g.fill();
  }
}

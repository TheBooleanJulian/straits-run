import * as THREE from 'three';
import { frameAt } from '../roads/strip.ts';
import type { Network, Sign } from './network.ts';

function board(lines: [string, string], note: string, arrow: 'left' | 'up'): THREE.Texture {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const g = c.getContext('2d')!;
  g.fillStyle = '#0b5f3c'; g.fillRect(0, 0, 1024, 512); g.strokeStyle = '#fff'; g.lineWidth = 12; g.beginPath(); g.roundRect(18, 18, 988, 476, 34); g.stroke();
  g.fillStyle = '#fff'; g.textBaseline = 'middle'; const face = '"IBM Plex Sans", Arial, sans-serif'; let big = 170; do g.font = `700 ${big}px ${face}`; while (g.measureText(lines[0]).width > 640 && (big -= 6) > 60); g.fillText(lines[0], 70, 150);
  g.font = '600 118px "IBM Plex Sans", Arial, sans-serif'; g.fillText(lines[1], 70, 300, 560); g.font = '600 76px "IBM Plex Sans", Arial, sans-serif'; g.fillText(note, 70, 418);
  g.translate(805, 262); if (arrow === 'left') g.rotate(-Math.PI / 4);
  g.beginPath(); g.moveTo(0, -165); g.lineTo(95, -45); g.lineTo(32, -45); g.lineTo(32, 160); g.lineTo(-32, 160); g.lineTo(-32, -45); g.lineTo(-95, -45); g.closePath(); g.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

/** Overhead gantries before each exit. */
export class Signs {
  readonly group = new THREE.Group();
  private boards: THREE.MeshLambertMaterial[] = [];
  constructor(net: Network) {
    const steel = new THREE.MeshLambertMaterial({ color: 0x8f969c }), back = new THREE.MeshLambertMaterial({ color: 0x6d7378 }), unit = new THREE.BoxGeometry(1, 1, 1), face = new THREE.PlaneGeometry(1, 1);
    for (const sign of net.signs) {
      const spot = this.place(net, sign); if (!spot) continue;
      const { f, s } = spot, g = new THREE.Group(); g.position.set(f.x, f.y, f.z); g.rotation.y = Math.atan2(-f.tx, -f.tz); // local +x is right of travel, +z faces oncoming drivers
      const box = (w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material) => { const b = new THREE.Mesh(unit, m); b.scale.set(w, h, d); b.position.set(x, y, z); b.castShadow = true; g.add(b); };
      const l = -f.half - 0.9, r = f.half + 0.9;
      for (const x of [l, r]) box(0.34, 8.6, 0.34, x, 3.7, 0, steel);
      for (const y of [6.4, 7.9]) box(r - l, 0.2, 0.2, (l + r) / 2, y, 0, steel);
      for (let x = l + 1.2; x < r; x += 1.5) box(0.09, 1.5, 0.09, x, 7.15, 0, steel);
      const away = Math.max(100, Math.round((sign.s + (sign.now ? 40 : 480) - s) / 100) * 100);
      for (const [x, t] of [[-f.half + 3.6, board(sign.exit, sign.now ? 'Exit' : `Exit ${away} m`, sign.now ? 'left' : 'up')], [f.half - 4.2, board(sign.ahead, 'Straight on', 'up')]] as [number, THREE.Texture][]) {
        const m = new THREE.MeshLambertMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0 }), b = new THREE.Mesh(face, m); this.boards.push(m);
        b.scale.set(6, 3, 1); b.position.set(x, 7.2, 0.24); g.add(b); box(6.1, 3.1, 0.08, x, 7.2, 0.18, back);
      }
      this.group.add(g);
    }
  }
  /** Steps back up the road until both posts stand clear and nothing passes overhead. */
  private place(net: Network, sign: Sign) {
    for (let k = 0; k < 8; k++) {
      const s = sign.s - k * 15, f = frameAt(sign.strip, s), at = (r: number) => net.index.at(f.x - f.tz * r, f.z + f.tx * r, 0.4);
      const i = sign.strip.s.findIndex(v => v >= s), tun = sign.strip.tunnel;
      if (tun && i > tun[0] - 4 && i < tun[1] + 4) continue;
      if (!at(-f.half - 0.9).length && !at(f.half + 0.9).length && [-0.5, 0, 0.5].every(u => at(u * f.half).every(h => h.strip === sign.strip))) return { f, s };
    }
    return null;
  }
  night(n: number) { for (const m of this.boards) m.emissiveIntensity = 0.04 + n * 0.5; }
}

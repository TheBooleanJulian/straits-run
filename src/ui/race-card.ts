import * as THREE from 'three';
import { clockText } from '../game/race.ts';
import { caption, type Shot } from '../game/race-card.ts';
const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T, WIDE = 720, HIGH = 480;
/**
 * Draws the scene from a speed camera and returns it as a black and white picture with its data on it. Call it just before the frame itself is drawn: it uses the same canvas, which that frame then draws over, so nothing of it is seen.
 * dark: 0 by day to 1 at night, when the camera's flash lights the scene.
 */
export function snapshot(renderer: THREE.WebGLRenderer, scene: THREE.Scene, lens: { from: THREE.Vector3Like; to: THREE.Vector3Like; fov: number }, far: number, dark: number, s: Omit<Shot, 'url'>): HTMLCanvasElement | null {
  const canvas = renderer.domElement, px = renderer.getPixelRatio(), k = Math.min(1, canvas.width / WIDE, canvas.height / HIGH), w = Math.floor(WIDE * k), h = Math.floor(HIGH * k), out = document.createElement('canvas'), g = out.getContext('2d'); if (!g || w < 60 || renderer.getContext().isContextLost()) return null;
  const c = new THREE.PerspectiveCamera(lens.fov, WIDE / HIGH, 0.3, far), size = renderer.getSize(new THREE.Vector2()), shadows = renderer.shadowMap.autoUpdate; c.position.copy(lens.from); c.lookAt(lens.to.x, lens.to.y, lens.to.z);
  renderer.shadowMap.autoUpdate = false; renderer.setViewport(0, 0, w / px, h / px); try { renderer.render(scene, c); } finally { renderer.setViewport(0, 0, size.x, size.y); renderer.shadowMap.autoUpdate = shadows; }
  out.width = WIDE; out.height = HIGH; /* the page counts from the top, the graphics chip from the bottom */ g.drawImage(canvas, 0, canvas.height - h, w, h, 0, 0, WIDE, HIGH);
  if (dark > 0.3) { g.globalCompositeOperation = 'screen'; for (const a of [0.9, 0.6]) { g.globalAlpha = a * dark; g.drawImage(out, 0, 0); } g.globalAlpha = 1; } g.globalCompositeOperation = 'saturation'; g.fillStyle = '#808080'; g.fillRect(0, 0, WIDE, HIGH); g.globalCompositeOperation = 'source-over';
  const shade = g.createLinearGradient(0, HIGH - 110, 0, HIGH); shade.addColorStop(0, 'rgba(0,0,0,0)'); shade.addColorStop(1, 'rgba(0,0,0,.72)'); g.fillStyle = shade; g.fillRect(0, HIGH - 110, WIDE, 110);
  const text = (size: number) => { g.font = `700 ${size}px "Chakra Petch", sans-serif`; }, tag = `CAMERA ${String(s.number).padStart(2, '0')}`; text(21); const wide = g.measureText(tag).width + 28; g.fillStyle = 'rgba(0,0,0,.72)'; g.fillRect(20, 20, wide, 38); g.fillStyle = '#fff'; g.textBaseline = 'middle'; g.fillText(tag, 34, 40);
  g.textBaseline = 'alphabetic'; const fast = `${Math.round(s.kmh)} km/h, limit ${s.limit}`; text(28); g.textAlign = 'right'; g.fillText(fast, WIDE - 22, HIGH - 24); const room = WIDE - 60 - g.measureText(fast).width; text(20); g.textAlign = 'left'; g.fillText(`${s.road ? `${s.road}, ` : ''}${clockText(s.clock)}`, 22, HIGH - 25, room);
  return out;
}
/** The polaroid on the race card: one picture at a time. */
export class Polaroid {
  private shots: readonly Shot[] = []; private of: readonly Shot[] | null = null; private at = 0;
  constructor() { const go = (by: number) => { this.at = (this.at + by + this.shots.length) % this.shots.length; this.draw(); }; $('shot-back').onclick = () => go(-1); $('shot-on').onclick = () => go(1);
    $('shot-save').onclick = () => { const s = this.shots[this.at], a = document.createElement('a'); a.href = s.url; a.download = `straits-run-camera-${s.number}.jpg`; a.click(); }; }
  show(shots: readonly Shot[]) { if (shots !== this.of) this.at = 0; this.of = shots; this.shots = [...shots].sort((a, b) => a.number - b.number); this.draw(); }
  private draw() {
    const n = this.shots.length, s = this.shots[this.at]; $('shots').hidden = !n; $('result').classList.toggle('pictured', !!n); if (!s) return; const i = $<HTMLImageElement>('shot'); i.src = s.url; i.alt = `Your vehicle from speed camera ${s.number}, at ${Math.round(s.kmh)} km/h where ${s.limit} is allowed`;
    $('shot-count').textContent = `${this.at + 1} of ${n}`; $('shot-note').textContent = caption(s); $('shot-back').hidden = $('shot-on').hidden = n < 2;
  }
}

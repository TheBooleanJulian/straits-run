import * as THREE from 'three';
const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
/** Photo mode: the world stands still, the display goes, and the camera can be moved round the vehicle. The picture can be shared or saved. */
export class Photo {
  on = false; private turn = 0.6; private rise = 0.18; private away = 7; private zoom = 42; private take = false; private blob: Blob | null = null; private end: () => void;
  constructor(end: () => void) {
    this.end = end; const v = $('photo-view'), at = new Map<number, { x: number; y: number }>();
    v.onpointerdown = e => { at.set(e.pointerId, { x: e.clientX, y: e.clientY }); v.setPointerCapture(e.pointerId); };
    v.onpointermove = e => { const was = at.get(e.pointerId); if (!was) return; const other = [...at].find(([id]) => id !== e.pointerId)?.[1]; if (other) this.away *= Math.hypot(was.x - other.x, was.y - other.y) / Math.max(20, Math.hypot(e.clientX - other.x, e.clientY - other.y)); else { this.turn -= (e.clientX - was.x) * 0.006; this.rise += (e.clientY - was.y) * 0.004; } this.keep(); at.set(e.pointerId, { x: e.clientX, y: e.clientY }); };
    v.onpointerup = v.onpointercancel = e => { at.delete(e.pointerId); }; v.addEventListener('wheel', e => { e.preventDefault(); this.away *= Math.exp(e.deltaY * 0.001); this.keep(); }, { passive: false });
    $<HTMLInputElement>('photo-lens').oninput = e => { this.zoom = 95 - Number((e.target as HTMLInputElement).value); }; $('photo-take').onclick = () => { this.take = true; }; $('photo-close').onclick = () => this.stop(); $('photo-again').onclick = () => this.show(false);
    $('photo-save').onclick = () => this.save(); $('photo-share').onclick = () => void this.share(); $('photo').addEventListener('keydown', e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); this.stop(); } });
  }
  private keep() { this.rise = Math.max(-0.08, Math.min(1.35, this.rise)); this.away = Math.max(2.2, Math.min(30, this.away)); }
  start(length: number, yaw: number) { this.on = true; this.away = 3 + length * 0.95; this.turn = yaw + 2.5; this.rise = 0.16; $('photo').hidden = false; $('play').classList.add('posing'); this.show(false); $('photo-take').focus(); }
  stop() { if (!this.on) return; this.on = false; $('photo').hidden = true; $('play').classList.remove('posing'); this.end(); }
  /** Places the camera: round the vehicle at pos, never below the ground. */
  aim(c: THREE.PerspectiveCamera, pos: THREE.Vector3, floor: number, height: number) {
    const flat = Math.cos(this.rise) * this.away; c.position.set(pos.x + Math.sin(this.turn) * flat, Math.max(floor + 0.25, floor + height * 0.5 + Math.sin(this.rise) * this.away), pos.z + Math.cos(this.turn) * flat); c.up.set(0, 1, 0); c.lookAt(pos.x, floor + height * 0.5, pos.z); if (c.fov !== this.zoom) { c.fov = this.zoom; c.updateProjectionMatrix(); }
  }
  /** Call straight after the frame has been drawn, while the picture is still in the canvas. */
  shoot(canvas: HTMLCanvasElement, name: string) {
    if (!this.take) return; this.take = false; const out = document.createElement('canvas'); out.width = canvas.width; out.height = canvas.height; const g = out.getContext('2d')!; g.drawImage(canvas, 0, 0); const u = out.height / 100;
    g.textBaseline = 'alphabetic'; g.shadowColor = 'rgba(0,0,0,.7)'; g.shadowBlur = 1.2 * u; g.fillStyle = '#fff'; g.font = `italic 700 ${4.2 * u}px "Chakra Petch", sans-serif`; g.fillText('Straits Run', 3 * u, 95 * u); g.font = `500 ${2.1 * u}px "Chakra Petch", sans-serif`; g.fillText(name, 3 * u, 98 * u); g.textAlign = 'right'; g.fillText('straits-run.thebooleanjulian.dev', out.width - 3 * u, 98 * u);
    out.toBlob(b => { if (!b) return; this.blob = b; const i = $<HTMLImageElement>('photo-picture'); if (i.src) URL.revokeObjectURL(i.src); i.src = URL.createObjectURL(b); this.show(true); }, 'image/jpeg', 0.92);
  }
  private file() { return new File([this.blob!], 'straits-run.jpg', { type: 'image/jpeg' }); }
  private show(done: boolean) { $('photo-done').hidden = !done; $('photo-tools').hidden = done; if (done) { const can = navigator.canShare?.({ files: [this.file()] }) ?? false; $('photo-share').hidden = !can; $(can ? 'photo-share' : 'photo-save').focus(); } }
  private save() { const a = document.createElement('a'); a.href = $<HTMLImageElement>('photo-picture').src; a.download = 'straits-run.jpg'; a.click(); }
  private async share() { try { await navigator.share({ files: [this.file()], title: 'Straits Run', text: 'Driving in Straits Run. https://straits-run.thebooleanjulian.dev' }); } catch (e) { if ((e as Error).name !== 'AbortError') this.save(); } }
}

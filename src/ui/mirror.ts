import * as THREE from 'three';

type Box = { left: number; top: number; right: number; bottom: number };
/**
 * Where a box on the page lies on the canvas, in the renderer's own units from the bottom left. Worked out from where the canvas really is and
 * not from the window's size: the two differ while a phone turns, a browser bar slides away or the page goes full screen, and the picture then
 * landed outside its frame, which stood empty. border: how thick the box's edge is, which stays clear. Null when there is nothing to draw in.
 */
export function placed(box: Box, border: number, canvas: Box, size: { x: number; y: number }): { x: number; y: number; w: number; h: number } | null {
  const across = canvas.right - canvas.left, down = canvas.bottom - canvas.top; if (across < 1 || down < 1) return null;
  const kx = size.x / across, ky = size.y / down, w = (box.right - box.left - 2 * border) * kx, h = (box.bottom - box.top - 2 * border) * ky;
  return w < 4 || h < 4 ? null : { x: (box.left + border - canvas.left) * kx, y: (canvas.bottom - box.bottom + border) * ky, w, h };
}
/** How many frames may pass between two drawings of a mirror so that it is never older than `ms`, for frames that take `frame` ms: a slow device draws it less often, but it never seems to stop. */
export const framesFor = (ms: number, frame: number, most = 60) => Math.max(1, Math.min(most, Math.round(ms / Math.max(1, frame))));

/** How often the mirrors are drawn, for frames that take `frame` ms. */
export interface Plan { /** The rear view: once every so many frames. */ rear: number; /** The door mirrors: the same, one side at a time or both. */ doors: number; both: boolean; /** They look less far, which is quicker to draw. */ near: boolean }
/**
 * The slower the frames, the fewer of them pass between two pictures, so that the rear view is never older than 70 ms and a door mirror never
 * older than 200 ms, or one frame where that takes longer. The slowest devices pay for it with a shorter view. brisk: the device keeps up. inside: seen from the driver's seat. rich: high quality.
 */
export function plan(frame: number, brisk: boolean, inside: boolean, rich: boolean): Plan {
  const f = Math.max(1, frame), within = (ms: number, most: number) => Math.max(1, Math.min(most, Math.floor(ms / f))), near = f >= 40, both = near;
  return { rear: within(70, brisk ? 2 : 6), doors: within((inside ? 160 : 200) / (both ? 1 : 2), brisk ? (inside ? 1 : rich ? 3 : 18) : 24), both, near };
}
/** Draws into a texture with the shadows and everything's place as the main view left them: working out every place again took most of the time. Only the car itself, which the mirrors move with, is brought up to date. Whatever goes wrong, the main view draws to the screen again and the texture keeps its last picture. */
function into(renderer: THREE.WebGLRenderer, target: THREE.WebGLRenderTarget, scene: THREE.Scene, camera: THREE.Camera, car: THREE.Object3D | null): boolean {
  if (renderer.getContext?.().isContextLost()) return false; const auto = renderer.shadowMap.autoUpdate, places = scene.matrixWorldAutoUpdate; renderer.shadowMap.autoUpdate = scene.matrixWorldAutoUpdate = false; car?.updateMatrixWorld();
  try { renderer.setRenderTarget(target); renderer.render(scene, camera); return true; } catch (e) { console.warn('A mirror was not drawn', e); return false; } finally { renderer.setRenderTarget(null); renderer.shadowMap.autoUpdate = auto; scene.matrixWorldAutoUpdate = places; }
}
const reach = (c: THREE.PerspectiveCamera, far: number) => { if (c.far !== far) { c.far = far; c.updateProjectionMatrix(); } };

/**
 * The rear-view mirror. A small camera on the car's roof looks back and draws into a texture, left and right swapped as in a real mirror.
 * Outside the car the texture is drawn in a frame at the top of the screen (the #mirror element sets where); from the driver's seat it
 * shows on the mirror glass inside the car instead. It draws at a low resolution, not as far, and every other frame, to keep its cost small.
 * The texture holds the scene before tone mapping, like the main view, so the picture in the mirror is toned the same way when it is shown.
 */
export class RearMirror {
  readonly camera = new THREE.PerspectiveCamera(30, 4, 1.8, 420);
  private target = new THREE.WebGLRenderTarget(512, 128, { type: THREE.HalfFloatType });
  private overlay = new THREE.Scene(); private flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private wait = Infinity; private car: THREE.Object3D | null = null; private mount = new THREE.Vector3(); private look = new THREE.Vector3(); private size = new THREE.Vector2();
  /** Swapped left for right: what shows on the screen frame and on the glass inside the car. */
  readonly texture: THREE.Texture;

  constructor() {
    const t = this.texture = this.target.texture; t.wrapS = THREE.RepeatWrapping; t.repeat.x = -1; t.offset.x = 1;
    this.overlay.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({ map: t, depthTest: false })));
  }

  /** Points the camera back from the car's roof. car: the car's model group; roof: height of the roof above its origin; back: how far behind
   * the origin the camera sits. The near plane is far enough out that the car's own boot never shows. */
  aim(car: THREE.Object3D, roof: number, back: number) {
    this.car = car;
    this.mount.set(0, roof + 0.12, back); car.localToWorld(this.mount);
    this.look.set(0, roof - 0.6, back + 30); car.localToWorld(this.look);
    this.camera.position.copy(this.mount); this.camera.lookAt(this.look);
  }

  /** Draws the view behind into the texture, once every so many frames. Shadows are left as the main view drew them. */
  draw(renderer: THREE.WebGLRenderer, scene: THREE.Scene, every = 2, near = false) {
    if (++this.wait < every) return; reach(this.camera, near ? 160 : 420); if (into(renderer, this.target, scene, this.camera, this.car)) this.wait = 0;
  }
  /** The picture was lost with the graphics context: the next frame draws it again. */
  again() { this.wait = Infinity; }

  /** Puts the texture on the screen inside the rectangle of `box`, an element laid out by the page. */
  show(renderer: THREE.WebGLRenderer, box: HTMLElement) {
    const size = renderer.getSize(this.size), at = placed(box.getBoundingClientRect(), parseFloat(getComputedStyle(box).borderTopWidth) || 0, renderer.domElement.getBoundingClientRect(), size); if (!at) return;
    const auto = renderer.autoClear; renderer.autoClear = false; renderer.setScissorTest(true); renderer.setScissor(at.x, at.y, at.w, at.h); renderer.setViewport(at.x, at.y, at.w, at.h);
    renderer.render(this.overlay, this.flat);
    renderer.setScissorTest(false); renderer.setViewport(0, 0, size.x, size.y); renderer.autoClear = auto;
  }
}

/**
 * The door mirrors: a small camera at each one looks back along its side of the car, and the picture goes on the mirror's own glass, left and
 * right swapped as in a real one. One side is drawn at a time, in turn, at a low resolution, or both together when frames are slow. Glass that has had a picture keeps it until the next one.
 */
export class DoorMirrors {
  private sides = [0, 1].map(() => { const target = new THREE.WebGLRenderTarget(224, 152, { type: THREE.HalfFloatType }), t = target.texture; t.wrapS = THREE.RepeatWrapping; t.repeat.x = -1; t.offset.x = 1; return { target, camera: new THREE.PerspectiveCamera(24, 1.48, 0.4, 300), glass: new THREE.MeshBasicMaterial({ map: t }) }; });
  private wait = 0; private side = 0; private at = new THREE.Vector3(); private to = new THREE.Vector3(); private dull = new THREE.MeshBasicMaterial({ color: 0x5a6670 });
  /** every: draw one side every so many frames. A glass with no picture yet gets one at once. */
  draw(renderer: THREE.WebGLRenderer, scene: THREE.Scene, car: THREE.Object3D, mirrors: readonly { glass: THREE.Mesh; at: THREE.Vector3; off: boolean }[], every: number, both = false, near = false) {
    const bare = mirrors.findIndex((m, k) => !m.off && m.glass.material !== this.sides[k].glass); if (bare < 0 && ++this.wait < every) return; this.wait = 0;
    if (bare >= 0) return this.one(renderer, scene, car, mirrors, bare, near); this.side = 1 - this.side; this.one(renderer, scene, car, mirrors, this.side, near); if (both) this.one(renderer, scene, car, mirrors, 1 - this.side, near);
  }
  private one(renderer: THREE.WebGLRenderer, scene: THREE.Scene, car: THREE.Object3D, mirrors: readonly { glass: THREE.Mesh; at: THREE.Vector3; off: boolean }[], k: number, near: boolean) {
    const m = mirrors[k], s = this.sides[k], side = k ? 1 : -1; if (m.off) return; reach(s.camera, near ? 110 : 300);
    s.camera.position.copy(car.localToWorld(this.at.copy(m.at).add(this.to.set(side * 0.02, 0, 0.14)))); s.camera.lookAt(car.localToWorld(this.to.set(m.at.x + side * 3.2, m.at.y - 1.6, m.at.z + 30)));
    /* Its own glass shows this very picture, and WebGL refuses to draw a picture into itself. */ const shown = m.glass.visible; m.glass.visible = false; const done = into(renderer, s.target, scene, s.camera, car); m.glass.visible = shown; if (done) m.glass.material = s.glass;
  }
  /** Plain grey glass, for when the mirrors are switched off. */
  rest(mirrors: readonly { glass: THREE.Mesh }[]) { for (const m of mirrors) m.glass.material = this.dull; }
}

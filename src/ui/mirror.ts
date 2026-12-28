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
  private frame = 0; private mount = new THREE.Vector3(); private look = new THREE.Vector3(); private size = new THREE.Vector2();
  /** Swapped left for right: what shows on the screen frame and on the glass inside the car. */
  readonly texture: THREE.Texture;

  constructor() {
    const t = this.texture = this.target.texture; t.wrapS = THREE.RepeatWrapping; t.repeat.x = -1; t.offset.x = 1;
    this.overlay.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({ map: t, depthTest: false })));
  }

  /** Points the camera back from the car's roof. car: the car's model group; roof: height of the roof above its origin; back: how far behind
   * the origin the camera sits. The near plane is far enough out that the car's own boot never shows. */
  aim(car: THREE.Object3D, roof: number, back: number) {
    this.mount.set(0, roof + 0.12, back); car.localToWorld(this.mount);
    this.look.set(0, roof - 0.6, back + 30); car.localToWorld(this.look);
    this.camera.position.copy(this.mount); this.camera.lookAt(this.look);
  }

  /** Draws the view behind into the texture, once every so many frames. Shadows are left as the main view drew them. */
  draw(renderer: THREE.WebGLRenderer, scene: THREE.Scene, every = 2) {
    if (this.frame++ % every) return;
    const auto = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false;
    renderer.setRenderTarget(this.target); renderer.render(scene, this.camera); renderer.setRenderTarget(null);
    renderer.shadowMap.autoUpdate = auto;
  }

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
 * right swapped as in a real one. One side is drawn per frame, in turn, at a low resolution. Glass that has had a picture keeps it until the next one.
 */
export class DoorMirrors {
  private sides = [0, 1].map(() => { const target = new THREE.WebGLRenderTarget(224, 152, { type: THREE.HalfFloatType }), t = target.texture; t.wrapS = THREE.RepeatWrapping; t.repeat.x = -1; t.offset.x = 1; return { target, camera: new THREE.PerspectiveCamera(24, 1.48, 0.4, 300), glass: new THREE.MeshBasicMaterial({ map: t }) }; });
  private wait = 0; private side = 0; private at = new THREE.Vector3(); private to = new THREE.Vector3(); private dull = new THREE.MeshBasicMaterial({ color: 0x5a6670 });
  /** every: draw one side every so many frames. A glass with no picture yet gets one at once. */
  draw(renderer: THREE.WebGLRenderer, scene: THREE.Scene, car: THREE.Object3D, mirrors: readonly { glass: THREE.Mesh; at: THREE.Vector3; off: boolean }[], every: number) {
    const bare = mirrors.findIndex((m, k) => !m.off && m.glass.material !== this.sides[k].glass); if (bare < 0 && ++this.wait < every) return; this.wait = 0;
    const k = bare >= 0 ? bare : (this.side = 1 - this.side), m = mirrors[k], s = this.sides[k], side = k ? 1 : -1; if (m.off) return;
    s.camera.position.copy(car.localToWorld(this.at.copy(m.at).add(this.to.set(side * 0.02, 0, 0.14)))); s.camera.lookAt(car.localToWorld(this.to.set(m.at.x + side * 3.2, m.at.y - 1.6, m.at.z + 30)));
    const auto = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false; renderer.setRenderTarget(s.target); renderer.render(scene, s.camera); renderer.setRenderTarget(null); renderer.shadowMap.autoUpdate = auto; m.glass.material = s.glass;
  }
  /** Plain grey glass, for when the mirrors are switched off. */
  rest(mirrors: readonly { glass: THREE.Mesh }[]) { for (const m of mirrors) m.glass.material = this.dull; }
}

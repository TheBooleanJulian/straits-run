import * as THREE from 'three';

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
  private frame = 0; private mount = new THREE.Vector3(); private look = new THREE.Vector3();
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
    const r = box.getBoundingClientRect(), b = parseFloat(getComputedStyle(box).borderTopWidth) || 0, h = innerHeight;
    const x = r.left + b, y = h - r.bottom + b, w = r.width - 2 * b, hh = r.height - 2 * b; if (w < 4 || hh < 4) return;
    const auto = renderer.autoClear; renderer.autoClear = false; renderer.setScissorTest(true); renderer.setScissor(x, y, w, hh); renderer.setViewport(x, y, w, hh);
    renderer.render(this.overlay, this.flat);
    renderer.setScissorTest(false); renderer.setViewport(0, 0, innerWidth, innerHeight); renderer.autoClear = auto;
  }
}

/**
 * The door mirrors: a small camera at each one looks back along its side of the car, and the picture goes on the mirror's own glass, left and
 * right swapped as in a real one. One side is drawn per frame, in turn, at a low resolution.
 */
export class DoorMirrors {
  private sides = [0, 1].map(() => { const target = new THREE.WebGLRenderTarget(224, 152, { type: THREE.HalfFloatType }), t = target.texture; t.wrapS = THREE.RepeatWrapping; t.repeat.x = -1; t.offset.x = 1; return { target, camera: new THREE.PerspectiveCamera(24, 1.48, 0.4, 300), glass: new THREE.MeshBasicMaterial({ map: t }) }; });
  private turn = 0; private at = new THREE.Vector3(); private to = new THREE.Vector3(); private dull = new THREE.MeshBasicMaterial({ color: 0x5a6670 });
  /** every: draw one side every so many frames. */
  draw(renderer: THREE.WebGLRenderer, scene: THREE.Scene, car: THREE.Object3D, mirrors: readonly { glass: THREE.Mesh; at: THREE.Vector3; off: boolean }[], every: number) {
    if (this.turn++ % every) return; const k = Math.floor(this.turn / every) % 2, m = mirrors[k], s = this.sides[k], side = k ? 1 : -1; if (m.off) return;
    s.camera.position.copy(car.localToWorld(this.at.copy(m.at).add(this.to.set(side * 0.02, 0, 0.14)))); s.camera.lookAt(car.localToWorld(this.to.set(m.at.x + side * 3.2, m.at.y - 1.6, m.at.z + 30)));
    const auto = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false; renderer.setRenderTarget(s.target); renderer.render(scene, s.camera); renderer.setRenderTarget(null); renderer.shadowMap.autoUpdate = auto; m.glass.material = s.glass;
  }
  /** Plain grey glass, for when the mirrors are switched off. */
  rest(mirrors: readonly { glass: THREE.Mesh }[]) { for (const m of mirrors) m.glass.material = this.dull; }
}

import * as THREE from 'three';
import type { Sky } from '@thebooleanjulian/world/core/sky.ts';
import { indoors, RICH } from '@thebooleanjulian/world/core/surface.ts';
import PLAN from '../../models/garage/plan.json' with { type: 'json' };
import { NOSE, shoot, type Free, type Size } from './orbit.ts';

/** Light on the vehicle, which the room's own lamps don't give: the room is drawn with its light painted on. The same at every hour, as there is no daylight in here. */
const KEY = new THREE.Vector3(-0.42, 0.8, 0.5).normalize(), DARK = 0x12161d;

/** The room of the garage screen: models/garage/interior.glb, with the vehicle standing in the middle of its floor. */
export class Showroom {
  readonly group = new THREE.Group(); private under: THREE.Mesh;
  private asked = false; private shell: THREE.Group; private env: THREE.Texture | null = null; private renderer: THREE.WebGLRenderer;
  constructor(renderer: THREE.WebGLRenderer) {
    // Until the room has arrived, and if it never does: a plain dark one of the same size.
    const I = PLAN.inside, box = new THREE.Mesh(new THREE.BoxGeometry(I.wide, I.high, I.wide).translate(0, I.high / 2, 0), new THREE.MeshBasicMaterial({ color: DARK, side: THREE.BackSide, fog: false })), floor = new THREE.Mesh(new THREE.PlaneGeometry(I.wide, I.wide).rotateX(-Math.PI / 2).translate(0, 0.004, 0), indoors({ color: 0x24282e, fog: false }, 0.5)); floor.receiveShadow = true;
    this.renderer = renderer; this.shell = new THREE.Group().add(box, floor); this.group.visible = false;
    // The dark under a vehicle, soft at the edge, so that it stands on the floor where shadows are off.
    const n = 24, at = [0, 0, 0], shade = [0, 0, 0, 0.8], faces: number[] = []; for (const [r, a] of [[0.72, 0.8], [1.18, 0]]) for (let k = 0; k < n; k++) { const t = (k / n) * Math.PI * 2, c = Math.cos(t), s = Math.sin(t), q = r / Math.max(Math.abs(c), Math.abs(s)) ** 0.6; at.push(c * q, 0, s * q); shade.push(0, 0, 0, a); }
    for (let k = 0; k < n; k++) { const j = (k + 1) % n; faces.push(0, 1 + j, 1 + k, 1 + k, 1 + j, 1 + n + k, 1 + j, 1 + n + j, 1 + n + k); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(shade, 4)); g.setIndex(faces);
    this.under = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, fog: false })); this.under.position.y = 0.012; this.under.rotation.y = NOSE - Math.PI / 2; this.group.add(this.shell, this.under);
  }
  /** Fetches the room, once. The garage asks for it when it opens. */
  async load() {
    if (this.asked) return; this.asked = true;
    try { const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js'); this.wear((await new GLTFLoader().loadAsync(new URL('../../models/garage/interior.glb', import.meta.url).href)).scene); } catch (e) { this.asked = false; console.warn('The garage stays plain', e); }
  }
  /** Puts the room in place, each part in the game's own materials, by the name of the one it was given in Blender. */
  private wear(scene: THREE.Object3D) {
    const own = { vertexColors: true, fog: false }, polished = RICH.on ? 0x8a857e : 0xf0ebe4 /* no reflections to brighten it in plain lighting */, lit = new THREE.MeshBasicMaterial(own), make: Record<string, THREE.Material> = {
      Room: lit, Glow: new THREE.MeshBasicMaterial(own), Floor: indoors({ ...own, color: polished }, 0.26), Wash: new THREE.MeshBasicMaterial({ ...own, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), Pane: new THREE.MeshBasicMaterial({ color: 0x9fd8ea, transparent: true, opacity: 0.09, depthWrite: false, fog: false }) };
    lit.color.setRGB(1.6, 1.52, 1.45); (make.Glow as THREE.MeshBasicMaterial).color.setScalar(1.5);
    scene.traverse(o => { if (!(o instanceof THREE.Mesh)) return; const name = (o.material as THREE.Material).name; o.material = make[name] ?? lit; o.matrixAutoUpdate = false; if (name === 'Floor') { o.geometry.computeVertexNormals(); o.receiveShadow = true; } });
    // What the vehicle's paint and glass reflect: this room, seen once from where it stands.
    const alone = new THREE.Scene().add(scene), pm = new THREE.PMREMGenerator(this.renderer); this.env = pm.fromScene(alone, 0.01, 0.1, 60, { position: new THREE.Vector3(0, 1.4, 0) }).texture; pm.dispose();
    this.group.remove(this.shell); this.group.add(scene);
  }
  /** Stands the room round a vehicle at `at` that faces `yaw`: the vehicle keeps still, whatever the camera does. */
  place(at: THREE.Vector3, yaw: number) { this.group.position.copy(at); this.group.rotation.y = yaw - NOSE - Math.PI; }
  /** Lamps from above and a soft fill instead of the sun and the sky. Goes after Sky.update; Sky.set brings the daylight back. */
  light(sky: Sky, scene: THREE.Scene) {
    sky.sun.position.copy(KEY).applyQuaternion(this.group.quaternion); sky.sun.color.set(0xf4f8ff); sky.sun.intensity = 2.7; sky.fill.color.set(0xd6dde6); sky.fill.groundColor.set(0x5a5c60); sky.fill.intensity = 1.9;
    sky.fog.color.set(DARK); this.renderer.toneMappingExposure = 0.95; if (this.env) { scene.environment = this.env; scene.environmentIntensity = 1.6; }
  }
  /** Where the camera stands and looks for a vehicle of this size: see orbit.ts. Its picture is shifted, so call clearViewOffset() when it leaves. */
  aim(c: THREE.PerspectiveCamera, s: Size, turn: number, zoom: number, free: Free) {
    const f = shoot(s, turn, zoom, c.aspect, free); this.under.scale.set(s.length / 2, 1, s.width / 2); this.group.updateMatrixWorld();
    c.position.set(f.x, f.z, -f.y).applyMatrix4(this.group.matrixWorld); c.up.set(0, 1, 0); c.lookAt(new THREE.Vector3(f.x + Math.sin(f.yaw), f.z, -f.y - Math.cos(f.yaw)).applyMatrix4(this.group.matrixWorld));
    c.fov = f.fov; c.setViewOffset(c.aspect, 1, 0, -f.shift / 2, c.aspect, 1);
  }
}

import * as THREE from 'three';
import type RAPIER from '@dimforge/rapier3d-compat';
import { indoors as matt } from '@thebooleanjulian/world/core/surface.ts';
import { frameAt, type Strip } from '@thebooleanjulian/world/roads/strip.ts';

/** The garage by the road where drives begin: on the grass beside northbound Sengkang East Road, about 42 m past the bus stop opposite Blk 293D (stop 67599) and before the TPE junction into Punggol. Invented; there is nothing like it there. */
export const DEPOT = { x: 9083.0, z: -6589.1, name: 'Sengkang East Road' };
/** Metres: along the road, and back from its kerb. The floor stands a hair over the pavement, so cars roll straight out. */
export const LONG = 44, DEEP = 21, OVER = 0.13;
const ROOF = 5.4, COVER = 15, /** Rows of bays, as metres back from the road, and places along each. */ ROWS = [6.5, 11.5, 16.5], ALONG = [-9, 4];

/** Where it stands. The road there is only loaded near the place, so this is kept as numbers; tests/depot.test.ts checks them against the map. */
export const PLOT: Plot = { x: 9066.0, y: 14.58, z: -6595.6, tx: 0.35496, tz: -0.93488, fall: 0.0098 };
/** Where it stands, worked out from the road: its middle, and the ways along the road and away from it. */
export interface Plot { x: number; y: number; z: number; /** Along the road, the way traffic goes. */ tx: number; tz: number; /** Metres the floor falls per metre along. */ fall: number }
export function plotOf(st: Strip, s: number): Plot {
  const a = frameAt(st, s - LONG / 2), b = frameAt(st, s + LONG / 2), m = frameAt(st, s), l = Math.hypot(b.x - a.x, b.z - a.z), tx = (b.x - a.x) / l, tz = (b.z - a.z) / l;
  /* left of the way traffic goes is (tz, -tx) */ const off = m.half + DEEP / 2 - 0.15; return { x: m.x + tz * off, y: (a.y + b.y) / 2 + OVER, z: m.z - tx * off, tx, tz, fall: (a.y - b.y) / l };
}
/** Metres along the road from the middle, and back from the kerb. */
export function within(p: Plot, x: number, z: number): { along: number; back: number } { const dx = x - p.x, dz = z - p.z; return { along: dx * p.tx + dz * p.tz, back: DEEP / 2 + dx * p.tz - dz * p.tx }; }
export const covers = (p: Plot, x: number, z: number, room = 0) => { const q = within(p, x, z); return Math.abs(q.along) < LONG / 2 + room && q.back > -room && q.back < DEEP + room; };
/** A place to stand, nose along the road. A long vehicle gets the open row by the road. */
export function bay(p: Plot, length: number, pick: number): { x: number; y: number; z: number } {
  const long = length > 7.5, n = long ? 0 : pick % (ROWS.length * ALONG.length), back = long ? 3.4 : ROWS[n % ROWS.length], along = long ? Math.min(0, LONG / 2 - 3 - length / 2) : ALONG[Math.floor(n / ROWS.length)], o = back - DEEP / 2; return { x: p.x + p.tx * along + p.tz * o, y: p.y - p.fall * along, z: p.z + p.tz * along - p.tx * o };
}

export class Depot {
  readonly group = new THREE.Group(); 
  constructor(world: RAPIER.World, R: typeof RAPIER, floor: number, wall: number, cyan: string, magenta: string) {
    const p = PLOT, g = this.group; g.position.set(p.x, p.y, p.z); g.rotation.set(0, Math.atan2(-p.tx, -p.tz), 0, 'YXZ'); g.rotation.x = -Math.atan(p.fall);
    // Here -z is along the road and +x is towards it.
    const body = world.createRigidBody(R.RigidBodyDesc.fixed().setTranslation(p.x, p.y, p.z).setRotation(new THREE.Quaternion().setFromEuler(g.rotation)));
    const solid = (w: number, h: number, d: number, x: number, y: number, z: number, group: number) => world.createCollider(R.ColliderDesc.cuboid(w / 2, h / 2, d / 2).setTranslation(x, y, z).setCollisionGroups(group).setFriction(0.5), body);
    const block = (w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material, shade = true) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.castShadow = shade; b.receiveShadow = true; g.add(b); return b; };
    const bright = (c: string, k: number) => { return new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k) }); };
    const X = DEEP / 2, wallM = matt({ color: 0x2b303b }), steel = matt({ color: 0x3c4350 }), roofM = matt({ color: 0x1b1f29 }), rowX = (back: number) => X - back;
    // The floor, with its bays painted on.
    const top = matt({ map: this.paint() }), side = matt({ color: 0x70757b }), slab = new THREE.Mesh(new THREE.BoxGeometry(DEEP, 2.4, LONG), [side, side, top, side, side, side]); slab.position.y = -1.2; slab.receiveShadow = true; g.add(slab); solid(DEEP, 2.4, LONG, 0, -1.2, 0, floor);
    // A wall at the back holds a roof that needs no posts in front, so nothing stands in the way.
    const long = LONG - 8; block(0.4, ROOF, long, -X + 0.4, ROOF / 2, 0, wallM); solid(0.4, ROOF, long, -X + 0.4, ROOF / 2, 0, wall);
    block(COVER, 0.45, long, -X + COVER / 2 + 0.2, ROOF + 0.2, 0, roofM); for (let k = -3; k <= 3; k++) { block(COVER - 1, 0.35, 0.22, -X + COVER / 2 + 0.2, ROOF - 0.18, k * 5.4, steel, false); block(0.3, ROOF, 0.4, -X + 0.7, ROOF / 2, k * 5.4, steel, false); }
    const front = -X + COVER + 0.2; block(0.12, 0.14, long, front + 0.06, ROOF - 0.02, 0, bright(cyan, 1.5), false); block(0.12, 0.08, long, front + 0.06, ROOF + 0.42, 0, bright(magenta, 1.5), false); for (const z of [-long / 2, long / 2]) block(COVER, 0.1, 0.1, -X + COVER / 2 + 0.2, ROOF - 0.02, z, bright(cyan, 1.5), false);
    for (const back of ROWS) block(0.3, 0.06, long - 4, rowX(back), ROOF - 0.38, 0, bright('#e9f0ff', 1.25), false);
    // The name, over the front and at both ends.
    const sign = (w: number, h: number) => { const m = new THREE.MeshBasicMaterial({ map: this.letters(w / h, cyan), transparent: true }); return new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); };
    const a = sign(16, 2), back = block(0.25, 2.3, 16.6, front - 0.2, ROOF + 1.6, 0, roofM); back.castShadow = false; a.position.set(front - 0.05, ROOF + 1.6, 0); a.rotation.y = Math.PI / 2; g.add(a);
    for (const e of [-1, 1]) { block(9, 1.3, 0.2, -X + COVER / 2, ROOF + 1.1, e * (long / 2 - 0.2), roofM, false); const b = sign(8.6, 1.075); b.position.set(-X + COVER / 2, ROOF + 1.1, e * (long / 2 - 0.08)); if (e < 0) b.rotation.y = Math.PI; g.add(b); }
    // Along the wall: cabinets, a bench and tyres.
    for (let k = -2; k <= 2; k++) block(0.7, 1.5, 2.4, -X + 1.1, 0.75, k * 5.4 + 2.7, matt({ color: k % 2 ? 0xc22f3c : 0x2c5fa8 }));
    const tyre = new THREE.TorusGeometry(0.24, 0.11, 8, 18).rotateX(Math.PI / 2), rubber = matt({ color: 0x15161a }), stack = new THREE.InstancedMesh(tyre, rubber, 24), at = new THREE.Matrix4(); for (let k = 0; k < 24; k++) stack.setMatrixAt(k, at.makeTranslation(-X + 1.2 + (k % 2) * 0.72, 0.12 + (k >> 2) * 0.21, -14.4 + ((k >> 1) % 2) * 0.72)); stack.castShadow = true; g.add(stack);
  }
  private paint() {
    const k = 24, c = document.createElement('canvas'); c.width = DEEP * k; c.height = LONG * k; const g = c.getContext('2d')!; g.fillStyle = '#5b6067'; g.fillRect(0, 0, c.width, c.height); for (let i = 0; i < 5000; i++) { g.fillStyle = `rgba(${i % 2 ? '255,255,255' : '0,0,0'},.035)`; g.fillRect(Math.random() * c.width, Math.random() * c.height, 2 + Math.random() * 5, 2 + Math.random() * 5); }
    g.strokeStyle = 'rgba(0,0,0,.22)'; g.lineWidth = 2; for (let z = 0; z < LONG; z += 5.5) { g.beginPath(); g.moveTo(0, z * k); g.lineTo(c.width, z * k); g.stroke(); }
    // Across the picture is from the wall to the road; down it is back along the road.
    g.strokeStyle = '#e9edf2'; g.lineWidth = 0.12 * k; for (const back of ROWS) for (const along of ALONG) g.strokeRect((DEEP - back - 1.9) * k, (LONG / 2 - along - 3.4) * k, 3.8 * k, 6.8 * k);
    g.fillStyle = '#e9edf2'; for (const along of [-14, 0, 14]) { const x = (DEEP - 1.9) * k, y = (LONG / 2 - along) * k; g.beginPath(); for (const [a, b] of [[-0.12, 1.6], [0.12, 1.6], [0.12, -0.4], [0.45, -0.4], [0, -1.6], [-0.45, -0.4], [-0.12, -0.4]]) g.lineTo(x + a * k, y + b * k); g.fill(); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
  }
  private letters(wide: number, cyan: string) {
    const c = document.createElement('canvas'); c.height = 192; c.width = Math.round(192 * wide); const g = c.getContext('2d')!; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 italic 132px "Chakra Petch", sans-serif'; g.shadowColor = cyan; g.shadowBlur = 24; g.fillStyle = '#f4fbff'; g.fillText('STRAITS RUN GARAGE', c.width / 2, 100, c.width * 0.95); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
  }
}

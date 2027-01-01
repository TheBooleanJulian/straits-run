import * as THREE from 'three';
import { FLAG } from '@thebooleanjulian/world/game/netfile.ts';
import { forks, type Fork } from './forks.ts';
import type { Network } from '@thebooleanjulian/world/game/network.ts';
import type { Route } from './route.ts';
import { TALL, type WallBlocks } from './wall-blocks.ts';
import { spotAt } from '@thebooleanjulian/world/roads/route.ts';
import { frameAt, levelAt, LANE, lanesAt, MARGIN, type Strip } from '@thebooleanjulian/world/roads/strip.ts';

const PERIOD = 3.2, SEEN = 900;
type Draw = (g: CanvasRenderingContext2D) => void;
const sheet = (w: number, h: number, draw: Draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')!); const t = new THREE.CanvasTexture(c); t.anisotropy = 8; return t; };
/** One chevron pointing right, on a faint pane, to repeat along a wall. */
const pane: Draw = g => { g.fillStyle = 'rgba(255,255,255,.2)'; g.fillRect(0, 0, 128, 128); g.fillStyle = 'rgba(255,255,255,.95)'; g.fillRect(0, 0, 128, 5); g.fillRect(0, 123, 128, 5); g.beginPath(); for (const [x, y] of [[26, 24], [58, 24], [100, 64], [58, 104], [26, 104], [68, 64]]) g.lineTo(x, y); g.fill(); };
/** A chevron pointing away from the driver, for the road. */
const mark: Draw = g => { g.fillStyle = 'rgba(255,255,255,.9)'; g.beginPath(); for (const [x, y] of [[64, 10], [120, 74], [120, 118], [64, 56], [8, 118], [8, 74]]) g.lineTo(x, y); g.fill(); };
/** A road arrow bending to the right. */
const bend: Draw = g => { g.lineJoin = 'round'; g.beginPath(); for (const [x, y] of [[44, 122], [44, 62], [66, 40], [150, 40], [150, 10], [212, 60], [150, 110], [150, 80], [84, 80], [84, 122]]) g.lineTo(x, y); g.closePath(); g.lineWidth = 14; g.strokeStyle = 'rgba(0,0,0,.75)'; g.stroke(); g.fillStyle = '#fff'; g.fill(); };

/** A quad from four corners, with the right way up for its picture: bottom left, bottom right, top right, top left. */
class Quads { p: number[] = []; uv: number[] = []; add(c: number[][], u0: number, u1: number) { for (const k of [0, 1, 2, 0, 2, 3]) { this.p.push(...c[k]); this.uv.push(k === 0 || k === 3 ? u0 : u1, k < 2 ? 0 : 1); } }
  mesh(m: THREE.Material) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2)); const o = new THREE.Mesh(g, m); o.renderOrder = 4; return o; } }
/** A point on a road: x metres right of its middle, h above it. */
const on = (st: Strip, s: number, x: number, h: number) => { const f = frameAt(st, s); const px = f.x - f.tz * x, pz = f.z + f.tx * x; return [px, levelAt(st, f, px, pz) + h, pz]; };

/** Shows the way during a race: arrows on the road and over it before each turn, and see-through walls across the roads that lead off the route, which stop a car. Nothing else here can be hit. */
export class Guidance {
  readonly group = new THREE.Group(); readonly forks: Fork[]; private blocks: WallBlocks; private sets: { at: number; g: THREE.Group }[]; private left: THREE.Texture; private right: THREE.Texture; private mats: THREE.Material[]; private pulse: THREE.MeshBasicMaterial[];
  constructor(net: Network, r: Route, way: THREE.ColorRepresentation, wrong: THREE.ColorRepresentation, solid: (f: Fork[]) => WallBlocks) {
    this.forks = forks(net, r); this.blocks = solid(this.forks); this.right = sheet(128, 128, pane); this.right.wrapS = THREE.RepeatWrapping; this.left = this.right.clone(); const chevron = sheet(128, 128, mark), arrow = sheet(224, 128, bend);
    const see = (map: THREE.Texture, color: THREE.ColorRepresentation, opacity: number, flat = false) => new THREE.MeshBasicMaterial({ map, color, opacity, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, ...(flat ? { polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -6 } : {}) });
    const toRight = see(this.right, wrong, 0.62), toLeft = see(this.left, wrong, 0.62), road = see(chevron, way, 0.6, true), high = see(arrow, way, 0.85); this.mats = [toRight, toLeft, road, high]; this.pulse = [road, high];
    this.sets = this.forks.map(f => {
      const g = new THREE.Group();
      if (f.wall) { const { strip, s, left, right } = f.wall, n = Math.max(1, Math.round((left + right) / PERIOD)), q = new Quads(); // u runs to the right; backwards, the chevrons point left
        q.add([on(strip, s, -left, 0.05), on(strip, s, right, 0.05), on(strip, s, right, TALL), on(strip, s, -left, TALL)], f.way > 0 ? 0 : n, f.way > 0 ? n : 0); g.add(q.mesh(f.way > 0 ? toRight : toLeft)); }
      // Along the way to take: in the lane that leads there, then down the middle of the slip road.
      const floor = new Quads(), from = f.take ? 480 : 150;
      for (let d = Math.max(0, f.at - from); d <= Math.min(r.length - 5, f.at + (f.take ? 130 : 30)); d += f.take ? 15 : 24) { const a = spotAt(r, d), st = a.strip, many = lanesAt(st, a.s), lane = f.take ? (f.exit.side < 0 ? many - 1 : 0) : Math.floor(many / 2), x = st.kind === 'carriageway' ? frameAt(st, a.s).half - MARGIN - (lane + 0.5) * LANE : 0, e = Math.min(a.s + 4.6, st.s[st.n - 1]); if (e - a.s < 2) continue;
        floor.add([on(st, a.s, x - 1.25, 0.09), on(st, a.s, x + 1.25, 0.09), on(st, e, x + 1.25, 0.09), on(st, e, x - 1.25, 0.09)], 0, 1); }
      if (floor.p.length) g.add(floor.mesh(road));
      // Over the road, twice: lower and smaller under a roof.
      if (f.take) { const sky = new Quads(); for (const back of [400, 200]) { const d = f.at - back; if (d < 40) continue; const a = spotAt(r, d), k = Math.max(0, a.strip.s.findIndex(v => v >= a.s)), low = !!(a.strip.flags[k] & FLAG.roof), w = low ? 2.1 : 4.6, h = w * 0.57, y = low ? 3.6 : 7.2;
          sky.add([on(a.strip, a.s, -w, y - h), on(a.strip, a.s, w, y - h), on(a.strip, a.s, w, y + h), on(a.strip, a.s, -w, y + h)], f.exit.side > 0 ? 0 : 1, f.exit.side > 0 ? 1 : 0); }
        if (sky.p.length) g.add(sky.mesh(high)); }
      this.group.add(g); return { at: f.at, g };
    });
  }
  /** d: how far into the route the player is. t: seconds, for the movement; hold it still for reduced motion. */
  update(d: number, t: number) { this.sets.forEach((o, k) => { o.g.visible = o.at > d - 160 && o.at < d + SEEN; this.blocks.show(k, o.g.visible); }); const go = (t * 0.55) % 1; this.right.offset.x = -go; this.left.offset.x = -go; const k = 0.62 + 0.16 * Math.sin(t * 4); this.pulse[0].opacity = k; this.pulse[1].opacity = k; }
  dispose() { this.blocks.dispose(); this.group.removeFromParent(); this.group.traverse(o => { if (o instanceof THREE.Mesh) o.geometry.dispose(); }); for (const m of this.mats) { (m as THREE.MeshBasicMaterial).map?.dispose(); m.dispose(); } }
}

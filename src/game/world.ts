import * as THREE from 'three';
import { matt } from '../core/surface.ts';
import type RAPIER from '@dimforge/rapier3d-compat';
import { buildChunk, chunksOf, type ChunkRef, type Mesh } from '../roads/chunk.ts';
import { addChunkColliders } from '../roads/collision.ts';
import { concreteMaterial, FENCE_TIME, fenceMaterial, roadMaterial } from '../roads/material.ts';
import type { Network } from './network.ts';

interface Live { group: THREE.Group; body: RAPIER.RigidBody | null }
const SOLID_RANGE = 260;
/** The game's accent colour, from the design tokens. */
const accent = () => getComputedStyle(document.getElementById('play') ?? document.documentElement).getPropertyValue('--cyan').trim() || '#00e5ff';

/** Builds road chunks ahead of the car and drops the ones behind. Collision always loads before scenery matters. */
export class RoadWorld {
  readonly group = new THREE.Group();
  private refs: ChunkRef[];
  private live = new Map<ChunkRef, Live>();
  private mats: { road: THREE.Material; solid: THREE.Material; glow: THREE.Material; lit: THREE.Material; metal: THREE.Material; paint: THREE.Material; fence: THREE.Material };
  private net: Network;
  private physics: RAPIER.World;
  shadows = false;

  /** Whether there is water at a place on the map. */ wet?: (x: number, z: number) => boolean;
  constructor(net: Network, physics: RAPIER.World) {
    this.net = net; this.physics = physics; this.refs = chunksOf(net.strips);
    this.mats = { road: roadMaterial(), solid: concreteMaterial(), glow: new THREE.MeshBasicMaterial({ color: 0xfff1d0, fog: false }), lit: new THREE.MeshBasicMaterial({ vertexColors: true, fog: true, side: THREE.DoubleSide }), metal: matt({ vertexColors: true, side: THREE.DoubleSide }, 0.62, 0.25), paint: matt({ color: 0xc4c4bc, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }), fence: fenceMaterial(accent()) };
  }
  get count() { return this.live.size; }

  /** budget: most chunks to build this frame. Chunks the car could reach soon ignore it. */
  update(x: number, z: number, vx: number, vz: number, draw: number, budget: number) {
    FENCE_TIME.value = performance.now() / 1000;
    const ax = x + vx * 1.5, az = z + vz * 1.5, wanted: { ref: ChunkRef; d: number }[] = [];
    for (const ref of this.refs) {
      const near = Math.min(Math.hypot(ref.x - x, ref.z - z), Math.hypot(ref.x - ax, ref.z - az)) - ref.radius, l = this.live.get(ref);
      if (near < SOLID_RANGE) { if (!l?.body) this.build(ref, true); }
      else if (near < draw) { if (!l) wanted.push({ ref, d: near }); else if (l.body && near > SOLID_RANGE * 1.4) { this.physics.removeRigidBody(l.body); l.body = null; } }
      else if (l && near > draw * 1.15) this.drop(ref, l);
    }
    wanted.sort((a, b) => a.d - b.d);
    for (const w of wanted.slice(0, budget)) this.build(w.ref, false);
    return wanted.length;
  }

  private build(ref: ChunkRef, solid: boolean) {
    const data = buildChunk(ref, this.net.all ?? this.net.index, this.wet);
    let l = this.live.get(ref);
    if (!l) {
      const group = new THREE.Group(); group.position.set(ref.x, 0, ref.z);
      const add = (m: Mesh, mat: THREE.Material, road = false) => {
        if (!m.idx.length) return;
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(m.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(m.nor, 3));
        if (mat === this.mats.fence) g.setAttribute('uv', new THREE.Float32BufferAttribute(m.uv, 2));
        if (road) { g.setAttribute('uv', new THREE.Float32BufferAttribute(m.uv, 2)); g.setAttribute('road', new THREE.Float32BufferAttribute(m.extra, 4)); g.setAttribute('mark', new THREE.Float32BufferAttribute(m.mark, 2)); }
        else if (mat !== this.mats.fence) g.setAttribute('color', new THREE.Float32BufferAttribute(mat === this.mats.lit ? m.extra : m.extra.flatMap(t => mat === this.mats.metal ? [t * 0.5, t * 0.52, t * 0.54] : [t * 0.98, t * 0.97, t * 0.93]), 3));
        g.setIndex(m.idx);
        const mesh = new THREE.Mesh(g, mat); mesh.receiveShadow = mat !== this.mats.fence; if (mat === this.mats.fence) mesh.renderOrder = 2; mesh.castShadow = mat === this.mats.solid || mat === this.mats.metal; mesh.matrixAutoUpdate = false; group.add(mesh);
      };
      add(data.road, this.mats.road, true); add(data.solid, this.mats.solid); add(data.glow, this.mats.glow); add(data.lit, this.mats.lit); add(data.metal, this.mats.metal); add(data.paint, this.mats.paint); add(data.fence, this.mats.fence);
      this.group.add(group); l = { group, body: null }; this.live.set(ref, l);
    }
    if (solid && !l.body) l.body = addChunkColliders(this.physics, data);
  }
  private drop(ref: ChunkRef, l: Live) {
    this.group.remove(l.group); for (const m of l.group.children) (m as THREE.Mesh).geometry.dispose();
    if (l.body) this.physics.removeRigidBody(l.body);
    this.live.delete(ref);
  }
}

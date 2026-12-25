import * as THREE from 'three';
import type { Post, Solids } from './solids.ts';
import { matt } from '../core/surface.ts';
/** A speed camera, or one at traffic lights. limit: km/h. */
export interface Camera { x: number; z: number; limit: number; light: boolean }
/** Cameras the map gives no limit for use this one, by the road they stand at. */
const USUAL = 60, ON_EXPRESSWAY = 90;
/** Over the limit by more than this (km/h) sets one off. Our own allowance. */
const GRACE = 5;
/** shift: how far the road map was moved to fit this one. */
export const readCameras = (raw: [number, number, number, number][], shift: readonly [number, number] = [0, 0]): Camera[] => raw.map(([x, z, limit, light]) => ({ x: x - shift[0], z: z - shift[1], limit, light: !!light }));
/** Watches for cameras as the player drives: which one is ahead, and whether one has just gone off. */
export class Watch {
  private list: Camera[]; private done = new Map<Camera, number>(); /** Times caught on this drive. */ caught = 0;
  constructor(list: Camera[]) { this.list = list; }
  /** x, z, yaw: where the player is and heads. kmh: speed. express: on an expressway. now: seconds. */
  step(x: number, z: number, yaw: number, kmh: number, express: boolean, now: number): { ahead: Camera | null; far: number; limit: number; flash: boolean } {
    let ahead: Camera | null = null, far = Infinity, flash = false; const fx = -Math.sin(yaw), fz = -Math.cos(yaw), reach = Math.max(120, kmh * 3.2);
    for (const c of this.list) { const dx = c.x - x, dz = c.z - z; if (Math.abs(dx) > 400 || Math.abs(dz) > 400) continue; const on = dx * fx + dz * fz, off = Math.abs(dx * -fz + dz * fx); if (off > 13 + Math.max(0, on) * 0.12) continue;
      const limit = c.limit || (express ? ON_EXPRESSWAY : USUAL); if (on > -4 && on < reach && on < far) { ahead = c; far = on; }
      if (on > 2 && on < 26 && off < 16 && kmh > limit + GRACE && now - (this.done.get(c) ?? -99) > 20) { this.done.set(c, now); this.caught++; flash = true; } }
    return { ahead, far, limit: ahead ? ahead.limit || (express ? ON_EXPRESSWAY : USUAL) : 0, flash };
  }
}
/** The cameras themselves: a grey post at the roadside with a camera box on it, orange and white at traffic lights. */
export class CameraPosts {
  readonly group = new THREE.Group(); private posts: THREE.InstancedMesh; private boxes: THREE.InstancedMesh; private eyes: THREE.InstancedMesh; private list: Camera[]; private at = ''; private floor: (x: number, z: number) => number | null;
  solids: Solids | null = null;
  constructor(list: Camera[], floor: (x: number, z: number) => number | null) {
    this.list = list; this.floor = floor; const n = 40, make = (g: THREE.BufferGeometry, m: THREE.Material) => { const o = new THREE.InstancedMesh(g, m, n); o.count = 0; o.frustumCulled = false; o.castShadow = true; this.group.add(o); return o; };
    this.posts = make(new THREE.CylinderGeometry(0.09, 0.11, 3.4, 10).translate(0, 1.7, 0), matt({ color: 0x9aa0a6 }, 0.5, 0.5)); this.boxes = make(new THREE.BoxGeometry(0.46, 0.62, 0.5).translate(0, 3.6, 0), matt({ color: 0xffffff }, 0.6)); this.boxes.setColorAt(0, new THREE.Color()); this.eyes = make(new THREE.BoxGeometry(0.34, 0.34, 0.04).translate(0, 3.62, 0.255), matt({ color: 0x0b0d12 }, 0.12, 0.4));
  }
  update(x: number, z: number) {
    const key = `${Math.round(x / 90)},${Math.round(z / 90)}`; if (key === this.at) return; this.at = key; let n = 0, waiting = false; const posts: Post[] = []; const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), c = new THREE.Color();
    for (const s of this.list) { if (n >= 40 || Math.hypot(s.x - x, s.z - z) > 700) continue; const y = this.floor(s.x, s.z); if (y === null) { waiting = true; continue; } q.setFromAxisAngle(up, Math.atan2(x - s.x, z - s.z)); m.compose(new THREE.Vector3(s.x, y, s.z), q, new THREE.Vector3(1, 1, 1)); for (const o of [this.posts, this.boxes, this.eyes]) o.setMatrixAt(n, m); this.boxes.setColorAt(n, c.setHex(s.light ? 0xe07a2a : 0xe8eaec)); n++; posts.push({ x: s.x, y, z: s.z, r: 0.12, tall: 3.9 }); }
    this.solids?.set(this, posts); for (const o of [this.posts, this.boxes, this.eyes]) { o.count = n; o.instanceMatrix.needsUpdate = true; } this.boxes.instanceColor!.needsUpdate = true; if (waiting) this.at = '';
  }
}

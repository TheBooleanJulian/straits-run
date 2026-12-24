import * as THREE from 'three';
import { NOISE } from '../core/noise.ts';
import { matt, RICH_PARS, richer } from '../core/surface.ts';
import { FLAG } from './netfile.ts';
import type { Strip } from '../roads/strip.ts';

const SIZE = 1024, CELL = 512, MOVE = 140; // the cut-out map covers SIZE metres around the player, one texel a metre
/** The lawn, with slots cut out wherever an open road dips below it. */
export class Ground {
  readonly mesh: THREE.Mesh;
  private g: CanvasRenderingContext2D; private map: THREE.CanvasTexture; private at = new THREE.Vector2(1e9, 1e9); private cells = new Map<string, [Strip, number][]>();
  constructor(strips: Strip[]) {
    for (const st of strips) for (let i = 0; i < st.n - 1; i++) { if (Math.min(st.y[i], st.y[i + 1]) > 0.6 || (st.flags[i] & FLAG.roof && st.flags[i + 1] & FLAG.roof)) continue; const k = `${Math.floor(st.x[i] / CELL)},${Math.floor(st.z[i] / CELL)}`; let c = this.cells.get(k); if (!c) this.cells.set(k, (c = [])); c.push([st, i]); }
    const c = document.createElement('canvas'); c.width = c.height = SIZE; this.g = c.getContext('2d')!; this.map = new THREE.CanvasTexture(c); this.map.flipY = false; this.map.generateMipmaps = false; this.map.minFilter = THREE.LinearFilter;
    const m = matt({ color: 0xffffff }), map = this.map, at = this.at;
    m.onBeforeCompile = sh => {
      sh.uniforms.cuts = { value: map }; sh.uniforms.cutAt = { value: at };
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vLand;').replace('#include <fog_vertex>', '#include <fog_vertex>\nvLand = (modelMatrix * vec4(position, 1.0)).xz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vLand; uniform sampler2D cuts; uniform vec2 cutAt; ${NOISE} ${RICH_PARS}`).replace('#include <color_fragment>', `
{ vec2 u = (vLand - cutAt) / ${SIZE.toFixed(1)} + 0.5; if (u.x > 0.0 && u.y > 0.0 && u.x < 1.0 && u.y < 1.0 && texture2D(cuts, u).r > 0.5) discard; }
{ float big = fbm(vLand * 0.006), mid = fbm(vLand * 0.07), px = fwidth(vLand.x) + fwidth(vLand.y);
  vec3 g = mix(vec3(0.085, 0.15, 0.035), vec3(0.19, 0.25, 0.075), mid); g = mix(g, vec3(0.27, 0.24, 0.13), smoothstep(0.56, 0.74, big) * 0.6);
  g *= 0.86 + 0.28 * mix(0.5, vnoise(vLand * 5.0), 1.0 - smoothstep(0.1, 0.8, px)); diffuseColor.rgb = g; rRough = 0.96; rBump = (vnoise(vLand * 7.0) * 0.05 + vnoise(vLand * 23.0) * 0.02) * (1.0 - smoothstep(0.03, 0.4, px)); }`); sh.fragmentShader = richer(sh.fragmentShader);
    };
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(12000, 12000).rotateX(-Math.PI / 2), m); this.mesh.receiveShadow = true;
  }
  update(x: number, z: number) {
    this.mesh.position.set(x, 0, z); if (Math.hypot(x - this.at.x, z - this.at.y) < MOVE) return;
    this.at.set(Math.round(x), Math.round(z)); const g = this.g, ox = this.at.x - SIZE / 2, oz = this.at.y - SIZE / 2; g.fillStyle = '#000'; g.fillRect(0, 0, SIZE, SIZE); g.fillStyle = g.strokeStyle = '#fff'; g.lineWidth = 0.6; g.beginPath();
    for (let cx = Math.floor(ox / CELL); cx <= Math.floor((ox + SIZE) / CELL); cx++) for (let cz = Math.floor(oz / CELL); cz <= Math.floor((oz + SIZE) / CELL); cz++) for (const [st, i] of this.cells.get(`${cx},${cz}`) ?? []) {
      const p = (k: number, side: number) => { const w = (st.half[k] + 0.1) * side; return [st.x[k] - st.tz[k] * w - ox, st.z[k] + st.tx[k] * w - oz] as const; };
      g.moveTo(...p(i, -1)); g.lineTo(...p(i, 1)); g.lineTo(...p(i + 1, 1)); g.lineTo(...p(i + 1, -1)); g.closePath();
    }
    g.fill(); g.stroke(); this.map.needsUpdate = true;
  }
}

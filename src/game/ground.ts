import * as THREE from 'three';
import { NOISE } from '../core/noise.ts';
import type { Strip } from '../roads/strip.ts';

const MOST = 24;
/** The lawn, with a slot cut out wherever an open road dips below it. */
export function makeGround(strips: Strip[]): THREE.Mesh {
  const cuts: THREE.Vector4[] = [], wide: number[] = [];
  for (const st of strips) { const low = (i: number) => st.y[i] < 0.6 && !(st.tunnel && i > st.tunnel[0] && i < st.tunnel[1]);
    for (let i = 0; i < st.n - 1; i++) { if (!low(i)) continue; let j = i, h = st.half[i]; while (j < st.n - 1 && j - i < 8 && low(j)) h = Math.max(h, st.half[++j]); cuts.push(new THREE.Vector4(st.x[i], st.z[i], st.x[j], st.z[j])); wide.push(h + 0.2); i = j - 1; if (j === st.n - 1) break; } }
  if (cuts.length > MOST) throw new Error(`Too many ground cuts: ${cuts.length}`);
  const n = cuts.length; while (cuts.length < MOST) { cuts.push(new THREE.Vector4(1e6, 1e6, 1e6, 1e6)); wide.push(0); }
  const m = new THREE.MeshLambertMaterial({ color: 0xffffff });
  m.onBeforeCompile = sh => {
    sh.uniforms.cuts = { value: cuts }; sh.uniforms.wide = { value: wide };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vLand;').replace('#include <fog_vertex>', '#include <fog_vertex>\nvLand = (modelMatrix * vec4(position, 1.0)).xz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vLand; uniform vec4 cuts[${MOST}]; uniform float wide[${MOST}]; ${NOISE}`).replace('#include <color_fragment>', `
for (int i = 0; i < ${n}; i++) { vec2 a = cuts[i].xy, b = cuts[i].zw - a, p = vLand - a; float l = dot(b, b), t = dot(p, b) / l; if (t > -0.02 && t < 1.02 && distance(p, b * t) < wide[i]) discard; }
{ float big = fbm(vLand * 0.006), mid = fbm(vLand * 0.07), px = fwidth(vLand.x) + fwidth(vLand.y);
  vec3 g = mix(vec3(0.085, 0.15, 0.035), vec3(0.19, 0.25, 0.075), mid); g = mix(g, vec3(0.27, 0.24, 0.13), smoothstep(0.56, 0.74, big) * 0.6);
  g *= 0.86 + 0.28 * mix(0.5, vnoise(vLand * 5.0), 1.0 - smoothstep(0.1, 0.8, px)); diffuseColor.rgb = g; }`);
  };
  const g = new THREE.Mesh(new THREE.PlaneGeometry(12000, 12000).rotateX(-Math.PI / 2), m); g.receiveShadow = true; return g;
}

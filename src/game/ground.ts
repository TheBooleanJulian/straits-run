import * as THREE from 'three';
import { NOISE } from '../core/noise.ts';

export function makeGround(): THREE.Mesh {
  const m = new THREE.MeshLambertMaterial({ color: 0xffffff });
  m.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vLand;').replace('#include <fog_vertex>', '#include <fog_vertex>\nvLand = (modelMatrix * vec4(position, 1.0)).xz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vLand; ${NOISE}`).replace('#include <color_fragment>', `
{ float big = fbm(vLand * 0.006), mid = fbm(vLand * 0.07), px = fwidth(vLand.x) + fwidth(vLand.y);
  vec3 g = mix(vec3(0.085, 0.15, 0.035), vec3(0.19, 0.25, 0.075), mid); g = mix(g, vec3(0.27, 0.24, 0.13), smoothstep(0.56, 0.74, big) * 0.6);
  g *= 0.86 + 0.28 * mix(0.5, vnoise(vLand * 5.0), 1.0 - smoothstep(0.1, 0.8, px)); diffuseColor.rgb = g; }`);
  };
  const g = new THREE.Mesh(new THREE.PlaneGeometry(12000, 12000).rotateX(-Math.PI / 2), m); g.receiveShadow = true; return g;
}

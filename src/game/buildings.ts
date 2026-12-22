import * as THREE from 'three';
import { NOISE } from '../core/noise.ts';
import { LIGHT } from '../core/sky.ts';

const W = 24, H = 12; // metres covered by one repeat: four flats across, four storeys up
/** Corridor side of a housing block: parapet, shaded recess, doors and windows. */
function facade(): THREE.Texture {
  const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d')!, px = 512 / W, py = 512 / H;
  g.fillStyle = '#fff'; g.fillRect(0, 0, 512, 512);
  for (let f = 0; f < 4; f++) {
    const y = f * 3 * py;
    g.fillStyle = '#8f8f8d'; g.fillRect(0, y, 512, 1.75 * py); g.fillStyle = '#63666a'; g.fillRect(0, y, 512, 0.4 * py);
    for (let k = 0; k < 4; k++) {
      const x = k * 6 * px; g.fillStyle = '#34424e'; g.fillRect(x + 0.7 * px, y + 0.45 * py, 2.5 * px, 1.2 * py);
      g.fillStyle = '#7c8c98'; for (let b = 0; b < 4; b++) g.fillRect(x + (0.7 + b * 0.8) * px, y + 0.45 * py, 2, 1.2 * py);
      g.fillStyle = ['#6b5140', '#59636b', '#73594a', '#4f5b52'][(k + f) % 4]; g.fillRect(x + 4.2 * px, y + 0.42 * py, 0.95 * px, 1.33 * py);
      g.fillStyle = '#d8d6d0'; g.fillRect(x + 5.8 * px, y, 0.4 * px, 3 * py);
    }
    g.fillStyle = '#c9c7c1'; g.fillRect(0, y + 1.75 * py, 512, 3); g.fillStyle = '#dedcd6'; g.fillRect(0, y + 2.85 * py, 512, 0.15 * py);
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

/** For a unit box instanced to the size of each block. Works out storeys, painted ends, open ground floor and lit windows. */
export function blockMaterial(): THREE.Material {
  const m = new THREE.MeshLambertMaterial({ map: facade() });
  m.onBeforeCompile = sh => {
    sh.uniforms.night = LIGHT.night;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec4 vWall; flat varying float vSeed, vTall;').replace('#include <uv_vertex>', `#include <uv_vertex>
vec3 size = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
float run = position.x * size.x * abs(normal.z) + position.z * size.z * abs(normal.x);
vWall = vec4(run, position.y * size.y, abs(normal.x), size.z * 0.5); vTall = size.y; vSeed = fract(sin(dot(instanceMatrix[3].xz, vec2(12.9898, 78.233))) * 43758.5453);
vMapUv = vec2(run / ${W.toFixed(1)}, position.y * size.y / ${H.toFixed(1)});`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec4 vWall; flat varying float vSeed, vTall; uniform float night; ${NOISE}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
vec3 lit = vec3(0.0);
{
  float x = vWall.x, y = vWall.y; vec3 paint = vSeed < 0.25 ? vec3(0.50, 0.16, 0.10) : vSeed < 0.5 ? vec3(0.09, 0.27, 0.42) : vSeed < 0.75 ? vec3(0.62, 0.36, 0.09) : vec3(0.13, 0.33, 0.22);
  if (vWall.z > 0.5) { // plain end wall with a painted band and one column of small windows
    float px = fwidth(x), py = fwidth(y), wx = smoothstep(0.7 + px, 0.7 - px, abs(abs(x) - 2.6)), wy = smoothstep(0.55 + py, 0.55 - py, abs(mod(y, 3.0) - 1.9));
    diffuseColor.rgb = vColor.rgb * mix(vec3(0.80), paint, step(1.2, abs(x)) * 0.0 + step(abs(x), 1.1));
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.05, 0.07, 0.09), wx * wy * 0.85 * step(3.3, y));
  } else {
    diffuseColor.rgb *= mix(vec3(1.0), paint * 1.6, step(vTall - 3.0, y) * 0.8);
    vec2 id = floor(vec2(x / 6.0, y / 3.0)), f = vec2(mod(x, 6.0), mod(y, 3.0)); float on = step(0.52, hash21(id + vSeed * 91.0));
    float win = step(0.7, f.x) * step(f.x, 3.2) * step(1.35, f.y) * step(f.y, 2.55), soft = smoothstep(0.2, 0.8, fwidth(y)), far = smoothstep(1.5, 4.0, fwidth(y)); win = mix(win, 0.17, soft); on = mix(on, 0.48, far);
    lit = mix(vec3(1.0, 0.66, 0.32), vec3(0.75, 0.88, 1.0), step(0.7, hash21(id + 5.0))) * win * on * 1.1 + vec3(0.9, 0.95, 0.8) * mix(step(1.3, f.y), 0.5, soft) * 0.035;
  }
  float ground = step(y, 3.2), post = step(abs(mod(x + 3.0, 6.0) - 3.0), 0.45);
  diffuseColor.rgb = mix(diffuseColor.rgb, vColor.rgb * mix(vec3(0.10), vec3(0.55), post), ground); lit = mix(lit, vec3(0.85, 0.9, 0.75) * 0.10 * (1.0 - post), ground);
  diffuseColor.rgb *= 0.84 + 0.28 * fbm(vec2(x * 0.22, y * 0.05) + vSeed * 40.0);
}`).replace('#include <opaque_fragment>', 'outgoingLight += lit * night * night;\n#include <opaque_fragment>');
  };
  return m;
}

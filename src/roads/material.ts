import * as THREE from 'three';
import { LANE, MARGIN, SHOULDER } from './strip.ts';

/** Asphalt with lane lines drawn in the shader, so they stay sharp and never flicker against the surface. */
export function roadMaterial(): THREE.Material {
  const m = new THREE.MeshLambertMaterial({ color: 0x55585e, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
  m.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 road; varying vec2 vRoad; varying vec2 vPos;')
      .replace('#include <uv_vertex>', '#include <uv_vertex>\nvRoad = road; vPos = uv;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec2 vRoad; varying vec2 vPos;
float line(float x, float at, float w) { float f = fwidth(x) * 0.75; return smoothstep(w * 0.5 + f, w * 0.5 - f, abs(x - at)) * min(1.0, w / (f * 1.5)); }
float grain(vec2 p) { return fract(sin(dot(floor(p), vec2(12.9898, 78.233))) * 43758.5453); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
{
  float x = vPos.x, s = vPos.y, lanes = vRoad.y, laneW = (vRoad.x - ${(SHOULDER + MARGIN).toFixed(1)}) / lanes;
  float fade = 1.0 - smoothstep(0.01, 0.08, fwidth(s) + fwidth(x));
  diffuseColor.rgb *= 0.94 + 0.12 * mix(0.5, grain(vPos * vec2(26.0, 26.0)), fade);
  float lx = (x - ${SHOULDER.toFixed(1)}) / laneW, wheel = abs(fract(lx) - 0.5);
  if (lx > 0.0 && lx < lanes) diffuseColor.rgb *= 1.0 - 0.07 * smoothstep(0.12, 0.0, abs(wheel - 0.23));
  float paint = max(line(x, ${SHOULDER.toFixed(1)}, 0.2), line(x, vRoad.x - ${MARGIN.toFixed(1)}, 0.2));
  float k = floor(lx + 0.5), sf = fwidth(s), d = mod(s, 12.0);
  float dash = mix(smoothstep(0.0, max(sf, 0.01), d) * smoothstep(4.0 + max(sf, 0.01), 4.0, d), 0.33, smoothstep(3.0, 9.0, sf));
  if (k > 0.5 && k < lanes - 0.5) paint = max(paint, line(x, ${SHOULDER.toFixed(1)} + k * laneW, 0.16) * dash);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86), paint * 0.9);
}`);
  };
  return m;
}
export const LANE_WIDTH = LANE;

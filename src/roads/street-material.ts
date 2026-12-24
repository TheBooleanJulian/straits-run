import type * as THREE from 'three';
import { NOISE } from '../core/noise.ts';
import { LIGHT } from '../core/sky.ts';
import { matt, RICH, RICH_PARS, richer } from '../core/surface.ts';

export const LAMPS = 36;
/** City streets: the centre line, lanes, yellow lines by the kerb and stop lines are drawn here. The asphalt's grain follows the ground, not the street, so
 * surfaces that overlap at a junction look like one. */
export function streetMaterial(): THREE.Material {
  const m = matt({ color: 0x4d4d4d, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
  m.onBeforeCompile = sh => {
    sh.uniforms.night = LIGHT.night; sh.uniforms.horizon = LIGHT.horizon; sh.uniforms.wet = LIGHT.wet; sh.uniforms.rain = LIGHT.rain; sh.uniforms.clock = LIGHT.clock;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 lane; attribute vec4 join; attribute float open; varying float vOpen; varying vec4 vLane; varying vec4 vJoin; varying vec2 vAt; varying vec2 vLand;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvLane = lane; vJoin = join; vOpen = open; vAt = uv; vLand = (modelMatrix * vec4(position, 1.0)).xz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec4 vLane; varying vec4 vJoin; varying float vOpen; varying vec2 vAt; varying vec2 vLand; uniform float night, wet, rain, clock; uniform vec3 horizon; ${NOISE} ${RICH_PARS}
float line(float x, float at, float w) { float f = fwidth(x) * 0.75; return smoothstep(w * 0.5 + f, w * 0.5 - f, abs(x - at)) * min(1.0, w / (f * 1.5)); }
float dashes(float s, float every, float on) { float f = fwidth(s), d = mod(s, every); return mix(smoothstep(0.0, max(f, 0.01), d) * smoothstep(on + max(f, 0.01), on, d), on / every, smoothstep(every * 0.25, every * 0.75, f)); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
float soaked = 0.0;
{
  float x = vAt.x, s = vAt.y, half0 = vLane.z, f = floor(vLane.x + 0.5), b = floor(vLane.y + 0.5), rank = vLane.w, left = x + half0 - 0.6, px = fwidth(vLand.x) + fwidth(vLand.y), near = 1.0 - smoothstep(0.012, 0.05, px);
  float middle = f * 3.6, k = floor(left / 3.6 + 0.5), inLane = step(0.0, left) * step(left, (f + b) * 3.6), across = abs(fract(left / 3.6) - 0.5), clean = 1.0 - smoothstep(0.25, 0.75, vJoin.x);
  float wear = fbm(vLand * 0.16), grit = vnoise(vLand * 26.0) * 0.6 + vnoise(vLand * 11.0) * 0.4, patchy = step(0.8, vnoise(floor(vLand / vec2(7.0, 11.0)) * 3.7)) * 0.6;
  diffuseColor.rgb *= 0.82 + 0.36 * wear; diffuseColor.rgb *= 1.0 + near * (grit - 0.5) * 0.45; diffuseColor.rgb *= 1.0 - 0.12 * patchy;
  diffuseColor.rgb *= 1.0 - clean * inLane * 0.12 * smoothstep(0.13, 0.0, abs(across - 0.23));
  // White: solid down the middle of a busy two-way road, broken on a quiet one; broken between lanes. Yellow: two lines by each kerb.
  float white = 0.0; if (b > 0.5 && rank < 5.5) white = f + b > 2.5 ? max(line(left, middle - 0.11, 0.1), line(left, middle + 0.11, 0.1)) : line(left, middle, 0.12) * dashes(s, 6.0, 2.0);
  if (k > 0.5 && k < f + b - 0.5 && (b < 0.5 || abs(k - f) > 0.5)) white = max(white, line(left, k * 3.6, 0.12) * dashes(s, 9.0, 3.0));
  float mine = step(left, middle), stopB = vJoin.z, stopA = vJoin.y; white = max(white, inLane * mine * line(stopB, 0.0, 0.35)); if (b > 0.5) white = max(white, inLane * (1.0 - mine) * line(stopA, 0.0, 0.35));
  if (b < 0.5) white *= step(-0.3, stopB); // no lane lines past the stop line
  float yellow = rank < 4.5 ? max(line(abs(x), half0 - 0.18, 0.07), line(abs(x), half0 - 0.36, 0.07)) : 0.0;
  float worn = 1.0 - 0.35 * near * step(0.62, vnoise(vLand * 9.0)); white *= clean * worn; yellow *= clean * worn * (1.0 - smoothstep(0.15, 0.4, vOpen));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.78, 0.78, 0.75), white * 0.9); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.72, 0.52, 0.08), yellow * 0.9);
  rRough = mix(0.93 - 0.1 * clean * inLane * smoothstep(0.15, 0.0, abs(across - 0.23)) + 0.12 * (wear - 0.5), 0.62, white * 0.8); rBump = near * ((grit - 0.5) * 0.0045 + white * 0.002);
  soaked = wet * vJoin.w; float pool = smoothstep(0.42, 0.7, wear * 0.8 + vnoise(vLand * 0.23) * 0.45) * smoothstep(0.35, 1.0, soaked);
  diffuseColor.rgb *= 1.0 - 0.42 * soaked; rRough = mix(rRough, mix(0.38, 0.09, pool), soaked); rBump *= 1.0 - soaked * (0.55 + 0.4 * pool);
}`)
      .replace('#include <opaque_fragment>', `
{ float along = (fract(vAt.y / ${LAMPS.toFixed(1)}) - 0.5) * ${LAMPS.toFixed(1)}, away = vAt.x + vLane.z - 1.5, pool = exp(-(along * along / 90.0 + away * away / 70.0));
  outgoingLight += diffuseColor.rgb * vec3(1.0, 0.74, 0.45) * (pool * 1.3 + 0.12) * night * (vJoin.w * 0.75 + 0.25);
  float graze = pow(1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0), 6.0); outgoingLight = mix(outgoingLight, horizon, graze * (${RICH.on ? '0.05 + 0.12 * soaked' : '0.2 + 0.55 * soaked'})); }
#include <opaque_fragment>`); sh.fragmentShader = richer(sh.fragmentShader);
  };
  return m;
}

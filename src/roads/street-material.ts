import { CanvasTexture, DoubleSide, RepeatWrapping } from 'three';
import type * as THREE from 'three';
import { NOISE } from '../core/noise.ts';
import { PUDDLES } from '../core/puddles.ts';
import { LINE, LINE_OFF, WALK_FROM, WALK_TO, ZEBRA } from '../game/junctions.ts';
import { LIGHT } from '../core/sky.ts';
import { matt, RICH, RICH_PARS, richer } from '../core/surface.ts';

export const LAMPS = 36;
/** City streets: the centre line, lanes, yellow lines by the kerb and stop lines are drawn here. The asphalt's grain follows the ground, not the street, so
 * surfaces that overlap at a junction look like one.
 * patch: the middles of junctions and the crossings, which lie on top of the street and have paint of their own. */
export function streetMaterial(patch = false): THREE.Material {
  const m = matt(patch ? { color: 0x4d4d4d, polygonOffset: true, polygonOffsetFactor: -0.5, polygonOffsetUnits: -2 } : { color: 0x4d4d4d, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }); m.customProgramCacheKey = () => patch ? 'street-patch' : 'street';
  m.onBeforeCompile = sh => {
    sh.uniforms.night = LIGHT.night; sh.uniforms.horizon = LIGHT.horizon; sh.uniforms.wet = LIGHT.wet; sh.uniforms.rain = LIGHT.rain; sh.uniforms.clock = LIGHT.clock;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\n${patch ? 'attribute vec4 mark; const vec4 join = vec4(1.0, 99.0, 99.0, 1.0); const float open = 0.0;\n#define lane mark\n' : 'attribute vec4 lane; attribute vec4 join; attribute float open;'} varying float vOpen; varying vec4 vLane; varying vec4 vJoin; varying vec2 vAt; varying vec2 vLand;`).replace('#include <uv_vertex>', '#include <uv_vertex>\nvLane = lane; vJoin = join; vOpen = open; vAt = uv; vLand = (modelMatrix * vec4(position, 1.0)).xz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec4 vLane; varying vec4 vJoin; varying float vOpen; varying vec2 vAt; varying vec2 vLand; uniform float night, wet, rain, clock; uniform vec3 horizon; ${NOISE} ${PUDDLES} ${RICH_PARS}
float line(float x, float at, float w) { float f = fwidth(x) * 0.75; return smoothstep(w * 0.5 + f, w * 0.5 - f, abs(x - at)) * min(1.0, w / (f * 1.5)); }
float dashes(float s, float every, float on) { float f = fwidth(s), d = mod(s, every); return mix(smoothstep(0.0, max(f, 0.01), d) * smoothstep(on + max(f, 0.01), on, d), on / every, smoothstep(every * 0.25, every * 0.75, f)); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
float soaked = 0.0, deep = 0.0;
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
${patch ? `  // Its own paint. vLane: the kind, then what it needs; x, s: across and along.
  { int kind = int(vLane.x + 0.5); float a = vLane.y, b2 = vLane.z, c2 = vLane.w; white = 0.0; yellow = 0.0;
    if (kind == 1) { float in1 = step(0.35, a), u = (x + s) * 0.70711, v = (x - s) * 0.70711, gap = 2.6; yellow = line(a, 0.3, 0.2); yellow = max(yellow, in1 * max(line(mod(u, gap), gap * 0.5, 0.15), line(mod(v, gap), gap * 0.5, 0.15))); }
    if (kind == 2) { float walk = dashes(x + 60.0, 1.1, 0.7); white = max(line(s, ${WALK_FROM.toFixed(2)}, 0.22), line(s, ${WALK_TO.toFixed(2)}, 0.22)) * walk * step(abs(x), a - 0.35); white = max(white, line(s, ${LINE.toFixed(2)}, 0.38) * step(b2 + 0.3, x) * step(x, c2 - 0.3)); }
    if (kind == 3) { white = step(abs(s), ${(ZEBRA / 2).toFixed(1)}) * dashes(x + 60.0, 1.2, 0.6) * step(abs(x), a - 0.2); white = max(white, line(abs(s), ${(ZEBRA / 2 + 0.9).toFixed(1)}, 0.18) * dashes(x + 60.0, 1.0, 0.5)); }
    if (kind == 4) { white = line(abs(s), 1.6, 0.22) * dashes(x + 60.0, 1.1, 0.7) * step(abs(x), a - 0.35); white = max(white, step(x, b2 - 0.2) * step(0.3 - a, x) * line(s, ${(-LINE_OFF).toFixed(1)}, 0.38)); if (c2 < 0.5) white = max(white, step(b2 + 0.2, x) * step(x, a - 0.3) * line(s, ${LINE_OFF.toFixed(1)}, 0.38)); }
    if (kind == 5) { float inRow = step(-0.05, s) * step(s, b2 + 0.05); white = inRow * max(line(s - a * floor(s / a + 0.5), 0.0, 0.1), max(line(x, 0.05, 0.1), line(x, c2 - 0.1, 0.1))); }
    clean = 1.0; inLane = 0.0; }` : ''}
  float worn = 1.0 - 0.35 * near * step(0.62, vnoise(vLand * 9.0)); white *= clean * worn; yellow *= clean * worn * (1.0 - smoothstep(0.15, 0.4, vOpen));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.78, 0.78, 0.75), white * 0.9); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.72, 0.52, 0.08), yellow * 0.9);
  rRough = mix(0.93 - 0.1 * clean * inLane * smoothstep(0.15, 0.0, abs(across - 0.23)) + 0.12 * (wear - 0.5), 0.62, white * 0.8); rBump = near * ((grit - 0.5) * 0.0045 + white * 0.002);
  soaked = wet * vJoin.w; float pool = smoothstep(0.42, 0.7, wear * 0.8 + vnoise(vLand * 0.23) * 0.45) * smoothstep(0.35, 1.0, soaked);
  diffuseColor.rgb *= 1.0 - 0.42 * soaked; rRough = mix(rRough, mix(0.38, 0.09, pool), soaked); rBump *= 1.0 - soaked * (0.55 + 0.4 * pool);
  deep = puddle(vLand, soaked); diffuseColor.rgb *= 1.0 - 0.5 * deep; rRough = mix(rRough, 0.04, deep); rBump *= 1.0 - deep;
  bare = 1.0 - vJoin.w * mix(0.97, 0.45, clean * inLane * smoothstep(0.15, 0.0, abs(across - 0.23)) * (0.55 + 0.6 * wear));
}`)
      .replace('#include <opaque_fragment>', `
{ float along = (fract(vAt.y / ${LAMPS.toFixed(1)}) - 0.5) * ${LAMPS.toFixed(1)}, away = ${patch ? '9.0' : 'vAt.x + vLane.z - 1.5'}, pool = exp(-(along * along / 90.0 + away * away / 70.0));
  outgoingLight += diffuseColor.rgb * vec3(1.0, 0.74, 0.45) * (pool * 1.3 + 0.12) * night * (vJoin.w * 0.75 + 0.25);
  float graze = pow(1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0), 6.0); outgoingLight = mix(outgoingLight, horizon, graze * (${RICH.on ? '0.05 + 0.12 * soaked' : '0.2 + 0.55 * soaked'})); outgoingLight = mix(outgoingLight, horizon * 0.8, deep * (0.10 + 0.55 * pow(1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0), 3.0))); }
#include <opaque_fragment>`); sh.fragmentShader = richer(sh.fragmentShader);
  };
  return m;
}
/** The green railing on dividers: bars drawn on a flat panel. The colour is the dark green of the real ones. */
export function railMaterial(): THREE.Material {
  const c = document.createElement('canvas'); c.width = 128; c.height = 32; const g = c.getContext('2d')!; g.fillStyle = '#fff'; for (let i = 0; i < 8; i++) g.fillRect(i * 16 + 4, 0, 8, 32); const t = new CanvasTexture(c); t.wrapS = t.wrapT = RepeatWrapping; t.anisotropy = 4;
  return matt({ color: 0x2c7a4b, alphaMap: t, alphaTest: 0.36, side: DoubleSide }, 0.5, 0.2);
}

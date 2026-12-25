import * as THREE from 'three';
import { NOISE } from '../core/noise.ts';
import { PUDDLES } from '../core/puddles.ts';
import { LIGHT } from '../core/sky.ts';
import { matt, RICH, RICH_PARS, richer } from '../core/surface.ts';
import { JOINT, LAMP_EVERY, LANE, MARGIN, SHOULDER } from './strip.ts';

/** Asphalt with lane lines, wear and lamp light drawn in the shader, so they stay sharp and cost no extra geometry. */
export function roadMaterial(): THREE.Material {
  const m = matt({ color: 0x4a4a4a, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
  m.onBeforeCompile = sh => {
    sh.uniforms.night = LIGHT.night; sh.uniforms.horizon = LIGHT.horizon; sh.uniforms.wet = LIGHT.wet; sh.uniforms.rain = LIGHT.rain; sh.uniforms.clock = LIGHT.clock;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 road; attribute vec2 mark; varying vec4 vRoad; varying vec2 vMark; varying vec2 vPos; varying vec2 vLand;')
      .replace('#include <uv_vertex>', '#include <uv_vertex>\nvRoad = road; vMark = mark; vPos = uv; vLand = (modelMatrix * vec4(position, 1.0)).xz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec4 vRoad; varying vec2 vMark; varying vec2 vPos; varying vec2 vLand; uniform float night, wet, rain, clock; uniform vec3 horizon; ${NOISE} ${PUDDLES} ${RICH_PARS}
float line(float x, float at, float w) { float f = fwidth(x) * 0.75; return smoothstep(w * 0.5 + f, w * 0.5 - f, abs(x - at)) * min(1.0, w / (f * 1.5)); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
float paint = 0.0, stud = 0.0, soaked = 0.0, deep = 0.0;
{
  float x = vPos.x, s = vPos.y, laneW = ${LANE.toFixed(1)}, lanes = max(1.0, floor((vRoad.x - ${(SHOULDER + MARGIN).toFixed(1)}) / laneW + 0.12)); // lanes are counted from the median
  float px = fwidth(s) + fwidth(x), near = 1.0 - smoothstep(0.012, 0.05, px), mid = 1.0 - smoothstep(0.1, 0.9, px);
  float lx = (vRoad.x - ${MARGIN.toFixed(1)} - x) / laneW, inLane = step(0.0, lx) * step(lx, lanes), across = abs(fract(lx) - 0.5);
  float wear = fbm(vec2(x * 0.35, s * 0.035)), grit = vnoise(vPos * 26.0) * 0.6 + vnoise(vPos * 11.0) * 0.4;
  float leftOpen = step(0.5, vMark.x) * step(vMark.x, 1.5), rightOpen = step(0.5, vMark.y) * step(vMark.y, 1.5), from = vRoad.x - ${MARGIN.toFixed(1)};
  float leftBare = step(2.5, vMark.x), rightBare = step(2.5, vMark.y); // the road this one joins draws the line instead
  diffuseColor.rgb *= 0.82 + 0.36 * wear;                                                  // long streaks of wear
  diffuseColor.rgb *= 1.0 + near * (grit - 0.5) * 0.45;                                    // stone chips
  diffuseColor.rgb *= 1.0 - inLane * 0.13 * smoothstep(0.13, 0.0, abs(across - 0.23));     // polished wheel tracks
  diffuseColor.rgb *= 1.0 - inLane * 0.10 * smoothstep(0.12, 0.0, across);                 // oil down the middle
  float slab = floor(s / ${JOINT.toFixed(1)}), patchy = step(0.86, hash21(vec2(slab, floor(lx) + 3.0))) * inLane;
  diffuseColor.rgb *= mix(1.0, 0.80, patchy);                                              // resurfaced sections
  diffuseColor.rgb *= 1.0 - 0.45 * mid * line(mod(s, ${JOINT.toFixed(1)}), ${(JOINT / 2).toFixed(1)}, 0.05);                   // joints
  diffuseColor.rgb *= 1.0 + 0.10 * (1.0 - inLane) * (1.0 - leftOpen * step(x, 4.0));                                         // paler, dustier shoulder
  // Edge lines turn into short dashes where traffic joins or leaves, then a hatched nose where the roads part.
  float sw = fwidth(s), shortDash = mix(smoothstep(0.0, max(sw, 0.01), mod(s, 2.0)) * smoothstep(1.0 + max(sw, 0.01), 1.0, mod(s, 2.0)), 0.5, smoothstep(0.6, 2.0, sw));
  paint = max(line(x, ${SHOULDER.toFixed(1)}, mix(0.2, 0.3, leftOpen)) * mix(1.0, shortDash, leftOpen) * (1.0 - leftBare), line(x, from, mix(0.2, 0.3, rightOpen)) * mix(1.0, shortDash, rightOpen) * (1.0 - rightBare));
  float nose = step(1.5, vMark.x) * (1.0 - leftBare) * step(x, ${SHOULDER.toFixed(1)}) + step(1.5, vMark.y) * (1.0 - rightBare) * step(from, x), slant = mod(s + (vMark.x > 1.5 ? x : -x), 4.0), haze = smoothstep(0.8, 3.0, sw);
  paint = max(paint, nose * mix(smoothstep(0.0, max(sw, 0.02), slant) * smoothstep(1.1 + max(sw, 0.02), 1.1, slant), 0.27, haze));
  float k = floor(lx + 0.5), sf = fwidth(s), d = mod(s, 12.0), at = vRoad.x - ${MARGIN.toFixed(1)} - k * laneW;
  float dash = mix(smoothstep(0.0, max(sf, 0.01), d) * smoothstep(4.0 + max(sf, 0.01), 4.0, d), 0.33, smoothstep(3.0, 9.0, sf));
  if (k > 0.5 && k < lanes - 0.5) { paint = max(paint, line(x, at, 0.16) * dash); stud = line(x, at, 0.12) * smoothstep(0.12 + sf, 0.0, abs(d - 8.0)); }
  paint *= 1.0 - 0.35 * near * step(0.62, vnoise(vPos * 9.0));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.78, 0.78, 0.75), paint * 0.92);
  // Rich lighting: tyres polish the wheel tracks, oil and fresh patches shine a little, dusty edges don't, and the stone chips stand up.
  float track = inLane * smoothstep(0.15, 0.0, abs(across - 0.23));
  rRough = mix(0.93 - 0.15 * track - 0.14 * inLane * smoothstep(0.12, 0.0, across) - 0.10 * patchy + 0.12 * (wear - 0.5), 0.62, paint * 0.8);
  rBump = near * ((grit - 0.5) * 0.0045 * (1.0 - 0.45 * track) + paint * 0.002);
  // Rain: the road darkens and shines, water stands in the wheel tracks and low spots, and drops ring in it. Tunnels stay dry.
  soaked = wet * abs(vRoad.w); float pool = clamp(smoothstep(0.42, 0.7, wear * 0.75 + vnoise(vPos * 0.23) * 0.5) + track * 0.5, 0.0, 1.0) * smoothstep(0.35, 1.0, soaked);
  diffuseColor.rgb *= 1.0 - 0.42 * soaked; rRough = mix(rRough, mix(0.38, 0.09, pool), soaked); rBump *= 1.0 - soaked * (0.55 + 0.4 * pool);
  deep = puddle(vLand, soaked); diffuseColor.rgb *= 1.0 - 0.5 * deep; rRough = mix(rRough, 0.04, deep); rBump *= 1.0 - deep;
  bare = 1.0 - abs(vRoad.w) * mix(0.97, 0.4, track * (0.55 + 0.6 * wear)); // snow, worn thin by the wheels
  if (rain * soaked > 0.0) { vec2 c = floor(vPos * 3.2), q = fract(vPos * 3.2) - 0.5; float h0 = hash21(c), t = fract(clock * 1.6 + h0 * 7.0), h1 = hash21(c + floor(clock * 1.6 + h0 * 7.0)); vec2 o = q - (vec2(h1, fract(h1 * 17.0)) - 0.5) * 0.5; float r = length(o) + 1e-4, ring = smoothstep(0.05, 0.0, abs(r - t * 0.42)) * (1.0 - t) * step(h1, 0.25 + rain * 0.7) * near; rTilt += o / r * ring * 0.55 * soaked; diffuseColor.rgb += ring * 0.05 * soaked; }
}`)
      .replace('#include <opaque_fragment>', `
{
  float along = (fract(vRoad.z + 0.5) - 0.5) * ${(LAMP_EVERY * 4).toFixed(1)}, away = vRoad.w > 0.0 ? vRoad.x - vPos.x - 1.0 : vPos.x - 1.0;
  float pool = exp(-(along * along / 150.0 + away * away / 95.0)) * abs(vRoad.w);
  outgoingLight += diffuseColor.rgb * vec3(1.0, 0.72, 0.42) * (pool * 1.9 + 0.10 * abs(vRoad.w)) * night;
  outgoingLight += vec3(1.0, 0.75, 0.35) * stud * night * 0.9;
  float graze = pow(1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0), 6.0);
  outgoingLight = mix(outgoingLight, horizon, graze * (${RICH.on ? '0.05 + 0.12 * soaked' : '0.2 + 0.55 * soaked'}));                                // sheen towards the horizon
  outgoingLight = mix(outgoingLight, horizon * 0.8, deep * (0.10 + 0.55 * pow(1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0), 3.0)));
}
#include <opaque_fragment>`); sh.fragmentShader = richer(sh.fragmentShader);
  };
  return m;
}

/** Barriers, decks and piers: concrete with stains and panel joints. */
export function concreteMaterial(): THREE.Material {
  const m = matt({ vertexColors: true });
  m.onBeforeCompile = sh => {
    sh.uniforms.night = LIGHT.night;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWorld;').replace('#include <fog_vertex>', '#include <fog_vertex>\nvWorld = (modelMatrix * vec4(position, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWorld; uniform float night; ${NOISE} ${RICH_PARS}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
{ float run = vWorld.x * 0.8 + vWorld.z * 0.6, n = fbm(vec2(run * 0.25, vWorld.y * 0.7)), drip = fbm(vec2(run * 1.6, vWorld.y * 0.12));
  diffuseColor.rgb *= 0.74 + 0.30 * n + 0.18 * drip; diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.72, 0.74, 0.66), smoothstep(0.5, 0.75, drip) * 0.55);
  rRough = 0.94 - 0.18 * smoothstep(0.5, 0.75, drip); rBump = (n * 0.012 + vnoise(vec2(run * 9.0, vWorld.y * 9.0)) * 0.0016) * (1.0 - smoothstep(0.02, 0.3, fwidth(run))); }`)
      .replace('#include <opaque_fragment>', 'outgoingLight += diffuseColor.rgb * vec3(1.0, 0.72, 0.42) * 0.16 * night;\n#include <opaque_fragment>'); sh.fragmentShader = richer(sh.fragmentShader);
  };
  return m;
}

/** Seconds, for the moving stripes on the fence. */
export const FENCE_TIME = { value: 0 };
/** The glowing screen where the drivable area ends: brightest at the foot, with slow stripes rising through it. */
export function fenceMaterial(color: THREE.ColorRepresentation): THREE.Material {
  const m = new THREE.MeshBasicMaterial({ color, transparent: true, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, fog: true });
  m.onBeforeCompile = sh => {
    sh.uniforms.time = FENCE_TIME;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vFence;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvFence = uv;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vFence; uniform float time;')
      .replace('#include <color_fragment>', `#include <color_fragment>
{ float up = vFence.y, base = pow(1.0 - up, 2.2), lines = smoothstep(0.42, 0.5, abs(fract(up * 6.0 - time * 0.6) - 0.5)), grid = smoothstep(0.46, 0.5, abs(fract(vFence.x * 0.5) - 0.5));
  diffuseColor.a = clamp(0.10 + 0.55 * base + 0.22 * lines * (1.0 - up) + 0.12 * grid * (1.0 - up), 0.0, 1.0) * smoothstep(1.0, 0.85, up); }`);
  };
  return m;
}

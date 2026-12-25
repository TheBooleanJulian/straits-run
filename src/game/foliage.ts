import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { matt, RICH } from '../core/surface.ts';

export type Random = () => number;
/** Small repeatable random generator, so the scenery is the same on every visit. */
export function random(seed: number): Random { return () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/** One spray of leaves, drawn in code. The top-left corner is solid white so trunks can share the material. */
function leafTexture(): THREE.Texture {
  const S = 256, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d')!, r = random(7);
  for (let i = 0; i < 330; i++) {
    const a = r() * 6.283, d = Math.pow(r(), 0.6) * S * 0.41, x = S / 2 + Math.cos(a) * d, y = S / 2 + Math.sin(a) * d, l = 150 + Math.floor(r() * 105);
    g.fillStyle = `rgb(${l},${l},${Math.floor(l * 0.92)})`; g.beginPath(); g.ellipse(x, y, 5 + r() * 8, 3 + r() * 3.5, r() * 3.14, 0, 6.3); g.fill();
  }
  g.fillStyle = '#fff'; g.fillRect(0, 0, 30, 30);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 2; return t;
}
export function foliageMaterial(): THREE.Material {
  const m = matt({ map: leafTexture(), alphaTest: 0.4, vertexColors: true, side: THREE.DoubleSide }, 0.72);
  // Light the whole crown as one rounded mass, whichever way each leaf card faces.
  m.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal; bare = 0.12;');
    // Rich lighting: sun behind a crown glows through the leaves.
    if (RICH.on) sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
#if NUM_SUN_LIGHTS > 0
  { float through = max(dot(-normal, sunLights[0].direction), 0.0) * 0.4 + 0.12; reflectedLight.directDiffuse += sunLights[0].color * diffuseColor.rgb * vec3(1.0, 1.1, 0.45) * through * 0.3183; }
#endif`); };
  return m;
}

const SOLID_UV = 0.05;
function solid(g: THREE.BufferGeometry, hex: number): THREE.BufferGeometry {
  const out = g.index ? g.toNonIndexed() : g, n = out.attributes.position.count, c = new THREE.Color(hex);
  out.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2).map((_, i) => (i % 2 ? 1 - SOLID_UV : SOLID_UV)), 2));
  out.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).map((_, i) => [c.r, c.g, c.b][i % 3]), 3)); return out;
}
/** Leaf cards spread over an ellipsoid, darker underneath. */
function crown(r: Random, n: number, at: [number, number, number], size: [number, number, number], card: number, dark: number, light: number): THREE.BufferGeometry {
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], col: number[] = [], lo = new THREE.Color(dark), hi = new THREE.Color(light), c = new THREE.Color();
  const d = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), p = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    const y = 1 - (2 * (i + 0.5)) / n, t = i * 2.39996 + r() * 0.5, q = Math.sqrt(1 - y * y), deep = 0.72 + r() * 0.3;
    d.set(q * Math.cos(t), y, q * Math.sin(t)); p.set(at[0] + d.x * size[0] * deep, at[1] + d.y * size[1] * deep, at[2] + d.z * size[2] * deep);
    a.set(r() - 0.5, r() - 0.5, r() - 0.5).cross(d).normalize(); b.crossVectors(d, a).addScaledVector(d, (r() - 0.5) * 0.9).normalize();
    const w = card * (0.75 + r() * 0.5) * 0.5; c.copy(lo).lerp(hi, Math.min(1, Math.max(0, 0.5 + y * 0.5 + (r() - 0.5) * 0.4))); d.y += 0.25; d.normalize();
    for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) {
      pos.push(p.x + (a.x * (u * 2 - 1) + b.x * (v * 2 - 1)) * w, p.y + (a.y * (u * 2 - 1) + b.y * (v * 2 - 1)) * w, p.z + (a.z * (u * 2 - 1) + b.z * (v * 2 - 1)) * w);
      nor.push(d.x, d.y, d.z); uv.push(0.06 + u * 0.88, 0.06 + v * 0.88); col.push(c.r, c.g, c.b);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}
function limb(from: [number, number, number], to: [number, number, number], r0: number, r1: number, hex: number): THREE.BufferGeometry {
  const a = new THREE.Vector3(...from), b = new THREE.Vector3(...to), d = b.clone().sub(a), g = new THREE.CylinderGeometry(r1, r0, d.length(), 6, 1, true);
  g.translate(0, d.length() / 2, 0); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); g.translate(...from); return solid(g, hex);
}
const BARK = 0x5d4d3f, DARK = 0x34482c, LIGHT = 0x7f9658;

/** Wide umbrella crown, like the rain trees along the expressways. */
export function rainTree(): THREE.BufferGeometry {
  const r = random(11), parts = [limb([0, -0.3, 0], [0.1, 3.4, 0], 0.36, 0.26, BARK)];
  for (const [x, y, z] of [[2.8, 6.6, 0.8], [-2.6, 6.8, 1.2], [0.3, 7, -2.8]] as [number, number, number][]) parts.push(limb([0.1, 3.2, 0], [x, y, z], 0.2, 0.07, BARK));
  parts.push(crown(r, 46, [0, 7.5, 0], [5.4, 1.5, 5.2], 2.9, DARK, LIGHT), crown(r, 16, [1.6, 8.3, -1], [2.8, 1.1, 2.8], 2.5, DARK, LIGHT));
  return mergeGeometries(parts);
}
/** Taller, narrower roadside tree. */
export function tallTree(): THREE.BufferGeometry {
  const r = random(23);
  return mergeGeometries([limb([0, -0.3, 0], [0, 6.5, 0], 0.27, 0.12, BARK), crown(r, 26, [0, 6, 0], [2.5, 2.5, 2.5], 2.4, 0x30442e, 0x6f8a50), crown(r, 20, [0.3, 9, 0.2], [1.9, 2.1, 1.9], 2.1, 0x384c2e, 0x7f9a5a)]);
}
/** Low bush. The flower colour comes from the instance colour, so white here means "take the tint". */
export function bush(): THREE.BufferGeometry { return crown(random(31), 20, [0, 0.85, 0], [1.9, 0.75, 0.75], 1.25, 0x5a5a5a, 0xffffff); }

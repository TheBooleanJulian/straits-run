import * as THREE from 'three';

/**
 * Whether surfaces are drawn with physically based lighting: roughness, reflections of the sky and fine relief. On for High and Ultra
 * graphics, set once at the start (before any material is made), because switching it means building every shader again.
 */
export const RICH = { on: false };

/** A matt surface: physically based in rich lighting, plain and cheap otherwise. */
export function matt(o: THREE.MeshLambertMaterialParameters, roughness = 0.85, metalness = 0): THREE.MeshLambertMaterial | THREE.MeshStandardMaterial {
  return RICH.on ? new THREE.MeshStandardMaterial({ ...o as THREE.MeshStandardMaterialParameters, roughness, metalness }) : new THREE.MeshLambertMaterial(o);
}

/**
 * Shader pieces for a rich surface. In the colour step a material sets rRough (0 mirror, 1 chalk), rMetal, and rBump (a height in metres,
 * whose slope tilts the surface) or rTilt (a tilt given outright); these feed them to three's lighting.
 */
export const RICH_PARS = `
float rRough = 0.85, rMetal = 0.0, rBump = 0.0; vec2 rTilt = vec2(0.0);
vec3 relief(vec3 n, vec3 p, float h) { vec3 dx = dFdx(p), dy = dFdy(p), r1 = cross(dy, n), r2 = cross(n, dx); float det = dot(dx, r1); vec3 g = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2); return normalize(abs(det) * n - g); }`;
export function richer(fragment: string): string {
  if (!RICH.on) return fragment;
  return fragment.replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(rRough, 0.04, 1.0);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = rMetal;')
    .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = relief(normal, -vViewPosition, rBump); normal = normalize(normal + vec3(rTilt, 0.0));');
}

/** Haze that starts faintly close by and thickens with distance, instead of a clear view that ends in a wall of fog. For every material. */
export function softFog() {
  THREE.ShaderChunk.fog_fragment = `#ifdef USE_FOG
  float fogFactor = 1.0 - (1.0 - smoothstep(fogNear, fogFar, vFogDepth)) * (1.0 - 0.42 * (1.0 - exp(-1.6 * vFogDepth / fogFar)));
  gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, fogFactor);
#endif`;
}

import * as THREE from 'three';

/**
 * Whether surfaces are drawn with physically based lighting: roughness, reflections of the sky and fine relief. On for High and Ultra
 * graphics, set once at the start (before any material is made), because switching it means building every shader again.
 */
export const RICH = { on: false };

/** How much snow lies on everything, 0 to 1. */
export const SNOW = { value: 0 };
/**
 * Lets snow lie on a material, on whatever faces up. from: how level a face must be to hold it (1: flat). moving: something that drives about, so the snow has no pattern tied to the ground.
 * A shader that wants to stay clear in places sets `bare` (0 to 1) in its colour step. Other changes to the shader can be made before or after.
 */
export function snowy<T extends THREE.Material>(m: T, from = 0.35, moving = false): T {
  type Hook = THREE.Material['onBeforeCompile']; const wrap = (f: Hook): Hook => { const g: Hook = (sh, r) => { f.call(m, sh, r); if (sh.uniforms.snow) return; sh.uniforms.snow = SNOW;
    const lie = `if (snow > 0.0 && bare < 1.0) { ${moving ? 'float drift = 0.5;' : 'vec3 land = cameraPosition - vViewPosition * mat3(viewMatrix); float drift = 0.5 + 0.25 * sin(land.x * 1.7 + 2.0 * sin(land.z * 0.9)) + 0.25 * sin(land.z * 2.1 + 2.0 * sin(land.x * 0.7));'}
  float held = snow * (1.0 - bare) * smoothstep(${from.toFixed(2)}, ${Math.min(1, from + 0.28).toFixed(2)}, dot(normal, (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz) + (drift - 0.5) * 0.3); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.70, 0.75, 0.83) * (0.94 + 0.1 * drift), held);`;
    sh.fragmentShader = `uniform float snow; float bare = 0.0;\n${sh.fragmentShader}`.replace('#include <lights_lambert_fragment>', `${lie} }\n#include <lights_lambert_fragment>`).replace('#include <lights_physical_fragment>', `${lie} roughnessFactor = mix(roughnessFactor, 0.86, held); metalnessFactor *= 1.0 - held; }\n#include <lights_physical_fragment>`); }; g.toString = () => `${f}|snow ${from} ${moving}`; return g; };
  let hook = wrap(m.onBeforeCompile); Object.defineProperty(m, 'onBeforeCompile', { get: () => hook, set: (f: Hook) => { hook = wrap(f); }, configurable: true }); return m;
}
/** A matt surface: physically based in rich lighting, plain and cheap otherwise. */
export function matt(o: THREE.MeshLambertMaterialParameters, roughness = 0.85, metalness = 0): THREE.MeshLambertMaterial | THREE.MeshStandardMaterial { return snowy(indoors(o, roughness, metalness)); }
/** The same for what stands under a roof, where no snow falls. */
export function indoors(o: THREE.MeshLambertMaterialParameters, roughness = 0.85, metalness = 0): THREE.MeshLambertMaterial | THREE.MeshStandardMaterial {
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

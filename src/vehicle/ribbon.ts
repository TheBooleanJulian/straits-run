import * as THREE from 'three';

/** One point of a ribbon: where, how wide (m), how strong (0 to 1) and its colour. */
export interface Knot { x: number; y: number; z: number; wide: number; strong: number; tint: readonly [number, number, number] }
/**
 * Soft glowing bands that always face whoever looks at them, the mirrors included: light trails, flames and electric arcs. A fixed number of
 * bands of a fixed number of points, drawn in one call. cover: how much a band hides what is behind it (0 only adds light).
 */
export class Ribbons {
  readonly mesh: THREE.Mesh; private lines: number; private points: number; private parts: Record<'position' | 'along' | 'shape' | 'tint', THREE.BufferAttribute>;
  constructor(lines: number, points: number, cover: number) {
    this.lines = lines; this.points = points; const n = lines * points * 2, g = new THREE.BufferGeometry(), idx: number[] = [], make = (k: number) => new THREE.BufferAttribute(new Float32Array(n * k), k).setUsage(THREE.DynamicDrawUsage);
    for (let l = 0; l < lines; l++) for (let i = 0; i < points - 1; i++) { const a = (l * points + i) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    this.parts = { position: make(3), along: make(3), /* which edge, width, strength */ shape: make(3), tint: make(3) }; for (const [k, a] of Object.entries(this.parts)) g.setAttribute(k, a); g.setIndex(idx);
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { cover: { value: cover } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation,
      vertexShader: `attribute vec3 along; attribute vec3 shape; attribute vec3 tint; varying vec3 vTint; varying float vEdge; varying float vStrong;
void main() { vec4 v = modelViewMatrix * vec4(position, 1.0); vec3 side = cross(mat3(modelViewMatrix) * along, v.xyz); v.xyz += side / max(length(side), 1e-4) * shape.x * shape.y * 0.5;
  vTint = tint; vEdge = shape.x; vStrong = shape.z * smoothstep(0.5, 2.6, -v.z); gl_Position = projectionMatrix * v; }`,
      fragmentShader: `uniform float cover; varying vec3 vTint; varying float vEdge; varying float vStrong;
void main() { float a = vStrong * pow(max(0.0, 1.0 - vEdge * vEdge), 1.5); gl_FragColor = vec4(vTint, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  gl_FragColor = vec4(gl_FragColor.rgb * a, a * cover); }` }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 3; this.mesh.visible = false;
  }
  /** Lays out one band through these points; it is put away when there are fewer than two. */
  set(line: number, knots: readonly Knot[]) {
    const { position, along, shape, tint } = this.parts, last = knots.length - 1;
    for (let i = 0; i < this.points; i++) { const k = knots[Math.min(i, last)], a = knots[Math.max(0, Math.min(i, last) - 1)], b = knots[Math.min(last, i + 1)], at = (line * this.points + i) * 2;
      for (const s of [0, 1]) { if (last < 1) { shape.setXYZ(at + s, 0, 0, 0); continue; } position.setXYZ(at + s, k.x, k.y, k.z); along.setXYZ(at + s, b.x - a.x, b.y - a.y, b.z - a.z); shape.setXYZ(at + s, s ? 1 : -1, k.wide, i > last ? 0 : k.strong); tint.setXYZ(at + s, ...k.tint); } }
  }
  /** Sends the bands to the graphics chip. shown: false when there is nothing to see, so nothing is drawn. */
  done(shown: boolean) { this.mesh.visible = shown; if (shown) for (const a of Object.values(this.parts)) a.needsUpdate = true; }
  /** Every band put away. */
  clear() { for (let l = 0; l < this.lines; l++) this.set(l, []); this.done(false); }
}

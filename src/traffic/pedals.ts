// How a cyclist's legs follow the pedals: the same sums for building the rider and for moving it in the shader. Everything is in the plane of the wheels: y up, z back.
import * as THREE from 'three';

/** Length of the crank, turns of the pedals for each turn of the wheel, how far the ankle sits above and behind the pedal, and where the crank's axle is along the bike. */
export const CRANK = 0.13, GEAR = 3 / 8, ANKLE: [number, number] = [0.07, 0.03], AXLE_Z = 0.02;
export const PART = { crank: 1, thigh: 2, shin: 3, foot: 4 } as const;
type YZ = [number, number];
/** Where the ankle is with the pedals turned by `a`. side: 1 the leg that is up at rest, -1 the other. */
export const ankle = (r: number, side: number, a = 0): YZ => [r + ANKLE[0] + side * CRANK * Math.cos(a), AXLE_Z + ANKLE[1] + side * CRANK * Math.sin(a)];
/** Half a leg: just long enough to reach the pedal at its lowest. */
export const shank = (hip: YZ, r: number) => ((Math.hypot(r + ANKLE[0] - hip[0], AXLE_Z + ANKLE[1] - hip[1]) + CRANK) / 2) * 1.015;
/** The knee, ahead of the line from hip to ankle. */
export function knee(hip: YZ, foot: YZ, half: number): YZ { const y = foot[0] - hip[0], z = foot[1] - hip[1], d = Math.hypot(y, z), out = Math.sqrt(Math.max(0, half * half - (d * d) / 4)); return [hip[0] + y / 2 - (z / d) * out, hip[1] + z / 2 + (y / d) * out]; }
/** Marks a piece as part of the pedals or a leg: which part (below 0 for the leg that is down at rest), the height of the crank's axle, and the hip. */
export function onLeg(g: THREE.BufferGeometry, part: number, side: number, axle: number, hip: YZ): THREE.BufferGeometry {
  const n = g.attributes.position.count, limb = new Float32Array(n * 4); for (let i = 0; i < n; i++) limb.set([part * side, axle, ...hip], i * 4); g.setAttribute('limb', new THREE.BufferAttribute(limb, 4)); return g;
}
const f = (v: number) => v.toFixed(4);
/** In the vertex shader: `legFrom` moves to `legTo` and everything round it turns by `legTurn`. Needs `limb` and `spin`. */
export const LEG_PARS = `
vec2 legKnee(vec2 h, vec2 p, float l) { vec2 v = p - h; float d = length(v); vec2 u = v / d; return h + v * 0.5 + vec2(-u.y, u.x) * sqrt(max(0.0, l * l - d * d * 0.25)); }
vec2 legSpin(vec2 a, vec2 b) { a = normalize(a); b = normalize(b); return vec2(dot(a, b), a.x * b.y - a.y * b.x); }
vec2 legRound(vec2 v, vec2 t) { return vec2(v.x * t.x - v.y * t.y, v.x * t.y + v.y * t.x); }`;
export const LEG = `vec2 legTurn = vec2(1.0, 0.0), legFrom = vec2(0.0), legTo = vec2(0.0);
float part = abs(limb.x), legHalf; if (part > 0.5) { float a = spin * ${f(GEAR)}; vec2 t = vec2(cos(a), sin(a)); if (part < 1.5) { legTurn = t; legFrom = legTo = vec2(limb.y, ${f(AXLE_Z)}); } else {
  vec2 c = vec2(limb.y + ${f(ANKLE[0])}, ${f(AXLE_Z + ANKLE[1])}), hip = limb.zw, down = vec2(sign(limb.x) * ${f(CRANK)}, 0.0), p0 = c + down, p1 = c + down.x * t; legHalf = (distance(hip, c) + ${f(CRANK)}) * 0.5075; vec2 k0 = legKnee(hip, p0, legHalf), k1 = legKnee(hip, p1, legHalf);
  if (part < 2.5) { legTurn = legSpin(k0 - hip, k1 - hip); legFrom = legTo = hip; } else if (part < 3.5) { legTurn = legSpin(p0 - k0, p1 - k1); legFrom = k0; legTo = k1; } else { legFrom = p0; legTo = p1; } } }`;

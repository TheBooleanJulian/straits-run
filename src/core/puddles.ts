// Where water stands on the road, worked out twice from the same sums: in the shaders that draw it, and here for the wheels that go through it. The noise is made from whole
// numbers small enough to be exact on every graphics chip, so a puddle is always where it looks to be.
export const PUDDLES = `
float lattice(vec2 i) { i = mod(i, 289.0); float a = mod((i.x * 34.0 + 10.0) * i.x, 289.0); a = mod(a + i.y, 289.0); return mod((a * 34.0 + 10.0) * a, 289.0) / 288.0; }
float swell(vec2 p) { vec2 i = floor(p), f = p - i; f = f * f * (3.0 - 2.0 * f); return mix(mix(lattice(i), lattice(i + vec2(1.0, 0.0)), f.x), mix(lattice(i + vec2(0.0, 1.0)), lattice(i + vec2(1.0, 1.0)), f.x), f.y); }
float puddle(vec2 p, float soaked) { float e = mix(0.86, 0.735, smoothstep(0.5, 1.0, soaked)); return smoothstep(0.4, 0.6, soaked) * smoothstep(e, e + 0.07, swell(p / 11.0) * 0.6 + swell(p / 4.3 + 31.0) * 0.4); }
`;
const mod = (a: number, b: number) => a - b * Math.floor(a / b), step = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const lattice = (x: number, y: number) => { x = mod(x, 289); y = mod(y, 289); let a = mod((x * 34 + 10) * x, 289); a = mod(a + y, 289); return mod((a * 34 + 10) * a, 289) / 288; };
const swell = (x: number, y: number) => { const i = Math.floor(x), j = Math.floor(y), u = step(0, 1, x - i), v = step(0, 1, y - j), a = lattice(i, j), b = lattice(i + 1, j), c = lattice(i, j + 1), d = lattice(i + 1, j + 1); return (a + (b - a) * u) * (1 - v) + (c + (d - c) * u) * v; };
/** How deep the water is at a place on the map: 0 none to 1, a hand deep. soaked: how wet the road is, 0 to 1. */
export function puddle(x: number, z: number, soaked: number): number { if (soaked <= 0.4) return 0; const e = 0.86 - 0.125 * step(0.5, 1, soaked); return step(0.4, 0.6, soaked) * step(e, e + 0.07, swell(x / 11, z / 11) * 0.6 + swell(x / 4.3 + 31, z / 4.3 + 31) * 0.4); }

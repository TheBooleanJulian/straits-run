/** The lie of the land: how far the ground is raised at a place. Every road is made as if the ground were level, then raised by this, so bridges keep their
 * headroom and roads that meet still meet. */
export interface Land { at(x: number, z: number): number }
export const FLAT: Land = { at: () => 0 };
/** Height of the grass on level ground; roads lie at 1.2. */
export const GRASS = 1.08;
/** Ground heights on a grid, in centimetres, smoothed: see game/mapfile.ts. Flat beyond the edge. */
export function landOf(t: { x: number; z: number; step: number; nx: number; nz: number; v: Int16Array }): Land {
  const { x: x0, z: z0, step, nx, nz, v } = t;
  return { at(x, z) {
    const u = Math.max(1, Math.min(nx - 3.001, (x - x0) / step)), w = Math.max(1, Math.min(nz - 3.001, (z - z0) / step)), i = Math.floor(u), j = Math.floor(w), a = u - i, b = w - j, a2 = a * a, a3 = a2 * a, b2 = b * b, b3 = b2 * b;
    const p0 = 1 - 3 * a + 3 * a2 - a3, p1 = 3 * a3 - 6 * a2 + 4, p2 = -3 * a3 + 3 * a2 + 3 * a + 1, o = (j - 1) * nx + i - 1, row = (k: number) => p0 * v[k] + p1 * v[k + 1] + p2 * v[k + 2] + a3 * v[k + 3];
    return ((1 - 3 * b + 3 * b2 - b3) * row(o) + (3 * b3 - 6 * b2 + 4) * row(o + nx) + (-3 * b3 + 3 * b2 + 3 * b + 1) * row(o + 2 * nx) + b3 * row(o + 3 * nx)) / 3600;
  } };
}

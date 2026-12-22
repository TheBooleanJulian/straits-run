import type { XZ } from './line.ts';
import { clamp, lerp } from './line.ts';

export const LAMP_EVERY = 10;
/** Metres between joints in the road surface: drawn by the shader and heard by the player. */
export const JOINT = 38;
export const LANE = 3.6;
export const SHOULDER = 3.0; // left, wide
export const MARGIN = 0.8;   // right, next to the median

/** One drivable ribbon in its direction of travel: a carriageway, ramp or turnaround. */
export interface Strip {
  id: string;
  road: string;
  kind: 'carriageway' | 'ramp' | 'turnaround';
  lanes: number;
  n: number;
  x: Float64Array; y: Float64Array; z: Float64Array;
  /** Unit direction of travel in plan. Right of travel is (-tz, tx). */
  tx: Float64Array; tz: Float64Array;
  /** Distance along the strip and half width at each sample. */
  s: Float64Array; half: Float64Array;
  /** Samples [from, to) inside a tunnel. */
  tunnel?: [number, number];
  /** Street lamps every LAMP_EVERY samples. side: 1 = in the median on the right, -1 = left edge. flip counts from the far end. */
  lamps?: { side: 1 | -1; flip: boolean };
}

export interface Sample { x: number; y: number; z: number; half: number }

export function widthFor(lanes: number): number { return SHOULDER + lanes * LANE + MARGIN; }

export function makeStrip(id: string, road: string, kind: Strip['kind'], lanes: number, pts: Sample[]): Strip {
  const n = pts.length;
  const make = () => new Float64Array(n);
  const st: Strip = { id, road, kind, lanes, n, x: make(), y: make(), z: make(), tx: make(), tz: make(), s: make(), half: make() };
  pts.forEach((p, i) => { st.x[i] = p.x; st.y[i] = p.y; st.z[i] = p.z; st.half[i] = p.half; });
  for (let i = 0; i < n; i++) {
    const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1);
    const dx = st.x[b] - st.x[a], dz = st.z[b] - st.z[a], d = Math.hypot(dx, dz) || 1;
    st.tx[i] = dx / d; st.tz[i] = dz / d;
    if (i) st.s[i] = st.s[i - 1] + Math.hypot(st.x[i] - st.x[i - 1], st.z[i] - st.z[i - 1]);
  }
  return st;
}

export interface Frame { x: number; y: number; z: number; tx: number; tz: number; half: number }

export function frameAt(st: Strip, s: number): Frame {
  s = clamp(s, 0, st.s[st.n - 1]);
  let lo = 0, hi = st.n - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (st.s[m] <= s) lo = m; else hi = m; }
  const t = (s - st.s[lo]) / (st.s[hi] - st.s[lo] || 1);
  const tx = lerp(st.tx[lo], st.tx[hi], t), tz = lerp(st.tz[lo], st.tz[hi], t), d = Math.hypot(tx, tz) || 1;
  return { x: lerp(st.x[lo], st.x[hi], t), y: lerp(st.y[lo], st.y[hi], t), z: lerp(st.z[lo], st.z[hi], t),
    tx: tx / d, tz: tz / d, half: lerp(st.half[lo], st.half[hi], t) };
}

/** Builds a strip parallel to a centreline. Positive offset is right of the line's direction. */
export function offsetStrip(id: string, road: string, line: XZ[], offset: number, lanes: number, height: number, reverse: boolean): Strip {
  const half = widthFor(lanes) / 2;
  const pts = line.map((p, i): Sample => {
    const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)];
    const dx = b[0] - a[0], dz = b[1] - a[1], d = Math.hypot(dx, dz) || 1;
    return { x: p[0] - (dz / d) * offset, y: height, z: p[1] + (dx / d) * offset, half };
  });
  if (reverse) pts.reverse();
  return makeStrip(id, road, 'carriageway', lanes, pts);
}

export interface Hit { strip: Strip; i: number; s: number; lateral: number; y: number }

/** Grid lookup from a plan position to the strips over or under it. */
export class StripIndex {
  private cells = new Map<string, number[]>();
  private size = 24;
  readonly strips: Strip[];
  constructor(strips: Strip[]) {
    this.strips = strips;
    strips.forEach((st, k) => {
      for (let i = 0; i < st.n - 1; i++) {
        const key = `${Math.floor(st.x[i] / this.size)},${Math.floor(st.z[i] / this.size)}`;
        const cell = this.cells.get(key);
        if (cell) cell.push(k, i); else this.cells.set(key, [k, i]);
      }
    });
  }
  /** The closest point of every strip whose surface (plus margin) covers the position. */
  at(x: number, z: number, margin = 0): Hit[] {
    const best = new Map<Strip, Hit & { d: number }>();
    const cx = Math.floor(x / this.size), cz = Math.floor(z / this.size), reach = 1 + Math.ceil(margin / this.size);
    for (let gx = cx - reach; gx <= cx + reach; gx++) for (let gz = cz - reach; gz <= cz + reach; gz++) {
      const cell = this.cells.get(`${gx},${gz}`);
      if (!cell) continue;
      for (let c = 0; c < cell.length; c += 2) {
        const st = this.strips[cell[c]], i = cell[c + 1];
        const ax = st.x[i], az = st.z[i], bx = st.x[i + 1] - ax, bz = st.z[i + 1] - az;
        const raw = ((x - ax) * bx + (z - az) * bz) / (bx * bx + bz * bz || 1);
        if (raw < -0.05 && i === 0) continue;
        if (raw > 1.05 && i === st.n - 2) continue;
        const t = clamp(raw, 0, 1), px = ax + bx * t, pz = az + bz * t, d = Math.hypot(x - px, z - pz);
        if (d > lerp(st.half[i], st.half[i + 1], t) + margin) continue;
        const old = best.get(st);
        if (old && old.d <= d) continue;
        const side = (x - px) * -st.tz[i] + (z - pz) * st.tx[i];
        best.set(st, { strip: st, i, s: lerp(st.s[i], st.s[i + 1], t), lateral: side < 0 ? -d : d, y: lerp(st.y[i], st.y[i + 1], t), d });
      }
    }
    return [...best.values()];
  }
}

import { clamp, ease, lerp, resample, type XZ } from './line.ts';
import { frameAt, makeStrip, widthFor, type Sample, type Strip } from './strip.ts';

/** Where a ramp meets another strip. "left" peels off or joins at the left edge; "end" carries straight on. */
export type Join = {
  strip: Strip; at: number; how: 'left';
  /** Climb (or descend) by this much while still running beside the road, for a flyover that then crosses it. */
  lift?: number;
} | { strip: Strip; how: 'end' };

export interface RampSpec {
  id: string; road: string; lanes: number; from: Join; to: Join;
  /** Heights part-way along the free curve: [fraction, metres]. The ends take their height from the joined strips. */
  heights?: [number, number][];
  /** How strongly the curve follows each end's direction. */
  pull?: [number, number];
  kind?: Strip['kind'];
  via?: XZ[];
}

const STEP = 4, TAPER = 90, PARALLEL = 40, CLIMB = 220, GAP = 1.5, UNDER = 0.015;
const runLength = (j: Extract<Join, { how: 'left' }>) => TAPER + PARALLEL + (j.lift ? CLIMB : 0);

function sideRun(j: Extract<Join, { how: 'left' }>, half: number, leaving: boolean): Sample[] {
  const len = runLength(j), out: Sample[] = [], n = Math.round(len / STEP);
  for (let k = 0; k <= n; k++) {
    const d = (len * k) / n, f = frameAt(j.strip, leaving ? j.at + d : j.at - d);
    const edge = lerp(half, -half, ease(d / TAPER)); // starts hidden under the lane, slides out beside it
    const up = j.lift ? ease((d - TAPER - PARALLEL) / CLIMB) : 0;
    const off = -f.half + edge - GAP * Math.min(1, up * 4);
    out.push({ x: f.x - f.tz * off, y: f.y - UNDER + up * (j.lift ?? 0), z: f.z + f.tx * off, half });
  }
  return leaving ? out : out.reverse();
}

export function buildRamp(spec: RampSpec): Strip {
  const half = widthFor(spec.lanes) / 2;
  const head = spec.from.how === 'left' ? sideRun(spec.from, half, true) : [];
  const tail = spec.to.how === 'left' ? sideRun(spec.to, half, false) : [];
  const start = spec.from.how === 'left' ? frameAt(spec.from.strip, spec.from.at + runLength(spec.from)) : frameAt(spec.from.strip, Infinity);
  const end = spec.to.how === 'left' ? frameAt(spec.to.strip, spec.to.at - runLength(spec.to)) : frameAt(spec.to.strip, 0);
  const a = head.at(-1) ?? start, b = tail[0] ?? end;
  const ha = spec.from.how === 'left' ? half : start.half, hb = spec.to.how === 'left' ? half : end.half;

  let plan: XZ[] = [];
  const knots: XZ[] = [[a.x, a.z], ...(spec.via ?? []), [b.x, b.z]];
  for (let k = 0; k < knots.length - 1; k++) {
    const p = knots[k], q = knots[k + 1], d = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const dir = (i: number): XZ => {
      if (i === 0) return [start.tx, start.tz];
      if (i === knots.length - 1) return [end.tx, end.tz];
      const u = knots[i - 1], v = knots[i + 1], l = Math.hypot(v[0] - u[0], v[1] - u[1]) || 1;
      return [(v[0] - u[0]) / l, (v[1] - u[1]) / l];
    };
    const t0 = dir(k), t1 = dir(k + 1), m0 = d * (spec.pull?.[0] ?? 1.1), m1 = d * (spec.pull?.[1] ?? 1.1);
    for (let i = k ? 1 : 0; i <= 100; i++) {
      const t = i / 100, t2 = t * t, t3 = t2 * t;
      const h0 = 2 * t3 - 3 * t2 + 1, h1 = t3 - 2 * t2 + t, h2 = 3 * t2 - 2 * t3, h3 = t3 - t2;
      plan.push([h0 * p[0] + h1 * m0 * t0[0] + h2 * q[0] + h3 * m1 * t1[0], h0 * p[1] + h1 * m0 * t0[1] + h2 * q[1] + h3 * m1 * t1[1]]);
    }
  }
  plan = resample(plan, STEP);
  const keys: [number, number][] = [[0, a.y], ...(spec.heights ?? []), [1, b.y]];
  const n = plan.length - 1, len = n * STEP;
  const free = plan.map((p, i): Sample => {
    const t = i / n; let k = 0;
    while (k < keys.length - 2 && t > keys[k + 1][0]) k++;
    const y = lerp(keys[k][1], keys[k + 1][1], ease((t - keys[k][0]) / (keys[k + 1][0] - keys[k][0] || 1)));
    const shrink = Math.min(120, len / 3);
    const h = Math.max(lerp(ha, half, ease((t * len) / shrink)), lerp(hb, half, ease(((1 - t) * len) / shrink)));
    return { x: p[0], y, z: p[1], half: clamp(h, half, Math.max(ha, hb, half)) };
  });
  return makeStrip(spec.id, spec.road, spec.kind ?? 'ramp', spec.lanes, [...head.slice(0, -1), ...free, ...tail.slice(1)]);
}

/** A loop that sends traffic from the end of one carriageway to the start of the other. A game device, not a real road. */
export function buildTurnaround(id: string, road: string, from: Strip, to: Strip): Strip {
  const e = frameAt(from, Infinity), s = frameAt(to, 0);
  const rx = -e.tz, rz = e.tx, gap = (s.x - e.x) * rx + (s.z - e.z) * rz, flare = 24, run = 80, r = gap / 2 + flare;
  const at = (fwd: number, right: number): XZ => [e.x + e.tx * fwd + rx * right, e.z + e.tz * fwd + rz * right];
  const via: XZ[] = [at(run, -flare)];
  for (let k = 1; k <= 3; k++) { const a = (Math.PI * k) / 4; via.push(at(run + Math.sin(a) * r, gap / 2 - Math.cos(a) * r)); }
  via.push(at(run, gap + flare));
  return buildRamp({ id, road, lanes: 2, kind: 'turnaround', from: { strip: from, how: 'end' }, to: { strip: to, how: 'end' }, via, pull: [1, 1] });
}

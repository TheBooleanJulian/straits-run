// Plan-view line helpers. Game space: x = east, y = up, z = south, in metres.
export type XZ = [number, number];

export function lengthOf(line: XZ[]): number {
  let total = 0;
  for (let i = 1; i < line.length; i++) total += Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]);
  return total;
}

/** Points at an even spacing (adjusted slightly so the last point lands on the end). */
export function resample(line: XZ[], spacing: number): XZ[] {
  const total = lengthOf(line), n = Math.max(1, Math.round(total / spacing)), out: XZ[] = [];
  let i = 1, before = 0;
  for (let k = 0; k <= n; k++) {
    const s = (total * k) / n;
    let seg = Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]);
    while (before + seg < s && i < line.length - 1) {
      before += seg; i++;
      seg = Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]);
    }
    const t = seg ? Math.min(1, (s - before) / seg) : 0;
    out.push([line[i - 1][0] + (line[i][0] - line[i - 1][0]) * t, line[i - 1][1] + (line[i][1] - line[i - 1][1]) * t]);
  }
  return out;
}

/** Rounds off the corners of a surveyed polyline. Window is the smoothing radius in samples; ends stay put. */
export function smooth(line: XZ[], window: number, passes = 2): XZ[] {
  let cur = line;
  for (let p = 0; p < passes; p++) {
    cur = cur.map((pt, i) => {
      const w = Math.min(window, i, cur.length - 1 - i);
      if (!w) return pt;
      let x = 0, z = 0, sum = 0;
      for (let k = -w; k <= w; k++) { const g = w + 1 - Math.abs(k); x += cur[i + k][0] * g; z += cur[i + k][1] * g; sum += g; }
      return [x / sum, z / sum];
    });
  }
  return cur;
}

export function clamp(v: number, lo: number, hi: number): number { return v < lo ? lo : v > hi ? hi : v; }
export function lerp(a: number, b: number, t: number): number { return a + (b - a) * t; }
export function ease(t: number): number { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }

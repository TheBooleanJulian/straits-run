import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildNetwork } from '../src/game/network.ts';
import { lengthOf, type XZ } from '../src/roads/line.ts';

const file = JSON.parse(readFileSync(new URL('../data/roads/network.json', import.meta.url), 'utf8'));
const net = buildNetwork(file);

test('smoothed centrelines stay on the LTA line', () => {
  for (const road of file.roads) {
    const src = road.line as XZ[]; let worst = 0;
    for (const [x, z] of net.centre[road.id]) {
      let best = Infinity;
      for (let i = 1; i < src.length; i++) {
        const [ax, az] = src[i - 1], bx = src[i][0] - ax, bz = src[i][1] - az;
        const t = Math.max(0, Math.min(1, ((x - ax) * bx + (z - az) * bz) / (bx * bx + bz * bz || 1)));
        best = Math.min(best, Math.hypot(x - ax - bx * t, z - az - bz * t));
      }
      worst = Math.max(worst, best);
    }
    assert.ok(worst < 2.5, `${road.id} drifts ${worst.toFixed(2)} m`);
    // The last 100 m of the KPE is trimmed on purpose.
    if (road.id === 'TPE') assert.ok(Math.abs(lengthOf(net.centre[road.id]) / road.length - 1) < 0.005, `${road.id} length changed`);
  }
});

test('strips are drivable: no kinks, tight bends, steep slopes or steps', () => {
  for (const st of net.strips) {
    const minRadius = st.kind === 'carriageway' ? 90 : st.kind === 'ramp' ? 45 : 18;
    for (let i = 1; i < st.n; i++) {
      const d = st.s[i] - st.s[i - 1];
      assert.ok(d > 1 && d < 7, `${st.id}@${i} spacing ${d}`);
      const slope = Math.abs(st.y[i] - st.y[i - 1]) / d;
      assert.ok(slope < 0.085, `${st.id}@${i} slope ${slope.toFixed(3)}`);
      const turn = Math.abs(Math.atan2(st.tx[i - 1] * st.tz[i] - st.tz[i - 1] * st.tx[i], st.tx[i - 1] * st.tx[i] + st.tz[i - 1] * st.tz[i]));
      assert.ok(d / (turn || 1e-9) > minRadius, `${st.id}@${i} s=${st.s[i].toFixed(0)}/${st.s[st.n - 1].toFixed(0)} radius ${(d / turn).toFixed(0)}`);
    }
  }
});

test('ramps meet their roads and crossing levels have headroom', () => {
  const bad = new Set<string>();
  for (const st of net.strips) for (let i = 0; i < st.n; i++) for (const side of [-0.9, 0, 0.9]) for (const hit of net.index.at(st.x[i] - st.tz[i] * st.half[i] * side, st.z[i] + st.tx[i] * st.half[i] * side)) {
    if (hit.strip === st) continue;
    const gap = Math.abs(hit.y - st.y[i]);
    if (gap > 0.35 && gap < 5.2) bad.add(`${st.id} over/under ${hit.strip.id} near s=${Math.round(st.s[i] / 40) * 40}: ${gap.toFixed(1)} m`);
  }
  assert.deepEqual([...bad], []);
});

test('every strip leads somewhere', () => {
  for (const st of net.strips) {
    const e = st.n - 1, next = net.index.at(st.x[e] + st.tx[e] * 3, st.z[e] + st.tz[e] * 3).filter(h => h.strip !== st && Math.abs(h.y - st.y[e]) < 0.4);
    assert.ok(next.length, `${st.id} is a dead end`);
  }
});

test('traffic keeps left', () => {
  const [eb, wb] = net.strips, i = eb.n >> 1;
  const hit = net.index.at(wb.x[wb.n >> 1], wb.z[wb.n >> 1], 40).find(h => h.strip === eb);
  assert.ok(hit && hit.lateral > 0, 'the opposite carriageway should be on the right');
  assert.ok(eb.tx[i] * wb.tx[i] < 0);
});

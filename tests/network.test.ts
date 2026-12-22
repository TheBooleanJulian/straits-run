import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildNetwork } from '../src/game/network.ts';
import type { XZ } from '../src/roads/line.ts';
import { lanesAt, StripIndex } from '../src/roads/strip.ts';

const read = (name: string) => JSON.parse(readFileSync(new URL(`../data/roads/${name}`, import.meta.url), 'utf8'));
const file = read('osm.json'), lta = read('network.json');
const net = buildNetwork(file);

test('the carriageways run either side of LTA\'s centreline', () => {
  for (const [id, road, reverse] of [['TPE-E', 'TPE', false], ['TPE-W', 'TPE', true], ['KPE-S', 'KPE', false], ['KPE-N', 'KPE', true]] as [string, string, boolean][]) {
    const st = net.strips.find(s => s.id === id)!, src = lta.roads.find((r: { id: string }) => r.id === road).line as XZ[], left: number[] = [];
    for (let k = 0; k < st.n; k += 5) {
      let best = Infinity, side = 0;
      for (let i = 1; i < src.length; i++) {
        const [ax, az] = src[i - 1], bx = src[i][0] - ax, bz = src[i][1] - az, raw = ((st.x[k] - ax) * bx + (st.z[k] - az) * bz) / (bx * bx + bz * bz || 1);
        if ((i === 1 && raw < 0) || (i === src.length - 1 && raw > 1)) continue; // LTA's KPE line is shorter than ours
        const t = Math.max(0, Math.min(1, raw)), dx = st.x[k] - ax - bx * t, dz = st.z[k] - az - bz * t, d = Math.hypot(dx, dz);
        if (d < best) { best = d; side = Math.sign(bz * dx - bx * dz) * (reverse ? -1 : 1); }
      }
      if (best < 60) left.push(best * side);
    }
    left.sort((a, b) => a - b); const at = (q: number) => left[Math.floor((left.length - 1) * q)];
    assert.ok(left.length > 100, `${id}: only ${left.length} points to compare`);
    assert.ok(at(0.05) > 0 && at(0.5) > 5 && at(0.5) < 16 && at(0.95) < 28, `${id}: ${[0.05, 0.5, 0.95].map(q => at(q).toFixed(1))} m left of the LTA line`);
  }
});

test('lanes match the map', () => {
  for (const m of file.mains) { const st = net.strips.find(s => s.id === m.id)!; let same = 0, all = 0; const one = new StripIndex([st]);
    for (let i = 1; i < m.points.length; i++) { const [ax, az, lanes] = m.points[i - 1], [bx, bz] = m.points[i]; if (Math.hypot(bx - ax, bz - az) < 160) continue;
      const h = one.at((ax + bx) / 2, (az + bz) / 2, 5)[0]; if (!h) continue; all++; if (lanesAt(st, h.s) === lanes) same++; }
    assert.ok(all > 3 && same === all, `${m.id}: ${same} of ${all} long sections`); }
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
    if (hit.strip === st && Math.abs(hit.i - i) < 40) continue; // a loop may cross itself, with headroom
    const gap = Math.abs(hit.y - st.y[i]);
    if (gap > 0.35 && gap < 5.2) bad.add(`${st.id} over/under ${hit.strip.id} near s=${Math.round(st.s[i] / 40) * 40}: ${gap.toFixed(1)} m`);
  }
  assert.deepEqual([...bad], []);
});

test('no road crosses or faces another on the level', () => {
  const bad = new Set<string>();
  for (const st of net.strips) for (let i = 0; i < st.n; i += 2) for (const hit of net.index.at(st.x[i], st.z[i])) {
    if (hit.strip === st || Math.abs(hit.y - st.y[i]) > 0.35) continue;
    if (st.tx[i] * hit.strip.tx[hit.i] + st.tz[i] * hit.strip.tz[hit.i] < 0.8) bad.add(`${st.id} meets ${hit.strip.id} near s=${Math.round(st.s[i] / 40) * 40}`);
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

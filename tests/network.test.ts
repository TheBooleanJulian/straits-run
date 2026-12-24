import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import type { XZ } from '../src/roads/line.ts';
import { lanesAt, StripIndex, type Strip } from '../src/roads/strip.ts';
import { DT, island as real, net, setup, start, strip } from './helpers.ts';

const read = (name: string) => JSON.parse(readFileSync(new URL(`../data/roads/${name}`, import.meta.url), 'utf8'));
const island = read('island.json') as { chains: { parts: { id: string; road: string }[]; points: number[][] }[] }, lta = read('network.json'), [sx, sz] = net.shift;
const roads = net.strips.slice(0, island.chains.length), quiet = (s: Strip) => s.quiet;
/** Roads the mapped levels leave too little length to climb gently. Listed so that a new one is noticed. */
const STEEP = 0.17, steepest: Record<string, number> = { 'in>KPE 5': 0.21, 'in>KPE 13': 0.2, 'KPE>exit 2C': 0.15, 'KPE>exit 2B': 0.14 };

test('all ten expressways and Lornie Highway to Braddell Road are there, both ways', () => {
  const have = new Set(net.strips.flatMap(s => s.parts.map(p => p.id)));
  for (const id of ['PIE-E', 'PIE-W', 'AYE-E', 'AYE-W', 'ECP-E', 'ECP-W', 'CTE-N', 'CTE-S', 'TPE-E', 'TPE-W', 'KPE-N', 'KPE-S', 'SLE-E', 'SLE-W', 'BKE-N', 'BKE-S', 'KJE-E', 'KJE-W', 'MCE-E', 'MCE-W', 'LBR-E', 'LBR-W']) assert.ok(have.has(id), `${id} is missing`);
});

test('the carriageways run either side of LTA\'s centreline', () => {
  for (const [id, road, reverse] of [['TPE-E', 'TPE', false], ['TPE-W', 'TPE', true], ['KPE-S', 'KPE', false], ['KPE-N', 'KPE', true]] as [string, string, boolean][]) {
    const st = strip(id), src = (lta.roads.find((r: { id: string }) => r.id === road).line as XZ[]).map(p => [p[0] - sx, p[1] - sz]), left: number[] = [], a = st.parts.findIndex(p => p.id === id), first = st.parts[a].at, last = st.parts[a + 1]?.at ?? st.n;
    for (let k = first; k < last; k += 5) {
      let best = Infinity, side = 0;
      for (let i = 1; i < src.length; i++) {
        const [ax, az] = src[i - 1], bx = src[i][0] - ax, bz = src[i][1] - az, raw = ((st.x[k] - ax) * bx + (st.z[k] - az) * bz) / (bx * bx + bz * bz || 1);
        if ((i === 1 && raw < 0) || (i === src.length - 1 && raw > 1)) continue; // LTA's KPE line is shorter than ours
        const t = Math.max(0, Math.min(1, raw)), dx = st.x[k] - ax - bx * t, dz = st.z[k] - az - bz * t, d = Math.hypot(dx, dz);
        if (d < best) { best = d; side = Math.sign(bz * dx - bx * dz) * (reverse ? -1 : 1); }
      }
      if (best < 60) left.push(best * side);
    }
    left.sort((p, q) => p - q); const at = (q: number) => left[Math.floor((left.length - 1) * q)];
    assert.ok(left.length > 100, `${id}: only ${left.length} points to compare`);
    assert.ok(at(0.05) > -2 && at(0.5) > 5 && at(0.5) < 16 && at(0.95) < 28, `${id}: ${[0.05, 0.5, 0.95].map(q => at(q).toFixed(1))} m left of the LTA line`);
  }
});

test('lanes match the map on expressways and slip roads', () => {
  let same = 0, all = 0; const wrong: string[] = [];
  island.chains.forEach((c, k) => { const st = roads[k], one = new StripIndex([st]);
    for (let i = 1; i < c.points.length; i++) { const [ax, az, lanes] = c.points[i - 1], [bx, bz] = c.points[i]; if (Math.hypot(bx - ax, bz - az) < 160) continue;
      const h = one.at((ax + bx) / 2 - sx, (az + bz) / 2 - sz, 5)[0]; if (!h) continue; all++; if (lanesAt(st, h.s) === lanes) same++; else wrong.push(`${st.id}@${h.s.toFixed(0)}: ${lanesAt(st, h.s)} not ${lanes}`); } });
  assert.ok(all > 400 && wrong.length === 0, `${same} of ${all} long sections; ${wrong.slice(0, 12).join(', ')}`);
});

test('no road has lost part of its length, such as a loop', () => {
  // BKE>slip stops early on purpose; the others end inside the road they meet.
  const known = new Set(['in>ECP 11', 'BKE>slip', 'in>slip 70', 'BKE>exit 10B' /* right under the flyover it came down from */]), bad: string[] = [];
  island.chains.forEach((c, k) => { let l = 0; for (let i = 1; i < c.points.length; i++) l += Math.hypot(c.points[i][0] - c.points[i - 1][0], c.points[i][1] - c.points[i - 1][1]); const st = roads[k], g = st.s[st.n - 1]; if (g < l * 0.98 - 30 && !known.has(st.id)) bad.push(`${st.id}: ${g.toFixed(0)} of ${l.toFixed(0)} m`); });
  assert.deepEqual(bad, []);
});

test('roads are drivable: no kinks, tight bends, steep slopes or steps', () => {
  const bad = new Map<string, string>();
  for (const st of net.strips) {
    const minRadius = st.kind === 'carriageway' ? 45 /* several expressways end in a real one-lane loop */ : st.junction ? 6 /* a U-turn across a street, taken slowly */ : st.kind === 'ramp' ? 10 : 17; let tightest = Infinity;
    for (let i = 1; i < st.n; i++) {
      const d = st.s[i] - st.s[i - 1], slope = Math.abs(st.y[i] - st.y[i - 1]) / d, turn = Math.abs(Math.atan2(st.tx[i - 1] * st.tz[i] - st.tz[i - 1] * st.tx[i], st.tx[i - 1] * st.tx[i] + st.tz[i - 1] * st.tz[i])), here = `s=${st.s[i].toFixed(0)}/${st.s[st.n - 1].toFixed(0)}`;
      if (d < 1 || d > 7) bad.set(`${st.id} spacing`, `${d.toFixed(1)} ${here}`);
      if (slope > (st.kind === 'carriageway' ? 0.1 /* 7% of its own, and the lie of the land */ : steepest[st.id] ?? STEEP)) bad.set(`${st.id} slope`, `${slope.toFixed(3)} ${here}`);
      if (i < st.n - 6 && d / (turn || 1e-9) < Math.min(minRadius, tightest)) { tightest = d / turn; bad.set(`${st.id} radius`, `${tightest.toFixed(0)} ${here}`); }
    }
  }
  assert.deepEqual([...bad].map(q => q.join(' ')), []);
});

test('slip roads meet their roads and crossing levels have headroom', () => {
  const bad = new Map<string, number>();
  for (const st of net.strips) for (let i = 0; i < st.n - 2; i++) for (const side of [-0.9, 0, 0.9]) for (const hit of net.index.at(st.x[i] - st.tz[i] * st.half[i] * side, st.z[i] + st.tx[i] * st.half[i] * side)) {
    if (hit.strip === st && Math.abs(hit.i - i) < 40) continue; // a loop may cross itself, with headroom
    const gap = hit.y - st.y[i]; if (gap > 0.7 && gap < 3) bad.set(`${hit.strip.id} over ${st.id}`, gap); // a car needs 1.5 m, a lorry about 3.5
  }
  assert.deepEqual([...bad].map(([k, v]) => `${k} ${v.toFixed(1)}`), []);
});

test('no main road meets another on the level, and none faces oncoming traffic', () => {
  const bad = new Set<string>();
  for (const st of net.strips) if (st.kind === 'carriageway') for (let i = 0; i < st.n; i += 2) for (const hit of net.index.at(st.x[i], st.z[i])) {
    if (hit.strip === st || quiet(hit.strip) || Math.abs(hit.y - st.y[i]) > 0.35) continue;
    if (st.tx[i] * hit.strip.tx[hit.i] + st.tz[i] * hit.strip.tz[hit.i] < 0.8) bad.add(`${st.id} meets ${hit.strip.id} near s=${Math.round(st.s[i] / 40) * 40}`);
  }
  assert.deepEqual([...bad], []);
});

test('every road leads onto another, onto a street, or ends at a closed barrier', () => {
  const bad: string[] = [], { all } = real();
  for (const st of net.strips) { const e = st.n - 1; if (!st.shut[1] && ![1, 3, 5].some(d => all.at(st.x[e] + st.tx[e] * d, st.z[e] + st.tz[e] * d, 1).some(h => h.strip !== st && Math.abs(h.y - st.y[e]) < 0.8))) bad.push(st.id); }
  assert.deepEqual(bad, []);
});

test('closed exits stop a car at full speed', () => {
  const ends = net.strips.filter(s => s.shut[1] && s.s[s.n - 1] > 260), failed: string[] = [];
  for (let k = 0; k < ends.length; k++) { const st = ends[k], at = setup(), { world, car } = at; start(at, st, st.s[st.n - 1] - 90, 50);
    for (let i = 0; i < 480; i++) { car.update(DT, { steer: 0, throttle: 1, brake: 0, handbrake: false }); world.step(); }
    const p = car.body.translation(); if (!net.index.at(p.x, p.z, 1).some(h => p.y > h.y - 0.4 && p.y < h.y + 2.5)) failed.push(`${st.id}: y=${p.y.toFixed(1)}`); world.free(); }
  assert.deepEqual(failed, []);
});

test('traffic keeps left', () => {
  for (const r of ['TPE', 'PIE', 'AYE', 'CTE', 'BKE']) { const [p, q] = r === 'CTE' || r === 'BKE' ? ['N', 'S'] : ['E', 'W'], a = strip(`${r}-${p}`), b = strip(`${r}-${q}`), first = b.parts.find(x => x.id === `${r}-${q}`)!.at, last = b.parts.find(x => x.at > first)?.at ?? b.n; let right = 0, all = 0;
    for (let i = first; i < last; i += 20) for (const h of net.index.at(b.x[i], b.z[i], 45)) if (h.strip === a && h.strip.tx[h.i] * b.tx[i] + h.strip.tz[h.i] * b.tz[i] < -0.8) { all++; if (h.lateral > 0) right++; }
    assert.ok(all > 5 && right / all > 0.97, `${r}: the opposite carriageway is on the right at ${right} of ${all} places`); }
});

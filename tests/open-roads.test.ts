import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FLAG } from '@thebooleanjulian/world/game/netfile.ts';
import { net } from './helpers.ts';

// Roads were only ever driven one at a time, which let a barrier of one road stand across another.
test('no barrier stands in the lanes of another road', () => {
  const bad = new Map<string, number>();
  for (const st of net.strips) for (let i = 1; i < st.n - 1; i++) for (const side of [-1, 1]) {
    const bit = side < 0 ? FLAG.wallL : FLAG.wallR; if (!(st.flags[i] & bit) || !(st.flags[i - 1] & bit) || !(st.flags[i + 1] & bit)) continue; // where it starts and stops, the barrier is cut to fit
    const o = (st.half[i] + 0.1) * side, x = st.x[i] - st.tz[i] * o, z = st.z[i] + st.tx[i] * o;
    for (const h of net.index.at(x, z, 0)) if (h.strip !== st && Math.abs(h.y - st.y[i]) < 1 && Math.abs(h.lateral) < h.strip.half[h.i] - 1.6) { const k = `${st.id} in ${h.strip.id} at ${x.toFixed(0)}, ${z.toFixed(0)}`.replace(/ at .*/, ''); bad.set(k, (bad.get(k) ?? 0) + 1); }
  }
  assert.deepEqual([...bad].sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} (${v})`), []);
});

test('no street comes back beside itself: the game keeps one place per road', () => {
  const bad: string[] = [];
  for (const st of net.strips) if (st.junction) for (let i = 0; i < st.n; i += 2) for (let j = i + 20; j < st.n; j += 2) if (Math.hypot(st.x[i] - st.x[j], st.z[i] - st.z[j]) < 10) { bad.push(`${st.id} at ${st.s[i].toFixed(0)} and ${st.s[j].toFixed(0)} of ${st.s[st.n - 1].toFixed(0)}`); i = j = st.n; }
  assert.deepEqual(bad, []);
});

test('an exit leads somewhere: most have a way back, and every street is joined at both ends', () => {
  const off = net.exits.filter(e => e.strip.kind === 'carriageway'), shut = off.filter(e => e.closed);
  assert.ok(shut.length / off.length < 0.15, `${shut.length} of ${off.length} exits are closed`);
  assert.deepEqual(net.strips.filter(st => st.junction && (!st.from || !st.to)).map(st => st.id), []);
  for (const st of net.strips) if (st.junction && st.to?.junction) { const e = st.n - 1, d = Math.hypot(st.x[e] - st.to.x[0], st.y[e] - st.to.y[0], st.z[e] - st.to.z[0]); assert.ok(d < 0.3 && st.tx[e] * st.to.tx[0] + st.tz[e] * st.to.tz[0] > 0.9, `${st.id} ends ${d.toFixed(1)} m from ${st.to.id}, or at an angle to it`); }
});

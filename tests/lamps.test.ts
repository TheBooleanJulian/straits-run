import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lampAt } from '../src/game/lamps.ts';
import { net } from './helpers.ts';

test('no street lamp passes through another road', () => {
  const bad = new Map<string, string>(); let lamps = 0;
  for (const st of net.strips) for (let i = 0; i < st.n; i++) { const l = lampAt(net, st, i); if (!l) continue; lamps++;
    // The pole, from its foot to the arm, and the arm out to each head.
    for (const h of net.index.at(l.x, l.z, 0.2)) if (h.y > l.foot + 0.2 && h.y < l.top + 0.4) bad.set(`${st.id} pole through ${h.strip.id}`, `s=${st.s[i].toFixed(0)}`);
    for (const [hx, hz] of l.heads) for (const [x, z] of [[(l.x + hx) / 2, (l.z + hz) / 2], [hx, hz]]) for (const h of net.index.at(x, z, 0.4)) if (h.strip !== st && h.y > l.top - 1.6 && h.y < l.top + 0.6) bad.set(`${st.id} lamp head in ${h.strip.id}`, `s=${st.s[i].toFixed(0)}`); }
  assert.ok(lamps > 10000, `only ${lamps} lamps`); assert.deepEqual([...bad].map(q => q.join(' ')).slice(0, 20), []);
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DT, setup, start, strip } from './helpers.ts';

test('first gear revs right up from a standstill without spinning the car', () => {
  const { world, car } = setup(), st = strip('TPE-E'); start(car, st, 3000); let early = 0, low = Infinity, turned = 0;
  for (let i = 0; i < 120 * 6; i++) { car.update(DT, { steer: 0, throttle: 1, brake: 0, handbrake: false }); world.step(); const t = car.telemetry;
    if (i < 90) early = Math.max(early, t.rpm); else if (t.gear === 1) low = Math.min(low, t.rpm); turned = Math.max(turned, Math.abs(t.lateral)); }
  assert.ok(early > car.spec.redline * 0.88, `only ${early.toFixed(0)} rpm in the first 0.75 s`); assert.ok(low > car.spec.redline * 0.75, `sagged to ${low.toFixed(0)} rpm`); assert.ok(turned < 0.5, `slid ${turned.toFixed(2)} m/s sideways`);
});

test('no barrier is missing between the two directions', async () => {
  const { net, edges } = await import('./helpers.ts');
  for (const st of net.strips.filter(s => s.kind === 'carriageway')) for (let i = 0; i < st.n; i++) if (!edges.get(st)!.right[i]) {
    const d = st.half[i] + 0.4, by = net.index.at(st.x[i] - st.tz[i] * d, st.z[i] + st.tx[i] * d).filter(h => h.strip !== st && Math.abs(h.y - st.y[i]) < 0.35);
    assert.ok(by.some(h => h.strip.tx[h.i] * st.tx[i] + h.strip.tz[h.i] * st.tz[i] > 0), `${st.id} is open to oncoming traffic at s=${st.s[i].toFixed(0)}`);
  }
});

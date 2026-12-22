import { test } from 'node:test';
import assert from 'node:assert/strict';
import { follow } from '../src/vehicle/autopilot.ts';
import { DT, net, onRoad, setup, start } from './helpers.ts';

test('every strip can be driven end to end', t => {
  const { world, car } = setup(); const failed: string[] = [];
  for (const st of net.strips) {
    const v = st.kind === 'carriageway' ? 38 : st.kind === 'ramp' ? 25 : 10; let worst = 0, last = 0;
    start(car, st, 5, v);
    for (let i = 0; i < 120 * 700; i++) {
      const c = follow(car, st, net.index, v); car.update(DT, c); world.step();
      if (c.done) { last = 1; break; }
      worst = Math.max(worst, Math.abs(c.lateral));
      if (i % 12 === 0 && !onRoad(car)) { failed.push(`${st.id} left the road at s=${c.s.toFixed(0)}`); last = 1; break; }
      if (i > 600 && car.telemetry.speed < 1) { failed.push(`${st.id} stuck at s=${c.s.toFixed(0)}`); last = 1; break; }
    }
    if (!last) failed.push(`${st.id} did not finish`);
    t.diagnostic(`${st.id}: worst offset ${worst.toFixed(2)} m`);
    if (worst > 2.5) failed.push(`${st.id} wandered ${worst.toFixed(1)} m`);
  }
  assert.deepEqual(failed, []);
});


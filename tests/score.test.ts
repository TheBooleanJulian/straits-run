import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  addEvent, endCombo, newNitro, newScore, NITRO_GAIN, NITRO_MAX, POINTS, TIERS,
} from '../src/game/score.ts';

const run = (events: Parameters<typeof addEvent>[1][], start = newScore()) => {
  let state = start, boxes = 0;
  for (const e of events) { const r = addEvent(state, e); state = r.state; boxes += r.boxes; }
  return { state, boxes };
};

test('a new score starts empty with an empty nitro meter', () => {
  const s = newScore();
  assert.equal(s.score, 0); assert.equal(s.tier, 0); assert.equal(s.combo, 0); assert.equal(s.topKmh, 0);
  assert.equal(s.nitro.level, 0); assert.equal(s.boxes, 0);
});

test('near misses add points and refill nitro', () => {
  const r = addEvent(newScore(), { kind: 'near-miss' });
  assert.equal(r.state.score, POINTS.nearMiss);
  assert.equal(r.state.nitro.level, NITRO_GAIN.nearMiss);
  assert.equal(r.boxes, 0);
});

test('slipstream pays per second and ignores non-positive time', () => {
  const r = addEvent(newScore(), { kind: 'slipstream', seconds: 4 });
  assert.equal(r.state.score, 4 * POINTS.slipstreamPerSecond);
  assert.equal(r.state.nitro.level, 4 * NITRO_GAIN.slipstreamPerSecond);
  assert.equal(addEvent(newScore(), { kind: 'slipstream', seconds: 0 }).state.score, 0);
  assert.equal(addEvent(newScore(), { kind: 'slipstream', seconds: -3 }).state.score, 0);
  assert.equal(addEvent(newScore(), { kind: 'slipstream', seconds: NaN }).state.score, 0);
});

test('max speed only pays for speed above the previous best', () => {
  const a = addEvent(newScore(), { kind: 'max-speed', kmh: 100 });
  assert.equal(a.state.score, 100 * POINTS.maxSpeedPerKmh); assert.equal(a.state.topKmh, 100);
  const b = addEvent(a.state, { kind: 'max-speed', kmh: 80 });
  assert.equal(b.state.score, a.state.score); assert.equal(b.state.topKmh, 100);
  const c = addEvent(a.state, { kind: 'max-speed', kmh: 120 });
  assert.equal(c.state.score, 120 * POINTS.maxSpeedPerKmh);
  assert.equal(c.state.nitro.level, 120 * NITRO_GAIN.maxSpeedPerKmh);
});

test('a clean race finish scores; an unclean one does not', () => {
  const clean = addEvent(newScore(), { kind: 'race-finish', clean: true });
  assert.equal(clean.state.score, POINTS.cleanRaceFinish);
  assert.equal(clean.state.nitro.level, NITRO_GAIN.cleanRaceFinish);
  assert.equal(clean.state.tier, 1); assert.equal(clean.boxes, 1);
  const dirty = addEvent(newScore(), { kind: 'race-finish', clean: false });
  assert.equal(dirty.state.score, 0); assert.equal(dirty.boxes, 0);
});

test('drift points wait in the combo and bank only on a clean end', () => {
  const a = addEvent(newScore(), { kind: 'drift', points: 120 });
  assert.equal(a.state.score, 0); assert.equal(a.state.combo, 120); assert.equal(a.state.nitro.level, 0);
  const b = endCombo(a.state, 'clean');
  assert.equal(b.state.score, 120); assert.equal(b.state.combo, 0);
  assert.equal(b.state.nitro.level, 120 * NITRO_GAIN.driftPerPoint);
  // A second clean end has nothing left to bank.
  const c = endCombo(b.state, 'clean');
  assert.equal(c.state.score, 120); assert.equal(c.boxes, 0);
});

test('a combo is lost on crash, stop or wall', () => {
  for (const reason of ['crash', 'stop', 'wall'] as const) {
    const a = addEvent(newScore(), { kind: 'drift', points: 200 });
    const b = endCombo(a.state, reason);
    assert.equal(b.state.score, 0, reason); assert.equal(b.state.combo, 0, reason);
    assert.equal(b.state.nitro.level, 0, reason); assert.equal(b.boxes, 0, reason);
  }
});

test('drift events accumulate into one combo', () => {
  let s = newScore();
  s = addEvent(s, { kind: 'drift', points: 50 }).state;
  s = addEvent(s, { kind: 'drift', points: 70 }).state;
  assert.equal(s.combo, 120);
  assert.equal(endCombo(s, 'clean').state.score, 120);
});

test('tiers are reached exactly at their thresholds', () => {
  for (const t of TIERS) {
    assert.equal(t.at % POINTS.nearMiss, 0, `tier ${t.tier} threshold is a multiple of the near-miss award`);
    const steps = t.at / POINTS.nearMiss;
    const below = run(Array(steps - 1).fill({ kind: 'near-miss' }));
    assert.equal(below.state.score, t.at - POINTS.nearMiss);
    assert.equal(below.state.tier, t.tier - 1, `one step below tier ${t.tier}`);
    const at = addEvent(below.state, { kind: 'near-miss' });
    assert.equal(at.state.score, t.at);
    assert.equal(at.state.tier, t.tier, `exactly at tier ${t.tier}`);
    assert.equal(at.boxes, t.boxes, `boxes for tier ${t.tier}`);
    assert.equal(at.state.boxes, TIERS.slice(0, t.tier).reduce((n, x) => n + x.boxes, 0));
  }
});

test('tier table has ascending thresholds and more boxes for higher tiers', () => {
  assert.ok(TIERS.length > 0);
  for (let i = 0; i < TIERS.length; i++) {
    assert.equal(TIERS[i].tier, i + 1);
    assert.ok(TIERS[i].boxes > 0);
    if (i > 0) {
      assert.ok(TIERS[i].at > TIERS[i - 1].at);
      assert.ok(TIERS[i].boxes > TIERS[i - 1].boxes);
    }
  }
});

test('boxes are granted once per tier crossed, not repeatedly', () => {
  const first = addEvent(newScore(), { kind: 'race-finish', clean: true });
  assert.equal(first.state.tier, 1); assert.equal(first.boxes, 1);
  // More score within tier 1 grants nothing.
  const still = addEvent(first.state, { kind: 'near-miss' });
  assert.equal(still.state.tier, 1); assert.equal(still.boxes, 0); assert.equal(still.state.boxes, 1);
  // Crossing tier 2 grants its boxes once.
  const bank = endCombo(addEvent(still.state, { kind: 'drift', points: 1_000 }).state, 'clean');
  assert.equal(bank.state.score, 1_550); assert.equal(bank.state.tier, 2);
  assert.equal(bank.boxes, TIERS[1].boxes); assert.equal(bank.state.boxes, 1 + TIERS[1].boxes);
  const again = addEvent(bank.state, { kind: 'near-miss' });
  assert.equal(again.boxes, 0); assert.equal(again.state.tier, 2);
});

test('one event crossing several tiers grants the boxes for each new tier', () => {
  const a = addEvent(newScore(), { kind: 'race-finish', clean: true }); // 500, tier 1
  const drift = addEvent(a.state, { kind: 'drift', points: 2_500 }).state; // banks to 3,000
  const b = endCombo(drift, 'clean');
  assert.equal(b.state.score, 3_000); assert.equal(b.state.tier, 3);
  assert.equal(b.boxes, TIERS[1].boxes + TIERS[2].boxes);
  assert.equal(b.state.boxes, TIERS[0].boxes + TIERS[1].boxes + TIERS[2].boxes);
});

test('a combo bank that crosses a tier earns boxes', () => {
  const a = addEvent(newScore(), { kind: 'drift', points: 600 });
  assert.equal(a.boxes, 0); assert.equal(a.state.tier, 0);
  const b = endCombo(a.state, 'clean');
  assert.equal(b.state.tier, 1); assert.equal(b.boxes, TIERS[0].boxes);
});

test('events do not mutate the previous state', () => {
  const s0 = newScore();
  const s1 = addEvent(s0, { kind: 'near-miss' }).state;
  const s2 = addEvent(s1, { kind: 'drift', points: 100 }).state;
  assert.equal(s0.score, 0); assert.equal(s0.nitro.level, 0);
  assert.equal(s1.score, POINTS.nearMiss); assert.equal(s1.combo, 0); assert.equal(s1.nitro.level, NITRO_GAIN.nearMiss);
  assert.equal(s2.score, POINTS.nearMiss); assert.equal(s2.combo, 100);
});

test('nitro is capped at 100', () => {
  assert.equal(NITRO_MAX, 100);
  assert.equal(newNitro().level, 0);
  assert.equal(newNitro(50).add(80).level, 100);
  assert.equal(newNitro(90).add(1_000).level, 100);
  assert.equal(newNitro(50).add(-20).level, 50);
  assert.equal(newNitro(50).add(NaN).level, 50);
  assert.equal(newNitro(500).level, 100);
  assert.equal(newNitro(-20).level, 0);
  const full = addEvent(newScore(), { kind: 'race-finish', clean: true });
  assert.equal(addEvent(full.state, { kind: 'race-finish', clean: true }).state.nitro.level, 100);
});

test('nitro spend succeeds only when there is enough', () => {
  const m = newNitro(40);
  const ok = m.spend(15);
  assert.equal(ok.ok, true); assert.equal(ok.meter.level, 25);
  const short = ok.meter.spend(30);
  assert.equal(short.ok, false); assert.equal(short.meter.level, 25);
  const exact = ok.meter.spend(25);
  assert.equal(exact.ok, true); assert.equal(exact.meter.level, 0);
  assert.equal(newNitro(10).spend(-5).ok, false);
  assert.equal(newNitro(10).spend(NaN).ok, false);
  assert.equal(m.level, 40);
});

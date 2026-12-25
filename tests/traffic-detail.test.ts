import { test } from 'node:test';
import assert from 'node:assert/strict';
import { build, type G } from '@thebooleanjulian/world/traffic/bodies.ts';
import { DESIGNS } from '@thebooleanjulian/world/traffic/designs.ts';
import { QUALITY } from '@thebooleanjulian/world/core/quality.ts';

const tris = (g?: G) => (g ? (g.index ? g.index.count : g.attributes.position.count) / 3 : 0);
const count = (s: ReturnType<typeof build>) => tris(s.paint) + tris(s.trim) + tris(s.tail) + tris(s.head) + tris(s.plate);

test('every traffic model has a close-up version with more detail, kept within a budget', () => {
  for (const d of DESIGNS) {
    const far = build(d.body), near = build(d.body, true);
    assert.ok(count(near) > count(far), `${d.id}: close-up has no more detail than far away`);
    assert.ok(count(near) < (d.group === 'bus' || d.group === 'lorry' ? 30000 : 16000), `${d.id}: close-up has ${count(near)} triangles`);
    for (const g of [near.paint, near.trim, near.tail, near.head]) assert.ok([...(g.attributes.position.array as Float32Array)].every(Number.isFinite), `${d.id}: a point is not a number`);
  }
});

test('close-up cars, lorries, buses and motorcycles carry number plates that read from the plate sheet', () => {
  for (const d of DESIGNS) {
    const s = build(d.body, true), plated = d.body.type !== 'rider' || !['bicycle', 'pmd'].includes(d.body.style);
    const hasPlate = d.body.type === 'car' ? d.body.front.concat(d.body.rear).some(p => p.c === 'plate') : plated;
    if (!hasPlate) continue;
    assert.ok(s.plate, `${d.id}: no plate`);
    assert.ok(s.plate!.attributes.uv, `${d.id}: plate has no texture coordinates`);
  }
});

test('the far-away version stays as light as before, and phones on low draw no close-ups', () => {
  for (const d of DESIGNS) assert.ok(count(build(d.body)) < (d.group === 'bus' || d.group === 'lorry' ? 5800 : 3500), `${d.id}: far-away version grew`);
  assert.equal(QUALITY.low.close, 0);
  assert.ok(QUALITY.medium.close <= QUALITY.high.close && QUALITY.high.close <= QUALITY.ultra.close);
});

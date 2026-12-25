import assert from 'node:assert/strict';
import { test } from 'node:test';
// @ts-expect-error a plain script without types
import { barEnd } from '../tools/crop.mjs';
/** A made-up window: tabs, then a bar with names on it, down to `bar`, then the page. */
const shot = (bar: number, page: (x: number, y: number) => number, on: number) => { const w = 300, h = 400, b = new Uint8Array(w * h * 3); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const v = y < bar ? (y < 24 ? 20 : y > bar - 28 && y < bar - 8 && x % 20 < 5 ? 230 : on) : page(x, y); b.fill(v, (y * w + x) * 3, (y * w + x) * 3 + 3); } return [b, w, h] as const; };
test('cuts the whole browser bar off, over a bright page and a dark one, and says when there is none', () => {
  for (const bar of [90, 72]) for (const [on, page] of [[58, (x: number, y: number) => 150 + ((x + y) % 60)], [58, (x: number) => x % 9], [240, (x: number, y: number) => 30 + ((x * y) % 50)]] as const) { const y = barEnd(...shot(bar, page, on)); assert.ok(y !== null && y >= bar && y <= bar + 6, `${bar}: ${y}`); }
  assert.equal(barEnd(...shot(0, (x, y) => (x * 7 + y * 3) % 200, 58)), null);
});

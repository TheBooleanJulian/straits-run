import assert from 'node:assert/strict';
import { test } from 'node:test';
import { island, net } from './helpers.ts';
const { tiles, all } = island(), decks = [...tiles.values()].flatMap(t => t.decks), foot = decks.filter(d => !d.rail);

test('no footbridge blocks a road or runs through one', () => {
  const bad = foot.filter(d => d.pts.some(([x, z, h]) => all.at(x, z, 0.3).some(o => { const y = o.strip.up[o.i]; return h - 0.45 < y + 4.4 && h + 2.4 > y - 0.9; }))); assert.equal(bad.length, 0, bad.slice(0, 5).map(d => d.pts[0].map(Math.round).join()).join(' | '));
});
test('a footbridge that is raised crosses a road', () => {
  const high = foot.filter(d => Math.max(...d.pts.map(p => p[2])) > 4), over = high.filter(d => { for (let i = 1; i < d.pts.length; i++) { const [a, b] = [d.pts[i - 1], d.pts[i]], n = Math.max(1, Math.ceil(Math.hypot(a[0] - b[0], a[1] - b[1]) / 2)); for (let k = 0; k <= n; k++) if (all.at(a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n, 1).length) return true; } return false; });
  assert.ok(high.length > 600 && high.length < 1400, `${high.length} raised`); assert.ok(over.length > high.length * 0.8, `${over.length} of ${high.length} cross a road`); // the rest join one that does
});
test('footbridges stand over the road, not over a flyover above it', () => {
  const lofty = foot.filter(d => d.pts.some(([x, z, h]) => h > 5 && net.index.at(x, z, 0.3).some(o => o.strip.up[o.i] > 9 && h > o.strip.up[o.i]))); assert.ok(lofty.length < 12, `${lofty.length} above a flyover`);
});
test('railway viaducts are kept', () => { assert.ok(decks.length - foot.length > 150, `${decks.length - foot.length}`); });

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { build, topLine } from '@thebooleanjulian/world/traffic/bodies.ts';
import { DESIGNS } from '@thebooleanjulian/world/traffic/designs.ts';
import { RIVALS } from '@thebooleanjulian/world/traffic/rivals.ts';
test('no bonnet dips behind the lamps or curves upwards on its way to the windscreen', () => {
  for (const d of [...DESIGNS, ...RIVALS.map(r => r.design)]) { const b = d.body; if (b.type !== 'car') continue; const glass = b.roof[0][0], line = topLine(b).filter(([f]) => f <= glass + 1e-6); let was = Infinity;
    for (let i = 1; i < line.length; i++) { const k = (line[i][1] - line[i - 1][1]) / (line[i][0] - line[i - 1][0]); assert.ok(k >= 0, `${d.id} falls at ${line[i][0].toFixed(2)}`); assert.ok(k <= was + 1e-6, `${d.id} curves up at ${line[i][0].toFixed(2)}`); was = k; }
    // And as built: the highest point of the paint in each slice of the bonnet never drops.
    const p = build(b, true).paint.attributes.position, n = 8, high = Array(n).fill(0); for (let i = 0; i < p.count; i++) { const f = p.getZ(i) / b.L + 0.5, x = Math.abs(p.getX(i)); if (x < 0.25 && f >= 0.01 && f < glass - 0.01) { const k = Math.floor((f / glass) * n); high[k] = Math.max(high[k], p.getY(i)); } }
    const seen = high.filter(y => y > 0); if (!('race' in b && b.race)) for (let i = 1; i < seen.length; i++) assert.ok(seen[i] >= seen[i - 1] - 0.004, `${d.id} dips as built: ${seen.map(y => y.toFixed(3))}`); }
});

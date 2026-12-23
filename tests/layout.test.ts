import { test } from 'node:test';
import assert from 'node:assert/strict';
import { islandBox, roadsPath, routeLayout } from '../src/game/layout.ts';
import { plan } from '../src/game/route.ts';
import { COURSES } from '../src/game/routes.ts';
import { net } from './helpers.ts';

test('every race has a picture of its route that shows the whole of it', () => {
  for (const c of COURSES) { const l = routeLayout(plan(net, c.from, c.to)), [x, y, w, h] = l.view;
    assert.ok(Math.abs(w / h - 1.6) < 0.01, `${c.id} keeps the picture's shape`);
    for (const [a, b] of [l.start, l.finish, ...l.turns]) assert.ok(a > x && a < x + w && b > y && b < y + h, `${c.id}: a point is outside the picture`);
    assert.ok(Math.hypot(l.finish[0] - l.start[0], l.finish[1] - l.start[1]) > 1000, `${c.id} starts and ends in different places`); }
});
test('the roads behind the routes and the locator map cover the island', () => {
  const d = roadsPath(net.strips), [, , w, h] = islandBox(net.strips);
  assert.ok(d.length > 10000 && d.length < 400000, `roads path is ${d.length} characters`); assert.ok(w > 35000 && h > 15000, 'island box');
});

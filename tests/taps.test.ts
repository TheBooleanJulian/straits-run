import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Taps } from '../src/ui/taps.ts';
/** A button 40 px square at x, 0, that counts its clicks. */
const button = (x: number) => { const b = { clicks: 0, click() { b.clicks++; }, closest: () => b, getBoundingClientRect: () => ({ left: x, right: x + 40, top: 0, bottom: 40 }) }; return b; };
const at = (pointerId: number, b: ReturnType<typeof button>, x: number, pointerType = 'touch') => ({ pointerId, pointerType, target: b as never, clientX: x, clientY: 20 });

test('a button works while another finger holds the accelerator', () => {
  const t = new Taps(), gas = button(0), pause = button(100); t.press(at(1, gas, 20)); t.press(at(2, pause, 120)); t.lift(at(2, pause, 120), 1000); assert.equal(pause.clicks, 1);
  t.press(at(3, pause, 120)); t.lift(at(3, pause, 120), 2000); assert.equal(pause.clicks, 2, 'and again, with the accelerator still down'); assert.equal(gas.clicks, 0);
  const late = new Taps(), map = button(200); late.press(at(1, map, 220)); late.press(at(2, gas, 20)); late.lift(at(1, map, 220), 0); assert.equal(map.clicks, 1, 'the other finger came second');
});
test('a finger alone is left to the browser, and so are a mouse, a slide off the button and a cancelled touch', () => {
  const t = new Taps(), gas = button(0), b = button(100); t.press(at(1, b, 120)); t.lift(at(1, b, 120), 0); assert.equal(b.clicks, 0);
  t.press(at(1, gas, 20)); t.press(at(2, b, 120, 'mouse')); t.lift(at(2, b, 120, 'mouse'), 0); assert.equal(b.clicks, 0, 'mouse');
  t.press(at(3, b, 120)); t.lift(at(3, b, 190), 0); assert.equal(b.clicks, 0, 'slid off'); t.press(at(4, b, 120)); t.drop(4); t.lift(at(4, b, 120), 0); assert.equal(b.clicks, 0, 'cancelled');
});
test('a browser that sends its own click as well does not press the button twice', () => {
  const t = new Taps(), gas = button(0), b = button(100), c = button(200); t.press(at(1, gas, 20)); t.press(at(2, b, 120)); t.lift(at(2, b, 120), 1000);
  assert.equal(t.again(b as never, 1300), true); assert.equal(t.again(c as never, 1300), false, 'another button'); assert.equal(t.again(b as never, 2000), false, 'a tap of its own later');
});
test('every button on the driving screen takes part, and none lets the browser zoom or scroll', () => {
  assert.match(readFileSync(new URL('../src/main.ts', import.meta.url), 'utf8'), /tapsWhileHolding\(\$\('play'\)\)/); assert.match(readFileSync(new URL('../src/ui/drive.css', import.meta.url), 'utf8'), /\.touch #play button \{ touch-action: none; \}/);
});

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { BEATS, capacitorLoop, chime, nitrousLoop, starterLoop } from '../src/audio/synth.ts';
import { crankFor, hasStarter, Ignition, KEY } from '../src/game/ignition.ts';
import { nextGantry, Obu } from '../src/game/obu.ts';
import { Wreck, WAIT, type Lie } from '../src/game/wreck.ts';
import { framesFor, placed } from '../src/ui/mirror.ts';
import { BOOST_NAME, boostOf, inWords } from '../src/vehicle/boost.ts';
import { fade, LIFE, middles, MOST, Trail } from '../src/vehicle/brake-trail.ts';

const DT = 1 / 60;
/** Runs the rule for so many seconds and says when it put the car back, or null. */
const lying = (w: Wreck, l: Partial<Lie>, seconds: number) => { const full: Lie = { upright: true, wheels: 4, road: true, sunk: false, above: 0.5, race: false, speed: 0, turning: 0, ...l }; for (let t = 0; t < seconds; t += DT) if (w.step(full, DT)) return t; return null; };

test('a car that is upside down, on its side or in the air is never put back by itself, in a race or out of one', () => {
  for (const race of [false, true]) for (const road of [true, false]) {
    assert.equal(lying(new Wreck(), { upright: false, wheels: 0, race, road }, 30), null);
    assert.equal(lying(new Wreck(), { upright: false, wheels: 1, race, road, speed: 9, turning: 4 }, 30), null);
    assert.equal(lying(new Wreck(), { wheels: 0, race, road, above: 12, speed: 25 }, 30), null);
  }
});
test('the way back glows only once the wreck lies still, and goes dark when it can drive again', () => {
  const w = new Wreck(); lying(w, { upright: false, wheels: 0, speed: 8, turning: 5 }, 5); assert.equal(w.calling, false, 'still tumbling');
  lying(w, { upright: false, wheels: 0 }, 0.3); assert.equal(w.calling, false, 'only just stopped'); lying(w, { upright: false, wheels: 0 }, 1); assert.equal(w.calling, true);
  lying(w, { upright: false, wheels: 0, speed: 0.8 }, 0.5); assert.equal(w.calling, true, 'a small rock does not put it out'); lying(w, {}, 0.1); assert.equal(w.calling, false, 'back on its wheels');
  lying(w, { upright: false, wheels: 0 }, 2); w.clear(); assert.equal(w.calling, false, 'put back');
  const parked = new Wreck(); lying(parked, {}, 20); assert.equal(parked.calling, false, 'a parked car is not a wreck');
});
test('water, falling under the ground, and leaving the road in a race still put the car back', () => {
  const near = (at: number | null, want: number) => assert.ok(at !== null && Math.abs(at - want) < 0.05, `${at} for ${want}`);
  near(lying(new Wreck(), { road: false, sunk: true, wheels: 0, above: 0 }, 9), WAIT.sunk); near(lying(new Wreck(), { road: false, sunk: true, upright: false, wheels: 0, above: 0 }, 9), WAIT.sunk);
  near(lying(new Wreck(), { road: false, above: -5, wheels: 0, speed: 20 }, 9), WAIT.under); near(lying(new Wreck(), { road: false, race: true }, 9), WAIT.race);
  assert.equal(lying(new Wreck(), { road: false }, 30), null, 'the grass is allowed outside a race');
});

test('petrol, diesel and hybrid cars crank after the chime; battery cars and bicycles never do', () => {
  for (const p of ['petrol', 'diesel', 'hybrid', 'ev', 'none'] as const) {
    const g = new Ignition(); g.turn(p); let cranked = 0, chimes = 0, caught = 0, first = -1; for (let t = 0; t < 4; t += DT) { const k = g.step(DT, p, false); if (k.cranking) { cranked += DT; if (first < 0) first = t; } if (k.chime) chimes++; if (k.caught) caught++; }
    const engine = p !== 'ev' && p !== 'none'; assert.equal(hasStarter(p), engine); assert.ok(Math.abs(cranked - crankFor(p)) < 0.04, `${p} cranks for ${cranked}`); assert.equal(chimes, p === 'none' ? 0 : 1, p); assert.equal(caught, engine ? 1 : 0); assert.equal(g.starting, false); if (engine) assert.ok(first >= KEY - 0.03, 'the chime comes first');
    // Starting again after a stall: the same, for as long as it takes.
    const s = new Ignition(); let on = 0, again = 0; for (let t = 0; t < 1; t += DT) { const k = s.step(DT, p, true); if (k.cranking) on++; if (k.chime) again++; } assert.equal(on > 0, engine, `${p} after a stall`); assert.equal(again, p === 'none' ? 0 : 1);
  }
});
test('the sounds made here are loud enough, never clip, and repeat without a click', () => {
  const rate = 24000; for (const [name, a, loops] of [['starter', starterLoop(rate), true], ['diesel starter', starterLoop(rate, true), true], ['chime', chime(rate), false], ['nitrous', nitrousLoop(rate), true], ['capacitor', capacitorLoop(rate), true]] as const) {
    let top = 0, sum = 0, step = 0; a.forEach((v, i) => { assert.ok(Number.isFinite(v)); top = Math.max(top, Math.abs(v)); sum += v * v; if (i) step = Math.max(step, Math.abs(v - a[i - 1])); }); assert.ok(top > 0.8 && top <= 1, `${name} peaks at ${top}`); assert.ok(Math.sqrt(sum / a.length) > 0.08, `${name} is too quiet`);
    if (loops) assert.ok(Math.abs(a[0] - a[a.length - 1]) <= step, `${name} clicks where it repeats`); else assert.ok(Math.abs(a[a.length - 1]) < 0.01, `${name} is cut off`); }
  // The starter labours once for every cylinder that comes up to compression.
  const a = starterLoop(rate), part = rate / BEATS.petrol, power = (from: number, to: number) => { let s = 0; for (let k = 0; k < BEATS.petrol; k++) for (let i = Math.round((k + from) * part); i < (k + to) * part; i++) s += a[i] ** 2; return s; }; assert.ok(power(0, 0.5) !== power(0.5, 1));
});

test('a mirror picture lands inside its frame even when the canvas is not the size of the window', () => {
  const box = { left: 460, top: 12, right: 820, bottom: 102 }, full = { left: 0, top: 0, right: 1280, bottom: 720 };
  assert.deepEqual(placed(box, 3, full, { x: 1280, y: 720 }), { x: 463, y: 621, w: 354, h: 84 });
  // The renderer still has the size from before a phone turned or a browser bar slid away: the picture is stretched with the rest and still fills the frame.
  const late = placed(box, 3, full, { x: 1280, y: 560 })!; assert.ok(late.y + late.h < 560 && late.y > 0, 'inside the picture'); assert.ok(Math.abs(late.y / 560 - 621 / 720) < 1e-9); assert.ok(Math.abs(late.h / 560 - 84 / 720) < 1e-9);
  assert.equal(placed({ left: 0, top: 0, right: 0, bottom: 0 }, 0, full, { x: 1280, y: 720 }), null, 'a hidden frame'); assert.equal(placed(box, 3, { left: 0, top: 0, right: 0, bottom: 0 }, { x: 1, y: 1 }), null);
});
test('a slow device draws its mirrors less often, but never lets them stop', () => {
  assert.equal(framesFor(130, 16.7, 6), 6); assert.equal(framesFor(130, 66, 6), 2); assert.equal(framesFor(130, 400, 6), 1); assert.equal(framesFor(280, 8, 24), 24);
  const main = readFileSync(new URL('../src/main.ts', import.meta.url), 'utf8'), rule = main.split('\n').find(l => l.includes('doors.draw(renderer'))!; assert.match(rule, /if \(mirrorOn && !body\) doors\.draw/, 'neither the quality, the view nor the pace may turn the door mirrors off');
});

test('battery cars have a supercapacitor and the rest have nitrous, and the notes say so', () => {
  assert.equal(boostOf('ev'), 'capacitor'); for (const p of ['petrol', 'diesel', 'hybrid'] as const) assert.equal(boostOf(p), 'nitrous'); assert.equal(BOOST_NAME.capacitor, 'Supercapacitor');
  assert.equal(inWords('No nitro yet. Drive clean to fill it.', 'nitrous'), 'No nitro yet. Drive clean to fill it.'); for (const s of ['Nitro refilled.', 'No nitro yet. Drive clean to fill it.']) assert.doesNotMatch(inWords(s, 'capacitor'), /nitro/i);
});

test('the brake light follows the lamp, fades with age, and is gone soon after the brakes are let go', () => {
  const t = new Trail(); let now = 0, x = 0; const run = (braking: boolean, seconds: number, speed = 20) => { let p: readonly { x: number; z: number; born: number; on: number }[] = []; for (let s = 0; s < seconds; s += DT) { now += DT; x += speed * DT; p = t.step(now, { x, y: 0.8, z: Math.sin(x / 20) * 5 }, braking, speed); assert.ok(p.length <= MOST); } return p; };
  assert.equal(run(false, 1).length, 0); const p = run(true, 2); assert.ok(p.length > 10); assert.equal(p[p.length - 1].x, x, 'it starts at the lamp'); for (const q of p) assert.ok(Math.abs(q.z - Math.sin(q.x / 20) * 5) < 1e-9, 'it lies where the lamp went');
  assert.ok(p.every((q, i) => !i || q.born >= p[i - 1].born)); assert.ok(x - p[0].x < 20 * LIFE + 1.5); assert.equal(fade(0), 1); assert.equal(fade(LIFE), 0); assert.ok(fade(LIFE / 2) < 0.5);
  assert.equal(run(false, LIFE + 0.1).length, 0); run(true, 0.5); t.clear(); assert.equal(run(false, DT).length, 0, 'cleared when the car is put back');
  run(true, 0.5); x += 500; assert.ok(run(true, DT * 2).every(q => Math.abs(q.x - x) < 8), 'never a streak across the map'); assert.equal(run(true, 2, 0.5).length, 0, 'standing still leaves none');
});
test('two presses of the brake are never joined up', () => {
  const t = new Trail(); let now = 0, x = 0; const go = (b: boolean, n: number) => { for (let i = 0; i < n; i++) { now += DT; x += 0.4; t.step(now, { x, y: 1, z: 0 }, b, 24); } }; go(true, 15); go(false, 15); go(true, 15); const p = t.step(now + DT, { x: x + 0.4, y: 1, z: 0 }, true, 24), gap = p.findIndex((q, i) => i > 0 && q.x - p[i - 1].x > 3); assert.ok(gap > 0); assert.equal(p[gap].on, 0); assert.equal(p[gap - 1].on, 0);
});
test('the light comes from the tail lamps, not from the reflectors on the bumper or the lamp in the window', () => {
  const at = (x: number, y: number, z = 2.2) => ({ x, y, z }), m = middles([at(-0.8, 0.2), at(-0.5, 0.1), at(0.8, 0.2), at(0.5, 0.1), at(-0.7, -0.35), at(0.7, -0.35), at(0, 0.7), at(0.2, 0.7), at(0.7, 0.3, -2)])!; assert.deepEqual(m.map(p => [+p.x.toFixed(3), +p.y.toFixed(3)]), [[-0.65, 0.15], [0.65, 0.15]]); assert.equal(middles([at(0, 1)]), null);
});

test('the OBU menu opens, shuts and remembers what it is told', () => {
  const o = new Obu({}); assert.equal(o.page, 'home'); o.menu(); assert.equal(o.page, 'menu'); o.go('charges'); o.menu(); assert.equal(o.page, 'home'); assert.deepEqual(o.settings, { sound: true, cameras: true, night: false }); o.flip('sound'); assert.equal(o.settings.sound, false);
  o.charge('A', 1.5, '8:30 AM'); o.charge('B', 2, '8:31 AM'); assert.equal(o.spent, 3.5); assert.equal(o.charges[0].where, 'B'); for (let i = 0; i < 40; i++) o.charge('C', 0, ''); assert.equal(o.charges.length, 20);
  for (let i = 0; i < 100; i++) o.drive(20, 0.1); for (let i = 0; i < 100; i++) o.drive(0, 0.1); assert.ok(Math.abs(o.trip.metres - 200) < 1e-6); assert.ok(Math.abs(o.trip.seconds - 10) < 1e-6, 'standing still is not counted'); assert.equal(o.trip.top, 20); o.resetTrip(); assert.equal(o.trip.metres, 0);
  assert.deepEqual(new Obu({ sound: 'no' as never, night: true }).settings, { sound: true, cameras: true, night: true }, 'odd saved values are ignored');
});
test('the next gantry is the nearest one ahead on this road that charges', () => {
  const g = [{ strip: 'a', s: 900, group: 1 }, { strip: 'a', s: 500, group: 1 }, { strip: 'a', s: 300 }, { strip: 'b', s: 250, group: 1 }, { strip: 'a', s: 100, group: 1 }]; assert.deepEqual(nextGantry(g, 'a', 200), { gantry: g[1], far: 300 }); assert.equal(nextGantry(g, 'a', 950), null); assert.equal(nextGantry(g, 'b', 0, 100), null);
});
test('the display has one gauge for the boost, and shows bottles where the pretend card was', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8'), main = readFileSync(new URL('../src/main.ts', import.meta.url), 'utf8'); assert.doesNotMatch(html, /gf-nitro|obu-card/); assert.match(html, /id="boost"/); assert.doesNotMatch(main, /const CARD/);
  const corner = html.slice(html.indexOf('id="corner"'), html.indexOf('id="obu"')); for (const id of ['nav', 'race', 'gamify', 'online', 'chat']) assert.ok(corner.includes(`id="${id}"`), `${id} is in the column at the top left`);
});
test('the road is on the on-board unit, which stands above the dial, and traffic has no setting of its own', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8'), main = readFileSync(new URL('../src/main.ts', import.meta.url), 'utf8'), at = (id: string) => { const i = html.indexOf(`id="${id}"`); assert.ok(i > 0, id); return i; };
  const order = ['binnacle', 'obu', 'nav-road', 'road', 'next', 'obu-page', 'dash', 'tach'].map(at); assert.deepEqual(order, [...order].sort((a, b) => a - b));
  assert.match(html, /class="recycle"/, 'the bottles carry the recycling mark'); assert.doesNotMatch(html, /front-traffic/); assert.doesNotMatch(main, /label: 'Traffic'/); assert.match(main, /label: 'Auto throttle'/);
});

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { frameAt, lanesAt } from '@thebooleanjulian/world/roads/strip.ts';
import { laneAt } from '@thebooleanjulian/world/traffic/traffic.ts';
import {
  TUTORIAL, TUTORIAL_STEPS, aimTutorial, along, isFresh, newTutorial, observeTutorial, skipTutorial,
  tutorialDone, tutorialStep, type TutorialLook, type TutorialProgress, type TutorialStep,
} from '../src/game/tutorial.ts';
import { laneSide } from '../src/game/tutorial-marks.ts';
import { net, place } from './helpers.ts';

const look = (over: Partial<TutorialLook> = {}): TutorialLook => ({ d: 0, lane: 0, speedKmh: 40, boosting: false, mapOpen: false, obuOpen: false, ...over });
const see = (p: TutorialProgress, o: Partial<TutorialLook> = {}) => observeTutorial(p, look({ d: p.d, ...o }));
/** The mission at the start of a step, with the car at `d`. */
const at = (step: TutorialStep, d = 0): TutorialProgress => aimTutorial({ ...newTutorial(), step: TUTORIAL_STEPS.indexOf(step) }, d);
/** Drives through the target in a given lane. */
const through = (p: TutorialProgress, lane = 0, o: Partial<TutorialLook> = {}) => see(see(p, { d: p.target!.at - 1, lane, ...o }), { d: p.target!.at + 1, lane, ...o });

test('the mission is five short tasks, and Skip ends it anywhere', () => {
  assert.deepEqual([...TUTORIAL_STEPS], ['go', 'lanes', 'stop', 'look', 'boost']);
  const p = skipTutorial(at('stop'));
  assert.equal(tutorialStep(p), null); assert.equal(p.skipped, true); assert.equal(tutorialDone(p), true); assert.equal(p.target, null);
  assert.equal(skipTutorial(p), p, 'skipping again changes nothing');
});

test('setting off ends at the first gate, with no press of the accelerator asked for', () => {
  let p = newTutorial(); assert.equal(p.target!.kind, 'gate');
  for (let d = 0; d < TUTORIAL.gate; d += 5) { p = see(p, { d }); assert.equal(tutorialStep(p), 'go'); }
  p = see(p, { d: TUTORIAL.gate }); assert.equal(tutorialStep(p), 'lanes', 'auto throttle gets there too');
});

test('changing lanes wants the left arch and then the right one', () => {
  let p = at('lanes', 100); assert.deepEqual(p.target, { kind: 'arch', at: 100 + TUTORIAL.arch, side: -1 });
  p = through(p, -1); assert.equal(tutorialStep(p), 'lanes'); assert.equal(p.seen.left, true); assert.equal(p.target!.side, 1);
  p = through(p, 0.9); assert.equal(tutorialStep(p), 'stop');
});

test('a missed arch stands again further on, in the same lane', () => {
  const p = at('lanes'), q = through(p, 0);
  assert.equal(tutorialStep(q), 'lanes'); assert.equal(q.seen.left, false); assert.equal(q.target!.side, -1); assert.equal(q.target!.at, q.d + TUTORIAL.arch);
  const r = through(through(q, -1), -1); assert.equal(r.seen.left, true, 'the left one still counts after missing the right one'); assert.equal(r.target!.side, 1);
});

test('stopping counts only inside the box, and a box driven through comes again', () => {
  const p = at('stop'), t = p.target!.at;
  assert.equal(tutorialStep(see(p, { d: t - 5, speedKmh: 0 })), 'stop', 'short of the box');
  assert.equal(tutorialStep(see(p, { d: t + 5, speedKmh: TUTORIAL.standing + 1 })), 'stop', 'still rolling');
  assert.equal(tutorialStep(see(p, { d: t + 5, speedKmh: 0 })), 'look');
  const q = see(p, { d: t + TUTORIAL.box + 1 }); assert.equal(tutorialStep(q), 'stop'); assert.equal(q.target!.at, q.d + TUTORIAL.stop);
});

test('looking around wants both the map and the on-board unit, in either order', () => {
  let p = see(at('look'), { mapOpen: true }); assert.equal(tutorialStep(p), 'look'); p = see(p, { obuOpen: true }); assert.equal(tutorialStep(p), 'boost', 'map then unit');
  p = see(at('look'), { obuOpen: true }); assert.equal(tutorialStep(p), 'look'); p = see(p, { mapOpen: true }); assert.equal(tutorialStep(p), 'boost', 'unit then map');
  assert.equal(p.target!.kind, 'finish');
});

test('the finish counts only after boosting; otherwise it moves on', () => {
  const p = at('boost', 500), q = through(p); assert.equal(tutorialStep(q), 'boost'); assert.equal(q.target!.at, q.d + TUTORIAL.finish);
  assert.equal(tutorialDone(through(see(q, { boosting: true }))), true, 'a boost let go before the gate counts');
});

test('the car being put back puts the target ahead of it again', () => {
  const p = through(at('lanes'), -1), q = aimTutorial(p, 20); assert.equal(q.target!.at, 20 + TUTORIAL.arch); assert.equal(q.target!.side, 1); assert.equal(q.seen.left, true);
});

test('Drive starts the mission for a fresh player only', () => {
  assert.equal(isFresh(null, 0), true); assert.equal(isFresh(null, 5000), false, 'someone who played before it existed');
  assert.equal(isFresh('open', 5000), true, 'left halfway: offered again'); assert.equal(isFresh('done', 0), false);
});

test('the mission has a straight road with three lanes and no way off it', () => {
  const { strip, s } = place(...TUTORIAL.from), a = frameAt(strip, s);
  for (let d = -60; d <= 1400; d += 20) { const f = frameAt(strip, s + d); assert.equal(lanesAt(strip, s + d), 3, `${d} m`); assert.ok(a.tx * f.tx + a.tz * f.tz > 0.99, `${d} m: a bend`); }
  assert.ok(!net.exits.some(e => e.strip === strip && e.s > s - 60 && e.s < s + 1400));
  assert.ok(laneSide(strip, s, -1) < laneSide(strip, s, 0) && laneSide(strip, s, 0) < laneSide(strip, s, 1), 'left is left'); assert.equal(laneSide(strip, s, 0), laneAt(strip, s, 1));
});

test('a spot is found along the road and beside its middle', () => {
  const { strip, s } = place(...TUTORIAL.from), f = frameAt(strip, s + 120), h = along(strip, f.x - f.tz * 3, f.z + f.tx * 3, s + 100);
  assert.ok(Math.abs(h.s - s - 120) < 0.1); assert.ok(Math.abs(h.lateral - 3) < 0.1);
});

test('the main menu offers Tutorial through the game, not the shell How to play page', () => {
  const main = readFileSync(new URL('../src/main.ts', import.meta.url), 'utf8');
  assert.doesNotMatch(main, /shell\.coach\(/);
  const create = main.slice(main.indexOf('TBJShell.create'), main.indexOf('});', main.indexOf('TBJShell.create')));
  assert.doesNotMatch(create, /\btutorial:/, 'the shell builds a How to play button for a tutorial option');
  assert.match(main, /id: 'tutorial', label: 'Tutorial'/);
  const css = readFileSync(new URL('../src/ui/menu.css', import.meta.url), 'utf8');
  assert.doesNotMatch(css, /data-go="howTo"/);
  assert.match(css, /\[data-go="tutorial"\]/);
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(html, /id="tutorial"/);
});

test('the pause menu offers the tutorial too, and Drive asks whether the player is fresh', () => {
  const main = readFileSync(new URL('../src/main.ts', import.meta.url), 'utf8');
  assert.match(main, /extra: \(\) => .*'Tutorial', run: startTutorial/);
  assert.match(main, /hooks\.play = \(\) => \{ if \([^\n]*isFresh\(/);
});

test('the end of a lesson brings the traffic and the other players back', () => {
  const main = readFileSync(new URL('../src/main.ts', import.meta.url), 'utf8');
  assert.match(main, /onEnd: \(\) => \{ apply\(\); if \(playing\) goOnline\(\); \}/);
  assert.match(main, /if \(online \|\| tutoring\(\)/);
});

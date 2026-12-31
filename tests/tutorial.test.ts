import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import {
  TUTORIAL, TUTORIAL_STEPS, newTutorial, observeTutorial, pauseTutorial, resumeTutorial, skipTutorial,
  tutorialDone, tutorialStep, type TutorialLook, type TutorialProgress,
} from '../src/game/tutorial.ts';

const look = (over: Partial<TutorialLook> = {}): TutorialLook => ({ speedKmh: 0, steer: 0, braking: false, boosting: false, mapOpen: false, obuOpen: false, ...over });
const at = (step: number): TutorialProgress => ({ ...newTutorial(), step });
const finish = (p: TutorialProgress, o: Partial<TutorialLook> = {}) => observeTutorial(p, look(o));

test('the lesson is a few short steps and skips straight to the end', () => {
  assert.deepEqual([...TUTORIAL_STEPS], ['accelerate', 'steer', 'brake', 'boost', 'look', 'pause']);
  assert.ok(TUTORIAL_STEPS.length <= 6);
  const p = skipTutorial(at(2));
  assert.equal(tutorialStep(p), null); assert.equal(p.skipped, true); assert.equal(tutorialDone(p), true);
  assert.equal(skipTutorial(p), p, 'skipping again changes nothing');
});

test('accelerate advances once the car is fast enough', () => {
  assert.equal(tutorialStep(at(0)), 'accelerate');
  assert.equal(finish(at(0), { speedKmh: TUTORIAL.moveKmh - 1 }).step, 0);
  assert.equal(finish(at(0), { speedKmh: TUTORIAL.moveKmh }).step, 1);
});

test('steer needs both directions while moving, and ignores the wheel while parked', () => {
  let p = finish(at(1), { speedKmh: 0, steer: -1 }); assert.equal(p.step, 1); assert.equal(p.seen.left, false, 'parked steering does not count');
  p = finish(at(1), { speedKmh: 30, steer: -0.8 }); assert.equal(p.step, 1); assert.equal(p.seen.left, true);
  p = finish(p, { speedKmh: 30, steer: 0.8 }); assert.equal(p.step, 2, 'left then right finishes the step');
  p = finish(at(1), { speedKmh: 30, steer: 0.8 }); assert.equal(p.step, 1); assert.equal(p.seen.right, true); assert.equal(p.seen.left, false);
});

test('brake needs the brake pedal and the car slowed right down', () => {
  let p = finish(at(2), { speedKmh: 5 }); assert.equal(p.step, 2, 'drifting slowly without braking does not finish it');
  p = finish(at(2), { speedKmh: 40, braking: true }); assert.equal(p.step, 2); assert.equal(p.seen.braked, true);
  p = finish(p, { speedKmh: TUTORIAL.stopKmh + 1 }); assert.equal(p.step, 2);
  p = finish(p, { speedKmh: TUTORIAL.stopKmh }); assert.equal(p.step, 3);
});

test('boost advances when a boost is running', () => {
  assert.equal(finish(at(3), { boosting: false }).step, 3);
  assert.equal(finish(at(3), { boosting: true }).step, 4);
});

test('the look step wants both the map and the on-board unit menu, in either order', () => {
  let p = finish(at(4), { mapOpen: true }); assert.equal(p.step, 4); assert.equal(p.seen.map, true);
  p = finish(p, { mapOpen: false, obuOpen: true }); assert.equal(p.step, 5, 'map then unit');
  p = finish(at(4), { obuOpen: true }); assert.equal(p.step, 4); assert.equal(p.seen.obu, true);
  p = finish(p, { mapOpen: true }); assert.equal(p.step, 5, 'unit then map');
});

test('the last step finishes only after pausing and resuming', () => {
  let p = at(5);
  assert.equal(resumeTutorial(p).step, 5, 'resuming without pausing does nothing');
  p = pauseTutorial(p); assert.equal(p.seen.paused, true); assert.equal(p.step, 5);
  assert.equal(pauseTutorial(p), p, 'pausing twice is harmless');
  p = resumeTutorial(p); assert.equal(tutorialDone(p), true); assert.equal(p.seen.paused, false);
  assert.equal(pauseTutorial(at(1)).seen.paused, false, 'pausing earlier steps does not mark the last one');
  assert.equal(resumeTutorial(pauseTutorial(at(1))).step, 1);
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

test('with auto throttle the car sets off by itself, and the brake still finishes its step', () => {
  let p = newTutorial();
  for (const speedKmh of [0, 10, 20, 30]) p = finish(p, { speedKmh });
  assert.equal(tutorialStep(p), 'steer', 'no press of the accelerator is needed');
  p = finish(finish(p, { speedKmh: 40, steer: -0.8 }), { speedKmh: 45, steer: 0.8 }); assert.equal(tutorialStep(p), 'brake');
  p = finish(p, { speedKmh: 30, braking: true }); p = finish(p, { speedKmh: 35 }); assert.equal(tutorialStep(p), 'brake', 'letting go too early speeds the car up again');
  p = finish(p, { speedKmh: 6, braking: true }); assert.equal(tutorialStep(p), 'boost');
});

test('the end of a lesson brings the traffic and the other players back', () => {
  const main = readFileSync(new URL('../src/main.ts', import.meta.url), 'utf8');
  assert.match(main, /onEnd: \(\) => \{ apply\(\); if \(playing\) goOnline\(\); \}/);
  assert.match(main, /if \(online \|\| tutoring\(\)/);
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Cutscene, crossing } from '../src/game/cutscene.ts';
import { onMap, PLOT } from '../src/game/depot.ts';

/** A car standing in the garage's own measure, 12 m in front of the middle of the floor, and the ground under it. */
const at = onMap(PLOT, 0, -12);
const car = { x: at.x, y: PLOT.y + 0.6, z: at.z }, ground = PLOT.y;

/** A drive's own view: well off to one side, looking at the car. */
function driveView() {
  const cam = new THREE.PerspectiveCamera(62, 1.6, 0.3, 6000), away = onMap(PLOT, 20, -30);
  cam.position.set(away.x, ground + 9, away.z); cam.lookAt(car.x, car.y, car.z); cam.updateMatrixWorld();
  return { cam, pos: cam.position.clone(), q: cam.quaternion.clone() };
}

/** Aims from the drive's own view each time, as the game does every frame. */
function aimFrom(cut: Cutscene, view: ReturnType<typeof driveView>, cam = view.cam) {
  cam.position.copy(view.pos); cam.quaternion.copy(view.q); cam.fov = 62;
  cut.aim(cam, car, ground);
  return cam;
}

test('a car counts as driven through the doors only when it is moving on, not when it is put down', () => {
  assert.equal(crossing(false, true, 0.5, 8), 'in');
  assert.equal(crossing(true, false, 0.5, 8), 'out');
  assert.equal(crossing(false, true, 0.5, 0.2), null, 'stopped at the door');
  assert.equal(crossing(false, true, 12, 8), null, 'moved a long way in one frame: put down');
  assert.equal(crossing(true, true, 0.5, 8), null, 'no doors crossed');
});

test('a moment plays from start to end once, and can be skipped only after it has begun', () => {
  const cut = new Cutscene();
  assert.equal(cut.on, false);
  cut.start('in');
  assert.equal(cut.on, true);
  cut.step(0.3);
  assert.equal(cut.skip(), false, 'too soon: the key that drove in must not end it');
  assert.equal(cut.on, true);
  cut.step(0.5);
  assert.equal(cut.skip(), true, 'skipped once it has begun');
  assert.equal(cut.on, false);
  cut.start('out');
  assert.equal(cut.step(4.9), false);
  assert.equal(cut.step(0.2), true, 'ends on the frame it runs out');
  assert.equal(cut.on, false);
  assert.equal(cut.step(1), false, 'nothing happens once it has ended');
});

test('while a moment plays the car is driven by it, not by the player', () => {
  const cut = new Cutscene(), base = { steer: 0.7, throttle: 1, brake: 0, handbrake: false, gear: 2 };
  cut.start('in');
  const braking = cut.controls(base, 12, true);
  assert.equal(braking.throttle, 0);
  assert.equal(braking.steer, 0);
  assert.equal(braking.brake, 1);
  assert.equal(braking.gear, 2, 'everything else is kept');
  assert.equal(cut.controls(base, 0, true).handbrake, true, 'held still once stopped');

  cut.start('out');
  const rolling = cut.controls(base, 1, true);
  assert.ok(rolling.throttle > 0 && rolling.brake === 0 && rolling.steer === 0, 'rolls on through the doors');
  assert.equal(cut.controls(base, 1, false).throttle, 0, 'reversing out: coasts, never driven back in');
  assert.equal(cut.controls(base, 6, true).throttle, 0, 'no more push once it is up to speed');
});

test('the camera starts and ends where the drive had it, so control hands over without a jump', () => {
  for (const kind of ['in', 'out'] as const) {
    const cut = new Cutscene(), view = driveView();
    cut.start(kind);
    const first = aimFrom(cut, view);
    assert.ok(first.position.distanceTo(view.pos) < 1e-6, `${kind}: starts where the drive has it`);
    assert.ok(first.quaternion.angleTo(view.q) < 1e-6, `${kind}: starts facing where the drive does`);

    cut.step(2);
    const middle = aimFrom(cut, view);
    assert.ok(middle.position.distanceTo(view.pos) > 5, `${kind}: in the middle it has taken the camera`);
  }
});

test('near the end the camera is back at the drive view, and the moment has an end', () => {
  const cut = new Cutscene(), view = driveView();
  cut.start('in');
  cut.step(4.6 - 0.001);
  const last = aimFrom(cut, view);
  assert.ok(last.position.distanceTo(view.pos) < 1e-3, 'blended back to the drive view at the end');
});

test('the camera stays above the ground and clear of the car at every moment', () => {
  for (const kind of ['in', 'out'] as const) {
    const cut = new Cutscene(), view = driveView();
    cut.start(kind);
    for (let t = 0; t < 6; t += 0.1) {
      if (!cut.on) break;
      const cam = aimFrom(cut, view);
      const clear = cam.position.distanceTo(new THREE.Vector3(car.x, car.y, car.z));
      assert.ok(cam.position.y >= ground + 1, `${kind} at ${t.toFixed(1)} s: above the ground (${cam.position.y.toFixed(2)})`);
      assert.ok(clear > 2.5, `${kind} at ${t.toFixed(1)} s: not inside the car (${clear.toFixed(2)} m)`);
      cut.step(0.1);
    }
  }
});

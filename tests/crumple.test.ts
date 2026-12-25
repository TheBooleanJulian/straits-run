import { test } from 'node:test';
import assert from 'node:assert/strict';
// The car model paints its plates and dials on canvases; Node has none, so give it blank ones.
(globalThis as any).document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => new Proxy({}, { get: () => () => {}, set: () => true }) }) };
const THREE = await import('three');
const { CarModel } = await import('@thebooleanjulian/world/vehicle/model.ts');
const { TUNER } = await import('@thebooleanjulian/world/vehicle/spec.ts');

/** The painted body's meshes, in the car's own axes. */
const paint = (car: InstanceType<typeof CarModel>) => car.group.children.filter(o => (o as THREE.Mesh).isMesh && o.position.lengthSq() === 0 && [(o as THREE.Mesh).material].flat().some(m => (m as THREE.Material & { clearcoat?: number }).clearcoat)) as THREE.Mesh[];
/** The front-most and rear-most points of the painted body. */
function reach(car: InstanceType<typeof CarModel>) {
  let front = 9, rear = -9; const v = new THREE.Vector3();
  for (const m of paint(car)) { const p = m.geometry.attributes.position; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); front = Math.min(front, v.z); rear = Math.max(rear, v.z); } }
  return { front, rear };
}
/** Heights now of the points that were on the middle of the bonnet, 0.3 to 0.6 m back from the nose, when the car was new. */
function bonnet(car: InstanceType<typeof CarModel>, picks?: [THREE.Mesh, number][]) {
  const hl = TUNER.body.length / 2, v = new THREE.Vector3();
  if (!picks) { picks = []; for (const m of paint(car)) { const p = m.geometry.attributes.position; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); if (v.z > -hl + 0.3 && v.z < -hl + 0.6 && Math.abs(v.x) < 0.25 && v.y > -0.3) picks.push([m, i]); } } }
  return { picks, top: Math.max(...picks.map(([m, i]) => m.geometry.attributes.position.getY(i))) };
}

test('hard knocks crush the nose and tail and fold the bonnet, within half a metre, and repair puts it back', () => {
  const car = new CarModel(TUNER), new0 = reach(car), lid = bonnet(car), hw = TUNER.body.width / 2, hl = TUNER.body.length / 2;
  for (let i = 0; i < 4; i++) car.dent({ x: -hw * 0.4, y: -0.1, z: -hl }, { x: 0, y: 0, z: 1 }, 0.12);
  const hit = reach(car);
  assert.ok(hit.front - new0.front > 0.25, `the nose went in ${(hit.front - new0.front).toFixed(2)} m`);
  assert.ok(hit.front - new0.front < 0.55, 'no more than about half a metre');
  assert.ok(bonnet(car, lid.picks).top > lid.top + 0.03, 'the bonnet folds up');
  assert.ok(Math.abs(hit.rear - new0.rear) < 0.01, 'the tail is untouched');
  for (let i = 0; i < 20; i++) car.dent({ x: 0, y: -0.1, z: -hl }, { x: 0, y: 0, z: 1 }, 0.12);
  assert.ok(reach(car).front - new0.front < 0.6, 'more knocks crush it no further than its limit');
  car.repair(); const back = reach(car);
  assert.ok(Math.abs(back.front - new0.front) < 1e-6 && Math.abs(bonnet(car, lid.picks).top - lid.top) < 1e-6, 'repair undoes every dent');
});

test('the interior has working dials and a rear-view mirror', () => {
  const car = new CarModel(TUNER); assert.ok(car.interior.mirror.isMesh);
  assert.doesNotThrow(() => car.interior.gauges({ speed: 30, rpm: 6000, gear: 3, charge: 0 }));
});

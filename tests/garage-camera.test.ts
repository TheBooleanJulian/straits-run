import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { ChaseCamera } from '@thebooleanjulian/world/core/chase.ts';
import { RIDES, specOf } from '../src/vehicle/garage.ts';
import { bay, baysFor, clearGarageCamera, onMap, PLAN, PLOT, within } from '../src/game/depot.ts';
import { caster, trisOf, type V } from './glb.ts';

const HALF = PLAN.wide / 2, FRONT = -HALF, WALL = PLAN.inset + PLAN.wall, INNER = HALF - WALL, DH = PLAN.door.high, DW = PLAN.door.wide / 2;
type Box = [number, number, number, number, number, number];
/** The garage's own solids, written out again here so the check does not just repeat the code it tests. */
function solids(open: readonly number[]): Box[] {
  const out: Box[] = [[-HALF, HALF, HALF - WALL, HALF, 0, PLAN.high], [-HALF, -HALF + WALL, -HALF, HALF, 0, PLAN.high], [HALF - WALL, HALF, -HALF, HALF, 0, PLAN.high], [-HALF, HALF, -HALF, -HALF + WALL, DH, PLAN.high]], doors = [...PLAN.doors].sort((a, b) => a - b);
  let x = -HALF; for (const d of doors) { if (d - DW > x) out.push([x, d - DW, -HALF, -HALF + WALL, 0, DH]); x = d + DW; } if (x < HALF) out.push([x, HALF, -HALF, -HALF + WALL, 0, DH]);
  for (const d of PLAN.doors) out.push([d - DW - 0.25, d + DW + 0.25, FRONT + WALL, FRONT + WALL + 0.75, DH, DH + 0.8]);
  const n = Math.max(1, Math.round((INNER * 2) / 5)); for (let k = 1; k < n; k++) { const y = -INNER + (INNER * 2 * k) / n; out.push([-INNER, -INNER + 0.25, y - 0.15, y + 0.15, 0, 8], [INNER - 0.25, INNER, y - 0.15, y + 0.15, 0, 8]); }
  PLAN.doors.forEach((d, k) => { const low = Math.min(1, Math.max(0, open[k])) * DH; if (low < DH - 0.01) out.push([d - DW, d + DW, FRONT + 0.3, FRONT + 0.44, low, DH]); });
  return out;
}
/** Whether a world point is inside a wall, pillar or shut door, with a margin for the camera's near plane. */
function inSolid(world: THREE.Vector3, open: readonly number[], margin = 0): boolean {
  const q = within(PLOT, world.x, world.z), h = world.y - PLOT.y;
  return solids(open).some(([x0, x1, y0, y1, z0, z1]) => q.x > x0 - margin && q.x < x1 + margin && q.y > y0 - margin && q.y < y1 + margin && h > z0 - margin && h < z1 + margin);
}
/** Whether the straight line from the vehicle to the camera crosses a wall, pillar or door, sampled. */
function crossesSolid(car: THREE.Vector3, cam: THREE.Vector3, open: readonly number[]): boolean {
  for (let t = 0.05; t <= 1; t += 0.05) if (inSolid(new THREE.Vector3(car.x + (cam.x - car.x) * t, cam.y, car.z + (cam.z - car.z) * t), open)) return true;
  return false;
}
/** The collider's door rule: a door is open when a vehicle stands across and near it. */
function doorsAt(x: number, z: number, open = PLAN.doors.map(() => 0)) {
  const q = within(PLOT, x, z); PLAN.doors.forEach((d, k) => { if (Math.abs(q.x - d) < 4.8 && Math.abs(q.y - FRONT) < 17) open[k] = 1; }); return open;
}
const pose = (spec: ReturnType<typeof specOf>, x: number, y: number, z: number, yaw: number, aspect: number, open: readonly number[], far = false) => {
  const chase = new ChaseCamera(); chase.guard = (from, to) => { clearGarageCamera(from, to, open); }; if (far) chase.view = 'far';
  chase.size = { length: spec.body.length, height: spec.body.height }; chase.camera.aspect = aspect; chase.snap();
  const at = new THREE.Vector3(x, y, z); chase.update(1 / 60, at, yaw, 0, 0, 3, false);
  return { chase, at, cam: chase.camera.position.clone() };
};

test('the chase camera starts clear of the garage walls, pillars and shutters on every vehicle and bay, on desktop and phone', () => {
  let caught = 0;
  for (const r of RIDES) {
    const s = specOf(r), L = s.body.length;
    for (let k = 0; k < baysFor(L); k++) {
      const b = bay(PLOT, L, k), open = doorsAt(b.x, b.z), at = new THREE.Vector3(b.x, b.y + s.cgHeight, b.z), yaw = Math.atan2(-b.tx, -b.tz);
      for (const aspect of [16 / 9, 9 / 19.5]) for (const far of [false, true]) {
        const { chase, cam } = pose(s, at.x, at.y, at.z, yaw, aspect, open, far);
        const where = `${r.id} (${L} m) bay ${k}, ${aspect.toFixed(2)}, ${far ? 'far' : 'near'}`;
        assert.equal(inSolid(cam, open, 0.2), false, `${where}: camera in geometry at ${JSON.stringify(within(PLOT, cam.x, cam.z))}`);
        assert.equal(crossesSolid(at, cam, open), false, `${where}: wall between car and camera`);
        const ahead = new THREE.Vector3(0, 0, -1).applyQuaternion(chase.camera.quaternion), toCar = new THREE.Vector3(at.x - cam.x, 0, at.z - cam.z).normalize(), look = new THREE.Vector3(ahead.x, 0, ahead.z).normalize();
        assert.ok(look.dot(toCar) > 0.9, `${where}: camera does not face the vehicle`);
        assert.ok(Math.hypot(at.x - cam.x, at.z - cam.z) > L / 2 + 1.2, `${where}: camera pulled into the vehicle`);
        // Do the unguarded camera really would have clipped? Counted only so the test also proves the setup catches the bug.
        const plain = new ChaseCamera(); if (far) plain.view = 'far'; plain.size = { length: L, height: s.body.height }; plain.camera.aspect = aspect; plain.snap(); plain.update(1 / 60, at, yaw, 0, 0, 3, false);
        if (inSolid(plain.camera.position, open) || crossesSolid(at, plain.camera.position, open)) caught++;
      }
    }
  }
  assert.ok(caught > 0, 'the test poses should include the clipping starts');
});

test('the camera is pulled in before a wall or rib beside it, and before a closed shutter', () => {
  const spec = specOf(RIDES[0]), closed = PLAN.doors.map(() => 0);
  for (const y of [-1, 0, 1]) {
    // Facing across the hall, so the camera would stand in the right-hand wall/ribs.
    const q = onMap(PLOT, INNER - 1.0, y), yaw = Math.atan2(PLOT.tx, PLOT.tz);
    const { cam } = pose(spec, q.x, PLOT.y + spec.cgHeight, q.z, yaw, 16 / 9, closed);
    assert.equal(inSolid(cam, closed, 0.2), false, `side wall at y=${y}`); assert.ok(within(PLOT, cam.x, cam.z).x < INNER, 'camera stays inside the hall');
  }
  // Facing into the hall from just inside a closed door: the camera would back through the shutter.
  for (const d of PLAN.doors) {
    const q = onMap(PLOT, d, -10), yaw = Math.atan2(PLOT.tx, PLOT.tz) + Math.PI, { cam } = pose(spec, q.x, PLOT.y + spec.cgHeight, q.z, yaw, 16 / 9, closed);
    assert.equal(inSolid(cam, closed, 0.2), false, `closed door ${d}`); assert.ok(within(PLOT, cam.x, cam.z).y > FRONT + WALL, 'camera stays inside the closed door');
  }
});

test('the camera stays clear as a vehicle pulls away from every bay and across the hall', () => {
  for (const r of RIDES) {
    const s = specOf(r);
    for (let k = 0; k < baysFor(s.body.length); k++) {
      const b = bay(PLOT, s.body.length, k), open = doorsAt(b.x, b.z), yaw = Math.atan2(-b.tx, -b.tz), start = within(PLOT, b.x, b.z);
      for (let d = 0; d <= 12; d += 0.5) {
        const q = onMap(PLOT, start.x, start.y - d);
        const { cam, at } = pose(s, q.x, b.y + s.cgHeight, q.z, yaw, 16 / 9, open);
        assert.equal(inSolid(cam, open, 0.2), false, `${r.id} bay ${k}, ${d} m out`);
        assert.equal(crossesSolid(at, cam, open), false, `${r.id} bay ${k}, ${d} m out: wall between`);
      }
    }
  }
});

test('nothing in the garage as it is modelled stands between a starting vehicle and its camera, nor right at the camera', () => {
  const cast = caster(trisOf('garage.glb').tris.filter(t => !/^Shutter/.test(t.name) && t.mat !== 'Wash')), faults = new Set<string>(), seen = new Set<string>();
  for (const r of RIDES) {
    const s = specOf(r), size = `${s.body.length} ${s.body.height} ${s.cgHeight}`; if (seen.has(size)) continue; seen.add(size);
    for (let k = 0; k < baysFor(s.body.length); k++) {
      const b = bay(PLOT, s.body.length, k), open = doorsAt(b.x, b.z), yaw = Math.atan2(-b.tx, -b.tz), start = within(PLOT, b.x, b.z);
      for (let d = 0; d <= 12; d += 2) for (const far of [false, true]) {
        const q = onMap(PLOT, start.x, start.y - d), { cam, at } = pose(s, q.x, b.y + s.cgHeight, q.z, yaw, 16 / 9, open, far);
        const c = within(PLOT, cam.x, cam.z), a = within(PLOT, at.x, at.z), h = cam.y - PLOT.y, eye: V = [c.x, c.y, h], gap = Math.hypot(a.x - c.x, a.y - c.y), where = `${r.id} bay ${k}, ${d} m out, ${far ? 'far' : 'near'}, camera at ${eye.map(v => v.toFixed(2))}`;
        const line = cast(eye, [(a.x - c.x) / gap + 1e-7, (a.y - c.y) / gap + 1e-7, 1e-7]); if (line.far < gap) faults.add(`${where}: ${line.at[0].name}/${line.at[0].mat} ${line.far.toFixed(2)} m ahead of it, before the vehicle`);
        for (let n = 0; n < 8; n++) { const w = (n / 8) * Math.PI * 2, near = cast(eye, [Math.cos(w) + 1e-7, Math.sin(w) + 1e-7, 1e-7]); if (near.far < 0.15) faults.add(`${where}: ${near.at[0].name}/${near.at[0].mat} ${near.far.toFixed(2)} m beside it`); }
      }
    }
  }
  assert.deepEqual([...faults].slice(0, 12), [], `${faults.size} faults`);
});

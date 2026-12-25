import assert from 'node:assert/strict';
import { test } from 'node:test';
import RAPIER from '@dimforge/rapier3d-compat';
import { puddle } from '../src/core/puddles.ts';
import { asWeather, SKIES, WEATHER } from '../src/core/weather.ts';
import { buildChunk, chunksOf } from '../src/roads/chunk.ts';
import { addChunkColliders } from '../src/roads/collision.ts';
import { makeStrip, StripIndex } from '../src/roads/strip.ts';
import { Car } from '../src/vehicle/car.ts';
import { TUNER } from '../src/vehicle/spec.ts';
import { DT, start } from './helpers.ts';

const pts = Array.from({ length: 401 }, (_, i) => ({ x: 0, y: 1, z: -4 * i, half: 7 })), st = makeStrip('straight', 'X', 'carriageway', 3, pts), index = new StripIndex([st]), world = new RAPIER.World({ x: 0, y: -9.81, z: 0 }); world.timestep = DT; for (const ref of chunksOf([st])) addChunkColliders(world, buildChunk(ref, index)); world.step();
const car = new Car(world, TUNER), at = { world, car, near() {} };
/** Metres to stop from a speed, in m/s. */
const stop = (v: number, set: (c: Car) => void) => { car.wet = car.snow = 0; car.puddle = null; set(car); start(at, st, 100, v); const z = car.body.translation().z; for (let i = 0; i < 3000 && car.telemetry.gear > 0 && (i < 5 || car.telemetry.forward > 0.6); i++) { car.update(DT, { steer: 0, throttle: 0, brake: 1, handbrake: false }); world.step(); } return z - car.body.translation().z; };

test('puddles: none on a dry road, a few in light rain, more in a storm, and always in the same places', () => {
  let light = 0, storm = 0; const N = 60000; for (let i = 0; i < N; i++) { const x = (i * 37.7) % 9000 - 4000, z = (i * 91.3) % 7000 - 3000; assert.equal(puddle(x, z, 0), 0); const a = puddle(x, z, WEATHER.light.wet), b = puddle(x, z, 1); assert.ok(a >= 0 && b <= 1 && a <= b + 1e-9); if (a > 0.5) light++; if (b > 0.5) storm++; }
  assert.ok(light / N > 0.001 && light / N < 0.02, `${light / N}`); assert.ok(storm / N > 0.02 && storm / N < 0.08, `${storm / N}`); assert.equal(puddle(1234.5, -678.9, 1), puddle(1234.5, -678.9, 1));
});
test('stopping takes longest in snow, then in a storm, then in light rain', t => {
  const [dry, light, storm, snow] = SKIES.map(k => stop(22.2, c => { c.wet = WEATHER[k].wet; c.snow = WEATHER[k].snow; })); t.diagnostic(`from 80 km/h: dry ${dry.toFixed(1)} m, light rain ${light.toFixed(1)}, storm ${storm.toFixed(1)}, snow ${snow.toFixed(1)}`); assert.ok(dry < light && light < storm && storm < snow, `${dry} ${light} ${storm} ${snow}`); assert.ok(snow < dry * 2.5);
});
test('standing water costs grip, and more the faster the car goes', t => {
  const lost = (v: number) => stop(v, c => { c.wet = 1; c.puddle = () => 1; }) / stop(v, c => { c.wet = 1; }), slow = lost(8), fast = lost(30); t.diagnostic(`stopping distance in deep water: ${slow.toFixed(2)} times as far from 29 km/h, ${fast.toFixed(2)} from 108 km/h`); assert.ok(fast > 1.12 && fast > slow, `${slow} ${fast}`);
});
test('water under the left wheels only pulls the car to the left', () => {
  car.wet = 1; car.puddle = x => x < 0 ? 1 : 0; start(at, st, 100, 25); for (let i = 0; i < 120; i++) { car.update(DT, { steer: 0, throttle: 0, brake: 0, handbrake: false }); world.step(); } assert.ok(car.water[0] === 1 && car.water[1] === 0 && car.water[2] === 1); assert.ok(car.body.translation().x < -0.03, `${car.body.translation().x}`);
});
test('choices from when there were more kinds of rain still work', () => { assert.deepEqual(['drizzle', 'light', 'moderate', 'heavy', 'storm', 'snow', 'clear', 'hail', undefined].map(asWeather), ['light', 'light', 'light', 'storm', 'storm', 'snow', 'clear', null, null]); });

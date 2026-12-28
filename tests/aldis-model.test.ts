import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const file = readFileSync(new URL('../models/aldis/aldis.glb', import.meta.url)), gltf = JSON.parse(file.toString('utf8', 20, 20 + file.readUInt32LE(12)));
const node = (name: string) => { const n = gltf.nodes.find((x: { name: string }) => x.name === name); assert.ok(n, `no ${name}`); return n; };

test('the low-poly Aldis keeps to its budget of 400 to 800 triangles, with one texture and one UV set', () => {
  let tris = 0; for (const m of gltf.meshes) for (const p of m.primitives) { tris += gltf.accessors[p.indices].count / 3; assert.ok('TEXCOORD_0' in p.attributes && !('TEXCOORD_1' in p.attributes)); }
  // Every wheel has a mesh of its own, so this is the whole car.
  assert.equal(gltf.nodes.filter((n: { mesh?: number }) => n.mesh !== undefined).length, gltf.meshes.length);
  assert.ok(tris >= 400 && tris <= 800, `${tris} triangles`); assert.equal(gltf.images.length, 1);
});

test('the parts the game moves are separate, with the nose at -Z and the wheels hung at their hubs', () => {
  for (const n of ['Body', 'Glass', 'Trim', 'Bumper_Front', 'Bumper_Rear', 'Mirror_L', 'Mirror_R', 'Lights_Front', 'Lights_Rear']) node(n);
  for (const [n, x, z] of [['Wheel_FL', -1, -1], ['Wheel_FR', 1, -1], ['Wheel_RL', -1, 1], ['Wheel_RR', 1, 1]] as const) {
    const t = node(n).translation; assert.ok(Math.abs(t[0] - x * 0.772) < 1e-3 && Math.abs(t[1] - 0.33) < 1e-3 && Math.abs(t[2] - z * 1.35) < 1e-3, `${n} is at ${t}`);
  }
});

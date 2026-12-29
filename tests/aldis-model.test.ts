import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const file = readFileSync(new URL('../models/aldis/aldis.glb', import.meta.url)), gltf = JSON.parse(file.toString('utf8', 20, 20 + file.readUInt32LE(12)));
const node = (name: string) => { const n = gltf.nodes.find((x: { name: string }) => x.name === name); assert.ok(n, `no ${name}`); return n; };
/** Parts that start hidden, until a panel opens or the car rolls over. */
const INSIDE = ['Engine_Bay', 'Engine', 'Engine_Hybrid', 'Boot_Bay', 'Behind_Front', 'Behind_Rear', 'Underside_Detail'];

test('the low-poly Aldis keeps to its budget: about 850 triangles to drive past, 1700 with everything open', () => {
  let shown = 0, all = 0;
  for (const n of gltf.nodes) { if (n.mesh === undefined) continue; for (const p of gltf.meshes[n.mesh].primitives) { const t = gltf.accessors[p.indices].count / 3; all += t; if (!INSIDE.includes(n.name)) shown += t; assert.ok('TEXCOORD_0' in p.attributes && !('TEXCOORD_1' in p.attributes)); } }
  assert.ok(shown >= 400 && shown <= 850, `${shown} triangles shown`); assert.ok(all <= 1700, `${all} triangles in all`);
  assert.equal(gltf.images.length, 2); // the car's sheet and the plate
});

test('the parts the game moves are separate, with the nose at -Z and the wheels hung at their hubs', () => {
  for (const n of ['Body', 'Glass', 'Trim', 'Bumper_Front', 'Bumper_Rear', 'Mirror_L', 'Mirror_R', 'Lights_Front', 'Lights_Rear', ...INSIDE]) node(n);
  for (const [n, x, z] of [['Wheel_FL', -1, -1], ['Wheel_FR', 1, -1], ['Wheel_RL', -1, 1], ['Wheel_RR', 1, 1]] as const) {
    const t = node(n).translation; assert.ok(Math.abs(t[0] - x * 0.772) < 1e-3 && Math.abs(t[1] - 0.33) < 1e-3 && Math.abs(t[2] - z * 1.35) < 1e-3, `${n} is at ${t}`);
  }
});

test('the bonnet and boot lid hinge at the glass, and each plate goes with its panel', () => {
  const [, by, bz] = node('Bonnet').translation, [, ly, lz] = node('Boot_Lid').translation;
  assert.ok(by > 0.9 && bz < -0.9 && bz > -1.2, `bonnet hinge at ${by}, ${bz}`); assert.ok(ly > 1 && lz > 1.7 && lz < 2, `boot hinge at ${ly}, ${lz}`);
  for (const [plate, panel] of [['Plate_Front', 'Bumper_Front'], ['Plate_Rear', 'Boot_Lid']]) assert.ok(node(panel).children?.includes(gltf.nodes.indexOf(node(plate))), `${plate} is not on ${panel}`);
});

for (const id of ['kross', 'cyvic', 'jass', 'fread', 'vesel', 'kamry', 'harryer', 'pryus', 'sienda', 'vyos', 'wysh', 'konna', 'konna_ev', 'pryus50', 'ioneq', 'esix', 'latytude', 'eklass', 'ng5', 'nowa', 'vellfyre', 'vyano', 'aldis170', 'hyace', 'hyace300', 'hylux', 'cyvicfe', 'cyvicfc', 'vesel2', 'krv']) test(`the low-poly ${id} keeps to its budget, has the same moving parts, and is the file the world package serves`, () => {
  const at = (p: string) => readFileSync(new URL(p, import.meta.url)), own = at(`../models/${id}/${id}.glb`), k = JSON.parse(own.toString('utf8', 20, 20 + own.readUInt32LE(12)));
  const find = (name: string) => { const n = k.nodes.find((x: { name: string }) => x.name === name); assert.ok(n, `no ${name}`); return n; };
  const { wheelbase } = JSON.parse(at(`../models/${id}/fit.json`).toString('utf8'));
  let shown = 0, all = 0;
  for (const n of k.nodes) { if (n.mesh === undefined) continue; for (const p of k.meshes[n.mesh].primitives) { const t = k.accessors[p.indices].count / 3; all += t; if (!INSIDE.includes(n.name)) shown += t; } }
  assert.ok(shown <= 1200, `${shown} triangles shown`); assert.ok(all <= 1950, `${all} triangles in all`);
  for (const n of ['Body', 'Glass', 'Bonnet', 'Boot_Lid', 'Bumper_Front', 'Bumper_Rear', 'Mirror_L', 'Mirror_R']) find(n);
  for (const [n, x, z] of [['Wheel_FL', -1, -1], ['Wheel_FR', 1, -1], ['Wheel_RL', -1, 1], ['Wheel_RR', 1, 1]] as const) { const t = find(n).translation; assert.ok(Math.sign(t[0]) === x && Math.abs(t[2] - z * wheelbase / 2) < 0.02, `${n} is at ${t}`); }
  assert.ok(own.equals(at(`../node_modules/@thebooleanjulian/world/public/models/${id}.glb`)), 'copy the rebuilt file to the world package');
});

test('the taxi sign is light, has a painted housing and one lit face, and is the file the world package serves', () => {
  const at = (p: string) => readFileSync(new URL(p, import.meta.url)), own = at('../models/taxi_sign/taxi_sign.glb'), k = JSON.parse(own.toString('utf8', 20, 20 + own.readUInt32LE(12)));
  const count = (name: string) => k.meshes[0].primitives.filter((p: { material: number }) => k.materials[p.material].name === name).reduce((n: number, p: { indices: number }) => n + k.accessors[p.indices].count / 3, 0);
  assert.equal(count('Display'), 2); assert.ok(count('Body') > 0 && count('Body') + count('Trim') + count('Display') <= 150);
  assert.ok(own.equals(at('../node_modules/@thebooleanjulian/world/public/models/taxi_sign.glb')), 'copy the rebuilt file to the world package');
});

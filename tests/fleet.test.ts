import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { humFor } from '@thebooleanjulian/world/audio/carsound.ts';
import { build } from '@thebooleanjulian/world/traffic/bodies.ts';
import { DESIGNS, pick, size, type Group } from '@thebooleanjulian/world/traffic/designs.ts';
import { KINDS } from '@thebooleanjulian/world/traffic/traffic.ts';

const GROUPS: Group[] = ['saloon', 'suv', 'mpv', 'van', 'lorry', 'bus'];

test('at least ten models in every traffic group, each with its own name', () => {
  for (const g of GROUPS) assert.ok(DESIGNS.filter(d => d.group === g).length >= 10, g);
  assert.deepEqual(KINDS.map(k => k.id).sort(), [...GROUPS].sort());
  assert.equal(new Set(DESIGNS.map(d => d.id)).size, DESIGNS.length); assert.equal(new Set(DESIGNS.map(d => d.name)).size, DESIGNS.length);
  assert.ok(Math.abs(KINDS.reduce((a, k) => a + k.share, 0) - 1) < 1e-9);
});

test('the names are made up: no real maker or model name appears', () => {
  const real = ['Toyota', 'Honda', 'Mercedes', 'Benz', 'BMW', 'Tesla', 'BYD', 'Mazda', 'Hyundai', 'Kia', 'Nissan', 'Isuzu', 'Hino', 'Mitsubishi', 'Fuso', 'Scania', 'Volvo', 'MAN', 'Ford', 'Maxus', 'Yutong', 'Alexander Dennis',
    'Corolla', 'Altis', 'Civic', 'Prius', 'Jazz', 'Fit', 'Dolphin', 'Seal', 'Sealion', 'Atto', 'Model', 'Avante', 'Elantra', 'Vezel', 'Harrier', 'Kona', 'Sienta', 'Freed', 'Alphard', 'Noah', 'Wish', 'Serena', 'Odyssey',
    'Carnival', 'Staria', 'Hiace', 'Urvan', 'Caravan', 'TownAce', 'Hilux', 'D-Max', 'Triton', 'Ranger', 'Sprinter', 'eDeliver', 'Elf', 'Dutro', 'Canter', 'Dyna', 'Forward', 'Fighter', 'Giga', 'Citaro', 'Enviro', 'Coaster', 'CX-5', 'X1', 'GLC', 'Porsche', 'Carrera', 'Cayman', 'Taycan', 'Ferrari', 'Tributo', 'Roma', 'Lamborghini', 'Huracan', 'McLaren', '720S', 'Aston', 'Martin', 'Vantage', 'Lotus', 'Emira', 'AMG'];
  for (const d of DESIGNS) for (const w of real) assert.ok(!new RegExp(`(^|[^A-Za-z])${w}([^A-Za-z]|$)`, 'i').test(d.name), `${d.name} contains ${w}`);
});

test('every model builds a clean body of about its real size', () => {
  for (const d of DESIGNS) {
    const s = build(d.body), dims = size(d), box = new THREE.Box3();
    for (const [k, g] of Object.entries(s)) { if (!g) continue;
      const p = g.attributes.position; assert.ok(p.count > 0, `${d.id} has no ${k}`);
      for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); assert.ok(Number.isFinite(x + y + z), `${d.id} ${k} has a bad point`); box.expandByPoint(new THREE.Vector3(x, y, z)); }
      if (k !== 'paint' && k !== 'trim') assert.ok(!g.attributes.color, `${d.id} ${k} should take its colour from the material`);
    }
    const len = box.max.z - box.min.z, wide = box.max.x - box.min.x, tall = box.max.y;
    assert.ok(Math.abs(len - dims.length) < 0.25, `${d.id} is ${len.toFixed(2)} m long, not ${dims.length}`);
    assert.ok(wide > dims.width - 0.1 && wide < dims.width + 0.75, `${d.id} is ${wide.toFixed(2)} m wide, not ${dims.width}`);
    assert.ok(Math.abs(tall - dims.height) < 0.2, `${d.id} is ${tall.toFixed(2)} m tall, not ${dims.height.toFixed(2)}`);
    assert.ok(box.min.y > -0.01, `${d.id} goes below the road`);
  }
});

test('electric cars and hybrids are in the line-up, and each sounds like what drives it', () => {
  const cars = DESIGNS.filter(d => ['saloon', 'suv', 'mpv', 'van'].includes(d.group));
  assert.ok(cars.filter(d => d.power === 'ev').length >= 6); assert.ok(cars.filter(d => d.power === 'hybrid').length >= 6);
  assert.equal(humFor('diesel', 20), 1); assert.equal(humFor('ev', 25), 2); assert.equal(humFor('hybrid', 8), 2); assert.equal(humFor('hybrid', 25), 0); assert.equal(humFor('petrol', 5), 0);
});

test('models turn up as often as their weight says', () => {
  for (const g of GROUPS) {
    const list = DESIGNS.filter(d => d.group === g), total = list.reduce((a, d) => a + d.weight, 0), seen = new Map<string, number>();
    for (let i = 0; i < 4000; i++) { const d = pick(g, (i + 0.5) / 4000); assert.equal(d.group, g); seen.set(d.id, (seen.get(d.id) ?? 0) + 1); }
    for (const d of list) assert.ok(Math.abs((seen.get(d.id) ?? 0) / 4000 - d.weight / total) < 0.01, `${d.id} in ${g}`);
  }
});

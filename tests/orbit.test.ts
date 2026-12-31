import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import PLAN from '../models/garage/plan.json' with { type: 'json' };
import { NOSE, reachAt, shoot, type Free, type Shot, type Size } from '../src/game/orbit.ts';
import { RIDES, specOf, type Ride } from '../src/vehicle/garage.ts';

type V = [number, number, number];
/** The triangles of the garage screen's room, by material, in the measure of models/garage. */
const { tris, bytes, images } = (() => {
  const f = readFileSync(new URL('../models/garage/interior.glb', import.meta.url)), n = f.readUInt32LE(12), j = JSON.parse(f.subarray(20, 20 + n).toString()), bin = f.subarray(28 + n), tris: { mat: string; p: V[] }[] = [];
  const read = (k: number) => { const a = j.accessors[k], b = j.bufferViews[a.bufferView], at = (b.byteOffset ?? 0) + (a.byteOffset ?? 0), wide = a.type === 'VEC3' ? 3 : 1, size = a.componentType === 5123 ? 2 : 4; return Array.from({ length: a.count * wide }, (_, i) => { const o = at + i * size; return a.componentType === 5126 ? bin.readFloatLE(o) : a.componentType === 5125 ? bin.readUInt32LE(o) : bin.readUInt16LE(o); }); };
  for (const o of j.nodes) for (const p of j.meshes[o.mesh].primitives) { const q = read(p.attributes.POSITION), i = read(p.indices); for (let k = 0; k < i.length; k += 3) tris.push({ mat: j.materials[p.material].name, p: [0, 1, 2].map(e => { const v = i[k + e] * 3; return [q[v], -q[v + 2], q[v + 1]] as V; }) }); }
  return { tris, bytes: f.length, images: (j.images ?? []).length };
})();
const solid = tris.filter(t => t.mat !== 'Floor' && t.mat !== 'Wash');
/** As big as the garage takes it to be: see room.aim in main.ts. */
const sizeOf = (r: Ride): Size => { const { length, width, height } = specOf(r).body; return { length, width, height: r.design ? height : 1.45 }; };
const SIZES = [...new Map(RIDES.map(r => { const { length, width, height } = sizeOf(r); return [[length, width, height].join(), { id: r.id, size: { length, width, height } }] as const; })).values()];
const SCREENS: { name: string; aspect: number; free: Free }[] = [{ name: 'wide', aspect: 1704 / 923, free: { left: 0, right: 1, top: 0.07, bottom: 0.68 } }, { name: 'phone upright', aspect: 390 / 844, free: { left: 0, right: 1, top: 0.07, bottom: 0.56 } }, { name: 'phone on its side', aspect: 844 / 390, free: { left: 0.36, right: 1, top: 0.14, bottom: 0.86 } }];
const TURN = Math.PI * 2, sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
/** The corners of a vehicle where it stands. */
const corners = (s: Size): V[] => { const nx = Math.sin(NOSE), ny = -Math.cos(NOSE), out: V[] = []; for (const a of [-1, 1]) for (const b of [-1, 1]) for (const z of [0.05, s.height]) out.push([(nx * a * s.length + ny * b * s.width) / 2, (ny * a * s.length - nx * b * s.width) / 2, z]); return out; };
/** Where a point lies in the picture, as shares of its width and height from the top left. */
const seen = (f: Shot, aspect: number, p: V) => { const [dx, dy, dz] = sub(p, [f.x, f.y, f.z]), cy = Math.cos(f.yaw), sy = Math.sin(f.yaw), d = dx * sy + dy * cy, t = Math.tan((f.fov * Math.PI) / 360); return { d, x: 0.5 + (dx * cy - dy * sy) / d / t / aspect / 2, y: 0.5 - (dz / d / t - f.shift) / 2 }; };

test('the garage room has the size it was given, no pictures, and stays small enough for a phone', () => {
  for (const [k, lo, hi] of [[0, -15, 15], [1, -15, 15], [2, 0, 10]]) { const v = tris.filter(t => t.mat === 'Room').flatMap(t => t.p.map(p => p[k])); assert.ok(Math.abs(Math.min(...v) - lo) < 0.35 && Math.abs(Math.max(...v) - hi) < 0.35, `${k}: ${Math.min(...v)} to ${Math.max(...v)}`); }
  console.log(`${tris.length} triangles, ${(bytes / 1024).toFixed(0)} KB`); assert.ok(tris.length < 15000 && bytes < 700 * 1024); assert.equal(images, 0); assert.ok(new Set(tris.map(t => t.mat)).size <= 5, 'few draws');
});
test('every vehicle stands on open floor, a metre and more clear of everything, with nothing marked round it', () => {
  const far = Math.max(...SIZES.map(s => Math.hypot(s.size.length, s.size.width) / 2)); assert.ok(far > 6, 'the longest are there');
  for (const { mat, p } of solid) { if (Math.min(...p.map(v => v[2])) > 4.6) continue; const x = Math.max(Math.min(...p.map(v => v[0])), Math.min(0, Math.max(...p.map(v => v[0])))), y = Math.max(Math.min(...p.map(v => v[1])), Math.min(0, Math.max(...p.map(v => v[1])))); assert.ok(Math.hypot(x, y) > far + 1, `${mat} at ${p[0].map(v => v.toFixed(1))}`); }
  // The floor is the same all over: squares of concrete and their seams.
  assert.ok(tris.filter(t => t.mat === 'Floor').every(t => t.p.every(v => Math.abs(v[2]) < 0.001)));
});
test('wherever the view is turned, the camera stands clear of walls, lifts, the office and all that is in the room', () => {
  const cells = new Map<string, V[][]>(), R = 0.4; for (const { p } of solid) { const lo = [0, 1, 2].map(k => Math.floor(Math.min(...p.map(v => v[k])) - R)), hi = [0, 1, 2].map(k => Math.floor(Math.max(...p.map(v => v[k])) + R)); if (lo[2] > 4) continue; for (let x = lo[0]; x <= hi[0]; x++) for (let y = lo[1]; y <= hi[1]; y++) for (let z = lo[2]; z <= Math.min(4, hi[2]); z++) { const k = `${x},${y},${z}`; if (!cells.has(k)) cells.set(k, []); cells.get(k)!.push(p); } }
  /** How far a point is from a triangle. */
  const gap = (q: V, [a, b, c]: V[]) => { const n = cross(sub(b, a), sub(c, a)), nn = dot(n, n); if (nn > 1e-12 && [[a, b], [b, c], [c, a]].every(([u, v]) => dot(cross(sub(v, u), sub(q, u)), n) >= 0)) return Math.abs(dot(sub(q, a), n)) / Math.sqrt(nn); return Math.min(...[[a, b], [b, c], [c, a]].map(([u, v]) => { const e = sub(v, u), t = Math.max(0, Math.min(1, dot(sub(q, u), e) / (dot(e, e) || 1))); return Math.hypot(...sub(q, [u[0] + e[0] * t, u[1] + e[1] * t, u[2] + e[2] * t])); })); };
  // Every spot it could stand at: near or far, low or high.
  for (let k = 0; k < 180; k++) { const a = (k / 180) * TURN, reach = reachAt(a); assert.ok(reach > 6.8, `only ${reach.toFixed(1)} m at ${k * 2} degrees`); for (let d = 2; ; d = Math.min(reach, d + 0.5)) { for (let z = 1; z < 4; z += 0.4) { const q: V = [Math.sin(a) * d, -Math.cos(a) * d, z]; for (const t of cells.get(q.map(Math.floor).join()) ?? []) assert.ok(gap(q, t) > R, `${gap(q, t).toFixed(2)} m from something at ${q.map(v => v.toFixed(1))}`); } if (d === reach) break; } }
  // And that is where it stands, for every vehicle.
  for (const { id, size } of SIZES) for (const { aspect, free } of SCREENS) for (const zoom of [0.65, 1, 1.5]) for (let k = 0; k < 36; k++) { const f = shoot(size, (k / 36) * TURN, zoom, aspect, free), d = Math.hypot(f.x, f.y); assert.ok(d <= reachAt(Math.atan2(f.x, -f.y)) + 1e-6 && f.z > 1 && f.z < 4, `${id} ${d} ${f.z}`); const [u, v] = [Math.abs(f.x * Math.sin(NOSE) - f.y * Math.cos(NOSE)), Math.abs(f.x * Math.cos(NOSE) + f.y * Math.sin(NOSE))]; assert.ok(u > size.length / 2 + 0.5 || v > size.width / 2 + 0.5, `${id}: the camera is in it`); }
});
test('nothing in the room comes between the camera and the vehicle, from any side', () => {
  const crosses = (a: V, b: V, [p, q, r]: V[]) => { const d = sub(b, a), e = sub(q, p), g = sub(r, p), h = cross(d, g), det = dot(e, h); if (Math.abs(det) < 1e-9) return false; const s = sub(a, p), u = dot(s, h) / det; if (u < 0 || u > 1) return false; const w = cross(s, e), v = dot(d, w) / det, t = dot(g, w) / det; return v >= 0 && u + v <= 1 && t > 0 && t < 1; };
  // Both ends of a line of sight lie within a circle round the middle, so only what reaches into that circle can cross it.
  const near = solid.map(t => ({ ...t, from: Math.min(...[[0, 1], [1, 2], [2, 0]].map(([i, j]) => { const a = t.p[i], b = t.p[j], ex = b[0] - a[0], ey = b[1] - a[1], u = Math.max(0, Math.min(1, -(a[0] * ex + a[1] * ey) / (ex * ex + ey * ey || 1))); return Math.hypot(a[0] + ex * u, a[1] + ey * u); })) })).sort((a, b) => a.from - b.from);
  for (const id of ['kross-18h', 'r1250-police-125', 'envyro-89d']) { const s = sizeOf(RIDES.find(r => r.id === id)!); for (const { aspect, free } of SCREENS) for (let k = 0; k < 45; k++) { const f = shoot(s, (k / 45) * TURN, 1, aspect, free), eye: V = [f.x, f.y, f.z], far = Math.max(Math.hypot(f.x, f.y), Math.hypot(s.length, s.width) / 2); for (const t of near) { if (t.from > far) break; for (const c of corners(s)) assert.ok(!crosses(eye, c, t.p), `${id} is behind ${t.mat} at ${t.p[0].map(v => v.toFixed(1))}, seen from ${k * 8} degrees`); } } }
});
test('every vehicle fits in the free part of the picture from every side, on a wide screen and on a phone held either way, and fills a good part of it', () => {
  let widest = 0; for (const { id, size } of SIZES) for (const { name, aspect, free } of SCREENS) { let most = 0; for (let k = 0; k < 72; k++) {
    const f = shoot(size, (k / 72) * TURN, 1, aspect, free), at = corners(size).map(p => seen(f, aspect, p)); widest = Math.max(widest, f.fov); let l = 1, r = 0, t = 1, b = 0; for (const q of at) { assert.ok(q.d > 0.3, `${id} is behind the camera`); l = Math.min(l, q.x); r = Math.max(r, q.x); t = Math.min(t, q.y); b = Math.max(b, q.y); }
    assert.ok(l > free.left - 0.005 && r < free.right + 0.005 && t > free.top - 0.005 && b < free.bottom + 0.005, `${id} on a ${name} screen at ${k * 5} degrees: across ${l.toFixed(3)} to ${r.toFixed(3)}, down ${t.toFixed(3)} to ${b.toFixed(3)}`); most = Math.max(most, (r - l) / (free.right - free.left), (b - t) / (free.bottom - free.top)); }
  assert.ok(most > 0.6, `${id} is small on a ${name} screen: ${most.toFixed(2)}`); } console.log(`the widest lens is ${widest.toFixed(0)} degrees`);
});
test('the view turns all the way round without a jump, and ends where it began', () => {
  for (const id of ['kross-18h', 'envyro-89d', 'escooter']) { const s = sizeOf(RIDES.find(r => r.id === id)!); for (const { name, aspect, free } of SCREENS) {
    const at = (k: number) => shoot(s, (k / 720) * TURN, 1, aspect, free), a = at(0), z = at(720); for (const k of ['x', 'y', 'z', 'shift', 'fov'] as const) assert.ok(Math.abs(a[k] - z[k]) < 1e-6, k); let round = 0;
    for (let k = 0, was = a; k < 720; k++) { const f = at(k + 1), turned = Math.atan2(Math.sin(f.yaw - was.yaw), Math.cos(f.yaw - was.yaw)); assert.ok(Math.hypot(f.x - was.x, f.y - was.y, f.z - was.z) < 0.3 && Math.abs(turned) < 0.05 && Math.abs(Math.tan(f.fov * Math.PI / 360) / Math.tan(was.fov * Math.PI / 360) - 1) < 0.05, `${id} on a ${name} screen jumps at ${k / 2} degrees: ${Math.hypot(f.x - was.x, f.y - was.y).toFixed(2)} m, ${turned.toFixed(3)}, ${(f.fov - was.fov).toFixed(2)}`); round += turned; was = f; }
    assert.ok(Math.abs(Math.abs(round) - TURN) < 1e-6, 'once round'); } }
});
test('moving nearer or further off changes the distance and not the lens', () => {
  const s = { length: 4.5, width: 1.8, height: 1.6 }, { aspect, free } = SCREENS[0], [near, usual, far] = [0.65, 1, 1.5].map(z => shoot(s, 0, z, aspect, free)); assert.ok(Math.hypot(near.x, near.y) < Math.hypot(usual.x, usual.y) && Math.hypot(usual.x, usual.y) < Math.hypot(far.x, far.y)); assert.equal(near.fov, usual.fov); assert.equal(far.fov, usual.fov);
});
test('the camera keeps clear of what the plan says is in the room', () => { for (const [x0, x1, y0, y1] of PLAN.inside.keep) assert.ok(x0 < x1 && y0 < y1 && !(x0 < 0 && x1 > 0 && y0 < 0 && y1 > 0)); });

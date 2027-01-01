import { test } from 'node:test';
import assert from 'node:assert/strict';
import { reachAt } from '../src/game/orbit.ts';
import { caster, cross, dot, sub, trisOf, type Tri, type V } from './glb.ts';

/* The game draws a face only from its front. One that was put together the wrong way round is missing where it should be seen, and what lies behind it shows.
   So from wherever the camera can be, the first thing on any line of sight has to be the front of a face. */
/** Seen from its front, or so nearly from the side that there is nothing of it to see. */
const facing = (t: Tri, way: V) => { const n = cross(sub(t.p[1], t.p[0]), sub(t.p[2], t.p[0])); return dot(n, way) < 0.1 * Math.hypot(...n); };
const middle = ([a, b, c]: V[]): V => [0, 1, 2].map(k => (a[k] + b[k] + c[k]) / 3) as V;
/** What is wrong as seen from these places: faces seen from behind, by where they are, and lines of sight that meet nothing. `one` are the faces drawn from their front only. */
function faults(tris: Tri[], eyes: V[], one: (t: Tri) => boolean, closed: boolean) {
  const cast = caster(tris), behind = new Map<Tri, V>(), out: string[] = [], way = (a: V, b: V): V => { const d = sub(b, a), l = Math.hypot(...d); return d.map(v => v / l) as V; };
  for (const eye of eyes) {
    for (const t of tris) { if (behind.has(t) || !one(t)) continue; const w = way(eye, middle(t.p)); if (facing(t, w)) continue; const { at } = cast(eye, w); if (at.includes(t) && !at.some(o => !one(o) || facing(o, w))) behind.set(t, eye); }
    // All round, evenly.
    if (closed) for (let k = 0; k < 6000; k++) { const z = 1 - (2 * k + 1) / 6000, r = Math.sqrt(1 - z * z), a = k * 2.399963; const w: V = [Math.cos(a) * r, Math.sin(a) * r, z]; if (cast(eye, w).far === Infinity) out.push(`from ${eye.map(v => v.toFixed(1))} towards ${w.map(v => v.toFixed(2))}`); }
  }
  return { behind: [...behind].map(([t, eye]) => `${t.name} ${t.mat} at ${middle(t.p).map(v => v.toFixed(2))}, seen from ${eye.map(v => v.toFixed(1))}`), out };
}
const report = (l: string[]) => `${l.length}: ${l.slice(0, 12).join('; ')}`;

test('nothing in the garage room is inside out, and there is no way to see out of it', () => {
  // Glass is made with two sides, and the light on the floor lies on the floor.
  const tris = trisOf('interior.glb').tris.filter(t => t.mat !== 'Pane' && t.mat !== 'Wash'), eyes: V[] = [];
  for (let k = 0; k < 24; k++) { const a = (k / 24) * Math.PI * 2, d = reachAt(a) * (k % 2 ? 1 : 0.6); eyes.push([Math.sin(a) * d, -Math.cos(a) * d, [1.05, 2, 3.8][k % 3]]); }
  // Doors seen low and from near their feet.
  for (const x of [-3.35, 3.35, 9.95]) eyes.push([x * 0.9, -12.5, 1.05]);
  const f = faults(tris, eyes, () => true, true); assert.equal(f.behind.length, 0, `seen from behind, ${report(f.behind)}`); assert.equal(f.out.length, 0, `nothing there, ${report(f.out)}`);
});
test('nothing in the building by the road is inside out, from the street or from its floor, with the doors up or down', () => {
  // The game draws its Room from both sides: see Depot.wear.
  const all = trisOf('garage.glb').tris.filter(t => !['Pane', 'Glass', 'Wash', 'Sign'].includes(t.mat)), open = all.filter(t => !/^Shutter/.test(t.name)), one = (t: Tri) => t.mat !== 'Room';
  const inside: V[] = []; for (const x of [-4.5, 0, 6, 11]) for (const y of [-12, -5, 1.5]) inside.push([x, y, 1.3 + ((x + y + 40) % 3)]);
  const round: V[] = Array.from({ length: 20 }, (_, k) => { const a = (k / 20) * Math.PI * 2; return [Math.sin(a) * 32, -Math.cos(a) * 32, [1.6, 5, 22][k % 3]]; });
  for (const [what, tris, eyes] of [['doors up', open, [...inside, ...round]], ['doors down', all, [...inside, ...round]]] as const) { const f = faults(tris, [...eyes], one, false); assert.equal(f.behind.length, 0, `${what}, seen from behind, ${report(f.behind)}`); }
});

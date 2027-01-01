import * as THREE from 'three';
import { frameAt, levelAt, type Strip } from '@thebooleanjulian/world/roads/strip.ts';
import { laneAt } from '@thebooleanjulian/world/traffic/traffic.ts';
import { gate } from './gate.ts';
import { TUTORIAL, type TutorialTarget } from './tutorial.ts';

const CYAN = 0x00e5ff, LANE = 3.6;
/** Metres right of the road's middle for a lane counted from the middle one; the tutorial's road has three. Lanes are numbered from the median, on the right. */
export const laneSide = (st: Strip, s: number, side: number) => laneAt(st, s, 1 - side);

/** Paint on the road that follows its bends and slopes, `from` to `to` metres along it and `a` to `b` metres right of its middle. */
function paint(st: Strip, from: number, to: number, a: number, b: number, opacity: number): THREE.Mesh {
  const n = Math.max(1, Math.ceil((to - from) / 4)), at: number[] = [], index: number[] = [];
  for (let i = 0; i <= n; i++) { const f = frameAt(st, from + ((to - from) * i) / n); for (const k of [a, b]) { const x = f.x - f.tz * k, z = f.z + f.tx * k; at.push(x, levelAt(st, f, x, z) + 0.04, z); } if (i) { const q = i * 2; index.push(q - 2, q - 1, q, q - 1, q + 1, q); } }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); geo.setIndex(index);
  return new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: CYAN, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -4 }));
}

/** A lit arch over one lane, high enough for a bus. */
function arch(st: Strip, s: number, side: number): THREE.Group {
  const f = frameAt(st, s), k = laneSide(st, s, side), x = f.x - f.tz * k, z = f.z + f.tx * k, g = new THREE.Group(), lit = new THREE.MeshBasicMaterial({ color: CYAN, toneMapped: false }), high = 5;
  const add = (w: number, h: number, dx: number, y: number) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.35), lit); o.position.set(dx, y, 0); g.add(o); };
  for (const e of [-1, 1]) add(0.35, high, e * LANE / 2, high / 2); add(LANE + 0.35, 0.35, 0, high);
  g.position.set(x, levelAt(st, f, x, z), z); g.rotation.y = Math.atan2(-f.tx, -f.tz); return g;
}

/** What stands on the road for a target. `start` is where the mission begins along the strip. Free it with scrap(). */
export function marksFor(st: Strip, start: number, t: TutorialTarget): THREE.Group {
  const s = start + t.at, out = new THREE.Group();
  if (t.kind === 'gate') out.add(gate(st, s, 'SET OFF'));
  else if (t.kind === 'finish') out.add(gate(st, s, 'FINISH'));
  else if (t.kind === 'arch') { const k = laneSide(st, s, t.side); out.add(arch(st, s, t.side), paint(st, s - 40, s, k - 1.1, k + 1.1, 0.35)); }
  else { const half = frameAt(st, s).half - 0.6, end = s + TUTORIAL.box; out.add(gate(st, end, 'STOP'), paint(st, s, end, -half, half, 0.3), paint(st, s, s + 0.8, -half, half, 0.9)); }
  return out;
}

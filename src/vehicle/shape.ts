import * as THREE from 'three';

export type P = [number, number, number];
/** Reads a smooth curve through [position, value] keys. */
export function curve(keys: [number, number][], x: number): number {
  if (x <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) if (x <= keys[i][0]) { const [a, va] = keys[i - 1], [b, vb] = keys[i], t = (x - a) / (b - a); return va + (vb - va) * t * t * (3 - 2 * t); }
  return keys[keys.length - 1][1];
}
/** Skins a surface over rows of points (each row runs from the right, over the top, to the left; rows go nose to tail). */
export function skin(rows: P[][], pick: (row: number, col: number) => number, mats: THREE.Material[]): THREE.Mesh {
  const n = rows[0].length, groups: number[][] = mats.map(() => []);
  for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < n - 1; j++) { const a = i * n + j, c = a + n; groups[pick(i, j)].push(a, a + 1, c, a + 1, c + 1, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(rows.flat(2), 3)); g.setIndex(groups.flat());
  let from = 0; groups.forEach((x, k) => { g.addGroup(from, x.length, k); from += x.length; }); g.computeVertexNormals();
  const m = new THREE.Mesh(g, mats); m.castShadow = true; return m;
}
/** Mirrors half a cross-section (right side, bottom to top centre) into a full row. */
export const mirror = (half: [number, number][], z: number): P[] => [...half.map(([x, y]): P => [x, y, z]), ...half.slice(0, -1).reverse().map(([x, y]): P => [-x, y, z])];

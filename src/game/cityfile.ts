import type { Source } from './netfile.ts';
// The packed buildings: a JSON header, then whole numbers in decimetres. tools/build-buildings.ts writes it and the game reads it.
export const KIND = { flats: 0, house: 1, office: 2, works: 3, plain: 4, canopy: 5 } as const;
/** ring: x, z pairs in game space, anticlockwise seen from above in x, z. seen: the height comes from the map, not from an estimate. */
export interface Building { kind: number; height: number; seen: boolean; ring: number[] }
interface CityHeader { version: number; source: Source; count: number; points: number }

export function packCity(source: Source, list: Building[]): Uint8Array<ArrayBuffer> {
  const points = list.reduce((s, b) => s + b.ring.length / 2, 0); let text = JSON.stringify({ version: 1, source, count: list.length, points } satisfies CityHeader); while ((text.length + 4) % 4) text += ' ';
  const head = new TextEncoder().encode(text); if (head.length !== text.length) throw new Error('The header must be plain ASCII');
  const at = 4 + head.length, out = new Uint8Array(at + list.length * 14 + points * 4), v = new DataView(out.buffer); v.setUint32(0, head.length, true); out.set(head, 4); let q = at + list.length * 14;
  list.forEach((b, i) => { const o = at + i * 14, n = b.ring.length / 2; let x = Math.round(b.ring[0] * 10), z = Math.round(b.ring[1] * 10); v.setInt32(o, x, true); v.setInt32(o + 4, z, true); v.setUint16(o + 8, Math.round(b.height * 10), true); v.setUint16(o + 10, n, true); v.setUint8(o + 12, b.kind); v.setUint8(o + 13, b.seen ? 1 : 0);
    for (let k = 0; k < n; k++, q += 4) { const nx = Math.round(b.ring[k * 2] * 10), nz = Math.round(b.ring[k * 2 + 1] * 10); v.setInt16(q, nx - x, true); v.setInt16(q + 2, nz - z, true); x = nx; z = nz; } });
  return out;
}
export function unpackCity(buffer: ArrayBuffer): { source: Source; list: Building[] } {
  const v = new DataView(buffer), size = v.getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, size))) as CityHeader, at = 4 + size; if (head.version !== 1) throw new Error(`Unsupported building file version ${head.version}`);
  if (buffer.byteLength !== at + head.count * 14 + head.points * 4) throw new Error('The building file is incomplete'); let q = at + head.count * 14;
  return { source: head.source, list: Array.from({ length: head.count }, (_, i) => { const o = at + i * 14, n = v.getUint16(o + 10, true), ring: number[] = []; let x = v.getInt32(o, true), z = v.getInt32(o + 4, true);
    for (let k = 0; k < n; k++, q += 4) { x += v.getInt16(q, true); z += v.getInt16(q + 2, true); ring.push(x / 10, z / 10); } return { kind: v.getUint8(o + 12), height: v.getUint16(o + 8, true) / 10, seen: v.getUint8(o + 13) === 1, ring }; }) };
}

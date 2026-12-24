// The packed road network: a JSON header, then one column per property for every sample of every strip. Differences between
// neighbours are stored, which compress well. tools/build-network.ts writes it and the game reads it.
export interface Source { dataset: string; provider: string; timestamp: string; licence: string; licenceUrl: string; attributionUrl: string }
/** A stretch of a strip with one name. Slip roads have no road code. */
export interface Part { at: number; id: string; road: string }
export interface StripHead {
  id: string; kind: 'carriageway' | 'ramp' | 'turnaround'; n: number; x: number; z: number; parts: Part[];
  /** Where the ends lead: the strip's number, or -1 for a street, which is closed off. */
  from: number; to: number;
  /** Painted arrows, three numbers each: sample, lane from the median, and 1 ahead + 2 left + 4 right. */
  arrows: number[];
  /** Crosses another road on the level, so other traffic keeps away. */
  quiet?: boolean;
  /** A link across a street junction, from an exit to a slip road back up. A game device. */
  junction?: boolean;
}
export interface Exit { strip: number; to: number; s: number; side: -1 | 1; num: string; lines: [string, string]; ahead: [string, string]; closed: boolean }
export interface Header { version: number; source: Source; shift: [number, number]; strips: StripHead[]; exits: Exit[]; gantries: [number, number][];
  /** Where strips meet the streets: strip, 0 for its start or 1 for its end, and the map's node there. */
  tips?: [number, number, number, number][] }
export interface Columns { x: Float64Array; z: Float64Array; y: Float64Array; half: Float64Array; flags: Uint16Array; phase: Float64Array; median: Uint8Array }
export const FLAG = { wallL: 1, wallR: 2, dashL: 4, goreL: 8, dashR: 16, goreR: 32, roof: 64, deck: 128, median: 256, bareL: 512, bareR: 1024 };

const COLUMNS = 7, round = Math.round;
export function pack(head: Header, c: Columns): Uint8Array<ArrayBuffer> {
  const n = c.x.length, text = new TextEncoder().encode(JSON.stringify(head)), start = 4 + text.length + (text.length % 2), out = new Uint8Array(start + n * COLUMNS * 2), v = new DataView(out.buffer);
  v.setUint32(0, text.length, true); out.set(text, 4); const put = (col: number, i: number, value: number) => { if (value < -32768 || value > 65535) throw new Error(`Value ${value} does not fit column ${col}`); v.setUint16(start + (col * n + i) * 2, value & 0xffff, true); };
  let i = 0; for (const st of head.strips) { let x = round(st.x * 1000), z = round(st.z * 1000), y = 0; for (let k = 0; k < st.n; k++, i++) {
    const nx = round(c.x[i] * 1000), nz = round(c.z[i] * 1000), ny = round(c.y[i] * 1000); put(0, i, nx - x); put(1, i, nz - z); put(2, i, ny - y); x = nx; z = nz; y = ny;
    put(3, i, round(c.half[i] * 1000)); put(4, i, c.flags[i]); put(5, i, round(c.phase[i] * 50)); put(6, i, c.median[i]); } }
  return out;
}
export function unpack(buffer: ArrayBuffer): { head: Header; columns: Columns } {
  const v = new DataView(buffer), size = v.getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, size))) as Header; if (head.version !== 2) throw new Error(`Unsupported road network version ${head.version}`);
  const n = head.strips.reduce((s, r) => s + r.n, 0), start = 4 + size + (size % 2), f = () => new Float64Array(n), c: Columns = { x: f(), z: f(), y: f(), half: f(), flags: new Uint16Array(n), phase: f(), median: new Uint8Array(n) };
  if (buffer.byteLength !== start + n * COLUMNS * 2) throw new Error('The road network file is incomplete'); const at = (col: number, i: number) => start + (col * n + i) * 2;
  let i = 0; for (const st of head.strips) { let x = round(st.x * 1000), z = round(st.z * 1000), y = 0; for (let k = 0; k < st.n; k++, i++) {
    x += v.getInt16(at(0, i), true); z += v.getInt16(at(1, i), true); y += v.getInt16(at(2, i), true); c.x[i] = x / 1000; c.z[i] = z / 1000; c.y[i] = y / 1000;
    c.half[i] = v.getUint16(at(3, i), true) / 1000; c.flags[i] = v.getUint16(at(4, i), true); c.phase[i] = v.getUint16(at(5, i), true) / 50; c.median[i] = v.getUint16(at(6, i), true); } }
  return { head, columns: c };
}

// Reads the one kind of GeoTIFF the Copernicus terrain comes in: tiles of 32-bit floats, zipped, with the floating-point predictor.
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
export function readTiff(file) {
  const b = readFileSync(file); if (b.toString('latin1', 0, 2) !== 'II') throw new Error('Not a little-endian TIFF'); let at = b.readUInt32LE(4); const tag = {}, size = { 1: 1, 2: 1, 3: 2, 4: 4, 12: 8 };
  for (let n = b.readUInt16LE(at), i = 0; i < n; i++) { const o = at + 2 + i * 12, type = b.readUInt16LE(o + 2), c = b.readUInt32LE(o + 4), from = c * size[type] > 4 ? b.readUInt32LE(o + 8) : o + 8; tag[b.readUInt16LE(o)] = Array.from({ length: c }, (_, k) => type === 3 ? b.readUInt16LE(from + k * 2) : type === 4 ? b.readUInt32LE(from + k * 4) : type === 12 ? b.readDoubleLE(from + k * 8) : b[from + k]); }
  const [w] = tag[256], [h] = tag[257], [tw] = tag[322], [th] = tag[323], pred = tag[317]?.[0] ?? 1, out = new Float32Array(w * h), across = Math.ceil(w / tw); if (tag[258][0] !== 32 || ![8, 32946].includes(tag[259][0])) throw new Error('Unexpected TIFF format');
  tag[324].forEach((o, k) => { const d = inflateSync(b.subarray(o, o + tag[325][k])), row = tw * 4, x0 = (k % across) * tw, y0 = Math.floor(k / across) * th; const line = Buffer.alloc(row); for (let y = 0; y < th; y++) { const s = d.subarray(y * row, (y + 1) * row); if (pred === 3) { for (let i = 1; i < row; i++) s[i] = (s[i] + s[i - 1]) & 255; for (let i = 0; i < tw; i++) for (let q = 0; q < 4; q++) line[i * 4 + q] = s[(3 - q) * tw + i]; } else s.copy(line); if (y0 + y < h) for (let i = 0; i < tw && x0 + i < w; i++) out[(y0 + y) * w + x0 + i] = line.readFloatLE(i * 4); } });
  const [, , , lon, lat] = tag[33922]; return { w, h, lon, lat, dx: tag[33550][0], dy: tag[33550][1], data: out };
}

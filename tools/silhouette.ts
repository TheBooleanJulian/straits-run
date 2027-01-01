// Silhouette check for a vehicle render: how far its outline matches a reference picture, and where it does not.
//   node --experimental-strip-types tools/silhouette.ts reference.png render.png [diff.png]
// Prints the overlap (IoU) as JSON and, when a path is given, writes diff.png: grey where both are solid,
// red only in the reference, blue only in the render, white where neither is. Uses only Node's built-ins.
// Reads 8-bit PNGs that are not interlaced or palette-based. Both pictures must be the same size, on a solid background.
import { readFileSync, writeFileSync } from 'node:fs';
import { crc32, deflateSync, inflateSync } from 'node:zlib';
import { pathToFileURL } from 'node:url';

export type Image = { width: number; height: number; channels: number; data: Buffer };
export type Overlap = { iou: number; reference: number; render: number; onlyReference: number; onlyRender: number };

const SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
const CHANNELS: Record<number, number> = { 0: 1, 2: 3, 4: 2, 6: 4 }; // grey, RGB, grey+alpha, RGBA

export function decodePng(file: Buffer): Image {
  if (!file.subarray(0, 8).equals(SIGNATURE)) throw new Error('not a PNG file');
  let header: { width: number; height: number; depth: number; colour: number; interlace: number } | null = null;
  const idat: Buffer[] = [];
  for (let at = 8; at + 12 <= file.length;) {
    const length = file.readUInt32BE(at), type = file.toString('latin1', at + 4, at + 8);
    const body = file.subarray(at + 8, at + 8 + length);
    if (type === 'IHDR') header = { width: body.readUInt32BE(0), height: body.readUInt32BE(4), depth: body[8], colour: body[9], interlace: body[12] };
    else if (type === 'IDAT') idat.push(body);
    at += length + 12;
    if (type === 'IEND') break;
  }
  if (!header) throw new Error('PNG has no header');
  const { width, height, depth, colour, interlace } = header;
  const channels = CHANNELS[colour];
  if (!channels || depth !== 8 || interlace !== 0) throw new Error(`unsupported PNG: colour type ${colour}, bit depth ${depth}, interlace ${interlace}`);

  // Undo the per-row filters (PNG spec section 9).
  const stride = width * channels, raw = inflateSync(Buffer.concat(idat)), data = Buffer.alloc(height * stride);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    for (let x = 0; x < stride; x++) {
      const a = x >= channels ? data[y * stride + x - channels] : 0; // left
      const b = y > 0 ? data[(y - 1) * stride + x] : 0; // above
      const c = x >= channels && y > 0 ? data[(y - 1) * stride + x - channels] : 0; // above-left
      data[y * stride + x] = (raw[y * (stride + 1) + 1 + x] + predict(filter, a, b, c)) & 255;
    }
  }
  return { width, height, channels, data };
}

function predict(filter: number, a: number, b: number, c: number): number {
  switch (filter) {
    case 0: return 0;
    case 1: return a;
    case 2: return b;
    case 3: return (a + b) >> 1;
    case 4: {
      const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
      return pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
    }
    default: throw new Error(`bad PNG filter ${filter}`);
  }
}

// Writes 8-bit RGB, unfiltered rows.
export function encodePng(width: number, height: number, rgb: Buffer): Buffer {
  const row = width * 3, raw = Buffer.alloc(height * (row + 1));
  for (let y = 0; y < height; y++) rgb.copy(raw, y * (row + 1) + 1, y * row, (y + 1) * row);
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8; // bit depth
  header[9] = 2; // RGB
  return Buffer.concat([SIGNATURE, chunk('IHDR', header), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

function chunk(type: string, body: Buffer): Buffer {
  const head = Buffer.alloc(8), tail = Buffer.alloc(4);
  head.writeUInt32BE(body.length, 0);
  head.write(type, 4, 'latin1');
  tail.writeUInt32BE(crc32(Buffer.concat([Buffer.from(type, 'latin1'), body])) >>> 0, 0);
  return Buffer.concat([head, body, tail]);
}

function pixel(img: Image, p: number): [number, number, number, number] {
  const i = p * img.channels, d = img.data;
  if (img.channels <= 2) return [d[i], d[i], d[i], img.channels === 2 ? d[i + 1] : 255];
  return [d[i], d[i + 1], d[i + 2], img.channels === 4 ? d[i + 3] : 255];
}

// The background is the most common colour along the picture's edge, so a subject touching a corner doesn't skew it.
function background(img: Image): [number, number, number] {
  const { width: w, height: h } = img;
  const edge: number[] = [];
  for (let x = 0; x < w; x++) edge.push(x, (h - 1) * w + x);
  for (let y = 1; y < h - 1; y++) edge.push(y * w, y * w + w - 1);
  const counts = new Map<number, { n: number; rgb: [number, number, number] }>();
  for (const p of edge) {
    const [r, g, b] = pixel(img, p), key = (r << 16) | (g << 8) | b;
    const entry = counts.get(key);
    if (entry) entry.n++;
    else counts.set(key, { n: 1, rgb: [r, g, b] });
  }
  let best = { n: 0, rgb: [255, 255, 255] as [number, number, number] };
  for (const entry of counts.values()) if (entry.n > best.n) best = entry;
  return best.rgb;
}

// 1 where the picture differs from its background.
export function silhouette(img: Image, tolerance = 24): Uint8Array {
  const [bgR, bgG, bgB] = background(img);
  const mask = new Uint8Array(img.width * img.height);
  for (let p = 0; p < mask.length; p++) {
    const [r, g, b, a] = pixel(img, p);
    const differs = Math.max(Math.abs(r - bgR), Math.abs(g - bgG), Math.abs(b - bgB)) > tolerance;
    mask[p] = a >= 128 && differs ? 1 : 0;
  }
  return mask;
}

export function overlap(reference: Uint8Array, render: Uint8Array): Overlap {
  let both = 0, onlyReference = 0, onlyRender = 0;
  for (let p = 0; p < reference.length; p++) {
    if (reference[p] && render[p]) both++;
    else if (reference[p]) onlyReference++;
    else if (render[p]) onlyRender++;
  }
  const union = both + onlyReference + onlyRender;
  return { iou: union ? both / union : 1, reference: both + onlyReference, render: both + onlyRender, onlyReference, onlyRender };
}

export function diffImage(reference: Uint8Array, render: Uint8Array): Buffer {
  const out = Buffer.alloc(reference.length * 3);
  for (let p = 0; p < reference.length; p++) {
    const [r, g, b] = reference[p] && render[p] ? [150, 150, 150]
      : reference[p] ? [220, 40, 40]
      : render[p] ? [40, 90, 220]
      : [255, 255, 255];
    out.set([r, g, b], p * 3);
  }
  return out;
}

function main(args: string[]) {
  const [referencePath, renderPath, diffPath] = args;
  if (!referencePath || !renderPath) {
    console.error('usage: silhouette.ts reference.png render.png [diff.png]');
    process.exitCode = 2;
    return;
  }
  const reference = decodePng(readFileSync(referencePath)), render = decodePng(readFileSync(renderPath));
  if (reference.width !== render.width || reference.height !== render.height) {
    throw new Error(`size differs: ${reference.width}x${reference.height} against ${render.width}x${render.height}`);
  }
  const refMask = silhouette(reference), renMask = silhouette(render);
  const result = overlap(refMask, renMask);
  console.log(JSON.stringify({ ...result, iou: Number(result.iou.toFixed(4)) }));
  if (diffPath) writeFileSync(diffPath, encodePng(reference.width, reference.height, diffImage(refMask, renMask)));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main(process.argv.slice(2));

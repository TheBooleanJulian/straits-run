import { test } from 'node:test';
import assert from 'node:assert/strict';
import { decodePng, diffImage, encodePng, overlap, silhouette, type Image } from '../tools/silhouette.ts';

// A white picture with a solid block of `fill` pixels in columns from..to (inclusive).
function block(width: number, height: number, from: number, to: number): Image {
  const data = Buffer.alloc(width * height * 3, 255);
  for (let y = 0; y < height; y++) for (let x = from; x <= to; x++) data.set([20, 20, 20], (y * width + x) * 3);
  return { width, height, channels: 3, data };
}

test('identical silhouettes overlap completely', () => {
  const mask = silhouette(block(20, 10, 0, 9));
  assert.equal(overlap(mask, mask).iou, 1);
});

test('shifted silhouettes overlap by intersection over union', () => {
  // Reference covers columns 5-14, render covers 10-19, on a 30-wide picture with a margin:
  // 5 shared columns out of 15 in all, so IoU is 1/3.
  const result = overlap(silhouette(block(30, 10, 5, 14)), silhouette(block(30, 10, 10, 19)));
  assert.equal(result.onlyReference, 50);
  assert.equal(result.onlyRender, 50);
  assert.ok(Math.abs(result.iou - 1 / 3) < 1e-9);
});

test('a subject cut off by the left edge is still the silhouette', () => {
  // Columns 0-4 are solid; the border is mostly white, so the block is found and the white is not.
  const mask = silhouette(block(20, 10, 0, 4));
  assert.equal(mask.reduce((sum, v) => sum + v, 0), 50);
});

test('empty pictures count as a full match', () => {
  const empty = block(8, 8, 0, -1);
  assert.equal(overlap(silhouette(empty), silhouette(empty)).iou, 1);
});

test('PNG written by encodePng decodes to the same pixels', () => {
  const rgb = Buffer.from(Array.from({ length: 4 * 3 * 3 }, (_, i) => (i * 37) & 255));
  const decoded = decodePng(encodePng(4, 3, rgb));
  assert.equal(decoded.width, 4);
  assert.equal(decoded.height, 3);
  assert.equal(decoded.channels, 3);
  assert.deepEqual(decoded.data, rgb);
});

test('diff image colours each kind of pixel', () => {
  const reference = Uint8Array.from([1, 1, 0, 0]);
  const render = Uint8Array.from([1, 0, 1, 0]);
  assert.deepEqual([...diffImage(reference, render)], [150, 150, 150, 220, 40, 40, 40, 90, 220, 255, 255, 255]);
});

test('decoder rejects a file that is not a PNG', () => {
  assert.throws(() => decodePng(Buffer.from('not a picture')), /not a PNG/);
});

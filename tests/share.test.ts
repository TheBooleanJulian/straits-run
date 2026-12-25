import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { test } from 'node:test';
const page = readFileSync(new URL('../index.html', import.meta.url), 'utf8'), tag = (p: string) => new RegExp(`property="og:${p}" content="([^"]+)"`).exec(page)?.[1];
test('a shared link has a picture, of the size it says and small enough for chat apps', () => {
  const url = new URL(tag('image')!), file = new URL(`../public${url.pathname}`, import.meta.url), b = readFileSync(file); assert.equal(url.origin, new URL(tag('url')!).origin); assert.ok(statSync(file).size < 300_000);
  let at = 2, size = ''; while (at < b.length && !size) { const mark = b[at + 1]; if (mark >= 0xc0 && mark <= 0xc2) size = `${b.readUInt16BE(at + 7)}x${b.readUInt16BE(at + 5)}`; at += 2 + b.readUInt16BE(at + 2); } assert.equal(size, `${tag('image:width')}x${tag('image:height')}`);
});

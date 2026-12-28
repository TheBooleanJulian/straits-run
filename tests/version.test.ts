import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')) as { version: string };
const log = readFileSync(new URL('../CHANGELOG.md', import.meta.url), 'utf8');

test('the version is semantic (MAJOR.MINOR.PATCH)', () => {
  assert.match(pkg.version, /^\d+\.\d+\.\d+$/);
});

test('the newest changelog entry is the package version', () => {
  const first = log.match(/^## (\d+\.\d+\.\d+)$/m)?.[1];
  assert.equal(first, pkg.version, 'add a CHANGELOG.md entry for this version in the same PR that raises it');
});

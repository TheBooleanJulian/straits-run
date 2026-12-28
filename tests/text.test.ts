import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

/** Every .ts file under src, read as UTF-8. */
function sources(dir: string): string[] {
  return readdirSync(dir).flatMap(name => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? sources(p) : p.endsWith('.ts') ? [p] : [];
  });
}

test('no source file contains text that was double-encoded (such as "Ã‚Â©" for ©)', () => {
  // Typical mojibake: an accented capital from Windows-1252 (Ã, Â) or the start of a UTF-8 punctuation sequence (â€).
  const bad = /\u00C3|\u00C2|\u00E2\u20AC|\u00E2\u0080/u;
  const hits = sources('src').flatMap(f => readFileSync(f, 'utf8').split('\n').map((l, i) => (bad.test(l) ? `${f}:${i + 1}` : '')).filter(Boolean));
  assert.deepEqual(hits, [], 'double-encoded text found');
});

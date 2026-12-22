import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';

test('every road can be driven end to end', async t => {
  const said = await new Promise<string>(done => execFile(process.execPath, ['--experimental-strip-types', '--no-warnings', fileURLToPath(new URL('../tools/check-roads.ts', import.meta.url))], (_, out, err) => done(out + err)));
  t.diagnostic(said); assert.equal(said.match(/, 0 failed/g)?.length, 8, said);
});

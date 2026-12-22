import { test } from 'node:test';
import assert from 'node:assert/strict';
import { driveAll, net } from './helpers.ts';

test('every slip road can be driven end to end', t => assert.deepEqual(driveAll(net.strips.filter(s => s.kind === 'ramp'), line => t.diagnostic(line)), []));

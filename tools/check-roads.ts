// Drives a share of the island's roads end to end in the physics engine. Usage: npm run check:roads, or one share: node … tools/check-roads.ts 0 8
import { spawn } from 'node:child_process';
const [share, of] = process.argv.slice(2).map(Number);
if (of) {
  const { net, driveAll } = await import('../tests/helpers.ts'); const load = Array.from({ length: of }, () => 0), mine: typeof net.strips = [];
  for (const st of [...net.strips].sort((a, b) => b.s[b.n - 1] - a.s[a.n - 1])) { const k = load.indexOf(Math.min(...load)); load[k] += st.s[st.n - 1]; if (k === share) mine.push(st); }
  const failed = driveAll(mine, () => {}); for (const f of failed) console.log(f); console.log(`share ${share}: ${mine.length} roads, ${(load[share] / 1000).toFixed(0)} km, ${failed.length} failed`); process.exit(failed.length ? 1 : 0);
} else { const n = 8, codes = await Promise.all(Array.from({ length: n }, (_, k) => new Promise<number>(done => { spawn(process.execPath, ['--experimental-strip-types', '--no-warnings', process.argv[1], String(k), String(n)], { stdio: 'inherit' }).on('exit', c => done(c ?? 1)); }))); process.exit(Math.max(...codes)); }

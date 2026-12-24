// Drives the way back from every open exit off an expressway: down the slip road, along the streets and up again, the other way where there
// is a U-turn and the same way otherwise. Usage: npm run check:ways. Runs eight shares side by side and says which ways fail.
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { availableParallelism } from 'node:os';
import type { Strip } from '../src/roads/strip.ts';

const SHARES = 8, mine = process.argv[2];
if (mine === undefined) {
  let next = 0, failed = 0; const run = async () => { while (next < SHARES) { const n = next++; failed += await new Promise<number>(done => spawn(process.execPath, ['--experimental-strip-types', '--no-warnings', fileURLToPath(import.meta.url), String(n)], { stdio: 'inherit' }).on('exit', c => done(c ?? 1))); } };
  await Promise.all(Array.from({ length: Math.min(SHARES, Math.max(2, availableParallelism() - 2)) }, run)); process.exit(failed ? 1 : 0);
}
const { net, setup, start, onRoad, DT } = await import('../tests/helpers.ts'), { follow } = await import('../src/vehicle/autopilot.ts'), { partAt } = await import('../src/game/network.ts'), { isExpressway, opposite } = await import('./audit-roads.ts');
type Step = { strip: Strip; at: number; before?: Step; cost: number }; // at: how far along the strip the way comes onto it
const ways: { name: string; path: Strip[]; exit: (typeof net.exits)[number] }[] = [];
for (const e of net.exits) { if (e.strip.kind !== 'carriageway' || e.closed) continue; const road = partAt(e.strip, Math.max(0, e.strip.s.findIndex(v => v >= e.s))).id; if (!isExpressway(road)) continue;
  const open: Step[] = [{ strip: e.to, at: 0, cost: 0 }], seen = new Set<Strip>(), ends = new Map<string, Step>();
  while (open.length) { open.sort((a, b) => a.cost - b.cost); const p = open.shift()!, st = p.strip; if (seen.has(st)) continue; seen.add(st);
    if (st.kind === 'carriageway') { const f = p.before!.strip, h = net.index.at(f.x[f.n - 1], f.z[f.n - 1], 6).find(q => q.strip === st), id = h ? partAt(st, h.i).id : ''; if (!ends.has(id)) ends.set(id, p); continue; }
    const cost = p.cost + st.s[st.n - 1] - p.at; if (st.to && st.to.kind !== 'turnaround') open.push({ strip: st.to, at: net.index.at(st.x[st.n - 1], st.z[st.n - 1], 6).find(q => q.strip === st.to && Math.abs(q.y - st.y[st.n - 1]) < 2)?.s ?? 0, before: p, cost }); for (const o of net.exits) if (o.strip === st && !o.closed && o.s > p.at) open.push({ strip: o.to, at: 0, before: p, cost }); }
  const end = ends.get(opposite(road)) ?? ends.get(road); if (!end) continue; const path: Strip[] = []; for (let p: Step | undefined = end; p; p = p.before) path.unshift(p.strip);
  ways.push({ name: `${road} exit ${e.num || '-'} (${Math.round(e.s)} m) ${ends.has(opposite(road)) ? 'U-turn' : 'back on'}`, path: [e.strip, ...path], exit: e }); }
let count = 0, km = 0; const failed: string[] = [];
ways.forEach((w, n) => { if (n % SHARES !== Number(mine)) return; count++; const { path } = w, at = setup(), { world, car } = at, last = path.length - 1; let k = 0, stuck = 0, astray = 0, land = -1, ok = false; start(at, path[0], Math.max(5, w.exit.s - 120), 20);
  for (let i = 0; i < 120 * 1200; i++) { const p = car.body.translation(); if (i % 30 === 0) at.near(p.x, p.z);
    const hits = net.index.at(p.x, p.z, 1.5).filter(h => Math.abs(h.y + 0.46 - p.y) < 1.5), now = hits.find(h => h.strip === path[k]), beside = k < last && net.exits.some(o => o.strip === path[k] && o.to === path[k + 1]) ? 6 : 1.5, next = k < last && net.index.at(p.x, p.z, beside).find(h => h.strip === path[k + 1] && Math.abs(h.y + 0.46 - p.y) < 1.5);
    if (k === 0 ? now && now.s > w.exit.s - 60 : k < last && (path[k + 1].junction || path[k].junction ? (now && now.s > path[k].s[path[k].n - 1] - 3) || (!now && next) : next || (now && now.s > path[k].s[path[k].n - 1] - 8))) k++;
    const here = hits.find(h => h.strip === path[k]); if (k === last && here) { if (land < 0) land = here.s; if (here.s > land + 100 || here.s > path[k].s[path[k].n - 1] - 10) { ok = true; break; } }
    const left = here ? path[k].s[path[k].n - 1] - here.s : 99, slow = path[k].junction ? (path[k].s[path[k].n - 1] < 80 ? 7 : left < 45 ? 8 : 15) : k < last && path[k + 1].junction && left < 70 ? 8 : k === 0 || k === last ? 24 : 19;
    car.update(DT, follow(car, path[k], net.index, slow)); world.step(); km += car.telemetry.speed * DT / 1000; if (i % 12 === 0 && !onRoad(car)) break;
    stuck = car.telemetry.speed < 1 && i > 400 ? stuck + 1 : 0; astray = here ? 0 : astray + 1; if (stuck > 120 || astray > 120 * 4) break; }
  if (!ok) { const p = car.body.translation(); failed.push(`${w.name}: stopped on ${path[k].id}, ${k} of ${last}, at (${p.x.toFixed(0)}, ${p.y.toFixed(1)}, ${p.z.toFixed(0)})`); } world.free(); });
console.log([...failed, `share ${mine}: ${count} ways, ${km.toFixed(0)} km, ${failed.length} failed`].join('\n')); process.exit(failed.length ? 1 : 0);

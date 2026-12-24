// Lists overhead bridges that would be wrong in the game: a pier in a lane, a deck too low, or a deck meeting a road at its own level.
import { readFileSync } from 'node:fs';
import { placed, planBridges } from '../src/game/bridges.ts';
import { net } from '../tests/helpers.ts';
const { bridges } = JSON.parse(readFileSync(new URL('../public/roads/bridges.json', import.meta.url), 'utf8')), spans = planBridges(net, placed(net, bridges));
const count: Record<string, number> = {}; let lane = 0, low = 0, long = 0, slabs = 0; const at: string[] = [];
for (const s of spans) { count[s.kind] = (count[s.kind] ?? 0) + 1; slabs += s.pts.length;
  const len = s.pts.length * 2; if (len > 250) long++;
  const p = s.piers.filter(([x, z]) => net.index.at(x, z, 0.8).some(h => !h.strip.junction && Math.abs(h.lateral) < h.strip.half[h.i] + 0.8 && h.y < s.deck - 1)); if (p.length) { lane++; const h = net.index.at(p[0][0], p[0][1], 0.8)[0]; at.push(`${s.kind} pier in ${h.strip.id} ${h.s.toFixed(0)}`); }
  const c = s.pts.some(([x, z]) => net.index.at(x, z, s.w / 2).some(h => !h.strip.junction && h.y > s.deck - 5 && h.y < s.deck + 6)); if (c) { low++; } }
console.log({ spans: spans.length, ...count, pierInLane: lane, tooLow: low, over250m: long, slabs }); console.log(at.slice(0, 30).join('\n'));

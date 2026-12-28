/** Draws the drive score, tier, nitro, held item, loot boxes and the last note. Reads the state only; it changes nothing. */
import type { Gamify } from '../game/gamify.ts';
import { heldName } from '../game/gamify.ts';
import { NITRO_MAX } from '../game/score.ts';

const el = (id: string) => document.getElementById(id);

let shown = '';

export function renderGamify(g: Gamify, now: number): void {
  const note = now < g.noteUntil ? g.note : '';
  const nitroPct = Math.round((g.score.nitro.level / NITRO_MAX) * 100);
  const key = [g.score.score, g.score.tier, g.score.combo > 0 ? Math.round(g.score.combo) : 0, nitroPct, heldName(g), g.boxesHeld, g.nitroUntil !== null && now < g.nitroUntil ? 1 : 0, note].join('|');
  if (key === shown) return;
  shown = key;
  const score = el('gf-score'); if (score) score.textContent = String(Math.round(g.score.score));
  const tier = el('gf-tier'); if (tier) tier.textContent = g.score.tier ? `Tier ${g.score.tier}` : '';
  const bar = el('gf-nitro'); if (bar) { bar.style.width = `${nitroPct}%`; bar.classList.toggle('on', g.nitroUntil !== null && now < g.nitroUntil); }
  const item = el('gf-item'); if (item) item.textContent = heldName(g) ? `Item: ${heldName(g)}` : 'No item';
  const boxes = el('gf-boxes'); if (boxes) boxes.textContent = g.boxesHeld ? `Boxes: ${g.boxesHeld}` : '';
  const n = el('gf-note'); if (n) n.textContent = note;
}

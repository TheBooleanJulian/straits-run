/** Draws the drive score, tier, loot boxes and the last note. Reads the state only; it changes nothing. What is left of the boost is ui/boost-ring.ts. */
import type { Gamify } from '../game/gamify.ts';
import { BOOST_NAME, inWords, type BoostKind } from '../vehicle/boost.ts';

const el = (id: string) => document.getElementById(id);

let shown = '';

/** boost: what the vehicle being driven has, as the notes name it. */
export function renderGamify(g: Gamify, now: number, boost: BoostKind): void {
  const note = now < g.noteUntil ? inWords(g.note, boost) : '';
  const key = [Math.round(g.score.score), g.score.tier, g.boxesHeld, boost, note].join('|');
  if (key === shown) return;
  shown = key;
  const say = (id: string, text: string) => { const e = el(id); if (e) e.textContent = text; };
  say('gf-score', String(Math.round(g.score.score)));
  say('gf-tier', g.score.tier ? `Tier ${g.score.tier}` : '');
  say('gf-boxes', g.boxesHeld ? `Boxes: ${g.boxesHeld}` : '');
  say('gf-note', note);
  say('gf-keys', `Hold B for ${BOOST_NAME[boost].toLowerCase()}, E open box`);
}

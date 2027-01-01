import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8'), code = html.match(/<script id="first-tap">([\s\S]*?)<\/script>/)![1];
/** The page as the script sees it. taps() sends a click and returns how often full screen has been asked for. */
function page(o: { saved?: object; coarse?: boolean; search?: string; refuse?: number; none?: boolean } = {}) {
  let asked = 0, heard: ((e: object) => void) | null = null; const document = { fullscreenElement: null as object | null, documentElement: {} as Record<string, unknown> };
  if (!o.none) document.documentElement.requestFullscreen = () => { asked++; if (asked <= (o.refuse ?? 0)) return Promise.reject(new Error('no')); document.fullscreenElement = {}; return Promise.resolve(); };
  runInNewContext(code, { document, matchMedia: () => ({ matches: o.coarse ?? true }), location: { search: o.search ?? '' }, screen: { orientation: { lock: () => Promise.reject(new Error('not here')) } }, localStorage: { getItem: () => o.saved ? JSON.stringify(o.saved) : null }, addEventListener: (_: string, f: never) => { heard = f; }, removeEventListener: () => { heard = null; } });
  return { document, tap: async (isTrusted = true) => { heard?.({ isTrusted }); await new Promise(r => setTimeout(r)); return asked; } };
}
test('the first tap on a phone goes full screen, before the game has loaded, and only once', async () => {
  assert.ok(html.indexOf('id="first-tap"') < html.indexOf('tbj-splash.js') && html.indexOf('tbj-splash.js') < html.indexOf('/src/main.ts'));
  const p = page(); assert.equal(await p.tap(), 1); p.document.fullscreenElement = null; assert.equal(await p.tap(), 1, 'the player left it: the menu does not ask again');
  const q = page({ refuse: 1 }); assert.equal(await q.tap(), 1); assert.equal(await q.tap(), 2, 'refused once, so asked again on the next tap');
});
test('no full screen for a player who turned it off, a mouse, a test page, a made-up click or a browser without it', async () => {
  assert.equal(await page({ saved: { full: false, fullSet: true } }).tap(), 0); assert.equal(await page({ saved: { full: false } }).tap(), 1, 'off, but never chosen'); assert.equal(await page({ coarse: false }).tap(), 0);
  assert.equal(await page({ search: '?auto&road=TPE-E' }).tap(), 0); assert.equal(await page().tap(false), 0); assert.equal(await page({ none: true }).tap(), 0, 'an iPhone');
});

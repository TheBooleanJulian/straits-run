// Makes the picture that shows when a link to the game is shared (public/share.jpg, 1200x630) and the banner of the README (.github/assets/hero.jpg, 1280x640) from press/card.jpg.
// In the manner of the hero template in thebooleanjulian-brand, with the game itself for a background.   node tools/press/card.mjs
// FONTS: more font files as name:path:weight, with commas between them; without it the text around the title is in whatever stands in for them.
import { mkdirSync, readFileSync } from 'node:fs';
import { chromium } from 'playwright-core';
const OUT = process.env.OUT ?? 'press', data = (f, type) => `data:${type};base64,${readFileSync(f).toString('base64')}`, face = (name, file, weight) => `@font-face { font-family: "${name}"; font-weight: ${weight}; src: url(${data(file.includes('/') ? file : `public/fonts/${file}`, 'font/woff2')}); }`;
const fonts = ('Chakra Petch:chakra-petch-latin-700-normal.woff2:700,' + (process.env.FONTS ?? '')).split(',').filter(Boolean).map(f => face(...f.split(':'))).join('\n'), browser = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: 'chrome' }), args: ['--no-sandbox'] }); mkdirSync('.github/assets', { recursive: true });
for (const [w, h, to] of [[1200, 630, 'public/share.jpg'], [1280, 640, '.github/assets/hero.jpg']]) {
  const page = await browser.newPage({ viewport: { width: w, height: h } }); await page.setContent(`<!doctype html><style>${fonts}
    :root { --bg: #05060d; --ink: #e8ecff; --cyan: #00e5ff; --magenta: #ff2bd6; } body { margin: 0; width: ${w}px; height: ${h}px; overflow: hidden; background: var(--bg) url(${data(`${OUT}/card.jpg`, 'image/jpeg')}) 50% 100% / cover; color: var(--ink); font-family: "IBM Plex Sans", sans-serif; }
    .shade { position: absolute; inset: 0; background: linear-gradient(to top, rgb(5 6 13 / .93) 0%, rgb(5 6 13 / .78) 26%, transparent 58%); } .text { position: absolute; left: 60px; right: 60px; bottom: 46px; display: flex; align-items: end; justify-content: space-between; gap: 40px; }
    h1 { margin: 0 0 14px; font: 700 92px/1 "Chakra Petch", sans-serif; } .rule { width: 200px; height: 4px; border-radius: 2px; margin: 0 0 18px; background: linear-gradient(90deg, var(--cyan), var(--magenta)); } p { margin: 0; font-size: 29px; line-height: 1.3; } .site { font: 500 19px/1.5 "JetBrains Mono", monospace; color: var(--cyan); text-align: right; white-space: nowrap; }</style>
    <div class="shade"></div><div class="text"><div><h1>Straits Run</h1><div class="rule"></div><p>Drive and race across Singapore, in your browser.</p></div><div class="site">straits-run<br>.thebooleanjulian.dev</div></div>`);
  await page.evaluate(() => document.fonts.ready); await page.screenshot({ path: to, type: 'jpeg', quality: 86 }); }
await browser.close();

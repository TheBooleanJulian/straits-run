// Takes the screenshots and clips in tools/press/shots.mjs from the running game, for sharing. The game's own clock is stepped, so a clip is smooth however slow the computer is.
//   npx vite --port 8795                                  (in another window)
//   npm install --no-save playwright-core                  (once; needs Chrome and ffmpeg)
//   node tools/press/capture.mjs [name ...]                all of them, or only those named; add --try for one quick small picture of each
// Pictures: press/<name>.jpg. Clips: press/<name>.mp4 and press/<name>.gif. CHROME: the browser to use, if it isn't Google Chrome.
import { spawn } from 'node:child_process';
import { mkdirSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { SHOTS } from './shots.mjs';
const args = process.argv.slice(2), quick = args.includes('--try'), names = args.filter(a => !a.startsWith('--')), OUT = process.env.OUT ?? 'press', BASE = process.env.BASE ?? 'http://localhost:8795/'; mkdirSync(OUT, { recursive: true });
const run = (cmd, list) => new Promise((ok, no) => { const p = spawn(cmd, list, { stdio: ['ignore', 'ignore', 'inherit'] }); p.on('exit', c => c ? no(new Error(`${cmd} gave ${c}`)) : ok()); });
const soft = process.platform === 'linux' && !process.env.GPU ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'] : [];
const browser = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: 'chrome' }), args: soft });
for (const s of SHOTS.filter(o => !names.length || names.includes(o.name))) {
  const clip = !!s.seconds && !quick, [w, h] = s.size ?? (s.seconds ? [1280, 720] : [1920, 1080]), k = quick ? 0.5 : 1, page = await (await browser.newContext({ viewport: { width: Math.round(w * k), height: Math.round(h * k) } })).newPage(), began = Date.now(); page.setDefaultTimeout(300000);
  page.on('pageerror', e => console.log(s.name, 'ERROR', e.message.slice(0, 300)));
  await page.addInitScript(({ quality, mirror }) => { localStorage.setItem('straits-run.settings.v1', JSON.stringify({ quality, mirror, checks: false, full: false }));
    // Until `hold` is set the clock runs as usual; from then on it moves only when step() is called.
    const raf = window.requestAnimationFrame.bind(window), now = performance.now.bind(performance); let queue = [], held = null; window.requestAnimationFrame = f => { if (held === null) return raf(t => held === null ? f(t) : queue.push(f)); queue.push(f); return 0; }; performance.now = () => held ?? now();
    window.press = { hold() { held = now(); }, step(ms, draw) { held += ms; window.press.blank = !draw; const q = queue; queue = []; for (const f of q) f(held); window.press.blank = false; } }; }, { quality: s.quality ?? 'high', mirror: s.hud !== false });
  const q = new URLSearchParams({ time: s.time ?? 'day', weather: s.weather ?? 'clear', traffic: s.traffic ?? 'high', ride: s.ride ?? 'aldis-own', ...(s.drive === false ? {} : { auto: '' }), ...(s.road ? { road: s.road[0], s: String(s.road[1]) } : {}) });
  await page.goto(`${BASE}?${q}`); await page.waitForFunction(() => window.game && document.getElementById('play') && !document.getElementById('play').hidden, null, { timeout: 200000 }).catch(() => console.log(s.name, 'did not start driving')); await page.waitForTimeout(1500);
  await page.evaluate(async s => { const g = window.game, r = g.renderer, draw = r.render.bind(r); r.render = (...a) => { if (!window.press.blank) draw(...a); }; if (s.at) await g.jump(...s.at); if (s.race !== undefined) g.enter(s.race); if (s.view) g.chase.view = s.view;
    const css = document.createElement('style'); css.textContent = s.hud === false ? '#play, .tbj-shell { visibility: hidden !important; }' : '#hint { display: none !important; }'; document.head.append(css);
    // The camera: places measured from the car (right, up, ahead) or on the map, eased from the first to the last over the clip.
    const c = g.chase.camera, own = g.chase.update.bind(g.chase), mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t); window.press.t = 0;
    /* Round the car, not through it. */ const swing = (a, b, t) => { const p = Math.atan2(a[0], a[2]); let turn = Math.atan2(b[0], b[2]) - p; turn -= Math.round(turn / (2 * Math.PI)) * 2 * Math.PI; const r = Math.hypot(a[0], a[2]), far = r + (Math.hypot(b[0], b[2]) - r) * t, at = p + turn * t; return [Math.sin(at) * far, a[1] + (b[1] - a[1]) * t, Math.cos(at) * far]; };
    if (s.cam) g.chase.update = (...a) => { own(...a); const t = window.press.t, e = t * t * (3 - 2 * t), from = s.cam, to = s.camTo ?? s.cam, eye = from.map ? mix(from.eye, to.eye, e) : swing(from.eye, to.eye, e), look = mix(from.look, to.look, e); let p = eye, l = look; if (!from.map) { const b = g.car.body.translation(), yaw = a[2], sx = Math.cos(yaw), sz = -Math.sin(yaw), fx = -Math.sin(yaw), fz = -Math.cos(yaw), put = v => [b.x + sx * v[0] + fx * v[2], b.y - 0.5 + v[1], b.z + sz * v[0] + fz * v[2]]; p = put(eye); l = put(look); }
      c.position.set(...p); c.up.set(0, 1, 0); c.lookAt(...l); const fov = (from.fov ?? 50) + ((to.fov ?? from.fov ?? 50) - (from.fov ?? 50)) * e; if (c.fov !== fov) { c.fov = fov; c.updateProjectionMatrix(); } c.updateMatrixWorld(); }; }, s);
  await page.waitForTimeout(quick ? 7000 : 12000); // roads, buildings and trees round the place arrive
  const hold = () => page.evaluate(() => window.press.hold()), step = (n, last) => page.evaluate(([n, last]) => { for (let i = 0; i < n; i++) window.press.step(1000 / 60, last && i === n - 1); }, [n, last]);
  await hold(); await page.waitForTimeout(400); for (let i = 0; i < (s.warm ?? 6) * 4; i++) { await step(15, false); await page.waitForTimeout(60); } // drive for a while first
  if (!clip) for (const t of quick && s.seconds ? [0, 1] : [0]) { await page.evaluate(t => { window.press.t = t; }, t); await step(2, true); await page.screenshot({ path: `${OUT}/${s.name}${quick ? `-try${t || ''}` : ''}.jpg`, type: 'jpeg', quality: quick ? 80 : 92 }); if (quick && s.seconds && !t) for (let i = 0; i < s.seconds * 4; i++) { await step(15, false); await page.waitForTimeout(60); } }
  else {
    const fps = 30, n = s.seconds * fps, part = `${OUT}/${s.name}.part.mp4`, enc = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'mjpeg', '-i', '-', '-vf', 'format=yuv420p', '-c:v', 'libx264', '-crf', '19', '-preset', 'veryfast', '-movflags', '+faststart', part], { stdio: ['pipe', 'inherit', 'inherit'] }), done = new Promise((ok, no) => enc.on('exit', c => c ? no(new Error('ffmpeg')) : ok()));
    for (let i = 0; i < n; i++) { await page.evaluate(t => { window.press.t = t; }, i / (n - 1)); await step(2, true); const b = await page.screenshot({ type: 'jpeg', quality: 92 }); if (!enc.stdin.write(b)) await new Promise(ok => enc.stdin.once('drain', ok)); if (i === n >> 1) writeFileSync(`${OUT}/${s.name}-cover.jpg`, b); }
    enc.stdin.end(); await done; renameSync(part, `${OUT}/${s.name}.mp4`);
    const wide = h > w ? 300 : 480; /* light enough for chat apps */ await run('ffmpeg', ['-y', '-loglevel', 'error', '-i', `${OUT}/${s.name}.mp4`, '-vf', `fps=12,scale=${wide}:-2:flags=lanczos,split[a][b];[a]palettegen=max_colors=128:stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle`, `${OUT}/${s.name}.gif`]); }
  const size = f => { try { return `${(statSync(f).size / 1e6).toFixed(1)} MB`; } catch { return ''; } }; console.log(s.name, `${((Date.now() - began) / 1000).toFixed(0)} s`, clip ? `mp4 ${size(`${OUT}/${s.name}.mp4`)}, gif ${size(`${OUT}/${s.name}.gif`)}` : ''); await page.context().close();
}
await browser.close();

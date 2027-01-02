// The progress diary: pictures of the game taken while building it, kept by release in docs/diary/.
//   npm run diary -- --note "Snow on parked cars" shots/a.png shots/b.png     files them under the version in package.json (or --release 0.28.0)
//   npm run diary -- --crop --note "Playtest" C:\shots                         cuts the browser's tabs, address and bookmarks off first; a folder means every picture in it
//   npm run diary                                                            only writes the pages again
// Pictures are made at most 1120 px wide and saved as JPG. Needs ffmpeg when there are pictures to add. The repository is public: only pictures of the game itself belong here.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { basename, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { barHeight } from './crop.mjs';
const DIR = fileURLToPath(new URL('../docs/diary/', import.meta.url)), json = p => JSON.parse(readFileSync(new URL(p, import.meta.url), 'utf8')), NOTES = join(DIR, 'notes.json'), notes = existsSync(NOTES) ? JSON.parse(readFileSync(NOTES, 'utf8')) : {};
let note = '', crop = false, top = 0, bottom = 0, release = json('../package.json').version; const files = []; for (let i = 2, a = process.argv; i < a.length; i++) if (a[i] === '--note') note = a[++i]; else if (a[i] === '--crop') crop = true; else if (a[i] === '--top') top = Number(a[++i]); /* pixels to cut by hand */ else if (a[i] === '--bottom') bottom = Number(a[++i]); else if (a[i] === '--release') release = a[++i]; else if (statSync(a[i]).isDirectory()) files.push(...readdirSync(a[i]).filter(f => /\.(png|jpe?g|webp)$/i.test(f)).sort().map(f => join(a[i], f))); else files.push(a[i]);
// Measured before anything is written, so one picture that can't be cropped safely stops them all.
const cuts = files.map(f => { if (!crop) return top; const y = barHeight(f); if (y === null && !top) throw new Error(`${f}: no browser bar found. If there is none, add it without --crop; otherwise say how many pixels to cut with --top.`); return Math.max(top, y ?? 0); });
if (!/^\d+\.\d+\.\d+$/.test(release)) throw new Error(`${release} is not a version`);
const two = v => String(v).padStart(2, '0'), stamp = d => `${two(d.getMonth() + 1)}${two(d.getDate())}-${two(d.getHours())}${two(d.getMinutes())}`;
for (const [i, f] of files.entries()) {
  const name = `${stamp(statSync(f).mtime)}-${basename(f, extname(f)).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`, dir = join(DIR, release); mkdirSync(dir, { recursive: true }); let to = `${name}.jpg`; for (let k = 2; existsSync(join(dir, to)); k++) to = `${name}-${k}.jpg`;
  const r = spawnSync('ffmpeg', ['-n', '-loglevel', 'error', '-i', f, '-vf', `crop=iw:ih-${cuts[i] + bottom}:0:${cuts[i]},scale='min(1120,iw)':-2:flags=area`, '-frames:v', '1', '-map_metadata', '-1', '-q:v', '5', join(dir, to)], { stdio: ['ignore', 'inherit', 'inherit'] }); if (r.status !== 0) throw new Error(`${f} could not be converted`);
  if (note) notes[`${release}/${to}`] = note; console.log(`docs/diary/${release}/${to}${cuts[i] ? ` (${cuts[i]} px cut off the top)` : ''}`);
}
writeFileSync(NOTES, `${JSON.stringify(Object.fromEntries(Object.entries(notes).filter(([k]) => existsSync(join(DIR, k))).sort(([a], [b]) => a.localeCompare(b, 'en', { numeric: true }))), null, 1)}\n`);

// The pages: one for each release, and the list of releases, newest first. A release's cover is its last picture, unless it is named here.
const COVERS = { '0.48.0': '1231-2157-fire-front.jpg' };
const news = new Map(json('../public/news.json').entries.filter(e => e.version).map(e => [e.version, e])), releases = readdirSync(DIR, { withFileTypes: true }).filter(d => d.isDirectory()).map(d => d.name).sort((a, b) => b.localeCompare(a, 'en', { numeric: true })), say = s => s.replace(/[<>&"]/g, c => `&#${c.charCodeAt(0)};`), day = f => `${Number(f.slice(2, 4))} ${['', 'January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][Number(f.slice(0, 2))]}`; let total = 0; const rows = [];
releases.forEach((v, i) => {
  const all = readdirSync(join(DIR, v)).filter(f => f.endsWith('.jpg')).sort(), e = news.get(v), title = e?.title.en ?? '', groups = []; if (!all.length) return; total += all.length; for (const f of all) { const n = notes[`${v}/${f}`] ?? 'Check'; const g = groups[groups.length - 1]; if (g?.n === n) g.f.push(f); else groups.push({ n, f: [f] }); }
  const link = (o, t) => o ? `[${t} ${o}](../${o}/README.md)` : '', head = `# ${v}${title ? `: ${title}` : ''}\n\n[All releases](../README.md) ${[link(releases[i + 1], 'Before:'), link(releases[i - 1], 'After:')].filter(Boolean).map(s => `· ${s}`).join(' ')}\n\n${e ? `${e.changes.map(c => `- ${c.text.en}`).join('\n')}\n\n` : ''}`;
  writeFileSync(join(DIR, v, 'README.md'), `${head}${groups.map(g => `### ${g.n}\n\n${g.f.map(f => `<a href="${f}"><img src="${f}" width="270" alt="${say(g.n)}" title="${f.slice(5, 7)}:${f.slice(7, 9)}"></a>`).join('\n')}\n`).join('\n')}`);
  const cover = COVERS[v] && all.includes(COVERS[v]) ? COVERS[v] : all[all.length - 1], [a, b] = [day(all[0]), day(all[all.length - 1])]; rows.push(`| <a href="${v}/README.md"><img src="${v}/${cover}" width="240" alt="${v}"></a> | **[${v}](${v}/README.md)**${title ? `<br>${title}` : ''}<br>${a === b ? a : `${a} to ${b}`}, ${all.length} picture${all.length > 1 ? 's' : ''} |`);
});
writeFileSync(join(DIR, 'README.md'), `# Progress diary\n\n${total} pictures of Straits Run, taken while building it: renders, checks and mistakes included. Newest release first; a picture is filed under the release it was taken for.\n\nTo add some: \`npm run diary -- --note "What they show" picture.png …\`. These pages are written by \`tools/diary.mjs\`, so change the notes in \`notes.json\`, not here.\n\n| | |\n|---|---|\n${rows.join('\n')}\n`); console.log(`${total} pictures in ${rows.length} releases`);

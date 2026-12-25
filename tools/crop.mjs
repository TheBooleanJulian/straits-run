// Finds where a browser's tabs, address and bookmarks end in a screenshot of its window, so that they can be cut off. Used by tools/diary.mjs.
import { spawnSync } from 'node:child_process';
const SPARE = 3; // a few rows of the page go too, with the bar's shadow
/** The rows to cut from the top of an RGB picture, or null when no bar is found. The bar is a band of one plain colour, with icons and names on it, that ends in an edge across the whole width. */
export function barEnd(rgb, w, h) {
  const colour = y => { const n = new Map(); for (let x = 0; x < w; x += 3) { const k = (y * w + x) * 3, c = (rgb[k] << 16) | (rgb[k + 1] << 8) | rgb[k + 2]; n.set(c, (n.get(c) ?? 0) + 1); } return [...n].sort((a, b) => b[1] - a[1])[0][0]; };
  const share = (y, c) => { let n = 0, of = 0; for (let x = 0; x < w; x += 3) { const k = (y * w + x) * 3; of++; if (Math.abs(rgb[k] - (c >> 16)) < 4 && Math.abs(rgb[k + 1] - ((c >> 8) & 255)) < 4 && Math.abs(rgb[k + 2] - (c & 255)) < 4) n++; } return n / of; };
  let end = null; for (let y = 40; y < Math.min(h - 2, h * 0.25); y++) { const c = colour(y - 2); if (share(y - 2, c) < 0.985 || share(y - 3, c) < 0.985 || share(y + 1, c) > 0.5) continue; let band = 0, busy = false; for (let k = 4; k < 34; k++) { const s = share(y - k, c); if (s > 0.55) band++; if (s < 0.97) busy = true; } if (band >= 26 && busy) end = y; }
  return end === null ? null : end + SPARE;
}
/** The same for a picture file. */
export function barHeight(file) {
  const size = spawnSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', file], { encoding: 'utf8' }); if (size.error || size.status !== 0) throw new Error(`${file} could not be read. Is ffmpeg installed?`); const [w, h] = size.stdout.trim().split(',').map(Number);
  const raw = spawnSync('ffmpeg', ['-loglevel', 'error', '-i', file, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { maxBuffer: 1 << 28 }); if (raw.status !== 0) throw new Error(`${file} could not be read`); return barEnd(raw.stdout, w, h);
}

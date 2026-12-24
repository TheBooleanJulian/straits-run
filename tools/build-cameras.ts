// Speed and red light cameras from the OpenStreetMap extract: writes public/map/cameras.json as [x, z, limit in km/h or 0, 1 at traffic lights]. Run: npm run build:cameras
import { readFileSync, writeFileSync } from 'node:fs';
import { readPbf } from './pbf.mjs';
import { svy21 } from './svy21.mjs';
const at = (p: string) => new URL(p, import.meta.url), origin = JSON.parse(readFileSync(at('./roads.config.json'), 'utf8')).origin as { e: number; n: number }, out: [number, number, number, 0 | 1][] = [];
readPbf(process.env.PBF ?? at('../data/source/singapore.osm.pbf'), { node(_: number, lat: number, lon: number, t: Record<string, string> | null) {
  if (t?.highway !== 'speed_camera' || lat > 1.475 || lat < 1.2 || lon < 103.6 || lon > 104.06) return; const [e, n] = svy21(lat, lon), x = Math.round((e - origin.e) * 10) / 10, z = Math.round((origin.n - n) * 10) / 10, light = t.enforcement === 'red_light_camera' ? 1 : 0;
  if (out.some(o => o[3] === light && Math.hypot(o[0] - x, o[1] - z) < 6)) return; out.push([x, z, parseInt(t.maxspeed) || 0, light]); } } as never);
out.sort((a, b) => a[0] - b[0]); writeFileSync(at('../public/map/cameras.json'), JSON.stringify(out)); console.log(`${out.length} cameras, ${out.filter(o => o[3]).length} at traffic lights`);

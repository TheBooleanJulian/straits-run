// The shape of a race route, for the picture beside each race in the list. No browser APIs here, so the tests can check it.
import { spotAt, type Route } from '@thebooleanjulian/world/roads/route.ts';
import { frameAt, type Strip } from '@thebooleanjulian/world/roads/strip.ts';

const r1 = (v: number) => Math.round(v);
/** Every expressway as one SVG path in map metres, thinned out: the grey roads behind each route. */
export function roadsPath(strips: Strip[], every = 12): string {
  let d = ''; for (const st of strips) { if (st.kind !== 'carriageway') continue; for (let i = 0; i < st.n; i += every) d += `${i ? 'L' : 'M'}${r1(st.x[i])} ${r1(st.z[i])}`; d += `L${r1(st.x[st.n - 1])} ${r1(st.z[st.n - 1])}`; } return d;
}
/** The box round every expressway, for the small locator map. */
export function islandBox(strips: Strip[]): [number, number, number, number] {
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity; for (const st of strips) for (let i = 0; i < st.n; i += 8) { x0 = Math.min(x0, st.x[i]); x1 = Math.max(x1, st.x[i]); z0 = Math.min(z0, st.z[i]); z1 = Math.max(z1, st.z[i]); }
  return [r1(x0), r1(z0), r1(x1 - x0), r1(z1 - z0)];
}
export interface Layout {
  /** The route as an SVG path, and the box to show it in (with room round it and the shape of the picture), in map metres. */
  path: string; view: [number, number, number, number];
  start: [number, number]; finish: [number, number];
  /** Where the route leaves one road for another. */
  turns: [number, number][];
}
/** aspect: width over height of the picture. */
export function routeLayout(r: Route, aspect = 1.6, step = 40): Layout {
  const at = (d: number): [number, number] => { const o = spotAt(r, d), f = frameAt(o.strip, o.s); return [f.x, f.z]; };
  const pts: [number, number][] = []; for (let d = 0; d < r.length; d += step) pts.push(at(d)); pts.push(at(r.length));
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity; for (const [x, z] of pts) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
  let w = Math.max(x1 - x0, 400) * 1.3, h = Math.max(z1 - z0, 400) * 1.3; if (w / h < aspect) w = h * aspect; else h = w / aspect;
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  return { path: pts.map(([x, z], i) => `${i ? 'L' : 'M'}${r1(x)} ${r1(z)}`).join(''), view: [r1(cx - w / 2), r1(cz - h / 2), r1(w), r1(h)], start: pts[0], finish: pts[pts.length - 1],
    turns: r.legs.slice(0, -1).filter(l => l.exit).map(l => at(l.at + l.b - l.a)) };
}

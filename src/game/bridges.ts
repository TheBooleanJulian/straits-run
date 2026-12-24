// Footbridges, road bridges and rail viaducts over the expressways, from OpenStreetMap (public/roads/bridges.json, made by
// npm run import:bridges). The map gives each one's line on the ground; this works out where it crosses an expressway, how high it
// must stand to clear it, and where its piers go, then draws them all as one mesh. They are scenery: nothing drives on them.
import * as THREE from 'three';
import { matt } from '../core/surface.ts';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Network } from './network.ts';

export interface BridgeLine { id: number; kind: 'foot' | 'road' | 'rail'; w: number; name: string; pts: [number, number][] }
/** One crossing: its line (x, z) at deck height, the deck's width, and the feet of its piers. */
export interface Span { kind: BridgeLine['kind']; w: number; deck: number; ground: number; pts: [number, number][]; piers: [number, number][] }

/** Headroom over the road below, in metres: LTA asks 5.4 m for footbridges and 5.7 m for road bridges; ours stand a little higher. */
export const CLEAR: Record<BridgeLine['kind'], number> = { foot: 5.8, road: 6.2, rail: 6.8 };
const STEP = 2;

/** The file holds true map positions; the road network is moved so its start is near zero (net.shift), and the bridges must move with it. */
export const placed = (net: Network, lines: BridgeLine[]): BridgeLine[] => lines.map(b => ({ ...b, pts: b.pts.map(([x, z]) => [x - net.shift[0], z - net.shift[1]] as [number, number]) }));

/** Where each bridge crosses an expressway or slip road, and how it must stand there. A bridge already in the road network is left out. */
export function planBridges(net: Network, lines: BridgeLine[]): Span[] {
  const spans: Span[] = [];
  for (const b of lines) {
    // Points every two metres along the line, each with the roads under it.
    const pts: [number, number][] = [];
    for (let k = 0; k < b.pts.length - 1; k++) { const [ax, az] = b.pts[k], [bx, bz] = b.pts[k + 1], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / STEP)); for (let j = 0; j < n; j++) pts.push([ax + ((bx - ax) * j) / n, az + ((bz - az) * j) / n]); }
    pts.push(b.pts[b.pts.length - 1]);
    const under = pts.map(([x, z]) => net.index.at(x, z, 1).filter(h => !h.strip.junction && Math.abs(h.lateral) <= h.strip.half[h.i] + 1.5));
    // Runs of points over the road, joined across a median of up to 40 m.
    let start = -1, last = -1;
    const close = () => {
      if (start < 0) return; const hits = under.slice(start, last + 1).flat(); start = -1; if (!hits.length) return;
      const top = Math.max(...hits.map(h => h.y)), low = Math.min(...hits.map(h => h.y));
      if (top - low > 3) return; // two roads at different levels here: the network already has a bridge, or this is a tangle we leave alone
      const from = Math.max(0, first - 6), to = Math.min(pts.length - 1, end + 6), line = pts.slice(from, to + 1), piers: [number, number][] = [line[0], line[line.length - 1]];
      // A pier in each gap between carriageways that is wide enough to stand in.
      for (let k = first + 1, gap = -1; k <= end; k++) { const clear = !under[k].length; if (clear && gap < 0) gap = k; if (!clear && gap >= 0) { if (k - gap >= 2) piers.push(pts[Math.floor((gap + k) / 2)]); gap = -1; } }
      spans.push({ kind: b.kind, w: b.w, deck: top + CLEAR[b.kind], ground: Math.min(low, 0), pts: line, piers });
    };
    let first = -1, end = -1;
    under.forEach((h, k) => { if (!h.length) return; if (start >= 0 && k - last > 40 / STEP) { close(); } if (start < 0) { start = k; first = k; } last = k; end = k; });
    close();
  }
  return spans;
}

/** The bridges, as one mesh with a colour in each corner. */
export class Bridges {
  readonly group = new THREE.Group();
  readonly spans: Span[];
  constructor(net: Network, lines: BridgeLine[]) {
    this.spans = planBridges(net, lines); const parts: THREE.BufferGeometry[] = [];
    const paint = (g: THREE.BufferGeometry, hex: number) => { const geo = g.index ? g.toNonIndexed() : g, c = new THREE.Color(hex), a = new Float32Array(geo.attributes.position.count * 3); for (let i = 0; i < a.length; i += 3) a.set([c.r, c.g, c.b], i); geo.setAttribute('color', new THREE.BufferAttribute(a, 3)); geo.deleteAttribute('uv'); parts.push(geo); };
    const box = (w: number, h: number, d: number, x: number, y: number, z: number, yaw: number, hex: number) => { const g = new THREE.BoxGeometry(w, h, d); g.rotateY(yaw); g.translate(x, y, z); paint(g, hex); };
    for (const s of this.spans) {
      const concrete = s.kind === 'foot' ? 0xc9c6bd : 0xb3b0a8, t = s.kind === 'foot' ? 0.35 : 0.9;
      for (let k = 0; k < s.pts.length - 1; k++) {
        const [ax, az] = s.pts[k], [bx, bz] = s.pts[k + 1], len = Math.hypot(bx - ax, bz - az); if (len < 0.01) continue; const yaw = Math.atan2(bx - ax, bz - az), mx = (ax + bx) / 2, mz = (az + bz) / 2, rx = Math.cos(yaw), rz = -Math.sin(yaw);
        box(s.w, t, len + 0.05, mx, s.deck - t / 2, mz, yaw, concrete); // the deck
        for (const side of [-1, 1]) box(0.25, 1.1, len + 0.05, mx + rx * side * (s.w / 2 - 0.12), s.deck + 0.55, mz + rz * side * (s.w / 2 - 0.12), yaw, s.kind === 'foot' ? 0x8e979c : concrete); // parapets
        if (s.kind === 'foot') { box(s.w + 0.5, 0.12, len + 0.05, mx, s.deck + 2.7, mz, yaw, 0x5f7380); if (k % 2 === 0) for (const side of [-1, 1]) box(0.12, 2.6, 0.12, mx + rx * side * (s.w / 2), s.deck + 1.35, mz + rz * side * (s.w / 2), yaw, 0x6a7680); } // the covered walkway roof on posts
        if (s.kind === 'rail') box(s.w - 1.2, 0.3, len + 0.05, mx, s.deck + 0.15, mz, yaw, 0x8a8478);
      }
      for (const [x, z] of s.piers) { const h = s.deck - s.ground, wide = s.kind === 'foot' ? 0.7 : 1.6; box(wide, h, wide, x, s.ground + h / 2, z, 0, s.kind === 'foot' ? 0xbab7ae : 0xa9a69e); if (s.kind !== 'foot') box(s.w * 0.8, 0.8, 1.8, x, s.deck - t - 0.4, z, Math.atan2(s.pts[1][0] - s.pts[0][0], s.pts[1][1] - s.pts[0][1]), 0xa9a69e); }
      // A footbridge comes down by a stair tower at each end.
      if (s.kind === 'foot') for (const [x, z] of [s.pts[0], s.pts[s.pts.length - 1]]) { box(3.2, s.deck - s.ground + 2.7, 3.2, x, s.ground + (s.deck - s.ground + 2.7) / 2, z, 0, 0xc2bfb6); box(3.8, 0.15, 3.8, x, s.deck + 2.8, z, 0, 0x5f7380); }
    }
    if (parts.length) { const g = mergeGeometries(parts); g.computeVertexNormals(); const m = new THREE.Mesh(g, matt({ vertexColors: true })); m.castShadow = m.receiveShadow = true; this.group.add(m); }
  }
  /** Fetches the bridges file; before npm run import:bridges has made one, there are simply no bridges. */
  static async load(url: string, net: Network): Promise<Bridges> {
    try { const r = await fetch(url); if (!r.ok) return new Bridges(net, []); const d = await r.json() as { bridges: BridgeLine[] }; return new Bridges(net, placed(net, d.bridges ?? [])); } catch { return new Bridges(net, []); }
  }
}

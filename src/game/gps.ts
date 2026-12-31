// GPS: the fastest drivable way from where the car is to a point picked on the map, over the expressways and city streets.
// No DOM here, so the tests can plan routes on the real map.
import type { Street } from '@thebooleanjulian/world/game/mapfile.ts';
import { unpackStreets } from '@thebooleanjulian/world/game/mapfile.ts';
import { describe, partAt, type Network, type Turnoff } from '@thebooleanjulian/world/game/network.ts';
import { frameAt, type Strip } from '@thebooleanjulian/world/roads/strip.ts';
import type { Cue } from './forks.ts';

export interface Pt { x: number; z: number }
export type GpsKind = 'street' | 'expressway' | 'ramp' | 'turnaround';
/** One road of a route, its shape in map metres. */
export interface GpsLeg { kind: GpsKind; name: string; detail: string; points: Pt[]; length: number; }
/** A turn or the arrival: how far into the route it is, which way, and what the display says. */
export interface GpsStep { at: number; turn: -1 | 0 | 1; title: string; text: string; }
export interface GpsRoute {
  legs: GpsLeg[]; steps: GpsStep[]; points: Pt[]; /** Distance to each point of `points`. */ cum: number[];
  length: number; time: number; destination: Pt; destinationName: string;
}
/** Where a route starts. A road and its distance along it when the car is on a road, otherwise a place to snap. */
export interface GpsAnchor { streetId?: number; s?: number; strip?: Strip; x?: number; z?: number; /** Which way the car faces. Setting off the other way costs a little, as it has to turn round first. */ yaw?: number }
export interface RoadMatch { x: number; z: number; dist: number; kind: GpsKind; name: string }

const CELL = 100, SNAP = 260, OFF_ROUTE = 28, MAX_SPEED = 28;
const EPS = 0.0005, TURN_ROUND = 12, STREET_FIRST = 60;

interface Edge {
  to: number; len: number; time: number;
  kind: GpsKind | 'transfer' | 'connector';
  key: string; name: string; detail: string; speed: number;
  pts: Pt[]; rev?: boolean; /** Driven against the way the street was drawn. */ back?: boolean; /** Against a one-way street: only when there is no other way. */ wrong?: boolean; exit?: Turnoff; transfer?: boolean; connector?: boolean;
}
interface SnapEdge {
  a: number; b: number; len: number; geo: number;
  pts: Pt[]; rev: boolean;
  kind: GpsKind; key: string; name: string; detail: string; speed: number;
  streetId?: number; strip?: Strip; sa?: number; sb?: number;
}
interface Chain { a: number; b: number; snap: SnapEdge }
interface StreetWay { id: number; name: string; one: boolean; a: number; b: number; len: number; snap: SnapEdge }

const streetSpeed = (rank: number) => rank <= 1 ? 14 : rank <= 3 ? 11.5 : rank <= 4 ? 9.5 : rank === 5 ? 7.5 : 6.5;
const stripSpeed = (st: Strip) => st.kind === 'carriageway' ? 25 : st.kind === 'ramp' ? 15 : 5;
const kindOf = (st: Strip): GpsKind => st.kind === 'carriageway' ? 'expressway' : st.kind === 'ramp' ? 'ramp' : 'turnaround';
const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.z - b.z);
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

function polyLen(pts: Pt[]) { let n = 0; for (let i = 1; i < pts.length; i++) n += dist(pts[i - 1], pts[i]); return n; }
function appendPts(into: Pt[], add: Pt[]) { for (const p of add) { const q = into[into.length - 1]; if (!q || dist(q, p) > 0.05) into.push({ x: p.x, z: p.z }); } }
function atDist(pts: Pt[], d: number): Pt {
  if (!pts.length) return { x: 0, z: 0 }; if (d <= 0) return { ...pts[0] };
  let left = d; for (let i = 1; i < pts.length; i++) { const l = dist(pts[i - 1], pts[i]); if (left <= l) { const t = l ? left / l : 0; return { x: pts[i - 1].x + (pts[i].x - pts[i - 1].x) * t, z: pts[i - 1].z + (pts[i].z - pts[i - 1].z) * t }; } left -= l; }
  return { ...pts[pts.length - 1] };
}
/** The part of a polyline between two fractions of its length, in the direction asked for. */
function slicePts(pts: Pt[], geo: number, f0: number, f1: number): Pt[] {
  if (!pts.length) return []; if (Math.abs(f0 - f1) < 1e-9) return [atDist(pts, f0 * geo)];
  const a = Math.min(f0, f1), b = Math.max(f0, f1), d0 = a * geo, d1 = b * geo, out: Pt[] = [atDist(pts, d0)];
  let at = 0;
  for (let i = 1; i < pts.length; i++) {
    const l = dist(pts[i - 1], pts[i]); at += l;
    if (at <= d0 + 1e-7) continue;
    if (at < d1 - 1e-7) appendPts(out, [pts[i]]);
    else { appendPts(out, [atDist(pts, d1)]); break; }
  }
  if (f0 > f1) out.reverse();
  return out;
}

/** A min-heap of nodes by their estimated cost to the goal. */
class Heap {
  private f: number[] = []; private n: number[] = [];
  get size() { return this.n.length; }
  push(f: number, n: number) { const a = this.f, b = this.n; let i = a.length; a.push(f); b.push(n); while (i > 0) { const p = (i - 1) >> 1; if (a[p] <= a[i]) break; [a[p], a[i]] = [a[i], a[p]]; [b[p], b[i]] = [b[i], b[p]]; i = p; } }
  pop(): [number, number] | null {
    if (!this.n.length) return null; const out: [number, number] = [this.f[0], this.n[0]], lf = this.f.pop()!, ln = this.n.pop()!;
    if (this.f.length) { this.f[0] = lf; this.n[0] = ln; let i = 0; for (;;) { const l = i * 2 + 1, r = l + 1; let m = i; if (l < this.f.length && this.f[l] < this.f[m]) m = l; if (r < this.f.length && this.f[r] < this.f[m]) m = r; if (m === i) break; [this.f[m], this.f[i]] = [this.f[i], this.f[m]]; [this.n[m], this.n[i]] = [this.n[i], this.n[m]]; i = m; } }
    return out;
  }
}

export class GpsGraph {
  private nx: number[] = []; private ny: number[] = []; private nz: number[] = []; private adj: Edge[][] = [];
  private snaps: SnapEdge[] = []; private grid = new Map<number, SnapEdge[]>();
  private streets = new Map<number, StreetWay>();
  private stripInfo = new Map<Strip, { positions: { s: number; node: number }[]; chains: Chain[] }>();
  private streetNode = new Map<string, number>();
  private streetEnds = new Map<number, number[]>();
  /** How many real streets and expressway strips went into the graph. */
  readonly counts = { streets: 0, strips: 0, nodes: 0 };

  /** Without anything to work on, `load` fills it in. */
  constructor(net?: Network, streets: Street[] = [], land?: { at(x: number, z: number): number }) { if (net) for (const _ of this.fill(net, streets, land)); }
  /** The same a little at a time, so the picture doesn't freeze meanwhile. */
  static async load(net: Network, streets: Street[], land?: { at(x: number, z: number): number }): Promise<GpsGraph> {
    const g = new GpsGraph(); let t = performance.now();
    for (const _ of g.fill(net, streets, land)) if (performance.now() - t > 8) { await new Promise(r => setTimeout(r)); t = performance.now(); }
    return g;
  }
  private *fill(net: Network, streets: Street[], land?: { at(x: number, z: number): number }): Generator<void> {
    let streetCount = 0, turn = 0;
    // Ordinary streets: each is one line between two junctions, both ways unless one-way.
    for (const s of streets) {
      if (++turn % 100 === 0) yield;
      if (!s.pts || s.pts.length < 2) continue;
      const pts = s.pts.map(p => ({ x: p[0], z: p[1] })), len = polyLen(pts); if (len < 0.5) continue;
      const keyA = `${Math.round(pts[0].x * 10)},${Math.round(pts[0].z * 10)}`, keyB = `${Math.round(pts[pts.length - 1].x * 10)},${Math.round(pts[pts.length - 1].z * 10)}`;
      if (keyA === keyB) continue;
      const endPt = pts.length - 1, yA = (land ? land.at(pts[0].x, pts[0].z) : 0) + s.pts[0][2], yB = (land ? land.at(pts[endPt].x, pts[endPt].z) : 0) + s.pts[endPt][2];
      const a = this.node(keyA, pts[0].x, yA, pts[0].z), b = this.node(keyB, pts[endPt].x, yB, pts[endPt].z);
      if (a === b) continue; streetCount++;
      const speed = streetSpeed(s.rank), name = s.name || (s.rank < 5 ? 'Unnamed road' : 'Side road');
      const snap: SnapEdge = { a, b, len, geo: len, pts, rev: !s.one, kind: 'street', key: `street:${s.id}`, name, detail: '', speed, streetId: s.id };
      this.snaps.push(snap); this.indexSnap(snap);
      this.adj[a].push({ to: b, len, time: len / speed, kind: 'street', key: snap.key, name, detail: '', speed, pts });
      this.adj[b].push({ to: a, len, time: s.one ? 30 + 8 * len / speed : len / speed, kind: 'street', key: snap.key, name, detail: '', speed, pts, rev: true, back: true, wrong: s.one });
      this.streets.set(s.id, { id: s.id, name, one: s.one, a, b, len, snap });
      for (const [n, p] of [[a, pts[0]], [b, pts[pts.length - 1]]] as const) { const k = Math.floor(p.x / 50) * 10000 + Math.floor(p.z / 50); let l = this.streetEnds.get(k); if (!l) this.streetEnds.set(k, l = []); if (!l.includes(n)) l.push(n); }
    }

    // Expressways and slip roads: positions along each strip where a route can change road.
    const included = (st: Strip) => !st.dead && !st.junction;
    const exitFor = new Map<Strip, Turnoff>(); for (const e of net.exits) if (!exitFor.has(e.to)) exitFor.set(e.to, e);
    const posOf = new Map<Strip, Set<number>>();
    const addPos = (st: Strip, s: number) => { if (!included(st)) return; const L = st.s[st.n - 1]; const v = Math.round(clamp(s, 0, L) * 100) / 100; let set = posOf.get(st); if (!set) posOf.set(st, set = new Set()); set.add(v); };
    const transitions: { from: Strip; a: number; to: Strip; b: number; exit?: Turnoff }[] = [];
    const landing = (st: Strip, i: number, on: Strip) => net.index.at(st.x[i], st.z[i], 6).filter(h => h.strip === on && Math.abs(h.y - st.y[i]) < 2).sort((p, q) => Math.abs(p.lateral) - Math.abs(q.lateral))[0]?.s;
    for (const st of net.strips) if (included(st)) { addPos(st, 0); addPos(st, st.s[st.n - 1]); }
    for (const e of net.exits) {
      if (++turn % 10 === 0) yield;
      if (e.closed || !included(e.strip) || !included(e.to) || e.to.junction) continue;
      const a = Math.round(clamp(landing(e.to, 0, e.strip) ?? e.s, 0, e.strip.s[e.strip.n - 1]) * 100) / 100;
      addPos(e.strip, a); addPos(e.to, 0); transitions.push({ from: e.strip, a, to: e.to, b: 0, exit: e });
    }
    for (const st of net.strips) {
      if (++turn % 10 === 0) yield;
      if (!included(st) || !st.to || !included(st.to) || st.to.junction) continue;
      const b = Math.round(clamp(landing(st, st.n - 1, st.to) ?? 0, 0, st.to.s[st.to.n - 1]) * 100) / 100;
      addPos(st, st.s[st.n - 1]); addPos(st.to, b); transitions.push({ from: st, a: st.s[st.n - 1], to: st.to, b });
    }
    let stripCount = 0;
    const labelAt = (st: Strip, s: number) => {
      let idx = st.s.findIndex(v => v >= s); if (idx < 0) idx = st.n - 1;
      const d = describe(net, st, idx), code = partAt(st, idx).road, kind = kindOf(st), exit = exitFor.get(st);
      if (kind === 'expressway') return { name: code || d.name || 'Expressway', detail: d.heading };
      if (kind === 'turnaround') return { name: 'U-turn', detail: d.heading };
      return exit ? { name: exit.num ? `Exit ${exit.num}` : 'Slip road', detail: exit.lines[0] || exit.lines[1] || d.heading } : { name: d.name || 'Slip road', detail: d.heading };
    };
    for (const st of net.strips) {
      yield; if (!included(st)) continue; const set = posOf.get(st); if (!set) continue; stripCount++;
      const sorted = [...set].sort((a, b) => a - b), positions: { s: number; node: number }[] = [], chains: Chain[] = [];
      const kind = kindOf(st), speed = stripSpeed(st);
      for (const s of sorted) { const f = frameAt(st, s), n = this.addNode(f.x, f.y, f.z); positions.push({ s, node: n }); }
      this.stripInfo.set(st, { positions, chains });
      for (let k = 0; k + 1 < positions.length; k++) {
        const p = positions[k], q = positions[k + 1], len = q.s - p.s; if (len < 0.02) continue;
        const n = Math.max(1, Math.ceil(len / 20)), pts: Pt[] = [];
        for (let j = 0; j <= n; j++) { const f = frameAt(st, p.s + (len * j) / n); pts.push({ x: f.x, z: f.z }); }
        const geo = polyLen(pts), { name, detail } = labelAt(st, p.s);
        const snap: SnapEdge = { a: p.node, b: q.node, len, geo, pts, rev: false, kind, key: st.id, name, detail, speed, strip: st, sa: p.s, sb: q.s };
        chains.push({ a: p.s, b: q.s, snap }); this.snaps.push(snap); this.indexSnap(snap);
        this.adj[p.node].push({ to: q.node, len, time: len / speed, kind, key: st.id, name, detail, speed, pts });
      }
    }
    const nodeAt = (st: Strip, s: number) => { const info = this.stripInfo.get(st); if (!info) return -1; let best = -1, gap = Infinity; for (const p of info.positions) { const g = Math.abs(p.s - s); if (g < gap) { gap = g; best = p.node; } } return gap < 0.15 ? best : -1; };
    let transferId = 0;
    for (const tr of transitions) {
      const from = nodeAt(tr.from, tr.a), to = nodeAt(tr.to, tr.b); if (from < 0 || to < 0) continue;
      this.adj[from].push({ to, len: 0, time: tr.exit ? 1.6 : 1.2, kind: 'transfer', key: `transfer:${transferId++}`, name: '', detail: '', speed: 0, pts: [], transfer: true, exit: tr.exit });
    }
    // Where a slip road opens onto a street, join its end to the nearest street end (and a street to an on-ramp's start).
    let connectorId = 0;
    for (const st of net.strips) {
      if (!included(st) || st.kind !== 'ramp') continue; const info = this.stripInfo.get(st); if (!info || !info.positions.length) continue;
      const first = info.positions[0], last = info.positions[info.positions.length - 1];
      const nearStreet = (x: number, y: number, z: number): number => {
        let best = -1, bd = 30, cx = Math.floor(x / 50), cz = Math.floor(z / 50);
        for (let i = cx - 1; i <= cx + 1; i++) for (let j = cz - 1; j <= cz + 1; j++) for (const n of this.streetEnds.get(i * 10000 + j) ?? []) {
          if (Math.abs(this.ny[n] - y) > 3) continue; const d = Math.hypot(this.nx[n] - x, this.nz[n] - z); if (d < bd) { bd = d; best = n; }
        }
        return best;
      };
      if (!st.from && !st.shut[0]) {
        const sn = nearStreet(this.nx[first.node], this.ny[first.node], this.nz[first.node]);
        if (sn >= 0) { const len = Math.hypot(this.nx[sn] - this.nx[first.node], this.nz[sn] - this.nz[first.node]); this.adj[sn].push({ to: first.node, len, time: len / 7 + 1.8, kind: 'connector', key: `connector:${connectorId++}`, name: '', detail: '', speed: 7, pts: [{ x: this.nx[sn], z: this.nz[sn] }, { x: this.nx[first.node], z: this.nz[first.node] }], connector: true }); }
      }
      if (!st.to && !st.shut[1]) {
        const sn = nearStreet(this.nx[last.node], this.ny[last.node], this.nz[last.node]);
        if (sn >= 0) { const len = Math.hypot(this.nx[last.node] - this.nx[sn], this.nz[last.node] - this.nz[sn]); this.adj[last.node].push({ to: sn, len, time: len / 7 + 1.8, kind: 'connector', key: `connector:${connectorId++}`, name: '', detail: '', speed: 7, pts: [{ x: this.nx[last.node], z: this.nz[last.node] }, { x: this.nx[sn], z: this.nz[sn] }], connector: true }); }
      }
    }
    Object.assign(this.counts, { streets: streetCount, strips: stripCount, nodes: this.nx.length });
  }

  private node(key: string, x: number, y: number, z: number): number { const had = this.streetNode.get(key); if (had !== undefined) return had; const n = this.addNode(x, y, z); this.streetNode.set(key, n); return n; }
  private addNode(x: number, y: number, z: number) { this.nx.push(x); this.ny.push(y); this.nz.push(z); this.adj.push([]); return this.nx.length - 1; }
  private cellKey(gx: number, gz: number) { return (gx + 4096) * 8192 + gz + 4096; }
  private indexSnap(s: SnapEdge) {
    for (let i = 1; i < s.pts.length; i++) {
      const a = s.pts[i - 1], b = s.pts[i], x0 = Math.floor(Math.min(a.x, b.x) / CELL), x1 = Math.floor(Math.max(a.x, b.x) / CELL), z0 = Math.floor(Math.min(a.z, b.z) / CELL), z1 = Math.floor(Math.max(a.z, b.z) / CELL);
      for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) { const k = this.cellKey(x, z); let l = this.grid.get(k); if (!l) this.grid.set(k, l = []); if (l[l.length - 1] !== s) l.push(s); }
    }
  }
  /** The closest drivable road within `reach` metres of a point. */
  match(x: number, z: number, reach = SNAP): RoadMatch | null {
    const snap = this.snap(x, z, reach); if (!snap) return null;
    return { x: snap.x, z: snap.z, dist: snap.dist, kind: snap.edge.kind, name: snap.edge.name };
  }
  private snap(x: number, z: number, reach: number, only?: GpsKind) {
    const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL), rings = Math.ceil(reach / CELL) + 1, seen = new Set<SnapEdge>();
    let best: { edge: SnapEdge; frac: number; dist: number; x: number; z: number } | null = null;
    for (let r = 0; r <= rings; r++) {
      for (let gx = cx - r; gx <= cx + r; gx++) for (let gz = cz - r; gz <= cz + r; gz++) {
        if (Math.max(Math.abs(gx - cx), Math.abs(gz - cz)) !== r) continue; const list = this.grid.get(this.cellKey(gx, gz)); if (!list) continue;
        for (const e of list) {
          if (seen.has(e) || (only && e.kind !== only)) continue; seen.add(e);
          let geoAt = 0;
          for (let i = 1; i < e.pts.length; i++) {
            const a = e.pts[i - 1], b = e.pts[i], dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz || 1, l = Math.sqrt(l2), t = clamp(((x - a.x) * dx + (z - a.z) * dz) / l2, 0, 1);
            const px = a.x + dx * t, pz = a.z + dz * t, d = Math.hypot(x - px, z - pz);
            if ((!best || d < best.dist) && d <= reach) best = { edge: e, frac: (geoAt + l * t) / (e.geo || 1), dist: d, x: px, z: pz };
            geoAt += l;
          }
        }
      }
    }
    return best;
  }
  private part(e: SnapEdge, f0: number, f1: number): Edge {
    const pts = slicePts(e.pts, e.geo, f0, f1), len = Math.abs(f1 - f0) * e.len;
    return { to: -1, len, time: len / e.speed, kind: e.kind, key: e.key, name: e.name, detail: e.detail, speed: e.speed, pts, back: f1 < f0 };
  }
  private aimed(e: SnapEdge, f: number): Pt { return atDist(e.pts, f * e.geo); }

  /** Plans the fastest route from an anchor to the road nearest a place, at most `reach` metres from it. Goes against a one-way street only when there is no other way.
   * Throws when there is no road near the place, or no way through. */
  route(from: GpsAnchor, to: Pt, reach = SNAP): GpsRoute { return this.plan(from, to, reach, false) ?? this.plan(from, to, reach, true) ?? (() => { throw new Error('No route found'); })(); }
  private plan(from: GpsAnchor, to: Pt, reach: number, lax: boolean): GpsRoute | null {
    const goal = this.snap(to.x, to.z, reach); if (!goal) throw new Error('No road near there');
    const baseN = this.nx.length; const tempX: number[] = [], tempZ: number[] = [], extra = new Map<number, Edge[]>();
    const tempNode = (x: number, z: number) => { const id = baseN + tempX.length; tempX.push(x); tempZ.push(z); return id; };
    const addExtra = (from: number, e: Edge) => { let l = extra.get(from); if (!l) extra.set(from, l = []); l.push(e); };
    const coord = (id: number): Pt => id < baseN ? { x: this.nx[id], z: this.nz[id] } : { x: tempX[id - baseN], z: tempZ[id - baseN] };

    let startNode = -1, startTemp = -1, startSnap: SnapEdge | null = null, startFrac = 0;
    const tempStart = (e: SnapEdge, f: number) => { const p = this.aimed(e, f); return tempNode(p.x, p.z); };
    let anchored = false;
    if (from.streetId !== undefined && from.s !== undefined) {
      const sw = this.streets.get(from.streetId);
      if (sw) { anchored = true; const f = clamp(from.s / sw.len, 0, 1); if (f <= EPS) startNode = sw.a; else if (f >= 1 - EPS) startNode = sw.b; else { startSnap = sw.snap; startFrac = f; startTemp = startNode = tempStart(sw.snap, f); } }
    }
    if (!anchored && from.strip && from.s !== undefined) {
      const info = this.stripInfo.get(from.strip);
      if (info) { anchored = true; const s = clamp(from.s, 0, from.strip.s[from.strip.n - 1]); const at = info.positions.find(p => Math.abs(p.s - s) < 0.12); if (at) startNode = at.node; else { const c = info.chains.find(q => s > q.a && s < q.b); if (c) { startSnap = c.snap; startFrac = (s - c.a) / (c.b - c.a); startTemp = startNode = tempStart(c.snap, startFrac); } } }
    }
    if (!anchored && from.x !== undefined && from.z !== undefined) {
      // A street first: the car may be under a flyover, whose middle is nearer.
      const s = this.snap(from.x, from.z, STREET_FIRST, 'street') ?? this.snap(from.x, from.z, SNAP); if (!s) throw new Error('No road near here to start');
      if (s.frac <= EPS) startNode = s.edge.a; else if (s.frac >= 1 - EPS) startNode = s.edge.b; else { startSnap = s.edge; startFrac = s.frac; startTemp = startNode = tempStart(s.edge, s.frac); }
    }
    if (startNode < 0) throw new Error('No road near here to start');
    if (startTemp >= 0 && startSnap) {
      if (startFrac < 1 - EPS) { const e = this.part(startSnap, startFrac, 1); e.to = startSnap.b; addExtra(startTemp, e); }
      if ((startSnap.rev || (lax && startSnap.kind === 'street')) && startFrac > EPS) { const e = this.part(startSnap, startFrac, 0); e.to = startSnap.a; if (!startSnap.rev) e.time = 30 + 8 * e.time; addExtra(startTemp, e); }
    }

    let goalNode = -1, goalTemp = -1, goalFrac = 0; let goalPoint: Pt = { x: goal.x, z: goal.z };
    if (goal.frac <= EPS) goalNode = goal.edge.a; else if (goal.frac >= 1 - EPS) goalNode = goal.edge.b;
    else {
      goalFrac = goal.frac; goalNode = goalTemp = tempNode(goal.x, goal.z); goalPoint = { x: goal.x, z: goal.z };
      const fwd = this.part(goal.edge, 0, goalFrac); fwd.to = goalTemp; addExtra(goal.edge.a, fwd);
      if (goal.edge.rev || (lax && goal.edge.kind === 'street')) { const back = this.part(goal.edge, 1, goalFrac); if (!goal.edge.rev) back.time = 30 + 8 * back.time; back.to = goalTemp; addExtra(goal.edge.b, back); }
    }
    if (startTemp >= 0 && goalTemp >= 0 && startSnap && goal.edge === startSnap) {
      if (goalFrac > startFrac + EPS) { const e = this.part(startSnap, startFrac, goalFrac); e.to = goalTemp; addExtra(startTemp, e); }
      if ((startSnap.rev || (lax && startSnap.kind === 'street')) && goalFrac < startFrac - EPS) { const e = this.part(startSnap, startFrac, goalFrac); e.to = goalTemp; if (!startSnap.rev) e.time = 8 * e.time; addExtra(startTemp, e); }
    }

    if (from.yaw !== undefined) for (const e of extra.get(startTemp) ?? []) { const d = direction(e.pts, false); if (d && -Math.sin(from.yaw) * d.x - Math.cos(from.yaw) * d.z < -0.3) e.time += TURN_ROUND; }

    const totalN = baseN + tempX.length, gScore = new Float64Array(totalN).fill(Infinity), parent = new Int32Array(totalN).fill(-1), parentEdge: (Edge | null)[] = new Array(totalN).fill(null), done = new Uint8Array(totalN);
    const h = (n: number) => { if (n === goalNode) return 0; const p = coord(n); return Math.hypot(p.x - goalPoint.x, p.z - goalPoint.z) / MAX_SPEED; };
    const open = new Heap(); gScore[startNode] = 0; open.push(h(startNode), startNode);
    while (open.size) {
      const top = open.pop()!; const u = top[1]; if (done[u]) continue; done[u] = 1; if (u === goalNode) break;
      const relax = (e: Edge) => { const v = e.to, nd = gScore[u] + e.time; if (nd < gScore[v]) { gScore[v] = nd; parent[v] = u; parentEdge[v] = e; open.push(nd + h(v), v); } };
      for (const e of this.adj[u] ?? []) if (lax || !e.wrong) relax(e);
      for (const e of extra.get(u) ?? []) relax(e);
    }
    if (!done[goalNode]) return null;
    const path: Edge[] = []; for (let n = goalNode; n !== startNode; n = parent[n]) { const e = parentEdge[n]; if (!e) throw new Error('No route found'); path.push(e); } path.reverse();

    const legsX: (GpsLeg & { key: string; back: boolean; exit?: Turnoff })[] = []; let totalLen = 0, totalTime = 0, pendingExit: Turnoff | undefined, leadPts: Pt[] = [], leadLen = 0;
    for (const e of path) {
      totalTime += e.time;
      if (e.kind === 'transfer') { pendingExit = e.exit; continue; }
      const pts = e.rev ? [...e.pts].reverse() : e.pts;
      if (e.kind === 'connector') {
        totalLen += e.len; const last = legsX[legsX.length - 1]; if (last) { appendPts(last.points, pts); last.length += e.len; } else { appendPts(leadPts, pts); leadLen += e.len; }
        continue;
      }
      totalLen += e.len;
      const last = legsX[legsX.length - 1];
      if (last && last.key === e.key && last.kind === e.kind && last.back === !!e.back) { appendPts(last.points, pts); last.length += e.len; }
      else {
        const legPts: Pt[] = []; if (leadPts.length) appendPts(legPts, leadPts); appendPts(legPts, pts);
        const leg: GpsLeg & { key: string; back: boolean; exit?: Turnoff } = { kind: e.kind, name: e.name, detail: e.detail, points: legPts, length: e.len + leadLen, key: e.key, back: !!e.back }; leadPts = []; leadLen = 0;
        if (pendingExit && e.kind === 'ramp') { leg.exit = pendingExit; } pendingExit = undefined; legsX.push(leg);
      }
    }
    const points: Pt[] = []; for (const l of legsX) appendPts(points, l.points);
    if (!points.length) points.push({ x: goalPoint.x, z: goalPoint.z });
    const cum = [0]; for (let i = 1; i < points.length; i++) cum.push(cum[i - 1] + dist(points[i - 1], points[i]));
    const legs: GpsLeg[] = legsX.map(l => ({ kind: l.kind, name: l.name, detail: l.detail, points: l.points, length: l.length }));
    const steps: GpsStep[] = []; let at = 0;
    for (let i = 0; i < legsX.length; i++) {
      const l = legsX[i]; at += l.length;
      if (i + 1 < legsX.length) {
        const nx = legsX[i + 1], d1 = direction(l.points, true), d2 = direction(nx.points, false);
        if (nx.exit) {
          const e = nx.exit; steps.push({ at, turn: e.side, title: e.num ? `Exit ${e.num}` : e.side < 0 ? 'Keep left' : 'Keep right', text: e.lines[0] || e.lines[1] || nx.name });
        } else if (d1 && d2) {
          const h1 = Math.atan2(d1.x, d1.z), h2 = Math.atan2(d2.x, d2.z); let delta = h2 - h1; while (delta > Math.PI) delta -= Math.PI * 2; while (delta < -Math.PI) delta += Math.PI * 2;
          const rampText = nx.kind === 'ramp' ? (nx.detail || `onto the ramp`) : `onto ${nx.name}`;
          // Traffic keeps left here, so a U-turn is always to the right. Following the same road, or a nameless one straight on, is not worth a word.
          if (nx.kind === 'turnaround' || (nx.key === l.key && nx.back !== l.back)) { steps.push({ at, turn: 1, title: 'Make a U-turn', text: nx.kind === 'street' ? `on ${nx.name}` : '' }); }
          else if (nx.kind === l.kind && nx.kind !== 'ramp' && (nx.name === l.name ? Math.abs(delta) < 0.85 : Math.abs(delta) < 0.35 && NAMELESS.has(nx.name))) continue;
          else if (Math.abs(delta) < 0.35) { steps.push({ at, turn: 0, title: nx.kind === 'ramp' ? 'Take the ramp' : 'Continue', text: nx.kind === 'ramp' ? rampText : `onto ${nx.name}` }); }
          else if (Math.abs(delta) < 0.85) { steps.push({ at, turn: delta > 0 ? -1 : 1, title: delta > 0 ? 'Keep left' : 'Keep right', text: rampText }); }
          else { steps.push({ at, turn: delta > 0 ? -1 : 1, title: delta > 0 ? 'Turn left' : 'Turn right', text: rampText }); }
        } else steps.push({ at, turn: 0, title: 'Continue', text: `onto ${nx.name}` });
      }
    }
    const end = legsX[legsX.length - 1], destName = end?.kind === 'ramp' ? 'a slip road' : NAMELESS.has(end?.name ?? '') ? 'a side road' : end?.name || goal.edge.name || 'your destination';
    steps.push({ at: totalLen, turn: 0, title: 'Destination', text: 'You have arrived' });
    return { legs, steps, points, cum, length: totalLen, time: totalTime, destination: goalPoint, destinationName: destName };
  }
}
const NAMELESS = new Set(['Unnamed road', 'Side road']);
function direction(pts: Pt[], incoming: boolean): Pt | null {
  if (pts.length < 2) return null;
  if (incoming) { const end = pts[pts.length - 1]; let i = pts.length - 2; while (i > 0 && dist(pts[i], end) < 6) i--; const d = { x: end.x - pts[i].x, z: end.z - pts[i].z }, l = Math.hypot(d.x, d.z) || 1; return { x: d.x / l, z: d.z / l }; }
  const start = pts[0]; let i = 1; while (i < pts.length - 1 && dist(start, pts[i]) < 6) i++; const d = { x: pts[i].x - start.x, z: pts[i].z - start.z }, l = Math.hypot(d.x, d.z) || 1; return { x: d.x / l, z: d.z / l };
}

/** The guide for the top-left card: next turn and how far to it, or the distance left to the destination. */
export function gpsCue(route: GpsRoute, d: number): Cue {
  const remaining = Math.max(0, route.length - d);
  if (route.length < 0.5 || d >= route.length - 6) return { turn: 0, title: 'Destination', text: remaining < 6 ? 'You have arrived' : 'Arriving', left: remaining, soon: true };
  const next = route.steps.find(s => s.at > d + 1 && s.at < route.length - 0.5);
  if (!next) {
    let at = 0, leg: GpsLeg | null = null; for (const l of route.legs) { at += l.length; if (d <= at + 0.01) { leg = l; break; } }
    const title = leg ? (leg.kind === 'street' ? `Continue on ${leg.name}` : `Stay on ${leg.name}`) : 'Continue';
    return { turn: 0, title, text: 'to destination', left: remaining, soon: remaining < 80 };
  }
  const left = Math.max(0, next.at - d);
  return { turn: next.turn, title: next.title, text: next.text, left, soon: left < 140 };
}

/** Whether the car at `index` along the route faces the way it goes: 1 is along it, -1 is the wrong way. */
export function gpsFacing(route: GpsRoute, index: number, yaw: number): number {
  const d = direction(route.points.slice(index, index + 12), false); return d ? -Math.sin(yaw) * d.x - Math.cos(yaw) * d.z : 1;
}

/** Where the car is along the route, looking near the last point reached so loops and passes don't jump ahead. With `yaw`, a stretch driven both ways counts as the way the car faces. */
export function gpsProgress(route: GpsRoute, x: number, z: number, cursor = 0, yaw?: number): { d: number; dist: number; index: number } {
  const pts = route.points, cum = route.cum; if (!pts.length) return { d: 0, dist: Infinity, index: 0 };
  if (pts.length === 1) return { d: 0, dist: Math.hypot(x - pts[0].x, z - pts[0].z), index: 0 };
  const lo = clamp(cursor - 2, 0, pts.length - 2), hi = clamp(cursor + 140, 0, pts.length - 2);
  let best = { d: 0, dist: Infinity, index: lo }, least = Infinity; const fx = yaw === undefined ? 0 : -Math.sin(yaw), fz = yaw === undefined ? 0 : -Math.cos(yaw);
  for (let i = lo; i <= hi; i++) {
    const a = pts[i], b = pts[i + 1], dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz || 1, t = clamp(((x - a.x) * dx + (z - a.z) * dz) / l2, 0, 1), px = a.x + dx * t, pz = a.z + dz * t, d = Math.hypot(x - px, z - pz);
    const score = d + (fx * dx + fz * dz < 0 ? 15 : 0); if (score < least) least = score, best = { d: cum[i] + (cum[i + 1] - cum[i]) * t, dist: d, index: i };
  }
  return best;
}
export { OFF_ROUTE };

/** "480 m" or "12.4 km". */
export function distanceText(m: number) { return m >= 950 ? `${(m / 1000).toFixed(1)} km` : `${Math.max(0, Math.round(m / 10) * 10)} m`; }
/** "14 min" or "1 h 5 min". */
export function timeText(seconds: number) { const m = Math.max(1, Math.round(seconds / 60)); return m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m} min`; }

/** Reads every square's streets from the built map, stopping before its buildings. */
export async function loadGpsStreets(base = '/map/'): Promise<Street[]> {
  const index = await fetch(`${base}index.json`).then(r => { if (!r.ok) throw new Error(`The map did not load (${r.status})`); return r.json() as Promise<{ tiles: string[] }>; });
  const out: Street[] = [], names = index.tiles, batch = 16;
  for (let i = 0; i < names.length; i += batch) {
    const got = await Promise.all(names.slice(i, i + batch).map(async key => {
      const r = await fetch(`${base}${key}.bin`); if (!r.ok || !r.body) throw new Error(`The map square ${key} did not load (${r.status})`);
      const buf = await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
      return unpackStreets(new Uint8Array(buf));
    }));
    for (const l of got) out.push(...l);
  }
  return out;
}

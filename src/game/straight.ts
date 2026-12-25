import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import { frameAt, LAMP_EVERY, makeStrip, StripIndex, widthFor, type Strip } from '@thebooleanjulian/world/roads/strip.ts';
import { laneAt, Traffic } from '@thebooleanjulian/world/traffic/traffic.ts';
import { FLAG } from '@thebooleanjulian/world/game/netfile.ts';
import type { Network } from '@thebooleanjulian/world/game/network.ts';

/** The menu's road: a dead straight expressway, both ways, that goes on for as long as anyone looks at the menu. */
export const LONG = 12000, STEP = 4, LANES = 4, GAP = 3.2;
export function straightNetwork(): Network {
  const half = widthFor(LANES) / 2, n = LONG / STEP + 1, make = (id: string, x: number, way: 1 | -1): Strip => {
    const st = makeStrip(id, 'PIE', 'carriageway', LANES, Array.from({ length: n }, (_, i) => ({ x, y: 1.2, z: way > 0 ? -i * STEP : -LONG + i * STEP, half })));
    st.flags.fill(FLAG.wallL | FLAG.wallR | FLAG.median); st.median.fill(GAP * 10); for (let i = 0; i < n; i++) st.phase[i] = i / LAMP_EVERY; return st; };
  const strips = [make('PIE-E', 0, 1), make('PIE-W', 2 * half + GAP, -1)];
  return { strips, index: new StripIndex(strips), source: { dataset: '', provider: '', timestamp: '', licence: '', licenceUrl: '', attributionUrl: '' }, shift: [0, 0], exits: [], gantries: [] };
}

/** The car cruising along it, in the second lane from the right, with ordinary traffic: slower on its left, faster on its right. */
export class Cruise {
  readonly net = straightNetwork(); readonly road = this.net.strips[0]; readonly traffic: Traffic; readonly world: RAPIER.World;
  /** A little under the 90 km/h limit, or less behind a slower car until that one moves over. */
  speed = 24.2; readonly at = new THREE.Vector3(); readonly yaw: number; private s = 700; private since = 1; private asked = 0;
  constructor(rnd?: () => number) { this.world = new RAPIER.World({ x: 0, y: 0, z: 0 }); this.traffic = new Traffic(this.net.index, null, rnd); this.traffic.target = 72; this.yaw = Math.atan2(-this.road.tx[0], -this.road.tz[0]); this.place(); this.traffic.populate(this.me(), true); }
  private place() { const f = frameAt(this.road, this.s), lat = laneAt(this.road, this.s, 1); this.at.set(f.x - f.tz * lat, f.y, f.z + f.tx * lat); }
  private me() { return { x: this.at.x, y: this.at.y, z: this.at.z, vx: 0, vz: -this.speed, length: 4.6, width: 1.8 }; }
  step(dt: number) {
    for (let left = Math.min(dt, 0.2); left > 1e-6; left -= 1 / 30) { const h = Math.min(left, 1 / 30), lead = this.traffic.leader(90), want = lead ? Math.max(0, Math.min(24.2, lead.speed + (lead.gap - 16) * 0.22)) : 24.2; this.speed += Math.max(-6 * h, Math.min(1.6 * h, want - this.speed));
      if (lead && lead.gap < 50 && lead.speed < 24.2 && (this.asked += h) > 1.2) { this.asked = 0; this.traffic.nudge(this.me(), 0, -1); }
      this.s += this.speed * h; this.place(); this.traffic.step(h, this.me()); }
    // Near the end of the straight, which takes about seven minutes, it starts again.
    if (this.s > LONG - 900) { this.s = 700; this.place(); this.traffic.cars.length = 0; this.traffic.populate(this.me(), true); }
    if ((this.since += dt) > 0.5) { this.since = 0; this.traffic.populate(this.me()); }
  }
}

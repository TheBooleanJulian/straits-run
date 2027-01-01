import type RAPIER from '@dimforge/rapier3d-compat';
import { GROUP } from '@thebooleanjulian/world/roads/collision.ts';
import { frameAt, levelAt } from '@thebooleanjulian/world/roads/strip.ts';
import type { Fork } from './forks.ts';

/** How tall a wall is drawn (m). */
export const TALL = 3.4;
/** How deep the solid part is: it stands behind what is drawn, so a car stops at the picture. And how much taller, so a car thrown up doesn't clear it. */
const DEEP = 0.8, MORE = 1.6;
/** Makes the walls of a race route solid. They need no physics of their own: each is one box across the road. */
export class WallBlocks {
  private world: RAPIER.World; private all: (RAPIER.RigidBody | null)[];
  constructor(world: RAPIER.World, api: typeof RAPIER, forks: Fork[]) {
    this.world = world; this.all = forks.map(f => { if (!f.wall) return null;
      const { strip, s, left, right } = f.wall, w = frameAt(strip, s), mid = (right - left) / 2, edge = [-left, right].map(x => levelAt(strip, w, w.x - w.tz * x, w.z + w.tx * x)), lo = Math.min(...edge) - 0.5, hi = Math.max(...edge) + TALL + MORE, yaw = Math.atan2(-w.tx, -w.tz);
      const body = world.createRigidBody(api.RigidBodyDesc.fixed().setTranslation(w.x - w.tz * mid + (w.tx * DEEP) / 2, (lo + hi) / 2, w.z + w.tx * mid + (w.tz * DEEP) / 2).setRotation({ x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) }));
      world.createCollider(api.ColliderDesc.cuboid((left + right) / 2, (hi - lo) / 2, DEEP / 2).setCollisionGroups(GROUP.wall).setFriction(0.12).setFrictionCombineRule(api.CoefficientCombineRule.Min), body); body.setEnabled(false); return body; });
  }
  /** A wall is solid while it is shown. */
  show(k: number, on: boolean) { const b = this.all[k]; if (b && b.isEnabled() !== on) b.setEnabled(on); }
  dispose() { for (const b of this.all) if (b) this.world.removeRigidBody(b); this.all = []; }
}

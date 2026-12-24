import RAPIER from '@dimforge/rapier3d-compat';
import type { ChunkData } from './chunk.ts';

export const bits = (member: number, filter: number) => (member << 16) | filter;
/** Wheels feel only the road; the body hits everything. */
export const GROUP = { floor: bits(1, 0xffff), wall: bits(2, 0xffff), car: bits(4, 0xffff), wheelRay: bits(8, 1), /* loose bumpers: only the road and the walls stop them */ debris: bits(16, 3) };

export const addChunkColliders = (world: RAPIER.World, data: ChunkData): RAPIER.RigidBody => solids(world, data, data.ref.x, data.ref.z);
export function solids(world: RAPIER.World, data: Pick<ChunkData, 'floor' | 'walls'>, x: number, z: number): RAPIER.RigidBody {
  const body = world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(x, 0, z));
  const add = (m: { v: number[]; i: number[] }, group: number, friction: number) => {
    if (!m.i.length) return;
    world.createCollider(RAPIER.ColliderDesc.trimesh(new Float32Array(m.v), new Uint32Array(m.i), RAPIER.TriMeshFlags.FIX_INTERNAL_EDGES)
      .setCollisionGroups(group).setFriction(friction).setFrictionCombineRule(RAPIER.CoefficientCombineRule.Min), body);
  };
  add(data.floor, GROUP.floor, 0.5);
  add(data.walls, GROUP.wall, 0.12);
  return body;
}

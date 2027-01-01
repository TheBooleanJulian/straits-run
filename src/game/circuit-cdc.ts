// The driving circuit at CDC Ubi, as a closed yard: new Yard(physics, RAPIER, GROUP.floor, GROUP.wall, CDC_UBI).
// ESTIMATES: every number here is a placeholder, a round figure that fits the waiting yard's platform. None is measured or taken from a map or picture of CDC Ubi, so this is not yet its layout. Replace them once there are measurements or a plan we may use.
import type { Plan } from './yard.ts';

export const CDC_UBI: Plan = {
  /* estimate */ long: 120, wide: 80,
  /* estimate */ eight: { cx: 0, cz: 0, x: 12, r: 12, half: 2.5 },
  /* estimate */ ramps: [{ x: 5, z: -28, turned: false, wide: 6, slope: 10, flat: 4, high: 1 }, { x: 45, z: 0, turned: true, wide: 6, slope: 10, flat: 4, high: 1 }],
  /* estimate: a slalom */ cones: Array.from({ length: 8 }, (_, k) => [-25 + k * 8, 28] as const),
};

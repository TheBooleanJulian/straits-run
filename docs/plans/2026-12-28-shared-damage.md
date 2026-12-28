# Shared damage

Other players see the dents on your car. Status: first slice (the model and its rules). Not yet on the wire.

## What is shared
- The four corners of the car, as whole percentages (`shared/damage.ts`).
- A repair counter (`gen`). A repair starts a new generation with a clean car, so a clean car is never read as damage going backwards.
- Nothing else: remote cars are not simulated with their handling, so the handling numbers stay with the driver.

## Who decides
- The driver's page works out the damage, from the same model the driver sees (`world` package, `vehicle/damage.ts`).
- The server checks only the shape of each report (`refuse` in `shared/damage.ts`): corners in 0 to 100, no going backwards within a generation, a repair moves `gen` on by one and starts clean.
- The server cannot check the crash physics. A player can make their own car look worse or better to others. That is the limit we accept: it changes only what others see of your car, not any score or time.

## Next steps (not started)
1. Add `dmg: { gen, corners }` to the `at` message (`shared/online.ts`, parsed like `parseGoods`), sent when it changes, not every tick.
2. `server/world.ts`: keep the last accepted damage per player; drop reports `refuse` rejects.
3. Other pages: draw the remote car's corners on its body (`src/online/crowd.ts` and the fleet).
4. Repair in the game resets `gen` (the existing Repair action).
5. Tests: two pages over the pretend network (as `tests/shared.test.ts`) see the same dents.

## Open decisions
- Should a repair cost something (bottles), so it can't be spammed? Leaning no until the penalty work lands.
- Is a generation bump allowed only from Repair, or any time the car is put back on the road? Leaning Repair only, once it exists in the game.

# Pending

## Needs Julian

- [ ] **Drive it on a real mid-range phone.** Run `npm run dev:phone`, then open the "Network" address it prints on a phone
      on the same Wi-Fi. Check that steering feels right and it stays smooth for 10 minutes. Step 1 isn't finished until this passes.
- [x] Handling on desktop: Julian approved the balance between arcade and simulation on 2026-12-22. Don't retune without asking.

- [x] Sound: Julian says it's OK (2026-12-23). Tyre squeal is newer and still needs a listen.

- [x] Traffic: daytime density approved as off-peak (2026-12-23). Peaks added; say if they feel right.
- [ ] Before a commercial release, have the OpenStreetMap licence position checked (`data/roads/LICENSE.md`).

## Playtest of the live version, 2026-12-23 (Julian)

Nothing here is started. "Seen" comes from Julian's screenshots; "Start at" is where to look first, not a confirmed cause.

### Bugs

- [ ] **Street lamps go through flyovers.** Lamps on an overhead road reach down into the expressway below. Start at: lamp placement in `src/game/scenery.ts`; check for roads above and below. *Done when* no lamp crosses another road's surface or headroom, with a test over the whole map.
- [ ] **Expressway junctions are not modelled properly and don't work.** Julian's map view was centred on the PIE, CTE, KPE and Lornie-Braddell links. The automatic drive test passes each road separately, so it misses changing from one to another. Start at: list every expressway-to-expressway movement on the real map and compare it with the open exits in `network.bin` (for example, no open BKE southbound to SLE link was found; check whether one exists). *Done when* each real movement can be driven from one expressway to the other, with a test per movement.
- [ ] **Mouse pointer disappears on the map** (M). Not reproduced yet. Start at: `#atlas-view` in `src/ui/style.css`, `src/ui/atlas.ts`. *Done when* the pointer is visible over the whole map, including while dragging.
- [ ] **Merge lane markings are still wrong.** Seen: TPE eastbound, about 1.2 km before Exit 7, where a short-dashed line curves across the lanes at a merge. Also KPE southbound, about 100 m before Exit 6, where the right-hand arrow sits across the edge line. Start at: dash and hatch flags in `tools/build-network.ts`, drawing in `src/roads/material.ts` and `src/roads/chunk.ts`.
- [ ] **Walls overlap or stand where they shouldn't.** Seen: a slip road joining the TPE under a flyover, where a barrier end sticks into the lane and walls cross. Also the KPE southbound Exit 6 split, where a thin tunnel wall starts abruptly between the lanes. Start at: the wall rule in `tools/build-network.ts` and end pieces in `src/roads/chunk.ts`. *Done when* a test finds no wall inside another road's driving lanes.

### Changes

- [ ] **Exits must not just stop.** Seen: KPE Exit 6, Airport Road. Each exit should reach a junction where you can U-turn to the other side or take the on-ramp back onto the expressway. This replaces the earlier decision to close exits with a barrier. It needs the streets at each junction, so do it area by area; the first step is to count junction types.
- [ ] **Make invisible walls visible:** a glowing, translucent barrier wherever the drivable area still ends.
- [ ] **New player car: Toyota Corolla.** The current model still looks poor. Open question: a home-made model in code, or a licensed 3D asset. Until Julian decides otherwise, no Toyota name or badge, as in Shin Sekai's rule for the Corolla-inspired Mikuta Jaltis. Keep the approved handling.
- [ ] **Engine sound simulated from the engine type:** cylinder count and layout, firing order, intake, exhaust, load and revs, set per vehicle. Start at: `src/audio/synth.ts` and `src/audio/carsound.ts`.
- [ ] **ERP gantries that charge at peak hours.** Beep and show a charge when passing under one; nothing is actually deducted. 32 real positions are already loaded as `net.gantries` but not drawn. First match each to the right road and direction, because several sit where roads overlap. Open question: invented or real rates.

Suggested order: junctions, walls and markings together (all in the road builder), then lamps, pointer and glowing barriers, ERP, exits, car, engine sound.

## Next for the code

- [ ] Extract the shared folders into a versioned package once handling and phone results are settled. First move what `src/roads/` uses from `src/game/netfile.ts` (flags and part names) into `src/roads/`.
- [ ] Map: hills; buildings mapped as relations (some landmarks); block numbers on flats.
- [ ] Car damage: parts that dent, come loose and affect driving.
- [ ] Traffic: indicators, and going round a stopped car more cleverly.
- [ ] Import the major Sengkang roads for Shin Sekai (step 2 of its plan).
- [ ] Races: tune how fast the rivals are after some real play (`RIVALS` in `src/game/race.ts`); more courses in `src/game/routes.ts`.
- [ ] The coded car model could later be replaced by a proper asset.

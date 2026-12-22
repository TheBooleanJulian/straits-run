# Pending

## Needs Julian

- [ ] **Drive it on a real mid-range phone.** Run `npm run dev:phone`, then open the "Network" address it prints on a phone
      on the same Wi-Fi. Check that steering feels right and it stays smooth for 10 minutes. Step 1 isn't finished until this passes.
- [x] Handling on desktop: Julian approved the balance between arcade and simulation on 2026-12-22. Don't retune without asking.

- [x] Sound: Julian says it's OK (2026-12-23). Tyre squeal is newer and still needs a listen.

- [x] Traffic: daytime density approved as off-peak (2026-12-23). Peaks added; say if they feel right.
- [ ] Before a commercial release, have the OpenStreetMap licence position checked (`data/roads/LICENSE.md`).

## Next for the code

- [ ] Extract the shared folders into a versioned package once handling and phone results are settled. First move what `src/roads/` uses from `src/game/netfile.ts` (flags and part names) into `src/roads/`.
- [ ] Map: hills; buildings mapped as relations (some landmarks); block numbers on flats; ERP gantries (positions are already in `island.json`).
- [ ] Car damage: parts that dent, come loose and affect driving.
- [ ] Engine sound per vehicle type.
- [ ] Traffic: indicators, and going round a stopped car more cleverly.
- [ ] Import the major Sengkang roads for Shin Sekai (step 2 of its plan).
- [ ] Races: tune how fast the rivals are after some real play (`RIVALS` in `src/game/race.ts`); more courses in `src/game/routes.ts`.
- [ ] The coded car model could later be replaced by a proper asset.

# Pending

## Needs Julian

- [ ] **Service-vehicle models are built and verified but not in the game yet.** 23 low-poly models (police, fire, army and buses) with their shared scripts are in `models/` and described in `models/SERVICE_VEHICLES.md`. The 11 cars need their `.glb` copied to the world package and a `SHELLS` row each; the 12 lorries, buses and motorcycles need a game loader from Blender first.
- [ ] **Straits Run PR #203 was merged to `main` at 2026-12-29 07:36 UTC (merge commit `50cabe1`) while its own write-up said gate 2 (per-user data isolation) was not passed.** Find out who merged it. Then choose: keep it and correct the PR description, or revert it on `main` with a new PR. `main` also carries release 0.45.0 (`a8d9ec1`), which is not in `dev`'s history, though the file trees match.
- [ ] **Row-level security is on for `straits_run.players`, `runs` and `times` in production**, with a policy for `straits_run_app` only. Confirm a run works: the `runs` count should go to 20 during a run and back to 19 when it ends. Per-player isolation is still enforced by the game's code, not the database. A two-account test has not been run.
- [ ] **Engine and motor sound:** approved by ear on the listening page. It is merged to the world package's `main` (PRs #47 and #48), but Straits Run does not use it yet. Wiring it in is scheduled after the Claude quota reset on Thu 31 Dec, 10:00 am. Choose: `dev` first for a phone check, or live once checks pass (recommended: `dev` first). Phone cost is not measured.

- [ ] **Drive it on a real mid-range phone.** Run `npm run dev:phone`, then open the "Network" address it prints on a phone
      on the same Wi-Fi. Check that steering feels right and it stays smooth for 10 minutes. Step 1 isn't finished until this passes.
- [x] Handling on desktop: Julian approved the balance between arcade and simulation on 2026-12-22. Don't retune without asking.

- [x] Sound: Julian says it's OK (2026-12-23). Tyre squeal is newer and still needs a listen.

- [x] Traffic: daytime density approved as off-peak (2026-12-23). Peaks added; say if they feel right.
- [ ] Before a commercial release, have the OpenStreetMap licence position checked (`data/roads/LICENSE.md` in thebooleanjulian-world).

## Release 0.23.0, 2026-12-25

- [ ] *Needs Julian:* frame rate on a busy street, and whether street traffic is thick enough. The numbers are in `share` in `src/main.ts`.
- [ ] *Needs Julian:* the ten sports cars and the cockpits. Say which cars to swap.
- [ ] Traffic that leaves the expressways onto the streets and joins from them.
- [ ] Bus numbers on streets from the map's real routes.
- [ ] Rarely, two street vehicles overlap for a while where a queue jams, or one is caught over the line as a light turns red (about one in twenty three-minute runs, and a few cars per run).
- [ ] Right-turning street traffic doesn't wait for oncoming cars at a green light; it only avoids what is in its path.

## Release 0.22.0, 2026-12-25

- [ ] *Needs Julian:* a versus race with a second person, start to finish.
- [ ] *Needs Julian:* the garage at Punggol Road: is it on the patch you meant?
- [ ] Racers pass through each other. Knocks between players would need the server to decide who hit whom.
- [ ] A name on another player's vehicle can hide the road when they are just ahead.

## Release 0.21.0, 2026-12-25

The whole plan is in `docs/plans/2026-12-25-online-places-and-cars.md`.

- [ ] *Needs Julian:* the electric cars' pull and regen, the rain on the glass at speed, and photo mode's **Share** on a real phone.
- [ ] *Needs Julian:* play online with a second person: chat, **Go to** and **Mute**.
- [ ] Speed camera places and limits are only as good as OpenStreetMap. `npm run build:cameras` refreshes them.
- [ ] Reporting a player's name or a chat line. Until then: mute, or hide the chat.

## Release 0.18.0, 2026-12-24: the real map

- [x] Every public street, building, traffic light, bus stop, footbridge and viaduct from OpenStreetMap; coast, reservoirs, rivers and canals; hills from Copernicus.
      The made-up junction links are gone. `tests/island.test.ts` drives every slip road onto its street and back up, and about 280 streets.
- [ ] *Needs Julian:* frame rate in the city (Orchard Road, Shenton Way) and on the TPE, with F3.
- [ ] *Needs Julian:* pavements, lights, shelters, water and hills against the real places, and how grass and kerbs feel.
- [x] Traffic, buses and riders on the streets, stopping at the lights (0.23.0).
- [ ] Steep spots, where the map gives no room to climb: Marina Boulevard and Marina Link into the MCE, Airport Road at the KPE, Tuas West Drive, Lorong 2 Toa Payoh.
- [ ] Low bridges, between 1 and 3 m over a slip road: PIE exits 17D and 38, AYE exit 6, CTE exit 1B. `net` and `island()` in `tests/helpers.ts` find them.
- [ ] Bukit Timah Hill and other steep hills come out gentler than they are, because the elevation is smoothed.
- [ ] Corners at junctions are square; the real ones are rounded.

## Release 0.17.0, 2026-12-24

- [ ] *Needs Julian:* frame rate. F3 now shows script time, triangles, picture size and which slow-down step is on (0 is the full picture).
- [ ] *Needs Julian:* the rain and thunder sounds, and whether a soaked road (a quarter less grip) feels right.

## Release 0.16.0, 2026-12-24

- [ ] *Needs Julian:* are the rivals hard enough, or too hard? `top` and `nerve` for each are in `src/traffic/rivals.ts`.
- [ ] *Needs Julian:* are the race arrows and walls easy to read at speed? They are in `src/game/guidance.ts`.
- [ ] Two rivals can still touch when both move across for the same exit (seen once, at BKE exit 8 on Northern Link).

## Release 0.14.0, 2026-12-24

- [ ] *Needs Julian:* tilt steering on a real phone (Settings, **Steer by tilting the phone**): is it the right way round, and strong enough?
- [ ] *Needs Julian:* the crash sounds, the louder horn, and how far the body leans.
- [ ] *Needs Julian:* bus services per expressway in `src/traffic/services.ts`: add any that are missing.

## Vehicles, 2026-12-24

- [x] Rounder motorcycles, bicycles and riders; a smoother Aldis; rounded lamps; new wheels; a horn for each make; indicator tick.
- [ ] *Needs Julian:* frame rate on High and Ultra (close-up vehicles have about twice as many triangles), and how the horns and tick sound.
- [ ] Next steps are in `docs/vehicles.md`.

## Main menu, 2026-12-24

- [x] First version: Drive, Race, Settings, Controls and About, with the start place and time of day.
- [x] 0.12.0: the shared game shell, with keys you can change, a tour, news and text size.
- [ ] *Needs Julian:* on the phone, check the new menu, the tour and Pause.
- [x] Garage: choose a car and its paint (0.19.0 and 0.21.0).
- [ ] *Needs Julian:* which other start places to offer, and whether the menu should have music.

## Phone controls, 2026-12-23

- [ ] *Needs Julian:* on the phone, check the pedals and handbrake lever (they tilt and glow when held), that **Full screen** hides the
      browser bar on Android and turns the phone sideways, and that the road name no longer runs under the speed and gear box.

## Spots to check on the map

The map now shows pins for places to look at, with **Drive there**. The lists are in `src/game/checks/`; remove a line once that spot
is fine. *Needs Julian:* say whether the pins, the list and the note while driving are clear enough on the phone.

## Playtest of the live version, 2026-12-23 (Julian)

Worked on in the pull request "fix: junctions, exits, walls, lamps, ERP, engine sound and car" (branch `fix/playtest-2026-12-23`).
Everything below passes the tests, but most of it is visual and needs a drive to confirm.

### Bugs

- [x] **Street lamps go through flyovers.** Edge lamps on a raised road now stand on its barrier wherever another road passes
      below. `tests/lamps.test.ts` checks every lamp on the map. *Needs Julian:* look at the PIE/TPE and KJE/BKE flyovers.
- [~] **Expressway junctions.** Slip roads that split off another slip road were wrongly treated as closed, so many real links
      (for example PIE eastbound to the CTE and the KPE) were shut. They are open now: 44 movements between expressways, and
      `tests/junctions.test.ts` drives every one. BKE southbound to KJE westbound by Woodlands Road was only ever found by running
      backwards along a slip road, so movements may no longer do that (43 now; `src/game/moves.ts`).
      With the fresh street data the links the old map cut short are joined (87 movements in 0.15.0).
      Of the 12 once listed as missing, 5 now go by street, 3 were there all along (PIE to KJE is a fork; SLE to BKE and KPE to TPE
      leave near the end of the road) and 4 were never real (exits or joins counted under the wrong expressway). The audit still
      lists PIE to MCE and PIE eastbound to ECP eastbound: only the reverse of street routes, not links that exist in real life.
- [x] **Mouse pointer disappears on the map.** Not reproduced; the map now draws its own crosshair under a mouse, and the cursor
      changes while dragging. *Needs Julian:* confirm on Windows.
- [~] **Merge lane markings.** Where a slip road lies inside the lanes of the road it joins or leaves, its edge line is no longer
      drawn, so only one line shows. Arrows that would not fit inside a lane are left out (51). *Needs Julian:* TPE eastbound
      before exit 7, KPE southbound before exit 6.
- [~] **Walls.** A barrier used to run one sample (4 m) past the point where another road begins, into that road's lanes. Barriers
      now stop where the neighbouring surface starts and get a plain end. *Needs Julian:* the TPE slip road under the flyover and
      the KPE southbound exit 6 split.

### Changes

- [~] **Exits must not just stop.** 210 of 211 exits off the expressways are open and follow the real streets (0.15.0). 166 have a
      U-turn, 160 a way back on in the same direction. (Eight exits near the ends of expressways were not counted before.)
      Replaced in 0.18.0 by the real streets.
- [x] **Make invisible walls visible:** a glowing, translucent screen in the accent colour wherever the drivable area ends.
- [x] **Corolla-sized car.** Proportions of a current Corolla-class saloon (roof 1.43 m, steeper windscreen, roof peak over the
      front seats, short boot). No Toyota name, badge or styling, because of the commercial licence. Handling unchanged.
      *Needs Julian:* a look; a licensed asset is still an open question.
- [x] **Engine sound from the engine type.** `ENGINES` in `src/audio/synth.ts`: three, four, flat four, six, V6, cross-plane V8 and a
      diesel six. The player's car now has a 2.0 litre turbo four (it was a generic six); passing cars and lorries have their own.
      *Needs Julian:* a listen, since the sound approved on 2026-12-23 has changed.
- [x] **ERP gantries.** All 32 drawn on their roads, with a rate panel. Morning and evening peaks beep and show a charge; nothing is
      deducted.
- [~] **ERP: each gantry's own rates** (2026-12-23). 19 LTA gantry groups with their numbers, names, directions and car rates by
      half-hour (`src/game/erp-rates.ts`). Rates come from LTA's release of 23 Nov 2026 and the May 2026 tables; the slots no source
      gave are estimates (listed in `known`). *Needs:* LTA's rate table PDF from OneMotoring, which couldn't be read here, to replace
      the estimates. *Needs Julian:* the gantries we placed ourselves are pins on the map; check each spot, the rate boards, the ERP
      Charge Zone sign and the blue ovals in the lanes against the real ones.

## Bumpers and ERP pairs, 0.8.0 (2026-12-24)

- [x] The second ERP gantry of each pair stands 14 m after the first (`secondFrame` in `src/game/gantries.ts`). *Needs Julian:* is the spacing right?
- [x] Bumpers, front and back, come off the player's car and traffic cars, SUVs, MPVs and vans in a hard knock: about 25 km/h of sudden change, or less once
      that end is badly crushed (`BUMPER_OFF` in `src/vehicle/damage.ts`). Lorries, buses and motorcycles keep theirs. *Needs Julian:* too easy or too hard?
- [x] Cabin in black and beige with a drawn centre screen; rounded door mirrors and bumper gaps on close-up traffic.

## Lighting, 0.8.0 (2026-12-24)

- [ ] *Needs Julian:* frame rate on High and Ultra on the desktop (F3 shows it). It has only run on a software renderer here, where High took about half as long again per frame.
- [ ] *Needs Julian:* the look at each time of day, and in a tunnel.
- [x] Traffic indicators no longer float beside the car: a glow on each model's own lamps, which moves in with a crushed end.

## Traffic models

73 models: 10 each of saloons, SUVs, MPVs, vans, lorries and buses, 9 motorcycles, 3 bicycles and an e-scooter. The bodies are not being matched any more
closely to real vehicles, and real liveries are not being copied (see the trademark note below).
- [ ] Next, for every model alike: smoother surfaces, better wheels and lamp lenses, and less blocky motorcycles and riders.

## Roadside, horns and OBU, 0.7.0 (2026-12-24)

Branch `feature/obu-roadside`. Looked at in a desktop browser and at phone size (844 x 390); never on a real phone, and nobody has listened to it.

- [ ] *Needs Julian:* a listen. NPC horns (car, motorcycle, lorry and bus), your own horn, and traffic passing: does the direction, distance and pitch feel right? Do drivers honk too often?
- [ ] *Needs Julian:* on the phone, the OBU is now under the top right buttons (at the bottom it hid the car). Is it readable, and is the horn button easy to reach?
- [ ] *Needs Julian:* the ERP gantries, direction signs and left-edge lamps against the real ones.
- [x] Aldis size against the real Altis saloon: 4.60 m long, 1.80 m wide and 1.44 m tall on a 2.73 m wheelbase, against 4.63, 1.78, 1.435 and 2.70. Within 3 cm, so left alone; changing it would change the approved handling.
- [x] Aldis door mirrors: a rounded shell with an indicator strip, black underside and glass, 2.09 m across ([picture](docs/aldis-side.png)).
- [ ] Aldis outline: the rear screen ends further forward and the boot looks longer than on the real car. Not changed yet.
- [x] Overhead bridges: part of the real map in 0.18.0. Before that, `public/roads/bridges.json` needs `data/source/osm-bridges.json` (`npm run fetch:osm` on `feature/interchanges`, then `npm run import:bridges`).

## Playtest of 0.7.0, fixed in 0.7.1 (2026-12-24)

- [x] Traffic wheels turn with the distance rolled, trailers included (`hub` and `spin` in `src/traffic/fleet.ts`).
- [x] Stopped vehicles no longer slide sideways towards their lane.
- [x] Lorry and bus windscreens lean back with the cab; they were tilted the wrong way.
- [x] The dials and warning lamps show through a slimmer steering wheel.
- [x] Engine smoke no longer hides the road from the driver's seat or the bonnet view.

## Traffic line-up, 2026-12-23

Worked on in the pull request "feat: sixty Singapore traffic models" (branch `feature/sg-fleet`).

- [ ] *Needs Julian:* drive and look at the traffic up close. Each model should be recognisable from its outline, lamps and grille;
      [docs/fleet.png](docs/fleet.png) shows all 60 from front and back. Say which ones don't read as their real car.
- [ ] *Needs Julian:* the names are sound-alikes of the real ones, as asked. Before a commercial release, have them checked for
      trademark risk along with the OpenStreetMap licence.
- [ ] *Needs Julian:* listen to passing electric cars and hybrids (a motor whine in place of the engine).
- [x] Where a lane ends, a car stopped behind now lets the waiting car in. This fixed jams that the random-traffic test found with
      other seeds. The BKE southbound to KJE merge still lets cars overlap with some seeds (it did before too).
- [x] Motorcycles (nine models, about 12% of traffic) ride anywhere in their lane, squeeze between lanes in a jam and lean into
      bends. Taxis (a tenth of saloons) wear a fleet colour and a TAXI sign, green when free and red when hired; on town roads they
      sometimes stop at the kerb with hazard lights. *Needs Julian:* a look; pins on the map.
- [x] Prime movers pull 20 and 40 foot containers on semi-trailers that bend behind them and cut the inside of a bend.
- [x] Bicycles and e-scooters ride on town roads only (Lornie Highway, Braddell Road and the links across street junctions), at the
      kerb side. In Singapore e-scooters may not use roads at all; they are here because Julian asked for them.
- [ ] Not yet: motorcycle engine sound (they use the car's), pedalling, and riders falling off when hit (they slide like a car).

## Next for the code

- [ ] Extract the shared folders into a versioned package once handling and phone results are settled. First move what `src/roads/` uses from `src/game/netfile.ts` (flags and part names) into `src/roads/`.
- [ ] Map: hills; buildings mapped as relations (some landmarks); block numbers on flats.
- [x] Car damage (2026-12-23): by corner. A knock at the front costs engine power and adds drag, a damaged corner loses grip, a
      front corner bent more on one side pulls the car that way, and a badly hit end loses its lamps. The body dents where it was
      hit. Repair is in the pause menu, and every race starts repaired. *Needs Julian:* a crash or two; pins on the map.
- [x] Garage, sparks, airbags, breakdowns, hazard lights, new screen layout, guardrails and tunnel detail (0.19.0, 2026-12-24).
      *Needs Julian:* how often the engine cuts out, how each vehicle drives, the sounds, and the screen on a real phone.
- [ ] Online, next (docs/plans/2026-12-24-multiplayer-and-leaderboards.md): races against other players, shared traffic, collisions; 
- [x] Leaderboards opened (0.20.1, 2026-12-25): schema `straits_run` applied, Hyperdrive `straits-run-db`.
- [ ] Airbags cannot be seen from outside (the windows are dark); prime movers are driven without a trailer; two-wheelers cannot fall over.
- [ ] Car damage, later: more parts that come loose (bumpers do now), and a slower repair.
- [ ] Traffic: indicators, and going round a stopped car more cleverly.
- [ ] Import the major Sengkang roads for Shin Sekai (step 2 of its plan).
- [ ] Races: tune how fast the rivals are after some real play (`RIVALS` in `src/game/race.ts`); more courses in `src/game/routes.ts`.
- [ ] The coded car model could later be replaced by a proper asset.

## Follow-ups from 0.44.2 (29 Dec 2026)

Straits Run 0.44.2 and the world bridge fix are live. These are not done.

### Verify
- [ ] **Gate 2, per-user data isolation:** check row-level security on the live Supabase database; run a two-account test. Released without it on Julian's instruction.
- [ ] **Driving screen (PR 189, in 0.44.2):** play once; confirm engine start, brake light trail and boost are finished.
- [ ] **Floating buildings pictures:** screenshots with location of the four bridge and roof pieces (OUE Link 407951337, 1283901250, 1283901256, 1205207929) and any unclear piece, for Julian to check. Skipped because of quota.
- [ ] **Footbridge count:** earlier 11 deck points inside new blocks; the stricter check found 2. Unexplained.

### Decide
- [ ] **53 layer-tagged pieces** (overhang audit): keep as they are, or stop blocks beneath layer-tagged buildings (needs a second check if changed).
- [ ] **Overhang-fix decision card:** may still be open in the Overview; confirm and close.
- [ ] **Audit script** `tools/audit-overhangs.ts` on branch `feature/floating-overhangs` in thebooleanjulian-world: keep or delete.

### Blocked on quota (weekly Claude limit, reset was Thu 31 Dec 10:00 am)
- [ ] **Garage interior model:** another agent is on it. Includes the chase camera staying indoors when a bus leaves.
- [ ] **Garage cutscenes** (drive-in and drive-out): after the interior.
- [ ] **Usage watch:** stopped because usage access fails ("fetch failed"). Restart when usage works.

### Cleanup
- [ ] **Leftover worktrees:** C:\dev\straits-busstops-wt and C:\dev\world-floating-wt (permission denied earlier). Retry when nothing is running.
- [ ] **Old branch** chore/sync-main-into-dev (Straits Run): predates this release; check and delete if unused.
- [ ] **Merged branches** fix/bridges-not-filled (Straits Run) and feature/floating-overhangs (world): delete after confirming.

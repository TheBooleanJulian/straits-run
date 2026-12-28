# Pivot: features from ptown-posse.de (plan)

Status: draft for approval. No game code changed by this plan.
Source: the live Schepperland site (ptown-posse.de, Saison 2). The screenshots referenced in the brief were not attached when this was written, so items marked "from brief" rely on the wording only.

## Blocker first
- **Undriveable after a collision.** Already live on `main` via the world pin `52c044e`. At 82% damage the engine stalls about every 12 s under throttle, and a restart takes about 2.4 s (`thebooleanjulian-world` `src/vehicle/breakdown.ts`). Fix the engine rule, not the dents. Needs a choice from the user (see decisions).

## Feature map

| # | Feature (from brief / site) | Straits Run today | Gap | Where it lands |
|---|---|---|---|---|
| 1 | End-of-race card | `raceHud.results` exists | Needs the Schepperland layout: time, placing, earnings, next action | game |
| 2 | Speed camera mugshots during race | Speed cameras flash and log "Caught" (`watch.step`) | No photo card; needs a mugshot asset set (demo art only) | game + assets |
| 3 | Earnings after each race | Bottle payout in PR #127, not merged | Blocked until #127 lands in `dev` | game |
| 4 | Vehicle art style and low poly | Current models are soft-shaded, not low poly | Art direction decision; affects every car | world |
| 5 | HUD: minimap bottom left; speedometer, tachometer, cluster bottom right | Minimap top left, dials bottom left, score top right, nav card bottom right | Re-layout; the TPE nav card and the Chat button share the bottom right | game (CSS, `hud.ts`) |
| 6 | Mud spray when off-road | Water spray and grass grip exist | New surface spray tied to grass and dirt contact | world |
| 7 | More destructible parts: bonnet, wheels, doors; lampposts and signs | Bonnet and doors are not separate parts; lampposts are static scenery | Split parts in the car model; a breakable prop type | world + game |
| 8 | Police cars and emergency services | Not built | Largest item: pursuit AI, wanted levels, roadblocks, and sync in multiplayer | its own plan |
| 9 | Totalled at 100%, respawn with a time penalty | Repair restores the car at any damage; no totalled state | Totalled state, tow or respawn penalty, time-trial rules | game |
| 10 | Cockpit visible through the windows | Windows are opaque black | Held off: only if the performance cost is acceptable (brief) | world, low priority |

## Order
1. Damage blocker: engine stall and restart rule, in `thebooleanjulian-world`, then a pin bump here.
2. HUD re-layout (5): small, visible, and clears the screen before more HUD arrives.
3. Totalled and respawn penalty (9): builds on the damage rules from step 1.
4. Race end card and earnings (1, 3): earnings wait on PR #127.
5. Mud spray (6) and destructible parts (7): world-package work, one PR each.
6. Speed camera mugshots (2): needs the asset decision.
7. Police and emergency services (8): separate plan, after 1 to 6.
8. Art direction (4) and windows (10): after the decisions below.

## Decisions for the user
- **Engine blocker:** a car that limps with dents, or one that keeps driving? Recommended: the engine fix only; leave dents as they are.
- **HUD:** move the TPE nav card up to free the bottom right, or put the cluster above the nav card. Recommended: move the nav card up.
- **Art direction:** low poly across all cars, or only new cars? Recommended: all cars, so the look is consistent.
- **Mugshots:** which art (commission, generated, or placeholder)? Recommended: placeholders until art is agreed.
- **Police:** keep it single-player first, then multiplayer? Recommended: yes.
- **Windows:** hold, as the brief says, unless a performance test shows it is cheap.

## Checks
- Each game change ships with a regression test where the logic is pure (damage, totalled state, penalty).
- Each visual change is checked on a phone and a desktop before promotion.
- Multiplayer: the server checks only the shape of what it receives, as in the damage plan.

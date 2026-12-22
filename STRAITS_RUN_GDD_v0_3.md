# STRAITS RUN

**Document:** Consolidated Game Development Document (GDD)
**Version:** 0.3
**Date:** 22 December 2026
**Status:** Living pre-production baseline; not an implementation handover.

## Repository and dependency relationship

STRAITS RUN lives in its own Git repository and is the first foundation project. It establishes reusable browser-3D technology and production practices that will later be extracted into versioned shared packages for SHIN SEKAI. Do not turn the two games into a monorepo or couple them through direct imports of game-specific code. Keep reusable modules inside STRAITS RUN until their interfaces are stable; extract them into a separate shared package/repository when justified. SHIN SEKAI will consume those packages from its own independent repository.

---

## Contents

- [Product And Mvp](#01-product-and-mvp)
- [World And Geospatial Pipeline](#02-world-and-geospatial-pipeline)
- [Driving And Racing Systems](#03-driving-and-racing-systems)
- [Vehicles And Customisation](#04-vehicles-and-customisation)
- [Ai And Traffic](#05-ai-and-traffic)
- [Technical Architecture](#06-technical-architecture)
- [Backend And Future Multiplayer](#07-backend-and-future-multiplayer)
- [Ui Ux And Performance](#08-ui-ux-and-performance)
- [Production Roadmap And Testing](#09-production-roadmap-and-testing)
- [Data Licensing And Risk Register](#10-data-licensing-and-risk-register)
- [Progression Equipment And Rewards](#11-progression-equipment-and-rewards)
- [Current Decisions And Open Items](#12-current-decisions-and-open-items)

---


<a id="01-product-and-mvp"></a>

# Product And Mvp

## Product definition
**Working title:** STRAITS RUN. **Genre:** open-world highway driving and street racing. **Platform:** desktop and mobile browsers. **World:** 1:1 Singapore expressway road geography, progressively populated. **Competition:** local AI in MVP; online multiplayer later.

This is a standalone game. It may reference SHIN SEKAI, Swinkwun, JULES or the Mikuta Jaltis as optional shared-universe elements, but does not require SHIN SEKAI accounts, missions or progression.

## Design pillars
1. Singapore-authentic road geography and infrastructure.
2. Responsive arcade driving with distinguishable vehicles.
3. Meaningful performance and cosmetic customisation.
4. AI highway racing with route knowledge and overtaking.
5. Free-roam exploration outside events.
6. Browser accessibility with adaptive performance.

## Core loop
Garage → choose/tune vehicle → free roam → discover/select event → race → results/rewards → upgrade/customise → repeat.

## MVP included
- One connected PIE–TPE–KPE–ECP loop, after GIS verification.
- Real-scale road geometry; main carriageways, essential ramps, merges and interchanges.
- KPE tunnel section; ECP coastal context; simplified surrounding city/industrial scenery.
- Free Roam, AI Street Race and Time Attack.
- One fully implemented car; two further archetypes if schedule allows.
- Garage, vehicle selection, basic performance upgrades and cosmetics.
- Local AI opponents and low-density ambient traffic, configurable/off where needed.
- Desktop keyboard/mouse and mobile landscape touch controls.
- Low/Medium/High/Ultra quality presets and manual override.
- Basic local progression/results for prototype; account-backed persistence is a release decision.

## Explicitly out of MVP
- Online multiplayer/matchmaking/live player cars.
- Full Singapore road network.
- Fully detailed buildings or interiors.
- Real-world licensed vehicle brands, badges, liveries or aftermarket brands.
- Police pursuits, wanted levels, trading, user decal marketplace, VR.
- Real-world live traffic integration.

## Vertical slice
A smaller complete section, not a partially populated whole loop: drivable road geometry, collision, one car, chase camera, controls, one interchange or ramp, one tunnel-like section, three AI opponents, one route with checkpoints, race results, garage basics and mobile quality settings.

## Acceptance criteria
- Runs in supported desktop and mobile browsers.
- Player can drive continuously through approved playable geometry.
- Geometry/topology is checked against the approved source data and agreed tolerance.
- Race can start, complete, restart and abort.
- AI follows the route and recovers from minor deviations.
- Checkpoints cannot be skipped to obtain a valid result.
- Tuning changes measurable performance/handling; cosmetics apply correctly.
- Quality can change without breaking simulation or requiring a reload.
- Mobile users can complete all essential gameplay without keyboard/mouse.
- No critical soft-lock, missing collision or unrecoverable race state.

## Open decisions
Final title, exact loop extents/directions, final launch roster, traffic in public race events, account requirement, economy/rewards and monetisation.

---

<a id="02-world-and-geospatial-pipeline"></a>

# World And Geospatial Pipeline

## Geographic scope
**Confirmed:** one connected multi-expressway circuit including tunnels and interchanges. **Proposed:** PIE → TPE → KPE → ECP → PIE. Treat this as a candidate topology until direction-specific carriageways, ramps, connector roads and loop closure are validated against licensed GIS data.

The circuit is a connected road network, not a single race track. Players can free-roam; individual races use shorter directed subsections.

## Fidelity principle
Preserve real-world road centreline geometry, distances, carriageway separation, lane count, ramps, merges, elevation and interchanges wherever source data supports them. Do not compress the map simply to shorten trips. The MVP is a 1:1 road network, not a fully detailed 1:1 city: surrounding buildings may be simplified.

## Data-source strategy
Investigate LTA DataMall geospatial datasets first; assess SLA licensed road-network data where needed; use OneMap for permitted lookup/reference/validation; consider OpenStreetMap only after reviewing ODbL implications. Manual reference capture can fill visual gaps if provenance is recorded.

Do not assume that an API's permission to display a basemap grants permission to extract, transform, bundle or redistribute its underlying geometry. Review dataset-specific licence terms before production use.

## Repeatable import pipeline
1. Acquire dataset and terms.
2. Record provider, dataset ID/title, version/date, CRS, licence, attribution and permitted use.
3. Import vector geometry; filter target expressways and connector ramps.
4. Validate topology, carriageway direction and elevation levels.
5. Transform into a local metric game coordinate frame; retain original source coordinates.
6. Build canonical road graph and lane graph.
7. Generate render meshes, collision meshes and AI paths from the canonical data.
8. Export spatial chunks and manifests.
9. Run automated topology/geometry tests and visual overlay review.

Read the CRS from dataset metadata. Never assume a projection. Do not feed latitude/longitude directly into physics coordinates.

## Canonical data model
Road segment: stable ID, source feature ID, expressway code, carriageway, direction, from/to nodes, centreline, lane count/width, road width, surface, elevation profile, bridge/tunnel flags, source provenance, confidence and chunk IDs.

Node: stable ID, type (merge/split/interchange/ramp/tunnel portal/end), connected segments, elevation level, turn/lane connections and provenance.

Maintain separate but linked graphs:
- Road graph for route planning, navigation, events and streaming.
- Directed lane graph for AI, traffic, lane changes and vehicle paths.

The graph must support multiple vertical levels at one horizontal location. Do not flatten flyovers, underpasses or tunnels into a 2D graph.

## Geometry generation
Generate road surface, lane markings, shoulder/verge, barriers, median, collision surface, AI lane splines, signage anchors and lighting anchors. Use simpler collision meshes than render meshes. Sample curves densely enough for high-speed movement; test normals, twisting, seams and collision gaps.

## Streaming
Partition the network into spatial chunks. Prioritise road/collision geometry ahead of vehicle travel, then nearby scenery. Maintain a safety region around the player. Prefetch based on speed and route direction; use proxy LODs for distant scenery; cancel obsolete requests; recover from failed chunk loads. Chunk dimensions are a measured tuning parameter, not a fixed assumption.

## Validation
Automated: graph connectivity, dangling ends, direction, lane connectivity, ramp continuity, elevation separation, render/collision alignment, route length and checkpoint order. Manual: drive each route in both directions; inspect merges, splits, tunnels, signs and recognisable interchange shapes.

---

<a id="03-driving-and-racing-systems"></a>

# Driving And Racing Systems

## Driving model
Responsive arcade handling with vehicle-specific behaviour: weight transfer, grip, braking, acceleration and recoverable oversteer/understeer. Avoid a full professional simulator in MVP.

Separate input collection, assists/filtering, powertrain, steering/tyre forces, suspension/chassis, collision response, telemetry and camera feedback. Use a fixed simulation timestep and interpolate render transforms.

## Vehicle telemetry
Expose speed, longitudinal/lateral velocity, RPM, gear, throttle, brake, steering, wheel slip, grip estimate, suspension compression, position, heading and current road/lane references. Telemetry powers HUD, AI, tuning and debugging.

## Handling requirements
- Predictable steering; speed-sensitive steering.
- Stable straight-line behaviour and braking distance appropriate to speed/class.
- Distinct acceleration curves and grip limits.
- Recoverable handling; controlled collision response.
- Physics independent of render frame rate.
- Test high-speed impacts, ramps, curves and low-FPS conditions.

## Controls
Desktop: WASD/arrows for steering/throttle/brake; configurable handbrake and other functions; controller support desirable. Mobile landscape: left-side steering zone/wheel, right-side throttle/brake, optional handbrake, camera swipe region, adjustable sensitivity/assist and large touch targets.

## Camera
Third-person chase default. Look-ahead scales with speed; collision avoidance prevents clipping; adjustable distance/sensitivity. Optional hood/bumper views are post-MVP. Avoid excessive camera lag during lane changes.

## MVP modes
**Free Roam:** enter the network, drive without event constraints, discover events; optional ambient traffic.

**AI Street Race:** defined start, directed route, ordered checkpoints and finish; local AI opponents; wrong-way/missed-checkpoint handling; placement/time results.

**Time Attack:** fixed route, timer, checkpoint splits and personal best.

**Highway Battle:** proposed post-vertical-slice signature mode: rolling start, two competitors, lead changes and overtaking; no obvious rubber-banding.

## Race lifecycle
SETUP → GRID/ROLLING_START → COUNTDOWN → RACING → FINISH_PENDING → RESULTS. Additional states: PAUSED, ABORTED, DISQUALIFIED, RECOVERY. Race controller owns transitions; UI only requests permitted commands and displays state.

## Route/checkpoint definition
Race references stable road/lane graph IDs, directed route progress, start transform, ordered checkpoints, finish, allowed direction, opponent count, traffic/weather profile and reward rules. Checkpoints must tolerate high speed but prevent route skipping.

## Traffic
Low-density scripted traffic in MVP: lane graph following, headway, speed variation, conservative lane changes and obstacle avoidance. No spawning inside the player's view/braking envelope. Traffic may be disabled for time trials or weaker devices.

---

<a id="04-vehicles-and-customisation"></a>

# Vehicles And Customisation

## Roster
Use original fictional makes/models. MVP: one fully implemented starter vehicle; two additional archetypes as stretch. Suggested archetypes: lightweight tuner coupe, sport sedan and higher-power grand touring coupe. Distinguish handling profiles, not just skins.

The SHIN SEKAI Mikuta Jaltis may be an optional shared-universe reference only if independently designed and rights-cleared. Do not use Toyota logos or imply a licensed Toyota product.

## Vehicle asset package
Exterior, optional interior, wheels/tyres, glass/lights, collision proxies, suspension/wheel anchors, camera anchors, seating anchors if needed, animation hooks, material variants, LODs, physics config and audio config. Use modular glTF/GLB; keep source high-poly assets outside runtime bundles.

## Data-driven physics
Per-vehicle parameters: mass, centre of mass, wheelbase, track width, torque curve, gear ratios, final drive, drivetrain, steering angle/response, suspension stiffness/damping, tyre grip, brake torque, drag and downforce. Physics scripts must not hardcode vehicle identity.

## Performance upgrades
MVP: engine/power, transmission, tyres/grip, brakes, suspension. Stretch: turbo/boost, differential, weight reduction, aero and ECU maps. Each part modifies explicit parameters; avoid opaque upgrade levels.

## Cosmetics
MVP: paint, wheel design/colour, small body/aero selection and preset decals. Stretch: layered vinyl editor, window tint, lighting, interior and user-generated liveries.

## Garage
Vehicle selection, preview, current stats, upgrade slots, cosmetics, save/restore build, before/after comparison and revert. A simple UI scene is sufficient; a walkable 3D workshop is not required.

## Balance
Track acceleration, braking, cornering, stability and top speed separately. Avoid one dominant upgrade path. Balance AI against the player's build. Use performance classes or event restrictions if needed.

## Persistence
Vehicle instance ID, definition ID, installed part IDs, paint/material config, wheel/decal config, tuning, unlock state and schema version. Backend validates ownership and competitive records when persistent accounts are introduced.

---

<a id="05-ai-and-traffic"></a>

# Ai And Traffic

## AI architecture
AI uses the same road/lane graph as the player. Modules: route planner, lane follower, speed planner, obstacle/gap detection, lane-change planner, overtaking, race strategy, recovery and stuck detection, difficulty profile.

## State machine
FOLLOW_ROUTE, APPROACH_MERGE, HOLD_LANE, PREPARE_OVERTAKE, OVERTAKE, YIELD, AVOID_OBSTACLE, RECOVER, WRONG_WAY_RECOVERY, FINISHED. Log transitions for debugging.

## Lane graph
AI tracks current lane and route progress, selects connected lane paths, maintains target speed and front/rear gaps, changes lanes only through valid connections, handles merges/splits and uses safe fallback paths.

## Difficulty
Beginner: conservative pace and wider gaps. Standard: balanced pace and occasional overtakes. Advanced: stronger pace and decisive but legal-in-game overtaking. Difficulty adjusts target speed, reaction delay, gap acceptance, braking margin and error frequency—not teleportation or impossible grip.

## Fairness
AI should use the same vehicle dynamics constraints as the player. Avoid obvious rubber-banding. Race outcomes should be explainable through pace, route execution and mistakes.

## Ambient traffic
Separate from race opponents. Follow lanes, maintain headway, brake for slower traffic, change lanes conservatively and avoid unsafe spawns. Despawn only outside relevant visibility/simulation ranges.

## Performance tiers
Near player: full physics/decision logic. Mid-distance: simplified dynamics and lower-frequency decisions. Far: lightweight representation or no simulation. Unneeded offscreen traffic unloads.

## Debug overlay
AI state, current/target lane, route progress, target speed, headway, detected obstacles, recovery timer, last transition and physics warnings.

---

<a id="06-technical-architecture"></a>

# Technical Architecture

## Principles
Browser-first, mobile-aware; separate rendering/physics/gameplay/race/UI; canonical road data independent of meshes; data-driven vehicles/races/AI; streaming from the start; single-player does not require backend uptime; multiplayer boundary reserved; share libraries/assets with SHIN SEKAI selectively, not the full runtime.

## Candidate stack
TypeScript; Three.js; React UI; Zustand or equivalent; Rapier candidate for rigid-body/collision primitives; custom vehicle dynamics layer; glTF/GLB; KTX2 textures and Meshopt/Draco as appropriate; Vite; Zod or equivalent schemas; managed backend/database/object storage. Validate choices in a technical spike before lock-in.

## Suggested repository layout
```text
apps/racing-web/src/{app,ui,input,game/{core,world,roads,streaming,physics,vehicles,camera,traffic,ai,racing,garage,audio,telemetry},data,platform}
packages/{road-schema,vehicle-schema,race-schema,shared-math,asset-pipeline,game-config}
services/{api,results,accounts}
tools/{geospatial-import,road-validation,asset-validation,race-route-editor}
```

## Runtime layers
- Application shell: routing, menus, garage, settings, browser lifecycle.
- Game runtime: scene lifecycle, fixed loop, input, pause/resume.
- World runtime: chunks, road graph, environment and collision.
- Vehicle runtime: definitions, dynamics, input, telemetry.
- Race runtime: routes, checkpoints, states, opponents, results.
- AI runtime: lane graph planning and traffic.
- Persistence/platform: local settings, session data, API adapters.

## Simulation loop
Fixed timestep for vehicle/race simulation; render at display refresh; interpolate transforms; clamp accumulated time after tab suspension; pause/suspend safely when hidden; do not tie physics solely to requestAnimationFrame delta.

## Streaming
Spatial chunks, forward prefetch, collision ahead of visual detail, route metadata available independent of distant scenery, LOD/instancing/batching/compressed textures, cancellable prioritised requests and versioned manifests.

## Contracts
Versioned schemas for road segments/lane graph, world chunks, vehicle definitions/parts, race routes, AI profiles, graphics settings, garage and results. Validate at import/API boundaries; arbitrary JSON must not mutate physics directly.

## Observability
FPS/frame-time graph, CPU/GPU timing where available, draw calls/triangles, memory estimates, active chunks, asset load status, physics step time, vehicle telemetry and AI state.

## SHIN SEKAI integration
Potential shared packages: vehicle asset conventions, input abstraction, proven vehicle dynamics, road schema/importer, environment kits, quality settings, audio/UI utilities. Keep account, mission and save schemas independent.

---

<a id="07-backend-and-future-multiplayer"></a>

# Backend And Future Multiplayer

## MVP stance
Early prototype should work without mandatory accounts. Use local settings and temporary/local progression. Before a public release with persistent garages or competitive leaderboards, introduce accounts and server-side validation.

## Backend responsibilities later
Authentication/profile, vehicle definitions/parts, garage ownership/config, progression/rewards, race result submission, leaderboard queries, content configuration and abuse controls.

## Candidate data entities
Player, PlayerSettings, VehicleDefinition, VehiclePartDefinition, PlayerVehicle, VehicleBuild, RaceDefinition, RaceAttempt, RaceResult, Unlock, LeaderboardEntry. Version all persistent schemas.

## Result integrity
For public competitive records, validate race version, ordered checkpoints, elapsed-time plausibility, vehicle build/allowed parts and impossible speed/position discontinuities. Rate-limit submissions. Never trust client-supplied placement or reward amounts.

## Future multiplayer
Do not implement in MVP. Preserve interfaces for authoritative race/session server, server-owned state/results, client input submission, server simulation or validation, client-side prediction for local car, interpolation for remote cars, reconnect/session recovery and anti-cheat checks.

A dedicated authoritative server is preferred for competitive races. Peer-hosted sessions are not recommended for trusted results. Abstract transport so WebSocket or alternatives can be evaluated later.

## Privacy/security
Collect minimum data, do not expose email/account identifiers publicly, provide retention/deletion policy, rate-limit endpoints and never embed server secrets in browser bundles.

---

<a id="08-ui-ux-and-performance"></a>

# Ui Ux And Performance

## Platform
Desktop and mobile browsers together. Mobile active gameplay in landscape.

## Screens
Main menu, garage, vehicle selection, customisation/tuning, Free Roam, event selection, race HUD/countdown, pause/settings, results; profile/leaderboards later.

## Desktop controls
WASD/arrows for steering/throttle/brake; configurable handbrake; mouse for menus and optional camera; controller support desirable; rebind where practical.

## Mobile landscape
Left steering zone/wheel; right throttle/brake; separate handbrake; camera swipe area; large targets; adjustable opacity/position/sensitivity; safe-area support; pause safely on portrait rotation. Do not obscure road visibility.

## HUD
Speed, gear/RPM if used, checkpoint/route indicator, race position, timer/splits, minimap or route ribbon, pause/settings and first-use control hints. Keep overlays minimal.

## Quality controls
Auto recommendation on first launch plus Low/Medium/High/Ultra presets and manual override. Adjust render resolution/pixel ratio, shadow quality/distance, ambient occlusion/screen effects, reflections, foliage/object density, LOD distance, traffic density, particles and post-processing. Collision and simulation must not change with visual quality.

## Performance targets (provisional)
Mid-range mobile: stable 30 FPS target; capable mobile: optional 60 FPS; desktop: 60 FPS target. Avoid severe sustained frame-time spikes during high-speed streaming. Validate on real devices before setting polygon/download budgets.

## Adaptive performance
Start conservatively, monitor sustained frame time, offer automatic reduction or user-controlled adaptive mode, retain explicit override. Never silently alter vehicle physics to compensate for low FPS.

## Accessibility
Remappable controls where practical, camera sensitivity, steering assists, UI scaling, sufficient contrast and non-colour-only race indicators.

---

<a id="09-production-roadmap-and-testing"></a>

# Production Roadmap And Testing

## Milestone 0: data and technical validation
Acquire candidate GIS data and terms; verify PIE–TPE–KPE–ECP topology; build importer; validate coordinate conversion; generate a road mesh; test Three.js streaming and vehicle physics; benchmark a representative mid-range phone. Exit when import is repeatable, a car drives on generated road, mobile approach is viable and no unresolved data-rights blocker remains.

## Milestone 1: driving greybox
Continuous road section, collision, vehicle, chase camera, keyboard/touch input, barriers and telemetry. Exit when driving is stable at normal/arcade speeds, collision works and mobile controls are usable.

## Milestone 2: vertical-slice race
Race route/checkpoints, three AI opponents, start/countdown/finish/results, basic traffic, tunnel/interchange scene, Time Attack and garage UI. Exit when race can start/complete/restart/abort, AI finishes route and results are consistent.

## Milestone 3: MVP world and garage
Complete selected loop at approved fidelity, streaming/LOD, environment dressing, vehicle selection, upgrades, cosmetics, settings and persistence decision. Exit when continuous free roam works and target performance is met on device matrix.

## Milestone 4: public release hardening
Browser compatibility, privacy-aware error reporting, content/data versioning, asset caching, backend abuse controls, release/rollback and support information.

## Test strategy
**Geospatial:** alignment, graph connectivity, carriageway direction, lane connectivity, ramps, elevation, collision alignment, route length/checkpoint order.

**Driving:** acceleration/braking, high-speed stability, barriers, ramps, tunnels, variable frame rate and touch latency.

**AI:** route completion, lane changes, overtaking, traffic avoidance, merges, recovery, stuck detection and difficulty.

**UI:** desktop sizes, mobile landscape, orientation changes, touch targets, quality changes, pause/resume and hidden tabs.

**Performance:** quality presets, high-speed streaming, memory growth, thermal throttling and long sessions.

## Device matrix
At minimum: mid-range Android, lower-end supported Android, recent high-end Android, recent iPhone-class device, integrated-GPU laptop and discrete-GPU desktop. Exact models/browser versions remain open until prototype benchmarking.

## Release gate
Do not expand to more expressways before importer, vehicle control, streaming, mobile baseline and AI race prototype are reliable.

---

<a id="10-data-licensing-and-risk-register"></a>

# Data Licensing And Risk Register

## Geospatial rights
Distinguish API display, dataset download, transformation, derived geometry creation, bundling with a game and redistribution to end users. These rights are not automatically equivalent.

Candidate sources: LTA DataMall GIS datasets; SLA licensed road-network data; OneMap for permitted lookup/reference; OpenStreetMap only after ODbL review; original modelling/survey. Record exact dataset licence and permitted rights. Seek written clarification or a commercial licence where ambiguous.

## Provenance record
Every imported/created asset records asset ID, source/provider, URL or dataset ID, acquisition date, source version, licence, attribution, modifications, redistribution permission, review status and reviewer/date. Unreviewed assets cannot enter public release bundle.

## IP
Use fictional manufacturers, models, badges, logos, aftermarket brands and liveries. Do not reproduce real vehicle designs, logos or protected trade dress without legal clearance. Review road-sign artwork, agency marks, building designs, commercial signage, photos and basemap tiles separately.

## Safety positioning
This is fictional entertainment, not a driving simulator or driver-training product. Do not market it as a way to practise illegal street racing or real-world high-speed driving.

## Risk register
| Risk | Impact | Mitigation |
|---|---|---|
| Geospatial rights unclear | Critical | Resolve before bundling derived geometry |
| Road graph topology errors | High | Automated validation and manual drive-through |
| Multi-level interchange errors | High | Elevation-aware graph and collision tests |
| Mobile performance | High | Early device prototype and scalable quality |
| Unstable high-speed physics | High | Fixed timestep and representative tests |
| AI gets stuck/crashes | Medium/High | Lane graph, recovery state and test harness |
| Streaming pop-in | High | Forward prefetch and proxy LODs |
| Scope expands to all Singapore | High | Keep MVP to one loop |
| Multiplayer complexity arrives early | High | Defer; preserve interfaces only |
| Vehicle IP issues | High | Fictional brands/models and rights review |

## Research references
- LTA expressways: https://www.lta.gov.sg/content/ltagov/en/getting_around/driving_in_singapore/expressways.html
- LTA DataMall: https://datamall.lta.gov.sg/content/datamall/en.html
- Singapore Open Data Licence: https://datamall.lta.gov.sg/content/datamall/en/SingaporeOpenDataLicence.html
- OneMap API docs: https://www.onemap.gov.sg/apidocs/
- OneMap API terms: https://www.onemap.gov.sg/legal/apitermsofservice.html
- SLA digitised land information: https://www.sla.gov.sg/geospatial/digitised-land-information/
- OpenStreetMap copyright/licence: https://www.openstreetmap.org/copyright

## Research-derived notes
LTA DataMall describes geospatial datasets as GIS information available in ESRI Shapefile format. The Singapore Open Data Licence grants broad rights to use, modify and adapt covered datasets subject to conditions and third-party-rights limitations. OneMap API terms separately govern API use and do not grant rights over all IP accessible through APIs. SLA lists road-network data as available for licensing. These are research starting points, not legal advice; re-check current terms and the exact dataset licence before commercial distribution.

---

<a id="11-progression-equipment-and-rewards"></a>

# Progression Equipment And Rewards

**Project:** STRAITS RUN
**Status:** Design decisions consolidated from owner selections through 21 December 2026.

## 1. Core progression principles

- Race performance drives equipment acquisition.
- Equipment rewards use random part selection with rarity tiers.
- Randomness selects the awarded part; each part's specifications are fixed.
- No player-level or vehicle-level installation gates apply.
- Mechanical build progression is vehicle-specific. Cosmetics may be shared where they are genuinely car-agnostic.

## 2. Equipment categories

Candidate categories carried forward from the initial design: engine/turbo, transmission, tyres, brakes, suspension, ECU/performance electronics and aerodynamics. Final category taxonomy and compatibility matrix remain subject to balancing.

## 3. Rarity and part specifications

- Rarity tiers: Common, Uncommon, Rare, Epic and Legendary.
- Higher rarity generally offers stronger performance potential.
- Variants within a rarity tier can specialise in different attributes/build styles.
- Copies of the same part have identical fixed specifications. There are no per-copy random stat rolls.
- Rarity determines the maximum upgrade level; exact caps remain open.
- Previously suggested drop rates are provisional only and are not approved.

## 4. Installation and ownership

- One installed part per equipment category per vehicle.
- Replacing a part returns the displaced part to inventory.
- Mechanical/performance equipment is vehicle-specific and cannot be transferred between cars. Its accumulated upgrades remain with that equipment and vehicle.
- Only genuinely car-agnostic parts and visual decor may be shared across compatible vehicles. Examples: underglow, decals and wheel rims.
- No player-level or vehicle-level installation requirements. Compatibility is the only installation gate.

## 5. Duplicate handling

There is no duplicate protection. A player may receive a part they already own at any time. Duplicates may be retained, sold for credits or dismantled for materials.

## 6. Equipment upgrades

- Upgrading requires both in-game credits and dismantling materials.
- Upgrades are permanent; there is no reset or reversal.
- Replacing, selling or dismantling an upgraded part does not refund credits or materials.
- Upgraded mechanical equipment cannot be transferred to another vehicle.
- Exact costs, upgrade level count, rarity caps and stat scaling remain open.

## 7. Equipment comparison UI

Show summary ratings first, with expandable detailed specifications. Detailed stats should include relevant dimensions such as acceleration, top speed, grip, braking and weight. The pre-install view should compare the candidate part against the currently installed part.

## 8. Post-race equipment rolls

- Finishing position determines base equipment rolls.
- Performance achievements add bonus rolls.
- Bonus accumulation uses diminishing returns.
- Achievements are tracked separately, not collapsed into one overall performance score.
- Each achievement type may repeat, but has its own per-race trigger limit.
- Achievement difficulty is fixed; it does not scale with race difficulty.
- Achievement tiers are Easy, Medium and Difficult; harder achievements contribute more towards bonus rolls.
- During races, achievements produce subtle live notifications. A compact HUD automatically selects relevant achievements and displays their progress. Players cannot customise the tracked list for now.
- After the race, show a detailed achievement breakdown and how each achievement contributed to bonus rolls.

## 9. Achievement and reward formula — implementation contract

The confirmed conceptual formula is:

`total_rolls = placement_base_rolls + diminishing_return_bonus_rolls`

Bonus progress is accumulated from individually tracked achievements, subject to each achievement's trigger limit and fixed tier value. Exact numerical values, placement mapping, trigger limits, diminishing-return curve and rounding rules remain unresolved. Do not invent final constants in implementation. Keep them data-driven and configurable.

## 10. Open balancing decisions

- Base rolls by finishing position.
- Achievement catalogue, fixed difficulty tier and per-race trigger limit.
- Contribution values for Easy/Medium/Difficult achievements.
- Diminishing-returns function and conversion thresholds.
- Drop rates by rarity and any event-specific reward modifiers.
- Equipment part catalogue, compatibility and rarity distribution.
- Upgrade level count, rarity caps, costs, material recipes and stat scaling.
- Sell values and dismantle yields.
- Whether non-race activities can award equipment or materials.

## 11. Status discipline

The rules above are confirmed design direction. Numerical economy values are open. Prior suggested rarity percentages are not approved and must not be represented as final.

---

<a id="12-current-decisions-and-open-items"></a>

# Current Decisions And Open Items

## Confirmed product direction

- Working title: **STRAITS RUN** (subject to trademark/domain clearance).
- Separate browser-based open-world expressway driving/racing game, with its playable world restricted to Singapore's expressway network.
- Desktop and mobile browsers; mobile gameplay in landscape with touch controls.
- Simcade handling: responsive and believable, with weight/momentum, speed-sensitive steering, grip, understeer/oversteer, suspension/weight transfer and recoverable traction loss.
- Open-world free roam with races initiated while exploring.
- AI opponents and ambient traffic in MVP. Multiplayer is deferred.
- Full day/night cycle; weather is a separate configurable dimension.
- No police pursuits, no full city street network, no real-time live traffic and no licensed real-car brands/models in the initial roster.
- Full target is the connected Singapore expressway network, not merely the early PIE–TPE–KPE–ECP test route. Build and validate in connected sections.
- Road geometry should preserve real-world scale and topology where practical, including directionality, ramps, interchanges, tunnels and elevation.

## Initial vehicle roster

Four fictional archetypes, all available from the start:

1. Japanese tuner — agile, turbocharged, tuning-friendly.
2. European performance GT — precision handling and balanced cornering.
3. American muscle/sports car — high torque, strong acceleration and greater mass.
4. Chinese performance car — contemporary performance character; exact EV/hybrid/petrol powertrain remains open.

Cars are original fictional designs and names unless rights are obtained. Each has a distinct handling profile and upgrade path.

## Confirmed equipment and reward rules

See `11-progression-equipment-and-rewards.md` for the complete system. In summary: one part per category; mechanical equipment is vehicle-specific; only car-agnostic cosmetics can be shared; no duplicate protection; fixed part stats; rarity-based upgrade caps; permanent upgrades; upgrades require credits and dismantling materials; placement determines base rolls and individually tracked achievements add diminishing-return bonus rolls.

## Proposed architecture — not yet locked

- Three.js, TypeScript and React UI are leading candidates.
- Rapier is a candidate physics foundation with custom vehicle dynamics.
- GLB/glTF, KTX2 and mesh compression are candidate asset formats/pipeline choices.
- Elevation-aware road graph and chunk streaming are essential design requirements.
- Backend and persistence provider choices remain open.

## Open / research-required items

- Verify geospatial data availability, licensing and redistribution rights.
- Define authoritative expressway graph and complete route topology.
- Select the first vertical-slice segment without redefining the final world boundary.
- Finalise car names, silhouettes, dimensions, powertrains and baseline stats.
- Finalise race modes and event discovery/start/finish structure.
- Finalise traffic density, ambient spawn profiles and AI opponent roster.
- Tune physics parameters and mobile steering assist.
- Finalise equipment categories, drop rates, reward constants and upgrade economy.
- Decide persistence/account model before implementing long-term progression.
- Set device matrix and performance budgets after prototype benchmarks.

## Status rules

Confirmed = owner-selected. Proposed = candidate direction. Open = unresolved. Research required = needs external data, rights review or technical validation.

---


# Current confirmed progression decisions (22 December 2026)

This appendix consolidates the latest owner-confirmed decisions. It takes precedence over older provisional suggestions where they conflict.

## Equipment ownership and installation

- Mechanical/performance parts are vehicle-specific and cannot be transferred between cars. Upgrades remain tied to the original vehicle and equipment.
- Only genuinely car-agnostic parts and visual decor may be shared across compatible vehicles, including underglow, decals and wheel rims.
- Each vehicle has one installed part per equipment category. Replacing a part returns the displaced part to inventory.
- Any acquired part can be installed immediately if compatible. There are no player-level or vehicle-level installation requirements.

## Rarity, stats and upgrades

- Higher rarity generally provides stronger performance potential; variants within a rarity tier can specialise in different attributes.
- Every copy of the same part has identical fixed specifications. No per-copy random stat rolls.
- Equipment display combines summary ratings with expandable exact specifications.
- Upgrade costs require both credits and materials from dismantling equipment.
- Upgrades are permanent and cannot be reset. No resources are recovered when upgraded equipment is replaced, sold or dismantled.
- Maximum upgrade level is rarity-based: higher rarity can reach higher levels. Exact caps, costs and scaling remain open.

## Duplicates and rewards

- There is no duplicate protection. Duplicates may be kept, sold for credits or dismantled for materials.
- Finishing position determines base equipment rolls. Performance achievements add bonus rolls.
- Bonus accumulation uses diminishing returns.
- Achievements are tracked separately, each with a per-race trigger limit.
- Achievement difficulty is fixed and does not scale with race difficulty. Easy, Medium and Difficult tiers contribute different values; harder achievements contribute more.
- During races, subtle notifications and a compact automatically selected HUD tracker show progress. Players cannot customise the tracked list for now.
- After races, show a detailed achievement breakdown and contribution to bonus rolls.

## Unresolved numerical design

Do not invent final balancing constants. The following remain open and should be data-driven: placement-to-base-roll mapping; achievement catalogue and trigger limits; tier contribution values; diminishing-returns curve and thresholds; rarity drop rates; equipment catalogue and compatibility; upgrade levels/caps/costs/stat scaling; sell values and dismantle yields. Previously suggested rarity percentages are not approved.

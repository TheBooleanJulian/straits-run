# Virtual Singapore Filming — Accuracy MVP Spec Pack (PRIVATE)

Prepared Thu 31 Dec 2026 · For Julian Cheung · Companion to MARKETING-PLAN.md (same folder)
**Guard:** SHIN SEKAI public timing is Julian's call. Private plan only; nothing external, no outreach.
Positioning (approved): "The Singapore you can film in — real map, scriptable camera, no permits,
no weather, same shot every time." MVP scope: 5 corridors × 6 hero shots = 30, scriptable camera
paths, deterministic replay export 9:16/16:9, watermarked free tier.

---

## 1. Accuracy definitions + measurable acceptance criteria

"Accuracy" is four separate bars. MVP must nail (1) and (2), pattern-match (3), preset (4).
A hero shot ships only when all four pass for that shot. Criteria are testable, not vibes.

### 1.1 Geographic accuracy — roads/junctions from data, never hand-placed
- **Source of truth:** road centrelines, junction topology, expressway geometry from data (§2).
  Hand-placement allowed only as a logged correction with a reference-photo citation.
- **Acceptance:**
  - Junction topology match: every hero-corridor junction has the same arms, slip roads,
    flyover/underpass layering, and turn restrictions as the data source + reference photo.
    Automated check: graph-isomorphism diff between built road graph and source graph per
    corridor; zero unexplained diffs.
  - Centreline deviation ≤ 2 m (estimate; lane-width scale) vs source geometry inside
    hero corridors; ≤ 10 m in filler map.
  - Lane counts exact on hero corridors (incl. bus lanes, turning pockets); ERP gantry,
    sign gantry, and speed-camera positions within ±10 m of reference.
  - Gradient: expressway ramps/flyovers visually correct layering; absolute elevation
    tolerance ±3 m (no public SG lidar — see §2).
- **Fail example:** a missing slip road at a hero interchange = shot blocked, however pretty.

### 1.2 Recognisability accuracy — a Singaporean names it in 3 seconds
- **Definition:** unprompted location identification from a 3-second silent clip/still.
- **Identification test protocol (per hero shot):**
  - n ≥ 10 testers who live/have lived in SG, not involved in the build, no priming
    (no corridor name, no "which junction is this" hints beyond "where is this?").
  - Pass: ≥ 80% identify the correct location/corridor (exact junction for junction shots,
    correct estate/town for heartland shots, correct landmark for skyline shots) within 3 s.
  - Blind A/B: render vs reference photo at matched camera, shown side-by-side to a
    separate n ≥ 10; pass if ≥ 70% rate the pair "same place" and median defect score
    (below) ≤ 2.
  - Landmark silhouette tolerance: hero landmark outline angular deviation ≤ ~2° from
    reference camera (estimate; measured by overlay diff in validation tool, §3).
    Relative heights of the 5 tallest visible buildings within ±10% of reference.
  - Colour/light: recognisable SG palette — HDB block colour blocking present, road-marking
    yellow/white correct, vegetation density plausible. Scored, not measured (defect rubric).
- **Defect rubric (per shot, Julian scores; same habit as Museku render iteration):**
  0 = indistinguishable place · 1 = right place, minor surface defects · 2 = right place,
  one noticeable wrong element · 3 = ambiguous place · 4 = wrong place.
  Ship gate: median ≤ 2 across testers, no single defect scored 4 by Julian.

### 1.3 Surface accuracy — correct pattern, invented names (IP-safe by design)
- Signage: LTA sign grammar exact (green directional, blue informational, font weight,
  arrow logic, exit numbering pattern) with **genericised destinations** where a real name
  would imply endorsement — real road/place names are facts, brand names are not.
- Liveries: bus/taxi/vehicle colour blocking correct, **no operator logos, no real plates**
  (plate format correct: Sxx #### x pattern, invented numbers).
- Shopfronts/hoardings: invented names in correct SG retail grammar (kopitiam, minimart,
  clinic, tuition centre) — never real chains by default.
- **Acceptance:** automated asset lint — zero real brand strings/logos in shipped asset
  manifest; Julian spot-check per corridor. Brand packs only with client-supplied rights.

### 1.4 Temporal accuracy — traffic + light presets, not a simulation
- 3 lighting presets MVP: midday, golden hour, night (wet-road variant post-MVP).
  Sun angle per preset matched to SG latitude (~1.35°N) for the stated date/time ±30 min.
- Traffic density: 3 density presets (off-peak / peak / jam) per corridor, vehicle mix
  and density calibrated against LTA DataMall expressway travel-time bands and Julian's
  reference footage; acceptance = density within ±25% (estimate) of reference count per
  100 m in matched frame, correct direction/side (left-hand traffic, always).
- No live-data claim at MVP: presets are labelled presets. "Live traffic" is a Phase 3
  feature only if DataMall feed integration is built and labelled with data timestamp.

---

## 2. Data sources and licences (verified 31 Dec 2026; not legal advice)

| Source | What it gives | Licence (verified) | Use in MVP |
|---|---|---|---|
| **OpenStreetMap** (Geofabrik SG extract) | Roads, junctions, building footprints (~97.7% of public residential footprints mapped in SG per Chen 2020 via NUS UAL), heights sparse outside CBD | **ODbL 1.0**: commercial use explicitly allowed, attribution required, share-alike on derivative *databases* if publicly distributed; produced works (renders/video) need attribution, not share-alike | Primary geometry. Attribution in product + credits. Keep derived-DB question for legal review before distributing map data itself |
| **HDB via data.gov.sg** | Official HDB building footprints (13,436 records, Nov 2025 coverage) + Property Information (max storeys, year built) | **Singapore Open Data Licence v1.0**: commercial use, copy/modify/adapt allowed; conspicuous attribution; no implied endorsement | Heartland corridor truth: footprints + heights (storeys × ~3 m, labelled estimate) |
| **OneMap (SLA)** | Geocoding, routing, planning areas; basemaps are image tiles, **not vector** | API Terms: commercial use allowed; datasets under Singapore Open Data Licence; attribution/logo on basemaps; access revocable | Address/place resolution, validation cross-checks. **Not** a geometry source |
| **LTA DataMall** | Traffic incidents/images, expressway travel times, bus/taxi/carpark data | Singapore Open Data Licence + LTA API ToS; free AccountKey; up to 10M calls/day | Temporal calibration now; possible live-traffic feature later. Attribution required |
| **Overture Maps buildings** | Merged footprints+heights (OSM + Microsoft ML + Google + Esri) | Theme licence **ODbL** (contains OSM); Microsoft footprints alone CDLA Permissive 2.0 | Gap-fill footprints outside HDB; still ODbL — not an escape from share-alike |
| **URA Master Plan (data.gov.sg)** | Land-use/planning polygons; indicative building footprints (incomplete) | Singapore Open Data Licence (dataset-specific terms; some URA/HDB OneMap layers restrict commercial reliance — check per dataset) | Land-use colouring/filler only, never hero truth |
| **NUS Urban Analytics Lab 3D HDB** | LoD1 CityJSON/OBJ of HDB blocks (OSM footprints × HDB storeys) | Open data; cite NUS UAL + HDB + OSM | Bootstrap heartland massing; verify freshness vs 2025 HDB release |

**Hard facts shaping the pipeline:**
- No public lidar / open 3D city model for SG (Virtual Singapore data not public).
  Heights = storeys × ~3 m estimates + hand-tuned hero landmarks. Labelled as such.
- OneMap gives no vector geometry; anyone promising "SLA-accurate vectors" is selling tiles.
- ODbL share-alike bites on distributing a derivative *database*, not on selling renders —
  but shipping the game/app with embedded derived map data is the grey zone.

**Needs legal review (before Studio/commercial licence launch, per marketing plan):**
1. ODbL derivative-database exposure of the shipped app/map packs; attribution placement.
2. Building likeness / get-up trademark risk for iconic landmarks (stylise silhouettes).
3. Per-dataset terms where HDB/URA layers restrict commercial reliance.
4. Creator licence terms vs upstream licences (cannot grant rights Julian doesn't hold).

Sources: onemap.gov.sg/legal/apitermsofservice.html · datamall.lta.gov.sg Singapore Open
Data Licence + API ToS · osmfoundation.org Licence/Legal FAQ (ODbL) · data.gov.sg HDB
Existing Building / Property Information datasets · ual.sg 3D HDB release + open urban
data guide · Overture Maps buildings theme licence (ODbL) via docs.overturemaps.org.

---

## 3. Pipeline

```
ingest → normalise → map build → hero detailing → validation loop → shot library → render/export
```

1. **Ingest (Python, scripted, reproducible):** Geofabrik SG OSM extract; HDB footprints +
   property info (data.gov.sg); Overture buildings bbox pull for corridor gap-fill;
   LTA DataMall calibration snapshots. Every ingest stamped: source, date, licence,
   attribution string → `DATA-LICENCES.md` in repo, generated not hand-written.
2. **Normalise:** project to local metric CRS (SVY21 / EPSG:3414), clip to corridor
   bounding boxes + filler island at low detail, conflate HDB footprints over OSM
   (official wins), heights = storeys × 3 m with `height_source` tag per building.
3. **Map build (Three.js/web, Julian's stack):** procedural roads from centrelines
   (lane markings, gantries, barriers as instanced assets), extruded building massing
   with HDB colour-blocking shader, vegetation scatter. Deterministic seed per build;
   build hash shown in-app (TBJ version+hash rule).
4. **Hero-corridor detailing:** hand-authored overlay layer per corridor (landmark
   silhouettes, sign gantries, distinctive blocks) stored as diffs over procedural base —
   never edits to base data, so re-ingest doesn't destroy detailing.
5. **Validation loop:** reference-photo pairs — Julian's archive first (900+ shoots),
   targeted reshoots for gaps. Tool: matched-camera overlay (render over photo, swipe),
   defect rubric scoring (§1.2), identification-test runner (clip → tester form → pass/fail
   per shot). One defect at a time, scored, re-rendered — same iteration discipline as
   Museku renders.
6. **Shot library:** 30 hero shots as versioned JSON (camera path + preset + corridor +
   validation status). A shot enters the library only at ship gate (§1.2).
7. **Render/export:** in-browser capture for creator tier; headless render queue for
   API tier. **Constraints:** Julian's PC has weak cooling + tight storage — heavy renders
   and CI builds go to cloud/CI (GitHub Actions / Cloudflare) with artefacts in R2;
   local machine is for authoring and validation, not overnight render farms.
   Cost guardrail: render minutes metered from day one (feeds API pricing, marketing plan §3).

---

## 4. The 5 MVP corridors × 6 shots

Selection logic: one corridor per paying story (causeway comedy, second crossing, motoring,
property/heartland, skyline/brand), each recognisable in 3 s, each filmable without permits
in real life only at cost/pain — that's the product.

### C1 — Woodlands Causeway approach (BKE → checkpoint gantry) · story: causeway/JB comedy, BorderDash archetype
1. Driver POV, gantry queue crawl, 9:16, 8 s — "back by lunch" hook shot.
2. Aerial orbit of checkpoint approach + queue geometry, 16:9, 10 s — establishing.
3. Side-tracking jam shot, buses/motorbikes passing stationary car, 9:16, 6 s.
4. Sign-gantry pass (genericised destinations, correct grammar), driver POV, 9:16, 5 s.
5. Golden-hour causeway viaduct sweep, drone-style, 16:9, 8 s.
6. Night queue, brake-light river, static elevated, 9:16, 6 s — loopable.

### C2 — Tuas Second Link approach (AYE → Tuas) · story: the smart alternative, motoring/EV
1. Free-flow expressway run, chase cam, 9:16, 8 s — contrast cut vs C1 jam.
2. Interchange flyover weave, aerial, 16:9, 10 s.
3. ERP gantry pass at speed, low tracking, 9:16, 4 s — explainer staple.
4. Industrial-estate edge + link bridge reveal, drone push-in, 16:9, 8 s.
5. Golden-hour bridge crossing, side dolly, 9:16, 8 s.
6. Night light-trail static, long-exposure look, 16:9, 6 s.

### C3 — Expressway hero stretch (PIE/CTE interchange zone) · story: motoring, insurance, COE/ERP explainers
1. Multi-level interchange aerial orbit, 16:9, 12 s — the "only in SG" geometry shot.
2. Driver POV merge/weave, 9:16, 8 s.
3. HDB blocks flanking expressway, tracking, 9:16, 6 s — heartland-meets-highway.
4. Rain-preset (post-MVP variant slot) / peak-density crawl, elevated, 16:9, 8 s.
5. Speed-ramp tunnel/covered stretch pass, chase, 9:16, 6 s.
6. Dawn empty-expressway hero run, low chase, 16:9, 8 s — car-ad grammar.

### C4 — HDB heartland (one mature estate, Julian's pick) · story: property, HDB-life comedy, tuition/local brands
1. Estate approach drive: MRT viaduct → block cluster, drone descent, 9:16, 10 s — property opener.
2. Void-deck / block-front static with life props (genericised), 9:16, 6 s.
3. Kopitiam corner orbit (invented signage), 9:16, 6 s.
4. MSCP + block colour-blocking aerial, 16:9, 8 s — recognisability anchor.
5. School-run / bus-stop morning slice, tracking, 9:16, 6 s.
6. Night estate windows + streetlights, slow push, 16:9, 8 s — emotional closer.

### C5 — Marina Bay skyline (MBS/Esplanade/Helix silhouettes, stylised) · story: brand, tourism, fintech, launch films
1. Bay crossing hero sweep, drone arc, 16:9, 12 s.
2. Skyline from across the water, golden hour, static→push, 9:16, 8 s.
3. CBD street canyon drive, driver POV, 9:16, 8 s.
4. Helix-bridge-style crossing tracking (silhouette, no trademark detail), 16:9, 8 s.
5. Night skyline + light reflections, aerial, 9:16, 8 s — loopable.
6. Dawn CBD empty-street run, chase, 16:9, 8 s.

All 30: left-hand traffic, genericised signage, 3 lighting presets, 3 density presets,
9:16 + 16:9 exports from the same camera path (safe-frame composed for both).

---

## 5. Camera / replay system spec

- **Shot = data, not video:** JSON shot file — corridor id, camera keyframes
  (position/target/FOV/easing, Catmull-Rom path), subject vehicle path (optional),
  lighting preset, density preset, aspect safe-frames, duration, seed.
- **Determinism guarantee:** same shot file + same build hash + same seed ⇒ frame-identical
  render (fixed timestep simulation, seeded traffic/vegetation, no wall-clock inputs).
  Build hash + shot-file hash embedded in export metadata. This is the API-tier promise
  AI video cannot make.
- **Creator UI:** timeline keyframe editor (reuse STRAITS RUN replay/photo-mode where it
  exists), preset pickers, one-tap export. Free tier: 720p, watermark, library shots +
  limited free camera. Pro: no watermark, 1080p, full camera (per marketing plan §3).
- **Agent/API interface (Phase 3, spec now so MVP doesn't paint it out):**
  MCP-friendly tool surface — `list_corridors`, `list_shots`, `render_shot(shot_json)`,
  `render_route(from,to,preset,aspect)` returning job id + webhook on completion;
  REST mirror for non-MCP agents. Usage metered per rendered minute; cap alerts.
  LLM calls in any Julian tooling route via tbj-llm, never direct provider keys.
- **Export:** MP4 (H.264) 9:16/16:9/1:1, PNG stills, ProRes/mezzanine for Studio tier;
  captions-safe lower-third zone marked in safe-frame; AI/synthetic disclosure metadata
  embedded; attribution credit line auto-appended to description template (ODbL/SODL).
- **Watermarking:** free tier burned-in corner mark + metadata; paid tiers metadata-only.
  No DRM theatre — licence + watermark + convenience is the moat.

---

## 6. Milestones M0→M3 (approval gates; effort = estimates)

Owner key: **J** = Julian-only · **M** = Museku/agent-executable (prompt-pack ready) ·
**J+M** = Julian judges, agents build.

### M0 — Data + one corridor proof (gate: Julian approves corridor pick + licence posture)
- Ingest pipeline + licence manifest generator (M, ~2–3 agent-days)
- C1 Woodlands procedural build + 6 shots rough (M, ~3–5 agent-days)
- Reference-photo set for C1 from archive; gap reshoot list (J+M, half day)
- Validation tool v0: overlay + rubric + ID-test form (M, ~2 agent-days)
- **Gate:** C1 shots pass §1.1 + Julian defect score ≤ 2 on ≥ 4/6 shots.

### M1 — 30-shot library (gate: ID-test pass)
- C2–C5 builds + detailing (M, ~2–4 agent-days per corridor)
- ID tests n≥10/shot, defect iteration loops (J+M, ~2 weeks elapsed, part-time)
- Shot library JSON + in-browser capture export 9:16/16:9 (M, ~3 agent-days)
- **Gate:** ≥ 24/30 shots pass §1.2 ship gate; failures get one fix loop or are replaced.

### M2 — Creator beta build (gate: marketing Phase 1 entry)
- Keyframe camera editor + presets + watermark + accounts/licence tiers (M, ~1–2 weeks agent time)
- Beta terms + licence draft for Julian approval (M draft, J approves)
- Support docs/status page; render metering (M)
- **Gate:** 10–20 creator beta per marketing plan; support ≤ 3 hrs/wk.

### M3 — Studio/API (gate: marketing Phase 2 revenue rule met)
- Headless render queue (cloud/CI + R2), API + MCP tools, usage billing (M, ~2 weeks)
- Legal review: ODbL posture, landmark IP, licence terms (J commissions, budget one consult)
- **Gate:** deterministic-render guarantee verified (hash-identical re-renders in CI).

Prompt-pack note: every M item is written as a self-contained task (inputs, acceptance
criteria from §1, files to touch) so Julian's parallel agents (Claude/DeepSeek via tbj-llm
routing) can execute without re-briefing; Julian's time is reserved for corridor picks,
reference photos, defect scoring, and gate approvals.

---

## 7. Risks & mitigations

| Risk | Mitigation |
|---|---|
| IP: signage/brands/building get-up | Genericised-by-default (§1.3), asset lint, stylised landmarks, client-rights-only brand packs, takedown process, legal review pre-Studio |
| Map-data licence (ODbL share-alike; SODL attribution) | Attribution automated in credits/exports; don't distribute derived DB until legal review; keep HDB/SODL layers separable from OSM/ODbL layers in pipeline |
| Performance on creator hardware | Web/Three.js, instancing, corridor streaming, quality tiers; heavy render server-side; free tier must run on a mid phone (test device: Julian's Oppo) |
| AI-video quality bar rising | Compete on accuracy/continuity/licence/determinism, not photorealism; stylised look as brand; ship story templates AI can't keep consistent |
| Support load (solopreneur) | Self-serve free tier, capped beta/commissions, async support, docs before launch, price support into Studio |
| Accuracy debt (map ages, new roads/blocks) | Re-ingest cadence quarterly; corridor diff report; "map as of <date>" stamped on exports |
| PC constraints (cooling/storage) | Cloud/CI rendering + R2 artefacts; local = authoring/validation only |
| Premature naming / persona cross-talk | Phase 0/1 naming discipline (marketing plan); TBJ/Accurova Digital-facing only; no xymiku content |

---

## 8. Open decisions for Julian (max 6; recommendation first)

1. **Heartland corridor estate (C4):** A) an estate Julian knows photographically (recommended —
   reference archive + recognisability judgement) · B) most-searched estate for property demand ·
   C) newest BTO estate (growth story).
2. **Expressway hero stretch (C3):** A) PIE/CTE interchange (recommended — geometry spectacle) ·
   B) ECP coastal run (prettier, less distinctive) · C) AYE industrial (Tuas synergy, duller).
3. **ODbL posture:** A) accept ODbL + attribution, legal review at M3 (recommended — fastest) ·
   B) rebuild geometry from SODL-only sources (slower, thinner data) · C) commission legal
   opinion before M0 (safest, delays proof).
4. **Render target for MVP:** A) browser capture only, API later (recommended) ·
   B) headless queue from M1 (more infra, earlier agent story).
5. **Free-tier watermark:** A) corner mark + credit line (recommended) ·
   B) diagonal watermark (safer, uglier, kills sharing) · C) no watermark, 480p cap.
6. **ID-test tester pool:** A) BNI + creator-community volunteers (recommended — doubles as
   Phase 0 demand signal) · B) paid panel (cleaner data, cash cost) · C) friends/family only
   (fast, biased).

*Estimates labelled. Licence summaries verified 31 Dec 2026 from sources in §2; not legal advice.*

# Police, fire, army and bus models

Built from the reference sheets in `vehicle-sheets`. Each folder has a build script, and the `.blend` and `.glb` it writes; hand edits to the `.blend` are lost on the next build. Axes, part names and materials are those of `aldis/README.md`.

| Folder | What it is | Used by |
|---|---|---|
| `rav_police`, `kruze_police`, `imprezza_police`, `tukson_police`, `pajyro_police`, `kruzer_police`, `hylux_police` | Patrol cars, four-wheel drives and the pick-up | Police |
| `sprynter_police`, `gurka_police` | Van, armoured vehicle | Police |
| `r1250_police`, `f800_police` | Touring and trail motorcycles | Police |
| `redrhyno`, `redscorpyon` | Light fire engine, three-wheeled scooter | Fire |
| `pump_ladder`, `cpl60` | Fire engine, folding platform ladder. The two pump ladder sheets show the same vehicle, so one model covers both | Fire |
| `fireeng` | The older fire engine met in traffic. No sheet: the pump ladder's shape on a shorter body, with a face of its own | Fire |
| `sprynter_ambulance` | Ambulance | Fire |
| `everust_ouv`, `f55_ambulance`, `fivetonner` | Utility vehicle, field ambulance, troop lorry | Army |
| `byt_bc12`, `byt_c6`, `lynkker_lm312`, `byt_k9` | Electric city buses, doors on the left | Public transport |

## Build and check

```
blender --background --factory-startup --python models/rav_police/build_rav_police.py
node --experimental-strip-types models/check.ts rav_police      # the eleven with a fit.json: cars, vans, the pick-up
node models/check_heavy.mjs                                     # the other thirteen
```

## The code

| File | What it does |
|---|---|
| `carve.py` | Skins a body from cross-sections, cuts windows, lamps and panels out of it, paints the texture; wheels, plates, mirrors and light bars |
| `weld.py` | Takes out corners a cut body can do without, over all its parts at once, so neighbours still meet and nothing folds |
| `service.py` | A whole car or van from one description, with everything `check.ts` asks for |
| `heavy.py`, `lorries.py`, `bus.py`, `bike.py` | The same for lorries, fire engines, buses and motorcycles |
| `extras.py`, `liveries.py` | Roof racks, bull bars, spare wheels; the markings |

## Where they differ from the sheets

- **Markings are our own.** Only plain words (POLICE, FIRE, RESCUE, AMBULANCE) and bands of squares. No service names, crests or makers' badges.
- **Both ambulances wear a green cross.** The army sheet shows a red one, which is protected by law.
- **Buses are plain green** with a blank destination panel.
- **`redscorpyon`** has no sizes on its sheet: 2.2 m long on a 1.55 m wheelbase is an estimate.
- **`cpl60`** keeps the stated 8.0 m length. The sheet also states a 5 to 6 m wheelbase, but draws about 4.7 m to the middle of the back axles; the model follows the drawing.
- **More triangles than the sheets ask for** (400 to 800). Cars have 980 to 1,150 in sight, like the game's other cars; the rest have 860 to 1,560.

## Parts that differ from the other cars

- **`Lightbar`, `Beacon_Left`, `Beacon_Right`** (and `Beacon_Rear`, `Beacon_Front` on some) are parts of their own. The game flashes every part whose name starts with `Beacon_`, in the colour it is painted (`src/vehicle/beacons.ts` in the world package). `Beacon_Front` holds a lamp on each side.
- **The paint is in the texture**, so `Body` is white in the material. Tinting it would tint the markings, so the game never does: see below.
- **`cpl60`:** `Turntable`, `Boom`, `Cage` and `Outriggers` are separate, but their origins are still the vehicle's.
- **Motorcycles:** `Fork` carries the bars, the mirrors and the front mudguard, with its origin on the steering head. `Wheel_F` is not its child.

## In the game

All 24 are in the garage. After a rebuild, copy the `.glb` to `public/models` in the world package.

- **The eleven cars and vans** have a row each in `SHELLS` (`src/vehicle/shell.ts` in the world package) and are driven with the full car model.
- **The other thirteen** have a row each in `FRAMES`, in the same file. The traffic fleet draws them, in the garage and on the road, as it does every lorry, bus and motorcycle. If a `.glb` does not load, the body drawn in code stays.
- **Riders:** the motorcycles and `redscorpyon` carry the game's drawn rider. `mount` in `FRAMES` says where the hips, hands, knees and feet go; measure them again if the seat, bars or footrests move.
- **Bus signs:** the game lays the route number and destination on the blank panel in front, behind the front door and in the rear window.
- **Colour:** a vehicle that comes ready painted keeps its colours, whatever paint was chosen for it; only the finish changes. That is every row in `FRAMES`, and the rows in `SHELLS` marked `painted`.
- **Roof lamps** flash while the hazard lights are on, left and right in turn.
- **Traffic:** only the buses, the ambulance van and `fireeng`. Police, fire and army vehicles have weight 0 and are never picked.
- **Dents:** the fleet's bodies bend at the ends and sides and lose their wheels, but have no loose bumpers or doors. The `cpl60` ladder does not move.

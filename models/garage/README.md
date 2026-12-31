# The garage

The Straits Run garage beside Sengkang East Road, where drives begin: 30 x 30 m, 9.7 m to the parapet and 10.1 m at the sign tower, with three roller doors 4.5 x 4.5 m. Built in Blender 5.3 by scripts, in two models: `garage.glb`, the building by the road (`src/game/depot.ts`), and `interior.glb`, its inside in full, which is the room of the garage screen (`src/game/showroom.ts`). The game loads both from here; there is no other copy.

| File | What it is |
|---|---|
| `plan.json` | Sizes the scripts and the game share: walls, doors, forecourt, parking places, bollards, chargers, and under `inside` where things stand in the room. Change a size here, rebuild both models, and run `tests/depot.test.ts` and `tests/orbit.test.ts` |
| `build_garage.py` | Builds the building and writes `garage.blend` and `garage.glb`. Hand edits to a `.blend` are lost on the next build |
| `build_interior.py` | Builds the inside in full and writes `interior.blend` and `interior.glb` |
| `fittings.py` | Everything inside, from the walls to the tools on the pegs. Both scripts build from it, so the two insides match: the building by the road gets each thing plainer |
| `kit.py` | Colours, materials and the class that gathers faces, for all of them |
| `render_garage.py` | Renders the `.glb` from the reference sheet's angles: `views` (default), `sides` or `details`, by day or `night`; `inside` renders `interior.glb` from the interior sheet's six views, and its walls and plan |

```
blender --background --factory-startup --python models/garage/build_garage.py
blender --background --factory-startup --python models/garage/build_interior.py
blender --background --factory-startup --python models/garage/render_garage.py -- out-folder [night] [views|details|sides|inside]
```

Metres. X runs along the front, left to right as seen from the road; +Y goes into the building; Z is up. The origin is the middle of the building's floor.

| Object | What it is |
|---|---|
| `Shell` | The outside: walls, sign tower, parapet, roof and its units, door surrounds, windows, louvres, light lines, sign |
| `Room` | The inside, plainer than `interior.glb` and in the same places. Separate, so it can be replaced without touching the shell |
| `Shutter_1` to `Shutter_3` | The roller doors, left to right as seen from the road. The slats are stored from the bottom up after the bottom rail; the game raises the curtain and leaves out the slats that have gone into the drum |
| `Spill_1` to `Spill_3` | Light on the ground before an open door, after dark |
| `Forecourt` | The slab and its markings, built level. The game bends it down to the kerb |
| `Props` | Bollards and chargers |

The game gives every part its own material by the name it has here: `Paint`, `Ground`, `Lines`, `Room` and `Floor` take their colours from the corners of the faces, `Cyan`, `White` and `Sign` shine, `Wash` is light added to what is behind it after dark, and `Glass` and `Pane` are glass. The only picture is the sign, made from the logo in `docs/brand`.

Budget for `garage.glb`: under 9,000 triangles and 1 MB, about what one close-up car costs, as it stands where every drive begins. Panel joints are cut into the walls' faces instead of lying on them, so they don't flicker from afar.

## The inside

30 x 30 x 10 m, seen from the road:

| Where | What stands there |
|---|---|
| Front wall | Three roller doors, shut, the same as outside |
| Front left | The dyno, 7.0 x 3.0 m, with ramps, four rollers, a desk with screens, a console, a fan and an extractor, under its sign |
| Back left | Two two-post lifts, 5.5 m high and 3.4 m wide, one with a car on it |
| Back wall | Workbenches with nine drawers, and a lit wall with 24 tools; stairs up to the office |
| Back right | A glass office, 12 x 10 m on a deck 5 m up, hung from the roof with nothing under its edge; below it a sofa, a table and a desk |
| Right and left walls | Shelves with five levels of boxes and tyres, a second bench, tool chests |
| The middle | Nothing. The vehicle stands there, up to 12.1 m long, and keeps still; the player turns the view round it |

The lamps' light is worked out while building (`Inside.bake` in `fittings.py`) and kept in the colours of the faces, so the room costs the game five draws and no lamps. `interior.glb` has no pictures. Its materials: `Room`, `Glow` (what shines), `Floor` (also takes the vehicle's shadow and reflections), `Wash` (light on the floor before the doors) and `Pane`.

The camera's way round (`src/game/orbit.ts`) comes from the boxes in `inside.keep`: whatever stands on the floor must lie in one of them, apart from the dyno's low bed, which the camera passes over. `tests/orbit.test.ts` holds the camera against the real triangles, for every vehicle and from all sides. `tests/faces.test.ts` looks out from places in both rooms along lines of sight and fails if the first face met is seen from behind, or if any line of sight meets nothing. The game draws a face only from its front, so a face built the wrong way round is missing and what lies behind it shows.

Budget for `interior.glb`: under 15,000 triangles and 700 KB. It is only fetched when a player opens the garage; until it arrives, the vehicle stands in a plain dark room.

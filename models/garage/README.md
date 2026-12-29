# The garage

The Straits Run garage beside Sengkang East Road, where drives begin: 30 x 30 m, 9.7 m to the parapet and 10.1 m at the sign tower, with three roller doors 4.5 x 4.5 m. Built in Blender 5.3 by a script. The game loads `garage.glb` from here (`src/game/depot.ts`); there is no other copy.

| File | What it is |
|---|---|
| `plan.json` | Sizes the script and the game share: walls, doors, forecourt, parking places, bollards, chargers. Change a size here, rebuild, and run `tests/depot.test.ts` |
| `build_garage.py` | Builds everything and writes `garage.blend` and `garage.glb`. Hand edits to the `.blend` are lost on the next build |
| `render_garage.py` | Renders the `.glb` from the reference sheet's angles: `views` (default), `sides` or `details`, by day or `night` |

```
blender --background --factory-startup --python models/garage/build_garage.py
blender --background --factory-startup --python models/garage/render_garage.py -- out-folder [night] [views|details|sides]
```

Metres. X runs along the front, left to right as seen from the road; +Y goes into the building; Z is up. The origin is the middle of the building's floor.

| Object | What it is |
|---|---|
| `Shell` | The outside: walls, sign tower, parapet, roof and its units, door surrounds, windows, louvres, light lines, sign |
| `Room` | The inside, plain for now: walls, ribs, roof beams, lamps, floor. Separate, so it can be replaced without touching the shell |
| `Shutter_1` to `Shutter_3` | The roller doors, left to right as seen from the road. The slats are stored from the bottom up after the bottom rail; the game raises the curtain and leaves out the slats that have gone into the drum |
| `Spill_1` to `Spill_3` | Light on the ground before an open door, after dark |
| `Forecourt` | The slab and its markings, built level. The game bends it down to the kerb |
| `Props` | Bollards and chargers |

The game gives every part its own material by the name it has here: `Paint`, `Ground`, `Lines`, `Room` and `Floor` take their colours from the corners of the faces, `Cyan`, `White` and `Sign` shine, `Wash` is light added to what is behind it after dark, and `Glass` is glass. The only picture is the sign, made from the logo in `docs/brand`.

Budget: under 9,000 triangles and 1 MB, about what one close-up car costs, as it stands where every drive begins. Panel joints are cut into the walls' faces instead of lying on them, so they don't flicker from afar.

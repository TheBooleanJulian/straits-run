# Low-poly cars

Flat-shaded, game-ready bodies built in Blender 5.3 from scripts. Each has a bonnet, boot lid or tailgate, bumpers and mirrors that come off, and something to see behind each. `CarModel.wear()` in `@thebooleanjulian/world` puts one on the player's car. The game loads the copies in that package's `public/models`: copy the `.glb` there after a rebuild.

| Path | What it is |
|---|---|
| `lowpoly.py` | What the cars share: materials, the texture sheet, mesh building, engine, underside |
| `render.py` | Renders a car's `.glb` from twelve angles onto one picture; add `open` for the bays, the structure and the underside |
| `aldis/`, `kross/`, `cyvic/` and so on | One car each: its build script, and the `.blend` and `.glb` that script writes. Hand edits to the `.blend` are lost on the next build |
| `garage/` | The garage where drives begin. Not a car: it has its own scripts and README, and the game loads its `.glb` from here |
| `SERVICE_VEHICLES.md` | The police, fire and army vehicles and the buses: what each is, and the scripts they share |
| `taxi_sign/` | The roof sign every taxi wears, on whichever body it has. Copy the `.glb` to the world package's `public/models` like the cars |

```
blender --background --factory-startup --python models/kross/build_kross.py
blender --background --factory-startup --python models/render.py -- kross out.png [open]
```

To add a car, copy the folder of the nearest one in shape, move its points, and add it to `SHELLS` in the world package's `src/vehicle/shell.ts`. The part names are described in `aldis/README.md`; the game finds the parts by them.

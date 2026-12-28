# Low-poly Aldis

A flat-shaded, game-ready Doyoda Aldis with a bonnet, boot lid, bumpers and mirrors that come off, and something to see behind each. `CarModel.wear()` in `@thebooleanjulian/world` puts it on the player's car. The game loads the copy in that package's `public/models`: copy `aldis.glb` there after a rebuild.

| File | What it is |
|---|---|
| `aldis.glb` | The model to load |
| `aldis.blend` | The same model for Blender 5.3 |
| `build_aldis.py` | Writes both files. Change the shape here: hand edits to the `.blend` are lost on the next build |
| `render_aldis.py` | Renders the `.glb` from twelve angles onto one picture; add `open` for the bays, the structure and the underside |

```
blender --background --factory-startup --python models/aldis/build_aldis.py
blender --background --factory-startup --python models/aldis/render_aldis.py -- out.png [open]
```

- **Axes:** metres, nose at -Z, right at +X, as in the game. The origin is on the road midway between the axles; `CarModel` measures from the centre of gravity, so put this model at `y = -spec.cgHeight` inside it.
- **Size:** 4.63 m long without the plates, 1.78 m wide without handles and mirrors, 1.43 m tall, on a 2.70 m wheelbase. `TUNER` has 2.73 m, so wheels placed by the physics sit 1.5 cm further out than the arches.
- **Wheels:** `Wheel_FL`, `Wheel_FR`, `Wheel_RL`, `Wheel_RR`. Each one's origin is its hub: spin it about X, steer it about Y.
- **Panels that move:** `Bonnet` and `Boot_Lid` have their origins at their hinges. Turn `rotation.x` up to about +1.0 to open the bonnet and down to about -1.25 to open the boot. `Bumper_Front`, `Bumper_Rear`, `Mirror_L` and `Mirror_R` just come away. `Plate_Front` is a child of the front bumper and `Plate_Rear` of the boot lid, so each goes with its panel.
- **Start these hidden** (`visible = false`) and show them when their panel opens or goes: `Engine_Bay`, `Engine` and `Engine_Hybrid` for the bonnet, `Boot_Bay` for the boot lid, `Behind_Front` and `Behind_Rear` for the bumpers. `Underside_Detail` only matters when the car is on its side or roof. They are about half of the triangles.
- **Engine:** a four-cylinder set across the car at the front, as the fleet reference gives for this model (CAR-001). `Engine_Hybrid` is the inverter and orange cables: leave it hidden while the Aldis in `TUNER` has a petrol engine and no motor.
- **Materials:** repaint with the colour of `Body` (the panel lines are in its texture). `Headlights` and `Taillights` are the lit strips: drive their `emissiveIntensity`. `Mechanical` covers everything under the skin.
- **Plates:** the `Plate` texture fills the plate at the game's 512 x 116, so the canvas from `plate()` can replace its `map`. Set `flipY = false` on that texture first, as glTF expects.
- No maker's name or badge anywhere.

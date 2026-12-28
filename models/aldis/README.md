# Low-poly Aldis

A flat-shaded, game-ready Doyoda Aldis: under 800 triangles, one 1024 px texture, one UV set. It is not used by the game yet; the player's car is still drawn by `CarModel` in `@thebooleanjulian/world`.

| File | What it is |
|---|---|
| `aldis.glb` | The model to load |
| `aldis.blend` | The same model for Blender 5.3 |
| `build_aldis.py` | Writes both files. Change the shape here: hand edits to the `.blend` are lost on the next build |
| `render_aldis.py` | Renders the `.glb` from twelve angles onto one picture |

```
blender --background --factory-startup --python models/aldis/build_aldis.py
blender --background --factory-startup --python models/aldis/render_aldis.py -- out.png
```

- **Axes:** metres, nose at -Z, right at +X, as in the game. The origin is on the road midway between the axles; `CarModel` measures from the centre of gravity, so put this model at `y = -spec.cgHeight` inside it.
- **Size:** 4.63 m long, 1.78 m wide without handles and mirrors, 1.43 m tall, on a 2.70 m wheelbase. `TUNER` has 2.73 m, so wheels placed by the physics sit 1.5 cm further out than the arches.
- **Separate parts:** `Body`, `Bumper_Front`, `Bumper_Rear`, `Glass`, `Trim`, `Lights_Front`, `Lights_Rear`, `Underside`, `Mirror_L`, `Mirror_R`, `Wheel_FL`, `Wheel_FR`, `Wheel_RL`, `Wheel_RR`. Each wheel's origin is its hub: spin it about X, steer it about Y. Nothing is modelled behind the bumpers, so show something there when one comes off, as `CarModel` does.
- **Materials:** repaint with the colour of `Body` (the panel lines are in its texture). `Headlights` and `Taillights` are the lit strips: drive their `emissiveIntensity`.
- No maker's name or badge anywhere, and no number plates.

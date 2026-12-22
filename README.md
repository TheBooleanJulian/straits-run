# Straits Run

Browser driving game on Singapore's expressways. Early prototype: one car, 14 km of the TPE, the northern 3.4 km of the
KPE and the interchange between them. No races, traffic, sound or garage yet, and not deployed.

```
npm install
npm run dev         # http://localhost:8795
npm run dev:phone   # port 8796, open to other devices on your Wi-Fi
npm test            # about 25 seconds
npm run build
```

Drive with WASD or arrows, Space for the handbrake, R to reset, Esc to pause, F3 for timings. Gamepads and touch work too.
Useful in the address: `?auto` (drives itself), `?debug`, `?road=KPE-S&s=1900` (start point),
`?time=night` (or `day`, `sunset`; also in the pause menu).

## Screenshots

![Driving along the expressway past housing blocks, with the minimap and speedometer](docs/screenshots/driving.jpg)

## Where things are

| Folder | Contents | Shared with Shin Sekai later? |
|---|---|---|
| `tools/`, `data/roads/` | Importer and its output | Importer yes |
| `src/roads/`, `src/vehicle/`, `src/input/`, `src/core/` | Road building, collision, car physics, controls, camera, quality, sky and time of day | Yes, once stable |
| `src/game/`, `src/ui/`, `src/main.ts` | This game's map, scenery, HUD and loop | No |

`src/game/` may import from the shared folders, never the other way round.

## Road data

Centrelines come from LTA's Road Section Line dataset (Singapore Open Data Licence, which requires the notice shown in
the game). To re-import, download the zip named in `tools/roads.config.json` into `data/source/` and run
`npm run import:roads`; the file's checksum is verified.

The dataset has one line per road and **no** ramps, lane counts, widths or heights. Those are authored in
`src/game/network.ts` for play and do not claim to match the real roads. The tunnel, buildings, trees and map-edge
turnarounds are invented too, and so are the wording and positions of the road signs. The last 100 m of the KPE line is trimmed because the data jogs sharply there.

## Dependencies

All models and textures are made in code, so there are no asset files to load or license.

Three.js (rendering) and Rapier (collision); Vite, TypeScript and Three's type definitions for development. Tests use
Node's built-in runner (Node 22.12 or newer).

Design: [STRAITS_RUN_GDD_v0_3.md](STRAITS_RUN_GDD_v0_3.md). Open items: [pending.md](pending.md).

The LTA road data in `data/roads/` is not covered by the licences below: it stays under the
[Singapore Open Data Licence](https://datamall.lta.gov.sg/content/datamall/en/SingaporeOpenDataLicence.html).

<!-- tbj:license:start · managed by tbj-brand — edits inside are overwritten -->
## License

This project is dual licensed.

- **Community Edition** — [GNU Affero General Public License v3 (AGPLv3)](LICENSE). Free to use, modify, and self-host. If you distribute a modified version or run it as a network service, you must make the corresponding source available.
- **Commercial License** — for organisations that want to embed, modify, or distribute this software without AGPLv3's obligations. See [COMMERCIAL-LICENSE.md](COMMERCIAL-LICENSE.md).
<!-- tbj:license:end -->

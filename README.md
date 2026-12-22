# Straits Run

Browser driving game on Singapore's expressways. Early prototype: one car, 14 km of the TPE, the northern 3.4 km of the
KPE and the interchange between them. Traffic that follows the time of day. No races or garage yet.
Play at [straits-run.thebooleanjulian.dev](https://straits-run.thebooleanjulian.dev).

```
npm install
npm run dev         # http://localhost:8795
npm run dev:phone   # port 8796, open to other devices on your Wi-Fi
npm test            # about 35 seconds
npm run build
npx wrangler deploy # builds and deploys to Cloudflare Workers
```

Drive with WASD or arrows, Space for the handbrake, Q and E for indicators, C to change camera, R to reset, M for the map, N to mute, Esc to pause, F3 for timings. Gamepads and touch work too.
Useful in the address: `?auto` (drives itself), `?debug`, `?road=KPE-S&s=1900` (start point),
`?time=night` (or `morning`, `day`, `sunset`; also in the pause menu),
`?traffic=off` (or `light`, `normal`).

## Screenshots

![Driving along the expressway past housing blocks, with the minimap and speedometer](docs/screenshots/driving.jpg)

![The full map, opened with M: the TPE and KPE with their exits and the car's position](docs/screenshots/map.png)

## Where things are

| Folder | Contents | Shared with Shin Sekai later? |
|---|---|---|
| `tools/`, `data/roads/` | Importer and its output | Importer yes |
| `src/roads/`, `src/vehicle/`, `src/input/`, `src/core/`, `src/audio/`, `src/traffic/` | Road building, collision, car physics, controls, camera, quality, sky and time of day, sound, traffic | Yes, once stable |
| `src/game/`, `src/ui/`, `src/main.ts` | This game's map, scenery, HUD and loop | No |

`src/game/` may import from the shared folders, never the other way round.

## Road data

The roads come from OpenStreetMap (`data/roads/osm.json`): both carriageways of the TPE and northern KPE, the slip roads
between them, fifteen more slip roads that leave and rejoin, lane counts along the way, bridges and the KPE tunnel. The game shows the credit it requires. To refresh it, run
the queries in `tools/osm-query.txt` and `tools/osm-streets-query.txt` at an Overpass server, save the answers as
`data/source/osm-expressways.json` and `data/source/osm-streets.json` (without the second, several exits are left out) and run
`npm run import:osm`.

LTA's Road Section Line dataset (`data/roads/network.json`, `npm run import:roads`) is an independent second source. The tests
check that our carriageways run either side of its centrelines. It isn't part of the game itself.

Not from any source: heights (a mapped bridge is taken as 7 m up, the tunnel as about 10 m down), lane and shoulder widths,
sign wording, buildings, trees, lamps and the turnarounds at the map's edges. Exits whose routes need a junction
with traffic lights, such as Pasir Ris Drive 12 and northbound Tampines Road, are not built yet, so the road widens and narrows there without an exit to take.

**Keep our own map content out of `osm.json`.** Race routes, heights, sign wording and the like go in separate files or in code, so
that OpenStreetMap's share-alike terms cover only the road data. That file must stay publicly downloadable for as long as the game is
public; the game's credits link to it.

## Dependencies

All models, textures and sounds are made in code, so there are no asset files to load or license.

Three.js (rendering) and Rapier (collision); Vite, TypeScript and Three's type definitions for development. Tests use
Node's built-in runner (Node 22.12 or newer).

Design: [STRAITS_RUN_GDD_v0_3.md](STRAITS_RUN_GDD_v0_3.md). Open items: [pending.md](pending.md).

The road data in `data/roads/` is not covered by the licences below. `osm.json` is © OpenStreetMap contributors, under the
[Open Database License](https://opendatacommons.org/licenses/odbl/1-0/); `network.json` contains LTA data under the
[Singapore Open Data Licence](https://datamall.lta.gov.sg/content/datamall/en/SingaporeOpenDataLicence.html). See
[data/roads/LICENSE.md](data/roads/LICENSE.md).

<!-- tbj:license:start · managed by tbj-brand — edits inside are overwritten -->
## License

This project is dual licensed.

- **Community Edition** — [GNU Affero General Public License v3 (AGPLv3)](LICENSE). Free to use, modify, and self-host. If you distribute a modified version or run it as a network service, you must make the corresponding source available.
- **Commercial License** — for organisations that want to embed, modify, or distribute this software without AGPLv3's obligations. See [COMMERCIAL-LICENSE.md](COMMERCIAL-LICENSE.md).
<!-- tbj:license:end -->

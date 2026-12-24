# Straits Run

Browser driving game on Singapore's expressways. Early prototype: one car and all ten expressways (PIE, AYE,
ECP, CTE, TPE, KPE, SLE, BKE, KJE, MCE), plus Lornie Highway and Braddell Road between the PIE and the CTE. Traffic follows
the time of day: cars, vans, lorries, buses, motorcycles, taxis and prime movers with bending trailers, plus bicycles and e-scooters on town roads. Five point-to-point races against five rivals. No garage yet.
Play at [straits-run.thebooleanjulian.dev](https://straits-run.thebooleanjulian.dev).

```
npm install
npm run dev         # http://localhost:8795
npm run dev:phone   # port 8796, open to other devices on your Wi-Fi
npm test            # about a minute; runs every race and drives all 620 km of road, eight cars at a time
npm run build
npx wrangler deploy # builds and deploys to Cloudflare Workers
```

The start screen and the pause menu show the release number (`version` in `package.json`, raised with each change worth noticing),
the commit and when it was built, so you can tell whether the newest version is live. `public/_headers` tells browsers to check for a newer page and road data on every load.

Drive with WASD or arrows, Space for the handbrake, Q and E for indicators, H for the horn and high beams, C to change camera, R to reset, M for the map, N to mute, Esc to pause, F3 for timings. All but Esc and F3 can be changed in Settings. Gamepads and touch work too: on a phone, drag on the left to steer and use the pedals and the handbrake lever on the right. **Full screen** in Settings (on by default on phones) hides the browser bar; on an iPhone, add the game to the Home Screen instead.
Useful in the address: `?auto` (drives itself), `?debug`, `?road=KPE-S&s=1900` (start point),
`?time=night` (or `morning`, `day`, `sunset`; also in Settings),
`?traffic=off` (or `light`, `normal`).

## Safety

The start screen and the race picker remind players that this is a game and that real roads call for the speed limit, the Highway Code and care for others.

## Damage

The car takes damage by corner (`src/vehicle/damage.ts`): a knock at the front costs power and adds drag, a damaged corner loses
grip, a front corner bent more on one side pulls the car that way, and a badly hit end loses its lamps. The body dents where it was
hit (`CarModel.dent`), and a knock to the nose or tail crushes that end's crumple zone as a whole: the last metre shortens by up to
half a metre, most on the side that was hit, the bonnet or boot lid folds up in the middle and the wings ripple ([before and after](docs/crumple.png);
`DENT=1 npm run render:car` draws it). A hard enough knock tears a bumper off: it tumbles down the road (`src/vehicle/debris.ts`) and leaves the crash beam showing ([picture](docs/bumpers-off.png)). **Repair the car** is in the pause menu, and every race starts repaired.

## Driver's seat and mirror

The driver's-seat view (Change camera) shows the Aldis's interior ([picture](docs/aldis-interior.png)): trimmed A, B and C pillars and a roof
lining that follow the body, a dashboard with a working rev counter and speedometer, a centre screen, climate controls, vents, a steering
wheel that turns, door cards, seats and sun visors. A rear-view mirror shows the road behind: in a frame at the top of the screen in the
other views, and on the mirror glass inside the car from the driver's seat. It draws at a low resolution every other frame, and **Rear-view
mirror** in the pause menu turns it off (it starts off on Low graphics). On a phone the gear sits just outside the dial.

## Road screen (OBU) and ERP

The road, heading, next exit, time and a pretend card balance show on a screen after the ERP 2.0 on-board unit: at the lower right on a
computer, and under the buttons at the top right on a phone, where it doesn't cover the car. Passing a gantry that is charging shows the
rate there and takes it off the pretend $50 card; nothing real is ever charged.

## Horns and high beams

Hold H, the horn button on a phone, or B on a gamepad to sound the horn and flash the high beams. The driver just ahead in your lane moves
over one lane if there is room. Other drivers answer back (`src/traffic/temper.ts`): cut in close, brake hard in front, block the way or
hit them and they flash or honk, from a double tap to leaning on it; dawdle in the fast lane and they flash first. Horns and passing
engines come from where the vehicle is, fade and dull with distance, and shift in pitch as they pass (`src/audio/carsound.ts`).

## Lighting

High and Ultra graphics use physically based lighting ([before and after](docs/lighting.jpg), [sunset](docs/lighting-sunset.jpg)): rough asphalt with polished wheel tracks, window
glass that mirrors the sky, clear-coated paint, leaves that glow against the sun, and shadows out to about 400 m in two maps (`SunLight`
from three.js). `src/core/post.ts` adds contact shadows, a glow round lamps, sunlit haze and a light colour grade. Low and Medium keep the
plain, cheaper surfaces (`src/core/surface.ts`), and phones start on one of those. Changing between Medium and High finishes on the next page load.

## Vehicles

[docs/vehicles.md](docs/vehicles.md) lists every traffic model, what works on each type and what comes next. Each make has its own horn
(`src/audio/horns.ts`), and the indicators tick like a relay.

## Main menu

![The main menu: Drive, Race, Settings, News, How to play and Credits beside the car on the road](docs/menu.jpg)

Behind the menu the car cruises along an endless straight expressway (`src/game/straight.ts`), built by the same code as the real roads and
with the same traffic: slower on its left, faster on its right. **Time of day** changes the scene straight away and **Start from** sets where a
drive begins (`src/game/places.ts`); both are remembered. **Quit to menu** in the pause menu comes back here, and **Continue** carries on
from the same spot. The view holds still when Reduce motion is on.

The startup logo, main menu, settings, news and pause menu come from the shell shared by every TheBooleanJulian game.
Its files are in `public/shell/` and are copies: change them in `thebooleanjulian-games`, never here. To update them, run
`node shell/copy.mjs <here>/public/shell <here>/src` in that repository. Add an entry to `public/news.json` with every release; a test checks it.

## Weather and traffic

![Heavy rain on the East Coast Parkway at speed](docs/rain.jpg)

**Weather** goes from clear through drizzle, light, moderate and heavy rain to a thunderstorm (`src/core/weather.ts`). It changes the sky, the view,
the grip, everyone's speed, the wipers (`src/vehicle/wipers.ts`), the drops on the camera (`src/core/drops.ts`) and the spray (`src/core/rain.ts`).
Lightning does not flash when Reduce motion is on. **Traffic** runs from off to max (`TRAFFIC` in `src/core/quality.ts`); max keeps up to 420 vehicles
around you. When frames take too long, the picture gives up sharpness first and finishing touches second (`src/core/pace.ts`).

## Races

The race list shows each route: the expressways round it in grey, the route in cyan from a ring at the start to a flag at the
finish, a dot wherever it changes road, and a small map of the island showing where it is (`src/game/layout.ts`).

During a race, arrows on and over the road lead to each turn and see-through walls close off the wrong roads (`src/game/guidance.ts`); nothing
there can be hit. The on-board unit gives the same directions, with a chime before each turn (`src/game/forks.ts`). The five rivals, with
their body kits, numbers, speed and nerve, are in `src/traffic/rivals.ts`.

## Spots to check

While the game is being built, the map (M) shows numbered pink pins where a change needs someone to go and look, such as a junction
or a wall that the tests can't judge. **To check** on the map lists them with a **Drive there** button, and the display names the spot
as you pass it. The pause menu can hide them. Each piece of work adds its own file in `src/game/checks/` (a road, metres along it and
what to look at); delete the line once the spot is fine.

## Screenshots

![Driving along the expressway past housing blocks, with the minimap and speedometer](docs/screenshots/driving.jpg)

![The same expressway at night, with lit windows](docs/screenshots/night.jpg)

![The full map, opened with M: every expressway on the island and the car's position](docs/screenshots/map.png)

![Where Braddell Road dives under the CTE, seen from above](docs/screenshots/interchange.jpg)

![A race: position, time, gaps to each rival and the overtake banner](docs/screenshots/race.jpg)

## Where things are

| Folder | Contents | Shared with Shin Sekai later? |
|---|---|---|
| `tools/`, `data/roads/` | Importer, road builder and their data | Importer yes |
| `src/roads/`, `src/vehicle/`, `src/input/`, `src/core/`, `src/audio/`, `src/traffic/` | Road building, collision, car physics, controls, camera, quality, sky and time of day, sound, traffic | Yes, once stable |
| `src/game/`, `src/ui/`, `src/main.ts` | This game's map, scenery, HUD and loop | No |

`src/game/` may import from the shared folders, never the other way round.

## Road data

The roads come from OpenStreetMap: both directions of every expressway, every slip road, lane counts, turn arrows, exit
numbers and destinations, bridges and tunnels. It takes four steps:

| Step | Reads | Writes |
|---|---|---|
| `npm run import:island` | Overpass extracts in `data/source/` | `data/roads/island.json`: road lines as mapped |
| `npm run import:streets` | `data/source/osm-streets.json`, `osm-lanes.json`, `island.json` | `data/roads/streets.json`: ordinary streets within 900 m of an exit |
| `npm run build:network` (1 min) | `island.json`, `streets.json` | `public/roads/network.bin`: finished shapes, heights, markings and signs, loaded by the game |
| `npm run build:buildings` | Outlines from `tools/fetch-buildings.sh`, and `network.bin` | `public/roads/buildings.bin`: about 14,000 buildings within 260 m of the roads |

To refresh the map, run the queries in `tools/osm-island-query.txt`, `osm-junctions-query.txt` and `osm-inner-query.txt` at an
Overpass server and save the answers as `data/source/osm-island.json`, `osm-junctions.json` and `osm-inner.json` first.
`npm run fetch:osm` downloads the streets (`tools/osm-streets-query.txt`, `osm-lanes-query.txt`). `npm run check:roads` then drives every road end to end and
lists any that can't be driven, `npm run audit:roads` lists where every exit leads, and `npm run check:ways` drives the way back
from every open exit: off the expressway, along the streets and up again.

Exits between expressways are open, including slip roads that split off another slip road. Where an exit reaches ordinary streets,
the builder (`tools/streets.ts`) follows the real streets to a slip road that goes back up: a U-turn to the other carriageway, a way
back on in the same direction, or on to another expressway. Only the streets on those ways are drawn, one lane each way, and there
are no traffic lights. Exits it can't serve get a short made-up link to a slip road nearby if one fits (`tools/junctions.ts`);
otherwise the exit stops at a glowing screen, and R goes back to the main road.

ERP gantries: OpenStreetMap maps 32, and LTA's list of the gantries that charge (`src/game/erp-rates.ts`, our own content) adds the
ones it lacks. Each charging gantry has its own car rates by half-hour from LTA (its release of 23 November 2026, and the May 2026
tables for slots that release didn't change); where no source gave a slot, the rate is our estimate and the display says so. At
peak hours they beep and show the charge, but nothing is ever deducted. Gantries LTA no longer lists stand bare and stay silent.
Charging gantries have a rate board, an ERP Charge Zone sign and the blue ERP ovals painted in each lane since October 2026.

LTA's Road Section Line dataset (`data/roads/network.json`, `npm run import:roads`) is an independent second source for the TPE
and northern KPE. The tests check that our carriageways run either side of its centrelines. It isn't part of the game itself.

**Heights are worked out, not measured.** OpenStreetMap only says which road passes over which, so the builder finds the gentlest
slopes that keep joins level and crossings clear. Hills are missing. Building outlines are real, but only about a third have a
mapped height or storey count; the rest copy similar neighbours or use a typical height for their type. Windows, colours and roofs are
invented, and buildings mapped in several pieces (OpenStreetMap relations) are missing. Lane and shoulder widths, trees, lamps, the
turnarounds at the ends of the map and the junction links at street level are also ours.

`island.json`, `network.bin` and `buildings.bin` all count as OpenStreetMap data under its share-alike terms and must stay publicly downloadable for
as long as the game is public; the game's credits link to them. **Keep our own content, such as race routes, in separate files.**

## Dependencies

All models, textures and sounds are made in code, so there are no asset files to load or license. Engine sound is built from the
engine's layout: cylinder count, firing order, exhausts, size and turbo (`ENGINES` in `src/audio/synth.ts`, chosen per car in
`src/vehicle/spec.ts`). The player's car is the Doyoda Aldis in pearl white with STR 4175 R plates, sized and shaped like a Corolla Altis, with no maker's badge;
`npm run render:car` draws it from four sides without a browser ([before and after the reshape](docs/aldis-reshape.png)).

Traffic has 60 models, ten in each group (saloons and hatchbacks, SUVs, MPVs, vans and pick-ups, lorries, buses), picked from what is
most common on Singapore's roads. Each is a close look-alike under a made-up name (Doyoda Aldis, Honta Vesel, Tezla Modal Y and so on),
with no real maker's name, badge or logo. Each model is a few lines of numbers in `src/traffic/designs.ts`, built by `src/traffic/bodies.ts`.
`npm run render:fleet` draws them all into [docs/fleet.png](docs/fleet.png) without a browser (`FINE=1` draws the close-up versions). Each model also
has a close-up version, built the first time it comes near: lamps with dark surrounds that wrap round the corners, slatted grilles, number plates,
rounded tyres with spoked or steel wheels, door shut lines, handles, mirrors with glass, wipers and more ([far and close compared](docs/fleet-close.png)).
Only the nearest few vehicles use it: none on Low graphics, 6 on Medium, 12 on High and 20 on Ultra, within 60 m. A close-up car is about 7,700
triangles against 2,900 far away. Passing electric cars whine instead of
growl, and hybrids do too below about 45 km/h. Names this close to the real ones may still carry trademark risk in a commercial release.

Three.js (rendering) and Rapier (collision); Vite, TypeScript and Three's type definitions for development. Tests use
Node's built-in runner (Node 22.12 or newer).

Design: [STRAITS_RUN_GDD_v0_3.md](STRAITS_RUN_GDD_v0_3.md). Open items: [pending.md](pending.md).

The road data in `data/roads/` is not covered by the licences below. `island.json` and
the files in `public/roads/` are © OpenStreetMap contributors, under the
[Open Database License](https://opendatacommons.org/licenses/odbl/1-0/); `network.json` contains LTA data under the
[Singapore Open Data Licence](https://datamall.lta.gov.sg/content/datamall/en/SingaporeOpenDataLicence.html). See
[data/roads/LICENSE.md](data/roads/LICENSE.md).

<!-- tbj:license:start · managed by tbj-brand — edits inside are overwritten -->
## License

This project is dual licensed.

- **Community Edition** — [GNU Affero General Public License v3 (AGPLv3)](LICENSE). Free to use, modify, and self-host. If you distribute a modified version or run it as a network service, you must make the corresponding source available.
- **Commercial License** — for organisations that want to embed, modify, or distribute this software without AGPLv3's obligations. See [COMMERCIAL-LICENSE.md](COMMERCIAL-LICENSE.md).
<!-- tbj:license:end -->

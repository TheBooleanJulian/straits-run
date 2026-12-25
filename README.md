<p align="center"><img src=".github/assets/hero.jpg" alt="Straits Run: drive and race across Singapore, in your browser" width="100%"></p>

# Straits Run

Browser driving game on Singapore's expressways. Early prototype: all ten expressways (PIE, AYE,
ECP, CTE, TPE, KPE, SLE, BKE, KJE, MCE) and about 4,000 km of real streets with their buildings, junctions, water and hills. Traffic on the expressways follows
the time of day: cars, vans, lorries, buses, motorcycles, taxis and prime movers with bending trailers, plus bicycles and e-scooters on town roads. Ten point-to-point races against five rivals, or against other players in versus rooms. A garage lets you drive any vehicle in the game.
Play at [straits-run.thebooleanjulian.dev](https://straits-run.thebooleanjulian.dev).

```
npm install
npm run dev         # http://localhost:8795
npm run dev:phone   # port 8796, open to other devices on your Wi-Fi
npm test            # about six minutes; runs every race and drives all 620 km of road, eight cars at a time
npm run build
npx wrangler deploy # builds and deploys to Cloudflare Workers
```

For the leaderboards and online driving, run `npm run dev:server` as well (Cloudflare's local server on port 8787; the dev page passes `/api` to it). Restart it after changing `server/`.

The server is one Worker (`server/index.ts`) with two Durable Objects: the shared worlds (`server/world.ts`, in memory only) and a request limit per
visitor address. Names and best times are in Postgres (Supabase, schema `straits_run`; tables in `db/`, SQL in `server/board.ts`), and the leaderboards stay closed without that binding.
Their tests need a local Postgres and are skipped without one: `npm run db:local` starts it and prints the `TEST_DATABASE_URL` to set. Messages and checks both sides share are in `shared/online.ts`; the game's side is in `src/online/`. A player is a random
key in the browser and a chosen name; the server keeps a hash of the key, the name and one best time per race. Driving happens in the browser, so times are checked for
being possible, not proven. The plan and its limits are in [docs/plans](docs/plans/2026-12-24-multiplayer-and-leaderboards.md).

The start screen and the pause menu show the release number (`version` in `package.json`, raised with each change worth noticing),
the commit and when it was built, so you can tell whether the newest version is live. `public/_headers` tells browsers to check for a newer page and road data on every load.

Drive with WASD or arrows, Space for the handbrake, Q and E for indicators, X for hazard lights, H for the horn and high beams, C to change camera, R to reset, P for a photo, M for the map, N to mute, T to chat and O to see who is online, Esc to pause, F3 for timings. All but Esc and F3 can be changed in Settings. Gamepads and touch work too: on a phone, drag on the left to steer and use the pedals and the handbrake lever on the right. **Full screen** in Settings (on by default on phones) hides the browser bar; on an iPhone, add the game to the Home Screen instead.
Useful in the address: `?auto` (drives itself), `?debug`, `?road=KPE-S&s=1900` (start point),
`?time=night` (or `morning`, `day`, `sunset`; also in Settings),
`?traffic=off` (or `light`, `normal`), `?ride=envyro` (drive a vehicle by its id), `?garage=skania` (open the garage at one).

The garage (`src/vehicle/garage.ts`, `src/ui/garage.ts`) lists every design in `src/traffic/designs.ts`, the taxis and the race cars. The player's own
Aldis has a model and interior of its own; every other vehicle is drawn by the traffic's fleet, with driving figures worked out from its size and type, and
a cockpit for its kind in the driver's view. From a quarter damage the engine knocks and may cut out (`src/vehicle/breakdown.ts`): the car coasts
until the accelerator is let go and pressed again. A knock above about 20 km/h sets off the airbags (`src/vehicle/airbag.ts`), seen from the driver's seat.

## Streets and cockpits

`src/traffic/town.ts` is the traffic on ordinary streets. Each vehicle lays its own path: the lane its next turn needs, a curve round the corner, and the light, give-way line or bus stop it may have to stop for. It shares bodies, crashes and drivers' tempers
with the expressway traffic (`src/traffic/traffic.ts`), but street vehicles don't collide with each other: they keep apart by looking. Buses there run a service that really uses that street in that direction, and follow its route from street to street. One that comes to the end of its route shows OFF SERVICE and is taken away once it is out of sight. The two kinds of traffic don't mix yet: nobody leaves an expressway onto a street.

Sports cars are in `src/traffic/sports.ts`: sizes, engine places, power and pace like the kind of car they stand for, with bodies of our own. Which ten is our pick, as LTA counts cars by maker and not by model.
Cabins are in `src/vehicle/interior.ts` (`LOOKS`), chosen by `cabinOf` in `src/vehicle/garage.ts`.

## The garage by the road, and versus

Drives begin in a garage on the grass beside Punggol Road, south of TPE exit 9 (`src/game/depot.ts`, invented). Its place is kept as numbers, and `tests/depot.test.ts` checks them against the map: run it after rebuilding the map.
Stop inside and press **G** to change vehicle.

Versus rooms are in `server/rooms.ts`, in memory only: open one, enter one, and its host starts the race. Everyone starts at the same moment and the server's own clock times the finish. The race ends two minutes after the first is home.
The host's time of day, weather and traffic count for everyone in the race. A posted time also counts for its class of vehicle; class boards are filed as `race.class` in the same table, so the database did not change.
Each time is marked D (dry), W (light rain or a thunderstorm) or S (snow): the easiest weather of the race, filed after the vehicle's id (`cyvic.W`) for the same reason. Times from before 0.32.0 have no mark.

## Online: one road for everyone

Drive goes online at once, as a guest until the player picks a name; without the server the game carries on alone and keeps trying. Everyone in a world has the same
release, as vehicles are described by road and model numbers: the server turns older pages away and they offer to reload.

- **Traffic is shared.** Each vehicle is run by the page of the player nearest to it, which tells the others where it is on its road (`src/online/share.ts`). It changes
  hands as players move, when its player pauses or leaves, and when someone else hits it. The server only checks and passes on (`server/world.ts`).
- **Everyone is drawn where they are now.** Reports carry the server's time and are carried forward along the curve they were on (`src/online/link.ts`); corrections are eased in.
- **Cars touch** (`src/online/crowd.ts`): each page steers the others' bodies towards where they should be, with limited force. Anyone paused, muted or just put down on top of you can be driven through.
- A page sends ten messages a second near others and one a second when alone.

`tests/shared.test.ts` runs two pages over a pretend internet with 40 to 110 ms each way. The plan and what it leaves out are in [docs/plans](docs/plans/2026-12-25-smooth-multiplayer.md).

## Chat, photos and speed cameras

Online, **T** opens the chat and **O** lists who is there, with **Go to** and **Mute**. `server/world.ts` passes chat on to the same world and never stores it;
`cleanChat` in `shared/online.ts` turns away links, phone numbers and rude words, and each player has a small budget of lines. The page only ever shows a line as plain text (`src/online/chat.ts`).

**P** is photo mode (`src/ui/photo.ts`). Paint and finish are kept per vehicle in the browser's settings and sent to other players with the vehicle. The ratings out of 10 are worked out
from the numbers that drive the car (`src/vehicle/ratings.ts`), so they can't disagree with how it drives.

Speed cameras are in `public/map/cameras.json`, made from the same OpenStreetMap data by `npm run build:cameras`. They show the limit and flash; nothing is charged. Places and limits may be out of date.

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

## Progress diary

[docs/diary](docs/diary/README.md) has the pictures taken while building the game, release by release: renders, checks and mistakes. Every picture made
to check a change goes in, before the change is released: `npm run diary -- --note "What they show" picture.png …` (it needs ffmpeg). The repository is
public, so only pictures of the game itself belong there: no browser windows, terminals or other people's photos. `--crop` cuts the tabs, address and
bookmarks off a screenshot of a browser window, and stops if it can't find where they end. Look at the result before committing: it can't see a
pop-up lying over the game, or the Windows taskbar (`--bottom 48` cuts that).

## Weather and traffic

![Heavy rain on the East Coast Parkway at speed](docs/rain.jpg)

**Weather** is clear, light rain, a thunderstorm or, just for fun, snow (`src/core/weather.ts`). It changes the sky, the view,
the grip, everyone's speed, the wipers (`src/vehicle/wipers.ts`), the drops on the camera (`src/core/drops.ts`) and the spray (`src/core/rain.ts`).
Lightning does not flash when Reduce motion is on. **Traffic** runs from off to max (`TRAFFIC` in `src/core/quality.ts`); max keeps up to 420 vehicles
around you. When frames take too long, the picture gives up sharpness first and finishing touches second, and if that doesn't help the game draws less far with fewer vehicles (`src/core/pace.ts`).
Phones draw at most 60 frames a second, 30 on a low battery or when Settings says so. The land checks itself at the start (`Ground.check`) and falls back to a plainer version where a phone's graphics chip gets it wrong. About has a button that copies a report about the device.
`node tools/press/phones.mjs` opens the game at 18 screen sizes and lists anything that overlaps.

From 80 km/h the starter car stops in about 24 m on a dry road, 29 m in light rain, 33 m in a storm and 44 m in snow. **Puddles** (`src/core/puddles.ts`)
are worked out by the same sums in the road shaders and in the physics, so a wheel is in one exactly when it looks to be. Standing water holds a wheel
back and, from about 40 km/h, lifts it off the road; `Splash` in `src/core/rain.ts` throws the water. **Snow** is one function, `snowy()` in
`src/core/surface.ts`, that every outdoor material goes through; anything built with `indoors()` stays clear, and so do tunnels.

![Snow on a street of parked cars, and a splash in a storm](docs/snow.jpg)

## Races

A race, or a versus race, starts with the choice of a vehicle (`src/ui/mount.ts`); the one being driven comes back afterwards. The computer's rivals are as quick
as suits its top speed (`paceFor` in `src/game/race.ts`). The gaps are in metres and in seconds: how long after one racer the other passed the same spot (`Trace`).
The starter car is an ordinary saloon of about 100 kW. Until 0.30.0 it had 242 kW, so best times set in it before then are out of reach now; the leaderboards show them as Doyoda Aldis (legacy), filed under the ride `aldis-legacy`.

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

![Shenton Way between its towers, with trees, lamps and the pavement](docs/screenshots/city.jpg)

![The full map, opened with M: the island's coast, reservoirs, woods and main streets, with the expressways on top](docs/screenshots/map-island.jpg)

![Changi's control tower and Jewel, seen from above](docs/screenshots/jewel.jpg)

![From the driver's seat on the CTE](docs/screenshots/cockpit.jpg)

![Rain on the PIE](docs/screenshots/rain.jpg)

![Where Braddell Road dives under the CTE, seen from above](docs/screenshots/interchange.jpg)

![A race on the ECP: position, time and the gap to each rival](docs/screenshots/race.jpg)

### Taking new ones

`tools/press/` takes the pictures and clips for sharing, with the car driving itself. The list is in `shots.mjs`; `capture.mjs` takes them from a local game into `press/` (not kept in the repo): pictures as JPEG, clips as MP4 and GIF. It steps the game's clock one frame at a time, so clips are smooth on any computer, but slow to make: about four minutes for six seconds without a graphics card. Don't change files while it runs, as the page would reload.

```
npm install --no-save playwright-core     # once; it also needs Chrome and ffmpeg
npm run dev
node tools/press/capture.mjs --try        # one quick small picture of each, to check the angles
node tools/press/capture.mjs clip-bay     # or no name, for all of them
node tools/press/card.mjs                 # public/share.jpg (shown when a link is shared) and the banner above
```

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
| `npm run build:map` (1 min, after `build:network`) | `data/source/singapore.osm.pbf`, `terrain-e103.tif`, `terrain-e104.tif`, `network.bin` | `public/map/`: every street, building, traffic light, bus stop, footbridge and viaduct in 2 km squares, with the coast, water, woods and the lie of the land; and `network.bin` again, its slip roads opened onto the streets |

Run `build:junctions` after every `build:map` as well: it works out where roads open into one another (paved as one area, with a yellow box where the map has traffic lights), the stop lines, the lights beside them and the pedestrian crossings. Running it again changes nothing. `src/game/junctions.ts` holds the measurements.

Run `build:buses` after every `build:map` too: it writes `public/map/buses.json`, the public bus services on each stretch of expressway and each street, from the route relations in the same OpenStreetMap file. Which services run without double-deckers is a list in `tools/build-buses.ts`, taken from [Land Transport Guru](https://landtransportguru.net/fleet-restrictions/), because the map doesn't say. How often each service runs isn't in the data: short-trip and express services are simply made rarer.

Run `build:parts` after every `build:map` too: it adds the finer buildings. Mappers have drawn over 9,000 pieces of buildings with their own heights, roofs and colours (the cab of Changi's control tower, the blocks of The Interlace), and about 7,000 roof shapes. A building with pieces is drawn from those; one that a road runs under stands above it on columns. A few landmarks whose shape the data can't say (Jewel, the Flyer, Marina Bay Sands, ArtScience Museum, the Supertrees, the two glasshouses, the National Stadium, the Esplanade) get a shape of their own in `src/game/shapes.ts`, on the map's outline and at their published or mapped height. They are our own simplified models, without names or logos.

Run `build:parking` after every `build:junctions`: it writes `public/map/parking.json`, the roadside lots, about 10,600 on 1,000 streets. Some 9,600 are public lots where they really are, from URA's outlines of 25 December 2026; the rest fill streets that OpenStreetMap says have parking and URA's file does not. To renew them, put URA's [parking lot outlines](https://data.gov.sg/datasets/d_d959102fa76d58f2de276bfbb7e8f68e/view) at `data/source/ura-parking.geojson` and run it again. Lots in URA's off-street carparks are left out for now. A lot is left out where the game's street has no room for it. `src/game/parking.ts` holds the measurements and `src/traffic/parked.ts` the cars; the same lot always holds the same car, for everyone online.

![Jewel and the control tower, Marina Bay Sands, the Supertrees, the Pinnacle](docs/landmarks.jpg)

Run `build:decks` after every `build:map`: it works out the footbridges again from the same map data, putting each one over or under a road as the map's layer numbers say, and level where it crosses only water.

Run `build:network` before every `build:map`, because the second one edits the first one's file. The three source files are too big for the
repo: an OpenStreetMap extract of Singapore in PBF format, and the two Copernicus DEM GLO-30 tiles N01 E103 and N01 E104.
To refresh the expressways, run the queries in `tools/osm-island-query.txt`, `osm-junctions-query.txt` and `osm-inner-query.txt` at an
Overpass server and save the answers as `data/source/osm-island.json`, `osm-junctions.json` and `osm-inner.json` first.
`npm run fetch:osm` downloads the streets near the exits. `npm run check:roads` then drives every road end to end and lists any that can't be driven.

**No road is made up, with one exception.** The two ways out to Malaysia end in a turnaround before the checkpoint. Slip roads that meet a street
open onto the real street; six that end at a car park or at the border stop at a glowing screen, and R goes back to the road. The game loads the
squares near the car and lets them go again (`src/game/island.ts`). `src/game/streets.ts` turns the map's streets into roads,
`src/roads/street-chunk.ts` gives them kerbs, pavements, parapets and tunnels, `src/game/furniture.ts` adds lights, bus shelters and bridges, and
`src/game/solids.ts` makes trees, lamps, posts, shelters, gantry legs and footbridges solid near the car; whatever draws them lists where they stand. `src/game/ground.ts` draws the land and the water. Water is drawn 0.9 m below its banks by following the line of sight in the shader, and a bank never hides more than 2.4 m of it, so narrow canals can be seen from the road, so it adds no shapes. You can drive on the grass; in water the car sinks to its doors and is put back on the road, as it is if it falls below the ground.

ERP gantries: OpenStreetMap maps 32, and LTA's list of the gantries that charge (`src/game/erp-rates.ts`, our own content) adds the
ones it lacks. Each charging gantry has its own car rates by half-hour from LTA (its release of 23 November 2026, and the May 2026
tables for slots that release didn't change); where no source gave a slot, the rate is our estimate and the display says so. At
peak hours they beep and show the charge, but nothing is ever deducted. Gantries LTA no longer lists stand bare and stay silent.
Charging gantries have a rate board, an ERP Charge Zone sign and the blue ERP ovals painted in each lane since October 2026.

LTA's Road Section Line dataset (`data/roads/network.json`, `npm run import:roads`) is an independent second source for the TPE
and northern KPE. The tests check that our carriageways run either side of its centrelines. It isn't part of the game itself.

**The lie of the land is measured; the heights of roads above it are worked out.** The land comes from the Copernicus elevation model, smoothed to take
off roofs and treetops. OpenStreetMap only says which road passes over which, so the builders find the gentlest slopes that keep joins level and crossings
clear, as if the ground were flat, and everything is then raised by the land (`src/roads/land.ts`). Building outlines are real, but only about a third have a
mapped height or storey count; the rest copy similar neighbours or use a typical height for their type. Windows, colours and roofs are
invented. Lane and shoulder widths, trees and lamps are also ours, and the timing of the traffic lights.

`island.json`, `network.bin` and everything in `public/map/` count as OpenStreetMap data under its share-alike terms and must stay publicly downloadable for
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
[Singapore Open Data Licence](https://datamall.lta.gov.sg/content/datamall/en/SingaporeOpenDataLicence.html), and so is URA's parking lot data in `public/map/parking.json`. See
[data/roads/LICENSE.md](data/roads/LICENSE.md).

<!-- tbj:license:start · managed by tbj-brand — edits inside are overwritten -->
## License

This project is dual licensed.

- **Community Edition** — [GNU Affero General Public License v3 (AGPLv3)](LICENSE). Free to use, modify, and self-host. If you distribute a modified version or run it as a network service, you must make the corresponding source available.
- **Commercial License** — for organisations that want to embed, modify, or distribute this software without AGPLv3's obligations. See [COMMERCIAL-LICENSE.md](COMMERCIAL-LICENSE.md).
<!-- tbj:license:end -->

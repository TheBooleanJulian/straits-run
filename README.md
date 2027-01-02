<p align="center"><img src=".github/assets/hero.jpg" alt="Straits Run: drive and race across Singapore, in your browser" width="100%"></p>

# Straits Run

Browser driving game on Singapore's expressways. Early prototype: all ten expressways (PIE, AYE,
ECP, CTE, TPE, KPE, SLE, BKE, KJE, MCE) and about 4,000 km of real streets with their buildings, junctions, water and hills. Traffic on the expressways follows
the time of day: cars, vans, lorries, buses, motorcycles, taxis and prime movers with bending trailers, plus bicycles and e-scooters on town roads. Ten point-to-point races against five rivals, or against other players in versus rooms. Races pay in plastic bottles (10 bottles = $1 for balancing); tolls stay separate, in dollars. A garage lets you drive any vehicle in the game.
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
being possible, not proven. Each request is one transaction that tells the database which player it is for, and row-level security lets a player write only their own rows
([how](docs/plans/2026-01-02-player-rls.md)). The plan and its limits are in [docs/plans](docs/plans/2026-12-24-multiplayer-and-leaderboards.md).

Players choose their name on the main menu, in the pause menu, in versus, under Leaderboards or from the list of who is online (`askName` in `src/ui/online.ts`). Until then they are a guest with a number.

**Accounts.** Sign in with Google on the main menu and your progress follows you: distance and other stats, best times, water bottles, vehicle and paint, and whether you did the tutorial
(`shared/save.ts`). Without signing in nothing changes. Google's ID token is checked in the Worker (`server/google.ts`), which then sets a signed cookie the page cannot read (`server/session.ts`).
The account is filed under a hash of the Google account number; no email, real name or picture is kept. Two devices that both went on from the same save are added up, not overwritten
(`src/online/account.ts`). No request ever says whose data it wants: that comes from the cookie, or a guest's key, and the database's row-level security holds the same line by itself (`db/`).
Signing in stays hidden until the Worker has both `GOOGLE_CLIENT_ID` and `SESSION_SECRET`. How it works and how to switch it on: [docs/plans](docs/plans/2027-01-02-google-signin.md).

**Feedback.** The form for a bug report or a suggestion (`src/ui/feedback.ts`) opens from the main menu and the pause menu. It sends to `POST /api/feedback`, which checks the text (`shared/feedback.ts`), allows three a minute from one address and keeps it in the table `straits_run.feedback` ([how to read it](docs/feedback.md)). It goes without the player's name, key or cookie; a bug report adds the release, vehicle, place and device, which the player can read first and leave out. The app can add to that table but not read it.

The start screen and the pause menu show the release number (`version` in `package.json`), the commit and when it was built, so you can tell whether the newest version is live.

**Versioning.** Semantic versions. Each promotion from `dev` to `main` raises `version` (patch for fixes, minor for new features), adds its entry to [CHANGELOG.md](CHANGELOG.md) in the same PR, and is tagged `vX.Y.Z` on `main` once merged. `tests/version.test.ts` fails if the changelog and the version disagree. `public/_headers` tells browsers to check for a newer page and road data on every load.

Drive with WASD or arrows, Space for the handbrake, Q and E for indicators, X for hazard lights, H for the horn and high beams, C to change camera, R to reset, P for a photo, M for the map, N to mute, T to chat and O to see who is online, Esc to pause, F3 for timings. All but Esc and F3 can be changed in Settings. Gamepads and touch work too: on a phone, drag on the left to steer and use the pedals and the handbrake lever on the right; the boost is beside the map and the horn is among the buttons at the top. **Full screen** in Settings (on by default on phones) hides the browser bar; on an iPhone, add the game to the Home Screen instead.
Useful in the address: `?auto` (drives itself), `?debug`, `?road=KPE-S&s=1900` (start point),
`?time=night` (or `morning`, `day`, `sunset`; also in Settings),
`?traffic=off` (or `light`, `normal`), `?ride=envyro-89d` (drive a vehicle by its id), `?garage=skania-127d` (open the garage at one).

The garage (`src/vehicle/garage.ts`, `src/ui/garage.ts`) lists every design in `@thebooleanjulian/world/traffic/designs.ts`, the taxis and the race cars. The player's own
Aldis, the Kross and ten more cars have models built in Blender (`models/`, loaded from the world package, with a bonnet and boot that spring open and come off), and the Aldis has an interior of its own; every other vehicle is drawn by the traffic's fleet, which uses the same Blender bodies for the models that have one. A model sold with several powertrains is several vehicles, each with its own power,
weight, top speed, driven wheels and engine sound (`src/vehicle/variants.ts`; where the figures come from is in [docs/reference/drivetrain-figures.md](docs/reference/drivetrain-figures.md)). Players pick a maker or a vehicle type from a grid ("Sort by", remembered for the next visit), then see one of its vehicles large in the middle of the garage (`src/game/showroom.ts`, a [Blender model](models/garage/README.md)). The vehicle keeps still; dragging turns the view all the way round it, on a path clear of everything in the room (`src/game/orbit.ts`). Beside it are its figures, class and powertrains, arrows to the next model, and panels for colour, lights and sound, and upgrades. `src/vehicle/selector.ts` holds the order and the figures shown; every figure comes from what the vehicle is driven with. Each vehicle also has
a cockpit for its kind in the driver's view. From a quarter damage the engine knocks and may cut out (`@thebooleanjulian/world/vehicle/breakdown.ts`): the car coasts
for a few seconds, then it restarts by itself. A knock above about 20 km/h sets off the airbags (`@thebooleanjulian/world/vehicle/airbag.ts`), seen from the driver's seat.

## Streets and cockpits

`@thebooleanjulian/world/traffic/town.ts` is the traffic on ordinary streets. Each vehicle lays its own path: the lane its next turn needs, a curve round the corner, and the light, give-way line or bus stop it may have to stop for. It shares bodies, crashes and drivers' tempers
with the expressway traffic (`@thebooleanjulian/world/traffic/traffic.ts`), but street vehicles don't collide with each other: they keep apart by looking. Buses there run a service that really uses that street in that direction, and follow its route from street to street. One that comes to the end of its route shows OFF SERVICE and is taken away once it is out of sight. The two kinds of traffic don't mix yet: nobody leaves an expressway onto a street.

Bus stops line the streets: two Blender shelters, a flat one and a curved one (`models/bus_stop`, loaded from `public/models/bus_stop.glb`), with a service board and, on some, an arrival display. Where each stands is in `public/map/stops.json` (`npm run world:assets` copies it in). The boards show the real stop name, code and service numbers of the stops nearest the car; the arrival minutes are made up. The world draws them (`@thebooleanjulian/world/game/busstops.ts`, `game/stopboards.ts`), and lamps and trees keep clear of them.

Street furniture can be knocked down (`@thebooleanjulian/world/game/knockables.ts`): lampposts, traffic lights, crossing beacons and overhead road signs. A gentle hit bends and topples a post at its foot; a hit at 10 m/s or more uproots it to tumble and lie on the ground. The player and any vehicle a crash has sent astray (`loose`) knock it down; traffic driving normally never does. While down it is out of the physics, the traffic lights keep their timing, and it stands again when the car is respawned or repaired or a race starts. Each player sees their own. `Solids.remove` and `restore` in `game/solids.ts` take its collider out and put it back.

Sports cars are in `@thebooleanjulian/world/traffic/sports.ts`: sizes, engine places, power and pace like the kind of car they stand for, with bodies of our own. Which ten is our pick, as LTA counts cars by maker and not by model.
Cabins are in `@thebooleanjulian/world/vehicle/interior.ts` (`LOOKS`), chosen by `cabinOf` in `src/vehicle/garage.ts`.

## The garage by the road, and versus

Drives begin in a garage on the grass beside northbound Sengkang East Road, past the footbridge and before the TPE (`src/game/depot.ts`, invented). The building is a Blender model ([models/garage](models/garage/README.md)), with a plainer version of the garage screen's room inside. Its place is kept as numbers, and `tests/depot.test.ts` checks them against the map: run it after rebuilding the map. It also drives a car, a lorry and both double-deckers out of every starting place.
Stop inside and press **G** to change vehicle. Driving in or out through its doors plays a short cutscene (`src/game/cutscene.ts`, `src/ui/cutscene.ts`): the camera path is written relative to the car in the garage's own measure, and `tests/cutscene.test.ts` checks its hand-over to the drive view.

Versus rooms are in `server/rooms.ts`, in memory only: open one, enter one, and its host starts the race. Each room has a six-character code shown in its lobby; its invite link (`?room=CODE`) opens the game and joins that room directly. A room is public unless the host makes it private: anyone in the same world can join a public one by its number in the list. A private one is listed for nobody else and opens only to its code, which is told only to those in the room; its host can also remove someone, which renews the code, and close it to newcomers. When the host leaves, the guest who has been there longest takes over and the room gets a new code, so old links stop working. The host may lock everyone to the same vehicle (their own, which they can change while locked), and the room list names that vehicle next to a locked room. The server checks each entry, and puts everyone in a locked room into its vehicle itself, against the list in `shared/rides.ts`: add a new vehicle's id there. Everyone starts at the same moment and the server's own clock times the finish. The race ends two minutes after the first is home.

While they wait, those in a private room drive in a yard out at sea (`src/game/yard.ts`): a figure of eight, two ramps and cones, in the room's own time and weather, with no traffic, tolls or points. It is one spot for every room, and the server (`yard` in `server/world.ts`) passes on places and traffic only between players of the same yard. The start of the race takes them to the grid, the end brings them back, and leaving the room puts them where they were parked. Public rooms have no yard.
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

## Map and GPS

Open the map with **M** or the round minimap, then click or tap a place: the GPS finds the fastest way there over the expressways and streets (`src/game/gps.ts`), draws it on both maps and shows the next turn at the top left. With the keyboard, the arrows move the map, + and - zoom, Enter picks the place in the middle and Delete clears it. The × on the turn card and **Clear GPS** on the map clear it too.
It keeps to one-way streets unless there is no other way, plans again when the car leaves the route, and is off during races. The streets it needs (about 8 MB) load when the map is first opened. The garage is marked on both maps; when it is out of view it sits on the rim of the minimap.

## Chat, photos and speed cameras

Online, **T** opens the chat and **O** lists who is there, with **Go to** and **Mute**. `server/world.ts` passes chat on to the same world and never stores it;
`cleanChat` in `shared/online.ts` turns away links, phone numbers and rude words, and each player has a small budget of lines. The page only ever shows a line as plain text (`src/online/chat.ts`).

**P** is photo mode (`src/ui/photo.ts`). Paint and finish are kept per vehicle in the browser's settings and sent to other players with the vehicle. The ratings out of 10 are worked out
from the numbers that drive the car (`@thebooleanjulian/world/vehicle/ratings.ts`), so they can't disagree with how it drives.

Speed cameras are in `public/map/cameras.json`, made from the same OpenStreetMap data by `npm run build:cameras`. They show the limit and flash; nothing is charged. Places and limits may be out of date. Each one passed in a race takes a photo of the player for the card at the end (`src/game/race-card.ts`, `src/ui/race-card.ts`); the photos stay on the page and are never sent. A race whose route passes none in the open puts up two of its own (`raceCameras`).

## Safety

The start screen and the race picker remind players that this is a game and that real roads call for the speed limit, the Highway Code and care for others.

## Damage

The car takes damage by corner (`@thebooleanjulian/world/vehicle/damage.ts`): a knock at the front costs power and adds drag, a damaged corner loses
grip, a front corner bent more on one side pulls the car that way, and a badly hit end loses its lamps. The body dents where it was
hit (`CarModel.dent`), and a knock to the nose or tail crushes that end's crumple zone as a whole: the last metre shortens by up to
half a metre, most on the side that was hit, the bonnet or boot lid folds up in the middle and the wings ripple ([before and after](docs/crumple.png);
`DENT=1 npm run render:car` draws it). A hard enough knock tears a bumper off: it tumbles down the road (`@thebooleanjulian/world/vehicle/debris.ts`) and leaves the crash beam showing ([picture](docs/bumpers-off.png)). **Repair the car** is in the pause menu, and every race starts repaired.

The warning lamps under the dial show how bad it is: dark, yellow, red, then blinking red (steady with reduced motion). Each follows its own part, such as the
engine and temperature for the front (`src/game/lamps.ts`). When every corner is gone they all blink: the car is totalled. Its wheels fly off, it slides or tumbles to
rest, and it can't be driven until you press Back to the road, which gives you a repaired one (`src/game/totalled.ts`, `src/vehicle/loose-wheels.ts`). Other players
online don't see damage yet.

## Driver's seat and mirror

The driver's-seat view (Change camera) shows the Aldis's interior ([picture](docs/aldis-interior.png)): trimmed A, B and C pillars and a roof
lining that follow the body, a dashboard with a working rev counter and speedometer, a centre screen, climate controls, vents, a steering
wheel that turns, door cards, seats and sun visors. A rear-view mirror shows the road behind: in a frame at the top of the screen in the
other views, and on the mirror glass inside the car from the driver's seat. The door mirrors show the road beside the car
in every view. All three draw at a low resolution and take turns, less often on a slow device but never not at all (`src/ui/mirror.ts`). **Rear-view
mirror** in the pause menu turns them off (it starts off on Low graphics).

## The driving screen

Top left: your road and the next exit (in a race, the next turn), then the race, the score, who is online and the chat. Top right: the buttons.
Bottom left: the map. Bottom right: the on-board unit (OBU), with one dial to its left: the revs (or a motor's power) round it, and the speed
and the gear in the middle. The warning lamps are under the dial. On a phone the map and the instruments stand just above the steering and the pedals, and the OBU is only its top bar until it has something to tell. The sizes are in `src/ui/drive.css`; `tools/press/phones.mjs` looks for overlaps on 18 phone sizes.

The OBU follows the ERP 2.0 unit. It shows your bottles, the time and the next ERP gantry on your road, and the charge as you pass under one that
is charging; nothing real is ever charged, and bottles are not taken. Its menu has this drive's ERP charges, a trip meter you can reset, and
settings for its beeps, the camera alerts and a night screen.

## Starting, braking, boosting and crashing

- **Starting:** the dash chimes, then the starter turns a petrol, diesel or hybrid engine until it catches, at the start of a drive and after a stall. Battery cars only chime (`src/game/ignition.ts`, `src/audio/`).
- **Braking** leaves a translucent red trail from each tail lamp that follows the car's path and fades in about a second (`src/vehicle/brake-trail.ts`).
- **Boosting** (B, or the button on a phone): nitrous with flames at the exhaust, or a supercapacitor with electric arcs on battery cars, scooters and bicycles. The blue ring round the dial shows what is left (`src/vehicle/boost.ts`, `src/ui/boost-ring.ts`).
- **Boost hits:** a boosted hit shoves traffic off its path with dents and sparks: cars and vans are thrown sideways or forwards, rolled or tumbled and skid to rest; lorries and buses rock and skid; two-wheelers fall over. A shoved vehicle recovers into its lane if it can, and otherwise stays where it stopped; ordinary hits still bump as before (`@thebooleanjulian/world/traffic/shove.ts`).
- **Crashing:** a car that is flipped, on its side or in the air is left to tumble. Once it lies still, the Back to the road button glows; press it, or R. Water, falling under the ground, and staying off the road in a race still put the car back by themselves (`src/game/wreck.ts`).

## Horns and high beams

Hold H, the horn button on a phone, or B on a gamepad to sound the horn and flash the high beams. The driver just ahead in your lane moves
over one lane if there is room. Other drivers answer back (`@thebooleanjulian/world/traffic/temper.ts`): cut in close, brake hard in front, block the way or
hit them and they flash or honk, from a double tap to leaning on it; dawdle in the fast lane and they flash first. Horns and passing
engines come from where the vehicle is, fade and dull with distance, and shift in pitch as they pass (`@thebooleanjulian/world/audio/carsound.ts`).

## Lighting

High and Ultra graphics use physically based lighting ([before and after](docs/lighting.jpg), [sunset](docs/lighting-sunset.jpg)): rough asphalt with polished wheel tracks, window
glass that mirrors the sky, clear-coated paint, leaves that glow against the sun, and shadows out to about 400 m in two maps (`SunLight`
from three.js). `@thebooleanjulian/world/core/post.ts` adds contact shadows, a glow round lamps, sunlit haze and a light colour grade. Low and Medium keep the
plain, cheaper surfaces (`@thebooleanjulian/world/core/surface.ts`), and phones start on one of those. Changing between Medium and High finishes on the next page load.

## Vehicles

[docs/vehicles.md](docs/vehicles.md) lists every traffic model, what works on each type and what comes next. Each make has its own horn
(`@thebooleanjulian/world/audio/horns.ts`), and the indicators tick like a relay.

## Main menu

![The main menu: Drive, Race, Garage, Versus, Tutorial, Settings, News and Credits beside the car on the road](docs/menu.jpg)

**Tutorial** is a mini mission of about a minute on a quiet, straight stretch of the ECP (`src/game/tutorial.ts`, `src/game/tutorial-marks.ts`, `src/ui/tutorial.ts`):
set off through a gate, take an arch in the left lane and one in the right, stop in a box, open the map and the on-board unit, then boost to the finish. It starts on a fresh
player's first Drive, can be skipped at any time, and can be driven again from the main menu and the pause menu. A missed target appears again further on. It works with
keyboard, mouse and touch, and with auto throttle. The plan: [docs/plans/2027-01-01-tutorial-mission.md](docs/plans/2027-01-01-tutorial-mission.md).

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

**Weather** is clear, light rain, a thunderstorm or, just for fun, snow (`@thebooleanjulian/world/core/weather.ts`). It changes the sky, the view,
the grip, everyone's speed, the wipers (`@thebooleanjulian/world/vehicle/wipers.ts`), the drops on the camera (`@thebooleanjulian/world/core/drops.ts`) and the spray (`@thebooleanjulian/world/core/rain.ts`).
Lightning does not flash when Reduce motion is on. **Traffic** runs from off to max (`TRAFFIC` in `@thebooleanjulian/world/core/quality.ts`); max keeps up to 420 vehicles
around you. When frames take too long, the picture gives up sharpness first and finishing touches second, and if that doesn't help the game draws less far with fewer vehicles (`@thebooleanjulian/world/core/pace.ts`).
Phones draw at most 60 frames a second, 30 on a low battery or when Settings says so. The land checks itself at the start (`Ground.check`) and falls back to a plainer version where a phone's graphics chip gets it wrong. About has a button that copies a report about the device.
`node tools/press/phones.mjs` opens the game at 18 screen sizes and lists anything that overlaps.

From 80 km/h the starter car stops in about 24 m on a dry road, 29 m in light rain, 33 m in a storm and 44 m in snow. **Puddles** (`@thebooleanjulian/world/core/puddles.ts`)
are worked out by the same sums in the road shaders and in the physics, so a wheel is in one exactly when it looks to be. Standing water holds a wheel
back and, from about 40 km/h, lifts it off the road; `Splash` in `@thebooleanjulian/world/core/rain.ts` throws the water. **Snow** is one function, `snowy()` in
`@thebooleanjulian/world/core/surface.ts`, that every outdoor material goes through; anything built with `indoors()` stays clear, and so do tunnels.

![Snow on a street of parked cars, and a splash in a storm](docs/snow.jpg)

## Races

A race, or a versus race, starts with the choice of a vehicle (`src/ui/mount.ts`); the one being driven comes back afterwards. The computer's rivals are as quick
as suits its top speed (`paceFor` in `src/game/race.ts`). The gaps are in metres and in seconds: how long after one racer the other passed the same spot (`Trace`).
The starter car is an ordinary saloon of about 100 kW. Until 0.30.0 it had 242 kW, so best times set in it before then are out of reach now; the leaderboards show them as Doyoda Aldis (Legacy), filed under the ride `aldis-legacy`.

The race list shows each route: the expressways round it in grey, the route in cyan from a ring at the start to a flag at the
finish, a dot wherever it changes road, and a small map of the island showing where it is (`src/game/layout.ts`).

During a race, arrows on and over the road lead to each turn and see-through walls close off the wrong roads (`src/game/guidance.ts`). The
walls stop a car (`src/game/wall-blocks.ts`); nothing else there can be hit. The on-board unit gives the same directions, with a chime before each turn (`src/game/forks.ts`). The five rivals, with
their body kits, numbers, speed and nerve, are in `@thebooleanjulian/world/traffic/rivals.ts`.

## Spots to check

While the game is being built, the map (M) shows numbered pink pins where a change needs someone to go and look, such as a junction
or a wall that the tests can't judge. **To check** on the map lists them with a **Drive there** button, and the display names the spot
as you pass it. The pause menu can hide them. Each piece of work adds its own file in `src/game/checks/` (a road, metres along it and
what to look at); delete the line once the spot is fine.

## Screenshots

![The main menu: Drive, Race, Garage and Versus down the left, Quick Drive along the bottom, and the car on a snowy expressway behind](docs/screenshots/menu.jpg)

![Driving along the expressway past housing blocks, with the minimap, the dial and the on-board unit](docs/screenshots/driving.jpg)

![A totalled car sliding to rest, its wheels flying off and every warning lamp blinking](docs/screenshots/totalled.jpg)

![The driving screen on a phone](docs/screenshots/phone.jpg)

![The same expressway at night, with lit windows](docs/screenshots/night.jpg)

![Shenton Way between its towers, with trees, lamps and the pavement](docs/screenshots/city.jpg)

![Driving into the garage by the road: the car has stopped inside, and the camera has swung round it, with the letterbox bars and caption](docs/screenshots/cutscene.jpg)

![The full map, opened with M: the island's coast, reservoirs, woods and main streets, with the expressways on top](docs/screenshots/map-island.jpg)

![Changi's control tower and Jewel, seen from above](docs/screenshots/jewel.jpg)

![From the driver's seat on the CTE](docs/screenshots/cockpit.jpg)

![Rain on the PIE](docs/screenshots/rain.jpg)

![Where Braddell Road dives under the CTE, seen from above](docs/screenshots/interchange.jpg)

![A race on the ECP: position, time and the gap to each rival](docs/screenshots/race.jpg)

![The garage: the Doyoda Kross in the middle of the workshop, under the glass office, with its powertrains, class and figures, and buttons for colour, lights and driving it](docs/screenshots/garage.jpg)

![The garage: an Izuzu Elv lorry turned to its front, with the player's own number plate, KAB 1234, on the bumper](docs/screenshots/plates.jpg)

![The garage's makers, each with its emblem and how many models it has](docs/screenshots/garage-makers.jpg)

![The garage sorted by type: saloons, SUVs, emergency and army, buses, taxis and the rest, each with a side view](docs/screenshots/garage-types.jpg)

![Your account, opened from the main menu: the name you play as, and buttons to sign out, sign out everywhere or delete the account](docs/screenshots/account.jpg)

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

| Where | Contents |
|---|---|
| [`thebooleanjulian-world`](https://github.com/TheBooleanJulian/thebooleanjulian-world), imported as `@thebooleanjulian/world` | The engine and the map, shared with Shin Sekai: road and street building, collision, car physics and damage, controls, camera, quality, sky, weather, sound, traffic and buses, the map modules (`@thebooleanjulian/world/game/...`), the minimap and full map, the map pipeline and the built map |
| `src/game/` | This game's races, routes, ERP, the garage, start places, spots to check |
| `src/ui/`, `src/online/`, `src/vehicle/garage.ts`, `src/main.ts` | HUD, menus, online play, the vehicles you can pick, and the loop |
| `server/`, `shared/` | The online server and what it shares with the game |

`@thebooleanjulian/world` is pinned to one commit in `package.json`. `npm run world:assets` (run before dev, build and test) copies its
built map into `public/map/` and `public/roads/`, which are kept out of git. A change to the engine or the map goes as a
pull request into `thebooleanjulian-world`'s `dev`, written so Shin Sekai keeps working too; then this game moves to the new commit.
`src/game/` may import from `@thebooleanjulian/world`, never the other way round.

## Road data

The roads, streets, buildings and the rest of the map, and the tools that build them (`fetch:osm`, `import:island`,
`import:streets`, `build:network`, `build:map`, `build:junctions`, `build:buses`, `build:parts`, `build:decks`,
`build:cameras`, `build:parking`, `check:roads`), are in [thebooleanjulian-world](https://github.com/TheBooleanJulian/thebooleanjulian-world), with their data
and licences. Everything in the map counts as OpenStreetMap data under its share-alike terms and must stay publicly
downloadable for as long as the game is public; the game's credits link to it. **Keep our own content, such as race
routes, in separate files.**

## Dependencies

All models, textures and sounds are made in code, so there are no asset files to load or license. The sound of the
vehicle you drive is worked out live on the browser's audio thread; `src/main.ts` tells `CarSound` where the build puts that file (the `?worker&url` import), and
without it, or on a device that cannot keep up, loops play instead and the console says why. Engine sound is built from the
engine's layout: cylinder count, firing order, exhausts, size and turbo (`ENGINES` in `@thebooleanjulian/world/audio/synth.ts`, chosen per car in
`@thebooleanjulian/world/vehicle/spec.ts`). The player's car is the Doyoda Aldis in pearl white with STR 4175 R plates, sized and shaped like a Corolla Altis, with no maker's badge;
`npm run render:car` draws it from four sides without a browser ([before and after the reshape](docs/aldis-reshape.png)).

Traffic has 60 models, ten in each group (saloons and hatchbacks, SUVs, MPVs, vans and pick-ups, lorries, buses), picked from what is
most common on Singapore's roads. Each is a close look-alike under a made-up name (Doyoda Aldis, Honta Vesel, Tezla Modal Y and so on),
with no real maker's name, badge or logo. Each model is a few lines of numbers in `@thebooleanjulian/world/traffic/designs.ts`, built by `@thebooleanjulian/world/traffic/bodies.ts`.
`npm run render:fleet` draws them all into [docs/fleet.png](docs/fleet.png) without a browser (`FINE=1` draws the close-up versions). Each model also
has a close-up version, built the first time it comes near: lamps with dark surrounds that wrap round the corners, slatted grilles, number plates,
rounded tyres with spoked or steel wheels, door shut lines, handles, mirrors with glass, wipers and more ([far and close compared](docs/fleet-close.png)).
Only the nearest few vehicles use it: none on Low graphics, 6 on Medium, 12 on High and 20 on Ultra, within 60 m. A close-up car is about 7,700
triangles against 2,900 far away. Passing electric cars whine instead of
growl, and hybrids do too below about 45 km/h. Names this close to the real ones may still carry trademark risk in a commercial release.

`public/emblems` holds an emblem for each made-up maker, and a plain wheel for vehicles without one (`<maker>.svg`, lower case, with a dash for
anything but letters and digits). They are badges cast in metal: a chrome or gold rim, coloured lacquer and a raised figure
([design](docs/plans/2027-01-01-metal-badges.md)). `tools/emblems.ts` holds the drawings and the finish they share; change it, not the files, and run `npm run emblems`. They are parodies: the outline hints at the real emblem, but the figure in it is our own (an otter, an orchid, a rhino),
and any letters are the made-up name or its initials.
Lettering is outlines, some of it from open-licence fonts (Lato, Oswald, Averia Serif), so no font loads. They are for menus only, never on a vehicle,
and like the names they need a trademark check before a commercial release. `tests/emblems.test.ts` checks that every maker has one,
that the files are what the tool writes, and that they use only the design tokens and the makers' own colours. `public/kinds` holds a plain side view for each vehicle type, in one colour that the page fills in.

[thebooleanjulian-world](https://github.com/TheBooleanJulian/thebooleanjulian-world) (the shared engine and map), Three.js (rendering) and Rapier (collision); Vite, TypeScript and Three's type definitions for development. Tests use
Node's built-in runner (Node 22.12 or newer).

Design: [STRAITS_RUN_GDD_v0_3.md](STRAITS_RUN_GDD_v0_3.md). Open items: [pending.md](pending.md).

The map that this game loads (copied into `public/map/` and `public/roads/` from `@thebooleanjulian/world`) is not covered by the
licences below: it is © OpenStreetMap contributors under the [Open Database License](https://opendatacommons.org/licenses/odbl/1-0/),
with heights from Copernicus DEM GLO-30. Its roadside parking lots contain URA data under the
[Singapore Open Data Licence](https://datamall.lta.gov.sg/content/datamall/en/SingaporeOpenDataLicence.html). See [thebooleanjulian-world's data/roads/LICENSE.md](https://github.com/TheBooleanJulian/thebooleanjulian-world/blob/main/data/roads/LICENSE.md).

<!-- tbj:license:start · managed by thebooleanjulian-brand — edits inside are overwritten -->
## License

This project is dual licensed.

- **Community Edition** — [GNU Affero General Public License v3 (AGPLv3)](LICENSE). Free to use, modify, and self-host. If you distribute a modified version or run it as a network service, you must make the corresponding source available.
- **Commercial License** — for organisations that want to embed, modify, or distribute this software without AGPLv3's obligations. See [COMMERCIAL-LICENSE.md](COMMERCIAL-LICENSE.md).
<!-- tbj:license:end -->

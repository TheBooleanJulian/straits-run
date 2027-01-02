# Changelog

Straits Run follows [semantic versioning](https://semver.org/). Each promotion from `dev` to `main` raises the version in `package.json` (patch for fixes, minor for new features), adds an entry here in the same PR, and is tagged `vX.Y.Z` on `main` once merged. The start screen and pause menu show the same number.

## Unreleased

## 0.52.0

- **Number plates:** the player's own car reads the plate typed in the garage (up to eight letters and digits; STR 4175 R if none is set), and so do the lorries and motorcycles the player drives. Service vehicles keep their prefix: army DEF, bus BUS, police POL, ambulance MED and fire FIR, with made-up digits and a letter. Traffic keeps its own plates.

## 0.51.0

- **Cutscenes at the garage by the road:** driving in through its doors, the car brakes to a stop inside while the camera swings round it. Driving out, the car rolls on through the doors while the camera pulls back into the street. Any key or tap skips either. Neither plays when reduced motion is on.

## 0.50.0

- Wrecks and traffic stuck in a jam stay while any player could see them, and are cleared once they are beyond the draw distance: 700 m on Low, 1100 m on Medium, 1800 m on High and 2800 m on Ultra, less when the game has cut its draw distance to keep up.
- **Sign in with Google** on the main menu, if you like, and your progress follows you to other devices: stats, best times, water bottles, vehicle and paint. What you did before signing in comes along, and so do a guest's name and leaderboard times. Your email, real name and picture are not kept. Account has buttons to sign out everywhere and to delete it all.
- The database itself now checks that a player can change only their own name, times and run. Names and best times stay public, as the leaderboards show them.
- **The race card:** the end of a race shows your place and time, points, top speed, longest clean run, hits, bottles earned, and everyone's place with the gap to the winner. Speed cameras you passed add their photo of you, as a polaroid you can save. After a versus race, Rejoin lobby takes you back to your room. Every race now passes a speed camera: where the map has none in the open, two stand there during the race.
- **The tutorial is a mini mission** on the ECP: set off through a gate, change lanes through two arches, stop in a box, open the map and the on-board unit, and boost to the finish. It starts when a new player first presses Drive, can be skipped at any time, and can be driven again from the main menu and now the pause menu too. A missed target appears again further on, and leaving the road puts you back on it.
- The garage can be sorted by make or by type: saloons, SUVs, emergency and army, buses, taxis, MPVs, sports cars, race cars, vans and pickups, lorries, motorcycles, bicycles and e-scooters. The arrows then go through the vehicles of that type, whoever made them, and the garage remembers the choice.
- **Feedback:** send a bug report or a suggestion from the main menu or the pause menu. It goes without your name.
- **Your name:** choose or change it on the main menu, in the pause menu and in versus. Versus shows it in the room, in the order during the race and in the results, instead of "You".
- The makers' badges in the garage look like metal: chrome and gold rims, coloured lacquer with a shine, and figures that stand up from it. Same makers, figures and colours.
- **Boost hits:** boosting into traffic shoves it off its path, sideways or forwards, with sparks and dents. Cars and vans are thrown and can spin, roll and skid to rest; lorries and buses rock and skid; two-wheelers fall over. A shoved vehicle drives on once it lies still on its wheels with room in a lane; otherwise it stays where it stopped. Ordinary hits bump as before.
- Bicycles, e-scooters and scooters are only met on streets, no longer on expressways, their slip roads or Lornie Highway.
- Most streets that cross an expressway too low for a lorry now leave room to drive under, and where two roads run side by side too close together, the wall stands between them instead of in the lanes of one.
- The faint dotted white marks down the middle of the outer lanes are gone, on streets and expressways.
- Leave the route in a race and you are back on it wherever you next reach it, also further along. You no longer have to go back to where you left.
- Lanes and dividers run straight where a street gains or loses a lane: the kerb steps out instead of every line shifting sideways. Bends are rounded, not cornered.
- Flyovers, viaducts and footbridges have the pillars they were missing, apart from a few stretches (8 of 594) where the roads below leave no room. Where a road is in the way a pillar moves along or a pair stands either side, and none stands in water or in a junction.
- A junction's yellow box is one big cross.
- Parks and about 350 km of park connectors from OpenStreetMap, on the ground, the round map and, for parks, the big map.
- The round map shows the sea right along the coast, the same as the world does.
- Lampposts, traffic lights, crossing beacons and overhead road signs can be knocked down: a slow hit bends and topples them, a fast one uproots them to tumble and lie on the road, and it costs you some speed. Vehicles sent astray by a crash knock them down too. While down they block nothing, and they stand again when you respawn, repair or start a race.
- Auto throttle, in Settings and off by default: the car accelerates by itself. Any pedal or the handbrake takes over.
- The boost runs only while B or its button is held. The nitro bottle hangs on the end of its bar and empties with it.
- The road, the way it goes and the next exit are on the on-board unit, which stands above the dial. The bottles there carry the recycling mark.
- Traffic follows the time of day: busy at the peaks, quiet at night. Its own setting is gone.
- Reverse needs the brake held for a moment at a standstill.
- The see-through walls that close off the wrong roads in a race now stop a car. Each stands where the wrong road has left the route and reaches over any road open beside it, so there is no way round.
- Phones held upright have a driving display of their own, and nothing overlaps on small phones either way up.
- "Show spots to check" is off unless you turn it on.
- Fix: steering by tilting works on phones without a gyroscope, the permission question comes back on the next tap if the first one was missed, and the thumb pad stays until the phone really sends its tilt. If it sends nothing, the game says so.
- On a phone the first tap, on the start screen or the menu, goes full screen and hides the browser's bars, where the browser allows it. An iPhone does not; there, add the game to the Home Screen.
- Fix: on a phone, the pause button, the map, the camera, the indicators and every other button work while a thumb holds the accelerator.
- Fix: the green railings on street dividers stop a car from both sides. So do the walls of bridges, cuttings and tunnels on streets.
- **Engine sound:** the engine or motor of the vehicle you drive is worked out live, so it sounds different from before. A device that cannot keep up plays the earlier sound. Passing traffic has new engine sounds too.

## 0.49.1

- Fix: the wipers of both Hyace vans sweep the windscreen. They were on the roof.
- Fix: no gap shows under the windscreen or beside the load bay of the Hyace vans after a hard crash.

## 0.49.0

- **Tutorial** on the main menu replaces the How to play page: a short lesson you can skip at any time, driven on an empty stretch of the ECP with the real controls. It covers accelerating, steering, braking, boosting, the map and on-board unit, and pausing, with keyboard, mouse or touch, and with auto throttle.
- The How to play cards are gone from the main menu, the pause menu and the first drive.
- The garage has its whole inside: two car lifts, a dyno corner, a glass office up on a mezzanine, workbenches with their tools, shelves and tyres. The turntable is gone: the vehicle keeps still, and you drag to look all the way round it.
- The garage by the road has the same inside, seen through its open doors.

## 0.48.0

- Police cars now turn up in ordinary traffic, rarely: about one saloon in 50 is a patrol car, about one SUV in 22 is a police or army SUV, and about one van in 50 is a police van or the armoured Gurka.
- The police motorcycles, the fire scooter, the Red Rhyno and the fire and army lorries now turn up in ordinary traffic too, each between about 0.4% and 1% of its group.

## 0.47.2

- Fix: the wipers of the police van, the ambulance and the Gurka sweep the windscreen. They were on the roof, or above the glass.
- Fix: the feet of the Gurka's mirrors are under the mirrors. They floated beside them.
- Fix: no gap shows behind the KR-V's rear bumper once it is knocked off.
- The four roof lamps of the Kruzer patrol car flash with the hazard lights.

## 0.47.1

- The twelve vehicles of 0.47.0 are closer to their reference sheets: steel disc wheels on the lorries and buses with no hollow far side, a top case and crash bars on the R 1250, a stronger crash bar and brake discs on the F 800, the light bar on the cab of the light fire engine, and a dark frame on the scooter.
- The older fire engine in traffic has a Blender body.
- Police, fire, army and bus models keep their own colours and markings whatever paint is chosen. The garage says so, and still offers the finish.
- Roof lamps flash with the hazard lights.
- Fix: police cars, the ambulance and the army off-roader keep their light bars and roof racks when you drive them.
- Fix: the garage no longer shows an old body while the new one loads.
- Fix: a dark speck in the engine bay of the Sienda.

## 0.47.0

- Twelve more Blender vehicles to drive from the garage: two police motorcycles, the fire service's three-wheeled scooter, light fire engine, pump ladder and platform ladder, the army's 5-tonner and field ambulance, and four electric city buses.
- The buses also run in traffic on real services, with their route number and destination lit: the BYT B12 has a new body, and the BYT C6, BYT K9 and Lynkker LM-312 are new and rare. Police, fire and army vehicles are only in the garage.
- The police motorcycles and the scooter carry a rider in a white helmet.
- If one of these bodies does not load, the older drawn one shows instead.
- New makers in the garage: Lynkker and Pyaggio, each with an emblem.

## 0.46.1

- Fix: closing a dialog on the main menu now returns to the menu.
- Fix: starting a drive, respawning or leaving the garage places you in the centre of a lane clear of traffic and trailers; resuming clears traffic around you.
- Police cars, fire engines, army vehicles and buses are now in the garage.

## 0.46.0

- 23 low-poly service-vehicle models built from scripts: police cars, vans, pick-ups and motorcycles, fire engines and an ambulance, army vehicles and four electric city buses. They are in `models/` with `models/SERVICE_VEHICLES.md`; they are not in the game yet.

## 0.45.1

- Fix: bouncing Vyos headlamp/indicator glows follow squash-and-stretch; its music is audible (no double distance fade, louder hats/stab, audio resume).

## 0.45.0

- A new driving screen: one dial at the bottom right with the revs (or a motor's power) round it, and the speed and gear in the middle. The on-board unit stands beside it.
- The boost shows as a blue ring round the dial. On a phone its button is beside the map.
- Warning lamps under the dial show the damage, each for its own part of the vehicle: dark, yellow, red, then blinking red.
- With every corner gone the vehicle is totalled: its wheels fly off and it slides or tumbles to rest.
- A wreck waits for the player. A car that is flipped, on its side or totalled stays where it lands, and the "Back to the road" button glows once it lies still. Water, falling under the ground and staying off the road in a race still put it back by themselves.
- Engines crank before they catch, after a chime from the dash. Battery vehicles only chime.
- Braking leaves a trail of red light behind the brake lamps.
- Boosting has a sound, with flames at the exhaust, or electric sparks on battery vehicles and bicycles.
- The garage is sorted by maker: choose one by its emblem, then see each of its vehicles large on the turntable with its powertrains and figures. The emblems are drawn for this game.
- Colour, lights and sound, and upgrades each have a panel of their own in the garage.
- Only "Drive this" changes the player's vehicle. Leaving the garage any other way keeps the one they came with.
- The Doyoda Kross, called the Coruller Kross until 0.39.0, is listed under Doyoda by its new name.

## 0.44.2

- Fix: bridges and roofs no longer have supports put under them. Their blocks beneath are gone, and they stay where the map draws them.

## 0.44.1

- Fix: most buildings no longer hang in the air. The podium blocks on Raffles Boulevard by Esplanade, for one, now stand on the ground, and so do many others that floated over a road or a slope.
- Fix: walls now reach the ground on slopes, so no gap shows at the low corner of a building.
- Seven pieces still hang over roads and a walkway. They are known and will be mended later.

## 0.44.0

- Easter egg: every Doyoda Vyos in traffic squash-and-stretches to the beat, with a soft original UK-garage loop leaking from it within 20 m. The "Meme traffic" switch in Settings turns it off; it is on by default.

## 0.43.0

- The garage where drives begin is a real building now, modelled in Blender: 30 x 30 m, with three roller doors high enough for a double-decker, a sign tower, chargers and a forecourt. It stands about 30 m further along Sengkang East Road, past the footbridge.
- Its shutters roll up for whoever drives at them, and its lights come on after dark.
- Drives begin behind a door or in a charging place, facing the road, where no other player stands. Every place has a clear way out.
- The inside is plain for now.

## 0.42.0

- Eight new low-poly vehicles: Doyoda Aldis Mk11 (the older one), Hyace, Hyace Mk6 and Hylux; Honta Cyvic Mk10 and Mk11, Vesel Mk2 and KR-V. Where a model has more than one generation, they share the road as the fleet workbook says.
- The Hyace is the long van with the high roof now, so its old times are marked (Legacy).
- The turbo Cyvic and the e:HEV-style Vesel engines moved to the newer bodies they belong to, and the older cars got their own. Times set in the old ones are marked (Legacy).
- A pickup's tailgate drops outwards.
- Bus stops are Blender models now: two kinds of shelter beside the road all over the map, with real stop names and services on their boards and an arrival display.
- Fix: the rear-view mirror no longer shows a black block of a long vehicle's own tail.
- Fix: a car on an ordinary street no longer parks inside another one standing at the end of the road.

## 0.41.0

- Eleven new low-poly taxis: Doyoda Pryus Mk4, Nowa and Vellfyre, Hyunday Ioneq, Konna hybrid and Konna electric, BYT E-Six, Renolt Latytude, Merzedes-Bens E-Klass and Vyano, and NG 5. The Doyoda Kamry is a taxi too.
- Each taxi model comes in the colours of the fleets that run it, and as often as the fleet workbook says.
- Every Hyunday Konna and Doyoda Nowa on the road has its new body, and the electric Konna has a nose of its own.
- The 1.8L Pryus taxi has the older Pryus's body it should have; times set in the old one are marked (Legacy). The newer Pryus taxi is a 2.0L.
- Fix: in a nose-on crash, a number plate on the rear bumper no longer slides backwards off the car.
- Fix: the Pryus's roof aerial is closed at the front, and no gap shows behind its tail lamps with the rear bumper off.

## 0.40.1

- Fix: the taxi roof sign lies flush on the roof, without legs. Its screen is on the front only; the back is plain, in the taxi's colour.

## 0.40.0

- Taxis have a low-poly roof sign, lit at the front and the back: green when free, red when hired. It stands on any body, so the Hyunday Konna taxi has it too.
- The Doyoda Aldis and Pryus taxis are full cars to drive: a cabin with the taxi's own colour on the mirrors, a bonnet and boot that spring open and come off, and dents where they were hit. They were drawn as traffic is.
- Fix: a hybrid and a petrol car of one model each show their own dashboard. Whichever was chosen first set it for both.

## 0.39.0

- Traffic, parked cars, taxis and other players use the low-poly Blender bodies too, for the twelve models that have one. How often each model appears is unchanged; the rest keep their drawn bodies until theirs are built.
- These bodies have about a third of the triangles of the drawn ones, and far fewer up close.
- The Doyoda Coruller Kross is now called the Doyoda Kross. Its times are kept.

## 0.38.0

- Ten more cars have their own low-poly bodies, with a bonnet and boot or tailgate that spring open and come off: the Honta Cyvic, Jass, Fread and Vesel, and the Doyoda Kamry, Harryer, Pryus, Sienda, Vyos and Wysh.
- New vehicles: the Doyoda Kamry (2.5 hybrid and 2.5 petrol) and Vyos (1.5 petrol). Both join the traffic too.
- The Doyoda Pryus is now the 2.0 hybrid, with its own sound. Times set in the 1.8 are labelled "(Legacy)"; Pryus taxis stay the 1.8.
- The ten cars have the sizes on their reference sheets, in traffic too.
- Fix: parked cars that are knocked push the next one along. They used to slide straight through each other. On tight bends, each lot now gets a car that fits.
- Fix: the tooltip on the nitro button showed the old key.

## 0.37.0

- The Coruller Kross, hybrid and petrol, has its own low-poly body with a bonnet and tailgate that spring open and come off. Its figures are unchanged.
- Fix: the Doyoda Aldis Hybrid was half as tall to the things it hit as it was drawn, so it slid underneath other vehicles.
- Fix: a wrecked car still drives, steers and stops, slowly, whichever wheels are loose and in the rain too.
- An engine that cuts out after a crash restarts by itself. It used to stay dead for as long as the accelerator was held.
- Fix: a vehicle that was hit no longer swings back into its lane through the player's car.
- Fix: a crushed nose stays upright. It became a ramp, which softened every later crash.
- Fix: the mirrors no longer go grey on a slow device; they update less often instead.
- Crashes are louder and sharper, and count how hard the other vehicle was hit too.

## 0.36.0

- The main menu follows its design render: an angled top bar with the full logo and a Home tab, slanted glowing buttons with icons, and a framed Quick Drive dock. It scales with the window and has its own layouts for phones.
- No weather indoors: the garage workshop, and the garage by the road, no longer show rain, drops on the lens, wet floors or snow.
- Fix: the score box said nitro was on N; it is on B.

## 0.35.0

- The garage where drives begin moved from Punggol Road to northbound Sengkang East Road, just past the bus stop opposite Blk 293D and before the TPE.

## 0.34.0

- The main menu is one screen: logo and top links across the top, Drive, Race, Garage, Versus and How to play down the left, and Quick Drive along the bottom (start, time of day, weather, traffic and a Drive button).
- The News menu is now Patch notes.
- Nitro moved from N to B; N is the sound on or off key.

## 0.33.0

- Vehicles are split by powertrain: each petrol, hybrid, diesel and electric version has its own figures and sound.
- New garage: a workshop where players pick make, model, colour and upgrades (upgrades are shown but not sold yet).
- The Doyoda Aldis has a new low-poly body with a bonnet and boot that spring open and come off.
- Times set in a vehicle that has been remodelled since are labelled "(Legacy)".

## 0.32.2

- Races pay plastic bottles: 10 bottles is $1. Tolls stay in dollars, kept apart from bottles.

- Fix: the credits and the leaderboard status text showed garbled © and … characters.
- Versioning: semantic versions, a changelog, and tags on `main`.

## 0.32.1

- A car that hits a wall drives and steers again (world package fix).
- Speed cameras moved off the driving lanes onto the verge.

Versions before 0.32.1 are not recorded here.

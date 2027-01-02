import './ui/style.css';
import './ui/drive.css';
import './ui/pedals.css';
import './ui/menu.css';
import './ui/gamify.css';
import './ui/garage.css';
import './ui/tutorial.css';
import './ui/cutscene.css';
import { endDrift, GameClock, holdNitro, mayBoost, newGamify, openBox, scoreEvent, speedFactor, stopBoost, tick, type Gamify } from './game/gamify.ts';
import { renderGamify } from './ui/gamify-hud.ts';
import { tapsWhileHolding } from './ui/taps.ts';
import { NITRO_MAX } from './game/score.ts';
import { ExtraSound } from './audio/extra.ts';
import { Ignition } from './game/ignition.ts';
import { nextGantry, Obu } from './game/obu.ts';
import { roadUnder, Wreck } from './game/wreck.ts';
import { BoostRing } from './ui/boost-ring.ts';
import { ObuScreen } from './ui/obu.ts';
import { BOOST_NAME, BoostLook, boostOf } from './vehicle/boost.ts';
import { BrakeTrail, lampsOf, lampsOn } from './vehicle/brake-trail.ts';

/** The drive's score, nitro, items and loot boxes. Kept for the whole session; local to this player for now. */
let gamify: Gamify = newGamify(); const played = new GameClock();
let lastSkidAt = 0, lastDamage = 0;
const missedAt = new WeakMap<object, number>();

import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import { Tally } from './ui/stats.ts';
import { CarSound, type At } from '@thebooleanjulian/world/audio/carsound.ts';
import worklet from '@thebooleanjulian/world/audio/sim/worklet.ts?worker&url';
import { hornFor, hornVoice } from '@thebooleanjulian/world/audio/horns.ts';
import { ENGINES } from '@thebooleanjulian/world/audio/synth.ts';
import { ChaseCamera } from '@thebooleanjulian/world/core/chase.ts';
import { loadSettings, oldChoices, QUALITY, recommended, MOST_CARS, MOST_TOWN, saveSettings, TIMES, type Time, type Rate, rateOf, sharpness } from '@thebooleanjulian/world/core/quality.ts';
import { LIGHT } from '@thebooleanjulian/world/core/sky.ts';
import { asWeather, Lightning, SKIES as ALL_SKIES, WEATHER, type Weather } from '@thebooleanjulian/world/core/weather.ts';
import { Lens } from '@thebooleanjulian/world/core/drops.ts';
import { setback } from '@thebooleanjulian/world/game/parking.ts';
import { puddle } from '@thebooleanjulian/world/core/puddles.ts';
import { Rainfall, Splash, Spray } from '@thebooleanjulian/world/core/rain.ts';
import { SNOW } from '@thebooleanjulian/world/core/surface.ts';
import { Beat, Pace } from '@thebooleanjulian/world/core/pace.ts';
import { Sky } from '@thebooleanjulian/world/core/sky.ts';
import { Finish } from '@thebooleanjulian/world/core/post.ts';
import { RICH, softFog } from '@thebooleanjulian/world/core/surface.ts';
import { Buildings } from '@thebooleanjulian/world/game/buildings.ts';
import { nearSpot, placeChecks, type Check, type Spot } from '@thebooleanjulian/world/game/checks.ts';
import { gate, scrap } from './game/gate.ts';
import { Race, type Versus, paceFor } from './game/race.ts';
import { lensAt, raceCameras, RaceLog } from './game/race-card.ts';
import { snapshot } from './ui/race-card.ts';
import { ahead, cue } from './game/forks.ts';
import { Guidance } from './game/guidance.ts';
import { WallBlocks } from './game/wall-blocks.ts';
import { plan, type Route } from './game/route.ts';
import { distanceText, gpsCue, gpsFacing, gpsProgress, GpsGraph, loadGpsStreets, OFF_ROUTE, timeText, type GpsAnchor, type GpsRoute } from './game/gps.ts';
import { islandBox, roadsPath, routeLayout } from './game/layout.ts';
import { spotAt } from '@thebooleanjulian/world/roads/route.ts';
import { COURSES, type Course } from './game/routes.ts';
import { bests, listCourses, putBests, RaceHud, record } from './ui/racing.ts';
import { Ground } from '@thebooleanjulian/world/game/ground.ts';
import { Signs } from '@thebooleanjulian/world/game/signs.ts';
import { describe, find, loadNetwork, wayBack } from '@thebooleanjulian/world/game/network.ts';
import { Scenery } from '@thebooleanjulian/world/game/scenery.ts';
import { addedGantries, charge, CLOCK, dollars, placeGantries, Toll } from './game/erp.ts';
import { bottles, bottlesText, earn, payout, putBottles } from './game/bottles.ts';
import { sourced } from './game/erp-rates.ts';
import { ErpGantries, gantryPosts } from './game/gantries.ts';
import { Furniture, lightAt } from '@thebooleanjulian/world/game/furniture.ts';
import { Island } from '@thebooleanjulian/world/game/island.ts';
import { LAND } from '@thebooleanjulian/world/game/mapfile.ts';
import { StreetWorld } from '@thebooleanjulian/world/game/street-world.ts';
import { GRASS } from '@thebooleanjulian/world/roads/land.ts';
import { LampStrip } from './ui/lamp-strip.ts'; import { fitted, levels, totalled } from './game/lamps.ts'; import { slide } from './game/totalled.ts'; import { LooseWheels, NO_WHEELS, teach, wheelsIn, wheelsOn } from './vehicle/loose-wheels.ts'; import { build } from '@thebooleanjulian/world/traffic/bodies.ts';
import { Smoke } from '@thebooleanjulian/world/vehicle/smoke.ts';
import { RoadWorld } from '@thebooleanjulian/world/game/world.ts';
import { Input, KEYS, type KeyAction } from '@thebooleanjulian/world/input/input.ts';
import { FLAG } from '@thebooleanjulian/world/game/netfile.ts';
import { frameAt, JOINT, levelAt, type Hit, type Strip } from '@thebooleanjulian/world/roads/strip.ts';
import { bumperTops, Fleet } from '@thebooleanjulian/world/traffic/fleet.ts';
import { Traffic } from '@thebooleanjulian/world/traffic/traffic.ts';
import { Atlas } from '@thebooleanjulian/world/ui/atlas.ts';
import { Hud } from './ui/hud.ts';
import { Minimap } from '@thebooleanjulian/world/ui/minimap.ts';
import { Paths } from '@thebooleanjulian/world/game/paths.ts';
import { follow } from '@thebooleanjulian/world/vehicle/autopilot.ts';
import { autoThrottle, Car, rotate } from '@thebooleanjulian/world/vehicle/car.ts';
import { Skids } from '@thebooleanjulian/world/vehicle/skids.ts';
import { loadShell, SHELLS } from '@thebooleanjulian/world/vehicle/shell.ts'; import { loadSign } from '@thebooleanjulian/world/vehicle/sign.ts';
import { Debris, plainBumper } from '@thebooleanjulian/world/vehicle/debris.ts';
import { AIRBAG, HARMLESS, LAMP_RED, LAMPS, tears, type Impact, type Lamp } from '@thebooleanjulian/world/vehicle/damage.ts';
import { CarModel } from '@thebooleanjulian/world/vehicle/model.ts';
import { Cruise } from './game/straight.ts';
import { applyBounce, isVyos, memeOn, setMemeOn, VyosMusic, HEAR_M } from './game/bouncing-vyos.ts';
import { PLACES, placeOf } from './game/places.ts';
import { clearNear, clearOverlapping, spawnLat } from './game/spawn.ts';
import { DoorMirrors, plan as mirrorPlan, RearMirror } from './ui/mirror.ts';
import { TUNER } from '@thebooleanjulian/world/vehicle/spec.ts';
import { serviceOf } from '@thebooleanjulian/world/traffic/plates.ts';
import { builtPlate, playerPlate, tidyPlate } from './vehicle/plate.ts';
import { Sparks } from '@thebooleanjulian/world/vehicle/sparks.ts';
import { cabinOf, classOf, kindOf, raceRide, rideOf, specOf, standIn, twoWheeled, type Ride, coatBefore, voiceOf } from './vehicle/garage.ts';
import { GarageScreen } from './ui/garage.ts';
import { TutorialCard } from './ui/tutorial.ts';
import { Cutscene, crossing } from './game/cutscene.ts';
import { CutsceneCard } from './ui/cutscene.ts';
import { along, isFresh, keepTutorialFlag, putTaught, TUTORIAL, tutorialFlag } from './game/tutorial.ts';
import { laneSide, marksFor } from './game/tutorial-marks.ts';
import { Visit } from './vehicle/selector.ts';
import { AccountScreen } from './ui/account.ts';
import { Boards, askName, showName } from './ui/online.ts';
import { FeedbackForm } from './ui/feedback.ts';
import { cleanSave } from '../shared/save.ts';
import { Account } from './online/account.ts';
import { adopt, call, myName, postTime, shownName, startRun } from './online/player.ts';
import { Link as Peers, type Other } from './online/link.ts';
import { Crowd, Names } from './online/crowd.ts';
import { Shared } from './online/share.ts';
import { CameraPosts, readCameras, Watch } from '@thebooleanjulian/world/game/cameras.ts';
import { size, type Design } from '@thebooleanjulian/world/traffic/designs.ts';
import { topSpeed } from '@thebooleanjulian/world/vehicle/ratings.ts';
import type { Cabin } from '@thebooleanjulian/world/vehicle/interior.ts';
import { ParkedCars } from '@thebooleanjulian/world/traffic/parked.ts';
import { Town } from '@thebooleanjulian/world/traffic/town.ts';
import { FLOOR_Y, place as yardPlace, Yard } from './game/yard.ts';
import { bay as bayFor, baysFor, clearGarageCamera, covers, DEPOT, Depot, PLOT, roofed } from './game/depot.ts';
import { Mount } from './ui/mount.ts';
import { around, BUSY_NAMES, fills, isBusy, trafficOf } from './game/density.ts';
import { Lobby } from './online/lobby.ts';
import { Behind } from './ui/behind.ts';
import { easier, skyOf } from './online/sky.ts';
import { GROUP } from '@thebooleanjulian/world/roads/collision.ts';
import { Solids } from '@thebooleanjulian/world/game/solids.ts';
import { Knockables } from '@thebooleanjulian/world/game/knockables.ts';
import { Buses, type BusFile } from '@thebooleanjulian/world/traffic/services.ts';
import { Social } from './online/chat.ts';
import { Photo } from './ui/photo.ts';
import { cleanRoomCode, ROOM_MOST, type Coat, type Skies, type Sky as Mark } from '../shared/online.ts';
import { Showroom } from './game/showroom.ts';
import { fresh, knock } from '@thebooleanjulian/world/traffic/dents.ts';
import type { Vehicle } from '@thebooleanjulian/world/traffic/traffic.ts';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const STEP = 1 / 120;
/** Metres at which streets, unlike the big roads, are drawn. */
const STREETS = 1000;
/** Every list of spots to check, one file per piece of work in src/game/checks/. */
const CHECK_FILES = import.meta.glob<{ CHECKS: Check[] }>('./game/checks/*.ts', { eager: true });
const link = (href: string, textContent: string) => Object.assign(document.createElement('a'), { href, textContent, target: '_blank', rel: 'noopener' });
const para = (...kids: (Node | string)[]) => { const p = document.createElement('p'); p.append(...kids); return p; };
const SAFETY = 'For entertainment purposes only. On real roads, keep to the speed limit, follow the Highway Code and drive with care for everyone around you.';

/** A clock in minutes after midnight, as the OBU shows it: "8:30 AM". */
const clockText = (m: number) => `${Math.floor(m / 60) % 12 || 12}:${String(m % 60).padStart(2, '0')} ${Math.floor(m / 60) % 24 < 12 ? 'AM' : 'PM'}`;

type Hooks = Pick<TBJShellOptions<never>, 'play' | 'pause' | 'credits' | 'aside' | 'options' | 'menu' | 'continue' | 'onMenu'>;
/** Filled in by boot() once there is a road to drive on; the menu only shows after that. */
/* The shell calls its news "News" in the menu and in the panel. This game calls it Patch notes. The shell redraws the menu each time it opens, so relabel on every change. */
const PATCH_NOTES = 'Patch notes', relabelNews = () => {
  document.querySelectorAll<HTMLElement>('#tbj-shell [data-go="news"]').forEach(b => { const first = b.firstChild; if (first?.nodeType === Node.TEXT_NODE && first.textContent !== PATCH_NOTES) first.textContent = PATCH_NOTES; });
  document.querySelectorAll<HTMLElement>('dialog[data-panel="news"]').forEach(d => { d.setAttribute('aria-label', PATCH_NOTES); const h = d.querySelector('h2'); if (h && h.textContent !== PATCH_NOTES) h.textContent = PATCH_NOTES; });
};
new MutationObserver(relabelNews).observe(document.body, { childList: true, subtree: true });
const hooks: Partial<Hooks> = {}, was = oldChoices();
const shell: TBJShellInstance<never> = TBJShell.create<never>({
  id: 'straits-run', title: 'Straits Run', version: __BUILD__.release, hash: __BUILD__.commit, tagline: "Singapore's expressways and streets, end to end.", news: '/news.json', repo: 'TheBooleanJulian/straits-run',
  defaults: { sfx: 100, ...(was.volume !== undefined ? { master: Math.round(was.volume * 100), muted: was.volume === 0 } : {}), ...(was.quality ? { quality: was.quality } : {}) },
  controls: KEYS, sound: ['sfx'], ultra: true, orientation: 'landscape', playLabel: 'Drive',
  logo: () => '<img class="mark" src="/logo/straits-run-mark.png" alt="" width="330" height="186"><img class="word" src="/logo/straits-run-word.png" alt="Straits Run" width="660" height="103">',
  graphicsNote: () => slowChip ? 'This browser is drawing the game without the graphics chip, which is very slow. Turn on hardware acceleration in the browser\'s settings, then restart it.' : tooSlow ? 'The game was running slowly, so the picture is softer until you reload or change this. Medium runs faster still.' : RICH.on !== QUALITY[shell.settings.quality === 'auto' ? recommended() : shell.settings.quality].rich ? 'Reload the page to finish changing the lighting.' : 'Changes the picture only, never the driving.',
  onMenu: () => hooks.onMenu?.(), play: () => hooks.play!(), continue: () => hooks.continue?.() ?? null, menu: () => (hooks.menu as () => { id: string; label: string; run(): void }[] | undefined)?.() ?? [], aside: () => hooks.aside?.() ?? [], credits: () => hooks.credits?.() ?? [],
  options: () => (hooks.options as (() => TBJOption[]) | undefined)?.() ?? [],
  pause: { can: () => hooks.pause?.can?.() ?? false, stop: () => hooks.pause?.stop?.(), go: () => hooks.pause?.go?.(), get restart() { return hooks.pause?.restart; }, extra: () => (hooks.pause?.extra as () => { label: string; run(): void }[])(), quit: () => hooks.pause!.quit() },
});
let tooSlow = false, slowChip = false;

async function boot() {
  await RAPIER.init();
  const settings = loadSettings(), params = new URLSearchParams(location.search); /** The code of the room to go to, if any: a new connection then looks for its world. */ let invite = cleanRoomCode(params.get('room'));
  // The splash, menus, settings, news and pause menu come from the shell every TheBooleanJulian game shares: docs/shell.md.
  const best = () => shell.settings.quality === 'auto' ? recommended() : shell.settings.quality; settings.quality = best();
  shell.progress(0.25); const net = await loadNetwork('/roads/network.bin'); shell.progress(0.5); const island = await Island.load(net), city = new Buildings(island.ground); shell.progress(0.7);
  const map0 = () => ['Road map data © ', link(net.source.attributionUrl, net.source.provider)]; hooks.credits = () => [report(), para('Built by ', link('https://thebooleanjulian.dev', 'TheBooleanJulian'), '.'), para('Drive all ten of Singapore\'s expressways and the streets between them, or race five rivals from A to B.'), para(...map0(), ', available under the ', link(net.source.licenceUrl, net.source.licence), '. ', link('https://github.com/TheBooleanJulian/thebooleanjulian-world/tree/main/data/roads', 'Get the map data'), '. The lie of the land comes from Copernicus DEM GLO-30, © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018, provided under COPERNICUS by the European Union and ESA; all rights reserved. Roadside parking contains information from URA Parking Lot, accessed on 25 December 2026 from ', link('https://data.gov.sg/datasets/d_d959102fa76d58f2de276bfbb7e8f68e/view', 'data.gov.sg'), ', made available under the terms of the ', link('https://data.gov.sg/open-data-licence', 'Open Data Licence version 1.0'), '. Trees, traffic, the exact heights of bridges and tunnels and many building heights are invented. A game, not a guide to real driving.'), para(SAFETY), para('Your best race times are kept in this browser. While you drive, you are online: other players see your name or guest number, your vehicle, where you are and anything you write in the chat. None of that is saved. If you choose a name, the server keeps that name and your best time on each race. If you sign in with Google, your account also keeps your progress, filed under a code made from your Google account number, and a cookie keeps you signed in; your email, real name and picture are not kept. Speed camera places come from the map data and may be out of date. Leaderboards has a button that deletes your name and times, and Account one that deletes everything. A bug report or a suggestion is kept too, without your name, until it has been dealt with; as it does not say whose it is, neither button deletes it.')];
  /** What to send when something looks wrong on a device: its graphics chip, screen and how the game is coping. Nothing leaves the page unless the player copies it or sends it with a bug report. */
  const device = () => { const mid = [...frames].sort((a, c) => a - c)[frames.length >> 1] ?? 0; return [`Straits Run ${__BUILD__.release} (${__BUILD__.commit})`, navigator.userAgent, `Graphics: ${chip}`, `Screen: ${innerWidth}x${innerHeight} at ${devicePixelRatio}, drawn ${canvas.width}x${canvas.height}`, `Quality: ${settings.quality}, given up ${pace.level}/${pace.load}, land ${landIs}`, `Frame: ${mid.toFixed(1)} ms, script ${script.toFixed(1)} ms, ${counts.calls} calls, ${counts.triangles} triangles`, `Processor cores: ${navigator.hardwareConcurrency}`].join('\n'); };
  const report = () => { const b = document.createElement('button'); b.className = 'tbj-button tbj-small'; b.textContent = 'Copy a report about this device'; b.onclick = () => { const text = device(); void navigator.clipboard.writeText(text).then(() => { b.textContent = 'Copied. Paste it to whoever is helping you'; }, () => { b.replaceWith(Object.assign(document.createElement('pre'), { textContent: text })); }); }; return b; };
  const canvas = $<HTMLCanvasElement>('view'); RICH.on = QUALITY[settings.quality].rich; if (RICH.on) softFog(); // before any material is made
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: QUALITY[settings.quality].antialias, powerPreference: matchMedia('(pointer: coarse)').matches ? 'default' : 'high-performance' });
  /** The graphics chip's name, and whether there is none and the processor is drawing everything. */ const chip = (() => { const g = renderer.getContext(), d = g.getExtension('WEBGL_debug_renderer_info'); return String(g.getParameter(d ? d.UNMASKED_RENDERER_WEBGL : g.RENDERER)); })(), bySoftware = /swiftshader|llvmpipe|software|basic render/i.test(chip); let landIs = '';
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene(), sky = new Sky(scene, renderer), { sun, fog } = sky; sun.shadow.camera.far = 420; sun.shadow.bias = -0.0003; sun.shadow.normalBias = 0.06; let finish: Finish | null = null; const pace = new Pace(), lens = new Lens(), rainfall = new Rainfall(), splash = new Splash(), splashed = new Set<number>(), spray = new Spray(), lightning = new Lightning(); scene.add(rainfall.mesh, spray.points, splash.points);
  const ground = new Ground(net.strips, island); scene.add(ground.mesh);

  const physics = new RAPIER.World({ x: 0, y: -9.81, z: 0 }); physics.timestep = STEP;
  const world = new RoadWorld(net, physics); world.wet = (x, z) => island.cover(x, z) === LAND.water; const streets = new StreetWorld(island, physics), furniture = new Furniture(island), scenery = new Scenery(net, island), paths = new Paths(island) /* park connectors */, signs = new Signs(net); scenery.blocked = (x, z) => city.covers(x, z) || covers(PLOT, x, z, 4); streets.walls = city; furniture.blocked = (x, z, margin) => covers(PLOT, x, z, margin); island.listeners.push(streets, city, furniture, paths, scenery, ground); const busFile = fetch('/map/buses.json').then(r => r.ok ? r.json() as Promise<BusFile> : null).catch(() => null); const cameras = readCameras(await fetch('/map/cameras.json').then(r => r.ok ? r.json() : []).catch(() => []), net.shift), /* those after these are of the race being driven */ mapped = cameras.length, watch = new Watch(cameras), posts = new CameraPosts(cameras, (x, z) => { const h = island.all.at(x, z, 9).sort((a, b) => Math.abs(a.lateral) - Math.abs(b.lateral))[0]; return h ? h.y : island.squares.size ? island.ground.at(x, z) + GRASS : null; }); scene.add(posts.group); scene.add(streets.group, furniture.group, paths.group, city.group, world.group, scenery.group, signs.group);
  const depot = new Depot(physics, RAPIER, GROUP.floor, GROUP.wall, island.ground); scene.add(depot.group); void depot.load().catch(e => console.warn('The garage stays unseen', e));
  const gantries = [...placeGantries(net), ...addedGantries(net)], erp = new ErpGantries(gantries), toll = new Toll(gantries); scene.add(erp.group); /* whatever stands by the road is solid near the car */ const solids = new Solids(RAPIER, physics); solids.set(gantries, gantryPosts(gantries)); for (const o of [scenery, furniture, signs, posts]) o.solids = solids;
  const knockables = new Knockables(); knockables.solids = solids; for (const o of [scenery, furniture, signs]) o.knockables = knockables;
  const car = new Car(physics, TUNER), aldis = new CarModel(TUNER, undefined, playerPlate(settings.plate)); let model = aldis; /* the car being driven, if it has a Blender body; otherwise the Aldis, for its lights and dashboard */ car.puddle = (x, z) => car.grass || inYard || inDepot() ? 0 : puddle(x, z, car.wet); let wading = 0;
  /** What the player drives. body: how it is drawn when it has no model of its own (one built in Blender): as traffic is. */
  let ride: Ride = rideOf(''), body: Vehicle | null = null;
  // The body has no floor, so its tops must cast the shadow as well; otherwise the sun shines through onto the road below.
  const shaded = (m: CarModel) => m.group.traverse(o => { if (o instanceof THREE.Mesh && o.castShadow) for (const k of [o.material].flat()) k.shadowSide = THREE.DoubleSide; }); shaded(aldis);
  // The plates: a service's cars read their service's plate (made up for each car); the cars the player drives read the player's own.
  const playerPlates = new Set<CarModel>([aldis]);
  /** The player's plate: read as it is saved, or with text, saved as it is typed and put on the cars the player drives. */
  const plateSetting = (text?: string): string => { if (text === undefined) return settings.plate ?? ''; settings.plate = tidyPlate(text); saveSettings(settings); for (const m of playerPlates) m.setNumber(playerPlate(settings.plate)); fleet.setPlayerPlate(playerPlate(settings.plate)); return settings.plate; };
  // Damage: each knock dents the body where it landed, and a badly hit end loses its lamps. Repair puts the car back as new.
  void loadShell().then(s => aldis.wear(s)).catch(e => console.warn('The Aldis keeps its plain body', e)); // the same car, built in Blender, with a bonnet and a boot that open
  /** The other cars with a Blender body, by design: fetched when first chosen, and drawn as traffic is until then. */
  const built = new Map<string, CarModel | null>(), ownOf = (r: Ride): CarModel | null => {
    const d = r.design; if (!d) return aldis; if (!SHELLS[d.id]) return null; if (built.has(d.id)) return built.get(d.id)!; built.set(d.id, null);
    void Promise.all([loadShell(d.id), loadSign().catch(() => null)]).then(([s, sign]) => { const m = new CarModel(specOf(r), undefined, builtPlate(d, settings.plate)); if (!serviceOf(d)) playerPlates.add(m); m.wear(s, SHELLS[d.id]); if (sign) m.fitSign(sign); /* shown while it is a taxi */ shaded(m); m.group.visible = false; m.night(dusk); scene.add(m.group); built.set(d.id, m); if (ride.design === d && !car.damage.total) takeRide(ride); }).catch(e => { built.delete(d.id); console.warn(`${r.name} is drawn as traffic is`, e); });
    return null; };
  let dusk = 0;
  const debris = new Debris(physics); scene.add(debris.group);
  /** A bumper comes away: it carries on roughly as fast as the car was going, thrown up a little and tumbling. */
  const fling = (look: THREE.Object3D, size: { x: number; y: number; z: number }, at: THREE.Vector3, q: THREE.Quaternion, v: { x: number; z: number }, out: THREE.Vector3) => debris.add(look, size, at, q, { x: v.x * 0.8 + out.x * 2.5, y: 1.6 + Math.random(), z: v.z * 0.8 + out.z * 2.5 }, { x: (Math.random() - 0.5) * 7, y: (Math.random() - 0.5) * 5, z: (Math.random() - 0.5) * 7 });
  const lose = (k: 0 | 1) => { const b = model.shed(k); if (!b) return; const p = car.body.translation(), r = car.body.rotation(), q = new THREE.Quaternion(r.x, r.y, r.z, r.w), out = new THREE.Vector3(0, 0, k ? 1 : -1).applyQuaternion(q); fling(b.look, b.size, b.middle.applyQuaternion(q).add(new THREE.Vector3(p.x, p.y, p.z)).addScaledVector(out, 0.15), q, car.body.linvel(), out); };
  /** The bonnet or boot lid: a hard knock springs it open, the next tears it off. */
  const loseLid = (k: 0 | 1, dv: number) => { const b = model.knockLid(k, dv); if (!b) return; const p = car.body.translation(), r = car.body.rotation(), q = new THREE.Quaternion(r.x, r.y, r.z, r.w), up = new THREE.Vector3(0, 0.6, k ? 0.4 : -0.4).applyQuaternion(q); fling(b.look, b.size, b.middle.applyQuaternion(q).add(new THREE.Vector3(p.x, p.y, p.z)).addScaledVector(up, 0.4), q, car.body.linvel(), up); };
  const loseMirror = (k: 0 | 1) => { const b = model.shedMirror(k); if (!b) return; const p = car.body.translation(), r = car.body.rotation(), q = new THREE.Quaternion(r.x, r.y, r.z, r.w), out = new THREE.Vector3(k ? 1 : -1, 0, 0).applyQuaternion(q); fling(b.look, b.size, b.middle.applyQuaternion(q).add(new THREE.Vector3(p.x, p.y, p.z)).addScaledVector(out, 0.15), q, car.body.linvel(), out); };
  car.damage.onImpact = i => { if (body) return; model.dent(i.point, i.dir, i.depth); if (Math.abs(i.dir.z) > 0.6) { const k = i.dir.z > 0 ? 0 : 1; if (tears(i.severity + HARMLESS, model.ends.crush[k])) lose(k); loseLid(k, i.severity + HARMLESS); } if (Math.abs(i.point.x) > 0.6) { const k = i.point.x > 0 ? 1 : 0; if ((Math.abs(i.dir.x) > 0.45 && i.severity > 1.8) || i.severity > 11) loseMirror(k); } car.reshape(model.ends.crush, model.ends.lean); model.smash(car.damage.front > 0.6, car.damage.rear > 0.6); };
  let lift = false; const lamps = new LampStrip(), lit = () => levels(car.damage, fitted(ride.power, !!ride.design && twoWheeled(ride.design.group)), car.engine.stalled); lamps.check();
  /** The same lamps on the dashboard in the driver's view. on: false in the dark half of the blink. A lamp there has the colour it is given in the world package, so that is set first. */
  const cluster = (on: boolean) => { const l = lit(); for (const k of LAMPS) LAMP_RED[k] = (l[k] ?? 0) > 1; model.interior.lamps(Object.fromEntries(LAMPS.map(k => [k, l[k] === 3 ? on : !!l[k]])) as Record<Lamp, boolean>, true); };
  /** Totalled: every corner is gone, the wheels are off, and nothing drives the car until it is repaired (game/totalled.ts). */
  let gone = false; const loose = new LooseWheels(physics), hidden: THREE.Object3D[] = []; scene.add(loose.group);
  const breakUp = () => {
    gone = dented = true; car.engine.clear(); if (ride.power !== 'none') sound?.engineNote(false); const p = car.body.translation(), q = car.body.rotation();
    loose.fly(body ? wheelsIn(build(body.model.body, true).trim, car.spec.cgHeight) : wheelsOn(model, car.spec.wheelRadius), p, new THREE.Quaternion(q.x, q.y, q.z, q.w), car.body.linvel());
    /* With no wheels, a motorcycle or a bicycle falls over. */ if (ride.design && twoWheeled(ride.design.group)) { const f = rotate(q, { x: 0, y: 0, z: -1 }), w = car.body.angvel(), k = Math.random() < 0.5 ? -5 : 5; car.body.setAngvel({ x: w.x + f.x * k, y: w.y, z: w.z + f.z * k }, true); }
    if (body) { teach(fleet.group); (body.dents ??= fresh()).rearLean = NO_WHEELS; } else for (const w of model.wheels) { w.visible = false; hidden.push(w); }
  };
  const repair = () => { gone = false; loose.clear(); for (const w of hidden.splice(0)) w.visible = true; lampsAt = null; debris.clear(); car.damage.clear(); car.engine.clear(); if (body) body.dents = undefined; model.repair(); smoke.clear(); sparks.clear(); car.reshape([0, 0], [0, 0]); dented = true; knockables.reset(); lamps.check(); };
  /* What this game adds to the drive: the start of the engine, the light the brakes leave, the boost, the unit on the dashboard, and when to put the car back. */ const ignition = new Ignition(), brakeTrail = new BrakeTrail(), boostLook = new BoostLook(), boostRing = new BoostRing(), wreck = new Wreck(), obu = new Obu(), obuScreen = new ObuScreen(obu, () => canvas.focus()); let lampsAt: { x: number; y: number; z: number }[] | null = null, driveTime = 0, extra: ExtraSound | null = null;
  const doors = new DoorMirrors(); let wasV = { x: 0, z: 0 }, pulls = [0, 0], springs = 0; const mirror = new RearMirror(), mirrorBox = $('mirror');
  const chase = new ChaseCamera(), map = new Minimap($<HTMLCanvasElement>('map'), net, island); chase.guard = (from, to) => { clearGarageCamera(from, to, depot.open); }; island.listeners.push(map); const skids = new Skids(), smoke = new Smoke(), sparks = new Sparks(), bay = new THREE.Vector3(), spot = new THREE.Vector3(); let honking = false; scene.add(model.group, skids.mesh, smoke.points, sparks.lines, brakeTrail.mesh, ...boostLook.meshes); let backing = 0;

  const traffic = new Traffic(net.index, physics), fleet = new Fleet(MOST_CARS + MOST_TOWN + 230 /* parked cars, other players and the traffic they run */); scene.add(fleet.group); fleet.setPlayerPlate(playerPlate(settings.plate)); teach(fleet.group); void fleet.wearAll(); /* the traffic, taxis and other players in the bodies made in Blender, as each arrives */ const town = new Town(island.all, physics, (g, a) => lightAt(furniture.clock, g, a)); const parked = new ParkedCars(island.all, island.ground, physics); island.listeners.push(town, parked); { const f = await busFile; if (f) traffic.buses = town.buses = new Buses(f, net.strips); }
  /** Everyone else on the road: the expressways' traffic and the streets'. */ const everyone = () => town.cars.length ? [...traffic.cars, ...town.cars] : traffic.cars; let trafficAt = 0;
  /** Whether the player's boost is running this step: a boosted hit shoves traffic off its path. */
  let boosting = false;
  const player = () => { const p = car.body.translation(), v = car.body.linvel(); return { x: p.x, y: p.y, z: p.z, vx: v.x, vz: v.z, length: car.spec.body.length, width: car.spec.body.width, boost: boosting, mass: car.spec.mass }; };
  const startAt = (id: string) => { const [road, s] = placeOf(id).at; return find(net, road, s) ?? { strip: net.strips[0], s: 100 }; };
  /** Loads the map round a start in the city and puts it on its street; an expressway start stays as it is. */
  const inTown = async (id: string): Promise<{ strip: Strip; s: number; depot?: boolean }> => { const on = placeOf(id).street; if (!on) return startAt(id); await island.arrive(on.x, on.z, 700); const h = island.all.at(on.x, on.z, 40).filter(q => q.strip.street?.name === on.name).sort((a, b) => Math.abs(a.lateral) - Math.abs(b.lateral))[0]; return h ? { strip: h.strip, s: h.s, depot: on === DEPOT } : startAt(id); };
  let spawn = params.has('road') ? find(net, params.get('road')!, Number(params.get('s') ?? 5600) || 0) ?? startAt('') : startAt(settings.start);
  const now = { p: new THREE.Vector3(), q: new THREE.Quaternion() }, old = { p: new THREE.Vector3(), q: new THREE.Quaternion() };
  const yawNow = () => { const f = rotate(car.body.rotation(), { x: 0, y: 0, z: -1 }); return Math.atan2(-f.x, -f.z); };

/** Nitro and a boost item push the car forward a little each physics step, up to 260 km/h. */
function boostPush(f: number): void {
  const v = car.body.linvel(), yaw = yawNow(), kmh = Math.hypot(v.x, v.z) * 3.6;
  if (kmh > 260) return;
  const a = (f - 1) * 9;
  car.body.setLinvel({ x: v.x - Math.sin(yaw) * a * STEP, y: v.y, z: v.z - Math.cos(yaw) * a * STEP }, true);
}

/** Scores the drive once a frame: top speed, drift combos, slipstream, near misses, and crashes that end a combo. */
function gamifyStep(t: number, dt: number): void {
  if (!playing || paused || photo.on || inYard || (race && !race.started)) return;
  gamify = tick(gamify, played.now);
  const tel = car.telemetry, kmh = tel.speed * 3.6;
  gamify = scoreEvent(gamify, { kind: 'max-speed', kmh });
  const skid = Math.max(...tel.skid);
  if (skid > 0.35 && tel.speed > 8) { lastSkidAt = t; gamify = scoreEvent(gamify, { kind: 'drift', points: skid * dt * 60 }); }
  else if (gamify.score.combo > 0 && t - lastSkidAt > 1200) gamify = endDrift(gamify, 'clean');
  const dmg = car.damage.total;
  if (dmg > lastDamage + 0.02) gamify = endDrift(gamify, 'crash');
  lastDamage = dmg;
  const p = car.body.translation(), yaw = yawNow(), fx = -Math.sin(yaw), fz = -Math.cos(yaw), sx = -fz, sz = fx;
  let inSlip = false;
  for (const c of everyone()) {
    const dx = c.x - p.x, dz = c.z - p.z, along = dx * fx + dz * fz, lat = dx * sx + dz * sz;
    if (along > 4 && along < 14 && Math.abs(lat) < 2.2 && tel.speed > 8) inSlip = true;
    if (Math.abs(along) < 3 && Math.abs(lat) > 2.4 && Math.abs(lat) < 4 && t - (missedAt.get(c) ?? -1e9) > 3000) {
      missedAt.set(c, t);
      gamify = scoreEvent(gamify, { kind: 'near-miss' });
    }
  }
  if (inSlip) gamify = scoreEvent(gamify, { kind: 'slipstream', seconds: dt });
}

// Hold-to-boost: B on the keyboard, and the bottle button on touch screens (shown only in touch mode).
let boostKey = false, boostTouch = false; const boostFingers = new Set<number>();
const boostButton = $('nitro-touch'); tapsWhileHolding($('play'));
boostButton.addEventListener('pointerdown', e => { e.preventDefault(); boostFingers.add(e.pointerId); try { boostButton.setPointerCapture(e.pointerId); } catch { /* old browser */ } boostTouch = true; boostButton.classList.add('held'); });
const releaseBoost = (e: PointerEvent) => { if (!boostFingers.delete(e.pointerId)) return; boostTouch = boostFingers.size > 0; boostButton.classList.toggle('held', boostTouch); };
for (const n of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) boostButton.addEventListener(n, releaseBoost);
boostButton.addEventListener('contextmenu', e => e.preventDefault());
addEventListener('blur', () => { boostKey = false; boostTouch = false; boostFingers.clear(); boostButton.classList.remove('held'); });

// Keys: hold B to boost, E open a loot box. Ignored while typing or paused.
addEventListener('keydown', e => {
  if (e.repeat || !playing || paused) return;
  if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement || e.target instanceof HTMLTextAreaElement) return;
  if (e.code === 'KeyB') boostKey = true;
  else if (e.code === 'KeyE') gamify = openBox(gamify, played.now);
  else return;
  e.preventDefault();
});
addEventListener('keyup', e => { if (e.code === 'KeyB') boostKey = false; });
  const read = () => { const p = car.body.translation(), q = car.body.rotation(); now.p.set(p.x, p.y, p.z); now.q.set(q.x, q.y, q.z, q.w); };
  let last: { strip: Strip; s: number; back?: boolean; /** In the garage beside it. */ depot?: boolean } = spawn, here: Hit | undefined;
  /** Told whenever the car is put somewhere: set further down. */ let moved = () => {}; /** Whether another player stands at a spot: set further down as well. */ let taken = (_x: number, _z: number) => false;
  /** The yard where those in a private room drive while they wait for its race; built when it is first needed. from: where they were parked before. left: out of the room or its race a moment ago, and the server has yet to say so. */
  let yard: Yard | null = null, inYard = false, from: typeof last | null = null, left = false;
  const putAt = (at: typeof last, lane = -1) => {
    if (gone) repair(); else knockables.reset(); if (inYard) { intoYard(); return; }
    /* Not on top of a rival. */ for (let k = 0; k < 6 && traffic.cars.some(c => { const g = frameAt(at.strip, at.s); return c.racer && Math.hypot(c.x - g.x, c.z - g.z) < 9; }) && lane < 0 && at.s > 20; k++) at = { ...at, s: at.s - 12 };
    const f = frameAt(at.strip, at.s), draw = QUALITY[settings.quality].draw; world.update(f.x, f.z, 0, 0, draw, 0); streets.update(f.x, f.z, Math.min(draw, STREETS), 0); physics.step();
    // On a two-way street: the lane next to the middle, on the left, facing the way the car was going.
    const st = at.strip.street, way = st && at.back ? -1 : 1, lat = spawnLat(at.strip, at.s, lane, at.back), px = f.x - f.tz * lat, pz = f.z + f.tx * lat; car.place(px, levelAt(at.strip, f, px, pz), pz, f.tx * way, f.tz * way); read(); old.p.copy(now.p); old.q.copy(now.q); chase.snap(); wreck.clear(); gamify = stopBoost(gamify); brakeTrail.clear(); boostLook.clear(); moved(); last = { strip: at.strip, s: at.s, back: at.back }; car.grass = false; clearNear(traffic, px, pz, 45); clearNear(town, px, pz, 45); skids.lift(); backing = 0; toll.reset();
    if (at.depot) { /* any place in the garage where no other player stands */ const L = car.spec.body.length, n = baysFor(L), first = Math.floor(Math.random() * n), all = Array.from({ length: n }, (_, k) => bayFor(PLOT, L, first + k)), b = all.find(q => !taken(q.x, q.z)) ?? all[0]; car.place(b.x, b.y, b.z, b.tx, b.tz); depot.ready(b.x, b.z); read(); old.p.copy(now.p); old.q.copy(now.q); chase.snap(); last.depot = true; clearNear(traffic, b.x, b.z, 45); clearNear(town, b.x, b.z, 45); }
  };
  /** To the player's own place in the yard, or the next one free. Where they last were on the road is kept. */
  const intoYard = () => {
    if (!yard) { yard = new Yard(physics, RAPIER, GROUP.floor, GROUP.wall); scene.add(yard.group); } physics.step();
    const mine = Math.max(0, lobby.mine?.in.indexOf(peers.me) ?? 0), all = Array.from({ length: ROOM_MOST }, (_, k) => yardPlace(mine + k)), p = all.find(q => !taken(q.x, q.z)) ?? all[0];
    car.place(p.x, p.y, p.z, p.tx, p.tz); read(); old.p.copy(now.p); old.q.copy(now.q); chase.snap(); wreck.clear(); gamify = stopBoost(gamify); brakeTrail.clear(); boostLook.clear(); moved(); here = undefined; car.grass = false; traffic.clear(p.x, p.z, 1e6); town.clear(p.x, p.z, 1e6); skids.lift(); backing = 0; toll.reset();
  };
  /** Puts the player in the yard while they wait in a private room, and back where they were parked once they are out of it. Called whenever either may have changed. Public rooms have no yard. */
  const minding = () => {
    const mine = lobby.mine; if (!mine) left = false; const wait = online && peers.state === 'on' && !!mine?.private && !race && !left && !tutoring();
    if (wait) { if (mine!.skies && sameSkies(mine!.skies)) { const is = [settings.time, settings.weather, settings.traffic]; if (mine!.skies.some((v, k) => v !== is[k])) { ownSkies ??= is as Skies; dress(mine!.skies); } } if (inYard || !playing || garage.isOpen) return; from ??= { ...last }; clearGps(); repair(); inYard = true; peers.ask({ t: 'yard', on: true }); putAt(last); apply(); if (!paused) canvas.focus(); }
    else if (from && !race && !tutoring()) void outOfYard();
  };
  /** The yard stays under them until the road they go back to has loaded. */ let leavingYard = false;
  const outOfYard = async () => {
    if (leavingYard) return; leavingYard = true; if (inYard) peers.ask({ t: 'yard', on: false }); fair(); let to = from!; const f = frameAt(to.strip, to.s); await island.arrive(f.x, f.z, 700); leavingYard = false;
    if (!from || race || tutoring()) return; if (lobby.mine?.private && !left && playing) { /* in another room by now */ if (inYard) peers.ask({ t: 'yard', on: true }); minding(); return; }
    if (to.strip.street) { const h = island.all.at(f.x, f.z, 40).find(q => q.strip.id === to.strip.id); if (h) to = { ...to, strip: h.strip, s: h.s }; } from = null; inYard = false; last = to; putAt(to); settle(); if (to.depot) here = undefined; clearNear(traffic, now.p.x, now.p.z, 60); clearNear(town, now.p.x, now.p.z, 60); apply();
  };
  const inDepot = () => covers(PLOT, now.p.x, now.p.z) && now.p.y > PLOT.y - 1 && now.p.y < PLOT.y + 4;

  /** A knock on the player's vehicle: sparks where it landed, the airbags if it was hard, and dents on a vehicle drawn as traffic is. */
  const struck = (i: Impact, was: { x: number; z: number }, is: { x: number; z: number }) => {
    const p = car.body.translation(), o = rotate(car.body.rotation(), i.point), hard = i.severity + HARMLESS; if (race?.started && race.finish === null) log.hit(); if (hard >= AIRBAG) tally.crashed(); if (hard > 1.6) sparks.burst({ x: p.x + o.x, y: p.y + o.y - 0.1, z: p.z + o.z }, { x: is.x * 0.7, y: 1.5, z: is.z * 0.7 }, Math.min(90, Math.round(hard * 8)), 2 + hard * 0.35, p.y - car.spec.cgHeight);
    if (hard >= AIRBAG && !(body && twoWheeled(ride.design!.group)) && model.interior.bags.fire()) sound?.airbag();
    if (body && !gone) { const d = (body.dents ??= fresh()), had = [d.frontOff, d.rearOff], v = car.body.linvel(); if (!twoWheeled(ride.design!.group) && knock(d, is.x - was.x, is.z - was.z, yawNow(), body.length, kindOf(ride.design!).mass)) { if (ride.design!.body.type === 'car') for (const [k, end] of [[0, -1], [1, 1]] as const) if ([d.frontOff, d.rearOff][k] && !had[k]) traffic.shed.push({ car: { ...body, vx: v.x, vz: v.z }, end }); car.reshape([d.front, d.rear], [d.frontLean, d.rearLean]); } }
  };
  /** The paint chosen for a vehicle, and putting it on. Taxis and race cars keep their own colour until one is chosen. */
  const coatOf = (r: Ride): Coat => settings.coats[r.id] ?? settings.coats[coatBefore(r)] ?? { colour: -1, finish: 0 }, wear = (c: Coat) => { model.paint(c.colour < 0 && ride.taxi ? ride.paint! : c.colour, c.finish); if (body) { body.paint = c.colour < 0 ? ride.paint : c.colour; body.finish = c.finish; } };
  /** The cabin each model has now: a hybrid and a petrol car of one model share the body, not the dashboard. */
  const cabins = new Map<CarModel, Cabin>([[aldis, 'car']]);
  /** Changes what the player drives. The new one starts as good as new; put it on the road with putAt() afterwards. */
  const takeRide = (r: Ride) => {
    ignition.change(r.power, playing, r.id === ride.id); ride = r; if (r.design) fleet.hurry(r.design); { const own = ownOf(r); body = own ? null : { ...standIn(r), own: true }; /* a car drawn as traffic is, with the player's plate */ const next = own ?? aldis; if (next !== model) { doors.rest(model.mirrors); model.group.visible = false; model = next; model.group.visible = true; } } wear(coatOf(r)); car.swap(specOf(r)); { const c = cabinOf(r); if (cabins.get(model) !== c) { cabins.set(model, c); if (model === aldis) model.interior.dress(c, car.spec); else model.interior.dress(c, car.spec, car.spec.cgHeight); } } model.taxi = !!r.taxi; model.bare(!!body); model.hybrid = r.power === 'hybrid'; repair(); const s = car.spec, sort = r.design?.group, b = r.design?.body, seat = model.interior.group.position;
    // The Aldis's dashboard serves every cab: raised to where that vehicle's driver sits, and moved up to the front in a lorry or a bus.
    const eye = !b ? 1.17 : b.type === 'lorry' ? b.cab.H * 0.7 : sort === 'bus' ? 1.95 : twoWheeled(sort!) ? 1.5 : Math.max(1.05, s.body.height * 0.815); seat.set(0, eye - 1.17 + (body ? TUNER.cgHeight - s.cgHeight : 0) /* a model of its own already counts from its own middle */, sort === 'lorry' || sort === 'bus' ? 0.95 - s.body.length / 2 : 0); if (!r.design) seat.set(0, 0, 0);
    chase.size = { length: s.body.length, height: r.design ? s.body.height : 1.45 }; chase.snap(); hud.fit(s.redline, s.motor); boostRing.fit(boostOf(r.power)); voice(); if (online) peers.drive(r.id, coatOf(r));
  };
  const voice = () => { if (!sound) return; const v = voiceOf(ride); if (v) sound.setVoice(v, ride.design?.id ?? 'aldis'); else sound.setEngine(car.spec.engine); sound.own = hornVoice(ride.design ? hornFor(kindOf(ride.design).id) : 'car', ride.design?.name ?? TUNER.name); };

  /** Near the closed end of an exit, going back means the main road; anywhere else it is this very spot. */
  const closing = () => !!here && here.strip.dead && here.strip.shut[1] && here.strip.s[here.strip.n - 1] - here.s < 160, back = () => race ? race.back : closing() ? wayBack(net, here!.strip, here!.s) : last;
  let dented = true;
  let sound: CarSound | null = null, hit = 0, scrape = false, grind = 0, redOn = true, joint = 0;
  let memeTraffic = memeOn(); const vyosMusic = new VyosMusic();
  let playing = false, paused = true, debug = params.has('debug');
  /** The tutorial mission's card, while it runs; null before one is made. */
  let tutor: TutorialCard | null = null;
  const tutoring = () => !!tutor?.active;
  /** The cinematic moments as the car drives in through the garage by the road's doors, and out again. */
  const cut = new Cutscene(), cutCard = new CutsceneCard(() => { if (cut.skip()) cutCard.hide(); }); let hallIn = false, hallX = 0, hallZ = 0;
  const sheet = $<HTMLDialogElement>('atlas'), atlas = new Atlas($<HTMLCanvasElement>('atlas-view'), net, island);
  map.pois = atlas.pois = [{ x: PLOT.x, z: PLOT.z, kind: 'garage' }];
  // GPS to a place picked on the big map: the fastest way there, turn by turn, and a new way if the car leaves it. The island's streets are 8 MB, so they load when the map is first opened.
  let gps: GpsGraph | null = null, gpsLoading: Promise<GpsGraph> | null = null, gpsRoute: GpsRoute | null = null, gpsCursor = 0, gpsDone = 0, gpsAsk = 0, gpsMsgUntil = 0, gpsTried = { t: 0, x: 0, z: 0 };
  const GPS_HINT = 'Pick a place on the map to get directions';
  const gpsReady = () => gpsLoading ??= loadGpsStreets().then(s => GpsGraph.load(net, s, island.ground)).then(g => gps = g).catch((e: Error) => { gpsLoading = null; throw e; });
  const gpsAnchor = (): GpsAnchor => { const p = car.body.translation(), yaw = yawNow(), on = here && Math.hypot(here.strip.x[here.i] - p.x, here.strip.z[here.i] - p.z) < 30 ? here : null; return on?.strip.street ? { streetId: Number(on.strip.id.slice('street '.length)), s: on.s, x: p.x, z: p.z, yaw } : on ? { strip: on.strip, s: on.s, x: p.x, z: p.z, yaw } : { x: p.x, z: p.z, yaw }; };
  const gpsSay = (text = race ? '' : gpsRoute ? `${distanceText(gpsRoute.length - gpsDone)}, ${timeText(gpsRoute.time * (1 - gpsDone / Math.max(1, gpsRoute.length)))} to ${gpsRoute.destinationName}` : GPS_HINT) => { $('gps-info').textContent = text; };
  const gpsToast = (text: string) => { $('gps-msg').textContent = text; $('gps-msg').hidden = false; gpsMsgUntil = performance.now() + 4000; };
  const setGps = (r: GpsRoute | null) => {
    gpsRoute = r; gpsCursor = gpsDone = 0; const path = new Path2D(); r?.points.forEach((p, i) => { if (i) path.lineTo(p.x, p.z); else path.moveTo(p.x, p.z); });
    map.gps = atlas.gps = r ? { path, x: r.destination.x, z: r.destination.z } : null; $('gps-clear').hidden = $('atlas-gps-clear').hidden = !r; if (!race) hud.guide(r && gpsCue(r, 0)); if (sheet.open) atlas.refresh();
  };
  const clearGps = () => { gpsAsk++; setGps(null); gpsSay(); (sheet.open ? $('atlas-view') : canvas).focus(); };
  const planGps = async (x: number, z: number, reach: number) => {
    if (race) { gpsSay('No GPS during a race: follow the race route'); return; }
    const ask = ++gpsAsk, home = Math.hypot(x - PLOT.x, z - PLOT.z) < Math.max(40, reach);
    try {
      if (!gps) gpsSay('Loading the streets\u2026'); const g = gps ?? await gpsReady(); if (ask !== gpsAsk || race) return;
      const r = g.route(gpsAnchor(), home ? PLOT : { x, z }, Math.max(260, reach)); if (home) r.destinationName = 'the garage'; setGps(r); gpsSay();
    } catch (e) { if (ask !== gpsAsk) return; const m = (e as Error).message; gpsSay(m === 'No road near there' ? 'No road there: pick a place nearer a road' : m === 'No route found' ? 'No way there by road' : m === 'No road near here to start' ? 'Drive to a road first' : 'The streets did not load: try again'); }
  };
  /** Each frame outside a race: the next turn, the arrival, and a new route once the car has left the old one. */
  const followGps = (x: number, z: number, t: number) => {
    if (!gpsRoute) return; const yaw = yawNow(); let at = gpsProgress(gpsRoute, x, z, gpsCursor, yaw); gpsCursor = at.index;
    if (at.dist < OFF_ROUTE && gpsRoute.length - at.d < 20) { const name = gpsRoute.destinationName; clearGps(); gpsToast(`You have arrived at ${name}`); return; }
    if (at.dist > OFF_ROUTE && gps && !paused && t - gpsTried.t > 2000 && Math.hypot(x - gpsTried.x, z - gpsTried.z) > 15) {
      gpsTried = { t, x, z }; try { const r = gps.route(gpsAnchor(), gpsRoute.destination); r.destinationName = gpsRoute.destinationName; setGps(r); at = gpsProgress(r, x, z, 0, yaw); } catch { /* no road near: keep the old line */ }
    }
    gpsDone = at.d; const c = gpsCue(gpsRoute, at.d); hud.guide(at.dist > OFF_ROUTE ? { turn: 0, title: 'Drive to the marked route', text: `${distanceText(gpsRoute.length - at.d)} to go`, left: at.dist, soon: false } : gpsFacing(gpsRoute, at.index, yaw) < -0.5 ? { turn: 1, title: 'Turn round when you can', text: 'You are facing away from the route', left: c.left, soon: true } : { ...c, text: [c.text, `${distanceText(gpsRoute.length - at.d)} to go`].filter(Boolean).join(' \u00b7 ') });
  };
  const open = (d: HTMLDialogElement) => { if (!playing) return false; if (d.open) { d.close(); return false; } if (document.querySelector('dialog[open]')) return false; paused = true; input.clear(); d.showModal(); return true; };
  const pause = () => { if (playing) shell.pause(); }, showMap = () => { if (!open(sheet)) return; const f = rotate(car.body.rotation(), { x: 0, y: 0, z: -1 }); atlas.show(now.p.x, now.p.z, Math.atan2(-f.x, -f.z)); gpsSay(); $('atlas-view').focus(); if (!race) void gpsReady().catch(() => {}); };
  // Spots to check: pins on both maps, a list beside the big one, and a note on the display when driving past one.
  const spots = placeChecks(net, Object.keys(CHECK_FILES).sort().flatMap(k => CHECK_FILES[k].CHECKS)), checkList = $('check-list'), checkPanel = $('checks'), checkButton = $<HTMLButtonElement>('atlas-checks');
  const markPick = (p: Spot | null) => { for (const li of checkList.children) li.classList.toggle('on', li.getAttribute('data-id') === p?.id); if (p) checkList.querySelector(`[data-id="${p.id}"]`)?.scrollIntoView({ block: 'nearest' }); };
  const stuckInYard = () => { if (inYard) social.line('', 'You are waiting in a room. Leave the room to drive on the roads.', 'note'); return inYard; };
  const goTo = (p: Spot) => { if (race) leave(); sheet.close(); if (stuckInYard()) return; putAt({ strip: p.strip, s: Math.max(0, p.s - 150) }); };
  checkList.replaceChildren(...spots.map(p => { const li = document.createElement('li'), go = document.createElement('button'); li.dataset.id = p.id; go.textContent = 'Drive there'; go.onclick = e => { e.stopPropagation(); goTo(p); };
    li.append(Object.assign(document.createElement('b'), { textContent: String(p.n) }), Object.assign(document.createElement('span'), { textContent: p.look }), Object.assign(document.createElement('small'), { textContent: `${p.at[0]} at ${(p.at[1] / 1000).toFixed(1)} km` }), go);
    li.onclick = () => { atlas.pick(p, true); markPick(p); }; return li; }));
  const showChecks = (on: boolean) => { checkPanel.hidden = !on; checkButton.setAttribute('aria-expanded', String(on)); };
  const useChecks = () => { const on = settings.checks && spots.length > 0; atlas.checks = map.checks = on ? spots : []; checkButton.hidden = !on; checkButton.textContent = `To check (${spots.length})`; if (!on) showChecks(false); };
  checkButton.onclick = () => showChecks(!!checkPanel.hidden); atlas.onPick = p => { if (p) { showChecks(true); void planGps(p.x, p.z, 0); } markPick(p); }; useChecks();
  sheet.addEventListener('keydown', e => { if (shell.codes('map').includes(e.code) && !e.repeat) { e.preventDefault(); e.stopPropagation(); sheet.close(); } });
  atlas.onMapClick = (x, z, reach) => { void planGps(x, z, reach); }; $('map-open').onclick = showMap; $('gps-clear').onclick = $('atlas-gps-clear').onclick = clearGps;
  sheet.addEventListener('keydown', e => { if ((e.key === 'Delete' || e.key === 'Backspace') && gpsRoute) { e.preventDefault(); clearGps(); } });
  $('atlas-close').onclick = () => sheet.close(); $('atlas-in').onclick = () => atlas.zoomBy(1.6); $('atlas-out').onclick = () => atlas.zoomBy(1 / 1.6); $('atlas-me').onclick = () => atlas.centreOnMe(); $('atlas-all').onclick = () => atlas.whole();
  sheet.addEventListener('close', () => { if (playing) { paused = false; canvas.focus(); } }); // controls were cleared on opening; clearing again would drop a key pressed just now
  const input = new Input($('app'), { codes: a => shell.codes(a), reset: () => { if (playing && !paused) putAt(back()); }, pause, debug: () => { debug = !debug; $('debug').hidden = !debug; }, mute: () => shell.set({ muted: !shell.settings.muted }), map: showMap, camera: () => chase.next(), signal: side => { blinker = blinker === side ? 0 : side; turned = false; blinkFrom = performance.now(); }, photo: () => { if (playing && !photo.on && !paused) { paused = true; input.clear(); photo.start(car.spec.body.length, yawNow()); } }, chat: () => { if (playing && !paused) social.open(); }, who: () => { if (playing && !paused) social.list(); }, swap: () => { if (!$('swap').hidden) { atRoad = true; playing = false; paused = true; input.clear(); $('swap').hidden = true; $('play').hidden = true; startSound(); openGarage(); } }, hazard: () => { hazard = !hazard; blinkFrom = performance.now(); $('hazard').setAttribute('aria-pressed', String(hazard)); } });
  // Indicators switch themselves off once the wheel comes back, as in a real car.
  let hazard = false, blinker: -1 | 0 | 1 = 0, turned = false, blinkFrom = 0, relay = false; const hud = new Hud(); hud.fit(car.spec.redline); boostRing.fit(boostOf(ride.power)); $('hazard').onclick = () => { input.press.hazard(); canvas.focus(); }; $('sig-left').onclick = () => input.press.signal(-1); $('sig-right').onclick = () => input.press.signal(1); $('camera').onclick = () => { chase.next(); canvas.focus(); };
  $('debug').hidden = !debug;

  // Races. The clock and the order run inside the physics steps, so pausing pauses them too.
  let atRoad = false; $('swap').onclick = () => input.press.swap(); let race: Race | null = null, guide: Guidance | null = null, chimed = 0, gates: THREE.Group[] = []; /** What this race's card will tell, and the speed camera about to take its picture. */ let log = new RaceLog(), snap: { post: { x: number; z: number }; limit: number; road: string } | null = null, shoot: (() => void) | null = null; const raceHud = new RaceHud(), chasers = new Behind(), pick = $<HTMLDialogElement>('pick'), result = $<HTMLDialogElement>('result');
  const trace = (r: Route) => { const p = new Path2D(); for (let d = 0; d <= r.length; d += 25) { const o = spotAt(r, d), f = frameAt(o.strip, o.s); if (d) p.lineTo(f.x, f.z); else p.moveTo(f.x, f.z); } return p; };
  /** What to race in, and what to go back to afterwards. */ let lobby: Lobby; const mount = new Mount(settings.racer || settings.ride, r => { settings.racer = r.id; saveSettings(settings); lobby.vehicleChanged(r.id); }); let parkedRide: Ride | null = null; /** Set further down. */ let roomRide: (back?: boolean) => boolean = () => false;
  const leave = (again = false) => { if (race?.versus && race.finish === null) { left = !!lobby.mine; peers.ask({ t: 'exit' }); } /* the others need not wait */ race = null; cameras.length = mapped; guide?.dispose(); guide = null; hud.guide(null); traffic.retire(); gates.forEach(scrap); gates = []; map.route = atlas.route = null; raceHud.show(false); if (!again) fair(); if (parkedRide && !again) { parkedRide = roomRide(true) ? parkedRide : null; putAt(last); } if (!again) minding(); apply(); };
  /** The run the server opened for this race, if the player has a name there. */
  let run: Promise<string | null> | null = null, closed = false, raced: Mark | null = null;
  const post = (time: number) => { const e = $('result-online'), r = run, mine = race, sky = raced ?? skyOf(settings.weather); run = null; if (!r) { e.textContent = myName() ? '' : 'Choose a name under Leaderboards to post your times.'; return; } e.textContent = 'Posting your time…';
    void r.then(id => { if (!id) throw new Error('no run'); return postTime(id, time * 1000, ride.id, classOf(ride), sky); }).then(o => { if (race === mine) e.textContent = o.best ? `Your best yet. Place ${o.place} on the leaderboard.` : `Your best time still stands, in place ${o.place}.`; }).catch(() => { if (race === mine) e.textContent = closed ? 'The leaderboards are not open yet.' : 'This time could not be posted to the leaderboard.'; }); };
  /** Set further down: the player's own time and weather back after a versus race. */ let ownSkies: Skies | null = null, fair = () => {};
  const enter = (c: Course, versus: Versus | null = null) => {
    tutor?.cancel();
    if (!versus) fair();
    clearGps(); leave(true); { const r = raceRide(mount.ride, versus?.lock), mine = parkedRide ?? ride; if (r.id !== ride.id) takeRide(r); parkedRide = r.id === mine.id ? null : mine; } repair(); const r = new Race(net, c, traffic, versus, paceFor(topSpeed(car.spec))), a = spotAt(r.route, Math.max(5, versus?.foes.length ?? 0) * 11 + 8), b = spotAt(r.route, r.route.length); race = r; if (inYard) { inYard = false; peers.ask({ t: 'yard', on: false }); } putAt(r.grid, r.grid.lane); apply(fills(versus, paused)); clearNear(traffic, now.p.x, now.p.z, 140); clearNear(town, now.p.x, now.p.z, 140);
    if (versus) race.me = shownName(); raced = null; cameras.length = mapped; cameras.push(...raceCameras(r.route, cameras, (x, z) => net.index.at(x, z, 0.2).length > 0)); for (const s of log.shots) URL.revokeObjectURL(s.url); log = new RaceLog(gamify.score.score); snap = null; run = myName() ? startRun(c.id).catch((e: Error) => { closed = e.message.includes('not open'); return null; }) : null; gates = [gate(a.strip, a.s, 'START'), gate(b.strip, b.s, 'FINISH')]; scene.add(...gates); map.route = atlas.route = trace(r.route); raceHud.show(true); chimed = 0;
    const ink = getComputedStyle(document.documentElement); scene.add((guide = new Guidance(net, r.route, ink.getPropertyValue('--cyan').trim() || '#00e5ff', ink.getPropertyValue('--magenta').trim() || '#ff2bd6', f => new WallBlocks(physics, RAPIER, f))).group);
    for (const d of [pick, result]) if (d.open) d.close(); if (!playing) begin(); input.clear();
  };
  const routes = new Map<string, Route>(), routeOf = (c: Course) => { let r = routes.get(c.id); if (!r) routes.set(c.id, (r = plan(net, c.from, c.to))); return r; }, drawn = { roads: roadsPath(net.strips), island: islandBox(net.strips), of: (c: Course) => routeLayout(routeOf(c)) };
  const choose = () => { if (race?.finish != null) leave(); /* the finished race ends here, so the results do not come back over the list */ if (result.open) result.close(); listCourses(COURSES, c => routeOf(c).length, c => { enter(c); startSound(); }, drawn); paused = true; input.clear(); if (!settings.racer) mount.set(ride.id); pick.showModal(); };
  $('result-pick').onclick = choose; $('pick-close').onclick = () => pick.close(); $('result-again').onclick = () => { if (race?.versus) { result.close(); lobby.open(); } else if (race) enter(race.course); };
  $('result-drive').onclick = () => result.close(); result.addEventListener('close', () => { if (race?.finish != null && !pick.open) leave(); });
  for (const d of [pick, result]) d.addEventListener('close', () => { if (playing) { paused = false; canvas.focus(); } else if (!result.open && !pick.open) shell.menu(); });

  /** The picture quality chosen, less what this device can't manage. */
  const look = () => { const q = QUALITY[settings.quality]; return pace.load ? { ...q, draw: Math.round(q.draw * pace.work.draw) } : q; };
  const apply = (first = paused) => {
    const q = look(); renderer.setPixelRatio(sharpness(settings.quality, devicePixelRatio, innerWidth, innerHeight) * pace.now.scale); tooSlow = pace.level + pace.load > 0; slowChip = bySoftware; ground.plain = settings.quality === 'low'; renderer.shadowMap.enabled = sun.castShadow = q.shadows > 0;
    if (q.shadows && sun.shadow.mapSize.x !== q.shadows) { sun.shadow.map?.dispose(); sun.shadow.map = null; sun.shadow.mapSize.set(q.shadows, q.shadows); }
    // Going down from High takes the finishing passes off at once; the surfaces themselves change on the next load.
    if (q.rich && RICH.on && pace.now.finish) finish ??= new Finish(lens); else { finish?.free(); finish = null; }
    const rain = WEATHER[settings.weather]; fog.near = q.draw * 0.3 * (1 - rain.murk); fog.far = q.draw * 0.98 * (1 - rain.murk * 0.85); fleet.close = q.close; traffic.draw = town.draw = parked.draw = q.draw; /* wrecks and stopped traffic stay as far as the game draws */ input.sensitivity = settings.steer; resize();
    const density = thick(); traffic.pace = density.pace; traffic.space = density.space; traffic.tide(density.tide); traffic.wet = town.wet = Math.max(rain.wet, rain.snow); /* the car's own is set as it goes in and out of tunnels */ town.pace = density.pace;
    traffic.target = Math.min(MOST_CARS, tutoring() || inYard ? 0 : Math.round(around(density, race).cars * (settings.quality === 'low' ? 0.6 : 1) * pace.work.busy)); crowdedness = traffic.target; share(); traffic.populate(player(), first); if (island.squares.size) town.populate(player(), first); parked.most = pace.load ? 25 : settings.quality === 'low' ? 50 : settings.quality === 'medium' ? 100 : 150; parked.reach = settings.quality === 'low' ? 130 : 210; parked.populate(player());
  };
  /** Streets get their traffic when the player is on them, and the expressways then need less; the other way round on an expressway. Traffic density comes from the time of day; a lesson has none. */
  /* a versus race has all that a player driving alone would meet, or what its host asked for; a race against the game keeps its roads clearer */ const thick = () => trafficOf(settings.time, race?.versus && isBusy(settings.traffic) ? settings.traffic : 'normal'); let crowdedness = 0; const share = () => { const st = here?.strip.street ?? (inDepot() ? 1 : null), density = thick(); town.target = tutoring() || inYard ? 0 : Math.round(Math.min(MOST_TOWN, density.town) * (st ? 1 : 0.4) * around(density, race).town * (settings.quality === 'low' ? 0.6 : 1) * pace.work.busy); traffic.target = st && (!race || race.versus) ? Math.round(crowdedness * 0.6) : crowdedness; };
  const light = { now: 1 }, setTime = (t: Time) => { const w = WEATHER[settings.weather]; sky.set(t, w); LIGHT.wet.value = w.wet; SNOW.value = w.snow; const n = Math.max(sky.look.night, w.rain >= 0.5 || w.snow ? 0.3 * w.gloom : 0); /* lights go on in heavy rain and in snow */ scenery.night(n); depot.night(n); menuTrees.night(n); cruise.traffic.night = n > 0.5; signs.night(n); dusk = n; for (const m of [aldis, ...built.values()]) m?.night(n); fleet.night(n); erp.time(CLOCK[t]); traffic.night = town.night = n > 0.5; };
  const resize = () => { const w = innerWidth, h = innerHeight; renderer.setPixelRatio(sharpness(settings.quality, devicePixelRatio, w, h) * pace.now.scale); renderer.setSize(w, h, false); chase.camera.aspect = w / h; chase.camera.updateProjectionMatrix(); };
  addEventListener('resize', resize);
  const touch = (on: boolean) => document.documentElement.classList.toggle('touch', on);
  touch(matchMedia('(pointer: coarse)').matches); addEventListener('pointerdown', e => { if (e.pointerType === 'touch') touch(true); }); addEventListener('keydown', () => touch(false));
  const asked = params.get('time') as Time; if (TIMES.includes(asked)) settings.time = asked;
  const frontTime = $<HTMLSelectElement>('front-time'); frontTime.value = settings.time;
  const pickTime = (t: Time) => { settings.time = frontTime.value = t; saveSettings(settings); setTime(t); apply(); }; frontTime.onchange = () => pickTime(frontTime.value as Time);
  const SKIES = ALL_SKIES.map(w => [w, WEATHER[w].label] as [Weather, string]), frontSky = $<HTMLSelectElement>('front-weather');
  const askedSky = asWeather(params.get('weather')); if (askedSky) settings.weather = askedSky;
  frontSky.append(...SKIES.map(([v, name]) => new Option(name, v))); frontSky.value = settings.weather;
  const pickSky = (w: Weather) => { settings.weather = frontSky.value = w; saveSettings(settings); setTime(settings.time); apply(); }; frontSky.onchange = () => pickSky(frontSky.value as Weather);
  // Full screen: asked for on a tap that starts or resumes driving, because browsers only allow it then. Leaving it (the back
  // gesture, or Esc) pauses the game, and it comes back with Resume. Phones turn sideways where the browser allows it.
  const page = document.documentElement, canFull = typeof page.requestFullscreen === 'function'; let ours = !!document.fullscreenElement; /* the first tap may have gone full screen already: see index.html */
  const goFull = () => { if (!settings.full || !canFull || document.fullscreenElement) return; ours = true;
    page.requestFullscreen({ navigationUI: 'hide' }).then(() => (screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> }).lock?.('landscape')).catch(() => {}); };
  document.addEventListener('fullscreenchange', () => { if (document.fullscreenElement) ours = true; else if (ours) { ours = false; if (playing && !paused) pause(); } });
  /* Tilt steering. iPhones, and Chrome from version 152, may ask for permission, and only inside a tap. So every tap asks until there is an answer: the first may come before the
     game has loaded, or be used up by something else, and an iPhone asks again each time the page is opened. */
  const wantsTilt = () => settings.tilt && page.classList.contains('touch'); let tiltSince = Infinity, tiltTold = false;
  const useTilt = async () => { if (!wantsTilt()) return input.tilt.stop(); await input.tilt.start(); if (!wantsTilt()) input.tilt.stop(); };
  addEventListener('click', () => { if (wantsTilt() && !input.tilt.heard && !input.tilt.refused) void useTilt(); }, true);
  /** Each frame: the thumb pad makes way once the phone really says how it is held, and not before; if nothing has come 3 seconds into a drive, the player is told. */
  const followTilt = (t: number) => {
    page.classList.toggle('tilting', wantsTilt() && input.tilt.angle !== null); if (!playing || paused || !wantsTilt() || input.tilt.heard) { tiltSince = Infinity; return; }
    tiltSince = Math.min(tiltSince, t); if (!tiltTold && t - tiltSince > 3000) { tiltTold = true; gpsToast('This phone is not sharing its tilt. Steer with the thumb pad. See Settings'); }
  };
  hooks.options = () => [
    { type: 'choice', label: 'Time of day', value: settings.time, choices: [['morning', 'Morning peak'], ['day', 'Daytime'], ['sunset', 'Evening peak'], ['night', 'Night']], set: v => pickTime(v as Time), note: 'Traffic follows the time: busy at morning and evening peaks, quiet at night.' },
    { type: 'switch', label: 'Auto throttle', value: settings.autoThrottle, set: on => { settings.autoThrottle = on; saveSettings(settings); }, note: 'The car accelerates by itself. You steer and brake.' },
    { type: 'choice', label: 'Weather', value: settings.weather, choices: SKIES, set: v => pickSky(v as Weather), note: 'Rain makes the road slippery, and puddles more so the faster you hit them. Snow is the most slippery of all.' },
    { type: 'switch', label: 'Full screen', value: settings.full && canFull, disabled: !canFull, set: on => { settings.full = on; settings.fullSet = true; saveSettings(settings); if (on) goFull(); else if (document.fullscreenElement) { ours = false; void document.exitFullscreen(); } }, note: canFull ? undefined : "This browser can't go full screen from a page. On an iPhone, tap Share, then Add to Home Screen, and start the game from there." },
    { type: 'choice', label: 'Frame rate', value: settings.rate, choices: [['auto', 'Automatic'], ['60', '60'], ['30', '30']], set: v => { settings.rate = v as Rate; saveSettings(settings); }, note: '30 uses much less battery. Automatic goes down to 30 when the battery is low.' },
    { type: 'switch', label: 'Rear-view mirror', value: settings.mirror, set: on => { settings.mirror = on; saveSettings(settings); } },
    { type: 'switch', label: 'Meme traffic', value: memeTraffic, set: on => { memeTraffic = on; setMemeOn(on); } },
    { type: 'switch', label: 'Show spots to check', value: settings.checks, set: on => { settings.checks = on; saveSettings(settings); useChecks(); } },
    { type: 'switch', label: 'Steer by tilting the phone', value: settings.tilt, disabled: !page.classList.contains('touch'), set: on => { settings.tilt = on; tiltTold = false; saveSettings(settings); void useTilt(); }, note: !page.classList.contains('touch') ? 'For phones and tablets.' : input.tilt.refused && !input.tilt.heard ? "The browser was told not to share how the phone is tilted, so the thumb pad stays on. Load the page again and choose Allow when it asks. On Android, also look at Motion sensors in the browser's site settings." : tiltTold && !input.tilt.heard ? 'This browser sends nothing about how the phone is tilted, so the thumb pad stays on. Look at Motion sensors in its site settings, or try Chrome or Safari.' : 'Turn the phone like a steering wheel.' },
    { type: 'range', label: 'Phone steering', min: 0.5, max: 1.5, step: 0.1, value: settings.steer, show: v => `${v.toFixed(1)}x`, set: v => { settings.steer = v; saveSettings(settings); apply(); } },
  ];
  shell.onChange((_, patch) => { if ('quality' in patch) { settings.quality = best(); pace.reset(); apply(); } sound?.setVolume(shell.level('sfx')); hintText(); });
  $('pause').onclick = pause; $('reset').onclick = () => { putAt(back()); canvas.focus(); };
  document.addEventListener('visibilitychange', () => { if (document.hidden && playing && !paused) pause(); });
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); paused = true; $('status').textContent = 'The graphics stopped. Reload the page to carry on.'; $('cover').hidden = false; });
  /* The browser often gives the graphics back after a moment. The pictures drawn on the chip are gone then: the sky's light and the mirrors are made again before anything shows. */ canvas.addEventListener('webglcontextrestored', () => { setTime(settings.time); mirror.again(); doors.rest(model.mirrors); $('cover').hidden = true; if (playing) { paused = false; pause(); } else paused = false; });

  // The menu's own road: a straight expressway made by the same code as the real ones, with its own traffic. Only one of the two roads shows at a time.
  const cruise = new Cruise(), menuWorld = new RoadWorld(cruise.net, cruise.world), menuTrees = new Scenery(cruise.net), menuGround = new Ground(cruise.net.strips); scene.add(menuWorld.group, menuTrees.group, menuGround.mesh);
  const realRoad = [streets.group, furniture.group, city.group, world.group, scenery.group, signs.group, erp.group, ground.mesh, skids.mesh, smoke.points, sparks.lines, posts.group], menuRoad = [menuWorld.group, menuTrees.group, menuGround.mesh], stand = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), cruise.yaw);
  if (!params.has('road')) spawn = await inTown(settings.start);
  { const f = frameAt(spawn.strip, spawn.s); await island.arrive(f.x, f.z, 700); shell.progress(0.85); } putAt(spawn); apply(); setTime(settings.time); landIs = ground.check(renderer);
  /** Puts the car down on its wheels before the menu shows it, as physics stands still there, and fills in the scenery around it. */
  const settle = () => { for (let i = 0; i < 180; i++) { car.update(STEP, { ...input.controls, steer: 0, throttle: 0, brake: 0, handbrake: true }); physics.step(); } read(); old.p.copy(now.p); old.q.copy(now.q); hit = 0; const q = QUALITY[settings.quality]; scenery.update(now.p.x, now.p.z, q.draw, q.scenery, 400); city.update(now.p.x, now.p.z, q.draw, 400); streets.update(now.p.x, now.p.z, Math.min(q.draw, STREETS), 400); }; settle();
  let under: Hit[] = [], ticks = 0;
  let acc = 0, before = performance.now(), hudAt = 0; const frames: number[] = [];
  const auto = params.has('auto'), pos = new THREE.Vector3(), rot = new THREE.Quaternion(), hint = $('hint'); let hintFor = 9;
  function hintText() { $('swap').querySelector('kbd')!.textContent = shell.keyName('swap'); const k = (a: KeyAction) => `<kbd>${shell.keyName(a).replace(/[&<>]/g, c => `&#${c.charCodeAt(0)};`)}</kbd>`; $('hint').innerHTML = `${k('gas')} ${k('left')} ${k('brake')} ${k('right')} or arrows to drive, hold <kbd>B</kbd> boost, ${k('hand')} handbrake, ${k('signal-left')} ${k('signal-right')} indicators, ${k('hazard')} hazard lights, ${k('horn')} horn and high beams, ${k('photo')} photo, ${k('camera')} camera, ${k('reset')} back to the road, ${k('map')} map, ${k('mute')} sound, <kbd>Esc</kbd> pause`; } hintText();

  // The garage: the vehicle standing in a room of its own, reached from the main menu. It keeps still; the player turns the view round it.
  const room = new Showroom(renderer), turnOf = new THREE.Euler(), seatEye = new THREE.Vector3(); scene.add(room.group); let wasInGarage = false;
  const garage = new GarageScreen({ show: r => { takeRide(r); return car.spec; }, plate: plateSetting, coat: r => coatOf(r), paint: (r, c) => { delete settings.coats[coatBefore(r)]; if (c.colour < 0 && !c.finish) delete settings.coats[r.id]; else settings.coats[r.id] = c; saveSettings(settings); wear(c); }, horn: on => { startSound(); sound?.hold(on); }, rev: () => startSound(),
    drive: r => { shutGarage(r); putAt(driven ? last : spawn); settle(); atRoad = false; void drive(); toLobby(r); }, close: () => { const back = atRoad; atRoad = false; shutGarage(); putAt(driven ? last : spawn); settle(); if (back) void drive(); else shell.menu(); toLobby(); } });
  /** The garage was opened from a versus room: back there, with the vehicle chosen if there is one. */ let fromLobby = false; const toLobby = (r?: Ride) => { if (!fromLobby) return; fromLobby = false; if (r) { mount.set(r.id); settings.racer = r.id; saveSettings(settings); lobby.vehicleChanged(r.id); } lobby.open(); };
  const stay = new Visit({ on: () => ride, take: r => takeRide(r), save: r => { settings.ride = r.id; saveSettings(settings); } }), shutGarage = (driven?: Ride) => { sound?.hold(false); garage.close(); stay.end(driven); if (driven && parkedRide) parkedRide = driven; roomRide(); hazard = false; blinker = 0; }, openGarage = (id?: string, straight = !!id) => { tutor?.cancel(); fleet.close = Math.max(1, fleet.close); shell.hideMenu(); void room.load(); stay.start(); garage.open(rideOf(id ?? ride.id), straight); };

  // Online: the other players in the shared world. Driving joins it, and the game plays on alone while it can't be reached.
  const peers = new Peers(__BUILD__.release), crowd = new Crowd(peers, physics), names = new Names(), shared = new Shared(peers, traffic, town, net.strips); moved = () => crowd.unsettle(); taken = (x, z) => [...peers.others.values()].some(o => Math.hypot(o.x - x, o.z - z) < 2.7); scene.add(names.group); map.others = atlas.others = { *[Symbol.iterator]() { for (const o of peers.others.values()) yield { x: o.x, z: o.z, name: o.name, yaw: o.trail[o.trail.length - 1]?.s[3] }; } }; let online = false, crowdNow: Vehicle[] = [];
  peers.onChange = () => { const e = $('online'), n = peers.others.size; e.hidden = peers.state === 'off'; e.classList.toggle('off', peers.state !== 'on'); e.textContent = peers.state === 'on' ? (n ? `Online with ${n} other${n > 1 ? 's' : ''}` : 'Online. Nobody else yet') : peers.state === 'old' ? 'New version out. Tap to reload' : peers.state === 'joining' ? 'Joining…' : peers.state === 'full' ? 'Every world is full' : 'Offline. Trying again'; social.sync(); lobby.fill(); minding(); };
  lobby = new Lobby(peers, { stop: () => input.clear(), back: () => back2(), skies: () => [ownSkies?.[0] ?? settings.time, ownSkies?.[1] ?? settings.weather, 'normal'], tell: s => sameSkies(s) ? `${[...frontTime.options].find(o => o.value === s[0])?.text ?? s[0]}, ${WEATHER[s[1] as Weather].label.toLowerCase()}, traffic ${BUSY_NAMES[isBusy(s[2]) ? s[2] : 'normal'].toLowerCase()}. The host's choice, for everyone.` : '', vehicle: () => mount.ride.id, busy: () => !!race && race.finish === null, garage: () => { if (race) { if (race.finish === null) return; leave(); } fromLobby = true; atRoad = true; playing = false; paused = true; input.clear(); $('swap').hidden = true; $('play').hidden = true; startSound(); openGarage(mount.ride.id, false); }, reach: code => { invite = code; peers.join(shownName(), ride.id, coatOf(ride), code); }, out: () => { if (race?.versus) leave(); left = true; minding(); social.line('', 'The host has removed you from the room.', 'note'); } });
  /** In a versus race the host's time of day, weather and traffic count for everyone. The player's own come back afterwards. */
  const sameSkies = ([t, w, b]: Skies) => TIMES.includes(t as Time) && !!asWeather(w) && typeof b === 'string', dress = ([t, w, b]: Skies) => { settings.time = t as Time; settings.weather = w as Weather; settings.traffic = isBusy(b) ? b : 'normal'; setTime(settings.time); apply(); };
  fair = () => { if (!ownSkies) return; dress(ownSkies); ownSkies = null; frontTime.value = settings.time; frontSky.value = settings.weather; saveSettings(settings); };
  peers.onRooms = () => { lobby.fill(); const mine = lobby.mine; roomRide(); minding(); if (!race?.versus) return; if (mine) race.hear(mine.racing ? mine.home : race.foes.flatMap((f): [number, number][] => { const l = mine.last.find(([n, ms]) => n === f.name && ms !== null); return l ? [[f.id, l[1]!]] : []; }), mine.in, (mine.racing ? mine.home.find(([id]) => id === peers.me) : mine.last.find(([n]) => n === shownName()))?.[1] ?? null); if (result.open) raceHud.results(race, log, gamify.score.score, ride.name); };
    peers.onGrid = g => { const c = COURSES.find(o => o.id === g.course); if (!c) return; if (garage.isOpen) shutGarage(); atRoad = fromLobby = false; lobby.close(); for (const d of document.querySelectorAll<HTMLDialogElement>('dialog[open]')) d.close(); if (photo.on) photo.stop(); if (g.skies && sameSkies(g.skies)) { ownSkies ??= [settings.time, settings.weather, settings.traffic]; dress(g.skies); }
    enter(c, { slot: g.slot, go: performance.now() + g.wait, lock: g.lock, foes: g.field.filter(id => id !== peers.me).map(id => ({ id, name: peers.others.get(id)?.name ?? 'Someone' })) }); if (!playing) begin(); else { $('play').hidden = false; paused = false; } canvas.focus(); };
  /** In a room locked to one vehicle the player drives that one, as the server has it, and their own again once out of it. back: a race has just ended. Returns whether they are in the room's. */
  roomRide = (back = false) => { const id = lobby.mine?.lock, r = id ? rideOf(id) : parkedRide; if (race || garage.isOpen) return !!id; if (r && r.id !== ride.id) { if (id) parkedRide ??= ride; takeRide(r); if (!back && playing) putAt(last); } if (!id) parkedRide = null; return !!id; };
  const goVersus = (code?: string) => { tutor?.cancel(); if (!playing) { if (driven) putAt(spawn); drive(); } else goOnline(); if (!settings.racer) mount.set(ride.id); lobby.open(); if (code) lobby.invite(code); };
  /** Lets go of the controls while the player types or reads. The world carries on, as others are in it. */
  const back2 = () => { if (playing && !paused) canvas.focus(); }, social = new Social(peers, { stop: () => input.clear(), back: back2, go: o => void visit(o), me: shownName, name: () => { input.clear(); void askName(true).then(back2); },
    where: o => { const what = rideOf(o.ride).name; if (!Number.isFinite(o.x)) return what; const far = Math.hypot(o.x - pos.x, o.z - pos.z); return `${what}, ${far < 1000 ? `${Math.round(far / 10) * 10} m` : `${(far / 1000).toFixed(1)} km`} away`; } });
  const designSize = (d: Design | null | undefined) => (d ? size(d).length : 4.7) / 2;
  /** Puts the player on the road a little behind another one. */
  const visit = async (o: Other) => { if (race) leave(); if (stuckInYard()) return; const s = o.trail[o.trail.length - 1]?.s, x = o.x, z = o.z; paused = true; await island.arrive(x, z, 700); if (!playing) return; paused = false;
    const h = island.all.at(x, z, 40).map(q => ({ q, off: Math.max(0, Math.abs(q.lateral) - q.strip.half[q.i]) + (s ? Math.abs(q.y - s[1]) * 2 : 0) })).sort((a, b) => a.off - b.off)[0]?.q; if (!h) return social.line('', `${o.name} is not near a road just now.`, 'note'); const gap = designSize(rideOf(o.ride).design) + car.spec.body.length / 2 + 12, back = !!h.strip.street && !h.strip.street.one && !!s && Math.sin(s[3]) * -h.strip.tx[h.i] + Math.cos(s[3]) * -h.strip.tz[h.i] < 0, at = Math.max(8, Math.min(h.strip.s[h.strip.n - 1] - 8, h.s + (back ? gap : -gap))); putAt({ strip: h.strip, s: at, back }); clearNear(traffic, now.p.x, now.p.z, 60); clearNear(town, now.p.x, now.p.z, 60); canvas.focus(); };
  const goOnline = () => { if (online || tutoring() || (auto && !params.has('online'))) return; online = true; peers.join(shownName(), ride.id, coatOf(ride), invite ?? undefined); }, goOffline = () => { online = false; /* out of the yard with the room */ if (inYard) { inYard = false; last = from ?? last; fair(); putAt(last); } from = null; peers.leave(); shared.end(); crowd.clearAll(); };
  document.addEventListener('named', () => { showName(); lobby.fill(); if (race?.versus) race.me = shownName(); if (online) peers.call(shownName()); }); showName(); $('menu-rename').onclick = $('lobby-rename').onclick = () => void askName(true); crowd.muted = shared.muted = id => social.isMuted(id);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && online && peers.state === 'lost') peers.join(shownName(), ride.id, coatOf(ride), invite ?? undefined); });
  const photo = new Photo(() => { if (playing) { paused = false; canvas.focus(); } }); $('photo-open').onclick = () => input.press.photo();
  const tally = new Tally(() => { if (!playing && !result.open && !pick.open) shell.menu(); });
  const boards = new Boards(() => { if (!playing && !result.open && !pick.open) shell.menu(); }); $('result-board').onclick = () => boards.open(race?.course.id);

  /** For whoever has signed in: this browser's progress, and their account's. */
  const account = new Account({
    read: () => cleanSave({ stats: tally.stats, best: bests(), bottles: bottles(), taught: tutorialFlag() === 'done', ride: settings.ride, coats: settings.coats }),
    write: s => { tally.put(s.stats); putBests(s.best); putBottles(s.bottles); putTaught(s.taught); settings.coats = { ...s.coats }; settings.ride = s.ride; saveSettings(settings); /* not under someone who is driving, or looking round the garage */ if (!playing && !garage.isOpen && !params.has('ride')) { const r = rideOf(s.ride); if (r !== ride) takeRide(r); else wear(coatOf(r)); if (!driven) { putAt(spawn); settle(); } } },
    adopt, call, store: localStorage, changed: () => accountScreen?.show(),
  });
  let accountScreen: AccountScreen | null = null; accountScreen = new AccountScreen(account, () => { if (!playing && !result.open && !pick.open) shell.menu(); });
  document.addEventListener('named', () => { account.renamed(myName()); accountScreen?.show(); });
  setInterval(() => void account.sync(), 60_000); document.addEventListener('visibilitychange', () => { if (document.hidden) void account.sync(true); });

  /** Saving the battery: the browser says how full it is, where it can. */ const beat = new Beat(); let cell: { level: number; charging: boolean } | null = null; void (navigator as { getBattery?: () => Promise<{ level: number; charging: boolean }> }).getBattery?.().then(b => { cell = b; }, () => {}); const lowBattery = () => !!cell && !cell.charging && cell.level <= 0.25;
  /** The revs shown and heard while the engine is being started; null once it runs. */ let turning: number | null = null;
  let script = 0, counts = { calls: 0, triangles: 0 };
  /** Traffic may have driven through the player while the game was paused. */ let aside = false;
  /** How long a frame takes lately (ms). */ let usual = 16;
  const frame = (t: number) => {
    requestAnimationFrame(frame); { const idle = paused && playing && !photo.on && !online, menu = !playing && !garage.isOpen, fps = rateOf(settings.rate, { phone: page.classList.contains('touch'), low: lowBattery(), idle, menu }); if (!beat.due(t, fps)) return; pace.held = fps ? 1000 / fps : 0; }
    const between = Math.max(1, t - before), dt = Math.min(0.1, Math.max(0, (t - before) / 1000)); if (t - before > 0) { frames.push(t - before); if (frames.length > 240) frames.shift(); } before = t;
    // A picture that can't keep up gives up sharpness first, then the finishing passes (core/pace.ts).
    if (!paused && playing && !document.hidden && frames.length && pace.step(frames[frames.length - 1])) apply();
    const q = look(), began = performance.now(); let work = 0; renderer.info.autoReset = false;
    played.step(dt, paused); if (!playing || paused) { boostKey = false; boostTouch = false; }
    { const allowed = playing && !paused && (boostKey || boostTouch) && mayBoost({ starting: ignition.starting || car.engine.stalled, upright: rotate(car.body.rotation(), { x: 0, y: 1, z: 0 }).y > 0.4, gone }); gamify = holdNitro(gamify, played.now, paused ? 0 : dt, allowed); }
    if (!paused) {
      if (aside) { aside = false; clearNear(traffic, now.p.x, now.p.z, 45); clearNear(town, now.p.x, now.p.z, 45); crowd.unsettle(); }
      input.update(dt); acc += dt; driveTime += dt;
      if (cut.step(dt)) cutCard.hide();
      const key = ignition.step(dt, ride.power, car.engine.cranking), idle = ignition.starting; if (key.chime) extra?.chime(); if (key.caught) sound?.engineNote(true); extra?.crank(key.cranking, ride.power === 'diesel'); if (idle) turning = key.cranking ? 230 : 0; else turning = null;
      const v = car.body.linvel(); island.update(now.p.x, now.p.z, Math.max(STREETS + 300, q.draw + 200)); world.update(now.p.x, now.p.z, v.x, v.z, q.draw, 3); streets.update(now.p.x, now.p.z, Math.min(q.draw, STREETS), 1);
      const t0 = performance.now();
      if (t - trafficAt > 500) { trafficAt = t; share(); traffic.populate(player()); town.populate(player()); parked.populate(player()); town.astray = parked.astray; }
      if (online) { shared.sweep(t, { x: now.p.x, z: now.p.z, paused: false }); traffic.guests = town.guests = crowd.solid; }
      const lead = auto ? traffic.leader(120) : null;
      const byItself = settings.autoThrottle && !document.querySelector('dialog[open]') && !(tutoring() && tutor!.step === 'look'); // never while a card or the map holds the keys: the player could not brake
      while (acc >= STEP) {
        peers.moment = t - (acc - STEP) * 1000;
        old.p.copy(now.p); old.q.copy(now.q);
        const controls = cut.on ? cut.controls(input.controls, car.telemetry.speed, car.telemetry.gear > 0) : auto && here ? follow(car, here.strip, island.all, Math.min(here.strip.kind === 'carriageway' ? 36 : here.strip.kind === 'ramp' ? 24 : 9, lead ? Math.max(0, lead.speed + (lead.gap - 14) * 0.25) : 99)) : race && !race.started ? { ...input.controls, steer: 0, throttle: 0, brake: 0, handbrake: true } : idle ? { ...input.controls, throttle: 0 } : autoThrottle(input.controls, byItself);
        if (gone) slide(car, STEP); else car.update(STEP, controls);
        { const did = gone || ride.design?.power === 'none' ? null : car.engine.step(STEP, car.damage.total, lift ? 0 : auto || car.engine.stalled ? 1 : controls.throttle); lift = did === 'stall'; /* a stalled engine restarts by itself: the pedal is let go and pressed for the player */ if (did) { dented = true; sound?.engineNote(did === 'start'); } }
        const boostFactor = playing && !paused && !gone ? speedFactor(gamify, played.now) : 1;
        boosting = boostFactor > 1;
        skids.update(car.telemetry); traffic.step(STEP, player()); town.step(STEP, player()); parked.step(STEP, player()); if (online) crowd.step(STEP, { ...player(), yaw: yawNow() }); if (boosting) boostPush(boostFactor); const was = car.body.linvel();
        { /* Knock down street furniture before the physics step, so it does not stop the car like a wall. */ const p = car.body.translation(), yaw = yawNow(), n = knockables.strikeBox(p.x, p.z, p.y - car.spec.cgHeight, yaw, car.spec.body.length, car.spec.body.width, was.x, was.z); /* but it costs some speed, which is felt as a crash */ if (n) { const keep = 1 - 0.08 * Math.min(n, 2); car.body.setLinvel({ x: was.x * keep, y: was.y, z: was.z * keep }, true); }
          /* Of the others, only those a crash has sent astray: one driving normally close to the kerb leaves the street as it is. */ for (const c of everyone()) if (c.loose) knockables.strikeBox(c.x, c.z, c.y, c.yaw, c.length, c.width, c.vx, c.vz);
          for (const c of parked.cars) if (c.loose) knockables.strikeBox(c.x, c.z, c.y, c.yaw, c.length, c.width, c.vx, c.vz); }
        physics.step(); traffic.after(); town.after(); parked.after(); crowd.after(); const is = car.body.linvel(); hit = Math.max(hit, Math.hypot(is.x - was.x, is.z - was.z)); { const i = car.collide(was); if (i) { dented = true; struck(i, was, is); } if (!gone && totalled(car.damage.zones)) breakUp(); } knockables.update(STEP); read(); if (playing && !auto && !inYard) { const d = now.p.distanceTo(old.p); if (d < 2) tally.drive(d, STEP, Math.hypot(is.x, is.z) * 3.6); } acc -= STEP;
        if (race) { const look = !(++ticks % 4); if (look) under = net.index.at(now.p.x, now.p.z, 0.5).filter(h => Math.abs(h.y + car.spec.cgHeight - now.p.y) < 1.5); race.step(STEP, under); if (race.started && race.finish === null) { raced = easier(raced, skyOf(settings.weather)); log.step(STEP, Math.hypot(is.x, is.z), car.grass); } if (race.versus && look) /* at the same moment as the player's own place: seen later than that, each of two side by side would be ahead on their own page */ for (const f of race.foes) { const o = crowd.vehicle(f.id) ?? peers.others.get(f.id); if (o && Number.isFinite(o.x)) race.see(f.id, net.index.at(o.x, o.z, 1).filter(h => !('y' in o) || Math.abs(h.y - o.y) < 3 /* not a road above or below */)); } }
      } peers.moment = null;
      if (race?.finish != null && !result.open) { gamify = scoreEvent(gamify, { kind: 'race-finish', clean: car.damage.total < 0.05 }); raceHud.update(race); raceHud.results(race, log, gamify.score.score, ride.name, record(race.course.id, race.finish)); tally.finished(race.position, race.course.id, !!race.versus); { const pay = payout(race.position, race.standings.length); $('result-bottles').textContent = `+${bottlesText(pay.bottles)} (${dollars(pay.dollars)}) from ${pay.parts.map(([label, n]) => `${label.toLowerCase()} ${n}`).join(', ')}. Balance ${bottlesText(earn(pay.bottles))}.`; } post(race.finish); if (race.versus) peers.ask({ t: 'done' }); void account.sync(); $('result-again').textContent = race.versus ? 'Rejoin lobby' : 'Race again'; paused = true; input.clear(); result.showModal(); $('result-again').focus({ preventScroll: true }); result.scrollTop = 0; }
      gamifyStep(t, dt);
      work = performance.now() - t0;
      scrape = false; grind = 0; const shell = car.body.collider(0), going = car.body.linvel(); physics.contactPairsWith(shell, o => physics.contactPair(shell, o, m => { if (!m.numContacts()) return; scrape = true;
        // Metal dragged along something hard throws sparks back along its path.
        const p = m.numSolverContacts() ? m.solverContactPoint(0) : null, ov = o.parent()?.linvel() ?? { x: 0, z: 0 }, dx = going.x - ov.x, dz = going.z - ov.z, rub = Math.hypot(dx, dz); if (p && rub > 3) { grind = Math.max(grind, Math.min(1, rub / 22)); sparks.stream(dt, p, { x: going.x - dx * 0.45, y: 1.2, z: going.z - dz * 0.45 }, Math.min(170, rub * 7), now.p.y - car.spec.cgHeight); } }));
      const hits = island.all.at(now.p.x, now.p.z, 0.5).filter(h => Math.abs(h.y + car.spec.cgHeight - now.p.y) < 1.5).sort((a, b) => Math.abs(a.lateral) - Math.abs(b.lateral));
      const kept = hits.find(h => h.strip === here?.strip && h.s < h.strip.s[h.strip.n - 1] - 7), found = kept ?? hits.find(h => h.strip !== here?.strip) ?? hits[0];
      const upright = rotate(car.body.rotation(), { x: 0, y: 1, z: 0 }).y > 0.4, spinNow = car.body.angvel();
      // Off the road is allowed: the grass and the pavements are solid. The car goes back to it by itself only from the water, from under the ground, or after a while off it in a race; flipped or in the air it tumbles, and once it lies still the button for it glows (game/wreck.ts).
      const deep = now.p.y - (inYard ? FLOOR_Y : island.ground.at(now.p.x, now.p.z) + GRASS), sunk = !found && !inYard && deep < 1.6 && island.cover(now.p.x, now.p.z) === LAND.water && !island.all.at(now.p.x, now.p.z, 2.3).length; if (sunk) { const v = car.body.linvel(), k = Math.exp(-2.2 * dt); car.body.setLinvel({ x: v.x * k, y: v.y, z: v.z * k }, true); }
      car.grass = !found && !inYard && !inDepot() && !island.all.at(now.p.x, now.p.z, 7).some(h => Math.abs(h.lateral) - h.strip.half[h.i] < 2.3 + setback(h.strip, h.s, Math.sign(h.lateral))); /* the pavement is firm */ if (found) here = found; if (found && upright) { const st = found.strip, back = st.street && !st.street.one && Math.sin(yawNow()) * -st.tx[found.i] + Math.cos(yawNow()) * -st.tz[found.i] < 0; last = { strip: st, s: st.street ? Math.max(4, Math.min(st.s[st.n - 1] - 4, found.s)) : found.s, back }; } if (wreck.step({ upright, wheels: car.telemetry.grounded, road: !!found, sunk, above: deep, over: !found && deep < 0 && roadUnder(island.all.at(now.p.x, now.p.z, 40).filter(h => Math.abs(h.lateral) < h.strip.half[h.i] + 1), now.p.y), race: !!race, speed: Math.hypot(going.x, going.y, going.z), turning: Math.hypot(spinNow.x, spinNow.y, spinNow.z) }, dt)) putAt(race ? race.back : last); obu.drive(car.telemetry.speed, dt); $('reset').classList.toggle('call', wreck.calling);
      // ERP: the charge for this time of day is shown and beeped, as an in-vehicle unit would, but never taken.
      if (here) { const paid = toll.pass(here.strip, here.s, CLOCK[settings.time]); if (paid) { const where = paid.gantry.group?.name, guess = paid.gantry.group && !sourced(paid.gantry.group, CLOCK[settings.time]) ? ' (estimated rate)' : ''; if (where) obu.charge(where, paid.amount, clockText(CLOCK[settings.time])); hud.erp(paid.amount ? dollars(paid.amount) : where ? 'No charge' : 'Not in use', paid.amount ? `ERP charge${guess}. ${where}` : where ? `${where}, at this hour` : 'This gantry is not charging', t); if (obu.settings.sound) sound?.beep(paid.amount ? 2 : 1); } }
    } else { island.update(now.p.x, now.p.z, Math.max(STREETS + 300, q.draw + 200), 6); world.update(now.p.x, now.p.z, 0, 0, q.draw, 6); streets.update(now.p.x, now.p.z, Math.min(q.draw, STREETS), 2); }
    if (paused && online && playing) { peers.moment = t; const yaw = yawNow(); crowd.step(dt, { ...player(), yaw }, false); { /* the traffic drives on, for the others: past this player, who isn't in the way now */ const away = { ...player(), y: now.p.y + 1000 }, box = { x: now.p.x, y: now.p.y, z: now.p.z, yaw, length: car.spec.body.length, width: car.spec.body.width }; traffic.guests = town.guests = crowd.solid; traffic.step(dt, away); town.step(dt, away); /* nobody may sit or pass through the parked player while paused */ clearOverlapping(traffic, box, 0.5); clearOverlapping(town, box, 0.5); aside = true; } peers.moment = null; shared.sweep(t, { x: now.p.x, z: now.p.z, paused: true }); }
    solids.update(now.p.x, now.p.z); if (online && peers.state === 'on') furniture.clock = (peers.time(t) / 1000) % 86400 - (paused ? 0 : dt); /* the same lights for everyone */ furniture.update(paused ? 0 : dt, now.p.x, now.p.z, q.draw); paths.update(now.p.x, now.p.z, q.draw);

    const k = paused ? 1 : acc / STEP; pos.lerpVectors(old.p, now.p, k); rot.slerpQuaternions(old.q, now.q, k);
    // On the menu the car cruises along its own road instead of standing where the drive will start.
    const onMenu = !playing; for (const g of realRoad) g.visible = !onMenu; if (guide) { guide.group.visible = !onMenu; if (race) guide.update(race.d, shell.motion() ? 0 : t / 1000); } const inGarage = onMenu && garage.isOpen; for (const g of menuRoad) g.visible = onMenu && !inGarage; room.group.visible = inGarage; if (inGarage) room.place(cruise.at, cruise.yaw); else if (wasInGarage) { chase.camera.clearViewOffset(); setTime(settings.time); /* the daylight again */ } wasInGarage = inGarage;
    if (onMenu) { const step = shell.motion() || document.hidden || inGarage ? 0 : dt; cruise.step(step); pos.copy(cruise.at); pos.y += car.spec.cgHeight; rot.copy(stand); menuWorld.update(pos.x, pos.z, 0, -cruise.speed, q.draw, 3); menuTrees.update(pos.x, pos.z, q.draw, q.scenery); menuGround.update(pos.x, pos.z); }
    model.group.position.copy(pos); model.group.quaternion.copy(rot);
    const tel = car.telemetry, fwd = rotate(rot, { x: 0, y: 0, z: -1 }), yaw = Math.atan2(-fwd.x, -fwd.z);
    // The garage by the road: a cutscene as the car drives in through its doors, and another as it drives out. Not when it is put down there, nor in a race, a photo or the tutorial.
    { const hall = playing && roofed(PLOT, now.p.x, now.p.z) && now.p.y > PLOT.y - 1 && now.p.y < PLOT.y + 4, kind = crossing(hallIn, hall, Math.hypot(now.p.x - hallX, now.p.z - hallZ), tel.speed); hallIn = hall; hallX = now.p.x; hallZ = now.p.z; if (kind && !paused && !race && !gone && !photo.on && !tutoring() && !shell.motion()) { cut.start(kind); cutCard.show(kind); } }
    if (!paused || sheet.open) followTutorial(dt);
    // The body on its springs: from how the car's speed is changing along and across, smoothed so a single step doesn't shake it.
    if (!paused && dt > 0.001) { const v = car.body.linvel(), ax = (v.x - wasV.x) / dt, az = (v.z - wasV.z) / dt, k = 1 - Math.exp(-dt * 14), sum = tel.compression.reduce((a, b) => a + b, 0) / 4, cap = (n: number) => Math.max(-14, Math.min(14, n)); pulls = [pulls[0] + (cap(ax * fwd.x + az * fwd.z) - pulls[0]) * k, pulls[1] + (cap(ax * -fwd.z + az * fwd.x) - pulls[1]) * k]; model.settle(dt, pulls[0], pulls[1], Math.max(-0.1, Math.min(0.1, sum - springs))); springs = sum; wasV = { x: v.x, z: v.z }; } else model.settle(0, 0, 0, 0);
    if (blinker && tel.speed > 3 && !paused) { const pull = -tel.steer * blinker * -1; if (pull > 0.035) turned = true; else if (turned && pull < 0.008) { blinker = 0; turned = false; } }
    const flash = Math.max(0, t - blinkFrom) % 760 < 400, gl = garage.lights, both = inGarage ? gl.hazard : hazard, lean = inGarage ? (gl.left ? -1 : gl.right ? 1 : 0) : onMenu ? 0 : blinker, blinking = (both || !!lean) && flash; if ((!paused || inGarage) && relay !== blinking) { relay = blinking; sound?.tick(relay); }
    const left = blinking && (both || lean < 0), right = blinking && (both || lean > 0), braking = inGarage ? gl.brake : !onMenu && tel.brake > 0.05, beaming = inGarage ? gl.high : input.horn && !paused;
    model.update(car.anchors, tel.compression, onMenu ? 0 : tel.steer, inGarage ? 0 : onMenu ? cruise.speed : tel.forward, braking, onMenu ? (shell.motion() || inGarage ? 0 : dt) : paused ? 0 : dt, { left, right, reverse: tel.gear < 0, alarm: both ? flash : undefined /* roof lamps go with the hazard lights */ });
    // The horn and the high beams go together: held, they stay on; each press asks the driver just ahead to move over.
    model.highBeam(beaming); if (beaming !== honking) { $('horn').classList.toggle('lit', beaming); $('horn').setAttribute('aria-pressed', String(beaming)); } if (!paused) model.interior.bags.update(dt, tel.speed);
    if (body) { // the vehicle drawn as traffic is: on its springs, leaning, with its own lights
      const e = turnOf.setFromQuaternion(rot, 'YXZ'), up = rotate(rot, { x: 0, y: 1, z: 0 }), low = car.spec.cgHeight, two = twoWheeled(ride.design!.group), still = onMenu; body.yaw = e.y; body.pitch = e.x + (still ? 0 : Math.max(-0.04, Math.min(0.035, pulls[0] * 0.0036))); body.roll = still ? 0 : e.z + (two ? Math.max(-0.75, Math.min(0.75, -pulls[1] * 0.085)) : Math.max(-0.05, Math.min(0.05, pulls[1] * 0.005)));
      body.x = pos.x - up.x * low; body.y = pos.y - up.y * low; body.z = pos.z - up.z * low; body.rolled = (body.rolled ?? 0) + (inGarage || (paused && !onMenu) ? 0 : (onMenu ? cruise.speed : tel.forward) * dt); body.braking = braking; body.lit = flash; body.hazard = both; body.signal = lean; body.beams = beaming; }
    if (!paused && !onMenu) { // the light the brake lamps leave behind, and the boost; paused, both hang where they are
      const s = car.spec, out = (p: { x: number; y: number; z: number }) => { const o = rotate(rot, p); return { x: pos.x + o.x, y: pos.y + o.y, z: pos.z + o.z }; }, boosting = !gone && speedFactor(gamify, played.now) > 1 ? boostOf(ride.power) : null;
      lampsAt ??= body ? lampsOf(ride.design!, twoWheeled(ride.design!.group)).map(p => ({ ...p, y: p.y - s.cgHeight })) : lampsOn(model, ride.design?.id ?? 'aldis', s.body.length, s.cgHeight);
      brakeTrail.update(driveTime, lampsAt.map(out), braking && car.damage.rear <= 0.6 /* broken lamps give no light */, tel.speed);
      boostLook.update(driveTime, dt, boosting, { length: s.body.length, width: s.body.width, cg: s.cgHeight, wheelbase: s.wheelbase, radius: s.wheelRadius }, body ? 0 : model.ends.crush[1], out, shell.motion()); extra?.boost(boosting);
    } else if (onMenu && (brakeTrail.live || boostLook.strength)) { brakeTrail.clear(); boostLook.clear(); } if (!paused && input.horn && !honking) { traffic.nudge(player(), fwd.x, fwd.z); } honking = input.horn;
    if (!paused) backing = tel.gear < 0 && tel.forward < 0.3 ? backing + dt : 0;
    const covered = !onMenu && !!here && !!(here.strip.flags[here.i] & FLAG.roof);
    model.cockpit(playing && !photo.on && !cut.on && chase.view === 'driver'); if (inGarage) room.aim(chase.camera, { ...car.spec.body, height: ride.design ? car.spec.body.height : 1.45 }, garage.turn, garage.zoom, garage.free); else if (photo.on) photo.aim(chase.camera, pos, pos.y - car.spec.cgHeight, ride.design ? car.spec.body.height : 1.45); else if (!playing) chase.pose(pos, yaw, shell.motion() ? 0 : t / 1000, covered ? 0.7 : 0.85); else chase.update(dt, pos, yaw, tel.speed, input.look, covered ? 1.8 : 3, backing > 0.25, { frame: model.group, eye: seatEye.copy(model.interior.eye).add(model.interior.group.position) }); if (cut.on) cut.aim(chase.camera, pos, pos.y - car.spec.cgHeight);
    light.now += ((covered ? 0.55 : 1) - light.now) * (1 - Math.exp(-dt * 3)); 
    const storm = WEATHER[settings.weather], indoors = inGarage || (!onMenu && inDepot() && roofed(PLOT, now.p.x, now.p.z)), open = covered || indoors ? 0 : 1; /* no weather in the workshop, nor under the roof of the garage by the road */ car.wet = storm.wet * open; car.snow = storm.snow * open; const wetFor = paused && playing ? 0 : dt, bolt = lightning.step(wetFor, storm.thunder && playing); if (bolt) sound?.thunder(bolt.delay, bolt.level); sky.flash = shell.motion() ? 0 : lightning.flash; LIGHT.rain.value = inGarage ? 0 : storm.rain; LIGHT.wet.value = inGarage ? 0 : storm.wet; SNOW.value = inGarage ? 0 : storm.snow;
    const bright = (1 - sky.look.night * 0.8) * (0.4 + 0.6 * light.now) + sky.flash * 0.5; sky.update(light.now, t / 1000); if (inGarage) room.light(sky, scene); ground.update(pos.x, pos.z); signs.update(pos.x, pos.z, Math.min(1500, q.draw)); erp.update(pos.x, pos.z, Math.min(1200, q.draw));
    if (online && (!onMenu || atRoad)) { const e = turnOf.setFromQuaternion(atRoad ? now.q : rot, 'YXZ'), low = car.spec.cgHeight, p = atRoad ? now.p : pos; /* still parked there while choosing */ peers.tell([p.x, p.y - low, p.z, e.y, e.x, paused || atRoad ? 0 : tel.forward, (both || lean < 0 ? 1 : 0) | (both || lean > 0 ? 2 : 0) | (braking ? 4 : 0) | (beaming ? 8 : 0) | (paused || atRoad ? 16 : 0), e.z], t, () => shared.goods(t, { x: p.x, z: p.z, paused: paused || atRoad })); } { const shown = online && !onMenu ? crowd.shown : []; crowdNow = shown.map(o => o.v); names.update(shown, peers, chase.camera.position); names.group.visible = shown.length > 0; }
    scenery.update(pos.x, pos.z, q.draw, q.scenery * pace.now.plants); city.update(pos.x, pos.z, q.draw); depot.bank.material = ground.mesh.material; depot.update(dt, onMenu ? [] : [pos, ...crowdNow], pos, q.draw); if (yard) { yard.group.visible = inYard && !onMenu; if (yard.group.visible && !paused) { const v = car.body.linvel(), n = yard.update(dt, [{ x: now.p.x, z: now.p.z, yaw, length: car.spec.body.length, width: car.spec.body.width, vx: v.x, vz: v.z }, ...crowdNow]); if (n) sound?.crash(0.08, { x: 0, y: 0, z: -3 }); } } { const t = onMenu ? cruise.traffic : traffic, cars = onMenu ? t.cars : parked.cars.length ? [...everyone(), ...parked.cars] : everyone(); const unbounced = applyBounce(cars, performance.now() / 1000, memeTraffic && !shell.motion()); /* in the garage and the menu, a body still on its way is waited for, not shown as the plain shape it replaces */ const waiting = onMenu && !!body && fleet.coming(ride.design!); const draw = (own: boolean) => fleet.update(inGarage ? (body && !waiting ? [body] : []) : body && !waiting && own ? [...cars, body, ...crowdNow] : crowdNow.length ? [...cars, ...crowdNow] : cars, onMenu ? 0 : (1 - k) * STEP, chase.camera.position, t.clock), seated = playing && !photo.on && chase.view === 'driver';
      if (snap) { const s = snap, kmh = tel.speed * 3.6, mine = log, own = body, ground = pos.y - car.spec.cgHeight; snap = null; shoot = () => { /* the camera sees the vehicle from outside, also while the player sits in it */ if (seated) { model.cockpit(false); if (own) draw(true); } names.group.visible = false; const data = { number: mine.taken, road: s.road, kmh, limit: s.limit, clock: Math.max(0, race?.clock ?? 0) }, p = snapshot(renderer, scene, lensAt(s.post, pos, ground, car.spec.body.length), q.draw, sky.look.night, data); names.group.visible = crowdNow.length > 0; if (seated) { model.cockpit(true); if (own) draw(false); }
        p?.toBlob(b => { if (b && mine === log) { mine.shots.push({ ...data, url: URL.createObjectURL(b) }); if (result.open && race) raceHud.results(race, log, gamify.score.score, ride.name); } }, 'image/jpeg', 0.9); }; }
      draw(!seated); unbounced(); }
    // Bumpers off traffic: a plain one in the vehicle's paint, sized to it.
    for (const { car: c, end } of [...traffic.shed.splice(0), ...town.shed.splice(0), ...parked.shed.splice(0)]) { const top = bumperTops(c.model)[end < 0 ? 0 : 1], tall = top - 0.2, out = new THREE.Vector3(-Math.sin(c.yaw) * -end, 0, -Math.cos(c.yaw) * -end), q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), c.yaw);
      fling(plainBumper(c.width * 0.97, tall, fleet.paintOf(c), end), { x: c.width * 0.97, y: tall, z: 0.3 }, new THREE.Vector3(c.x, c.y + 0.2 + tall / 2, c.z).addScaledVector(out, c.length / 2 + 0.1), q, { x: c.vx, z: c.vz }, out); }
    if (!paused) { debris.update(dt, pos); loose.update(dt, pos); sparks.update(dt); }
    // Knocks between other vehicles: sparks where they met, and the sound of it from there.
    for (const b of [...traffic.bangs.splice(0), ...town.bangs.splice(0), ...parked.bangs.splice(0)]) { if (b.own && hit > 0.6) hit = Math.max(hit, b.hard); /* what you hit is heard as well: a light car thrown away is loud, though it hardly slows yours */ if (b.hard < 1.2) continue; const far = chase.camera.position.distanceTo(spot.set(b.x, b.y, b.z)); if (far < 120 && b.hard > 2) sparks.burst(b, { x: b.vx * 0.7, y: 1.5, z: b.vz * 0.7 }, Math.min(40, Math.round(b.hard * 4)), 3); if (!b.own && far < 320) { spot.applyMatrix4(chase.camera.matrixWorldInverse); sound?.crash(Math.min(1, (b.hard - 0.9) / 13), { x: spot.x, y: spot.y, z: spot.z }); } }
    // Rain: falling round the camera, on the lens (or the windscreen, from the driver's seat), and thrown up by wheels.
    { const cam = chase.camera, speed = onMenu ? cruise.speed : tel.speed, seated = playing && chase.view === 'driver', v = car.body.linvel(); rainfall.update(wetFor, storm, open, cam.position, settings.quality === 'low' ? 0.3 : settings.quality === 'medium' ? 0.55 : 1, bright);
      lens.update(wetFor, storm.rain * open, speed, cam.aspect, seated || indoors); /* dry at once indoors */ if (model.wipers.update(wetFor, storm, open, speed, seated, bright)) sound?.wipe(seated);
      const me = { x: pos.x, y: pos.y - car.spec.cgHeight, z: pos.z, vx: onMenu ? -Math.sin(cruise.yaw) * cruise.speed : v.x, vz: onMenu ? -Math.cos(cruise.yaw) * cruise.speed : v.z, length: car.spec.body.length, width: car.spec.body.width, heavy: false }, near = storm.wet && !inGarage ? (onMenu ? cruise.traffic.cars : everyone()).map(c => ({ c, d: Math.hypot(c.x - cam.position.x, c.z - cam.position.z) })).filter(o => o.d < 90).sort((a, b) => a.d - b.d).slice(0, 12) : [];
      spray.update(wetFor, storm.wet * open, [me, ...near.map(({ c }) => ({ x: c.x, y: c.y, z: c.z, vx: c.vx, vz: c.vz, length: c.length, width: c.width, heavy: c.kind.slow }))], renderer.domElement.height / (2 * Math.tan((cam.fov * Math.PI) / 360)), bright);
      // Puddles: every wheel in one throws water up, and the first to reach it makes the sound.
      if (storm.wet && wetFor > 0 && !inGarage) { if (!onMenu) { let deep = 0; car.water.forEach((d, i) => { const at = car.telemetry.contacts[i]; if (!at || !d) return; splash.throw(wetFor, at.x, at.y, at.z, v.x, v.z, i % 2 ? 1 : -1, d, 1); deep = Math.max(deep, d); }); if (deep > 0.35 && wading <= 0.35 && speed > 3) sound?.splash(Math.min(1, 0.25 + speed / 30) * Math.min(1, 0.4 + deep * 0.6), seated); wading = deep > 0.35 ? deep : Math.max(0, wading - wetFor * 1.5); }
        for (const { c } of near) { if (!open || Math.hypot(c.vx, c.vz) < 3) continue; const fx = -Math.sin(c.yaw), fz = -Math.cos(c.yaw), h = c.length * 0.32, w = c.width * 0.45; let deep = 0; for (const end of [1, -1]) for (const side of [-1, 1]) { const x = c.x + fx * h * end - fz * w * side, z = c.z + fz * h * end + fx * w * side, d = puddle(x, z, storm.wet); if (d < 0.15) continue; deep = Math.max(deep, d); splash.throw(wetFor, x, c.y, z, c.vx, c.vz, side, d, c.kind.slow ? 1.7 : 1); }
          if (deep > 0.4 && !splashed.has(c.id)) { splashed.add(c.id); spot.set(c.x, c.y, c.z).applyMatrix4(cam.matrixWorldInverse); if (playing) sound?.splash(Math.min(1, Math.hypot(c.vx, c.vz) / 26), seated, { x: spot.x, y: spot.y, z: spot.z }); } else if (deep < 0.1) splashed.delete(c.id); } }
      splash.update(wetFor, renderer.domElement.height / (2 * Math.tan((cam.fov * Math.PI) / 360)), bright); sound?.rain(playing && !paused ? storm.rain : 0, open, seated); }
    if (sound) {
      sound.setLive((playing && !paused) || inGarage); if (paused) extra?.hush(); if (inGarage) sound.rev(dt, garage.revving, car.spec.idle, car.spec.redline);
      if (!paused) {
        const v = car.body.linvel();
        // Every sound is placed where its vehicle is, relative to the camera, so it pans, fades with distance and shifts pitch as it passes.
        const cam = chase.camera, inv = cam.matrixWorldInverse, rel = (x: number, y: number, z: number): At => { const p = spot.set(x, y, z).applyMatrix4(inv); return { x: p.x, y: p.y, z: p.z }; };
        const closing = (c: { x: number; z: number; vx: number; vz: number }) => { const dx = c.x - cam.position.x, dz = c.z - cam.position.z, d = Math.hypot(dx, dz) || 1; return ((v.x - c.vx) * dx + (v.z - c.vz) * dz) / d; };
        sound.passing(everyone().filter(c => c.model.power !== 'none').map(c => ({ c, d: Math.hypot(c.x - cam.position.x, c.z - cam.position.z, c.y - cam.position.y) })).filter(o => o.d < (o.c.kind.slow ? 160 : 110)).sort((a, b) => a.d - b.d).slice(0, 5)
          .map(({ c }) => ({ id: c.id, at: rel(c.x, c.y + 0.6, c.z), closing: closing(c), speed: c.speed, heavy: c.kind.slow, power: c.model.power })));
        vyosMusic.hear(sound.ctx, everyone().filter(isVyos).map(c => ({ c, d: Math.hypot(c.x - cam.position.x, c.z - cam.position.z, c.y - cam.position.y) })).filter(o => o.d < HEAR_M).sort((a, b) => a.d - b.d).slice(0, 3).map(({ c, d }) => ({ id: c.id, at: rel(c.x, c.y + 0.6, c.z), d })), shell.level('sfx'), memeTraffic);
        // Horns: a driver's outburst starts one; while it sounds it follows the vehicle.
        for (const c of [...everyone(), ...parked.cars.filter(o => o.hazard || o.honk)]) { if (c.honk?.horn) sound.horn(c.id, c.honk.horn, hornVoice(hornFor(c.kind.id), c.model.name), c.honk.level, rel(c.x, c.y + 0.8, c.z)); c.honk = undefined; if (sound.sounding(c.id)) sound.place(c.id, rel(c.x, c.y + 0.8, c.z), closing(c)); }
        sound.hold(input.horn);
        sound.update(dt, { rpm: turning ?? tel.rpm, idle: car.spec.idle, redline: car.spec.redline, throttle: turning === null ? tel.throttle : 0, gear: tel.gear, speed: tel.speed, skid: Math.max(...tel.skid), grounded: tel.grounded, scrape, covered }, hit); sound.trouble(dt, car.engine.knock(car.damage.total) * (ride.design?.power === 'none' ? 0 : 1), tel.rpm, false /* the starter is this game's own: audio/extra.ts */, grind);
        const j = here ? Math.floor((here.s + JOINT / 2) / JOINT) : joint; if (j !== joint && tel.grounded > 2) sound.joint(tel.speed, car.spec.wheelbase); joint = j;
      }
    }
    hit = 0;
    // The rear-view mirror: drawn first, then shown in its frame at the top of the screen, or on the glass inside the car from the driver's seat.
    const inside = chase.view === 'driver', mirrorOn = settings.mirror && playing, seen = mirrorPlan(usual += (between - usual) * 0.2, pace.work.mirror, inside, pace.level === 0 && QUALITY[settings.quality].rich); /* a device that can't keep up sees less far in the mirrors, never an old picture or none */ document.documentElement.classList.toggle('mirror-on', mirrorOn);
    if (mirrorOn) { mirror.aim(model.group, seatEye.y + 0.27, body ? car.spec.body.length / 2 + 0.1 : Math.max(0.7, car.spec.body.length / 2 - 1.5) /* a long body's tail stays inside the near plane */); mirror.draw(renderer, scene, seen.rear, seen.near); }
    /* The door mirrors show a picture in every view and at every quality: a device that is busy draws them less often and less far, but they never go blank. */ if (mirrorOn && !body) doors.draw(renderer, scene, model.group, model.mirrors, seen.doors, seen.both, seen.near); else doors.rest(model.mirrors);
    const glass = model.interior.mirror.material as THREE.MeshBasicMaterial; if (!!glass.map !== mirrorOn) { glass.map = mirrorOn ? mirror.texture : null; glass.color.setHex(mirrorOn ? 0xffffff : 0x5a6670); glass.needsUpdate = true; }
    // Steam, then smoke, from the shut line at the back of the bonnet; it lingers and drifts while the car moves on.
    { const v = car.body.linvel(), cam = chase.camera; bay.set(0, 0.92 - car.spec.cgHeight, -car.spec.body.length / 2 + 1.0); model.group.localToWorld(bay);
      smoke.update(paused ? 0 : dt, car.damage.smoke(), bay, v, renderer.domElement.height / (2 * Math.tan((cam.fov * Math.PI) / 360)), 0.35 + 0.65 * (1 - sky.look.night) * light.now, Math.min(1, tel.rpm / car.spec.redline), chase.view === 'driver' || chase.view === 'bonnet' ? 0.3 : 1); }
    shoot?.(); shoot = null;
    if (finish) finish.render(renderer, scene, chase.camera, sky.from, sun.color, inGarage ? 0 : sky.open * (1 - sky.look.night * 0.85) * 1.4); else { renderer.render(scene, chase.camera); lens.overlay(renderer); } skids.drawn();
    if (mirrorOn && !photo.on) mirror.show(renderer, mirrorBox); photo.shoot(renderer.domElement, ride.name);
    script += (performance.now() - began - script) * 0.1; counts = { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles }; renderer.info.reset();

    if (t - hudAt > 66 && playing) {
      hudAt = t; hud.update(tel.speed, gone ? 0 : tel.gear, turning ?? tel.rpm, car.spec.redline, car.charge); renderGamify(gamify, played.now, boostOf(ride.power)); boostRing.update(gamify.score.nitro.level / NITRO_MAX, speedFactor(gamify, played.now) > 1);
      // Speed cameras: the limit shows on the way to one, and it flashes if it is passed too fast. Nothing is charged.
      { posts.update(pos.x, pos.z); const w = paused || covered ? null : watch.step(pos.x, pos.z, yaw, tel.speed * 3.6, !!here && !here.strip.street, t / 1000), e = $('limit'); if (w?.ahead && race?.started && race.finish === null && log.snaps(w.ahead, w.far)) { const d = here && describe(net, here.strip, here.i); snap = { post: w.ahead, limit: w.limit, road: d ? d.code || d.name : '' }; } e.hidden = !w?.ahead || !obu.settings.cameras; if (w?.ahead) { e.firstElementChild!.textContent = String(w.limit); e.lastElementChild!.textContent = `Camera ${Math.max(0, Math.round(w.far / 10) * 10)} m`; e.classList.toggle('over', tel.speed * 3.6 > w.limit); } if (w?.flash) { const f = $('flash'); f.classList.remove('go'); void f.offsetWidth; f.classList.add('go'); if (obu.settings.sound) sound?.beep(3); hud.erp('Speeding', `Caught at ${Math.round(tel.speed * 3.6)} km/h. A game: nothing is charged`, t); } } { const n = here && !here.strip.street ? nextGantry(gantries, here.strip, here.s) : null; obuScreen.update({ bottles: bottles(), time: clockText(CLOCK[settings.time]), ahead: n && { where: n.gantry.group!.name, amount: charge(n.gantry, CLOCK[settings.time]), far: n.far } }); } if (chase.view === 'driver') model.interior.gauges({ speed: tel.speed, rpm: tel.rpm, gear: tel.gear, charge: car.charge }); if (dented) { dented = false; lampsAt = null; lamps.set(lit()); cluster(redOn); }
      { const st = $('stall'), say = gone ? wreck.calling ? page.classList.contains('touch') ? 'Totalled. Tap the glowing arrow for a repaired one' : `Totalled. Press ${shell.keyName('reset')} for a repaired one` : '' : !car.engine.stalled ? '' : ride.power === 'ev' ? 'Motor cut out. Restarting' : 'Engine stalled. Restarting'; if (st.textContent !== say) st.textContent = say; st.hidden = !say; }
      // Lamps past red blink, about once a second, together on the display and on the dashboard; with reduced motion they stay on.
      { const on = shell.motion() || t % 900 < 520; if (on !== redOn) { redOn = on; if (chase.view === 'driver' && Object.values(lit()).includes(3)) cluster(on); } lamps.update(t, on); } hud.tick(t); hud.signals(left, right); if (race?.versus && online && race.finish === null) chasers.update({ ...player(), yaw: yawNow() }, race.foes.flatMap(f => { const v = f.time === null ? crowd.vehicle(f.id) : null; return v ? [{ id: f.id, name: f.name, x: v.x, z: v.z, vx: v.vx, vz: v.vz }] : []; })); else chasers.clear(); if (race && guide) { raceHud.update(race, ahead(race.route, guide.forks, race.d)); const c = cue(race.route, guide.forks, race.d); hud.guide(race.lost > 1 ? null : c); if (c.soon && race.d + c.left > chimed + 5) { chimed = race.d + c.left; sound?.chime(); } }
      else if (!race && !inYard) followGps(pos.x, pos.z, t);
      followTilt(performance.now()); if (gpsMsgUntil && performance.now() > gpsMsgUntil) { $('gps-msg').hidden = true; gpsMsgUntil = 0; }
      if (here) { const on = here, next = net.exits.filter(e => e.strip === on.strip && e.s > on.s).sort((a, b) => a.s - b.s)[0], away = next ? next.s - on.s : 0, d = describe(net, on.strip, on.i);
        hud.road(d.code, d.name, d.heading, closing() ? 'End of the expressway: press R to go back' : next && away < 4000 ? `${next.num ? `Exit ${next.num}` : 'Next'}: ${next.lines[0].length > 3 ? next.lines[0] : next.lines.join(' ')}, ${away > 950 ? `${(away / 1000).toFixed(1)} km` : `${Math.max(0, Math.round(away / 50) * 50)} m`}` : ''); }
      if ($('yard').hidden === inYard) $('yard').hidden = !inYard; if (inYard) hud.road('', 'Waiting yard', 'Out at sea', lobby.mine?.code ? `Room ${lobby.mine.code}` : '');
      if (!here && inDepot()) hud.road('', 'Straits Run Garage', DEPOT.name, 'Stop here to change vehicle');
      $('swap').hidden = !!race || paused || tel.speed > 3 || !inDepot();
      map.draw(pos.x, pos.z, yaw);
      const near = settings.checks ? nearSpot(spots, pos.x, pos.z) : null, note = $('check'); if (near) note.innerHTML = `<b>To check ${near.n}:</b> ${near.look.replace(/[&<>]/g, ch => `&#${ch.charCodeAt(0)};`)}`; note.hidden = !near;
      if (!paused && hintFor > 0 && tel.speed > 3) { hintFor -= 0.066; if (hintFor <= 0) hint.style.opacity = '0'; }
      if (debug) {
        const s = [...frames].sort((a, b) => a - b), mid = s[s.length >> 1] || 0, slow = s[Math.floor(s.length * 0.95)] || 0;
        $('debug').textContent = `frame ${mid.toFixed(1)} ms, slowest 5% ${slow.toFixed(1)} ms\nscript ${script.toFixed(1)} ms, of which driving ${work.toFixed(1)} ms\ndraw calls ${counts.calls}, triangles ${(counts.triangles / 1e6).toFixed(2)}m\npicture ${renderer.domElement.width}x${renderer.domElement.height}, step ${pace.level}, vehicles ${traffic.cars.length} + ${town.cars.length}\nchunks ${world.count}, streets ${streets.count}, map squares ${island.squares.size}, bodies ${physics.bodies.len()}\n${here?.strip.id} s=${here?.s.toFixed(0)} side=${here?.lateral.toFixed(1)}\nslip ${(tel.slip * 57.3).toFixed(1)} deg, wheels ${tel.grounded}, rpm ${tel.rpm.toFixed(0)}`;
      }
    }
  };
  requestAnimationFrame(frame);
  if (import.meta.env.DEV) Object.assign(window, { game: { get yard() { return yard; }, get inYard() { return inYard; }, depot, ignition, wreck, brakeTrail, boostLook, obu, get extra() { return extra; }, boost: (n = 100) => { gamify = { ...gamify, score: { ...gamify.score, nitro: gamify.score.nitro.add(n) } }; }, input, shell, mirror, doors, settings, sky, pace, solids, knockables, signs, town, parked, island, streets, city, scenery, furniture, ground, settle, jump: async (x: number, z: number, name?: string) => { await island.arrive(x, z, 700); const h = island.all.at(x, z, 60).filter(o => !name || o.strip.street?.name === name || o.strip.id === name).sort((a, b) => Math.abs(a.lateral) - Math.abs(b.lateral))[0]; if (h) { putAt({ strip: h.strip, s: h.s }); settle(); } return h?.strip.id; },  find: (id: string, s: number) => find(net, id, s), enter: (k: number) => enter(COURSES[k]), get race() { return race; }, car, peers, crowd, shared, garage, sparks, takeRide, rideOf, get ride() { return ride; }, hazards: () => input.press.hazard(), openGarage: (id?: string) => { hooks.pause!.quit(); openGarage(id); }, touchUp: () => { dented = true; }, loose, fleet, get gone() { return gone; }, get body() { return body; }, world, net, renderer, scene, chase, get model() { return model; }, frames, traffic, get sound() { return sound; }, putAt, get here() { return here; } } });

  // Browsers only allow sound after a click, tap or key press.
  const startSound = () => { try { sound ??= new CarSound(shell.level('sfx'), ENGINES[TUNER.engine], worklet); extra ??= new ExtraSound(sound); voice(); if (sound.ctx.state === 'suspended') void sound.ctx.resume(); } catch (e) { console.warn('Sound is not available', e); } };
  /** Fills the boost meter for the tutorial's boost step. */
  const fillNitro = () => { const n = gamify.score.nitro; if (n.level < NITRO_MAX) gamify = { ...gamify, score: { ...gamify.score, nitro: n.add(NITRO_MAX - n.level) } }; };
  /** The tutorial mission: where it is, its target on the road, how long the car has been off it, and where Skip goes. */
  const lesson = { ...(find(net, ...TUTORIAL.from) ?? startAt('changi')), marks: null as THREE.Group | null, d: 0, lost: 0, home: spawn as typeof last };
  const toLesson = (d: number) => { putAt({ strip: lesson.strip, s: lesson.s + d }); settle(); lesson.d = d; lesson.lost = 0; };
  const followTutorial = (dt: number) => {
    if (!tutor?.active) return;
    const st = lesson.strip, at = along(st, now.p.x, now.p.z, lesson.s + lesson.d), d = at.s - lesson.s, mid = laneSide(st, at.s, 0), face = rotate(car.body.rotation(), { x: 0, y: 0, z: -1 });
    lesson.lost = Math.abs(at.lateral) > at.half + 4 || face.x * at.ahead.x + face.z * at.ahead.z < -0.3 ? lesson.lost + dt : 0;
    if (lesson.lost > TUTORIAL.lost || d > TUTORIAL.end || d < -60) { toLesson(d > TUTORIAL.end || d < 0 ? 0 : d); tutor.aim(lesson.d); return; }
    lesson.d = d; tutor.observe({ d, lane: (at.lateral - mid) / (laneSide(st, at.s, 1) - mid), speedKmh: car.telemetry.speed * 3.6, boosting: speedFactor(gamify, played.now) > 1, mapOpen: sheet.open, obuOpen: obu.page !== 'home' });
  };
  tutor = new TutorialCard({
    key: a => shell.keyName(a), touch: () => page.classList.contains('touch'), boostName: () => BOOST_NAME[boostOf(ride.power)],
    auto: () => settings.autoThrottle,
    onTarget: t => { if (lesson.marks) scrap(lesson.marks); lesson.marks = t && marksFor(lesson.strip, lesson.s, t); if (lesson.marks) scene.add(lesson.marks); if (t?.kind === 'finish') fillNitro(); },
    onStep: step => { if (step !== 'go') sound?.beep(1); obu.go('home'); }, onEnd: () => { apply(); if (playing) goOnline(); },
    onDone: () => { keepTutorialFlag('done'); sound?.beep(2); }, onSkip: () => { keepTutorialFlag('done'); void leaveTutorial(); },
  });
  /** After Skip: to the start the player chose, or back to where they were. A street may have to load again first. */
  const leaveTutorial = async () => {
    let to = lesson.home; paused = true;
    if (to.strip.street) { const f = frameAt(to.strip, to.s); await island.arrive(f.x, f.z, 700); const h = island.all.at(f.x, f.z, 40).find(q => q.strip.id === to.strip.id); if (h) to = { ...to, strip: h.strip, s: h.s }; }
    if (!playing || race || tutoring()) return;
    putAt(to); settle(); if (to.depot) here = undefined; /* in the garage, no longer on the ECP */ obu.go('home'); clearNear(traffic, now.p.x, now.p.z, 60); clearNear(town, now.p.x, now.p.z, 60); apply(); paused = !!document.querySelector('dialog[open]'); canvas.focus();
  };
  let driven = false;
  const begin = () => { goOnline(); if (!input.tilt.refused) void useTilt(); goFull(); shell.hideMenu(); driven = true; if (!gone) ignition.turn(ride.power); $('play').hidden = false; playing = true; paused = false; canvas.focus(); };
  for (const e of ['pointerdown', 'keydown'] as const) addEventListener(e, () => { if (playing) startSound(); });
  const drive = () => { begin(); startSound(); };
  /** Starts the tutorial mission: on a fresh player's first Drive, and from the main menu and the pause menu. */
  const startTutorial = () => {
    if (!tutoring()) lesson.home = playing && !race ? { ...last } : spawn;
    if (race) leave();
    if (garage.isOpen) shutGarage();
    if (photo.on) photo.stop();
    for (const d of document.querySelectorAll<HTMLDialogElement>('dialog[open]')) d.close();
    tutor?.cancel(); goOffline(); clearGps(); keepTutorialFlag('open');
    toLesson(0); clearNear(traffic, now.p.x, now.p.z, 140); clearNear(town, now.p.x, now.p.z, 140);
    tutor?.start(); apply(); begin(); startSound();
  };
  hooks.play = () => { if (!params.has('road') && isFresh(tutorialFlag(), tally.stats.metres)) { startTutorial(); return; } if (driven) putAt(spawn); void drive(); };
  hooks.continue = () => driven ? { label: here ? describe(net, here.strip, here.i).name : undefined, run: () => void drive() } : null;
  hooks.menu = () => [{ id: 'home', label: 'Home', run: () => shell.menu() }, { id: 'race', label: 'Race', run: choose }, { id: 'garage', label: 'Garage', run: () => { startSound(); openGarage(); } }, { id: 'versus', label: 'Versus', run: () => void goVersus() }, { id: 'tutorial', label: 'Tutorial', run: startTutorial }, { id: 'boards', label: 'Leaderboards', run: () => boards.open() }, { id: 'stats', label: 'Stats', run: () => tally.open() }];
  hooks.onMenu = () => { playing = false; paused = true; tutor?.cancel(); $('play').hidden = true; input.clear(); goOffline(); };
  /** The form for bug reports and suggestions. */
  const feedback = new FeedbackForm(() => [`Vehicle: ${ride.id}`, ...(driven ? [`Place: ${here ? `${here.strip.id} at ${Math.round(here.s)} m` : 'off the road'}, map ${Math.round(now.p.x)} ${Math.round(now.p.z)}`] : []), device()].join('\n'));
  /** Opens a dialog from the pause menu and goes back there when it closes, unless a versus race has begun meanwhile. */
  const fromPause = (open: () => Promise<unknown>) => { hooks.pause!.stop!(); void open().then(() => { if (playing && paused) shell.pause(); }); };
  hooks.pause = { can: () => playing, stop: () => { paused = true; input.clear(); }, go: () => { if (!playing) return; goFull(); paused = false; canvas.focus(); }, quit: () => { leave(); clearNear(traffic, now.p.x, now.p.z, 45); clearNear(town, now.p.x, now.p.z, 45); if (shell.bare) location.href = '/'; else shell.menu(); },
    get restart() { return race && !race.versus ? () => { if (race) enter(race.course); } : undefined; },
    extra: () => [...(race ? [{ label: 'Leave race', run: () => leave() }] : [{ label: 'Race', run: choose }, { label: 'Versus', run: () => void goVersus() }, { label: tutoring() ? 'Restart tutorial' : 'Tutorial', run: startTutorial }, ...(inYard && !lobby.picks ? [] : [{ label: 'Garage', run: () => { if (inYard) { $('lobby-garage').click(); return; } tutor?.cancel(); paused = true; void inTown('garage').then(at => { putAt(at); clearNear(traffic, now.p.x, now.p.z, 60); clearNear(town, now.p.x, now.p.z, 60); paused = !playing; canvas.focus(); }); } }])]), { label: 'Repair', run: repair }, { label: 'Photo', run: () => input.press.photo() }, { label: `Name: ${shownName()}`, run: () => fromPause(() => askName(true)) }, { label: 'Feedback', run: () => fromPause(() => feedback.open()) }] };
  $('menu-feedback').onclick = () => void feedback.open(); const me = $('menu-me'); me.hidden = false;
  const place = $<HTMLSelectElement>('place'), setup = $('front-setup'); setup.hidden = false; place.append(...PLACES.map(p => new Option(p.name, p.id))); place.value = params.has('road') ? '' : placeOf(settings.start).id;
  place.onchange = () => { settings.start = place.value; saveSettings(settings); const id = place.value; void inTown(id).then(at => { if (settings.start !== id || playing) return; spawn = at; putAt(at); settle(); traffic.populate(player(), true); driven = false; }); };
  const quick = document.createElement('button'); quick.id = 'quick-drive'; quick.type = 'button'; quick.textContent = 'Drive'; quick.onclick = () => hooks.play!();
  const dock = document.createElement('div'), dockName = document.createElement('h2'), notes = document.createElement('div'); dock.id = 'quick-dock'; notes.id = 'menu-notes'; dockName.textContent = 'Quick Drive'; dock.append(dockName, setup, quick); notes.append(para('For entertainment purposes only. Drive with care on real roads.'), para(...map0()));
  hooks.aside = () => [me, dock, notes];
  { const r = rideOf(params.get('ride') ?? settings.ride); if (r !== ride) { takeRide(r); putAt(spawn); settle(); } }
  void account.start();
  await shell.start(); if (params.has('garage')) openGarage(params.get('garage') || undefined); if (auto) begin(); else if (invite) void goVersus(invite);
}
boot().catch(e => { console.error(e); shell.fail(); $('cover').hidden = false; $('status').textContent = 'This browser could not start the 3D view. Try a current version of Chrome, Edge, Safari or Firefox with hardware acceleration turned on.'; });

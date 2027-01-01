import { DESIGNS, size, TAXI_MODELS, type Design, type Group, type Power } from '@thebooleanjulian/world/traffic/designs.ts';
import { RIVALS } from '@thebooleanjulian/world/traffic/rivals.ts';
import { FIRST, SIGNS, signOf } from '@thebooleanjulian/world/traffic/services.ts';
import { KINDS, RIDERS, type Kind, type Vehicle } from '@thebooleanjulian/world/traffic/traffic.ts';
import { CURVE, CURVE_REDLINE, GEARS, TUNER, type VehicleSpec } from '@thebooleanjulian/world/vehicle/spec.ts';
import { makeOf } from '@thebooleanjulian/world/audio/horns.ts';
import { OWN_HYBRID, OWN_VOICE, TAXI_ONLY, VARIANTS, type Variant } from './variants.ts';

/** The player's own car, with its own model, interior and crumple zones. Every other vehicle is drawn as traffic is. */
export const OWN = 'aldis-own', OWN_HYBRID_ID = `aldis-${OWN_HYBRID.key}`;
export const KIND_NAMES: Record<Group | 'race' | 'taxi' | 'sport', string> = { saloon: 'Saloons', suv: 'SUVs', mpv: 'MPVs', van: 'Vans and pickups', lorry: 'Lorries', bus: 'Buses', moto: 'Motorcycles', cycle: 'Bicycles', pmd: 'E-scooters', sport: 'Sports cars', race: 'Race cars', taxi: 'Taxis' };
/** One vehicle in the garage. design is null for the player's own car. */
import type { Cabin } from '@thebooleanjulian/world/vehicle/interior.ts';
import type { Class } from '../../shared/online.ts';
export interface Ride { id: string; name: string; group: keyof typeof KIND_NAMES; design: Design | null; paint?: number; taxi?: boolean; top?: number;
  /** Who makes it, the model without its maker, and what drives it: how the garage sorts it. */ make: string; model: string; trim: string; power: Power; variant?: Variant }
/** What the garage calls vehicles with no maker's name. */
export const NO_MAKE = 'Other';
const TRIMS: Record<Power, string> = { petrol: 'Petrol', hybrid: 'Hybrid', ev: 'Electric', diesel: 'Diesel', none: '' };
/** A ride in one of its model's powertrains, or as it comes. Its design is always the traffic's own, as the fleet draws only designs it knows: ask the ride, not the design, what drives it. */
const ride = (d: Design, r: { id: string; group: Ride['group']; name?: string } & Partial<Ride>, variant?: Variant): Ride => {
  const base = r.name ?? d.name, make = makeOf(base), power = variant?.power ?? d.power, trim = variant?.label ?? (d.sport ? TRIMS[power] : '');
  return { ...r, name: variant ? `${base} ${variant.label}` : base, make: make || NO_MAKE, model: make ? base.slice(make.length + 1) : base, trim, power, variant, design: d };
};
const design = (id: string) => DESIGNS.find(d => d.id === id)!;
/** The electric Konna has a nose of its own, so it is a design of its own; the garage lists it with the other Konnas. */
const KONNA_EV = 'konna_ev', named = (d: Design) => d.id === KONNA_EV ? design('konna').name : d.name, electric = VARIANTS.konna.find(v => v.power === 'ev')!;
/** Every model the traffic has as a taxi, in the colour most of them have. */
const TAXIS = TAXI_MODELS.map(({ id, colours }): Ride => { const d = design(id), v = id === KONNA_EV ? electric : TAXI_ONLY[id] ?? VARIANTS[id][0]; return ride(d, { id: `taxi-${id === KONNA_EV ? 'konna' : id}-${v.key}`, name: `${named(d)} Taxi`, group: 'taxi', taxi: true, paint: colours[0].hex }, v); });
export const RIDES: Ride[] = [
  { id: OWN, name: `${TUNER.name} 1.6L Petrol`, group: 'saloon', design: null, make: 'Doyoda', model: 'Aldis', trim: '1.6L Petrol', power: 'petrol' },
  { id: OWN_HYBRID_ID, name: `${TUNER.name} ${OWN_HYBRID.label}`, group: 'saloon', design: null, make: 'Doyoda', model: 'Aldis', trim: OWN_HYBRID.label, power: 'hybrid', variant: OWN_HYBRID },
  ...DESIGNS.filter(d => d.id !== 'aldis' && d.id !== KONNA_EV && !TAXI_ONLY[d.id]).flatMap((d): Ride[] => VARIANTS[d.id]?.map(v => ride(v === electric ? design(KONNA_EV) : d, { id: `${d.id}-${v.key}`, name: d.name, group: d.group }, v)) ?? [ride(d, { id: d.id, group: d.sport ? 'sport' : d.group })]),
  ...TAXIS,
  ...RIVALS.map((r): Ride => ({ ...ride(r.design, { id: r.design.id, group: 'race', paint: r.paint, top: r.top * 1.15 }), name: `${r.design.name}, ${r.name}'s race car`, trim: `${r.name}'s race car` })),
];
/** Times set in the starter car before 0.30.0, when it had more than twice the power. Only the leaderboards know it: nobody can drive it. */
export const LEGACY = 'aldis-legacy';
/** Until 0.33.0 a model came one way, with figures shared by its whole group. Its id, and what it was called; choosing it now gives the first of its powertrains. */
const BEFORE = new Map<string, { name: string; now: string }>([...DESIGNS.filter(d => VARIANTS[d.id]).map(d => [d.id, { name: d.name, now: d.id === 'aldis' ? OWN_HYBRID_ID : `${d.id}-${VARIANTS[d.id][0].key}` }] as const),
  ...([['pryus', 'pryus50-18h'], ['aldis', 'aldis-18h'], ['konna', 'konna-16h']] as const).map(([id, now]) => [`taxi-${id}`, { name: `${design(id).name} Taxi`, now: `taxi-${now}` }] as const),
  ['taxi-pryus-18h', { name: 'Doyoda Pryus Taxi 1.8L Hybrid', now: 'taxi-pryus50-18h' }], // until 0.41.0 the 1.8 taxi had the newer Pryus's body
  ['cyvic-15t', { name: 'Honta Cyvic 1.5L Turbo Petrol', now: 'cyvicfe-15t' }], ['vesel-15h', { name: 'Honta Vesel 1.5L Hybrid', now: 'vesel2-15h' }], ['vesel-15', { name: 'Honta Vesel 1.5L Petrol', now: 'vesel2-15' }], // until 0.42.0 the older bodies had the newer cars' engines
  ['hyace-30d', { name: 'Doyoda Hyace 3.0L Diesel', now: 'hyace-30dl' }], ['hyace-27', { name: 'Doyoda Hyace 2.7L Petrol', now: 'hyace-27l' }], // until 0.42.0 the Hyace was the short one with the low roof
  ['pryus-18h', { name: 'Doyoda Pryus 1.8L Hybrid', now: 'pryus-20h' }]]); // the workbook's Prius is the 2.0; until 0.38.0 the game had the 1.8
/** A vehicle's name on the leaderboards. A time set in a vehicle that drives differently now is marked (Legacy): see AGENTS.md. */
export const rideName = (id: string) => id === LEGACY ? `${TUNER.name} (Legacy)` : BEFORE.has(id) ? `${BEFORE.get(id)!.name} (Legacy)` : rideOf(id).name;
export const rideOf = (id: string) => RIDES.find(r => r.id === (BEFORE.get(id)?.now ?? id)) ?? RIDES[0];
/** What a race is driven in: the host's locked vehicle in a versus room, or the player's own choice. */
export const raceRide = (chosen: Ride, lock?: string) => lock ? rideOf(lock) : chosen;
/** The same vehicle as the traffic draws it: for the player's own car, which other players see from outside. */
export const asSeen = (r: Ride): Ride => r.design ? r : { ...r, design: design('aldis'), paint: 0xeeeeee };
/** Where the paint for it was kept while a model came one way: a colour chosen then still shows. */
export const coatBefore = (r: Ride) => !r.variant || !r.design ? '' : r.taxi ? `taxi-${r.design.id}` : r.design.id;
/** What it sounds like: a voice from the world package and the vehicle it belongs to, or null for silence. */
export const voiceOf = (r: Ride): string | null => r.variant?.voice ?? (r.id === OWN ? OWN_VOICE : r.power === 'none' ? null : r.power === 'ev' ? 'taycan' : specOf(r).engine);
/** The makes in the garage, the player's own first and the rest by name, each with its vehicles. */
export const MAKES: { name: string; rides: Ride[] }[] = [...new Set(RIDES.map(r => r.make))].sort((a, b) => Number(b === RIDES[0].make) - Number(a === RIDES[0].make) || Number(a === NO_MAKE) - Number(b === NO_MAKE) || a.localeCompare(b)).map(name => ({ name, rides: RIDES.filter(r => r.make === name) }));
/** Which leaderboard class a vehicle races in. */
export const classOf = (r: Ride): Class => r.group === 'race' || r.group === 'sport' ? 'race' : r.group === 'moto' || r.group === 'cycle' || r.group === 'pmd' ? 'two' : r.group === 'lorry' || r.group === 'bus' ? 'heavy' : r.power === 'ev' ? 'electric' : 'car';
/** Which cabin the driver sits in. */
export const cabinOf = (r: Ride): Cabin => { const d = r.design, p = r.power; return !d ? (p === 'hybrid' ? 'hybrid' : 'car') : r.group === 'race' ? 'race' : d.group === 'moto' ? 'moto' : d.group === 'cycle' || d.group === 'pmd' ? 'cycle' : d.group === 'bus' ? 'bus' : d.group === 'lorry' ? 'lorry' : p === 'ev' ? 'electric' : d.sport ? 'sport' : d.group === 'van' ? 'van' : p === 'hybrid' ? 'hybrid' : 'car'; };
export const kindOf = (d: Design): Kind => d.group === 'moto' ? RIDERS.moto : d.group === 'cycle' ? RIDERS.cycle : d.group === 'pmd' ? RIDERS.pmd : KINDS.find(k => k.id === d.group)!;

/** How each sort of vehicle goes: top speed (m/s), the pull in first gear (m/s2), grip, braking (m/s2), frontal drag area, and the height of its weight. Our own figures, chosen to feel right. */
const WAYS: Record<Group, { top: number; pull: number; grip: number; stop: number; drag: number; cg: number; steer: number }> = {
  saloon: { top: 52, pull: 5.5, grip: 1.05, stop: 11, drag: 0.72, cg: 0.47, steer: 0.58 }, suv: { top: 50, pull: 5.2, grip: 1, stop: 10.5, drag: 0.85, cg: 0.55, steer: 0.58 }, mpv: { top: 48, pull: 4.6, grip: 0.97, stop: 10, drag: 0.9, cg: 0.56, steer: 0.58 },
  van: { top: 42, pull: 4, grip: 0.93, stop: 9.5, drag: 1.2, cg: 0.6, steer: 0.62 }, lorry: { top: 27, pull: 2.6, grip: 0.82, stop: 7.5, drag: 4.5, cg: 0.9, steer: 0.68 }, bus: { top: 26, pull: 2.4, grip: 0.82, stop: 7, drag: 4.8, cg: 0.95, steer: 0.72 },
  moto: { top: 46, pull: 7, grip: 1.05, stop: 9.5, drag: 0.35, cg: 0.5, steer: 0.5 }, cycle: { top: 11, pull: 2.6, grip: 0.9, stop: 6, drag: 0.3, cg: 0.5, steer: 0.5 }, pmd: { top: 7, pull: 2.4, grip: 0.85, stop: 5.5, drag: 0.3, cg: 0.45, steer: 0.5 },
};
export const twoWheeled = (g: Group) => g === 'moto' || g === 'cycle' || g === 'pmd';
/** Which engine sound: an electric or pedalled vehicle has none of ENGINES. */
const engineOf = (d: Design, race: boolean) => d.power === 'ev' ? 'ev' : race ? 'i4t' : d.power === 'none' ? 'none' : d.group === 'lorry' || d.group === 'bus' ? 'diesel6' : 'i4';

/** An electric motor's pull against its speed, as parts of the most of each: all of it from standstill, then the same power at rising speed. */
const FLAT: [number, number][] = [[0, 1], [0.3, 1], [0.4, 0.75], [0.55, 0.545], [0.75, 0.4], [1, 0.3], [1.02, 0]];
/** A small diesel's pull: strong and early, then gone. */
const DIESEL: [number, number][] = [[0.18, 0.55], [0.36, 1], [0.55, 1], [0.8, 0.8], [0.95, 0.6], [1.02, 0.3]];
/** The driving figures of any vehicle: power, weight, top speed and driven wheels from its powertrain (variants.ts), the rest from its model's size and the sort of vehicle it is. */
export function specOf(r: Ride): VehicleSpec {
  if (r.id === OWN) return TUNER; const d = r.design ?? design('aldis'), v = r.variant, w = WAYS[d.group], b = d.body, { length, width, height } = size(d), kind = kindOf(d), race = r.group === 'race', sport = d.sport, ev = r.power === 'ev', hybrid = r.power === 'hybrid', two = twoWheeled(d.group);
  const axles = 'axles' in b && Array.isArray(b.axles) ? b.axles as number[] : null, wheelbase = 'wb' in b && typeof b.wb === 'number' ? b.wb : axles ? axles[axles.length - 1] - axles[0] : length * 0.62;
  const R = r.design ? Math.max(0.24, Math.min(0.55, b.r)) : TUNER.wheelRadius, mass = v ? v.kg : sport ? sport.mass : race ? 1200 : two ? kind.mass : Math.round(kind.mass * Math.max(0.6, Math.min(1.9, (length / kind.length) * (width / kind.width)))), heavy = d.group === 'lorry' || d.group === 'bus', diesel = heavy && !ev, small = r.power === 'diesel' && !heavy, redline = ev ? (heavy ? 9000 : 16000) : race ? 7600 : diesel ? 2800 : small ? 4600 : hybrid && v ? 5600 : d.group === 'moto' ? 9500 : sport ? 8000 : 6600, top = v ? v.top / 3.6 : sport?.top ?? r.top ?? w.top, gears = ev ? [1] : GEARS;
  // Geared so that the redline in top is a little past the top speed, with as much torque as the pull in first gear needs.
  const finalDrive = (redline * R) / (top * (v ? 1.03 : 1.06) * 9.5493 * gears[gears.length - 1]), pull = race ? 8.4 : ev ? (heavy ? 3.1 : two ? w.pull * 1.15 : d.group === 'van' ? 6.2 : 9.2) : w.pull * (hybrid ? 1.12 : 1), kw = v?.kw ?? sport?.power, torque = kw ? (kw * 9549) / Math.max(...(ev ? FLAT.map(([at, t]) => at * redline * t) : small ? DIESEL.map(([at, t]) => (at > 1 ? 0 : at * redline * t)) : CURVE.map(([rpm, t]) => (rpm * redline / CURVE_REDLINE) * (t / 400)))) : (mass * pull * R) / (gears[0] * finalDrive * TUNER.efficiency), k = redline / CURVE_REDLINE, grip = race ? 1.2 : sport ? 1.24 : w.grip;
  const shell = r.design ? {} : { wheelbase: TUNER.wheelbase, track: TUNER.track, wheelRadius: TUNER.wheelRadius, cgHeight: TUNER.cgHeight, body: TUNER.body, shape: TUNER.shape }; // the player's own car has one body, whatever drives it
  return { id: r.id, name: r.name, mass, wheelbase: Math.max(1.0, wheelbase), track: two ? 0.9 : width * 0.86, wheelRadius: R, cgHeight: sport ? 0.42 : w.cg, body: { width, height, length },
    spring: 36.5 * mass, damper: 3.333 * mass, travel: TUNER.travel, gripFront: grip, gripRear: grip * 1.06, stiffness: 11,
    torque: ev ? FLAT.map(([at, t]): [number, number] => [at * redline, t * torque]) : small ? DIESEL.map(([at, t]): [number, number] => [at * redline, t * torque]) : hybrid ? CURVE.map(([rpm, t]): [number, number] => [rpm * k, (Math.max(t, rpm < 3000 ? 385 : 0) / 400) * torque]) : CURVE.map(([rpm, t]): [number, number] => [rpm * k, (t / 400) * torque]), motor: ev ? 'electric' : hybrid ? 'hybrid' : undefined, regen: ev ? (heavy ? 1.3 : 2.1) : hybrid ? 1.2 : undefined, idle: diesel ? 600 : ev || r.power === 'none' ? 0 : d.group === 'moto' ? 1300 : 800, redline, gears, reverse: 3.3, finalDrive, efficiency: TUNER.efficiency, driveRear: v ? v.rear : sport ? sport.rear : heavy || race || two ? 1 : ev ? 0.5 : 0.4,
    brakeForce: mass * (sport ? 13 : w.stop), brakeFront: 0.6, dragArea: sport ? 0.62 : w.drag, downforce: race ? 0.8 : sport ? 0.5 : 0.1, steerMax: w.steer, steerRate: heavy ? 2.4 : 3.2, stability: sport ? 0.75 : 0.6, engine: sport?.engine ?? engineOf(d, race), shape: heavy || d.group === 'van' ? 'box' : two ? 'thin' : 'car', ...shell };
}

/** A vehicle for the fleet to draw where the player is, or in the garage: just enough of one, with the traffic's fields it never uses left out. */
export function standIn(r: Ride): Vehicle {
  const d = r.design!, s = size(d), bus = d.body.type === 'bus' ? d.body : null;
  return { id: -7, kind: kindOf(d), model: d, tint: 0.31, paint: r.paint, x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0, vx: 0, vz: 0, speed: 0, accel: 0, nod: 0, rolled: 0, braking: false, loose: false, hazard: false, signal: 0, lit: false, beams: false, length: s.length, width: s.width,
    sign: bus ? (bus.school || bus.hire ? signOf(d) : Math.max(FIRST, SIGNS.findIndex(o => o.no === (bus.decks === 2 ? '168' : '858')))) : undefined, ad: d.group === 'van' || d.group === 'lorry' ? 1 : undefined, taxi: r.taxi ? { paint: r.paint!, hired: false, stopAt: null, wait: 0 } : undefined } as unknown as Vehicle;
}

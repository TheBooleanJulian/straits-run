import { ratings, sprint, topSpeed, kilowatts, type Rating } from '@thebooleanjulian/world/vehicle/ratings.ts';
import type { VehicleSpec } from '@thebooleanjulian/world/vehicle/spec.ts';
import { KIND_NAMES, MAKES, type Ride } from './garage.ts';

/** How the garage finds its way round the vehicles: makers or types, then the models of one, then what drives the model. No page here, so it can be tested. */
export interface Model { name: string; rides: Ride[] }

/** A maker's name as its emblem's file is called: public/emblems/<slug>.svg. */
export const slugOf = (make: string) => make.toLowerCase().replace(/[^a-z0-9]/g, '-');

/** What the player sorts the garage by. */
export type Sort = 'make' | 'type';
export type Type = Ride['group'] | 'emergency';
/** The types in the order the garage shows them. */
const TYPES: [Type, string][] = [['saloon', KIND_NAMES.saloon], ['suv', KIND_NAMES.suv], ['emergency', 'Emergency and army'], ...(['bus', 'taxi', 'mpv', 'sport', 'race', 'van', 'lorry', 'moto', 'cycle', 'pmd'] as const).map((k): [Type, string] => [k, KIND_NAMES[k]])];
/** Older than the world package's mark for police, fire and army vehicles, and without it. */
const RESCUE = new Set(['ambul', 'fireeng']);
/** Every vehicle has one type. A patrol car is found with the fire engines, not with the saloons. */
export const typeOf = (r: Ride): Type => r.design && (r.design.service || RESCUE.has(r.design.id)) ? 'emergency' : r.group;

/** One tile of the garage's grid: a maker or a type, and its vehicles. */
export interface Section { id: string; name: string; rides: Ride[] }
const ALL = MAKES.flatMap(m => m.rides), SECTIONS: Record<Sort, Section[]> = { make: MAKES.map(m => ({ id: m.name, ...m })), type: TYPES.map(([id, name]) => ({ id, name, rides: ALL.filter(r => typeOf(r) === id) })).filter(t => t.rides.length) };
export const sectionsOf = (sort: Sort) => SECTIONS[sort];
/** The tile a vehicle is found under. */
export const sectionOf = (r: Ride, sort: Sort): string => sort === 'make' ? r.make : typeOf(r);

/** A maker's or a type's models in the garage's order, each with every way it can be driven. */
export function modelsOf(id: string, sort: Sort = 'make'): Model[] {
  const by = new Map<string, Model>(); for (const r of SECTIONS[sort].find(s => s.id === id)?.rides ?? []) { const key = `${r.make}/${r.model}`, m = by.get(key); if (m) m.rides.push(r); else by.set(key, { name: r.model, rides: [r] }); }
  return [...by.values()];
}
/** Where a vehicle's model stands among its maker's, or its type's. */
export const placeOf = (r: Ride, sort: Sort = 'make') => { const models = modelsOf(sectionOf(r, sort), sort); return { models, at: models.findIndex(m => m.rides.includes(r)) }; };
/** The next model there (d = 1) or the one before (-1), round and round. */
export const nextModel = (r: Ride, d: number, sort: Sort = 'make'): Ride => { const { models, at } = placeOf(r, sort); return models[(at + d + models.length) % models.length].rides[0]; };

/** A stay in the garage. Looking at a vehicle puts the player on it, so that it can be shown; only driving it makes it theirs. */
export class Visit {
  private had: Ride | null = null; private game: { on(): Ride; take(r: Ride): void; save(r: Ride): void };
  constructor(game: Visit['game']) { this.game = game; }
  start() { this.had = this.game.on(); }
  /** Leaves in the vehicle driven, or, however else the player leaves, in the one they came with. */
  end(driven?: Ride) { const r = driven ?? this.had; this.had = null; if (r && r !== this.game.on()) this.game.take(r); if (driven) this.game.save(driven); }
}

/** Where an arrow key goes in a grid that fills its columns from top to bottom. */
export function gridStep(at: number, key: string, rows: number, count: number): number {
  const to = key === 'ArrowRight' ? at + rows : key === 'ArrowLeft' ? at - rows : key === 'ArrowDown' ? at + 1 : key === 'ArrowUp' ? at - 1 : key === 'Home' ? 0 : key === 'End' ? count - 1 : at;
  if (to >= count) return key === 'ArrowRight' && Math.floor(at / rows) < Math.floor((count - 1) / rows) ? count - 1 : at; // the last column may be short
  return to < 0 ? at : to;
}

/** The five bars, each with the figure behind it where there is one a player would know. All worked out from the figures it is driven with. */
export function figures(r: Ride, s: VehicleSpec): { name: Rating; label?: string; value: number; text: string }[] {
  const q = ratings(s), out = (n: Rating) => `${q[n]}/10`, kw = kilowatts(s), quick = topSpeed(s) * 3.6 * 0.8 >= 60; // a slower one never gets to 60 km/h in the time sprint() gives
  return [{ name: 'Power', value: q.Power, text: r.power === 'none' ? out('Power') : `${Math.round(kw)} kW` }, { name: 'Acceleration', value: q.Acceleration, ...(quick ? { label: '0-60 km/h', text: `${sprint(s).toFixed(1)} s` } : { text: out('Acceleration') }) },
    { name: 'Top speed', value: q['Top speed'], text: `${Math.round((topSpeed(s) * 3.6) / 5) * 5} km/h` }, { name: 'Handling', value: q.Handling, text: out('Handling') }, { name: 'Braking', value: q.Braking, text: out('Braking') }];
}

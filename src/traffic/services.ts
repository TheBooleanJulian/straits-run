import { DESIGNS, type Design } from './designs.ts';
import type { Strip } from '../roads/strip.ts';

/**
 * The public bus services on every road, from the route relations of OpenStreetMap (tools/build-buses.ts writes the file). services: number, where it goes, and 1 if it runs
 * with single-deckers only. roads: by place in the expressway network's list, [service, from, to] in metres along it. streets: services by street id, with - for against the street's own direction.
 */
export interface BusFile { services: [no: string, to: string, single: 0 | 1][]; roads: Record<string, [service: number, from: number, to: number][]>; streets: Record<string, number[]> }
/** Every sign a bus can show: those of buses on no public service, then one for each service and direction, once they are loaded. */
export const SIGNS: { no: string; text: string }[] = [{ no: '', text: 'SCHOOL BUS' }, { no: '', text: 'PRIVATE HIRE' }, { no: '', text: 'OFF SERVICE' }];
export const SCHOOL = 0, HIRE = 1, OFF = 2, FIRST = 3;
/** Peak-hour, express and short-trip services run far fewer trips than the all-day ones. */
const often = (no: string) => /^6[4-9]\d/.test(no) || /[A-Za-z]$/.test(no) ? 0.15 : 1;
const PUBLIC = DESIGNS.filter(d => d.body.type === 'bus' && !d.body.school && !d.body.hire), OTHERS = DESIGNS.filter(d => d.body.type === 'bus' && (d.body.school || d.body.hire));
const ALL = DESIGNS.filter(d => d.body.type === 'bus');
const draw = (list: Design[], r: number) => { let at = r * list.reduce((a, d) => a + d.weight, 0); for (const d of list) if ((at -= d.weight) < 0) return d; return list[list.length - 1]; };

export class Buses {
  private file: BusFile; private index: Map<Strip, number>;
  constructor(file: BusFile, strips: Strip[]) { this.file = file; this.index = new Map(strips.map((s, i) => [s, i])); SIGNS.length = FIRST; for (const [no, to] of file.services) SIGNS.push({ no, text: to }); }
  /** The services at a place: on a street, those that drive it in this direction. */
  at(st: Strip, s: number, dir: 1 | -1 = 1): number[] { if (st.street) return this.file.streets[(dir < 0 ? '-' : '') + st.id.replace('street ', '')] ?? []; const i = this.index.get(st); return i === undefined ? [] : (this.file.roads[i] ?? []).filter(r => s >= r[1] && s <= r[2]).map(r => r[0]); }
  runs(service: number, st: Strip, s: number, dir: 1 | -1 = 1): boolean { return this.at(st, s, dir).includes(service); }
  /** One of the services here, those with more trips more often. r: 0 to 1. */
  pick(list: number[], r: number): number { const w = list.map(k => often(this.file.services[k][0])); let at = r * w.reduce((a, b) => a + b, 0); for (let i = 0; i < list.length; i++) if ((at -= w[i]) < 0) return list[i]; return list[list.length - 1]; }
  /** A bus that this service may use. */
  model(service: number, r: number): Design { return draw(this.file.services[service][2] ? PUBLIC.filter(d => d.body.type === 'bus' && d.body.decks === 1) : PUBLIC, r); }
}
/** A coach, a minibus or a school bus: these may be on any road. */
export const otherBus = (r: number): Design => draw(OTHERS, r);
export const signOf = (d: Design) => d.body.type !== 'bus' ? OFF : d.body.school ? SCHOOL : d.body.hire ? HIRE : OFF;
/** What to put on a road where a bus is wanted: one of the services that really runs there, or a coach or school bus. r, q: 0 to 1. */
export function busFor(buses: Buses | null, st: Strip, s: number, r: number, q: number, dir: 1 | -1 = 1): { model: Design; sign: number; service?: number } {
  if (!buses) { const model = draw(ALL, r); return { model, sign: signOf(model) }; } /* the menu's road is no real one */ const list = buses.at(st, s, dir); if (!list.length || (q * 7.3) % 1 < 0.25) { const model = otherBus(r); return { model, sign: signOf(model) }; } const service = buses.pick(list, q); return { model: buses.model(service, r), sign: FIRST + service, service };
}

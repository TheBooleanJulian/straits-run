import { ratings, topSpeed } from '@thebooleanjulian/world/vehicle/ratings.ts';
import { KIND_NAMES, rideOf, RIDES, specOf, type Ride } from '../vehicle/garage.ts';

/** The figures under a vehicle's picker. */
export const mountFacts = (r: Ride) => { const s = specOf(r), n = ratings(s); return `Top speed ${Math.round((topSpeed(s) * 3.6) / 5) * 5} km/h. Acceleration ${n.Acceleration}, handling ${n.Handling}, braking ${n.Braking} out of 10.`; };

/** The choice of vehicle to race in: a list beside the races, and its name in the versus room, where it is chosen in the garage. Both show the same one. */
export class Mount {
  private picks = [...document.querySelectorAll<HTMLSelectElement>('.mount-pick')]; private facts = [...document.querySelectorAll('.mount-facts')]; private names = [...document.querySelectorAll('.mount-name')];
  constructor(first: string, changed: (r: Ride) => void) {
    for (const p of this.picks) { const groups = new Map<string, HTMLOptGroupElement>(); for (const r of RIDES) { let g = groups.get(r.group); if (!g) { groups.set(r.group, (g = document.createElement('optgroup'))); g.label = KIND_NAMES[r.group]; } g.append(new Option(r.name, r.id)); }
      p.append(...['race', 'sport'].flatMap(k => groups.get(k) ?? []), ...[...groups].filter(([k]) => k !== 'race' && k !== 'sport').map(([, g]) => g)); p.onchange = () => { this.set(p.value); changed(this.ride); }; }
    this.set(first);
  }
  get ride() { return rideOf(this.picks[0].value); }
  set(id: string) { const r = rideOf(id); for (const p of this.picks) p.value = r.id; for (const n of this.names) n.textContent = r.name; for (const f of this.facts) f.textContent = mountFacts(r); }
}

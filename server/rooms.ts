// Versus races: public rooms inside one shared world. Anyone there sees them, enters one, and its host starts the race. In memory only.
import { CODE_CHARS, CODE_LENGTH, LENGTHS, quickest, ROOM_MOST, type Room, type Skies, type ToClient, type ToServer } from '../shared/online.ts';
import { RIDE_IDS } from '../shared/rides.ts';

/** From the host's start to "Go", and how long the rest get once the first is home (ms). */
export const WAIT = 9000, LATE = 120_000; const /** Nobody races longer than this. */ LONGEST = 40 * 60_000, ROOMS = 12;
interface Live { id: number; code: string; course: string; skies?: Skies; lock?: string; host: number; in: number[]; go: number | null; first: number | null; racing: Map<number, number | null>; last: Room['last']; names: Map<number, string>; /** What the race under way must be driven in, whatever the host picks for the next. */ held?: string }
type Name = (id: number) => string;
const makeCode = () => { const bytes = crypto.getRandomValues(new Uint8Array(CODE_LENGTH)); return [...bytes].map(b => CODE_CHARS[b % CODE_CHARS.length]).join(''); };
export class Rooms {
  private live = new Map<number, Live>(); private next = 1; private say: (id: number, m: ToClient) => void; private all: () => Iterable<number>; private name: Name; private seat: (id: number, ride: string) => void;
  constructor(say: (id: number, m: ToClient) => void, all: () => Iterable<number>, name: Name, seat: (id: number, ride: string) => void) { this.say = say; this.all = all; this.name = name; this.seat = seat; }
  private of(id: number) { for (const r of this.live.values()) if (r.in.includes(id)) return r; return null; }
  private newCode() { let code: string; do code = makeCode(); while ([...this.live.values()].some(r => r.code === code)); return code; }
  /** Does this world hold the room with this invite code? */
  has(code: string) { for (const r of this.live.values()) if (r.code === code) return true; return false; }
  /** The vehicle this player must stay in: that of the race they are still driving, or else the one their room is locked to. */
  held(id: number) { const r = this.of(id); return (r && (r.racing.get(id) === null ? r.held : r.lock)) ?? null; }
  /** Puts everyone in a locked room into its vehicle, whatever their page says they drive. */
  private enforce(r: Live) { for (const id of r.in) { const ride = this.held(id); if (ride) this.seat(id, ride); } }
  /** The rooms as this player may see them: a room's invite code is for those in it to pass on. */
  private list(to: number): Room[] { return [...this.live.values()].map(r => ({ id: r.id, ...(r.in.includes(to) && { code: r.code }), course: r.course, ...(r.skies && { skies: r.skies }), ...(r.lock && { lock: r.lock }), host: r.host, in: [...r.in], racing: r.go !== null, home: [...r.racing].flatMap(([id, ms]): [number, number][] => ms === null ? [] : [[id, ms]]), last: r.last })); }
  private tell() { for (const id of this.all()) this.say(id, { t: 'rooms', list: this.list(id) }); }
  /** What a newcomer needs to know. */
  greet(id: number) { if (this.live.size) this.say(id, { t: 'rooms', list: this.list(id) }); }
  hear(id: number, m: Extract<ToServer, { t: 'open' | 'enter' | 'exit' | 'go' | 'done' | 'lock' }>, now: number) {
    const mine = this.of(id);
    if (m.t === 'open') { if (mine || this.live.size >= ROOMS || !Object.hasOwn(LENGTHS, m.course)) return; const r: Live = { id: this.next++, code: this.newCode(), course: m.course, ...(m.skies && { skies: m.skies }), host: id, in: [id], go: null, first: null, racing: new Map(), last: [], names: new Map() }; this.live.set(r.id, r); this.tell(); }
    else if (m.t === 'enter') { if (mine) return; const r = 'code' in m ? [...this.live.values()].find(q => q.code === m.code) : this.live.get(m.room); if (!r || r.in.length >= ROOM_MOST) { if ('code' in m) this.say(id, { t: 'shut', code: m.code, why: r ? 'full' : 'gone' }); return; } r.in.push(id); this.enforce(r); this.tell(); }
    else if (m.t === 'exit') this.leave(id, now);
    else if (m.t === 'lock') { if (!mine || mine.host !== id || (m.ride !== null && !RIDE_IDS.has(m.ride)) || (m.ride ?? undefined) === mine.lock) return; if (m.ride === null) delete mine.lock; else mine.lock = m.ride; this.enforce(mine); this.tell(); }
    else if (m.t === 'go') { if (!mine || mine.host !== id || mine.go !== null || mine.in.length < 2) return; mine.go = now + WAIT; mine.held = mine.lock; mine.first = null; mine.last = []; mine.racing = new Map(mine.in.map(q => [q, null])); mine.names = new Map(mine.in.map(q => [q, this.name(q)])); /* kept, as a finisher may have left by the end */ mine.in.forEach((q, slot) => this.say(q, { t: 'grid', course: mine.course, slot, field: mine.in, wait: WAIT, ...(mine.skies && { skies: mine.skies }), ...(mine.lock && { lock: mine.lock }) })); this.tell(); }
    else if (mine && mine.go !== null && mine.racing.get(id) === null) { /* The server's own clock says how long it took. */ const ms = now - mine.go; if (ms < quickest(mine.course)) return; mine.racing.set(id, ms); this.enforce(mine); mine.first ??= now; this.settle(mine); this.tell(); }
  }
  /** Out of the room, and out of its race. */
  leave(id: number, _now = 0) { const r = this.of(id); if (!r) return; r.in = r.in.filter(q => q !== id); if (r.racing.get(id) === null) r.racing.delete(id); if (!r.in.length) this.live.delete(r.id); else { if (r.host === id) { r.host = r.in[0]; /* the one here longest */ delete r.lock; /* it was the old host's vehicle */ r.code = this.newCode(); /* the old host's links die with their place, so nobody they once asked can turn up later and inherit the room */ } this.settle(r); } this.tell(); }
  /** Ends a race once everyone still in it is home. */
  private settle(r: Live, late = false) {
    if (r.go === null || (!late && [...r.racing.values()].some(ms => ms === null))) return; r.last = [...r.racing].sort((a, b) => (a[1] ?? Infinity) - (b[1] ?? Infinity)).map(([id, ms]) => [r.names.get(id)!, ms]); r.go = r.first = null; r.racing = new Map(); this.enforce(r);
  }
  tick(now: number) { let changed = false; for (const r of this.live.values()) if (r.go !== null && ((r.first !== null && now - r.first > LATE) || now - r.go > LONGEST)) { this.settle(r, true); changed = true; } if (changed) this.tell(); }
}

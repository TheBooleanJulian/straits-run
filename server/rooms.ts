// Versus races: rooms inside one shared world. Anyone there sees the public ones and may enter; a private one is known only to those in it and opens only to its code. The host starts the race. In memory only.
import { CODE_CHARS, CODE_LENGTH, LENGTHS, quickest, ROOM_MOST, type Room, type Skies, type ToClient, type ToServer } from '../shared/online.ts';
import { RIDE_IDS } from '../shared/rides.ts';

/** From the host's start to "Go", and how long the rest get once the first is home (ms). */
export const WAIT = 9000, LATE = 120_000; const /** Nobody races longer than this. */ LONGEST = 40 * 60_000, ROOMS = 12;
interface Live { id: number; code: string; course: string; skies?: Skies; lock?: string; private?: boolean; closed?: boolean; /** Put out by the host. */ barred: Set<number>; host: number; in: number[]; go: number | null; first: number | null; racing: Map<number, number | null>; last: Room['last']; names: Map<number, string>; /** What the race under way must be driven in, whatever the host picks for the next. */ held?: string }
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
  /** The room whose yard this player may be in: a private one, and not while they still have its race to drive. 0: none. */
  yard(id: number) { const r = this.of(id); return r?.private && r.racing.get(id) !== null ? r.id : 0; }
  /** Puts everyone in a locked room into its vehicle, whatever their page says they drive. */
  private enforce(r: Live) { for (const id of r.in) { const ride = this.held(id); if (ride) this.seat(id, ride); } }
  /** The rooms as this player may see them: a room's invite code is for those in it to pass on. */
  private list(to: number): Room[] { return [...this.live.values()].filter(r => !r.private || r.in.includes(to)).map(r => ({ id: r.id, ...(r.private && { private: true as const }), ...(r.closed && { closed: true as const }), ...(r.in.includes(to) && { code: r.code }), course: r.course, ...(r.skies && { skies: r.skies }), ...(r.lock && { lock: r.lock }), host: r.host, in: [...r.in], racing: r.go !== null, home: [...r.racing].flatMap(([id, ms]): [number, number][] => ms === null ? [] : [[id, ms]]), last: r.last })); }
  private tell() { for (const id of this.all()) this.say(id, { t: 'rooms', list: this.list(id) }); }
  /** What a newcomer needs to know. */
  greet(id: number) { if (this.live.size) this.say(id, { t: 'rooms', list: this.list(id) }); }
  hear(id: number, m: Extract<ToServer, { t: 'open' | 'enter' | 'exit' | 'go' | 'done' | 'lock' | 'set' | 'kick' }>, now: number) {
    const mine = this.of(id), host = mine && mine.host === id ? mine : null;
    if (m.t === 'open') { if (mine || this.live.size >= ROOMS || !Object.hasOwn(LENGTHS, m.course)) return; const r: Live = { id: this.next++, code: this.newCode(), course: m.course, ...(m.skies && { skies: m.skies }), private: m.private, barred: new Set(), host: id, in: [id], go: null, first: null, racing: new Map(), last: [], names: new Map() }; this.live.set(r.id, r); this.tell(); }
    else if (m.t === 'enter') { if (mine) return; const coded = 'code' in m, r = coded ? [...this.live.values()].find(q => q.code === m.code) : this.live.get(m.room), why = !r ? 'gone' : r.closed || r.barred.has(id) ? 'closed' : r.in.length >= ROOM_MOST ? 'full' : null; if (!r || why || (r.private && !coded)) { if (coded && why) this.say(id, { t: 'shut', code: m.code, why }); return; } r.in.push(id); this.enforce(r); this.tell(); }
    else if (m.t === 'exit') this.leave(id, now);
    else if (m.t === 'set') { if (!host) return; if (m.private !== undefined) host.private = m.private; if (m.closed !== undefined) host.closed = m.closed; if (!host.private) { host.closed = false; host.barred.clear(); } if (host.go === null) { /* a race under way keeps the route it is timed on */ if (m.course) host.course = m.course; if (m.skies) host.skies = m.skies; } this.tell(); }
    else if (m.t === 'kick') { if (!host?.private || m.id === id || !host.in.includes(m.id)) return; host.barred.add(m.id); host.code = this.newCode(); /* or they would be back with the old one on a new connection */ this.say(m.id, { t: 'out' }); this.leave(m.id); }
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

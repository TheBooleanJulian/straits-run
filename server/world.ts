// One shared world: who is in it, where they are, and who needs to hear about whom. No sockets here, so it can be tested on its own.
import { Rooms } from './rooms.ts';
import { atYard, cleanChat, type Goods, type State, type ToClient, type ToServer } from '../shared/online.ts';

export const MOST = 40;
/** Vehicles this close (metres) are sent every beat; everyone else is a dot on the map, sent every FAR_EVERY beats. */
const NEAR = 900, FAR_EVERY = 20, /** Traffic is told to players this close to whoever runs it. */ SHARE = 1700, /** A report can't be from further than this from now (ms). */ SKEW = 2000, /** Someone who has said nothing for this long has gone (ms). */ QUIET = 20_000;
export const BEAT = 66;
/** Chat: a player may save up this many lines, and earns one back every so often (ms). */
const LINES = 4, LINE_EVERY = 2500;
interface Player { id: number; name: string; ride: string; at: State | null; w: number; heard: number; news: boolean; colour: number; finish: number; lines: number; lineAt: number; page?: string; /** The room whose yard they are in; 0: on the road with everyone else. Players see only those in the same place. */ yard: number }
const card = (p: Player): [number, string, string, number, number] => [p.id, p.name, p.ride, p.colour, p.finish];

export class World {
  private players = new Map<number, Player>(); private rooms: Rooms; private beat = 0; /** Connections given up by their page, to be cut off. */ private stale: number[] = []; private say: (id: number, m: ToClient) => void;
  constructor(say: (id: number, m: ToClient) => void) { this.say = say; this.rooms = new Rooms(say, () => this.players.keys(), id => this.players.get(id)?.name ?? '', (id, ride) => { const p = this.players.get(id); if (p && p.ride !== ride) { p.ride = ride; this.tell(p); } }); }
  get size() { return this.players.size; }
  /** Whether a versus room with this invite code is open here, so a link can be sent to the right world. */
  hasRoom(code: string) { return this.rooms.has(code); }
  join(m: Extract<ToServer, { t: 'join' }>, now: number, id: number): boolean {
    /* the same page on a new connection: its old one is dead, and would stand about as a second player until it had been quiet long enough */ if (m.page) for (const q of [...this.players.values()]) if (q.page === m.page) { this.stale.push(q.id); this.leave(q.id); }
    if (this.players.size >= MOST) return false; const p: Player = { id, name: m.name, ride: m.ride, at: null, w: 0, heard: now, news: false, colour: m.colour, finish: m.finish, lines: LINES, lineAt: now, yard: 0, ...(m.page && { page: m.page }) };
    this.players.set(p.id, p); this.say(p.id, { t: 'welcome', id: p.id, most: MOST, now }); const rest = [...this.players.values()].filter(q => q !== p); if (rest.length) this.say(p.id, { t: 'who', list: rest.map(card) }); this.tell(p); this.rooms.greet(p.id); return true;
  }
  private tell(p: Player) { for (const q of this.players.values()) if (q !== p) this.say(q.id, { t: 'who', list: [card(p)] }); }
  hear(id: number, m: ToServer, now: number) { const p = this.players.get(id); if (!p) return; p.heard = now; if (m.t === 'ride') { /* in a room locked to one vehicle, no other is taken */ const held = this.rooms.held(id); if (held && m.ride !== held) m = { ...m, ride: p.ride }; } if (m.t === 'yard') return this.put(p, m.on ? this.rooms.yard(id) : 0); if (m.t === 'at') { if (atYard(m.s[0], m.s[2]) !== !!p.yard) return; /* sent before word of the move had reached them, or made up */ p.at = m.r ? [m.s[0], m.s[1], m.s[2], m.s[3], m.s[4], m.s[5], m.s[6], m.r] : m.s; p.w = Math.max(now - SKEW, Math.min(now + 50, Math.round(m.w))); p.news = true; if (m.c || m.k || m.g || m.x) this.carry(p, m); } else if (m.t === 'ping') this.say(id, { t: 'pong', c: m.c, now }); else if (m.t === 'ride' && (m.ride !== p.ride || m.colour !== p.colour || m.finish !== p.finish || (m.name && m.name !== p.name))) { p.ride = m.ride; p.name = m.name ?? p.name; p.colour = m.colour; p.finish = m.finish; this.tell(p); } else if (m.t === 'say') this.pass(p, m.text, now); else if (m.t !== 'ride' && m.t !== 'join') this.rooms.hear(id, m, now); }
  /** Puts a player in a room's yard, or back on the road (0). Those they leave behind, and they themselves, lose sight of each other at once. */
  private put(p: Player, yard: number) { if (p.yard === yard) return; const left = [...this.players.values()].filter(q => q !== p && q.yard === p.yard); p.yard = yard; p.at = null; p.news = false; for (const q of left) this.say(q.id, { t: 'hid', list: [p.id] }); if (left.length) this.say(p.id, { t: 'hid', list: left.map(q => q.id) }); }
  /** Passes on how the traffic this player runs is doing, to those who might see it. */
  private carry(p: Player, { c, k, g, x }: Goods) { const m: ToClient = { t: 'cars', from: p.id, w: p.w, ...(c && { c }), ...(k && { k }), ...(g && { g }), ...(x && { x }) }; for (const q of this.players.values()) if (q !== p && q.at && q.yard === p.yard && Math.hypot(q.at[0] - p.at![0], q.at[2] - p.at![2]) < SHARE) this.say(q.id, m); }
  /** Passes a chat line on to everyone, its writer included. Nothing is kept. */
  private pass(p: Player, raw: string, now: number) {
    p.lines = Math.min(LINES, p.lines + (now - p.lineAt) / LINE_EVERY); p.lineAt = now; if (p.lines < 1) return this.say(p.id, { t: 'unsaid', why: 'fast' }); p.lines--;
    const text = cleanChat(raw); if (!text) return this.say(p.id, { t: 'unsaid', why: 'words' }); for (const q of this.players.values()) this.say(q.id, { t: 'said', id: p.id, text });
  }
  leave(id: number) { this.rooms.leave(id); if (this.players.delete(id)) for (const q of this.players.values()) this.say(q.id, { t: 'gone', id }); }
  /** One beat: sends each player what moved near them, and now and then where everyone else is. Those who went quiet are out of the world, and out of their room, at once; returns them, to be cut off. */
  tick(now: number): number[] {
    /* out of the yard with the start of the race, on leaving the room, and when it is opened to everyone */ for (const p of this.players.values()) if (p.yard && this.rooms.yard(p.id) !== p.yard) this.put(p, 0);
    const far = ++this.beat % FAR_EVERY === 0, all = [...this.players.values()], here = all.filter(p => p.at);
    for (const p of here) { const near: [number, number, ...State][] = [], dots: [number, number, number][] = [];
      for (const q of here) if (q !== p && q.yard === p.yard) { const d = Math.hypot(q.at![0] - p.at![0], q.at![2] - p.at![2]); if (d < NEAR) { if (q.news) near.push([q.id, q.w, ...q.at!]); } else if (far) dots.push([q.id, Math.round(q.at![0]), Math.round(q.at![2])]); }
      if (near.length) this.say(p.id, { t: 'near', list: near }); if (dots.length) this.say(p.id, { t: 'far', list: dots }); }
    for (const p of here) p.news = false; this.rooms.tick(now); const quiet = all.filter(p => now - p.heard > QUIET).map(p => p.id); for (const id of quiet) this.leave(id); return [...this.stale.splice(0), ...quiet];
  }
}

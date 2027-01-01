import { cleanRoomCode, type Coat, type Goods, type Room, type State, type ToClient, type ToServer } from '../../shared/online.ts';
import { arc } from '@thebooleanjulian/world/core/arc.ts';
/** Another player: where they have been lately, by the server's clock, so that where they are now can be worked out. */
export interface Other { id: number; name: string; ride: string; colour: number; finish: number; trail: { t: number; s: State }[]; /** Where they are on the map. */ x: number; z: number; seen: number }
const turn = (a: number, b: number, k: number) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;
const leaning = (s: State, roll = 0): State => { if (roll) s[7] = roll; return s; };
/** The longest a report is carried forward (s): after that they stand still until there is news. */
const ON = 0.7;
export { arc };
/** Where someone was at time t: between the two reports around it, or carried on along their curve from the last, speeding up or braking as they were. Null before the first report or long after the last. */
export function placeAt(trail: Other['trail'], t: number): State | null {
  const n = trail.length, last = trail[n - 1]; if (!last || t < trail[0].t - 1000 || t > last.t + 4000) return null; if (t < trail[0].t) return trail[0].s;
  if (t >= last.t) { const s = last.s, p = trail[n - 2], gap = p ? (last.t - p.t) / 1000 : 0, near = gap > 0.03 && gap < 0.6 && Math.hypot(s[0] - p.s[0], s[2] - p.s[2]) < 40, on = Math.min(ON, (t - last.t) / 1000);
    const rate = near && Math.abs(s[5]) > 1 ? Math.max(-1.6, Math.min(1.6, turn(0, s[3] - p.s[3], 1) / gap)) : 0, /* still speeding up or braking, as between the last two */ pull = near ? Math.max(-12, Math.min(12, (s[5] - p.s[5]) / gap)) : 0, then = s[5] * (s[5] + pull * on) < 0 ? 0 : s[5] + pull * on, mean = then === 0 && pull ? (s[5] * s[5]) / (2 * Math.abs(pull) * on || 1) * Math.sign(s[5]) : (s[5] + then) / 2, rise = near ? Math.max(-6, Math.min(6, (s[1] - p.s[1]) / gap)) : 0, [x, z, yaw] = arc(s[0], s[2], s[3], mean, rate, on); return leaning([x, s[1] + rise * Math.min(on, 0.3), z, yaw, s[4], then, s[6]], s[7]); }
  let i = n - 1; while (trail[i - 1].t > t) i--; const a = trail[i - 1], b = trail[i], k = (t - a.t) / Math.max(1, b.t - a.t), mix = (m: number) => a.s[m]! + (b.s[m]! - a.s[m]!) * k;
  if (Math.hypot(b.s[0] - a.s[0], b.s[2] - a.s[2]) > 60) return b.s; // put back on the road, or a new start: don't slide across the island
  return leaning([mix(0), mix(1), mix(2), turn(a.s[3], b.s[3], k), turn(a.s[4], b.s[4], k), mix(5), b.s[6]], a.s[7] || b.s[7] ? turn(a.s[7] ?? 0, b.s[7] ?? 0, k) : 0);
}
/** The server's clock, from the quickest few of the round trips: what is added to this page's own clock (ms). */
export class Clock {
  private tries: { trip: number; off: number }[] = []; off = 0;
  /** A question sent at c came back at now, with the server's time when it was answered. */
  heard(c: number, server: number, now: number) { this.tries.push({ trip: now - c, off: server + (now - c) / 2 - now }); if (this.tries.length > 10) this.tries.shift(); this.off = this.tries.reduce((a, b) => (b.trip < a.trip ? b : a)).off; }
  /** A first guess, until an answer comes. */
  guess(server: number, now: number) { this.tries = []; this.off = server - now; }
}
/** Ten reports a second while anyone is within COMPANY metres, and one a second otherwise. */
/** In a room, a word to the server this often even while the page is hidden and draws nothing (ms), or a host who goes off to send the invite link comes back to a closed room. */ const STAY = 8000;
const EVERY = 95, ALONE = 1000, COMPANY = 1800, PING = 8000;
export class Link {
  readonly others = new Map<number, Other>(); state: 'off' | 'joining' | 'on' | 'lost' | 'full' | 'old' = 'off'; onChange: () => void = () => {};
  private ws: WebSocket | null = null; private tries = 0; private again: ReturnType<typeof setTimeout> | undefined; private sent = 0; private name = ''; private ride = ''; private coat: Coat = { colour: -1, finish: 0 }; private room: string | undefined; private clock = new Clock(); private asked = 0; private asks = 0;
  /** This player's number in the world, and what to do with chat. */
  me = 0; onSaid: (from: Other | null, text: string) => void = () => {}; onUnsaid: (why: 'words' | 'fast') => void = () => {};
  /** The versus rooms, as the server last told them, and what to do when a race this player is in is about to start. */
  rooms: Room[] = []; onRooms: () => void = () => {}; onGrid: (g: Extract<ToClient, { t: 'grid' }>) => void = () => {}; /** An invite code that did not work. */ onShut: (m: Extract<ToClient, { t: 'shut' }>) => void = () => {}; /** The host has put this player out. */ onOut: () => void = () => {};
  /** Traffic run by other players, and that this connection has begun or ended. */
  onCars: (m: Extract<ToClient, { t: 'cars' }>) => void = () => {}; onStart: () => void = () => {};
  /** This page, to the server alone: see ToServer. */ private page = [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join('');
  private version: string; constructor(version = '') { this.version = version; }
  /** The moment the page is working out, on its own clock (ms): the physics takes several steps in a frame. Null: now. */ moment: number | null = null;
  /** The server's time (ms), or this page's when not connected. */
  time(now = this.moment ?? performance.now()) { return now + this.clock.off; }
  protected send(m: ToServer) { if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(m)); }
  ask(m: Extract<ToServer, { t: 'open' | 'enter' | 'exit' | 'go' | 'done' | 'lock' | 'set' | 'kick' | 'yard' }>) { if (this.state === 'on') this.send(m); }
  /** room: an invite code, so the page is sent to the shared world that holds that room. */
  join(name: string, ride: string, coat: Coat, room?: string) { this.leave(); this.name = name; this.ride = ride; this.coat = coat; this.room = cleanRoomCode(room) ?? undefined; this.tries = 0; this.open(); }
  leave() { clearTimeout(this.again); const w = this.ws; this.ws = null; w?.close(); this.others.clear(); this.noRooms(); this.set('off'); }
  private noRooms() { if (!this.rooms.length) return; this.rooms = []; this.onRooms(); }
  private set(s: Link['state']) { if (s === this.state) return; this.state = s; this.onChange(); }
  /** Tries again: quickly at first, then once a minute for as long as the game is open. */
  private retry(s: 'lost' | 'full' | 'joining') { this.set(s); this.onChange(); clearTimeout(this.again); this.again = setTimeout(() => this.open(), s === 'full' ? 60_000 : Math.min(60_000, 1000 * 2 ** this.tries++)); }
  private open() {
    if (this.state !== 'lost' && this.state !== 'full') this.set('joining'); const ws = this.ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/api/world${this.room ? `?room=${encodeURIComponent(this.room)}` : ''}`);
    ws.onopen = () => ws.send(JSON.stringify({ t: 'join', name: this.name, ride: this.ride, v: this.version, page: this.page, ...this.coat } satisfies ToServer));
    ws.onmessage = e => { if (ws === this.ws) this.hear(JSON.parse(e.data) as ToClient, performance.now()); };
    ws.onclose = e => { if (ws !== this.ws) return; this.ws = null; this.others.clear(); this.noRooms(); this.onChange(); if (this.state === 'old') return; if (this.state === 'full') return this.retry('full'); if (e.reason === 'quiet') /* the page was in the background */ return this.set('lost'); this.retry(this.tries >= 4 ? 'lost' : 'joining'); };
  }
  hear(m: ToClient, now: number) {
    if (m.t === 'near') { for (const [id, w, ...s] of m.list) { const o = this.others.get(id); if (!o) continue; const last = o.trail[o.trail.length - 1]; if (last && w <= last.t) { if (w > last.t - 1000) continue; o.trail.length = 0; } o.trail.push({ t: w, s }); if (o.trail.length > 12) o.trail.shift(); o.x = s[0]; o.z = s[2]; o.seen = now; } return; }
    if (m.t === 'cars') return this.onCars(m); if (m.t === 'pong') return this.clock.heard(m.c, m.now, now);
    if (m.t === 'welcome') { this.tries = 0; this.me = m.id; this.clock.guess(m.now, now); this.asks = this.asked = 0; this.onStart(); this.set('on'); this.stay(); return this.onChange(); } if (m.t === 'full') return this.set('full'); if (m.t === 'old') return this.set('old');
    if (m.t === 'gone') { this.others.delete(m.id); return this.onChange(); }
    if (m.t === 'hid') { for (const id of m.list) { const o = this.others.get(id); if (o) { o.x = o.z = NaN; o.trail.length = 0; } } return; }
    if (m.t === 'who') { for (const [id, name, ride, colour, finish] of m.list) { const o = this.others.get(id); if (o) Object.assign(o, { name, ride, colour, finish }); else this.others.set(id, { id, name, ride, colour, finish, trail: [], x: NaN, z: NaN, seen: now }); } return this.onChange(); }
    if (m.t === 'rooms') { this.rooms = m.list; return this.onRooms(); } if (m.t === 'grid') return this.onGrid(m); if (m.t === 'shut') return this.onShut(m); if (m.t === 'out') return this.onOut();
    if (m.t === 'said') { const o = this.others.get(m.id); if (o || m.id === this.me) this.onSaid(o ?? null, m.text); return; } if (m.t === 'unsaid') return this.onUnsaid(m.why);
    if (m.t === 'far') for (const [id, x, z] of m.list) { const o = this.others.get(id); if (o) { o.x = x; o.z = z; o.seen = now; o.trail.length = 0; } }
  }
  private staying: ReturnType<typeof setInterval> | undefined;
  private stay() { if (typeof document === 'undefined') return; clearInterval(this.staying); this.staying = setInterval(() => { if (this.state === 'on' && document.hidden && this.rooms.some(r => r.in.includes(this.me))) this.send({ t: 'ping', c: performance.now() }); }, STAY); }
  /** Says where the player is, as often as anyone needs to know. goods: what to say about the traffic, asked for only when a report goes. */
  tell(s: State, now: number, goods?: () => Goods) {
    if (this.state !== 'on') return; if (now - this.asked > (this.asks < 5 ? 300 : PING)) { this.asked = now; this.asks++; this.send({ t: 'ping', c: now }); }
    let company = false; for (const o of this.others.values()) if (Math.hypot(o.x - s[0], o.z - s[2]) < COMPANY) { company = true; break; } if (now - this.sent < (company ? EVERY : ALONE)) return; this.sent = now; const r = (n: number, k: number) => Math.round(n * k) / k;
    this.send({ t: 'at', w: Math.round(this.time(now)), s: [r(s[0], 100), r(s[1], 100), r(s[2], 100), r(s[3], 1000), r(s[4], 1000), r(s[5], 100), s[6]], ...(Math.abs(s[7] ?? 0) > 0.05 && { r: r(s[7]!, 1000) }), ...goods?.() });
  }
  drive(ride: string, coat: Coat) { this.ride = ride; this.coat = coat; if (this.state === 'on') this.send({ t: 'ride', ride, ...coat }); }
  /** Goes by another name from now on. */
  call(name: string) { this.name = name; if (this.state === 'on') this.send({ t: 'ride', ride: this.ride, name, ...this.coat }); }
  chat(text: string) { if (this.state !== 'on') return false; this.send({ t: 'say', text }); return true; }
}

import type { Coat, Room, State, ToClient, ToServer } from '../../shared/online.ts';
/** Another player: where they have been lately, so they can be drawn moving smoothly a moment behind. */
export interface Other { id: number; name: string; ride: string; colour: number; finish: number; trail: { t: number; s: State }[]; /** Where they are on the map. */ x: number; z: number; seen: number }
/** How far behind the others are drawn (ms): long enough that the next news has usually come. */
export const BEHIND = 260;
const turn = (a: number, b: number, k: number) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;
/** Where someone was at time t, between the two reports around it; carried on at their last speed for up to a third of a second if news is late. Null before the first report or long after the last. */
export function placeAt(trail: Other['trail'], t: number): State | null {
  const last = trail[trail.length - 1]; if (!last || t < trail[0].t - 400 || t > last.t + 4000) return null; if (t <= trail[0].t) return trail[0].s;
  if (t >= last.t) { const s = last.s, d = s[5] * Math.min(0.33, (t - last.t) / 1000); return [s[0] - Math.sin(s[3]) * d, s[1], s[2] - Math.cos(s[3]) * d, s[3], s[4], s[5], s[6]]; }
  let i = trail.length - 1; while (trail[i - 1].t > t) i--; const a = trail[i - 1], b = trail[i], k = (t - a.t) / Math.max(1, b.t - a.t), mix = (n: number) => a.s[n] + (b.s[n] - a.s[n]) * k;
  if (Math.hypot(b.s[0] - a.s[0], b.s[2] - a.s[2]) > 60) return b.s; // put back on the road, or a new start: don't slide across the island
  return [mix(0), mix(1), mix(2), turn(a.s[3], b.s[3], k), turn(a.s[4], b.s[4], k), mix(5), b.s[6]];
}
const EVERY = 125;
export class Link {
  readonly others = new Map<number, Other>(); state: 'off' | 'joining' | 'on' | 'lost' | 'full' = 'off'; onChange: () => void = () => {};
  private ws: WebSocket | null = null; private tries = 0; private again: ReturnType<typeof setTimeout> | undefined; private sent = 0; private name = ''; private ride = ''; private coat: Coat = { colour: -1, finish: 0 };
  /** This player's number in the world, and what to do with chat. */
  me = 0; onSaid: (from: Other | null, text: string) => void = () => {}; onUnsaid: (why: 'words' | 'fast') => void = () => {};
  /** The versus rooms, as the server last told them, and what to do when a race this player is in is about to start. */
  rooms: Room[] = []; onRooms: () => void = () => {}; onGrid: (g: Extract<ToClient, { t: 'grid' }>) => void = () => {};
  ask(m: Extract<ToServer, { t: 'open' | 'enter' | 'exit' | 'go' | 'done' }>) { if (this.state === 'on') this.ws?.send(JSON.stringify(m)); }
  join(name: string, ride: string, coat: Coat) { this.leave(); this.name = name; this.ride = ride; this.coat = coat; this.tries = 0; this.open(); }
  leave() { clearTimeout(this.again); const w = this.ws; this.ws = null; w?.close(); this.others.clear(); this.noRooms(); this.set('off'); }
  private noRooms() { if (!this.rooms.length) return; this.rooms = []; this.onRooms(); }
  private set(s: Link['state']) { if (s === this.state) return; this.state = s; this.onChange(); }
  private open() {
    this.set('joining'); const ws = this.ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/api/world`);
    ws.onopen = () => ws.send(JSON.stringify({ t: 'join', name: this.name, ride: this.ride, ...this.coat } satisfies ToServer));
    ws.onmessage = e => { if (ws === this.ws) this.hear(JSON.parse(e.data) as ToClient, performance.now()); };
    ws.onclose = e => { if (ws !== this.ws) return; this.ws = null; this.others.clear(); this.noRooms(); if (this.state === 'full') return; if (e.reason === 'quiet') /* the page was in the background */ return this.set('lost'); if (this.tries >= 5) return this.set('lost'); this.set('joining'); this.onChange(); this.again = setTimeout(() => this.open(), 1000 * 2 ** this.tries++); };
  }
  hear(m: ToClient, now: number) {
    if (m.t === 'welcome') { this.tries = 0; this.me = m.id; this.set('on'); return this.onChange(); } if (m.t === 'full') return this.set('full');
    if (m.t === 'gone') { this.others.delete(m.id); return this.onChange(); }
    if (m.t === 'who') { for (const [id, name, ride, colour, finish] of m.list) { const o = this.others.get(id); if (o) Object.assign(o, { name, ride, colour, finish }); else this.others.set(id, { id, name, ride, colour, finish, trail: [], x: NaN, z: NaN, seen: now }); } return this.onChange(); }
    if (m.t === 'rooms') { this.rooms = m.list; return this.onRooms(); } if (m.t === 'grid') return this.onGrid(m);
    if (m.t === 'said') { const o = this.others.get(m.id); if (o || m.id === this.me) this.onSaid(o ?? null, m.text); return; } if (m.t === 'unsaid') return this.onUnsaid(m.why);
    if (m.t === 'near') for (const [id, ...s] of m.list) { const o = this.others.get(id); if (!o) continue; o.trail.push({ t: now, s }); if (o.trail.length > 12) o.trail.shift(); o.x = s[0]; o.z = s[2]; o.seen = now; }
    if (m.t === 'far') for (const [id, x, z] of m.list) { const o = this.others.get(id); if (o) { o.x = x; o.z = z; o.seen = now; o.trail.length = 0; } }
  }
  /** Says where the player is, at most eight times a second. */
  tell(s: State, now: number) { if (this.state !== 'on' || now - this.sent < EVERY || this.ws?.readyState !== WebSocket.OPEN) return; this.sent = now; const r = (n: number, k: number) => Math.round(n * k) / k; this.ws.send(JSON.stringify({ t: 'at', s: [r(s[0], 100), r(s[1], 100), r(s[2], 100), r(s[3], 1000), r(s[4], 1000), r(s[5], 100), s[6]] } satisfies ToServer)); }
  drive(ride: string, coat: Coat) { this.ride = ride; this.coat = coat; if (this.state === 'on') this.ws?.send(JSON.stringify({ t: 'ride', ride, ...coat } satisfies ToServer)); }
  chat(text: string) { if (this.state !== 'on') return false; this.ws?.send(JSON.stringify({ t: 'say', text } satisfies ToServer)); return true; }
}

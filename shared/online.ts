// What the game and its server say to each other, and the checks both sides make.

/** Races with a leaderboard and their length in metres (tests/online.test.ts checks them against the map). */
export const LENGTHS: Record<string, number> = { sengkang: 5650, coast: 10900, west: 11432, north: 12157, tunnel: 17240, central: 14200, tuas: 13000, airport: 12500, forest: 12001, northeast: 12809 };
/** Kinds of vehicle with a leaderboard of their own on each race, beside the one for everything. */
export const CLASSES = { car: 'Cars', electric: 'Electric', heavy: 'Lorries and buses', two: 'Two wheels', race: 'Race and sports cars' } as const;
export type Class = keyof typeof CLASSES;
export const isClass = (c: unknown): c is Class => typeof c === 'string' && Object.hasOwn(CLASSES, c);
/** A versus room as everyone sees it. code: the invite code, told only to those in the room. home: who has finished the race under way, and in how long (ms). lock: the vehicle everyone races in, when the host has locked one. private: only those with the code can enter, and only those in it are told of it. closed: nobody else can enter a private room, code or not. last: how the race before ended. */
export interface Room { id: number; code?: string; course: string; host: number; in: number[]; racing: boolean; home: [id: number, ms: number][]; skies?: Skies; lock?: string; private?: true; closed?: true; last: [name: string, ms: number | null][] }
export const ROOM_MOST = 8;
/** A room's invite code: six letters and digits, without the ones that look alike. */
export const CODE_LENGTH = 6, CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const cleanRoomCode = (raw: unknown): string | null => { if (typeof raw !== 'string') return null; const code = raw.trim().toUpperCase(); return code.length === CODE_LENGTH && [...code].every(c => CODE_CHARS.includes(c)) ? code : null; };
/** The link a friend opens to join a room: a URL with ?room=CODE. */
export const roomLink = (code: string, origin: string, path = '/') => `${origin}${path}?room=${encodeURIComponent(code)}`;
/** Faster than any vehicle in the game can go, in m/s. */
export const FASTEST = 105;
export const quickest = (course: string) => (LENGTHS[course] / FASTEST) * 1000;

export const KEY = /^[0-9a-f]{48}$/, RIDE = /^[a-z0-9-]{1,32}$/, PAGE = /^[0-9a-f]{32}$/;
export const NAME_MAX = 16;
const RUDE = ['fuck', 'shit', 'cunt', 'nigg', 'fagg', 'rape', 'hitler', 'nazi', 'bitch', 'knn', 'cheebye', 'chibai', 'lanjiao', 'puki'];
/** A name fit to show to others, or null. Letters and digits of any script, spaces, and . _ - inside. */
export function cleanName(raw: unknown): string | null {
  if (typeof raw !== 'string' || raw.length > 64) return null; const name = raw.normalize('NFKC').replace(/\s+/g, ' ').trim();
  if ([...name].length < 2 || [...name].length > NAME_MAX || !/^[\p{L}\p{N}][\p{L}\p{M}\p{N} ._-]*$/u.test(name)) return null;
  const plain = name.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '').replace(/0/g, 'o').replace(/1/g, 'i').replace(/3/g, 'e').replace(/4/g, 'a').replace(/5/g, 's'); return RUDE.some(w => plain.includes(w)) ? null : name;
}

export const SAY_MAX = 120;
/** A chat line fit to show to others, or null: one line, no links, phone numbers or addresses, and none of the rude words. */
export function cleanChat(raw: unknown): string | null {
  if (typeof raw !== 'string' || raw.length > 600) return null; const text = raw.normalize('NFKC').replace(/[\p{C}\s]+/gu, ' ').trim(); if (!text || [...text].length > SAY_MAX) return null;
  if (/https?:|www\.|\b[\w-]+\.(com|net|org|sg|io|gg|me|ly|co|xyz|app|dev|link|shop)\b|@\w|\S+@\S+/i.test(text) || text.replace(/[\s().+-]/g, '').match(/\d{7,}/)) return null;
  const plain = text.toLowerCase().replace(/0/g, 'o').replace(/1/g, 'i').replace(/3/g, 'e').replace(/4/g, 'a').replace(/5/g, 's'), words = plain.split(/[^\p{L}\p{N}]+/u), joined = words.filter(w => w.length === 1).join(''); return RUDE.some(w => words.some(q => q.startsWith(w) || (w.length > 4 && q.includes(w))) || joined.includes(w)) ? null : text;
}
/** A vehicle's paint as others see it: a colour (or -1 for the usual one) and a finish, an index into FINISHES. */
export const FINISHES = ['Gloss', 'Metallic', 'Matte', 'Pearl'] as const;
export interface Coat { colour: number; finish: number }
const coatOf = (m: Record<string, unknown>): Coat => ({ colour: Number.isInteger(m.colour) && (m.colour as number) >= 0 && (m.colour as number) <= 0xffffff ? m.colour as number : -1, finish: Number.isInteger(m.finish) && (m.finish as number) >= 0 && (m.finish as number) < FINISHES.length ? m.finish as number : 0 });
/** What a time was set in: dry, wet (light rain or a thunderstorm) or snow. */
export const SKY_NAMES = { D: 'Dry', W: 'Light rain or thunderstorm', S: 'Snow' } as const;
export type Sky = keyof typeof SKY_NAMES;
export const isSky = (s: unknown): s is Sky => typeof s === 'string' && Object.hasOwn(SKY_NAMES, s);
/** sky: missing for times from before the weather was kept. */
export interface Entry { place: number; name: string; ms: number; ride: string; sky?: Sky; you?: true }
export interface Board { course: string; top: Entry[]; you: Entry | null; total: number }

/** How a vehicle is doing: x, y, z (the road under it, metres), yaw, pitch, speed (m/s, below 0 in reverse), and lights as bits: 1 left, 2 right, 4 braking, 8 high beams, 16 paused.
 * roll: how far it leans or has turned over, only when it does. A page sends it beside the rest (r in 'at'), as servers from before it take exactly seven numbers here, and it reaches the others as an eighth, which pages from before it don't look at. */
export type State = [x: number, y: number, z: number, yaw: number, pitch: number, speed: number, lights: number, roll?: number];
/** Shared traffic (src/online/share.ts). Each vehicle has a number, and is run by one player's page, which tells the others how it is doing: by its place on a road, or by where it is and its speed.
 * turn: how often it has changed hands. bits: 1 left, 2 right, 4 braking. */
export type Report = [net: number, turn: number, strip: number, s: number, lat: number, v: number, bits: number] | [net: number, turn: number, x: number, y: number, z: number, yaw: number, vx: number, vz: number, bits: number];
/** What it looks like. set: 0 expressways, 1 streets. sign and service: -1 for none. cab: 0 not a taxi, 1 for hire, 2 hired. */
export type Look = [net: number, set: number, design: number, tint: number, eager: number, sign: number, service: number, ad: number, cab: number];
export interface Goods { c?: Report[]; k?: Look[]; /** Handed to another player. */ g?: [net: number, to: number, turn: number][]; /** Gone from the road. */ x?: number[] }
/** The host's time of day, weather and traffic, which count for everyone in the race. */
export type Skies = [time: string, weather: string, traffic: string];
/** v: the release, as everyone in a world must have the same roads and vehicles. w: when this was true, by the server's clock (ms). */
/** page: a random number this page made up when it loaded and tells nobody else, so that when its connection drops and it comes back, the old one goes at once. */
export type ToServer = ({ t: 'join'; name: string; ride: string; v: string; page?: string } & Coat) | ({ t: 'at'; w: number; s: State; r?: number } & Goods) | ({ t: 'ride'; ride: string; name?: string } & Coat) | { t: 'say'; text: string } | { t: 'ping'; c: number }
  /** Versus: opens a room, enters one (from the list, or by its invite code) or leaves it, starts its race (the host), locks the vehicle (the host), and says the finish has been crossed. */
  | { t: 'open'; course: string; skies?: Skies; private?: true } | { t: 'enter'; room: number } | { t: 'enter'; code: string } | { t: 'exit' } | { t: 'go' } | { t: 'done' } | { t: 'lock'; ride: string | null }
  /** The host's: who may enter, and putting someone out of a private room. */
  | ({ t: 'set' } & Setting) | { t: 'kick'; id: number }
  /** Into the yard of the private room this player is in, or back out of it. */
  | { t: 'yard'; on: boolean };
/** The waiting-room yard: a place far out at sea, south of the map, where those in a private room drive while they wait. It is the same spot for every room; the server keeps the rooms apart. reach: nobody is further from its middle than this (m). */
export const YARD = { x: 0, z: 20_000, reach: 400 };
export const atYard = (x: number, z: number) => Math.hypot(x - YARD.x, z - YARD.z) < YARD.reach;
/** What the host may change about a room. course and skies: not while its race is on. */
export interface Setting { private?: boolean; closed?: boolean; course?: string; skies?: Skies }
export type ToClient = { t: 'welcome'; id: number; most: number; now: number } | { t: 'pong'; c: number; now: number } | { t: 'old' } | ({ t: 'cars'; from: number; w: number } & Goods) | { t: 'who'; list: [id: number, name: string, ride: string, colour: number, finish: number][] } | { t: 'gone'; id: number }
  /** near: vehicles close by, several times a second. far: everyone else's spot on the map, now and then. */
  | { t: 'near'; list: [id: number, w: number, ...State][] } | { t: 'far'; list: [id: number, x: number, z: number][] } | { t: 'full' }
  /** Players who are no longer where this one can see them: in a room's yard, or back from it. */
  | { t: 'hid'; list: number[] }
  /** A chat line, and to its writer alone when one was not passed on and why. */
  | { t: 'said'; id: number; text: string } | { t: 'unsaid'; why: 'words' | 'fast' }
  /** Every room, whenever one changes; and, to those in a race, their place on the grid and how long until it starts (ms). */
  | { t: 'rooms'; list: Room[] } | { t: 'grid'; course: string; slot: number; field: number[]; wait: number; skies?: Skies; lock?: string }
  /** To someone who asked to enter by an invite code, and could not. */
  | { t: 'shut'; code: string; why: 'gone' | 'full' | 'closed' }
  /** To someone the host has put out of the room. */
  | { t: 'out' };

const fine = (n: unknown, most: number): n is number => typeof n === 'number' && Number.isFinite(n) && Math.abs(n) <= most;
export function parseState(s: unknown): State | null {
  if (!Array.isArray(s) || s.length !== 7) return null; const [x, y, z, yaw, pitch, speed, lights] = s;
  return fine(x, 60000) && fine(y, 500) && fine(z, 60000) && fine(yaw, 7) && fine(pitch, 2) && fine(speed, 120) && Number.isInteger(lights) && lights >= 0 && lights < 32 ? [x, y, z, yaw, pitch, speed, lights] : null;
}
/** At most this many vehicles in a message, and this many characters. */
export const GOODS_MOST = 110; const LONGEST = 14_000;
const whole = (n: unknown, least: number, most: number): n is number => Number.isSafeInteger(n) && (n as number) >= least && (n as number) <= most, NET = 1e12, listOf = <T>(l: unknown, ok: (e: unknown[]) => boolean): T[] | null | undefined => l === undefined ? undefined : Array.isArray(l) && l.length <= GOODS_MOST && l.every(e => Array.isArray(e) && ok(e)) ? l as T[] : null;
/** The traffic in a message; null if any of it is not as it should be. */
export function parseGoods(m: Record<string, unknown>): Goods | null {
  const c = listOf<Report>(m.c, e => whole(e[0], 1, NET) && whole(e[1], 0, 1e6) && (e.length === 7 ? whole(e[2], 0, 1e5) && fine(e[3], 1e5) && fine(e[4], 100) && fine(e[5], 120) && whole(e[6], 0, 7) : e.length === 9 && fine(e[2], 60000) && fine(e[3], 500) && fine(e[4], 60000) && fine(e[5], 7) && fine(e[6], 120) && fine(e[7], 120) && whole(e[8], 0, 7)));
  const k = listOf<Look>(m.k, e => e.length === 9 && whole(e[0], 1, NET) && whole(e[1], 0, 1) && whole(e[2], 0, 2000) && fine(e[3], 1) && fine(e[4], 3) && whole(e[5], -1, 1e5) && whole(e[6], -1, 1e5) && whole(e[7], 0, 20) && whole(e[8], 0, 2)), g = listOf<[number, number, number]>(m.g, e => e.length === 3 && whole(e[0], 1, NET) && whole(e[1], 1, 1e9) && whole(e[2], 0, 1e6));
  const x = m.x === undefined ? undefined : Array.isArray(m.x) && m.x.length <= GOODS_MOST && m.x.every(n => whole(n, 1, NET)) ? m.x as number[] : null; if (c === null || k === null || g === null || x === null) return null; return { ...(c?.length && { c }), ...(k?.length && { k }), ...(g?.length && { g }), ...(x?.length && { x }) };
}
const skiesOf = (s: unknown): Skies | undefined => Array.isArray(s) && s.length === 3 && s.every(w => typeof w === 'string' && /^[a-z0-9-]{1,16}$/i.test(w)) ? s as Skies : undefined;
const settingOf = (m: Record<string, unknown>): ToServer | null => { const out: Setting = {}; for (const k of ['private', 'closed'] as const) if (m[k] !== undefined) { if (typeof m[k] !== 'boolean') return null; out[k] = m[k] as boolean; } if (m.course !== undefined) { if (typeof m.course !== 'string' || !Object.hasOwn(LENGTHS, m.course)) return null; out.course = m.course; } if (m.skies !== undefined) { const s = skiesOf(m.skies); if (!s) return null; out.skies = s; } return Object.keys(out).length ? { t: 'set', ...out } : null; };
export function parseClient(raw: unknown): ToServer | null {
  if (typeof raw !== 'string' || raw.length > LONGEST) return null; let m: Record<string, unknown>; try { m = JSON.parse(raw); } catch { return null; } if (!m || typeof m !== 'object' || (m.t !== 'at' && raw.length > 1000)) return null;
  if (m.t === 'at') { const s = parseState(m.s), goods = parseGoods(m); return s && goods && fine(m.w, 1e15) && (m.r === undefined || fine(m.r, 4)) ? { t: 'at', w: m.w, s, ...(m.r !== undefined && { r: m.r as number }), ...goods } : null; } if (m.t === 'ping') return fine(m.c, 1e15) ? { t: 'ping', c: m.c } : null;
  if (m.t === 'say') return typeof m.text === 'string' ? { t: 'say', text: m.text.slice(0, 600) } : null;
  if (m.t === 'open') return typeof m.course === 'string' && Object.hasOwn(LENGTHS, m.course) ? { t: 'open', course: m.course, ...(skiesOf(m.skies) && { skies: skiesOf(m.skies) }), ...(m.private === true && { private: true as const }) } : null; if (m.t === 'kick') return Number.isSafeInteger(m.id) ? { t: 'kick', id: m.id as number } : null; if (m.t === 'set') return settingOf(m); if (m.t === 'yard') return typeof m.on === 'boolean' ? { t: 'yard', on: m.on } : null; if (m.t === 'enter') { const code = cleanRoomCode(m.code); return m.code !== undefined ? code ? { t: 'enter', code } : null : Number.isSafeInteger(m.room) ? { t: 'enter', room: m.room as number } : null; } if (m.t === 'lock') return m.ride === null ? { t: 'lock', ride: null } : typeof m.ride === 'string' && RIDE.test(m.ride) ? { t: 'lock', ride: m.ride } : null; if (m.t === 'exit' || m.t === 'go' || m.t === 'done') return { t: m.t };
  const ride = typeof m.ride === 'string' && RIDE.test(m.ride) ? m.ride : null; if (!ride) return null;
  const name = cleanName(m.name); if (m.t === 'ride') return { t: 'ride', ride, ...(name && { name }), ...coatOf(m) }; if (m.t === 'join') return name ? { t: 'join', name, ride, v: typeof m.v === 'string' ? m.v.slice(0, 20) : '', ...(typeof m.page === 'string' && PAGE.test(m.page) && { page: m.page }), ...coatOf(m) } : null; return null;
}

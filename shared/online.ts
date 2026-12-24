// What the game and its server say to each other, and the checks both sides make.

/** Races with a leaderboard and their length in metres (tests/online.test.ts checks them against the map). */
export const LENGTHS: Record<string, number> = { sengkang: 5650, coast: 10900, west: 11432, north: 12157, tunnel: 17240, central: 14200, tuas: 13000, airport: 12500, forest: 12001, northeast: 12809 };
/** Kinds of vehicle with a leaderboard of their own on each race, beside the one for everything. */
export const CLASSES = { car: 'Cars', electric: 'Electric', heavy: 'Lorries and buses', two: 'Two wheels', race: 'Race and sports cars' } as const;
export type Class = keyof typeof CLASSES;
export const isClass = (c: unknown): c is Class => typeof c === 'string' && Object.hasOwn(CLASSES, c);
/** A versus room as everyone sees it. home: who has finished the race under way, and in how long (ms). last: how the race before ended. */
export interface Room { id: number; course: string; host: number; in: number[]; racing: boolean; home: [id: number, ms: number][]; last: [name: string, ms: number | null][] }
export const ROOM_MOST = 8;
/** Faster than any vehicle in the game can go, in m/s. */
export const FASTEST = 105;
export const quickest = (course: string) => (LENGTHS[course] / FASTEST) * 1000;

export const KEY = /^[0-9a-f]{48}$/, RIDE = /^[a-z0-9-]{1,32}$/;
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
export interface Entry { place: number; name: string; ms: number; ride: string; you?: true }
export interface Board { course: string; top: Entry[]; you: Entry | null; total: number }

/** How a vehicle is doing: x, y, z (the road under it, metres), yaw, pitch, speed (m/s), and lights as bits: 1 left, 2 right, 4 braking, 8 high beams. */
export type State = [x: number, y: number, z: number, yaw: number, pitch: number, speed: number, lights: number];
export type ToServer = ({ t: 'join'; name: string; ride: string } & Coat) | { t: 'at'; s: State } | ({ t: 'ride'; ride: string } & Coat) | { t: 'say'; text: string }
  /** Versus: opens a room, enters or leaves one, starts its race (the host), and says the finish has been crossed. */
  | { t: 'open'; course: string } | { t: 'enter'; room: number } | { t: 'exit' } | { t: 'go' } | { t: 'done' };
export type ToClient = { t: 'welcome'; id: number; most: number } | { t: 'who'; list: [id: number, name: string, ride: string, colour: number, finish: number][] } | { t: 'gone'; id: number }
  /** near: vehicles close by, several times a second. far: everyone else's spot on the map, now and then. */
  | { t: 'near'; list: [id: number, ...State][] } | { t: 'far'; list: [id: number, x: number, z: number][] } | { t: 'full' }
  /** A chat line, and to its writer alone when one was not passed on and why. */
  | { t: 'said'; id: number; text: string } | { t: 'unsaid'; why: 'words' | 'fast' }
  /** Every room, whenever one changes; and, to those in a race, their place on the grid and how long until it starts (ms). */
  | { t: 'rooms'; list: Room[] } | { t: 'grid'; course: string; slot: number; field: number[]; wait: number };

const fine = (n: unknown, most: number): n is number => typeof n === 'number' && Number.isFinite(n) && Math.abs(n) <= most;
export function parseState(s: unknown): State | null {
  if (!Array.isArray(s) || s.length !== 7) return null; const [x, y, z, yaw, pitch, speed, lights] = s;
  return fine(x, 60000) && fine(y, 500) && fine(z, 60000) && fine(yaw, 7) && fine(pitch, 2) && fine(speed, 120) && Number.isInteger(lights) && lights >= 0 && lights < 16 ? [x, y, z, yaw, pitch, speed, lights] : null;
}
export function parseClient(raw: unknown): ToServer | null {
  if (typeof raw !== 'string' || raw.length > 1000) return null; let m: Record<string, unknown>; try { m = JSON.parse(raw); } catch { return null; } if (!m || typeof m !== 'object') return null;
  if (m.t === 'at') { const s = parseState(m.s); return s && { t: 'at', s }; }
  if (m.t === 'say') return typeof m.text === 'string' ? { t: 'say', text: m.text.slice(0, 600) } : null;
  if (m.t === 'open') return typeof m.course === 'string' && Object.hasOwn(LENGTHS, m.course) ? { t: 'open', course: m.course } : null; if (m.t === 'enter') return Number.isSafeInteger(m.room) ? { t: 'enter', room: m.room as number } : null; if (m.t === 'exit' || m.t === 'go' || m.t === 'done') return { t: m.t };
  const ride = typeof m.ride === 'string' && RIDE.test(m.ride) ? m.ride : null; if (!ride) return null;
  if (m.t === 'ride') return { t: 'ride', ride, ...coatOf(m) }; if (m.t === 'join') { const name = cleanName(m.name); return name ? { t: 'join', name, ride, ...coatOf(m) } : null; } return null;
}

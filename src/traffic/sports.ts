import type { Panel, Tone } from './bodies.ts';
import type { Design } from './designs.ts';

/**
 * Sports cars and supercars, met now and then. Which kinds is our own pick of what is seen in Singapore: LTA counts cars by maker, not by model. The size, the place of the
 * engine, the weight, the power and the top speed are those of each kind of car. The bodies are the game's own shapes under made-up names: no maker's lamps, grille,
 * badge or signature line is copied, so they differ from any real car on purpose.
 */
export interface Sport { /** kW */ power: number; mass: number; /** m/s */ top: number; engine: 'i6' | 'v6' | 'v8' | 'ev'; /** Where the engine sits. */ lies: 'front' | 'middle' | 'rear'; /** Share of the drive at the back. */ rear: number }
interface Look { id: string; name: string; L: number; W: number; H: number; wb: number; fo: number; tints: number[]; lamps: 0 | 1 | 2; tail: 0 | 1 | 2 | 3; grille?: number; rim?: Tone; sport: Sport }
const P = (x0: number, x1: number, y0: number, y1: number, c: Tone, d?: number): Panel => ({ x: [x0, x1], y: [y0, y1], c, d }), M = (w: number, y0: number, y1: number, c: Tone, d?: number): Panel => ({ x: [-w, w], y: [y0, y1], c, d });

function car(o: Look): Design {
  const { H, sport: { lies, engine } } = o, w = o.W / 2, waist = H * 0.68, back = lies === 'front' ? 0.12 : lies === 'rear' ? 0.02 : -0.06, a = 0.31 + back, saloon = engine === 'ev'; // where the windscreen starts: far forward with the engine behind the seats
  const roof: [number, number][] = lies === 'middle' ? [[a, 0], [a + 0.15, H * 0.9], [a + 0.24, H * 0.99], [a + 0.31, H], [a + 0.42, H * 0.95], [a + 0.6, waist + 0.05], [a + 0.64, 0]] : lies === 'rear' ? [[a, 0], [a + 0.13, H * 0.9], [a + 0.21, H * 0.99], [a + 0.28, H], [a + 0.4, H * 0.94], [a + 0.55, waist + 0.08], [a + 0.6, 0]] : [[a, 0], [a + 0.11, H * 0.88], [a + 0.18, H * 0.985], [a + 0.25, H], [a + 0.34, H * 0.94], [a + 0.44, waist + 0.07], [a + 0.48, 0]];
  const nose = lies === 'front' ? H * 0.53 : H * 0.44, tailY = lies === 'rear' ? waist + 0.02 : waist + 0.05, top: [number, number][] = [[0, nose - 0.08], [0.02, nose], [0.07, nose + 0.07], [a * 0.62, waist - 0.12], [a, waist - 0.03], [0.55, waist - 0.02], [0.72, waist + 0.03], [0.88, tailY + 0.02], [0.965, tailY + 0.03], [1, tailY - 0.04]];
  const y = nose, front: Panel[] = [o.lamps === 0 ? P(w * 0.62, w * 0.94, y + 0.01, y + 0.055, 'head') : o.lamps === 1 ? P(w * 0.5, w * 0.92, y - 0.03, y, 'head') : P(w * 0.68, w * 0.9, y - 0.04, y + 0.06, 'head'), P(w * 0.5, w * 0.88, 0.2, y - 0.14, 'black'), M(o.grille ?? w * 0.42, 0.22, o.grille ? y - 0.08 : y - 0.2, 'black'), M(w * 0.9, 0.15, 0.19, 'dark', 0.03), M(0.24, y - 0.16, y - 0.07, 'plate', 0.02)];
  const q = tailY - 0.1, rear: Panel[] = [o.tail === 0 ? M(w * 0.88, q, q + 0.035, 'tail') : o.tail === 1 ? P(w * 0.5, w * 0.88, q - 0.02, q + 0.03, 'tail') : o.tail === 2 ? P(w * 0.6, w * 0.78, q - 0.07, q + 0.05, 'tail') : P(w * 0.72, w * 0.9, q - 0.12, q + 0.05, 'tail'), M(w * 0.7, q - 0.09, q - 0.03, 'black'), M(0.24, 0.44, 0.55, 'plate'), M(w * 0.86, 0.18, 0.36, 'black'), ...(engine === 'ev' ? [] : [P(w * 0.3, w * 0.44, 0.24, 0.34, 'chrome', 0.03)])];
  return { id: o.id, name: o.name, group: 'saloon', power: engine === 'ev' ? 'ev' : 'petrol', weight: 0.02, tints: o.tints, sport: o.sport, body: { type: 'car', L: o.L, W: o.W, H, wb: o.wb, fo: o.fo, r: 0.345, low: 0.16, top, roof, s: a + 0.16, e: a + (lies === 'middle' ? 0.4 : saloon ? 0.36 : 0.33), tumble: 0.2, pillars: 'black',
    windows: saloon ? [[a + 0.12, a + 0.235], [a + 0.25, a + 0.41]] : [[a + 0.13, a + (lies === 'middle' ? 0.33 : 0.32)]], plan: [[0, 0.72], [0.02, 0.84], [0.08, 0.95], [0.2, 0.99], [0.42, 0.955], [0.6, 0.97], [0.76, 1], [0.93, 0.98], [0.985, 0.92], [1, 0.86]], front, rear, rim: o.rim ?? 'dark', spokes: 5, ev: engine === 'ev', strips: [[0.24, 0.72, 0.2, 'black']] } };
}
const RED = 0xc4141c, YELLOW = 0xf4c20d, WHITE = 0xeeeeea, BLACK = 0x101114, GREY = 0x6c7278, SILVER = 0xb9bdc0, BLUE = 0x1d4fa8, GREEN = 0x1f6b45, ORANGE = 0xf0701a;
export const SPORTS: Design[] = [
  // The rear-engined coupe, by far the most often seen
  { ...car({ id: 'karrera', name: 'Porsha Karrera', L: 4.52, W: 1.85, H: 1.3, wb: 2.45, fo: 0.98, tints: [WHITE, BLACK, GREY, SILVER, BLUE, RED], lamps: 2, tail: 0, sport: { power: 290, mass: 1510, top: 81.5, engine: 'i6', lies: 'rear', rear: 1 } }), weight: 0.045 },
  // The small two-seater with its engine behind the seats
  car({ id: 'kaymen', name: 'Porsha Kaymen', L: 4.38, W: 1.8, H: 1.29, wb: 2.475, fo: 0.93, tints: [WHITE, YELLOW, BLUE, GREY, RED], lamps: 2, tail: 1, sport: { power: 220, mass: 1395, top: 76, engine: 'i6', lies: 'middle', rear: 1 } }),
  // The electric sports saloon
  { ...car({ id: 'taikun', name: 'Porsha Taikun', L: 4.96, W: 1.96, H: 1.38, wb: 2.9, fo: 0.98, tints: [WHITE, BLACK, GREY, BLUE, 0x7f9b8e], lamps: 0, tail: 0, sport: { power: 390, mass: 2170, top: 70, engine: 'ev', lies: 'rear', rear: 0.6 } }), weight: 0.04 },
  // Italian mid-engined V8
  car({ id: 'tribuno', name: 'Ferrary Tribuno', L: 4.61, W: 1.98, H: 1.21, wb: 2.65, fo: 1.13, tints: [RED, RED, RED, YELLOW, BLACK, WHITE], lamps: 0, tail: 2, rim: 'silver', sport: { power: 530, mass: 1435, top: 94, engine: 'v8', lies: 'middle', rear: 1 } }),
  // Italian front-engined grand tourer
  car({ id: 'rumo', name: 'Ferrary Rumo', L: 4.66, W: 1.97, H: 1.3, wb: 2.67, fo: 1.0, tints: [GREY, RED, BLUE, SILVER], lamps: 1, tail: 1, grille: 0.62, sport: { power: 456, mass: 1570, top: 88.5, engine: 'v8', lies: 'front', rear: 1 } }),
  // Italian wedge with four driven wheels
  car({ id: 'hurakan', name: 'Lambogina Hurakan', L: 4.52, W: 1.93, H: 1.17, wb: 2.62, fo: 1.05, tints: [YELLOW, ORANGE, GREEN, WHITE, BLACK, 0x5fb336], lamps: 1, tail: 1, sport: { power: 470, mass: 1540, top: 90, engine: 'v8', lies: 'middle', rear: 0.62 } }),
  // British carbon-tubbed supercar
  car({ id: 'maklaren', name: 'MacLarren 720X', L: 4.54, W: 1.93, H: 1.2, wb: 2.67, fo: 1.08, tints: [ORANGE, GREY, BLUE, WHITE, BLACK], lamps: 2, tail: 3, sport: { power: 530, mass: 1420, top: 94, engine: 'v8', lies: 'middle', rear: 1 } }),
  // British front-engined coupe
  car({ id: 'vantij', name: 'Astin Martyn Vantij', L: 4.47, W: 1.94, H: 1.27, wb: 2.7, fo: 0.87, tints: [GREEN, GREY, BLACK, SILVER], lamps: 0, tail: 0, grille: 0.58, rim: 'silver', sport: { power: 375, mass: 1630, top: 87, engine: 'v8', lies: 'front', rear: 1 } }),
  // British lightweight with its engine behind the seats
  car({ id: 'emora', name: 'Lotas Emora', L: 4.41, W: 1.9, H: 1.23, wb: 2.575, fo: 0.99, tints: [YELLOW, GREEN, BLUE, GREY], lamps: 0, tail: 1, sport: { power: 298, mass: 1460, top: 80.5, engine: 'v6', lies: 'middle', rear: 1 } }),
  // German long-nosed coupe
  car({ id: 'gtklass', name: 'Merzedes-Bens GT-Klass', L: 4.55, W: 1.94, H: 1.29, wb: 2.63, fo: 0.92, tints: [BLACK, GREY, WHITE, YELLOW], lamps: 2, tail: 1, grille: 0.52, sport: { power: 390, mass: 1645, top: 86, engine: 'v8', lies: 'front', rear: 1 } }),
];

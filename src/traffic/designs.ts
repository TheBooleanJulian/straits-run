import type { Body, Panel, Tone, TrailerBody } from './bodies.ts';
import { SPORTS, type Sport } from './sports.ts';

/**
 * The traffic line-up: ten of the most common vehicles on Singapore's roads in each group, drawn as close look-alikes under made-up
 * names. Each comment says what a model is based on, for whoever tunes it; the game itself only ever shows the made-up name, and no
 * maker's name, badge or logo is drawn. The groups follow how the game sorts traffic (see KINDS in traffic.ts).
 *
 * The picks come from LTA's year-end 2025 vehicle statistics (the most common makes, goods vehicle and bus makes), the 2025 best
 * sellers named by the importers, and the public bus fleet lists. LTA does not count cars model by model, so `weight` (how often a
 * model turns up within its group) is our own estimate, not a statistic.
 */
export type Group = 'saloon' | 'suv' | 'mpv' | 'van' | 'lorry' | 'bus' | Riders;
/** Two-wheelers, which have their own traffic rules (RIDERS in traffic.ts): motorcycles anywhere, bicycles and e-scooters on town roads only. */
export type Riders = 'moto' | 'cycle' | 'pmd';
/** What makes it go, for the sound of passing traffic. A hybrid runs on electric power at low speed. */
export type Power = 'petrol' | 'hybrid' | 'ev' | 'diesel' | 'none';
export interface Design { id: string; name: string; group: Group; power: Power; weight: number; tints?: number[]; body: Body;
  /** A prime mover pulls a semi-trailer that bends behind it (TRAILERS). */
  trailer?: 20 | 40;
  /** A sports car's own driving figures (sports.ts). */ sport?: Sport }

const P = (x0: number, x1: number, y0: number, y1: number, c: Tone, d?: number): Panel => ({ x: [x0, x1], y: [y0, y1], c, d });
/** A panel across the middle, w either side of the centre line. */
const M = (w: number, y0: number, y1: number, c: Tone, d?: number): Panel => ({ x: [-w, w], y: [y0, y1], c, d });
const BOX: [number, number][] = [[0, 0.88], [0.015, 0.95], [0.04, 0.985], [0.1, 1], [0.95, 1], [0.99, 0.98], [1, 0.95]];
const SQUARE: [number, number][] = [[0, 0.86], [0.02, 0.93], [0.06, 0.98], [0.2, 1], [0.8, 1], [0.95, 0.98], [0.99, 0.93], [1, 0.9]];
const WHITES = [0xeeeeea, 0xeeeeea, 0xeeeeea, 0xd8dadb, 0xb9bdc0];
const GREEN = [0x4a9e3c];

export const DESIGNS: Design[] = [
  // ---------- Sports cars, rarely met ----------
  ...SPORTS,
  // ---------- Saloons and hatchbacks ----------
  // Toyota Corolla Altis (E210)
  { id: 'aldis', name: 'Doyoda Aldis', group: 'saloon', power: 'hybrid', weight: 1.6, body: { type: 'car', L: 4.63, W: 1.78, H: 1.435, wb: 2.7, fo: 0.92, r: 0.315,
    top: [[0, 0.6], [0.02, 0.68], [0.06, 0.74], [0.18, 0.84], [0.3, 0.95], [0.55, 0.98], [0.78, 1.0], [0.86, 1.03], [0.95, 1.02], [0.985, 0.97], [1, 0.95]],
    roof: [[0.3, 0], [0.37, 1.2], [0.45, 1.4], [0.56, 1.435], [0.67, 1.41], [0.75, 1.26], [0.82, 0]], s: 0.45, e: 0.7, windows: [[0.37, 0.535], [0.55, 0.74]],
    front: [P(0.42, 0.85, 0.68, 0.75, 'head'), M(0.42, 0.72, 0.745, 'chrome'), M(0.4, 0.66, 0.71, 'black'), M(0.56, 0.33, 0.56, 'black'), M(0.44, 0.27, 0.33, 'black'), P(0.6, 0.8, 0.36, 0.5, 'black'), M(0.26, 0.43, 0.54, 'plate', 0.02)],
    rear: [P(0.36, 0.86, 0.85, 0.94, 'tail'), M(0.36, 0.89, 0.915, 'chrome'), M(0.26, 0.66, 0.78, 'plate'), M(0.75, 0.3, 0.4, 'black')] } },
  // Honda Civic (FE, eleventh generation)
  { id: 'cyvic', name: 'Honta Cyvic', group: 'saloon', power: 'petrol', weight: 1.0, body: { type: 'car', L: 4.68, W: 1.8, H: 1.415, wb: 2.735, fo: 0.93, r: 0.32,
    top: [[0, 0.58], [0.02, 0.66], [0.07, 0.72], [0.2, 0.8], [0.33, 0.9], [0.55, 0.95], [0.8, 0.99], [0.9, 1.0], [0.97, 0.98], [1, 0.94]],
    roof: [[0.33, 0], [0.4, 1.18], [0.48, 1.39], [0.58, 1.415], [0.66, 1.39], [0.78, 1.18], [0.88, 0]], s: 0.48, e: 0.66, windows: [[0.4, 0.56], [0.575, 0.77]],
    front: [P(0.38, 0.86, 0.66, 0.72, 'head'), M(0.38, 0.6, 0.7, 'black'), M(0.5, 0.3, 0.46, 'black'), P(0.62, 0.82, 0.33, 0.45, 'black'), M(0.26, 0.47, 0.58, 'plate', 0.02)],
    rear: [P(0.3, 0.88, 0.86, 0.92, 'tail'), M(0.3, 0.87, 0.9, 'black'), M(0.26, 0.62, 0.74, 'plate'), M(0.8, 0.3, 0.42, 'black')] } },
  // Toyota Prius (XW50): a wedge with a kammback tail and boomerang lamps; a common taxi too
  { id: 'pryus', name: 'Doyoda Pryus', group: 'saloon', power: 'hybrid', weight: 1.0, body: { type: 'car', L: 4.54, W: 1.76, H: 1.47, wb: 2.7, fo: 0.93, r: 0.31,
    top: [[0, 0.55], [0.02, 0.62], [0.06, 0.68], [0.2, 0.78], [0.29, 0.88], [0.55, 0.95], [0.8, 1.02], [0.9, 1.05], [0.97, 1.04], [1, 1.0]],
    roof: [[0.27, 0], [0.34, 1.2], [0.42, 1.43], [0.48, 1.47], [0.58, 1.44], [0.75, 1.3], [0.92, 1.08], [0.96, 0]], s: 0.42, e: 0.6, windows: [[0.35, 0.52], [0.535, 0.76], [0.775, 0.86]],
    front: [P(0.42, 0.86, 0.62, 0.7, 'head'), M(0.3, 0.6, 0.64, 'black'), M(0.48, 0.26, 0.46, 'black'), P(0.56, 0.74, 0.3, 0.5, 'black'), M(0.26, 0.47, 0.57, 'plate', 0.02)],
    rear: [P(0.62, 0.86, 0.7, 0.97, 'tail'), M(0.62, 0.93, 0.97, 'black'), M(0.26, 0.6, 0.72, 'plate'), M(0.7, 0.28, 0.38, 'black')] } },
  // Mercedes-Benz C-Class (W205)
  { id: 'cklass', name: 'Merzedes-Bens C-Klass', group: 'saloon', power: 'petrol', weight: 1.1, body: { type: 'car', L: 4.69, W: 1.81, H: 1.44, wb: 2.84, fo: 0.83, r: 0.33,
    top: [[0, 0.6], [0.02, 0.68], [0.06, 0.74], [0.2, 0.84], [0.33, 0.95], [0.55, 0.98], [0.8, 1.0], [0.88, 1.03], [0.96, 1.02], [0.99, 0.97], [1, 0.95]],
    roof: [[0.33, 0], [0.4, 1.2], [0.47, 1.41], [0.56, 1.44], [0.66, 1.42], [0.76, 1.27], [0.84, 0]], s: 0.47, e: 0.7, windows: [[0.4, 0.55], [0.565, 0.76]],
    front: [M(0.36, 0.45, 0.68, 'black'), M(0.34, 0.56, 0.59, 'chrome', 0.02), M(0.07, 0.52, 0.63, 'chrome', 0.03), P(0.44, 0.86, 0.63, 0.72, 'head'), M(0.55, 0.28, 0.4, 'black'), P(0.6, 0.8, 0.34, 0.46, 'black'), M(0.26, 0.31, 0.41, 'plate', 0.02)],
    rear: [P(0.4, 0.88, 0.84, 0.94, 'tail'), M(0.38, 0.88, 0.9, 'chrome'), M(0.26, 0.66, 0.78, 'plate'), M(0.6, 0.3, 0.36, 'chrome'), M(0.8, 0.36, 0.44, 'black')] } },
  // BMW 3 Series (G20)
  { id: 'dreier', name: 'BWM Dreier', group: 'saloon', power: 'petrol', weight: 0.9, body: { type: 'car', L: 4.71, W: 1.83, H: 1.44, wb: 2.85, fo: 0.78, r: 0.33,
    top: [[0, 0.6], [0.02, 0.68], [0.06, 0.74], [0.2, 0.84], [0.33, 0.95], [0.55, 0.98], [0.8, 1.0], [0.88, 1.03], [0.96, 1.02], [0.99, 0.97], [1, 0.95]],
    roof: [[0.33, 0], [0.4, 1.2], [0.47, 1.41], [0.56, 1.44], [0.66, 1.42], [0.76, 1.27], [0.84, 0]], s: 0.47, e: 0.7, windows: [[0.4, 0.55], [0.565, 0.745]],
    front: [P(0.03, 0.31, 0.49, 0.69, 'chrome', 0.01), P(0.045, 0.295, 0.505, 0.675, 'black', 0.016), P(0.36, 0.86, 0.6, 0.7, 'head'), M(0.6, 0.28, 0.42, 'black'), P(0.55, 0.82, 0.3, 0.48, 'black'), M(0.26, 0.33, 0.43, 'plate', 0.02)],
    rear: [P(0.42, 0.9, 0.86, 0.94, 'tail'), P(0.72, 0.9, 0.78, 0.86, 'tail'), M(0.26, 0.66, 0.78, 'plate'), M(0.8, 0.3, 0.4, 'black')] } },
  // Tesla Model 3: no grille, a glass roof and a fastback
  { id: 'modal3', name: 'Tezla Modal 3', group: 'saloon', power: 'ev', weight: 0.7, body: { type: 'car', L: 4.72, W: 1.85, H: 1.44, wb: 2.875, fo: 0.85, r: 0.33,
    top: [[0, 0.5], [0.02, 0.58], [0.07, 0.66], [0.2, 0.76], [0.3, 0.86], [0.55, 0.95], [0.8, 1.0], [0.9, 1.03], [0.97, 1.0], [1, 0.95]],
    roof: [[0.28, 0], [0.36, 1.17], [0.45, 1.4], [0.55, 1.44], [0.66, 1.41], [0.78, 1.24], [0.88, 0]], s: 0.42, e: 0.74, roofTone: 'glass', windows: [[0.36, 0.55], [0.565, 0.77]],
    front: [P(0.5, 0.86, 0.6, 0.66, 'head'), M(0.45, 0.28, 0.36, 'black'), M(0.26, 0.38, 0.48, 'plate', 0.02)],
    rear: [P(0.4, 0.9, 0.86, 0.93, 'tail'), P(0.78, 0.9, 0.78, 0.86, 'tail'), M(0.26, 0.62, 0.74, 'plate'), M(0.75, 0.28, 0.36, 'black')] } },
  // Mazda3 hatchback (BP): a thick rear pillar and a big shield grille
  { id: 'mazta3', name: 'Mazta 3', group: 'saloon', power: 'petrol', weight: 1.0, body: { type: 'car', L: 4.46, W: 1.795, H: 1.44, wb: 2.725, fo: 0.9, r: 0.32,
    top: [[0, 0.58], [0.02, 0.66], [0.07, 0.74], [0.2, 0.82], [0.34, 0.94], [0.6, 0.98], [0.82, 1.02], [0.92, 1.03], [0.98, 1.0], [1, 0.97]],
    roof: [[0.33, 0], [0.41, 1.2], [0.5, 1.41], [0.6, 1.44], [0.7, 1.4], [0.82, 1.22], [0.93, 0]], s: 0.5, e: 0.73, windows: [[0.41, 0.58], [0.595, 0.72]],
    front: [M(0.42, 0.36, 0.62, 'black'), M(0.3, 0.3, 0.36, 'black'), P(0.3, 0.6, 0.6, 0.62, 'chrome'), P(0.5, 0.86, 0.62, 0.7, 'head'), M(0.24, 0.42, 0.52, 'plate', 0.02)],
    rear: [P(0.5, 0.84, 0.84, 0.96, 'tail'), M(0.5, 0.9, 0.93, 'black'), M(0.26, 0.62, 0.74, 'plate'), M(0.8, 0.3, 0.44, 'black')] } },
  // Hyundai Avante / Elantra (CN7): the grille runs the full width with the lamps in its corners, and an H-shaped tail
  { id: 'avanti', name: 'Hyunday Avanti', group: 'saloon', power: 'petrol', weight: 0.9, body: { type: 'car', L: 4.675, W: 1.825, H: 1.43, wb: 2.72, fo: 0.92, r: 0.32,
    top: [[0, 0.56], [0.02, 0.64], [0.07, 0.71], [0.2, 0.8], [0.32, 0.91], [0.55, 0.96], [0.8, 1.0], [0.9, 1.02], [0.97, 1.0], [1, 0.95]],
    roof: [[0.32, 0], [0.4, 1.18], [0.48, 1.4], [0.56, 1.43], [0.64, 1.41], [0.78, 1.2], [0.87, 0]], s: 0.48, e: 0.66, windows: [[0.4, 0.56], [0.575, 0.78]],
    front: [M(0.78, 0.36, 0.62, 'black'), P(0.5, 0.86, 0.62, 0.69, 'head', 0.02), M(0.26, 0.42, 0.52, 'plate', 0.02)],
    rear: [M(0.84, 0.88, 0.905, 'tail'), P(0.6, 0.88, 0.83, 0.93, 'tail'), M(0.26, 0.62, 0.74, 'plate'), M(0.8, 0.3, 0.42, 'black')] } },
  // Honda Jazz / Fit (GK): one box, a long windscreen and a tall roof
  { id: 'jass', name: 'Honta Jass', group: 'saloon', power: 'petrol', weight: 0.8, body: { type: 'car', L: 4.0, W: 1.695, H: 1.525, wb: 2.53, fo: 0.8, r: 0.3,
    top: [[0, 0.6], [0.02, 0.68], [0.06, 0.75], [0.14, 0.84], [0.21, 0.92], [0.55, 0.96], [0.8, 1.0], [0.94, 1.0], [1, 0.97]],
    roof: [[0.2, 0], [0.28, 1.15], [0.38, 1.47], [0.48, 1.525], [0.75, 1.51], [0.88, 1.44], [0.97, 0]], s: 0.4, e: 0.86, windows: [[0.27, 0.32], [0.335, 0.52], [0.535, 0.76], [0.775, 0.86]],
    front: [P(0.32, 0.8, 0.7, 0.78, 'head'), M(0.32, 0.72, 0.77, 'black'), M(0.48, 0.3, 0.5, 'black'), M(0.24, 0.4, 0.5, 'plate', 0.02)],
    rear: [P(0.56, 0.8, 0.8, 0.95, 'tail'), M(0.26, 0.6, 0.72, 'plate'), M(0.7, 0.3, 0.42, 'black')] } },
  // BYD Dolphin
  { id: 'dolfyn', name: 'BYT Dolfyn', group: 'saloon', power: 'ev', weight: 0.5, body: { type: 'car', L: 4.29, W: 1.77, H: 1.57, wb: 2.7, fo: 0.82, r: 0.31,
    top: [[0, 0.6], [0.02, 0.68], [0.07, 0.76], [0.18, 0.86], [0.27, 0.94], [0.55, 0.98], [0.8, 1.02], [0.93, 1.03], [1, 0.98]],
    roof: [[0.26, 0], [0.34, 1.2], [0.44, 1.52], [0.54, 1.57], [0.76, 1.55], [0.88, 1.45], [0.97, 0]], s: 0.44, e: 0.84, windows: [[0.33, 0.53], [0.545, 0.76], [0.775, 0.84]],
    front: [P(0.45, 0.84, 0.72, 0.79, 'head'), M(0.5, 0.3, 0.42, 'black'), P(0.3, 0.6, 0.5, 0.52, 'chrome'), M(0.24, 0.44, 0.54, 'plate', 0.02)],
    rear: [M(0.82, 0.9, 0.93, 'tail'), P(0.5, 0.82, 0.86, 0.96, 'tail'), M(0.26, 0.62, 0.74, 'plate'), M(0.75, 0.3, 0.42, 'black')] } },

  // ---------- SUVs and crossovers ----------
  // Honda Vezel / HR-V (RV): body-colour slats in the grille and a light bar across the tail
  { id: 'vesel', name: 'Honta Vesel', group: 'suv', power: 'hybrid', weight: 1.5, body: { type: 'car', L: 4.33, W: 1.79, H: 1.59, wb: 2.61, fo: 0.9, r: 0.34, low: 0.3, cladding: true,
    top: [[0, 0.68], [0.02, 0.76], [0.06, 0.83], [0.18, 0.92], [0.29, 1.02], [0.55, 1.04], [0.82, 1.07], [0.94, 1.06], [1, 1.02]],
    roof: [[0.28, 0], [0.36, 1.3], [0.46, 1.56], [0.56, 1.59], [0.72, 1.55], [0.84, 1.4], [0.95, 0]], s: 0.46, e: 0.8, windows: [[0.36, 0.55], [0.565, 0.74]],
    front: [M(0.5, 0.62, 0.8, 'black'), M(0.48, 0.66, 0.68, 'paint', 0.02), M(0.48, 0.72, 0.74, 'paint', 0.02), P(0.5, 0.86, 0.76, 0.83, 'head'), M(0.5, 0.34, 0.5, 'black'), M(0.24, 0.48, 0.58, 'plate', 0.025)],
    rear: [M(0.84, 0.95, 0.98, 'tail'), P(0.55, 0.86, 0.91, 1.0, 'tail'), M(0.26, 0.68, 0.8, 'plate'), M(0.82, 0.36, 0.5, 'black')] } },
  // Toyota Corolla Cross
  { id: 'kross', name: 'Doyoda Coruller Kross', group: 'suv', power: 'hybrid', weight: 1.0, body: { type: 'car', L: 4.46, W: 1.825, H: 1.62, wb: 2.64, fo: 0.95, r: 0.35, low: 0.32, cladding: true, rails: true,
    top: [[0, 0.7], [0.02, 0.78], [0.06, 0.86], [0.18, 0.95], [0.3, 1.04], [0.55, 1.06], [0.82, 1.09], [0.94, 1.08], [1, 1.04]],
    roof: [[0.29, 0], [0.37, 1.32], [0.46, 1.6], [0.6, 1.62], [0.78, 1.6], [0.88, 1.48], [0.96, 0]], s: 0.46, e: 0.84, windows: [[0.37, 0.55], [0.565, 0.76], [0.775, 0.85]],
    front: [M(0.55, 0.4, 0.72, 'black'), M(0.45, 0.34, 0.4, 'black'), P(0.5, 0.88, 0.78, 0.86, 'head'), M(0.5, 0.75, 0.77, 'chrome'), M(0.26, 0.52, 0.62, 'plate', 0.025)],
    rear: [P(0.4, 0.88, 0.94, 1.02, 'tail'), M(0.4, 0.97, 0.99, 'chrome'), M(0.26, 0.72, 0.84, 'plate'), M(0.82, 0.38, 0.52, 'black')] } },
  // Toyota Harrier (XU80): a long nose, a sloping tail and one thin light bar across the back
  { id: 'harryer', name: 'Doyoda Harryer', group: 'suv', power: 'hybrid', weight: 1.0, body: { type: 'car', L: 4.74, W: 1.855, H: 1.66, wb: 2.69, fo: 1.0, r: 0.35, low: 0.32, pillars: 'black',
    top: [[0, 0.68], [0.02, 0.76], [0.07, 0.84], [0.2, 0.94], [0.32, 1.04], [0.55, 1.07], [0.8, 1.1], [0.93, 1.1], [1, 1.05]],
    roof: [[0.31, 0], [0.39, 1.32], [0.48, 1.62], [0.58, 1.66], [0.72, 1.62], [0.86, 1.45], [0.95, 0]], s: 0.47, e: 0.76, windows: [[0.39, 0.56], [0.575, 0.79]],
    front: [P(0.5, 0.9, 0.8, 0.86, 'head'), M(0.5, 0.84, 0.855, 'head'), M(0.62, 0.36, 0.7, 'black'), M(0.26, 0.5, 0.6, 'plate', 0.025)],
    rear: [M(0.9, 0.98, 1.0, 'tail'), P(0.65, 0.9, 0.93, 1.0, 'tail'), M(0.26, 0.72, 0.84, 'plate'), M(0.85, 0.38, 0.5, 'black')] } },
  // BYD Atto 3: a closed nose with a bright bar between the lamps, and a silver flash on the rear pillar
  { id: 'otto3', name: 'BYT Otto 3', group: 'suv', power: 'ev', weight: 0.9, body: { type: 'car', L: 4.455, W: 1.875, H: 1.615, wb: 2.72, fo: 0.9, r: 0.35, low: 0.32, cladding: true, rails: true,
    top: [[0, 0.7], [0.02, 0.78], [0.07, 0.87], [0.2, 0.96], [0.3, 1.04], [0.55, 1.06], [0.82, 1.1], [0.94, 1.1], [1, 1.06]],
    roof: [[0.29, 0], [0.37, 1.32], [0.46, 1.58], [0.6, 1.615], [0.78, 1.59], [0.88, 1.46], [0.96, 0]], s: 0.46, e: 0.83, windows: [[0.37, 0.55], [0.565, 0.77], [0.79, 0.85]], strips: [[0.77, 0.79, 1.3, 'chrome']],
    front: [M(0.5, 0.79, 0.81, 'chrome'), P(0.5, 0.9, 0.78, 0.86, 'head'), M(0.55, 0.36, 0.52, 'black'), M(0.26, 0.56, 0.66, 'plate', 0.02)],
    rear: [M(0.9, 0.96, 1.0, 'tail'), M(0.26, 0.72, 0.84, 'plate'), M(0.84, 0.38, 0.52, 'black')] } },
  // BYD Sealion 7: a coupé-shaped SUV, slim lamps over a closed nose
  { id: 'zealion7', name: 'BYT Zealion 7', group: 'suv', power: 'ev', weight: 0.7, body: { type: 'car', L: 4.83, W: 1.925, H: 1.62, wb: 2.93, fo: 0.9, r: 0.36, low: 0.3, pillars: 'black',
    top: [[0, 0.66], [0.02, 0.74], [0.07, 0.83], [0.2, 0.92], [0.3, 1.0], [0.55, 1.03], [0.8, 1.06], [0.93, 1.06], [1, 1.0]],
    roof: [[0.29, 0], [0.38, 1.3], [0.47, 1.58], [0.56, 1.62], [0.68, 1.58], [0.84, 1.34], [0.94, 0]], s: 0.46, e: 0.7, roofTone: 'glass', windows: [[0.38, 0.56], [0.575, 0.79]],
    front: [P(0.56, 0.92, 0.8, 0.83, 'head'), P(0.62, 0.88, 0.6, 0.68, 'head'), M(0.55, 0.34, 0.48, 'black'), M(0.26, 0.5, 0.6, 'plate', 0.02)],
    rear: [M(0.92, 0.92, 0.96, 'tail'), M(0.26, 0.7, 0.82, 'plate'), M(0.85, 0.36, 0.5, 'black')] } },
  // Tesla Model Y (2025): a thin light bar across the nose and the tail
  { id: 'modaly', name: 'Tezla Modal Y', group: 'suv', power: 'ev', weight: 0.8, body: { type: 'car', L: 4.79, W: 1.92, H: 1.62, wb: 2.89, fo: 0.9, r: 0.35, low: 0.3,
    top: [[0, 0.64], [0.02, 0.72], [0.07, 0.8], [0.2, 0.9], [0.3, 0.99], [0.55, 1.04], [0.8, 1.08], [0.92, 1.1], [1, 1.04]],
    roof: [[0.28, 0], [0.37, 1.3], [0.46, 1.58], [0.55, 1.62], [0.68, 1.59], [0.82, 1.42], [0.94, 0]], s: 0.42, e: 0.78, roofTone: 'glass', windows: [[0.37, 0.56], [0.575, 0.79]],
    front: [M(0.86, 0.78, 0.795, 'head'), P(0.6, 0.86, 0.6, 0.66, 'head'), M(0.45, 0.34, 0.42, 'black'), M(0.26, 0.46, 0.56, 'plate', 0.02)],
    rear: [M(0.9, 0.96, 0.99, 'tail'), P(0.6, 0.9, 0.92, 0.99, 'tail'), M(0.26, 0.7, 0.82, 'plate'), M(0.85, 0.36, 0.48, 'black')] } },
  // Mazda CX-5 (KF)
  { id: 'kx5', name: 'Mazta KX-5', group: 'suv', power: 'petrol', weight: 0.8, body: { type: 'car', L: 4.55, W: 1.84, H: 1.68, wb: 2.7, fo: 0.95, r: 0.35, low: 0.32, cladding: true,
    top: [[0, 0.7], [0.02, 0.78], [0.07, 0.87], [0.2, 0.97], [0.31, 1.06], [0.55, 1.08], [0.82, 1.1], [0.94, 1.1], [1, 1.06]],
    roof: [[0.3, 0], [0.38, 1.35], [0.47, 1.64], [0.6, 1.68], [0.8, 1.65], [0.9, 1.5], [0.96, 0]], s: 0.47, e: 0.85, windows: [[0.38, 0.56], [0.575, 0.77], [0.785, 0.86]],
    front: [M(0.5, 0.4, 0.74, 'black'), P(0.25, 0.62, 0.72, 0.74, 'chrome'), P(0.5, 0.9, 0.74, 0.82, 'head'), M(0.26, 0.46, 0.56, 'plate', 0.025)],
    rear: [P(0.42, 0.9, 0.95, 1.04, 'tail'), M(0.42, 0.99, 1.01, 'chrome'), M(0.26, 0.74, 0.86, 'plate'), M(0.8, 0.38, 0.52, 'black')] } },
  // BMW X1 (U11): tall twin kidneys and a boxy body
  { id: 'ex1', name: 'BWM Ex1', group: 'suv', power: 'petrol', weight: 0.8, body: { type: 'car', L: 4.5, W: 1.845, H: 1.64, wb: 2.69, fo: 0.85, r: 0.35, low: 0.32, cladding: true, rails: true,
    top: [[0, 0.72], [0.02, 0.8], [0.06, 0.88], [0.2, 0.97], [0.3, 1.05], [0.55, 1.08], [0.82, 1.1], [0.94, 1.1], [1, 1.06]],
    roof: [[0.29, 0], [0.37, 1.34], [0.46, 1.62], [0.6, 1.64], [0.82, 1.62], [0.9, 1.5], [0.97, 0]], s: 0.46, e: 0.86, windows: [[0.37, 0.55], [0.565, 0.77], [0.785, 0.86]],
    front: [P(0.03, 0.35, 0.49, 0.81, 'chrome', 0.01), P(0.045, 0.335, 0.505, 0.795, 'black', 0.016), P(0.38, 0.9, 0.76, 0.84, 'head'), M(0.6, 0.34, 0.46, 'black'), M(0.26, 0.37, 0.47, 'plate', 0.025)],
    rear: [P(0.45, 0.9, 0.95, 1.04, 'tail'), M(0.26, 0.74, 0.86, 'plate'), M(0.85, 0.38, 0.52, 'black')] } },
  // Mercedes-Benz GLC (X254)
  { id: 'glz', name: 'Merzedes-Bens GLZ', group: 'suv', power: 'petrol', weight: 0.8, body: { type: 'car', L: 4.72, W: 1.89, H: 1.64, wb: 2.89, fo: 0.9, r: 0.36, low: 0.32, rails: true,
    top: [[0, 0.7], [0.02, 0.78], [0.07, 0.86], [0.2, 0.96], [0.32, 1.05], [0.55, 1.08], [0.82, 1.1], [0.94, 1.1], [1, 1.06]],
    roof: [[0.31, 0], [0.39, 1.34], [0.48, 1.6], [0.6, 1.64], [0.8, 1.61], [0.89, 1.48], [0.96, 0]], s: 0.48, e: 0.84, windows: [[0.39, 0.56], [0.575, 0.77], [0.785, 0.86]],
    front: [M(0.42, 0.5, 0.76, 'black'), M(0.4, 0.62, 0.65, 'chrome', 0.02), M(0.08, 0.57, 0.7, 'chrome', 0.03), P(0.46, 0.92, 0.74, 0.82, 'head'), M(0.6, 0.34, 0.46, 'black'), M(0.26, 0.35, 0.45, 'plate', 0.025)],
    rear: [P(0.42, 0.92, 0.95, 1.03, 'tail'), M(0.42, 0.98, 1.0, 'chrome'), M(0.26, 0.74, 0.86, 'plate'), M(0.6, 0.36, 0.42, 'chrome'), M(0.85, 0.42, 0.52, 'black')] } },
  // Hyundai Kona (SX2): one thin light bar across the top of the nose, the main lamps low in the bumper
  { id: 'konna', name: 'Hyunday Konna', group: 'suv', power: 'hybrid', weight: 0.7, body: { type: 'car', L: 4.385, W: 1.825, H: 1.585, wb: 2.66, fo: 0.88, r: 0.34, low: 0.3, cladding: true,
    top: [[0, 0.7], [0.02, 0.78], [0.07, 0.87], [0.2, 0.96], [0.3, 1.04], [0.55, 1.06], [0.82, 1.09], [0.94, 1.09], [1, 1.05]],
    roof: [[0.29, 0], [0.37, 1.3], [0.46, 1.56], [0.6, 1.585], [0.78, 1.56], [0.88, 1.44], [0.96, 0]], s: 0.46, e: 0.84, windows: [[0.37, 0.55], [0.565, 0.77], [0.785, 0.85]],
    front: [M(0.86, 0.84, 0.86, 'head'), P(0.55, 0.86, 0.52, 0.64, 'head'), M(0.45, 0.36, 0.5, 'black'), M(0.24, 0.6, 0.7, 'plate', 0.02)],
    rear: [M(0.86, 0.99, 1.01, 'tail'), P(0.6, 0.86, 0.5, 0.6, 'tail'), M(0.26, 0.74, 0.86, 'plate'), M(0.8, 0.36, 0.46, 'black')] } },

  // ---------- MPVs ----------
  // Toyota Sienta (XP170): black lines run down from the lamps; sliding doors
  { id: 'sienda', name: 'Doyoda Sienda', group: 'mpv', power: 'hybrid', weight: 1.3, body: { type: 'car', L: 4.26, W: 1.695, H: 1.675, wb: 2.75, fo: 0.75, r: 0.31, low: 0.28, slide: true,
    top: [[0, 0.62], [0.02, 0.7], [0.06, 0.78], [0.13, 0.88], [0.19, 0.96], [0.55, 1.0], [0.82, 1.02], [0.95, 1.02], [1, 0.99]],
    roof: [[0.18, 0], [0.26, 1.25], [0.35, 1.6], [0.45, 1.675], [0.85, 1.66], [0.93, 1.6], [0.98, 0]], s: 0.38, e: 0.9, windows: [[0.25, 0.3], [0.315, 0.48], [0.495, 0.74], [0.755, 0.9]],
    front: [P(0.4, 0.82, 0.73, 0.83, 'head'), P(0.62, 0.74, 0.34, 0.73, 'black'), M(0.4, 0.34, 0.5, 'black'), M(0.4, 0.69, 0.74, 'black'), M(0.24, 0.52, 0.62, 'plate', 0.02)],
    rear: [P(0.66, 0.84, 0.6, 0.97, 'tail'), M(0.26, 0.6, 0.72, 'plate'), M(0.7, 0.32, 0.42, 'black')] } },
  // Honda Freed (GB5): a chrome bar over the grille, sliding doors
  { id: 'fread', name: 'Honta Fread', group: 'mpv', power: 'hybrid', weight: 1.0, body: { type: 'car', L: 4.265, W: 1.695, H: 1.71, wb: 2.74, fo: 0.75, r: 0.31, low: 0.28, slide: true,
    top: [[0, 0.64], [0.02, 0.72], [0.06, 0.8], [0.13, 0.9], [0.19, 0.98], [0.55, 1.0], [0.82, 1.02], [0.95, 1.02], [1, 0.99]],
    roof: [[0.18, 0], [0.26, 1.25], [0.36, 1.64], [0.46, 1.71], [0.88, 1.7], [0.95, 1.64], [0.99, 0]], s: 0.38, e: 0.93, windows: [[0.25, 0.3], [0.315, 0.48], [0.495, 0.74], [0.755, 0.92]],
    front: [M(0.6, 0.74, 0.79, 'chrome', 0.02), P(0.6, 0.84, 0.72, 0.84, 'head'), M(0.45, 0.36, 0.52, 'black'), M(0.24, 0.54, 0.64, 'plate', 0.02)],
    rear: [P(0.62, 0.84, 0.6, 0.98, 'tail'), M(0.6, 0.92, 0.95, 'chrome'), M(0.26, 0.62, 0.74, 'plate'), M(0.7, 0.32, 0.42, 'black')] } },
  // Toyota Alphard (AH30): a huge chrome grille on a tall box
  { id: 'alfard', name: 'Doyoda Alfard', group: 'mpv', power: 'petrol', weight: 0.9, tints: [0xeeeeea, 0x101214, 0x101214, 0x101214, 0x55595e], body: { type: 'car', L: 4.945, W: 1.85, H: 1.895, wb: 3.0, fo: 0.95, r: 0.34, low: 0.3, slide: true, pillars: 'black', plan: SQUARE,
    top: [[0, 0.7], [0.02, 0.8], [0.06, 0.92], [0.14, 1.02], [0.2, 1.08], [0.55, 1.12], [0.85, 1.14], [0.96, 1.14], [1, 1.11]],
    roof: [[0.19, 0], [0.27, 1.4], [0.36, 1.82], [0.46, 1.895], [0.9, 1.88], [0.96, 1.82], [0.99, 0]], s: 0.38, e: 0.94, windows: [[0.26, 0.32], [0.335, 0.5], [0.515, 0.78], [0.795, 0.93]],
    front: [M(0.6, 0.36, 0.92, 'chrome', 0.02), M(0.55, 0.4, 0.88, 'black', 0.025), M(0.55, 0.5, 0.52, 'chrome', 0.03), M(0.55, 0.62, 0.64, 'chrome', 0.03), M(0.55, 0.74, 0.76, 'chrome', 0.03), P(0.62, 0.9, 0.86, 0.96, 'head'), M(0.26, 0.44, 0.54, 'plate', 0.035)],
    rear: [P(0.62, 0.9, 0.7, 1.08, 'tail'), M(0.62, 1.0, 1.03, 'chrome'), M(0.26, 0.66, 0.78, 'plate'), M(0.85, 0.32, 0.46, 'black')] } },
  // Toyota Noah (R80)
  { id: 'nowa', name: 'Doyoda Nowa', group: 'mpv', power: 'petrol', weight: 0.6, body: { type: 'car', L: 4.695, W: 1.695, H: 1.825, wb: 2.85, fo: 0.9, r: 0.32, low: 0.28, slide: true, plan: SQUARE,
    top: [[0, 0.68], [0.02, 0.78], [0.06, 0.88], [0.13, 0.98], [0.19, 1.04], [0.55, 1.06], [0.85, 1.08], [0.96, 1.08], [1, 1.05]],
    roof: [[0.18, 0], [0.26, 1.36], [0.35, 1.76], [0.44, 1.825], [0.9, 1.82], [0.96, 1.76], [0.99, 0]], s: 0.37, e: 0.94, windows: [[0.25, 0.31], [0.325, 0.49], [0.505, 0.77], [0.785, 0.93]],
    front: [M(0.6, 0.7, 0.88, 'chrome', 0.02), M(0.56, 0.72, 0.86, 'black', 0.025), P(0.6, 0.84, 0.8, 0.92, 'head'), M(0.5, 0.36, 0.56, 'black'), M(0.24, 0.5, 0.6, 'plate', 0.03)],
    rear: [P(0.64, 0.84, 0.66, 1.03, 'tail'), M(0.64, 0.96, 0.99, 'chrome'), M(0.26, 0.64, 0.76, 'plate'), M(0.75, 0.3, 0.42, 'black')] } },
  // Toyota Wish (AE20): an older, low MPV with ordinary doors
  { id: 'wysh', name: 'Doyoda Wysh', group: 'mpv', power: 'petrol', weight: 0.8, body: { type: 'car', L: 4.59, W: 1.695, H: 1.59, wb: 2.75, fo: 0.88, r: 0.31, low: 0.26,
    top: [[0, 0.6], [0.02, 0.68], [0.06, 0.75], [0.15, 0.84], [0.23, 0.92], [0.55, 0.96], [0.82, 0.99], [0.95, 0.99], [1, 0.96]],
    roof: [[0.22, 0], [0.3, 1.2], [0.4, 1.52], [0.5, 1.59], [0.82, 1.57], [0.92, 1.5], [0.98, 0]], s: 0.4, e: 0.88, windows: [[0.29, 0.33], [0.345, 0.52], [0.535, 0.75], [0.765, 0.88]],
    front: [P(0.38, 0.84, 0.68, 0.77, 'head'), M(0.38, 0.64, 0.74, 'chrome', 0.02), M(0.45, 0.3, 0.46, 'black'), M(0.24, 0.48, 0.58, 'plate', 0.02)],
    rear: [P(0.42, 0.84, 0.84, 0.94, 'tail'), M(0.26, 0.62, 0.74, 'plate'), M(0.7, 0.3, 0.4, 'black')] } },
  // Nissan Serena (C27 e-Power): a V of chrome in the grille and black pillars, so the roof seems to float
  { id: 'sirena', name: 'Nisson Sirena', group: 'mpv', power: 'hybrid', weight: 0.6, body: { type: 'car', L: 4.69, W: 1.695, H: 1.865, wb: 2.86, fo: 0.9, r: 0.32, low: 0.28, slide: true, pillars: 'black', plan: SQUARE,
    top: [[0, 0.68], [0.02, 0.78], [0.06, 0.88], [0.13, 0.98], [0.19, 1.04], [0.55, 1.06], [0.85, 1.08], [0.96, 1.08], [1, 1.05]],
    roof: [[0.18, 0], [0.26, 1.38], [0.35, 1.8], [0.44, 1.865], [0.9, 1.86], [0.96, 1.8], [0.99, 0]], s: 0.37, e: 0.94, windows: [[0.25, 0.31], [0.325, 0.49], [0.505, 0.77], [0.785, 0.93]],
    front: [M(0.45, 0.62, 0.86, 'black', 0.02), P(0.12, 0.46, 0.6, 0.64, 'chrome', 0.025), P(0.4, 0.48, 0.64, 0.86, 'chrome', 0.025), M(0.45, 0.86, 0.89, 'chrome', 0.025), P(0.48, 0.84, 0.82, 0.94, 'head'), M(0.5, 0.34, 0.52, 'black'), M(0.24, 0.5, 0.6, 'plate', 0.03)],
    rear: [P(0.62, 0.84, 0.7, 1.03, 'tail'), P(0.4, 0.84, 0.98, 1.02, 'tail'), M(0.26, 0.64, 0.76, 'plate'), M(0.75, 0.3, 0.42, 'black')] } },
  // Honda Odyssey (RC): long and low for an MPV
  { id: 'odissy', name: 'Honta Odissy', group: 'mpv', power: 'hybrid', weight: 0.6, body: { type: 'car', L: 4.84, W: 1.82, H: 1.685, wb: 2.9, fo: 0.92, r: 0.33, low: 0.28, slide: true,
    top: [[0, 0.64], [0.02, 0.72], [0.06, 0.8], [0.15, 0.9], [0.23, 0.98], [0.55, 1.02], [0.85, 1.05], [0.96, 1.05], [1, 1.02]],
    roof: [[0.22, 0], [0.3, 1.28], [0.4, 1.62], [0.5, 1.685], [0.86, 1.67], [0.94, 1.6], [0.99, 0]], s: 0.4, e: 0.9, windows: [[0.29, 0.34], [0.355, 0.52], [0.535, 0.78], [0.795, 0.92]],
    front: [M(0.66, 0.74, 0.79, 'chrome', 0.02), P(0.62, 0.88, 0.72, 0.84, 'head'), M(0.5, 0.5, 0.72, 'black'), M(0.55, 0.32, 0.46, 'black'), M(0.24, 0.38, 0.48, 'plate', 0.03)],
    rear: [P(0.5, 0.9, 0.94, 1.02, 'tail'), P(0.72, 0.9, 0.72, 0.94, 'tail'), M(0.5, 0.98, 1.0, 'chrome'), M(0.26, 0.66, 0.78, 'plate'), M(0.8, 0.3, 0.42, 'black')] } },
  // BYD M6
  { id: 'msix', name: 'BYT M-Six', group: 'mpv', power: 'ev', weight: 0.7, body: { type: 'car', L: 4.71, W: 1.81, H: 1.69, wb: 2.8, fo: 0.9, r: 0.33, low: 0.28,
    top: [[0, 0.66], [0.02, 0.74], [0.07, 0.83], [0.18, 0.93], [0.27, 1.0], [0.55, 1.03], [0.84, 1.06], [0.95, 1.06], [1, 1.02]],
    roof: [[0.26, 0], [0.34, 1.3], [0.43, 1.63], [0.52, 1.69], [0.86, 1.67], [0.93, 1.6], [0.98, 0]], s: 0.42, e: 0.9, windows: [[0.33, 0.36], [0.375, 0.53], [0.545, 0.76], [0.775, 0.9]],
    front: [M(0.5, 0.78, 0.8, 'chrome'), P(0.5, 0.88, 0.76, 0.84, 'head'), M(0.55, 0.34, 0.5, 'black'), M(0.24, 0.54, 0.64, 'plate', 0.02)],
    rear: [M(0.86, 0.96, 1.0, 'tail'), M(0.26, 0.7, 0.82, 'plate'), M(0.8, 0.34, 0.46, 'black')] } },
  // Kia Carnival (KA4, 2024): a wide grille and tall lamps standing at its sides
  { id: 'karnival', name: 'Kya Karnival', group: 'mpv', power: 'diesel', weight: 0.4, body: { type: 'car', L: 5.155, W: 1.995, H: 1.775, wb: 3.09, fo: 0.95, r: 0.35, low: 0.3, slide: true, rails: true,
    top: [[0, 0.72], [0.02, 0.82], [0.06, 0.92], [0.17, 1.02], [0.25, 1.08], [0.55, 1.12], [0.85, 1.14], [0.96, 1.14], [1, 1.1]],
    roof: [[0.24, 0], [0.32, 1.4], [0.41, 1.72], [0.5, 1.775], [0.88, 1.76], [0.95, 1.7], [0.99, 0]], s: 0.41, e: 0.92, windows: [[0.31, 0.35], [0.365, 0.52], [0.535, 0.78], [0.8, 0.92]], strips: [[0.78, 0.8, 1.35, 'chrome']],
    front: [M(0.62, 0.5, 0.86, 'black', 0.02), M(0.64, 0.86, 0.88, 'chrome', 0.022), P(0.66, 0.94, 0.58, 0.92, 'head'), M(0.26, 0.38, 0.48, 'plate', 0.03), M(0.6, 0.32, 0.46, 'black')],
    rear: [M(0.9, 1.04, 1.08, 'tail'), P(0.72, 0.94, 0.84, 1.08, 'tail'), M(0.26, 0.7, 0.82, 'plate'), M(0.85, 0.34, 0.48, 'black')] } },
  // Hyundai Staria: one light bar across the nose, a very low waist and a lot of glass
  { id: 'starya', name: 'Hyunday Starya', group: 'mpv', power: 'diesel', weight: 0.5, body: { type: 'car', L: 5.253, W: 1.997, H: 1.99, wb: 3.273, fo: 0.98, r: 0.34, low: 0.3, slide: true, pillars: 'black', tumble: 0.12,
    plan: [[0, 0.82], [0.02, 0.9], [0.06, 0.96], [0.18, 1], [0.82, 1], [0.95, 0.98], [0.99, 0.93], [1, 0.9]],
    top: [[0, 0.66], [0.02, 0.76], [0.06, 0.86], [0.12, 0.92], [0.2, 0.96], [0.55, 0.98], [0.85, 1.0], [0.96, 1.0], [1, 0.98]],
    roof: [[0.14, 0], [0.22, 1.35], [0.32, 1.86], [0.42, 1.99], [0.88, 1.98], [0.95, 1.9], [0.99, 0]], s: 0.36, e: 0.93, windows: [[0.2, 0.3], [0.315, 0.48], [0.495, 0.8], [0.815, 0.93]],
    front: [M(0.94, 0.9, 0.92, 'head'), M(0.7, 0.42, 0.7, 'black'), P(0.66, 0.92, 0.7, 0.84, 'head'), M(0.26, 0.34, 0.44, 'plate', 0.03)],
    rear: [P(0.8, 0.94, 0.5, 0.96, 'tail'), M(0.26, 0.62, 0.74, 'plate'), M(0.85, 0.32, 0.44, 'black')] } },

  // ---------- Vans and pick-ups ----------
  // Toyota Hiace (H200 panel van)
  { id: 'hyace', name: 'Doyoda Hyace', group: 'van', power: 'diesel', weight: 1.4, tints: WHITES, body: { type: 'car', L: 4.695, W: 1.695, H: 1.98, wb: 2.57, fo: 0.95, r: 0.31, low: 0.28, plan: BOX, tumble: 0.08, slide: true, rim: 'white',
    top: [[0, 0.66], [0.02, 0.76], [0.05, 0.86], [0.09, 0.98], [0.12, 1.04], [0.5, 1.06], [0.9, 1.08], [1, 1.06]],
    roof: [[0.11, 0], [0.18, 1.5], [0.24, 1.92], [0.3, 1.98], [0.97, 1.98], [0.99, 1.9], [1, 0]], s: 0.26, e: 0.985, windows: [[0.17, 0.29]],
    front: [P(0.5, 0.82, 0.78, 0.92, 'head'), M(0.5, 0.78, 0.9, 'black'), M(0.5, 0.84, 0.86, 'grey', 0.02), M(0.8, 0.36, 0.56, 'grey'), M(0.24, 0.4, 0.5, 'plate', 0.03)],
    rear: [P(0.7, 0.82, 0.5, 0.9, 'tail'), M(0.26, 0.6, 0.72, 'plate'), M(0.84, 0.3, 0.42, 'grey')] } },
  // Nissan NV350 Urvan / Caravan
  { id: 'urban', name: 'Nisson Urban 350', group: 'van', power: 'diesel', weight: 1.2, tints: WHITES, body: { type: 'car', L: 4.695, W: 1.695, H: 1.99, wb: 2.94, fo: 0.75, r: 0.31, low: 0.28, plan: BOX, tumble: 0.08, slide: true, rim: 'white',
    top: [[0, 0.66], [0.02, 0.76], [0.05, 0.88], [0.09, 1.0], [0.12, 1.06], [0.5, 1.08], [0.9, 1.1], [1, 1.08]],
    roof: [[0.11, 0], [0.17, 1.45], [0.23, 1.9], [0.29, 1.99], [0.97, 1.99], [0.99, 1.9], [1, 0]], s: 0.25, e: 0.985, windows: [[0.16, 0.28]],
    front: [P(0.5, 0.84, 0.76, 0.94, 'head'), M(0.5, 0.74, 0.9, 'black'), M(0.5, 0.86, 0.88, 'chrome', 0.02), M(0.8, 0.36, 0.58, 'grey'), M(0.24, 0.4, 0.5, 'plate', 0.03)],
    rear: [P(0.7, 0.82, 0.48, 0.92, 'tail'), M(0.26, 0.58, 0.7, 'plate'), M(0.84, 0.3, 0.42, 'grey')] } },
  // Nissan NV200
  { id: 'nv202', name: 'Nisson NV202', group: 'van', power: 'petrol', weight: 1.0, tints: WHITES, body: { type: 'car', L: 4.4, W: 1.695, H: 1.86, wb: 2.725, fo: 0.85, r: 0.31, low: 0.28, plan: BOX, tumble: 0.1, slide: true,
    top: [[0, 0.62], [0.02, 0.7], [0.06, 0.8], [0.14, 0.92], [0.2, 1.0], [0.55, 1.02], [0.9, 1.04], [1, 1.02]],
    roof: [[0.19, 0], [0.26, 1.35], [0.34, 1.78], [0.42, 1.86], [0.97, 1.86], [0.99, 1.8], [1, 0]], s: 0.38, e: 0.985, windows: [[0.25, 0.31], [0.325, 0.46]],
    front: [P(0.42, 0.82, 0.72, 0.84, 'head'), M(0.42, 0.7, 0.82, 'black'), M(0.6, 0.32, 0.5, 'black'), M(0.24, 0.4, 0.5, 'plate', 0.03)],
    rear: [P(0.66, 0.82, 0.64, 0.98, 'tail'), M(0.26, 0.56, 0.68, 'plate'), M(0.8, 0.3, 0.42, 'black')] } },
  // Toyota TownAce / LiteAce van: a flat face and almost no bonnet
  { id: 'taunace', name: 'Doyoda Taunace', group: 'van', power: 'petrol', weight: 0.7, tints: WHITES, body: { type: 'car', L: 4.065, W: 1.665, H: 1.915, wb: 2.65, fo: 0.63, r: 0.3, low: 0.28, plan: BOX, tumble: 0.08, slide: true,
    top: [[0, 0.64], [0.02, 0.74], [0.04, 0.84], [0.06, 0.94], [0.08, 1.0], [0.5, 1.02], [1, 1.02]],
    roof: [[0.07, 0], [0.12, 1.5], [0.17, 1.86], [0.23, 1.915], [0.97, 1.915], [0.99, 1.86], [1, 0]], s: 0.2, e: 0.985, windows: [[0.11, 0.28]],
    front: [P(0.5, 0.8, 0.76, 0.92, 'head'), M(0.5, 0.78, 0.9, 'black'), M(0.7, 0.36, 0.54, 'black'), M(0.24, 0.4, 0.5, 'plate', 0.03)],
    rear: [P(0.66, 0.8, 0.5, 0.9, 'tail'), M(0.26, 0.56, 0.68, 'plate'), M(0.8, 0.3, 0.42, 'black')] } },
  // Toyota Hilux (double cab)
  { id: 'hylux', name: 'Doyoda Hylux', group: 'van', power: 'diesel', weight: 0.12, body: { type: 'car', L: 5.33, W: 1.855, H: 1.815, wb: 3.085, fo: 0.95, r: 0.38, low: 0.42, bed: 0.625,
    top: [[0, 0.86], [0.02, 0.96], [0.06, 1.04], [0.18, 1.1], [0.28, 1.18], [0.55, 1.2], [0.62, 1.21], [0.64, 1.22], [1, 1.22]],
    roof: [[0.27, 0], [0.34, 1.45], [0.4, 1.78], [0.47, 1.815], [0.6, 1.81], [0.62, 1.75], [0.625, 0]], s: 0.41, e: 0.61, windows: [[0.35, 0.46], [0.475, 0.6]],
    front: [M(0.5, 0.6, 0.98, 'black'), M(0.52, 0.96, 0.99, 'chrome'), P(0.5, 0.9, 0.92, 1.02, 'head'), M(0.85, 0.42, 0.6, 'dark'), M(0.24, 0.5, 0.6, 'plate', 0.03)],
    rear: [P(0.82, 0.92, 0.82, 1.14, 'tail'), M(0.88, 0.42, 0.56, 'chrome'), M(0.26, 0.6, 0.72, 'plate')] } },
  // Isuzu D-Max (RG)
  { id: 'dmaks', name: 'Izuzu D-Maks', group: 'van', power: 'diesel', weight: 0.12, body: { type: 'car', L: 5.265, W: 1.87, H: 1.785, wb: 3.125, fo: 0.9, r: 0.38, low: 0.42, bed: 0.625,
    top: [[0, 0.86], [0.02, 0.96], [0.06, 1.04], [0.18, 1.1], [0.28, 1.17], [0.55, 1.19], [0.62, 1.2], [0.64, 1.21], [1, 1.21]],
    roof: [[0.27, 0], [0.34, 1.44], [0.4, 1.75], [0.47, 1.785], [0.6, 1.78], [0.62, 1.72], [0.625, 0]], s: 0.41, e: 0.61, windows: [[0.35, 0.46], [0.475, 0.6]],
    front: [M(0.6, 0.62, 0.98, 'black'), M(0.58, 0.86, 0.9, 'chrome', 0.02), P(0.6, 0.92, 0.94, 1.04, 'head'), M(0.85, 0.42, 0.6, 'grey'), M(0.24, 0.48, 0.58, 'plate', 0.03)],
    rear: [P(0.82, 0.92, 0.84, 1.12, 'tail'), M(0.88, 0.42, 0.56, 'grey'), M(0.26, 0.6, 0.72, 'plate')] } },
  // Mitsubishi Triton (2024)
  { id: 'tryton', name: 'Mitsubashi Tryton', group: 'van', power: 'diesel', weight: 0.07, body: { type: 'car', L: 5.32, W: 1.865, H: 1.795, wb: 3.13, fo: 0.92, r: 0.38, low: 0.42, bed: 0.625,
    top: [[0, 0.88], [0.02, 0.98], [0.06, 1.06], [0.18, 1.12], [0.28, 1.18], [0.55, 1.2], [0.62, 1.21], [0.64, 1.22], [1, 1.22]],
    roof: [[0.27, 0], [0.34, 1.45], [0.4, 1.76], [0.47, 1.795], [0.6, 1.79], [0.62, 1.73], [0.625, 0]], s: 0.41, e: 0.61, windows: [[0.35, 0.46], [0.475, 0.6]],
    front: [M(0.45, 0.62, 0.98, 'black'), P(0.45, 0.56, 0.5, 0.96, 'chrome', 0.02), P(0.5, 0.92, 0.95, 1.04, 'head'), P(0.6, 0.88, 0.6, 0.7, 'head'), M(0.85, 0.42, 0.58, 'dark'), M(0.24, 0.48, 0.58, 'plate', 0.03)],
    rear: [P(0.8, 0.92, 0.84, 1.12, 'tail'), M(0.88, 0.42, 0.56, 'grey'), M(0.26, 0.6, 0.72, 'plate')] } },
  // Ford Ranger (2022): C-shaped lamps either side of a tall grille
  { id: 'rangr', name: 'Fourd Rangr', group: 'van', power: 'diesel', weight: 0.06, body: { type: 'car', L: 5.37, W: 1.92, H: 1.88, wb: 3.27, fo: 0.95, r: 0.39, low: 0.44, bed: 0.62,
    top: [[0, 0.9], [0.02, 1.0], [0.06, 1.08], [0.18, 1.14], [0.28, 1.2], [0.55, 1.22], [0.61, 1.23], [0.63, 1.24], [1, 1.24]],
    roof: [[0.27, 0], [0.34, 1.5], [0.4, 1.84], [0.47, 1.88], [0.59, 1.87], [0.61, 1.8], [0.62, 0]], s: 0.41, e: 0.6, windows: [[0.35, 0.46], [0.475, 0.595]],
    front: [M(0.52, 0.62, 1.02, 'black'), P(0.52, 0.94, 0.92, 1.05, 'head'), P(0.52, 0.6, 0.66, 0.92, 'head'), M(0.5, 0.8, 0.83, 'grey', 0.02), M(0.9, 0.44, 0.6, 'grey'), M(0.24, 0.5, 0.6, 'plate', 0.03)],
    rear: [P(0.82, 0.94, 0.84, 1.14, 'tail'), M(0.9, 0.44, 0.58, 'grey'), M(0.26, 0.62, 0.74, 'plate')] } },
  // Mercedes-Benz Sprinter (VS30, high roof)
  { id: 'sprynter', name: 'Merzedes-Bens Sprynter', group: 'van', power: 'diesel', weight: 0.4, tints: WHITES, body: { type: 'car', L: 5.93, W: 2.02, H: 2.6, wb: 3.665, fo: 0.95, r: 0.36, low: 0.32, plan: BOX, tumble: 0.08, slide: true,
    top: [[0, 0.7], [0.02, 0.8], [0.05, 0.92], [0.12, 1.06], [0.17, 1.14], [0.5, 1.16], [1, 1.16]],
    roof: [[0.16, 0], [0.22, 1.6], [0.27, 2.1], [0.33, 2.36], [0.4, 2.6], [0.98, 2.6], [0.995, 2.5], [1, 0]], s: 0.36, e: 0.99, windows: [[0.21, 0.3]],
    front: [M(0.36, 0.72, 1.02, 'black'), M(0.34, 0.88, 0.9, 'chrome', 0.02), M(0.07, 0.84, 0.95, 'chrome', 0.03), P(0.38, 0.86, 0.9, 1.06, 'head'), M(0.9, 0.36, 0.62, 'dark'), M(0.24, 0.44, 0.54, 'plate', 0.03)],
    rear: [P(0.86, 0.98, 0.4, 1.1, 'tail'), M(0.9, 0.3, 0.4, 'dark'), M(0.26, 0.5, 0.62, 'plate')] } },
  // The ambulance: the same van, as the ones here are, with a darkened window in the sliding door. The markings are the game's own, not any service's
  { id: 'ambul', name: 'Merzedes-Bens Sprynter Ambulance', group: 'van', power: 'diesel', weight: 0.08, tints: [0xf2f2ee], body: { type: 'car', L: 5.93, W: 2.02, H: 2.6, wb: 3.665, fo: 0.95, r: 0.36, low: 0.32, plan: BOX, tumble: 0.08, slide: true, rescue: true, rim: 'silver',
    top: [[0, 0.7], [0.02, 0.8], [0.05, 0.92], [0.12, 1.06], [0.17, 1.14], [0.5, 1.16], [1, 1.16]],
    roof: [[0.16, 0], [0.22, 1.6], [0.27, 2.1], [0.33, 2.36], [0.4, 2.6], [0.98, 2.6], [0.995, 2.5], [1, 0]], s: 0.36, e: 0.99, windows: [[0.21, 0.3], [0.385, 0.615]],
    front: [M(0.36, 0.72, 1.02, 'black'), M(0.34, 0.88, 0.9, 'chrome', 0.02), M(0.07, 0.84, 0.95, 'chrome', 0.03), P(0.38, 0.86, 0.9, 1.06, 'head'), M(0.9, 0.36, 0.62, 'dark'), M(0.24, 0.44, 0.54, 'plate', 0.03)],
    rear: [P(0.86, 0.98, 0.4, 1.1, 'tail'), M(0.9, 0.3, 0.4, 'dark'), M(0.26, 0.5, 0.62, 'plate')] } },
  // Maxus eDeliver 3: a small electric van with a closed nose
  { id: 'edelyver', name: 'Maksus eDelyver 3', group: 'van', power: 'ev', weight: 0.4, tints: WHITES, body: { type: 'car', L: 4.555, W: 1.78, H: 1.9, wb: 2.91, fo: 0.78, r: 0.32, low: 0.28, plan: BOX, tumble: 0.1, slide: true,
    top: [[0, 0.64], [0.02, 0.72], [0.06, 0.82], [0.13, 0.94], [0.18, 1.0], [0.5, 1.02], [1, 1.02]],
    roof: [[0.17, 0], [0.24, 1.38], [0.32, 1.82], [0.4, 1.9], [0.97, 1.9], [0.99, 1.84], [1, 0]], s: 0.36, e: 0.985, windows: [[0.23, 0.29], [0.305, 0.43]],
    front: [P(0.42, 0.86, 0.76, 0.86, 'head'), M(0.42, 0.74, 0.84, 'black'), M(0.8, 0.32, 0.52, 'black'), M(0.24, 0.4, 0.5, 'plate', 0.03)],
    rear: [P(0.72, 0.86, 0.6, 0.96, 'tail'), M(0.84, 0.3, 0.42, 'black'), M(0.26, 0.5, 0.62, 'plate')] } },

  // ---------- Lorries ----------
  // Isuzu N-series (NPR) with a box body
  { id: 'elv', name: 'Izuzu Elv', group: 'lorry', power: 'diesel', weight: 1.4, tints: WHITES, body: { type: 'lorry', L: 6.9, W: 2.1, r: 0.39, axles: [1.1, 4.45], load: 'box', loadH: 2.3, loadTone: 0xe8e8e4,
    cab: { L: 1.65, W: 1.995, H: 2.3, screen: 1.45, slope: 0.18, round: 0.09 },
    front: [P(0.66, 0.95, 0.95, 1.3, 'head'), M(0.62, 1.0, 1.35, 'black'), M(0.6, 1.16, 1.2, 'chrome', 0.02), M(1.0, 0.52, 0.7, 'dark'), M(0.26, 0.72, 0.84, 'plate', 0.03)],
    rear: [P(0.75, 1.0, 0.66, 0.78, 'tail'), M(0.26, 0.66, 0.78, 'plate')] } },
  // Hino 300 (Dutro) with an open deck
  { id: 'dutroh', name: 'Hyno Dutroh', group: 'lorry', power: 'diesel', weight: 1.3, tints: WHITES, body: { type: 'lorry', L: 6.6, W: 2.05, r: 0.38, axles: [1.1, 4.4], load: 'flat', loadH: 0.5, loadTone: 0x9aa0a4,
    cab: { L: 1.6, W: 1.995, H: 2.25, screen: 1.45, slope: 0.22, round: 0.12 },
    front: [P(0.62, 0.95, 1.0, 1.32, 'head'), M(0.55, 1.05, 1.35, 'black'), M(0.5, 1.2, 1.24, 'chrome', 0.02), M(1.0, 0.52, 0.72, 'grey'), M(0.26, 0.74, 0.86, 'plate', 0.03)],
    rear: [P(0.75, 0.98, 0.66, 0.78, 'tail'), M(0.26, 0.66, 0.78, 'plate')] } },
  // Mitsubishi Fuso Canter with a canvas cover
  { id: 'kanter', name: 'Fuzo Kanter', group: 'lorry', power: 'diesel', weight: 1.2, tints: [0xeeeeea, 0xeeeeea, 0xb8cfe0], body: { type: 'lorry', L: 6.7, W: 2.1, r: 0.39, axles: [1.1, 4.5], load: 'canvas', loadH: 2.3, loadTone: 0x2d5d8c,
    cab: { L: 1.6, W: 2.0, H: 2.3, screen: 1.5, slope: 0.2 },
    front: [P(0.62, 0.96, 1.0, 1.28, 'head'), M(0.6, 1.05, 1.4, 'black'), M(0.58, 1.18, 1.21, 'chrome', 0.02), M(1.0, 0.52, 0.72, 'dark'), M(0.26, 0.74, 0.86, 'plate', 0.03)],
    rear: [P(0.75, 1.0, 0.66, 0.78, 'tail'), M(0.26, 0.66, 0.78, 'plate')] } },
  // Toyota Dyna (narrow cab, older) with a tray
  { id: 'dyner', name: 'Doyoda Dyner', group: 'lorry', power: 'diesel', weight: 0.7, tints: [0xeeeeea, 0xeeeeea, 0x9fb3c4], body: { type: 'lorry', L: 5.9, W: 1.9, r: 0.36, axles: [1.0, 3.9], load: 'flat', loadH: 0.5, loadTone: 0x8a9095,
    cab: { L: 1.5, W: 1.7, H: 2.1, screen: 1.35, slope: 0.12, round: 0.06 },
    front: [P(0.5, 0.82, 0.98, 1.14, 'head'), M(0.45, 0.98, 1.2, 'black'), M(0.86, 0.52, 0.7, 'grey'), M(0.26, 0.72, 0.84, 'plate', 0.03)],
    rear: [P(0.7, 0.9, 0.64, 0.76, 'tail'), M(0.26, 0.64, 0.76, 'plate')] } },
  // Isuzu F-series (Forward) with a box body
  { id: 'forwerd', name: 'Izuzu Forwerd', group: 'lorry', power: 'diesel', weight: 0.9, tints: WHITES, body: { type: 'lorry', L: 9.5, W: 2.45, r: 0.46, axles: [1.25, 6.1, 7.4], load: 'box', loadH: 2.6, loadTone: 0xdcdcd8,
    cab: { L: 1.9, W: 2.3, H: 2.55, screen: 1.65, slope: 0.18 },
    front: [P(0.82, 1.1, 1.1, 1.42, 'head'), M(0.78, 1.15, 1.55, 'black'), M(0.75, 1.35, 1.4, 'chrome', 0.02), M(1.12, 0.6, 0.85, 'grey'), M(0.26, 0.86, 0.98, 'plate', 0.03)],
    rear: [P(0.9, 1.15, 0.72, 0.86, 'tail'), M(0.26, 0.72, 0.84, 'plate')] } },
  // Hino 500 (Ranger) with a loader crane
  { id: 'rangar', name: 'Hyno Rangar', group: 'lorry', power: 'diesel', weight: 0.7, tints: WHITES, body: { type: 'lorry', L: 9.0, W: 2.45, r: 0.46, axles: [1.25, 5.5, 6.8], load: 'crane', loadH: 0.5, loadTone: 0xc8302a,
    cab: { L: 1.9, W: 2.3, H: 2.6, screen: 1.65, slope: 0.24, round: 0.1 },
    front: [P(0.75, 1.1, 1.12, 1.42, 'head'), M(0.7, 1.18, 1.55, 'black'), M(0.68, 1.42, 1.46, 'chrome', 0.02), M(1.12, 0.6, 0.86, 'grey'), M(0.26, 0.86, 0.98, 'plate', 0.03)],
    rear: [P(0.9, 1.15, 0.72, 0.86, 'tail'), M(0.26, 0.72, 0.84, 'plate')] } },
  // Mitsubishi Fuso Fighter tipper
  { id: 'fyter', name: 'Fuzo Fyter', group: 'lorry', power: 'diesel', weight: 0.6, tints: WHITES, body: { type: 'lorry', L: 8.0, W: 2.45, r: 0.46, axles: [1.25, 5.1], load: 'tipper', loadH: 1.2, loadTone: 0xc65a1e,
    cab: { L: 1.85, W: 2.3, H: 2.55, screen: 1.65, slope: 0.2 },
    front: [P(0.78, 1.1, 1.1, 1.36, 'head'), M(0.72, 1.15, 1.55, 'black'), M(0.7, 1.3, 1.33, 'chrome', 0.02), M(0.7, 1.45, 1.48, 'chrome', 0.02), M(1.12, 0.6, 0.86, 'dark'), M(0.26, 0.86, 0.98, 'plate', 0.03)],
    rear: [P(0.9, 1.15, 0.72, 0.86, 'tail'), M(0.26, 0.72, 0.84, 'plate')] } },
  // Scania P/G-series prime mover, pulling a 40-foot container on a semi-trailer that bends behind it
  { id: 'skania', name: 'Skania G-Serie', group: 'lorry', power: 'diesel', weight: 0.8, trailer: 40, tints: [0xeeeeea, 0xc8202a, 0x2a4f8a, 0x1a1c1f], body: { type: 'lorry', L: 6.1, W: 2.5, r: 0.52, axles: [1.4, 4.1, 5.4], load: 'fifth', loadH: 0, loadTone: 0x1a1c1f,
    cab: { L: 2.2, W: 2.5, H: 3.0, screen: 1.95, slope: 0.12, pod: 0.35, round: 0.06 },
    front: [M(0.95, 1.35, 1.9, 'black'), M(0.92, 1.5, 1.53, 'grey', 0.02), M(0.92, 1.65, 1.68, 'grey', 0.02), M(0.92, 1.8, 1.83, 'grey', 0.02), P(0.85, 1.22, 0.82, 1.02, 'head'), M(1.24, 0.6, 0.9, 'dark'), M(0.26, 0.9, 1.02, 'plate', 0.03)],
    rear: [P(0.95, 1.2, 0.66, 0.78, 'tail'), M(0.26, 0.66, 0.78, 'plate')] } },
  // Volvo FM prime mover, pulling a 20-foot container on a semi-trailer
  { id: 'volvoe', name: 'Volvoe FN', group: 'lorry', power: 'diesel', weight: 0.6, trailer: 20, tints: [0xeeeeea, 0x2a4f8a, 0x8a8f94], body: { type: 'lorry', L: 6.1, W: 2.5, r: 0.52, axles: [1.4, 4.1, 5.4], load: 'fifth', loadH: 0, loadTone: 0x1a1c1f,
    cab: { L: 2.2, W: 2.5, H: 2.95, screen: 1.9, slope: 0.14, pod: 0.3, round: 0.07 },
    front: [M(0.9, 1.3, 1.85, 'black'), M(0.88, 1.55, 1.6, 'chrome', 0.02), P(0.8, 1.22, 0.85, 1.15, 'head'), M(1.24, 0.6, 0.85, 'dark'), M(0.26, 0.9, 1.02, 'plate', 0.03)],
    rear: [P(0.95, 1.2, 0.66, 0.78, 'tail'), M(0.26, 0.66, 0.78, 'plate')] } },
  // Isuzu Giga concrete mixer
  { id: 'gyga', name: 'Izuzu Gyga', group: 'lorry', power: 'diesel', weight: 0.5, tints: WHITES, body: { type: 'lorry', L: 8.4, W: 2.49, r: 0.5, axles: [1.3, 5.2, 6.5], load: 'mixer', loadH: 2.0, loadTone: 0xe7e7e2,
    cab: { L: 2.0, W: 2.45, H: 2.75, screen: 1.8, slope: 0.2 },
    front: [P(0.82, 1.2, 1.15, 1.45, 'head'), M(0.75, 1.2, 1.7, 'black'), M(0.72, 1.5, 1.55, 'chrome', 0.02), M(1.2, 0.62, 0.9, 'dark'), M(0.26, 0.92, 1.04, 'plate', 0.03)],
    rear: [P(0.95, 1.2, 0.72, 0.86, 'tail'), M(0.26, 0.72, 0.84, 'plate')] } },

  // Special vehicles, drawn from the trade and not from any one maker's model.
  // Heavy tipper on four axles, for earth and building sites
  { id: 'dumper', name: 'Hyno Heavy Tipper', group: 'lorry', power: 'diesel', weight: 1.0, tints: [0xeeeeea, 0xe0a81c, 0x2a5a9a, 0xb3222a], body: { type: 'lorry', L: 8.6, W: 2.49, r: 0.52, axles: [1.3, 3.0, 5.7, 7.0], load: 'dump', loadH: 1.55, loadTone: 0xc65a1e,
    cab: { L: 1.95, W: 2.42, H: 2.75, screen: 1.8, slope: 0.18, round: 0.09 },
    front: [P(0.82, 1.1, 1.1, 1.38, 'head'), M(0.76, 1.15, 1.6, 'black'), M(0.72, 1.4, 1.44, 'chrome', 0.02), M(1.12, 0.6, 0.86, 'dark'), M(0.26, 0.86, 0.98, 'plate', 0.03)],
    rear: [P(0.9, 1.15, 0.72, 0.86, 'tail'), M(0.26, 0.72, 0.84, 'plate')] } },
  // Heavy tipper on three axles
  { id: 'dumper3', name: 'Skania Site Tipper', group: 'lorry', power: 'diesel', weight: 0.7, tints: [0xeeeeea, 0xe0a81c, 0x3f7f4a], body: { type: 'lorry', L: 8.0, W: 2.49, r: 0.52, axles: [1.3, 5.0, 6.3], load: 'dump', loadH: 1.45, loadTone: 0x8a8f94,
    cab: { L: 1.95, W: 2.42, H: 2.75, screen: 1.8, slope: 0.18, round: 0.09 },
    front: [P(0.82, 1.1, 1.1, 1.38, 'head'), M(0.76, 1.15, 1.6, 'black'), M(0.72, 1.4, 1.44, 'chrome', 0.02), M(1.12, 0.6, 0.86, 'dark'), M(0.26, 0.86, 0.98, 'plate', 0.03)],
    rear: [P(0.9, 1.15, 0.72, 0.86, 'tail'), M(0.26, 0.72, 0.84, 'plate')] } },
  // Rear-loading refuse compactor
  { id: 'refuse', name: 'Izuzu Refuse Truck', group: 'lorry', power: 'diesel', weight: 0.45, tints: [0xeeeeea, 0x3f8f3a, 0x2aa7a0], body: { type: 'lorry', L: 9.0, W: 2.49, r: 0.5, axles: [1.3, 5.2, 6.5], load: 'refuse', loadH: 2.35, loadTone: 0x5a6166,
    cab: { L: 1.95, W: 2.42, H: 2.75, screen: 1.8, slope: 0.18, round: 0.09 },
    front: [P(0.82, 1.1, 1.1, 1.38, 'head'), M(0.76, 1.15, 1.6, 'black'), M(0.72, 1.4, 1.44, 'chrome', 0.02), M(1.12, 0.6, 0.86, 'dark'), M(0.26, 0.86, 0.98, 'plate', 0.03)],
    rear: [P(0.9, 1.15, 0.72, 0.86, 'tail'), M(0.26, 0.72, 0.84, 'plate')] } },
  // Rigid fuel tanker
  { id: 'tanker', name: 'Volvoe Fuel Tanker', group: 'lorry', power: 'diesel', weight: 0.4, tints: [0xeeeeea, 0xb3222a, 0x2a4f8a], body: { type: 'lorry', L: 9.4, W: 2.49, r: 0.5, axles: [1.35, 5.8, 7.1], load: 'tanker', loadH: 1.85, loadTone: 0xd5d9dc,
    cab: { L: 1.95, W: 2.42, H: 2.75, screen: 1.8, slope: 0.18, round: 0.09 },
    front: [P(0.82, 1.1, 1.1, 1.38, 'head'), M(0.76, 1.15, 1.6, 'black'), M(0.72, 1.4, 1.44, 'chrome', 0.02), M(1.12, 0.6, 0.86, 'dark'), M(0.26, 0.86, 0.98, 'plate', 0.03)],
    rear: [P(0.9, 1.15, 0.72, 0.86, 'tail'), M(0.26, 0.72, 0.84, 'plate')] } },
  // Fire engine
  { id: 'fireeng', name: 'MAAN Fire Engine', group: 'lorry', power: 'diesel', weight: 0.12, tints: [0xb3161c], body: { type: 'lorry', L: 8.2, W: 2.49, r: 0.5, axles: [1.4, 5.9], load: 'fire', loadH: 2.0, loadTone: 0xb3161c,
    cab: { L: 1.9, W: 2.45, H: 2.85, screen: 1.7, slope: 0.12, round: 0.08 },
    front: [P(0.82, 1.1, 1.1, 1.38, 'head'), M(0.76, 1.15, 1.6, 'black'), M(0.72, 1.4, 1.44, 'chrome', 0.02), M(1.12, 0.6, 0.86, 'dark'), M(0.26, 0.86, 0.98, 'plate', 0.03)],
    rear: [P(0.9, 1.15, 0.72, 0.86, 'tail'), M(0.26, 0.72, 0.84, 'plate')] } },
  // Flatbed recovery truck
  { id: 'tow', name: 'Izuzu Recovery Truck', group: 'lorry', power: 'diesel', weight: 0.35, tints: [0xe0a81c, 0xeeeeea, 0xb3222a], body: { type: 'lorry', L: 7.6, W: 2.2, r: 0.42, axles: [1.15, 5.0], load: 'tow', loadH: 0.9, loadTone: 0xe0a81c,
    cab: { L: 1.6, W: 1.995, H: 2.25, screen: 1.45, slope: 0.2, round: 0.1 },
    front: [P(0.62, 0.95, 0.98, 1.28, 'head'), M(0.58, 1.02, 1.35, 'black'), M(1.0, 0.52, 0.7, 'dark'), M(0.26, 0.72, 0.84, 'plate', 0.03)],
    rear: [P(0.75, 0.98, 0.66, 0.78, 'tail'), M(0.26, 0.66, 0.78, 'plate')] } },
  // Work platform, for street lamps and trees
  { id: 'bucket', name: 'Hyno Lift Truck', group: 'lorry', power: 'diesel', weight: 0.25, tints: WHITES, body: { type: 'lorry', L: 7.2, W: 2.15, r: 0.42, axles: [1.1, 4.7], load: 'bucket', loadH: 2.1, loadTone: 0xe07a1c,
    cab: { L: 1.6, W: 1.995, H: 2.25, screen: 1.45, slope: 0.2, round: 0.1 },
    front: [P(0.62, 0.95, 0.98, 1.28, 'head'), M(0.58, 1.02, 1.35, 'black'), M(1.0, 0.52, 0.7, 'dark'), M(0.26, 0.72, 0.84, 'plate', 0.03)],
    rear: [P(0.75, 0.98, 0.66, 0.78, 'tail'), M(0.26, 0.66, 0.78, 'plate')] } },
  // Slatted sides, carrying crates
  { id: 'stake', name: 'Mitsubashi Stake Truck', group: 'lorry', power: 'diesel', weight: 0.4, tints: WHITES, body: { type: 'lorry', L: 6.8, W: 2.1, r: 0.39, axles: [1.1, 4.5], load: 'stake', loadH: 1.5, loadTone: 0x9a6a38,
    cab: { L: 1.6, W: 1.995, H: 2.25, screen: 1.45, slope: 0.2, round: 0.1 },
    front: [P(0.62, 0.95, 0.98, 1.28, 'head'), M(0.58, 1.02, 1.35, 'black'), M(1.0, 0.52, 0.7, 'dark'), M(0.26, 0.72, 0.84, 'plate', 0.03)],
    rear: [P(0.75, 0.98, 0.66, 0.78, 'tail'), M(0.26, 0.66, 0.78, 'plate')] } },

  // ---------- Buses ----------
  // Volvo B9TL with a Wright Eclipse Gemini 2 body: the most common public bus
  { id: 'b9dl', name: 'Volvoe B9DL', group: 'bus', power: 'diesel', weight: 1.6, tints: GREEN, body: { type: 'bus', L: 12.0, W: 2.55, H: 4.4, r: 0.5, axles: [2.6, 7.6, 9.0], decks: 2, rake: 0.25, round: 0.18, doors: [[0.5, 1.7], [5.3, 6.5]], skirt: 0x2b3b2c, band: 0xa8d050,
    front: [P(0.75, 1.15, 0.5, 0.72, 'head'), M(1.2, 0.3, 0.48, 'black'), M(0.26, 0.52, 0.64, 'plate', 0.03)], rear: [P(1.0, 1.2, 0.6, 1.3, 'tail'), M(0.9, 0.5, 1.5, 'black'), M(0.26, 0.4, 0.52, 'plate')] } },
  // Mercedes-Benz Citaro (O530): a bulge on the roof at the back
  { id: 'zitaro', name: 'Merzedes-Bens Zitaro', group: 'bus', power: 'diesel', weight: 1.15, tints: GREEN, body: { type: 'bus', L: 11.95, W: 2.55, H: 3.1, r: 0.5, axles: [2.7, 8.6], decks: 1, pod: [7.0, 11.4, 0.32], rake: 0.3, round: 0.16, doors: [[0.4, 1.6], [5.0, 6.2]], skirt: 0x2b3b2c, band: 0xa8d050,
    front: [P(0.75, 1.15, 0.48, 0.7, 'head'), M(1.2, 0.3, 0.46, 'black'), M(0.26, 0.5, 0.62, 'plate', 0.03)], rear: [P(1.0, 1.2, 0.6, 1.2, 'tail'), M(0.9, 0.5, 1.8, 'black'), M(0.26, 0.4, 0.52, 'plate')] } },
  // Scania K230UB with a Gemilang body: boxy, with air conditioning on the roof at the front
  { id: 'k232', name: 'Skania K232UB', group: 'bus', power: 'diesel', weight: 1.1, tints: GREEN, body: { type: 'bus', L: 12.0, W: 2.55, H: 3.2, r: 0.5, axles: [2.6, 8.4], decks: 1, pod: [1.0, 4.0, 0.25], rake: 0.1, round: 0.08, doors: [[0.4, 1.6], [5.2, 6.4]], skirt: 0x2b3b2c, band: 0xa8d050,
    front: [P(0.8, 1.2, 0.5, 0.75, 'head'), M(1.22, 0.3, 0.48, 'black'), M(0.26, 0.52, 0.64, 'plate', 0.03)], rear: [P(1.0, 1.2, 0.6, 1.3, 'tail'), M(0.9, 0.5, 1.6, 'black'), M(0.26, 0.4, 0.52, 'plate')] } },
  // MAN A22 (NL323F) with a Gemilang body
  { id: 'a22', name: 'MAAN A-22', group: 'bus', power: 'diesel', weight: 0.9, tints: GREEN, body: { type: 'bus', L: 12.0, W: 2.55, H: 3.15, r: 0.5, axles: [2.6, 8.4], decks: 1, pod: [2.0, 5.5, 0.28], rake: 0.14, round: 0.1, doors: [[0.4, 1.6], [5.2, 6.4]], skirt: 0x2b3b2c, band: 0xa8d050,
    front: [P(0.78, 1.18, 0.48, 0.72, 'head'), M(1.22, 0.3, 0.46, 'black'), M(0.26, 0.5, 0.62, 'plate', 0.03)], rear: [P(1.0, 1.2, 0.6, 1.3, 'tail'), M(0.9, 0.5, 1.6, 'black'), M(0.26, 0.4, 0.52, 'plate')] } },
  // MAN A95 (ND323F) double-decker with a Gemilang body
  { id: 'a95', name: 'MAAN A-95', group: 'bus', power: 'diesel', weight: 0.6, tints: GREEN, body: { type: 'bus', L: 12.0, W: 2.55, H: 4.4, r: 0.5, axles: [2.6, 7.6, 9.0], decks: 2, rake: 0.12, round: 0.08, doors: [[0.5, 1.7], [5.3, 6.5]], skirt: 0x2b3b2c, band: 0xa8d050,
    front: [P(0.78, 1.18, 0.5, 0.74, 'head'), M(1.22, 0.3, 0.48, 'black'), M(0.26, 0.52, 0.64, 'plate', 0.03)], rear: [P(1.0, 1.2, 0.6, 1.3, 'tail'), M(0.9, 0.5, 1.5, 'black'), M(0.26, 0.4, 0.52, 'plate')] } },
  // BYD BC12A04: electric, with batteries in a long pod on the roof
  { id: 'b12', name: 'BYT B12', group: 'bus', power: 'ev', weight: 0.3, tints: GREEN, body: { type: 'bus', L: 12.0, W: 2.55, H: 3.2, r: 0.5, axles: [2.7, 8.6], decks: 1, pod: [3.0, 9.0, 0.35], rake: 0.2, round: 0.14, doors: [[0.4, 1.6], [5.2, 6.4]], skirt: 0x2b3b2c, band: 0xa8d050,
    front: [P(0.8, 1.18, 0.5, 0.66, 'head'), M(1.2, 0.3, 0.46, 'black'), M(0.26, 0.5, 0.62, 'plate', 0.03)], rear: [P(1.0, 1.2, 0.7, 1.4, 'tail'), M(0.26, 0.4, 0.52, 'plate')] } },
  // Alexander Dennis Enviro500 MMC: a double-decker on three axles
  { id: 'envyro', name: 'Alexandre Denis Envyro 500', group: 'bus', power: 'diesel', weight: 0.3, tints: GREEN, body: { type: 'bus', L: 12.1, W: 2.55, H: 4.3, r: 0.5, axles: [2.6, 7.9, 9.3], decks: 2, rake: 0.3, round: 0.16, doors: [[0.5, 1.7], [5.0, 6.2]], skirt: 0x2b3b2c, band: 0xa8d050,
    front: [P(0.72, 1.18, 0.55, 0.8, 'head'), M(1.22, 0.3, 0.5, 'black'), M(0.26, 0.55, 0.67, 'plate', 0.03)], rear: [P(1.0, 1.2, 0.6, 1.4, 'tail'), M(0.9, 0.5, 1.5, 'black'), M(0.26, 0.4, 0.52, 'plate')] } },
  // Volvo B5LH: the hybrid single-decker
  { id: 'b5hl', name: 'Volvoe B5HL', group: 'bus', power: 'hybrid', weight: 0.15, tints: GREEN, body: { type: 'bus', L: 12.0, W: 2.55, H: 3.2, r: 0.5, axles: [2.6, 8.4], decks: 1, pod: [1.5, 8.0, 0.3], rake: 0.22, round: 0.14, doors: [[0.4, 1.6], [5.2, 6.4]], skirt: 0x2b3b2c, band: 0xa8d050,
    front: [P(0.78, 1.18, 0.5, 0.7, 'head'), M(1.2, 0.3, 0.46, 'black'), M(0.26, 0.5, 0.62, 'plate', 0.03)], rear: [P(1.0, 1.2, 0.6, 1.3, 'tail'), M(0.26, 0.4, 0.52, 'plate')] } },
  // Toyota Coaster (B70): the minibus used for schools and private hire
  { id: 'koaster', name: 'Doyoda Koaster', group: 'bus', power: 'diesel', weight: 0.8, tints: WHITES, body: { type: 'bus', L: 6.99, W: 2.08, H: 2.635, r: 0.36, axles: [1.1, 5.035], decks: 1, hire: true, rake: 0.55, round: 0.14, doors: [[0.95, 1.65]],
    front: [P(0.6, 0.98, 0.62, 0.84, 'head'), M(0.6, 0.6, 0.86, 'black'), M(1.0, 0.3, 0.52, 'grey'), M(0.26, 0.4, 0.52, 'plate', 0.03)], rear: [P(0.82, 0.98, 0.5, 1.2, 'tail'), M(0.26, 0.6, 0.72, 'plate')] } },
  // Yutong ZK6122 coach: high floor and tinted glass
  { id: 'zk6122', name: 'Yootong ZK6122', group: 'bus', power: 'diesel', weight: 0.9, tints: WHITES, body: { type: 'bus', L: 12.0, W: 2.55, H: 3.7, r: 0.5, axles: [2.75, 9.0], decks: 1, coach: true, hire: true, rake: 0.3, round: 0.12, doors: [[0.6, 1.6], [6.0, 6.9]], band: 0x4a5c80,
    front: [P(0.7, 1.18, 0.62, 0.86, 'head'), M(0.6, 0.7, 0.95, 'black'), M(1.22, 0.32, 0.55, 'grey'), M(0.26, 0.4, 0.52, 'plate', 0.03)], rear: [P(1.0, 1.2, 0.8, 1.8, 'tail'), M(0.9, 2.0, 3.3, 'glass'), M(0.26, 0.5, 0.62, 'plate')] } },
  // School buses in Singapore are minibuses and full-size excursion buses, not the bonneted kind; both show a SCHOOL BUS sign.
  { id: 'schoolmini', name: 'Nisson School Minibus', group: 'bus', power: 'diesel', weight: 0.7, tints: [0xeeeeea, 0xf0c419, 0xeeeeea], body: { type: 'bus', L: 7.1, W: 2.1, H: 2.65, r: 0.36, axles: [1.15, 5.1], decks: 1, school: true, rake: 0.5, round: 0.12, doors: [[1.0, 1.75]], band: 0xf0c419,
    front: [P(0.62, 0.98, 0.62, 0.82, 'head'), M(0.58, 0.6, 0.84, 'black'), M(1.0, 0.32, 0.52, 'grey'), M(0.26, 0.4, 0.52, 'plate', 0.03)], rear: [P(0.84, 0.99, 0.5, 1.1, 'tail'), M(0.26, 0.6, 0.72, 'plate')] } },
  { id: 'schoolbus', name: 'Izuzu School Excursion Bus', group: 'bus', power: 'diesel', weight: 0.7, tints: [0xeeeeea, 0xf0c419, 0x9ccbe0], body: { type: 'bus', L: 11.4, W: 2.5, H: 3.35, r: 0.5, axles: [2.4, 8.2], decks: 1, coach: true, school: true, rake: 0.22, round: 0.12, doors: [[0.6, 1.6]], band: 0xe07a1c,
    front: [P(0.75, 1.15, 0.6, 0.84, 'head'), M(0.6, 0.66, 0.9, 'black'), M(1.2, 0.32, 0.54, 'grey'), M(0.26, 0.4, 0.52, 'plate', 0.03)], rear: [P(1.0, 1.18, 0.7, 1.4, 'tail'), M(0.26, 0.42, 0.54, 'plate')] } },
  // ---------- Two-wheelers ----------
  // Motorcycles are about one vehicle in seven in Singapore (LTA, 2025). Bicycles and e-scooters only ride on town roads in the game.
  // Honda CB400 Super Four: the commonest big bike here
  { id: 'cbfour', name: 'Honta CB-Fore 400', group: 'moto', power: 'petrol', weight: 1.4, tints: [0xb02a2a, 0xe8e9e8, 0x1a1c1f, 0x2f62a8], body: { type: 'rider', style: 'naked', L: 2.08, W: 0.76, H: 1.65, wb: 1.41, r: 0.31, seat: 0.78 } },
  // Yamaha Y15ZR: the underbone moped, often with a food delivery box
  { id: 'y15', name: 'Yamahar Y-15ZX', group: 'moto', power: 'petrol', weight: 1.2, tints: [0x2f62a8, 0x1a1c1f, 0xe8e9e8], body: { type: 'rider', style: 'moped', L: 1.94, W: 0.7, H: 1.67, wb: 1.24, r: 0.29, seat: 0.78, box: 0xd8417a } },
  { id: 'wayve', name: 'Honta Wayve 125', group: 'moto', power: 'petrol', weight: 0.8, tints: [0xb02a2a, 0x1a1c1f], body: { type: 'rider', style: 'moped', L: 1.92, W: 0.7, H: 1.65, wb: 1.23, r: 0.29, seat: 0.76, box: 0x3f8f3a } },
  // Honda RS150R
  { id: 'rs150', name: 'Honta RS-150X', group: 'moto', power: 'petrol', weight: 0.8, tints: [0xb02a2a, 0x1a1c1f, 0x2f62a8], body: { type: 'rider', style: 'moped', L: 1.98, W: 0.7, H: 1.67, wb: 1.28, r: 0.29, seat: 0.78 } },
  // Yamaha NMAX 155 and Honda ADV 160 scooters
  { id: 'nmaks', name: 'Yamahar N-Maks 155', group: 'moto', power: 'petrol', weight: 1.0, tints: [0x1a1c1f, 0xe8e9e8, 0x55595e], body: { type: 'rider', style: 'scooter', L: 1.94, W: 0.74, H: 1.66, wb: 1.34, r: 0.27, seat: 0.77 } },
  { id: 'adv', name: 'Honta AVD-160', group: 'moto', power: 'petrol', weight: 0.8, tints: [0x55595e, 0x1a1c1f, 0xb02a2a], body: { type: 'rider', style: 'scooter', L: 1.95, W: 0.76, H: 1.67, wb: 1.32, r: 0.29, seat: 0.78 } },
  // Yamaha XMAX 300
  { id: 'xmaks', name: 'Yamahar X-Maks 300', group: 'moto', power: 'petrol', weight: 0.6, tints: [0x24416e, 0x1a1c1f, 0xaeb3b8], body: { type: 'rider', style: 'scooter', L: 2.19, W: 0.8, H: 1.69, wb: 1.54, r: 0.31, seat: 0.8 } },
  // Kawasaki Ninja 400
  { id: 'ninya', name: 'Kawasaky Ninya 400', group: 'moto', power: 'petrol', weight: 0.6, tints: [0x3f8f3a, 0x1a1c1f, 0xd8d8d4], body: { type: 'rider', style: 'sport', L: 1.99, W: 0.71, H: 1.55, wb: 1.37, r: 0.3, seat: 0.79 } },
  // BMW R 1250 GS
  { id: 'gz', name: 'BWM R-1250 GZ', group: 'moto', power: 'petrol', weight: 0.4, tints: [0xd8d8d4, 0x1a1c1f, 0x24416e], body: { type: 'rider', style: 'adventure', L: 2.21, W: 0.95, H: 1.74, wb: 1.52, r: 0.33, seat: 0.85 } },
  // Bicycles: a road bike, a folding bike and a power-assisted bicycle (allowed on roads in Singapore). No maker's name.
  { id: 'roadbike', name: 'Road bike', group: 'cycle', power: 'none', weight: 1.0, tints: [0xe8e9e8, 0xb02a2a, 0x1a1c1f, 0x2f62a8], body: { type: 'rider', style: 'bicycle', L: 1.72, W: 0.54, H: 1.79, wb: 1.0, r: 0.34, seat: 0.98 } },
  { id: 'folding', name: 'Folding bike', group: 'cycle', power: 'none', weight: 0.6, tints: [0xe8e9e8, 0x3f8f3a, 0xd8a020], body: { type: 'rider', style: 'bicycle', L: 1.45, W: 0.56, H: 1.76, wb: 0.98, r: 0.22, seat: 0.95 } },
  { id: 'pab', name: 'Power-assisted bicycle', group: 'cycle', power: 'none', weight: 0.6, tints: [0x1a1c1f, 0x55595e], body: { type: 'rider', style: 'bicycle', L: 1.65, W: 0.6, H: 1.73, wb: 1.05, r: 0.26, seat: 0.92 } },
  // An e-scooter. In Singapore these may only use cycling paths and park connectors, not roads; the game puts them on town roads as asked.
  // Most are ridden sitting down: the mobility scooters of older people, and e-scooters with a saddle.
  { id: 'mobility', name: 'Mobility scooter', group: 'pmd', power: 'none', weight: 1.2, tints: [0xb02a2a, 0x24416e, 0x2f62a8, 0x55595e], body: { type: 'rider', style: 'pmd', seated: 'mobility', L: 1.36, W: 0.62, H: 1.42, wb: 0.86, r: 0.13, seat: 0.62 } },
  { id: 'seatscooter', name: 'Seated e-scooter', group: 'pmd', power: 'none', weight: 1.0, tints: [0x1a1c1f, 0xe8e9e8, 0xb02a2a, 0x3f8f3a], body: { type: 'rider', style: 'pmd', seated: 'saddle', L: 1.3, W: 0.58, H: 1.55, wb: 0.92, r: 0.17, seat: 0.74 } },
  { id: 'escooter', name: 'Standing e-scooter', group: 'pmd', power: 'none', weight: 0.25, tints: [0x1a1c1f, 0x55595e, 0xe8e9e8], body: { type: 'rider', style: 'pmd', L: 1.12, W: 0.54, H: 1.77, wb: 0.86, r: 0.11, seat: 0 } },
];

/** Semi-trailers for the prime movers: kingpin from the trailer's front, axles from its front. */
export const TRAILERS: Record<20 | 40, TrailerBody> = {
  40: { type: 'trailer', L: 12.5, W: 2.5, r: 0.5, kingpin: 1.1, axles: [9.3, 10.6, 11.9], box: 40 },
  20: { type: 'trailer', L: 7.2, W: 2.5, r: 0.5, kingpin: 1.0, axles: [5.4, 6.7], box: 20 },
};
/** Where a prime mover's coupling is, from its nose. */
export const FIFTH = 4.75;
/** Shipping container colours. */
export const CONTAINERS = [0xc8622a, 0x8c2a28, 0x2a5a9a, 0x3f7f4a, 0x8a8f94, 0xd9a83a, 0xe8e8e2, 0x2b6f78];

/** Taxis: models that serve as taxis here and the colours of the fleets, by how common each is (our estimate). No company's name or
 * logo is drawn: a taxi shows only its colour and a TAXI sign on the roof, green when it's free and red when it's hired. */
export const TAXI_MODELS: { id: string; weight: number }[] = [{ id: 'pryus', weight: 0.45 }, { id: 'aldis', weight: 0.25 }, { id: 'konna', weight: 0.3 }];
export const TAXI_COLOURS: { hex: number; weight: number }[] = [{ hex: 0x1f5fbf, weight: 0.5 }, { hex: 0xf2c200, weight: 0.12 }, { hex: 0xb3222a, weight: 0.1 }, { hex: 0xe8e9e8, weight: 0.15 }, { hex: 0x14161a, weight: 0.05 }, { hex: 0x2aa7a0, weight: 0.08 }];
/** One of a weighted list; `r` is between 0 and 1. */
export function weighted<T extends { weight: number }>(list: T[], r: number): T { const total = list.reduce((a, d) => a + d.weight, 0); let at = r * total; for (const d of list) { if (at < d.weight) return d; at -= d.weight; } return list[list.length - 1]; }

/** Overall size, for traffic spacing and physics. */
export function size(d: Design): { length: number; width: number; height: number } {
  const b = d.body;
  if (b.type === 'lorry') return { length: b.L, width: Math.max(b.W, b.cab.W), height: Math.max(b.cab.H + (b.cab.pod ?? 0), b.load === 'fifth' ? 0 : b.load === 'container' ? b.r + 0.62 + 2.59 : b.load === 'mixer' ? b.r + 3.0 : b.load === 'crane' ? b.r + 2.34 : b.load === 'fire' ? b.r + 2.76 : b.load === 'tanker' ? b.r + 2.62 : b.load === 'bucket' ? b.r + 2.5 : b.r + 0.5 + b.loadH) };
  return { length: b.L, width: b.W, height: b.H + (b.type === 'bus' && b.pod ? b.pod[2] : 0) };
}
/** One design picked by weight from its group; `r` is between 0 and 1. */
export function pick(group: Group, r: number): Design {
  const list = DESIGNS.filter(d => d.group === group), total = list.reduce((a, d) => a + d.weight, 0); let at = r * total;
  for (const d of list) { if (at < d.weight) return d; at -= d.weight; } return list[list.length - 1];
}

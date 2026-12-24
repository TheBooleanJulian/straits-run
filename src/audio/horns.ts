import type { Kind } from '../traffic/traffic.ts';

/** A horn: its notes in Hz, how bright it is (the filter's cutoff in Hz), its waveform, how loud, and how fast it speaks (seconds). */
export interface HornVoice { notes: number[]; bright: number; wave: 'square' | 'sawtooth' | 'triangle'; level: number; rise: number }
export type HornKind = 'car' | 'moto' | 'air';
/** Which horn a kind of vehicle has. Prime movers are lorries here. */
export const hornFor = (kind: Kind['id']): HornKind => (kind === 'motorcycle' ? 'moto' : kind === 'lorry' || kind === 'bus' ? 'air' : 'car');

/** The plain horn of each kind: a car's paired high and low horns, a motorcycle's single thin one, a lorry's or bus's deep air horn. */
const PLAIN: Record<HornKind, { low: number; bright: number; level: number; rise: number }> = { car: { low: 415, bright: 3400, level: 1, rise: 0.008 }, moto: { low: 560, bright: 3400, level: 0.6, rise: 0.008 }, air: { low: 233, bright: 2200, level: 1.5, rise: 0.05 } };
/**
 * How each make tunes its horn: pitch against the plain horn, the notes above the first one as ratios (a car or lorry sounds them
 * together), brightness and waveform. Our own voicing, chosen so that makes can be told apart; they are not recordings or measurements.
 */
const MAKES: Record<string, { pitch: number; chord: number[]; bright?: number; wave?: HornVoice['wave'] }> = {
  Doyoda: { pitch: 1, chord: [1.2] }, Honta: { pitch: 1.09, chord: [1.25], bright: 1.15 }, Nisson: { pitch: 0.94, chord: [1.26] }, Mazta: { pitch: 1.03, chord: [1.335], bright: 0.9 },
  Hyunday: { pitch: 0.97, chord: [1.19], wave: 'sawtooth' }, Kya: { pitch: 1.05, chord: [1.19], wave: 'sawtooth', bright: 0.85 }, BYT: { pitch: 1.13, chord: [1.335], wave: 'triangle', bright: 1.4 }, Tezla: { pitch: 0.89, chord: [1.26, 1.5], bright: 1.2 },
  'Merzedes-Bens': { pitch: 0.84, chord: [1.25], wave: 'sawtooth' }, BWM: { pitch: 0.8, chord: [1.2], wave: 'sawtooth', bright: 1.2 }, Fourd: { pitch: 0.86, chord: [1.335], bright: 0.95 }, Mitsubashi: { pitch: 1.0, chord: [1.26], bright: 0.8 },
  Izuzu: { pitch: 0.92, chord: [1.2], bright: 0.75 }, Maksus: { pitch: 1.17, chord: [1.2] }, Hyno: { pitch: 1.0, chord: [1.26] }, Fuzo: { pitch: 1.08, chord: [1.2] }, Skania: { pitch: 0.76, chord: [1.26, 1.5], bright: 1.1 }, Volvoe: { pitch: 0.82, chord: [1.335] },
  MAAN: { pitch: 0.88, chord: [1.19, 1.5] }, 'Alexandre Denis': { pitch: 1.14, chord: [1.335] }, Yootong: { pitch: 1.2, chord: [1.2], bright: 0.85 }, Yamahar: { pitch: 1.0, chord: [] }, Kawasaky: { pitch: 0.9, chord: [], bright: 1.25 },
  Porsha: { pitch: 1.06, chord: [1.26], bright: 1.25 }, Ferrary: { pitch: 1.19, chord: [1.26, 1.5], bright: 1.35 }, Lambogina: { pitch: 1.12, chord: [1.19, 1.5], wave: 'sawtooth', bright: 1.3 }, MacLarren: { pitch: 1.16, chord: [1.335], bright: 1.3 }, 'Astin Martyn': { pitch: 0.87, chord: [1.25, 1.5], bright: 1.15 }, Lotas: { pitch: 1.22, chord: [1.25], bright: 1.1 },
};
/** The make in a model's made-up name: "Alexandre Denis Envyro 500" is an Alexandre Denis. */
export const makeOf = (name: string): string => Object.keys(MAKES).filter(m => name.startsWith(`${m} `)).sort((a, b) => b.length - a.length)[0] ?? '';
const voices = new Map<string, HornVoice>();
/** The horn of a model: what kind of vehicle it is sets the register, its make sets the notes and the tone. */
export function hornVoice(kind: HornKind, name = ''): HornVoice {
  const make = makeOf(name), key = `${kind} ${make}`; let v = voices.get(key); if (v) return v; const p = PLAIN[kind], m = MAKES[make] ?? { pitch: 1, chord: [1.2] }, low = p.low * m.pitch;
  v = { notes: [low, ...(kind === 'moto' ? [] : m.chord.map(c => low * c))].map(f => Math.round(f)), bright: Math.round(p.bright * (m.bright ?? 1)), wave: m.wave ?? (kind === 'air' ? 'sawtooth' : 'square'), level: p.level, rise: p.rise }; voices.set(key, v); return v;
}

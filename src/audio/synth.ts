// Sounds only this game has, worked out as samples: the starter, the dash chime, the nitrous and the supercapacitor. The engine, road and crash sounds are the world package's.
type Samples = Float32Array<ArrayBuffer>;
const TAU = Math.PI * 2;
/** The same noise every time. */
const noise = (seed: number) => { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 2147483648 - 1; }; };
/** Scales to a peak, and takes out any offset. */
function level(a: Samples, peak: number): Samples { let mean = 0, most = 0; for (const v of a) mean += v / a.length; for (let i = 0; i < a.length; i++) { a[i] -= mean; most = Math.max(most, Math.abs(a[i])); } if (most) for (let i = 0; i < a.length; i++) a[i] *= peak / most; return a; }
/** Noise that repeats without a click: its end is blended into what comes before its start. pole: 0 bright to nearly 1 dull. */
function hiss(rate: number, n: number, seed: number, pole: number): Samples { const r = noise(seed), over = Math.round(rate * 0.05), long = new Float32Array(n + over); let y = 0; for (let i = 0; i < long.length; i++) long[i] = y = y * pole + r() * (1 - pole); const out = new Float32Array(n); for (let i = 0; i < n; i++) { const k = i < over ? i / over : 1; out[i] = long[i] * Math.sqrt(k) + (i < over ? long[n + i] * Math.sqrt(1 - k) : 0); } return out; }

/** How many times a second the starter meets a compression: two in every turn of a four-cylinder at about 250 rpm, fewer in a diesel. */
export const BEATS = { petrol: 8, diesel: 6 } as const;
/** The starter turning the engine over, one second that repeats: the whine of its gear, dragged down as each cylinder comes up to compression, and the thump of it passing. */
export function starterLoop(rate: number, diesel = false): Samples {
  const n = Math.round(rate), beats = diesel ? BEATS.diesel : BEATS.petrol, whine = diesel ? 236 : 318, out = new Float32Array(n), air = hiss(rate, n, 5, 0.55); let phase = 0;
  // The pitch sags with the load; every beat takes a whole number of turns, so the loop joins up.
  for (let i = 0; i < n; i++) { const at = ((i / n) * beats) % 1, load = 0.5 - 0.5 * Math.cos(TAU * at), sag = 0.16 * Math.cos(TAU * at); phase += (whine * (1 + sag)) / rate;
    const gear = Math.sin(TAU * phase) + 0.55 * Math.sin(TAU * 2 * phase + 0.4) + 0.4 * Math.sin(TAU * 3 * phase) + 0.22 * Math.sin(TAU * 5 * phase), thump = Math.sin(TAU * beats * 7 * (i / n)) * Math.exp(-at * 7) * Math.min(1, at * 40);
    out[i] = gear * (0.3 + 0.5 * load) + thump * (diesel ? 2.1 : 1.6) + air[i] * (0.5 + 1.6 * load); }
  return level(out, 0.9);
}
/** The dash's check chime: two soft bell notes, the second a fourth below. */
export function chime(rate: number): Samples {
  const n = Math.round(rate * 1.5), out = new Float32Array(n); for (const [from, hz] of [[0, 1046.5], [0.24, 784]] as const) for (let i = Math.round(from * rate); i < n; i++) { const t = i / rate - from, on = Math.min(1, t / 0.004); out[i] += on * (Math.sin(TAU * hz * t) * Math.exp(-t * 4.2) + 0.32 * Math.sin(TAU * hz * 2.76 * t) * Math.exp(-t * 9) + 0.14 * Math.sin(TAU * hz * 5.4 * t) * Math.exp(-t * 17)); }
  const fade = Math.round(rate * 0.08); for (let i = 0; i < fade; i++) out[n - 1 - i] *= i / fade; return level(out, 0.9);
}
/** Nitrous going in: gas rushing through a jet, over a roar that flutters as it burns. */
export function nitrousLoop(rate: number): Samples {
  const n = Math.round(rate * 1.5), jet = hiss(rate, n, 11, 0.15), roar = hiss(rate, n, 23, 0.97), out = new Float32Array(n); let was = 0;
  for (let i = 0; i < n; i++) { const t = i / n, flutter = 1 + 0.28 * Math.sin(TAU * 34 * t) + 0.16 * Math.sin(TAU * 51 * t + 1); const bright = jet[i] - was * 0.6; was = jet[i]; out[i] = bright * 0.42 + roar[i] * 5.2 * flutter; }
  return level(out, 0.9);
}
/** A supercapacitor emptying: a hard electric hum with a high whistle over it, and crackling. */
export function capacitorLoop(rate: number): Samples {
  const n = Math.round(rate * 1.5), out = new Float32Array(n), r = noise(41), snap = hiss(rate, n, 47, 0.1); let spark = 0;
  for (let i = 0; i < n; i++) { const t = i / rate, hum = Math.tanh(3 * Math.sin(TAU * 120 * t)) * 0.4 + 0.3 * Math.sin(TAU * 360 * t), beat = 0.6 + 0.4 * Math.sin(TAU * 18 * t), sing = 0.24 * Math.sin(TAU * 1980 * t) * beat + 0.13 * Math.sin(TAU * 2640 * t); if (i < n - rate * 0.06 && r() > 1 - 44 / rate) spark = 1; spark *= Math.exp(-130 / rate); out[i] = hum * beat + sing + snap[i] * spark * 2.2; }
  return level(out, 0.9);
}

/** Sound made from arithmetic. No browser APIs here, so the tests can check it. */
export function noiseSource(seed: number) { return () => { seed = (Math.imul(seed, 1664525) + 1013904223) | 0; return seed / 2147483648; }; }

/**
 * What an engine sounds like comes from how it is built. firing: the crank angle of each cylinder's firing, in degrees over the
 * two turns of a four-stroke cycle. bank: which exhaust each one breathes into; pipe: the length of each exhaust in metres, whose
 * echo colours the note. Uneven gaps between the pulses in one exhaust give the off-beat burble of a cross-plane V8 or a flat-four.
 */
export interface Engine { id: string; name: string; litres: number; firing: number[]; bank: number[]; pipe: number[]; turbo: boolean; diesel?: boolean }
const even = (n: number) => Array.from({ length: n }, (_, k) => (720 * k) / n);
export const ENGINES: Record<string, Engine> = {
  i3: { id: 'i3', name: 'Inline three, turbo', litres: 1.6, firing: even(3), bank: [0, 0, 0], pipe: [1.9], turbo: true },
  i4: { id: 'i4', name: 'Inline four', litres: 2.0, firing: even(4), bank: [0, 0, 0, 0], pipe: [2.1], turbo: false },
  i4t: { id: 'i4t', name: 'Inline four, turbo', litres: 2.0, firing: even(4), bank: [0, 0, 0, 0], pipe: [2.3], turbo: true },
  flat4: { id: 'flat4', name: 'Flat four, unequal headers', litres: 2.5, firing: [0, 180, 360, 540], bank: [0, 1, 1, 0], pipe: [2.0, 2.45], turbo: true },
  i6: { id: 'i6', name: 'Inline six', litres: 3.0, firing: even(6), bank: [0, 0, 0, 0, 0, 0], pipe: [2.4], turbo: false },
  v6: { id: 'v6', name: 'V6', litres: 3.5, firing: even(6), bank: [0, 1, 0, 1, 0, 1], pipe: [2.2, 2.3], turbo: false },
  // Firing order 1-8-4-3-6-5-7-2: each bank fires at uneven gaps, which is where the burble comes from.
  v8: { id: 'v8', name: 'V8, cross-plane', litres: 5.0, firing: even(8), bank: [0, 1, 1, 0, 1, 0, 0, 1], pipe: [2.5, 2.8], turbo: false },
  diesel6: { id: 'diesel6', name: 'Diesel inline six (lorry)', litres: 9.0, firing: even(6), bank: [0, 0, 0, 0, 0, 0], pipe: [3.4], turbo: true, diesel: true },
};

/** Tones that ring after each cylinder fires, for a two-litre engine: frequency (Hz), level, decay (s). Bigger engines ring lower. */
const BODY: [number, number, number][] = [[85, 1, 0.022], [170, 0.75, 0.016], [310, 0.5, 0.011], [620, 0.3, 0.007], [1180, 0.17, 0.0042], [2300, 0.09, 0.0024]];

/**
 * One seamless loop of `engine` held at `rpm`. `load` 0 = coasting, 1 = full throttle. Play it faster or slower to change the revs.
 * Each firing sends a pulse down its exhaust: the block and pipe ring with it, and the pulse comes back once from the open end.
 */
export function engineLoop(rate: number, rpm: number, load: number, engine: Engine = ENGINES.i6): Float32Array<ArrayBuffer> {
  const cycle = 120 / rpm, cycles = Math.max(4, Math.round(1.1 / cycle)), n = Math.round(cycles * cycle * rate), out = new Float32Array(n), rnd = noiseSource(rpm + load * 97 + 5 + engine.firing.length * 31);
  const size = Math.cbrt(2 / engine.litres), cyl = engine.firing.length, body = BODY.map(([f, a, d]): [number, number, number] => [f * size, a, d / size]);
  // Each cylinder is always slightly stronger or weaker than the next: that unevenness is what makes it growl.
  const strength = Array.from({ length: cyl }, () => 1 + rnd() * 0.16), tail = Math.round(rate * 0.09 / size), smooth = engine.turbo ? 0.7 : 1, knock = engine.diesel ? 2.2 : 1;
  const echoes = engine.pipe.map(l => Math.round((2 * l / 343) * rate)), punch = (0.0006 / knock);
  for (let c = 0; c < cycles; c++) for (let k = 0; k < cyl; k++) {
    // Two exhausts never sound quite alike: one rings a little higher and quieter, so uneven gaps within a bank can be heard.
    const side = engine.bank[k] % echoes.length, tune = side ? 1.07 : 1, at = ((c + engine.firing[k] / 720) / cycles) * n + rnd() * rate * 0.00018, level = strength[k] * (1 + rnd() * 0.07) * (side ? 0.8 : 1), first = Math.ceil(at), back = echoes[side];
    for (let i = 0; i < tail; i++) {
      const t = (first + i - at) / rate, rise = Math.min(1, t / punch); let v = 0;
      body.forEach(([f, a, d], b) => { v += Math.sin(6.28318 * f * tune * t) * Math.exp(-t / d) * a * (b < 2 ? 1 : (0.85 + load * 0.4) * smooth * (b > 3 ? knock : 1)); });
      v += rnd() * Math.exp(-t / 0.003) * (0.12 + load * 0.16) * knock;
      const p = v * rise * level; out[(first + i) % n] += p; out[(first + i + back) % n] -= p * 0.45; // the reflection from the tailpipe comes back inverted
    }
  }
  return level(out, 0.24, 1 + load * 1.6);
}
/** The motor whine of an electric car going past: a few steady tones, one second long so it loops without a click. */
export function whineLoop(rate: number): Float32Array<ArrayBuffer> {
  const n = rate, out = new Float32Array(n), rnd = noiseSource(11);
  for (let i = 0; i < n; i++) { const t = i / rate; out[i] = Math.sin(6.28318 * 440 * t) * 0.5 + Math.sin(6.28318 * 880 * t + 1) * 0.25 + Math.sin(6.28318 * 1320 * t + 2) * 0.12 + Math.sin(6.28318 * 3100 * t) * 0.06 + rnd() * 0.05; }
  return level(out, 0.12, 1);
}
/** How many times a second an engine fires at this speed: half the cylinders every turn of the crank. */
export const firingRate = (engine: Engine, rpm: number) => (rpm / 60) * engine.firing.length / 2;

/** Seamless noise loop. colour 0 = white (hiss), 1 = brown (rumble). */
export function noiseLoop(rate: number, seconds: number, colour: number, seed = 1): Float32Array<ArrayBuffer> {
  const n = Math.round(rate * seconds), fade = Math.round(rate * 0.25), raw = new Float32Array(n + fade), rnd = noiseSource(seed); let low = 0;
  for (let i = 0; i < raw.length; i++) { const w = rnd(); low = low * 0.985 + w * 0.12; raw[i] = w * (1 - colour) + low * colour; }
  const out = raw.slice(0, n); for (let i = 0; i < fade; i++) { const k = i / fade; out[i] = raw[i] * Math.sqrt(k) + raw[n + i] * Math.sqrt(1 - k); }
  return level(out, 0.24, 1);
}
/** Rubber catching and letting go hundreds of times a second: a wavering, slightly rough note around 900 Hz. */
export function squealLoop(rate: number, seconds: number, seed = 1): Float32Array<ArrayBuffer> {
  const n = Math.round(rate * seconds), fade = Math.round(rate * 0.2), raw = new Float32Array(n + fade), rnd = noiseSource(seed); let p = 0, q = 0, drift = 0, rough = 0;
  for (let i = 0; i < raw.length; i++) {
    drift = drift * 0.9994 + rnd() * 0.0022; rough = rough * 0.985 + rnd() * 0.05; const hz = 900 * (1 + drift + rough * 0.12); p += (6.28318 * hz) / rate; q += (6.28318 * hz * 1.187) / rate;
    raw[i] = (Math.sin(p) + 0.45 * Math.sin(2 * p) + 0.22 * Math.sin(3 * p) + 0.55 * Math.sin(q) + 0.2 * Math.sin(2 * q)) * (0.75 + rough) + rnd() * 0.35;
  }
  const out = raw.slice(0, n); for (let i = 0; i < fade; i++) { const k = i / fade; out[i] = raw[i] * Math.sqrt(k) + raw[n + i] * Math.sqrt(1 - k); }
  return level(out, 0.24, 1);
}
/** Echo for tunnels: noise that dies away and gets duller. */
export function echo(rate: number, seconds: number, seed: number): Float32Array<ArrayBuffer> {
  const n = Math.round(rate * seconds), out = new Float32Array(n), rnd = noiseSource(seed); let low = 0;
  for (let i = 0; i < n; i++) { const t = i / n, k = 0.55 * (1 - t) + 0.06; low += (rnd() - low) * k; out[i] = low * Math.exp(-5.2 * t); }
  return out;
}
/** Removes any offset, rounds off peaks and sets the average loudness. */
function level(a: Float32Array<ArrayBuffer>, rms: number, drive: number): Float32Array<ArrayBuffer> {
  let mean = 0; for (const v of a) mean += v; mean /= a.length; const size = () => { let s = 0; for (const v of a) s += v * v; return Math.sqrt(s / a.length) || 1; };
  let g = 0.3 / size() * drive; for (let i = 0; i < a.length; i++) a[i] = Math.tanh((a[i] - mean) * g);
  g = rms / size(); for (let i = 0; i < a.length; i++) a[i] = Math.max(-1, Math.min(1, a[i] * g)); return a;
}

export interface Drive { rpm: number; idle: number; redline: number; throttle: number; gear: number; speed: number; skid: number; grounded: number; scrape: boolean; covered: boolean }
export interface Mix { high: number; load: number; engine: number; cutoff: number; road: number; roadTone: number; wind: number; squeal: number; squealTone: number; scrape: number; echo: number }
const ramp = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** How loud each layer should be for what the car is doing. */
export function mix(d: Drive): Mix {
  const revs = Math.min(1, Math.max(0, (d.rpm - d.idle) / (d.redline - d.idle))), v = Math.abs(d.speed), touching = d.grounded / 4;
  return {
    high: ramp(2300, 4600, d.rpm), load: d.throttle, engine: 0.38 + 0.24 * revs + 0.28 * d.throttle, cutoff: 1500 + 3000 * revs + 5200 * d.throttle * (0.35 + revs * 0.65),
    road: 0.34 * ramp(1, 42, v) * touching, roadTone: 180 + v * 13, wind: 0.42 * Math.min(1.3, (v / 58) ** 2) * (d.covered ? 0.65 : 1),
    squeal: 0.5 * ramp(0.05, 0.7, d.skid) * touching, squealTone: 0.82 + 0.3 * ramp(5, 45, v) - 0.12 * ramp(0.5, 1, d.skid),
    scrape: d.scrape ? 0.4 * ramp(1.5, 25, v) : 0, echo: d.covered ? 0.55 : 0,
  };
}

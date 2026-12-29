import type { Vehicle } from '@thebooleanjulian/world/traffic/traffic.ts';

/** Easter egg: every Doyoda Vyos in traffic squash-and-stretches, with a soft
 *  original UK-garage loop leaking from it as you pass. No HUD, no explanation
 *  in game; the only trace is the "Meme traffic" switch in Settings. */

const KEY = 'straits-run-meme-traffic';
export const BOUNCE_HZ = 132 / 60, BOUNCE_M = 0.02, STRETCH = 1.18, SQUASH = 0.9, HEAR_M = 20;

export const isVyos = (c: Pick<Vehicle, 'model'>) => c.model.id === 'vyos';

/** Body offset for one car at time t (seconds). Phase from the car id, so a
 *  queue of Vyoses bounces out of step with each other. */
export function bounce(id: number, t: number) {
  const phase = (id * 2.399963) % (Math.PI * 2), a = Math.PI * 2 * BOUNCE_HZ * t + phase, s = Math.sin(a);
  // Squash-and-stretch like the meme, not a rigid hop: the body stretches tall
  // (scaleY to STRETCH, anchored at the ground, fleet narrows X/Z to keep
  // volume) on the beat, then squashes wide to SQUASH. Beat-synced: BOUNCE_HZ
  // is the music's 132 bpm.
  return { y: Math.max(0, s) * BOUNCE_M, scaleY: 1 + (s > 0 ? (STRETCH - 1) * s : (1 - SQUASH) * s), pitch: s * 0.01, roll: Math.sin(a + 1.3) * 0.008 };
}

/** Volume at a distance: full-ish beside it, silent at HEAR_M. */
/** Sole distance attenuation (panner rolloff is 0, else it double-fades to inaudible). */
export const hearGain = (d: number) => d >= HEAR_M ? 0 : 0.55 * (1 - d / HEAR_M) ** 1.5;

export const memeOn = () => { try { return localStorage.getItem(KEY) !== 'off'; } catch { return true; } };
export const setMemeOn = (on: boolean) => { try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch { /* not essential */ } };

/** Applies the bounce to the Vyoses in `cars` for one fleet draw; call the
 *  returned function straight after drawing to put every car back, so physics,
 *  collisions and sound keep the true position. */
export function applyBounce(cars: Vehicle[], t: number, on: boolean): () => void {
  if (!on) return () => {};
  const moved: [Vehicle, number, number, number, number | undefined][] = [];
  for (const c of cars) {
    if (!isVyos(c)) continue;
    const b = bounce(c.id, t);
    moved.push([c, c.y, c.pitch, c.roll, c.squash]);
    c.y += b.y; c.pitch += b.pitch; c.roll += b.roll; c.squash = b.scaleY;
  }
  return () => { for (const [c, y, pitch, roll, squash] of moved) { c.y = y; c.pitch = pitch; c.roll = roll; c.squash = squash; } };
}

export interface Heard { id: number; at: { x: number; y: number; z: number }; d: number }

interface Voice { gain: GainNode; filter: BiquadFilterNode; pan: PannerNode }

/** The loop: an original synth pattern at 132 bpm — shuffled hats, a sub-bass
 *  line and a chord stab — played into at most three spatial voices, for the
 *  three nearest Vyoses. Nothing copyrighted; no samples. */
export class VyosMusic {
  private voices: Voice[] = [];
  private next = 0; private step = 0;
  private ctx: AudioContext | null = null;

  /** spots: nearest first, positions relative to the camera. level: 0..1 sfx. */
  hear(ctx: AudioContext, spots: Heard[], level: number, on: boolean) {
    if (ctx.state === 'suspended') void ctx.resume();
    if (this.ctx !== ctx) { this.ctx = ctx; this.voices = []; this.next = 0; }
    const near = on ? spots.slice(0, 3) : [];
    while (this.voices.length < near.length) {
      const gain = ctx.createGain(), filter = ctx.createBiquadFilter(), pan = ctx.createPanner();
      filter.type = 'lowpass'; pan.panningModel = 'HRTF'; pan.distanceModel = 'linear'; pan.maxDistance = HEAR_M; pan.refDistance = HEAR_M; pan.rolloffFactor = 0;
      gain.connect(filter).connect(pan).connect(ctx.destination);
      this.voices.push({ gain, filter, pan });
    }
    this.voices.forEach((v, i) => {
      const s = near[i], t = ctx.currentTime;
      v.gain.gain.setTargetAtTime(s ? hearGain(s.d) * level : 0, t, 0.08);
      if (!s) return;
      v.filter.frequency.setTargetAtTime(900 + 5100 * (1 - s.d / HEAR_M), t, 0.08);
      if (v.pan.positionX) { v.pan.positionX.setTargetAtTime(s.at.x, t, 0.05); v.pan.positionY.setTargetAtTime(s.at.y, t, 0.05); v.pan.positionZ.setTargetAtTime(s.at.z, t, 0.05); }
      else v.pan.setPosition(s.at.x, s.at.y, s.at.z);
    });
    if (!near.length || level <= 0) { this.next = 0; return; }
    // Schedule a little ahead, one 16th at a time; swing the off-16ths.
    const spb = 60 / 132 / 4;
    if (this.next < ctx.currentTime) { this.next = ctx.currentTime + 0.05; this.step = 0; }
    while (this.next < ctx.currentTime + 0.15) {
      this.play(ctx, this.step, this.next + (this.step % 2 ? spb * 0.18 : 0));
      this.next += spb; this.step = (this.step + 1) % 64;
    }
  }

  private play(ctx: AudioContext, step: number, t: number) {
    const out = this.voices.slice(0, 3).map(v => v.gain);
    const tone = (freq: number, type: OscillatorType, dur: number, vol: number) => {
      for (const dest of out) {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = type; o.frequency.value = freq;
        g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
        o.connect(g).connect(dest); o.start(t); o.stop(t + dur + 0.02);
      }
    };
    if (step % 4 === 2) tone(6000, 'square', 0.03, 0.07); // shuffled hat tick
    const bass = [55, 0, 0, 55, 0, 0, 65.4, 0, 49, 0, 0, 49, 0, 73.4, 0, 0][step % 16];
    if (bass) tone(bass, 'sine', 0.22, 0.5); // sub line, A minor-ish
    if (step % 32 === 14) for (const f of [220, 261.6, 329.6]) tone(f, 'triangle', 0.18, 0.18); // stab
  }
}

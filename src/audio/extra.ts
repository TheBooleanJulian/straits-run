import type { CarSound } from '@thebooleanjulian/world/audio/carsound.ts';
import type { BoostKind } from '../vehicle/boost.ts';
import { capacitorLoop, chime, nitrousLoop, starterLoop } from './synth.ts';

type Loop = { src: AudioBufferSourceNode; gain: GainNode };
/** The starter, the dash chime and the boost, played through the world package's sound: its volume, its pause and its tunnels count for these too. */
export class ExtraSound {
  private ctx: AudioContext; private sound: CarSound; private made = new Map<string, AudioBuffer>(); private on = new Map<string, Loop>();
  constructor(sound: CarSound) { this.sound = sound; this.ctx = sound.ctx; }
  private buffer(id: string, make: (rate: number) => Float32Array<ArrayBuffer>) { let b = this.made.get(id); if (!b) { const d = make(this.ctx.sampleRate); b = this.ctx.createBuffer(1, d.length, this.ctx.sampleRate); b.copyToChannel(d, 0); this.made.set(id, b); } return b; }
  /** Holds a loop on or lets it go. rise: the pitch it starts at, as a part of its own. */
  private hold(id: string, on: boolean, make: (rate: number) => Float32Array<ArrayBuffer>, level: number, attack: number, release: number, rise = 1) {
    const t = this.ctx.currentTime, l = this.on.get(id);
    if (on && !l) { const src = this.ctx.createBufferSource(), gain = this.ctx.createGain(); src.buffer = this.buffer(id, make); src.loop = true; src.playbackRate.setValueAtTime(rise, t); src.playbackRate.setTargetAtTime(1, t, 0.25); gain.gain.setValueAtTime(0, t); gain.gain.setTargetAtTime(level, t, attack); src.connect(gain).connect(this.sound.bus); src.start(t); this.on.set(id, { src, gain }); }
    if (!on && l) { this.on.delete(id); l.gain.gain.cancelScheduledValues(t); l.gain.gain.setTargetAtTime(0, t, release); l.src.playbackRate.setTargetAtTime(rise, t, release); l.src.stop(t + release * 7); l.src.onended = () => l.gain.disconnect(); }
  }
  crank(on: boolean, diesel: boolean) { this.hold('starter', on && !diesel, r => starterLoop(r), 0.42, 0.012, 0.035, 0.8); this.hold('starter-diesel', on && diesel, r => starterLoop(r, true), 0.5, 0.015, 0.045, 0.75); }
  chime() { const src = this.ctx.createBufferSource(), gain = this.ctx.createGain(); src.buffer = this.buffer('chime', chime); gain.gain.value = 0.2; src.connect(gain).connect(this.sound.out); src.start(); src.onended = () => gain.disconnect(); }
  boost(kind: BoostKind | null) { this.hold('nitrous', kind === 'nitrous', nitrousLoop, 0.55, 0.03, 0.12, 0.7); this.hold('capacitor', kind === 'capacitor', capacitorLoop, 0.36, 0.02, 0.09, 0.55); }
  hush() { this.crank(false, false); this.boost(null); }
}

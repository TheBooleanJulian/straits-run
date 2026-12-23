import type { Power } from '../traffic/designs.ts';
import { echo, engineLoop, ENGINES, mix, noiseLoop, squealLoop, whineLoop, type Drive, type Engine } from './synth.ts';

interface Loop { src: AudioBufferSourceNode; gain: GainNode }
const LOW = 1800, HIGH = 4800;

/** The player's car as heard from the chase camera. Create it inside a click or key press: browsers block sound before one. */
/** Which passing-engine loop: 0 petrol, 1 diesel, 2 electric. A hybrid runs on its motor below about 45 km/h. */
export function humFor(power: Power, speed: number): number { return power === 'diesel' ? 1 : power === 'ev' || (power === 'hybrid' && speed < 12.5) ? 2 : 0; }

export class CarSound {
  readonly ctx: AudioContext;
  readonly out: GainNode;
  /** Everything that should echo in a tunnel goes through here. */
  readonly bus: GainNode;
  private engine: { ref: number; load: number; loop: Loop }[] = [];
  private engineGain: GainNode; private tone: BiquadFilterNode;
  private road: Loop & { filter: BiquadFilterNode }; private wind: Loop & { filter: BiquadFilterNode }; private squeal: Loop & { filter: BiquadFilterNode }; private scrape: Loop & { filter: BiquadFilterNode };
  private turbo: OscillatorNode; private turboGain: GainNode; private wet: GainNode;
  private hiss: AudioBuffer; private rumble: AudioBuffer;
  private boost = 0; private gear = 1; private throttle = 0; private lastHit = 0; private volume = 1; private live = false;

  /** engine: what the player's car has under the bonnet; see ENGINES. */
  readonly engineType: Engine;
  private hums: AudioBuffer[] = [];
  constructor(volume: number, engine: Engine = ENGINES.i4t) {
    this.engineType = engine;
    const c = (this.ctx = new AudioContext({ latencyHint: 'interactive' })), gain = (to: AudioNode, v = 0) => { const g = c.createGain(); g.gain.value = v; g.connect(to); return g; };
    const limit = c.createDynamicsCompressor(); limit.threshold.value = -9; limit.ratio.value = 8; limit.attack.value = 0.003; limit.release.value = 0.2; limit.connect(c.destination);
    this.out = gain(limit); this.bus = gain(this.out, 1); this.volume = volume;
    const room = c.createConvolver(), ir = c.createBuffer(2, Math.round(c.sampleRate * 1.7), c.sampleRate); ir.copyToChannel(echo(c.sampleRate, 1.7, 3), 0); ir.copyToChannel(echo(c.sampleRate, 1.7, 8), 1); room.buffer = ir; room.connect(this.out); this.wet = gain(room); this.bus.connect(this.wet);
    const buffer = (d: Float32Array<ArrayBuffer>) => { const b = c.createBuffer(1, d.length, c.sampleRate); b.copyToChannel(d, 0); return b; };
    const loop = (b: AudioBuffer, to: AudioNode): Loop => { const src = c.createBufferSource(), g = gain(to); src.buffer = b; src.loop = true; src.connect(g); src.start(0, Math.random() * b.duration); return { src, gain: g }; };
    this.engineGain = gain(this.bus); this.tone = c.createBiquadFilter(); this.tone.type = 'lowpass'; this.tone.Q.value = 0.5; this.tone.connect(this.engineGain);
    for (const ref of [LOW, HIGH]) for (const load of [0, 1]) this.engine.push({ ref, load, loop: loop(buffer(engineLoop(c.sampleRate, ref, load, engine)), this.tone) });
    this.hums = [buffer(engineLoop(c.sampleRate, 2400, 0.4, ENGINES.i4)), buffer(engineLoop(c.sampleRate, 1300, 0.6, ENGINES.diesel6)), buffer(whineLoop(c.sampleRate))]; // passing petrol cars, diesels and electric cars
    this.hiss = buffer(noiseLoop(c.sampleRate, 2.5, 0, 4)); this.rumble = buffer(noiseLoop(c.sampleRate, 3.1, 1, 9));
    const shaped = (b: AudioBuffer, type: BiquadFilterType, f: number, q: number) => { const filter = c.createBiquadFilter(); filter.type = type; filter.frequency.value = f; filter.Q.value = q; filter.connect(this.bus); return { ...loop(b, filter), filter }; };
    this.road = shaped(this.rumble, 'lowpass', 300, 0.4); this.wind = shaped(this.hiss, 'bandpass', 520, 0.45); this.squeal = shaped(buffer(squealLoop(c.sampleRate, 2.7, 6)), 'bandpass', 1300, 0.5); this.scrape = shaped(this.hiss, 'bandpass', 2100, 1.4);
    this.turbo = c.createOscillator(); this.turbo.frequency.value = 4000; this.turboGain = gain(this.engineGain); this.turbo.connect(this.turboGain); this.turbo.start();
  }

  setVolume(v: number) { this.volume = v; this.apply(); }
  /** Fades out when the game is paused or hidden. */
  setLive(on: boolean) { if (on && this.ctx.state === 'suspended') void this.ctx.resume(); if (on !== this.live) { this.live = on; this.apply(); } }
  private apply() { this.out.gain.setTargetAtTime(this.live ? this.volume * this.volume : 0, this.ctx.currentTime, 0.06); }

  /** hit: sudden change of speed this frame, in m/s. */
  update(dt: number, d: Drive, hit: number) {
    const m = mix(d), t = this.ctx.currentTime, set = (p: AudioParam, v: number, k = 0.04) => p.setTargetAtTime(v, t, k);
    for (const e of this.engine) {
      set(e.loop.src.playbackRate, d.rpm / e.ref, 0.02);
      const band = e.ref === HIGH ? m.high : 1 - m.high, load = e.load ? m.load : 1 - m.load; set(e.loop.gain.gain, Math.sqrt(band * load));
    }
    const shifted = d.gear !== this.gear && d.gear > 0 && this.gear > 0, spool = d.throttle * Math.min(1, Math.max(0, (d.rpm - 2000) / 2600));
    this.boost += (spool - this.boost) * (1 - Math.exp(-dt * (spool > this.boost ? 2.2 : 6)));
    if (this.engineType.turbo && this.boost > 0.45 && ((d.throttle < 0.15 && this.throttle >= 0.15) || (shifted && d.gear > this.gear))) { this.puff(this.hiss, 'bandpass', 3200, 0.7, 0.14 * this.boost, 0.012, 0.13); this.boost *= 0.35; }
    if (shifted) { const g = this.engineGain.gain; g.cancelScheduledValues(t); g.setTargetAtTime(m.engine * 0.35, t, 0.015); g.setTargetAtTime(m.engine, t + 0.1, 0.04); } else if (!this.busy(t)) set(this.engineGain.gain, m.engine);
    if (shifted) this.shiftUntil = t + 0.25;
    this.gear = d.gear; this.throttle = d.throttle;
    set(this.tone.frequency, m.cutoff); set(this.turbo.frequency, 3600 + this.boost * 5200, 0.05); set(this.turboGain.gain, this.engineType.turbo ? 0.014 * this.boost * this.boost : 0);
    set(this.road.gain.gain, m.road, 0.08); set(this.road.filter.frequency, m.roadTone, 0.1); set(this.wind.gain.gain, m.wind, 0.15); set(this.wind.filter.frequency, 380 + d.speed * 9, 0.2);
    set(this.squeal.gain.gain, m.squeal, 0.05); set(this.squeal.src.playbackRate, m.squealTone, 0.06); set(this.scrape.gain.gain, m.scrape, 0.03); set(this.wet.gain, m.echo, 0.25);
    if (hit > 0.9 && t - this.lastHit > 0.14) { this.lastHit = t; const k = Math.min(1, hit / 9); this.puff(this.rumble, 'lowpass', 260 + 500 * k, 0.8, 0.5 + 1.1 * k, 0.003, 0.09 + 0.1 * k); this.puff(this.hiss, 'bandpass', 1500, 0.8, 0.5 * k, 0.002, 0.05 + 0.08 * k); }
  }
  private voices: { id: number; loop: Loop; filter: BiquadFilterNode; pan: StereoPannerNode; hum: Loop[] }[] = [];
  /** Nearby vehicles: side -1 (left) to 1 (right), closing = how fast they approach in m/s. */
  passing(near: { id: number; dist: number; side: number; closing: number; speed: number; heavy: boolean; power?: Power }[]) {
    const c = this.ctx, t = c.currentTime;
    while (this.voices.length < 3) { const pan = c.createStereoPanner(), filter = c.createBiquadFilter(); pan.connect(this.bus); filter.type = 'bandpass'; filter.Q.value = 0.5; filter.connect(pan); const g = c.createGain(); g.gain.value = 0; g.connect(filter); const src = c.createBufferSource(); src.buffer = this.voices.length % 2 ? this.hiss : this.rumble; src.loop = true; src.connect(g); src.start(0, this.voices.length * 0.7);
      const hum = this.hums.map(b => { const h = c.createBufferSource(), hg = c.createGain(); hg.gain.value = 0; hg.connect(pan); h.buffer = b; h.loop = true; h.connect(hg); h.start(0, Math.random() * b.duration); return { src: h, gain: hg }; });
      this.voices.push({ id: -1, loop: { src, gain: g }, filter, pan, hum }); }
    for (const v of this.voices) if (!near.some(n => n.id === v.id)) { v.id = -1; v.loop.gain.gain.setTargetAtTime(0, t, 0.08); for (const h of v.hum) h.gain.gain.setTargetAtTime(0, t, 0.08); }
    for (const n of near) { const v = this.voices.find(o => o.id === n.id) ?? this.voices.find(o => o.id < 0); if (!v) continue; v.id = n.id;
      v.loop.gain.gain.setTargetAtTime(Math.min(1.1, ((n.heavy ? 5.5 : 3.6) * Math.min(1, (n.speed + Math.abs(n.closing)) / 45)) / Math.max(3, n.dist)) * Math.max(0, 1 - n.dist / 70), t, 0.05);
      v.pan.pan.setTargetAtTime(n.side, t, 0.05); v.filter.frequency.setTargetAtTime((n.heavy ? 260 : 520) * (1 + n.closing / 120), t, 0.06); v.loop.src.playbackRate.setTargetAtTime(343 / Math.max(200, 343 - n.closing), t, 0.05);
      // Each vehicle sounds like what drives it: a petrol four, a diesel, or an electric motor's whine (a hybrid at low speed too),
      // all shifted by the Doppler effect.
      const near1 = Math.max(0, 1 - n.dist / 55) / Math.max(4, n.dist) * 2.2, doppler = 343 / Math.max(200, 343 - n.closing), voice = humFor(n.power ?? (n.heavy ? 'diesel' : 'petrol'), n.speed);
      v.hum.forEach((h, k) => { h.gain.gain.setTargetAtTime(k === voice ? near1 * (k === 2 ? 0.55 : 1) : 0, t, 0.06); h.src.playbackRate.setTargetAtTime(doppler * (k === 2 ? 0.6 + Math.min(1, n.speed / 30) * 0.8 : 0.75 + Math.min(1, n.speed / 30) * 0.45), t, 0.08); }); }
  }
  private shiftUntil = 0;
  private busy(t: number) { return t < this.shiftUntil; }
  /** The in-vehicle unit's beep under an ERP gantry: twice for a charge, once when there is none. */
  beep(times: number) { const c = this.ctx; for (let k = 0; k < times; k++) { const t = c.currentTime + k * 0.18, o = c.createOscillator(), g = c.createGain(); o.type = 'square'; o.frequency.value = 2350; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.05, t + 0.005); g.gain.setTargetAtTime(0, t + 0.09, 0.01); o.connect(g).connect(this.out); o.start(t); o.stop(t + 0.2); o.onended = () => g.disconnect(); } }
  /** Tyres crossing a joint in the road: front wheels, then rear. */
  joint(speed: number, wheelbase: number) { const g = Math.min(0.5, speed * 0.011); if (g > 0.05) for (const at of [0, wheelbase / speed]) this.puff(this.rumble, 'lowpass', 190, 1.2, g, 0.003, 0.028, at); }
  private puff(b: AudioBuffer, type: BiquadFilterType, f: number, q: number, level: number, rise: number, fall: number, delay = 0) {
    const c = this.ctx, t = c.currentTime + delay, src = c.createBufferSource(), filter = c.createBiquadFilter(), g = c.createGain(); src.buffer = b; filter.type = type; filter.frequency.value = f; filter.Q.value = q;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(level, t + rise); g.gain.setTargetAtTime(0, t + rise, fall); src.connect(filter).connect(g).connect(this.bus); src.start(t, Math.random() * (b.duration - 1.2), rise + fall * 7);
    src.onended = () => { filter.disconnect(); g.disconnect(); };
  }
}

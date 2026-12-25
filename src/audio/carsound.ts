import type { Power } from '../traffic/designs.ts';
import { hornVoice, type HornVoice } from './horns.ts';
import { crash, echo, engineLoop, ENGINES, mix, noiseLoop, squealLoop, whineLoop, type Drive, type Engine } from './synth.ts';

interface Loop { src: AudioBufferSourceNode; gain: GainNode }
const LOW = 1800, HIGH = 4800;
/** Positions relative to the listener: metres right, up and behind (forward is -z). */
export type At = { x: number; y: number; z: number };
/** Where a placed sound is at full level; beyond it the level falls as 1 / distance (6 dB each time the distance doubles). */
const REF = 4, VOICES = 5;
/** The id of the player's own horn. */
const PLAYER = -1;
/** Speed of sound in air at 30 degrees C, in m/s. */
export const SOUND = 349;
/** The Doppler shift for a source approaching at closing m/s (negative when it goes away): f' = f c / (c - v). Kept below a sonic boom. */
export const dopplerShift = (closing: number) => SOUND / Math.max(SOUND * 0.55, SOUND - closing);
/** How high a note still carries over d metres of air: a gentle low-pass that closes with distance, as air and the ground soak up the treble. */
export const airCut = (d: number) => Math.max(900, 18000 * Math.exp(-d / 140));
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
  engineType: Engine;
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
    this.fitEngine = (e: Engine | null, electric: boolean) => { for (const o of this.engine.splice(0)) { o.loop.src.stop(); o.loop.gain.disconnect(); } this.quiet = electric ? 0.35 : e ? 1 : 0; if (!e && !electric) return; for (const ref of [LOW, HIGH]) for (const load of [0, 1]) this.engine.push({ ref, load, loop: loop(buffer(electric ? whineLoop(c.sampleRate) : engineLoop(c.sampleRate, ref, load, e!)), this.tone) }); if (e) this.engineType = e; }; this.fitEngine(engine, false);
    this.hums = [buffer(engineLoop(c.sampleRate, 2400, 0.4, ENGINES.i4)), buffer(engineLoop(c.sampleRate, 1300, 0.6, ENGINES.diesel6)), buffer(whineLoop(c.sampleRate))]; // passing petrol cars, diesels and electric cars
    this.crashes = [0.05, 0.4, 1].map((h, i) => [1, 2, 3].map(s => buffer(crash(c.sampleRate, h, s + i * 10))));
    this.hiss = buffer(noiseLoop(c.sampleRate, 2.5, 0, 4)); this.rumble = buffer(noiseLoop(c.sampleRate, 3.1, 1, 9));
    const shaped = (b: AudioBuffer, type: BiquadFilterType, f: number, q: number) => { const filter = c.createBiquadFilter(); filter.type = type; filter.frequency.value = f; filter.Q.value = q; filter.connect(this.bus); return { ...loop(b, filter), filter }; };
    this.road = shaped(this.rumble, 'lowpass', 300, 0.4); this.wind = shaped(this.hiss, 'bandpass', 520, 0.45); this.squeal = shaped(buffer(squealLoop(c.sampleRate, 2.7, 6)), 'bandpass', 1300, 0.5); this.scrape = shaped(this.hiss, 'bandpass', 2100, 1.4);
    this.turbo = c.createOscillator(); this.turbo.frequency.value = 4000; this.turboGain = gain(this.engineGain); this.turbo.connect(this.turboGain); this.turbo.start();
  }

  private fitEngine: (e: Engine | null, electric: boolean) => void; private quiet = 1;
  /** Fits the engine of another vehicle: one of ENGINES, or 'ev' for a motor's whine, or anything else for silence. */
  setEngine(id: string) { if (id === this.fitted) return; this.fitted = id; this.fitEngine(ENGINES[id] ?? null, id === 'ev'); }
  private fitted = '';
  setVolume(v: number) { this.volume = v; this.apply(); }
  /** Fades out when the game is paused or hidden. */
  setLive(on: boolean) { if (on && this.ctx.state === 'suspended') void this.ctx.resume(); if (on !== this.live) { this.live = on; this.apply(); } }
  private apply() { this.out.gain.setTargetAtTime(this.live ? this.volume * this.volume : 0, this.ctx.currentTime, 0.06); }

  /** hit: sudden change of speed this frame, in m/s. */
  update(dt: number, d: Drive, hit: number) {
    const m = mix(d), t = this.ctx.currentTime; m.engine *= this.quiet * Math.min(1, d.rpm / 220); const set = (p: AudioParam, v: number, k = 0.04) => p.setTargetAtTime(v, t, k);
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
    if (hit > 0.9 && t - this.lastHit > 0.14) { this.lastHit = t; const k = Math.min(1, (hit - 0.9) / 13); this.bang(k); }
  }
  /** Only the horn and the relay are heard, in the garage. */
  hush() { const t = this.ctx.currentTime; for (const g of [this.engineGain.gain, this.road.gain.gain, this.wind.gain.gain, this.squeal.gain.gain, this.scrape.gain.gain]) g.setTargetAtTime(0, t, 0.05); }
  private knockIn = 0; private grindIn = 0; private crackleIn = 0;
  /** A hurt engine's knock (0 to 1), in time with its speed but never quite even; the starter while it cranks; and the crackle of sparks while metal scrapes (0 to 1). */
  trouble(dt: number, knock: number, rpm: number, cranking: boolean, sparks: number) {
    if (knock > 0 && rpm > 300 && (this.knockIn -= dt) <= 0) { this.knockIn = Math.max(0.05, 120 / rpm) * (0.8 + Math.random() * (0.5 + 2.4 * (1 - knock))); const g = (0.25 + 0.75 * knock) * (0.6 + 0.5 * Math.random()); this.puff(this.hiss, 'bandpass', 1150 + 500 * Math.random(), 7, 1.5 * g, 0.0006, 0.012); this.puff(this.rumble, 'bandpass', 320, 3, 1.1 * g, 0.0008, 0.018); }
    if (cranking && (this.grindIn -= dt) <= 0) { this.grindIn = 0.115; this.puff(this.rumble, 'bandpass', 240, 2, 1.1, 0.012, 0.03); this.puff(this.hiss, 'bandpass', 1900, 5, 0.22, 0.02, 0.028); }
    if (sparks > 0 && (this.crackleIn -= dt) <= 0) { this.crackleIn = 0.012 + Math.random() * 0.05 / (0.3 + sparks); this.puff(this.hiss, 'bandpass', 4200 + 5200 * Math.random(), 3, (0.12 + 0.3 * sparks) * Math.random(), 0.0005, 0.004 + 0.012 * Math.random()); }
  }
  /** The airbags going off: a sharp bang and the rush of gas. */
  airbag() { this.puff(this.rumble, 'lowpass', 420, 0.7, 1.6, 0.001, 0.05, 0.02); this.puff(this.hiss, 'bandpass', 1500, 0.5, 0.9, 0.001, 0.09, 0.02); this.puff(this.hiss, 'highpass', 3000, 0.4, 0.18, 0.05, 0.5, 0.1); }
  /** The engine dying (a clunk and a sigh) or catching. */
  engineNote(started: boolean) { if (started) { this.puff(this.rumble, 'lowpass', 260, 1, 1, 0.02, 0.09); return; } this.puff(this.rumble, 'lowpass', 150, 1.2, 1.2, 0.002, 0.06); this.puff(this.hiss, 'bandpass', 700, 0.8, 0.16, 0.04, 0.22, 0.05); }
  private crashed = 0;
  /** Two other vehicles meeting, or one meeting a wall: heard from where it happened, fainter and duller with distance. k: 0 a nudge, 1 a wreck. */
  crash(k: number, at: At) {
    const c = this.ctx, t = c.currentTime; if (t - this.crashed < 0.06) return; this.crashed = t; const { input, air, pan } = this.spatial(true), src = c.createBufferSource(), g = c.createGain(), step = k < 0.12 ? 0 : k < 0.45 ? 1 : 2;
    pan.positionX.value = at.x; pan.positionY.value = at.y; pan.positionZ.value = at.z; air.frequency.value = airCut(Math.hypot(at.x, at.y, at.z)); src.buffer = this.crashes[step][Math.floor(Math.random() * 3)]; src.playbackRate.value = 0.85 + Math.random() * 0.2; g.gain.value = 1.1 + 2.2 * Math.sqrt(k); src.connect(g).connect(input); src.start(t + 0.005); src.onended = () => pan.disconnect();
  }
  /** Crash sounds, made once: three strengths, three of each. */
  private crashes: AudioBuffer[][] = [];
  private bang(k: number) {
    const c = this.ctx, step = k < 0.12 ? 0 : k < 0.45 ? 1 : 2, src = c.createBufferSource(), g = c.createGain(), tone = c.createBiquadFilter(); src.buffer = this.crashes[step][Math.floor(Math.random() * 3)]; src.playbackRate.value = 0.92 + Math.random() * 0.16;
    tone.type = 'lowpass'; tone.frequency.value = 3500 + 14000 * k; g.gain.value = 0.35 + 1.25 * Math.sqrt(k); src.connect(tone).connect(g).connect(this.bus); src.start(c.currentTime + 0.005); src.onended = () => g.disconnect();
  }
  private voices: { id: number; loop: Loop; filter: BiquadFilterNode; air: BiquadFilterNode; pan: PannerNode; hum: Loop[] }[] = [];
  /**
   * A sound placed in the world: a 3D panner (the listener sits at the origin facing -z, so positions are given relative to the camera)
   * whose level falls off as 1 / distance from REF metres, after a low-pass filter for the air, which soaks up the high notes over distance.
   */
  private spatial(hrtf: boolean): { input: BiquadFilterNode; air: BiquadFilterNode; pan: PannerNode } {
    const c = this.ctx, pan = c.createPanner(), air = c.createBiquadFilter(); pan.panningModel = hrtf ? 'HRTF' : 'equalpower'; pan.distanceModel = 'inverse'; pan.refDistance = REF; pan.rolloffFactor = 1; pan.maxDistance = 10000;
    air.type = 'lowpass'; air.Q.value = 0.5; air.frequency.value = 18000; air.connect(pan); pan.connect(this.bus); return { input: air, air, pan };
  }
  /** Puts a placed sound at (x, y, z) metres from the listener (right, up, back). */
  private put(pan: PannerNode, air: BiquadFilterNode, at: At, t: number) {
    pan.positionX.setTargetAtTime(at.x, t, 0.04); pan.positionY.setTargetAtTime(at.y, t, 0.04); pan.positionZ.setTargetAtTime(at.z, t, 0.04);
    air.frequency.setTargetAtTime(airCut(Math.hypot(at.x, at.y, at.z)), t, 0.1);
  }
  /** Nearby vehicles, nearest first: where each is (relative to the listener, as for put), and closing = how fast it approaches in m/s. */
  passing(near: { id: number; at: At; closing: number; speed: number; heavy: boolean; power?: Power }[]) {
    const c = this.ctx, t = c.currentTime;
    while (this.voices.length < VOICES) { const { input, air, pan } = this.spatial(false), filter = c.createBiquadFilter(); filter.type = 'bandpass'; filter.Q.value = 0.5; filter.connect(input); const g = c.createGain(); g.gain.value = 0; g.connect(filter); const src = c.createBufferSource(); src.buffer = this.voices.length % 2 ? this.hiss : this.rumble; src.loop = true; src.connect(g); src.start(0, this.voices.length * 0.7);
      const hum = this.hums.map(b => { const h = c.createBufferSource(), hg = c.createGain(); hg.gain.value = 0; hg.connect(input); h.buffer = b; h.loop = true; h.connect(hg); h.start(0, Math.random() * b.duration); return { src: h, gain: hg }; });
      this.voices.push({ id: -1, loop: { src, gain: g }, filter, air, pan, hum }); }
    const list = near.slice(0, VOICES);
    for (const v of this.voices) if (!list.some(n => n.id === v.id)) { v.id = -1; v.loop.gain.gain.setTargetAtTime(0, t, 0.08); for (const h of v.hum) h.gain.gain.setTargetAtTime(0, t, 0.08); }
    for (const n of list) { const v = this.voices.find(o => o.id === n.id) ?? this.voices.find(o => o.id < 0); if (!v) continue; const fresh = v.id !== n.id; v.id = n.id;
      const d = Math.hypot(n.at.x, n.at.y, n.at.z), doppler = dopplerShift(n.closing), fade = Math.max(0, 1 - d / (n.heavy ? 160 : 110)); // the panner does the 1 / distance; this only lets the farthest go quietly
      if (fresh) { v.pan.positionX.value = n.at.x; v.pan.positionY.value = n.at.y; v.pan.positionZ.value = n.at.z; } this.put(v.pan, v.air, n.at, t);
      // Tyre roar and wind, louder with speed; then the engine: a petrol four, a diesel, or an electric motor's whine (a hybrid at low speed too).
      v.loop.gain.gain.setTargetAtTime(Math.min(1.2, (n.heavy ? 1.5 : 0.95) * Math.min(1, (n.speed + Math.abs(n.closing)) / 45)) * fade, t, 0.05);
      v.filter.frequency.setTargetAtTime((n.heavy ? 260 : 520) * doppler, t, 0.06); v.loop.src.playbackRate.setTargetAtTime(doppler, t, 0.05);
      const voice = humFor(n.power ?? (n.heavy ? 'diesel' : 'petrol'), n.speed);
      v.hum.forEach((h, k) => { h.gain.gain.setTargetAtTime(k === voice ? 0.55 * fade * (k === 2 ? 0.55 : 1) : 0, t, 0.06); h.src.playbackRate.setTargetAtTime(doppler * (k === 2 ? 0.6 + Math.min(1, n.speed / 30) * 0.8 : 0.75 + Math.min(1, n.speed / 30) * 0.45), t, 0.08); }); }
  }
  private horns = new Map<number, { tones: OscillatorNode[]; base: number[]; env: GainNode; air: BiquadFilterNode; pan: PannerNode | null; until: number }>();
  /**
   * Sounds a horn: pattern is on and off times in seconds (on, off, on...); voice is the vehicle's horn (hornVoice in horns.ts); level 0 to 1. id PLAYER is the player's own horn, heard from the car, not placed.
   * Call place() each frame while it sounds, to move it and shift its pitch as it passes.
   */
  horn(id: number, pattern: number[], voice: HornVoice, level = 1, at?: At) {
    const c = this.ctx, t = c.currentTime + 0.01, old = this.horns.get(id); if (old && old.until > t) return;
    const base = voice.notes, placed = id !== PLAYER && at ? this.spatial(true) : null, env = c.createGain(), shape = c.createBiquadFilter(); env.gain.value = 0;
    shape.type = 'lowpass'; shape.frequency.value = voice.bright; shape.Q.value = 0.9; shape.connect(env); env.connect(placed ? placed.input : this.out);
    if (placed && at) { placed.pan.positionX.value = at.x; placed.pan.positionY.value = at.y; placed.pan.positionZ.value = at.z; placed.air.frequency.value = airCut(Math.hypot(at.x, at.y, at.z)); }
    const tones = base.map((f, k) => { const o = c.createOscillator(), g = c.createGain(); o.type = voice.wave; o.frequency.value = f; g.gain.value = (k ? 0.8 : 1) / base.length; o.connect(g).connect(shape); return o; });
    // The envelope: each press rises in a few milliseconds (slower for an air horn) and dies as quickly when let go.
    const peak = (id === PLAYER ? 0.3 : 0.32) * level * voice.level * (voice.wave === 'triangle' ? 1.7 : voice.wave === 'sawtooth' && voice.level < 1.5 ? 1.35 : 1) /* as loud as a square wave */, rise = voice.rise; let when = t;
    for (let k = 0; k < pattern.length; k += 2) { env.gain.setTargetAtTime(peak, when, rise); when += pattern[k]; env.gain.setTargetAtTime(0, when, 0.015); when += pattern[k + 1] ?? 0; }
    const until = when + 0.15; for (const o of tones) { o.start(t); o.stop(until); } tones[0].onended = () => { env.disconnect(); placed?.pan.disconnect(); if (this.horns.get(id)?.tones === tones) this.horns.delete(id); };
    this.horns.set(id, { tones, base, env, air: placed?.air ?? shape, pan: placed?.pan ?? null, until });
  }
  /** The horn of the player's own car. */
  own = hornVoice('car', 'Doyoda Aldis');
  /** The player's horn while H is held: on until let go. */
  hold(on: boolean) {
    const t = this.ctx.currentTime, h = this.horns.get(PLAYER);
    if (on && !(h && h.until > t + 1)) { if (h) this.horns.delete(PLAYER); this.horn(PLAYER, [600], this.own); }
    if (!on && h && h.until > t + 0.05) { h.env.gain.cancelScheduledValues(t); h.env.gain.setTargetAtTime(0, t, 0.015); for (const o of h.tones) { o.stop(t + 0.15); } h.until = t + 0.15; }
  }
  /** Moves a sounding horn and shifts its pitch by the Doppler effect. */
  place(id: number, at: At, closing: number) { const h = this.horns.get(id), t = this.ctx.currentTime; if (!h || !h.pan) return; this.put(h.pan, h.air, at, t); const k = dopplerShift(closing); h.tones.forEach((o, i) => o.frequency.setTargetAtTime(h.base[i] * k, t, 0.03)); }
  /** Whether a horn is still sounding. */
  sounding(id: number) { const h = this.horns.get(id); return !!h && h.until > this.ctx.currentTime; }
  private shiftUntil = 0;
  private busy(t: number) { return t < this.shiftUntil; }
  /** The indicator relay behind the dashboard: a crisp click as the lamp comes on, a softer, lower one as it goes off. */
  tick(on: boolean) {
    this.puff(this.hiss, 'bandpass', on ? 3100 : 2100, 1.6, on ? 2.4 : 1.9, 0.0008, 0.007, 0.025, this.out); const c = this.ctx, t = c.currentTime + 0.025 /* a click this short must be booked ahead, or it is over before it is played */, o = c.createOscillator(), g = c.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(on ? 1250 : 820, t); o.frequency.exponentialRampToValueAtTime(on ? 700 : 480, t + 0.02);
    g.gain.value = 0; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(on ? 0.5 : 0.4, t + 0.001); g.gain.setTargetAtTime(0, t + 0.001, 0.007); o.connect(g).connect(this.out); o.start(t); o.stop(t + 0.08); o.onended = () => g.disconnect();
  }
  /** The in-vehicle unit's beep under an ERP gantry: twice for a charge, once when there is none. */
  beep(times: number) { const c = this.ctx; for (let k = 0; k < times; k++) { const t = c.currentTime + k * 0.18, o = c.createOscillator(), g = c.createGain(); o.type = 'square'; o.frequency.value = 2350; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.05, t + 0.005); g.gain.setTargetAtTime(0, t + 0.09, 0.01); o.connect(g).connect(this.out); o.start(t); o.stop(t + 0.2); o.onended = () => g.disconnect(); } }
  private pour: (Loop & { filter: BiquadFilterNode }) | null = null; private drum: (Loop & { filter: BiquadFilterNode }) | null = null;
  /** Rain, 0 to 1: a hiss all round, and a patter on the roof that is louder from the driver's seat. open: 0 in a tunnel. */
  rain(level: number, open: number, inside: boolean) {
    if (!level && !this.pour) return; const c = this.ctx, t = c.currentTime;
    if (!this.pour) { const make = (b: AudioBuffer, type: BiquadFilterType, f: number, q: number) => { const src = c.createBufferSource(), gain = c.createGain(), filter = c.createBiquadFilter(); src.buffer = b; src.loop = true; gain.gain.value = 0; filter.type = type; filter.frequency.value = f; filter.Q.value = q; src.connect(gain).connect(filter).connect(this.out); src.start(0, Math.random() * b.duration); return { src, gain, filter }; }; this.pour = make(this.hiss, 'highpass', 1500, 0.3); this.drum = make(this.rumble, 'bandpass', 900, 0.5); }
    this.pour.gain.gain.setTargetAtTime((0.02 + 0.13 * level) * Math.min(1, level * 8) * open * (inside ? 0.45 : 1), t, 0.3); this.pour.filter.frequency.setTargetAtTime(inside ? 900 : 2600 - 1400 * level, t, 0.3); this.drum!.gain.gain.setTargetAtTime((inside ? 0.75 : 0.22) * level * open, t, 0.3);
  }
  /** A wheel hitting standing water: a thump under the floor, then the sheet of water falling back. level: 0 to 1. at: where, seen from the camera; nothing for the player's own car. */
  splash(level: number, inside: boolean, at?: At) {
    const far = at ? Math.max(0, 1 - Math.hypot(at.x, at.y, at.z) / 60) ** 2 : 1, l = level * far; if (l < 0.03) return;
    this.puff(this.rumble, 'lowpass', 150 + 160 * level, 0.8, (inside ? 1.1 : 0.6) * l, 0.008, 0.07, 0.02, this.out); this.puff(this.hiss, 'bandpass', inside ? 750 : 1300, 0.5, (inside ? 0.3 : 0.42) * l, 0.03, 0.13 + 0.1 * level, 0.02, this.out); this.puff(this.hiss, 'highpass', inside ? 1800 : 2800, 0.4, 0.16 * l, 0.09, 0.2 + 0.12 * level, 0.07, this.out);
  }
  /** One stroke of the wipers. */
  wipe(inside: boolean) { this.puff(this.hiss, 'bandpass', 700, 1.1, inside ? 0.09 : 0.025, 0.09, 0.07, 0, this.out); this.puff(this.rumble, 'lowpass', 160, 1, inside ? 0.16 : 0.04, 0.004, 0.03, 0.02, this.out); }
  /** Thunder, delay seconds away: a crack if it is close, then a long roll. */
  thunder(delay: number, level: number) { if (level > 0.6) this.puff(this.hiss, 'bandpass', 1500, 0.4, 0.5 * level, 0.004, 0.12, delay, this.out); for (let k = 0; k < 6; k++) this.puff(this.rumble, 'lowpass', 110 + 130 * level * Math.random(), 0.6, (0.9 - k * 0.12) * level * (0.6 + 0.6 * Math.random()), 0.03 + k * 0.06, 0.16 + 0.1 * Math.random(), delay + k * (0.3 + Math.random() * 0.35), this.out); }
  /** Two soft rising notes: a turn is coming up. */
  chime() { const c = this.ctx; [784, 1175].forEach((f, k) => { const t = c.currentTime + 0.02 + k * 0.13, o = c.createOscillator(), g = c.createGain(); o.type = 'sine'; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.11, t + 0.01); g.gain.setTargetAtTime(0, t + 0.03, 0.09); o.connect(g).connect(this.out); o.start(t); o.stop(t + 0.7); o.onended = () => g.disconnect(); }); }
  /** Tyres crossing a joint in the road: front wheels, then rear. */
  joint(speed: number, wheelbase: number) { const g = Math.min(0.5, speed * 0.011); if (g > 0.05) for (const at of [0, wheelbase / speed]) this.puff(this.rumble, 'lowpass', 190, 1.2, g, 0.003, 0.028, at); }
  private puff(b: AudioBuffer, type: BiquadFilterType, f: number, q: number, level: number, rise: number, fall: number, delay = 0, to: AudioNode = this.bus) {
    const c = this.ctx, t = c.currentTime + delay, src = c.createBufferSource(), filter = c.createBiquadFilter(), g = c.createGain(); src.buffer = b; filter.type = type; filter.frequency.value = f; filter.Q.value = q;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(level, t + rise); g.gain.setTargetAtTime(0, t + rise, fall); src.connect(filter).connect(g).connect(to); src.start(t, Math.random() * (b.duration - 1.2), rise + fall * 7);
    src.onended = () => { filter.disconnect(); g.disconnect(); };
  }
}

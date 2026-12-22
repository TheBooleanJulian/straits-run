export type Preset = 'low' | 'medium' | 'high' | 'ultra';
export interface Quality { pixelRatio: number; antialias: boolean; shadows: number; draw: number; scenery: number }
/** Visual settings only. Physics and collision never read these. */
export const QUALITY: Record<Preset, Quality> = {
  low: { pixelRatio: 0.8, antialias: false, shadows: 0, draw: 700, scenery: 0.35 },
  medium: { pixelRatio: 1.25, antialias: true, shadows: 0, draw: 1100, scenery: 0.65 },
  high: { pixelRatio: 1.5, antialias: true, shadows: 2048, draw: 1800, scenery: 1 },
  ultra: { pixelRatio: 2, antialias: true, shadows: 4096, draw: 2800, scenery: 1 },
};
export const PRESETS = Object.keys(QUALITY) as Preset[];

export type Time = 'day' | 'sunset' | 'night';
export const TIMES: Time[] = ['day', 'sunset', 'night'];
export type Busy = 'off' | 'light' | 'normal';
export const TRAFFIC: Record<Busy, number> = { off: 0, light: 24, normal: 56 };
export interface Settings { quality: Preset; steer: number; time: Time; volume: number; traffic: Busy }
const KEY = 'straits-run.settings.v1';
export function recommended(): Preset {
  const touch = matchMedia('(pointer: coarse)').matches, cores = navigator.hardwareConcurrency || 4;
  return touch ? (cores >= 6 ? 'medium' : 'low') : cores >= 8 ? 'high' : 'medium';
}
export function loadSettings(): Settings {
  const base: Settings = { quality: recommended(), steer: 1, time: 'day', volume: 0.7, traffic: 'normal' };
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    if (PRESETS.includes(s.quality)) base.quality = s.quality;
    if (TIMES.includes(s.time)) base.time = s.time;
    if (Object.hasOwn(TRAFFIC, s.traffic)) base.traffic = s.traffic;
    if (typeof s.volume === 'number' && s.volume >= 0 && s.volume <= 1) base.volume = s.volume;
    if (typeof s.steer === 'number' && s.steer >= 0.5 && s.steer <= 1.5) base.steer = s.steer;
  } catch { /* storage blocked or damaged: use the defaults */ }
  return base;
}
export function saveSettings(s: Settings) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* not essential */ } }

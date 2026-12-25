import { PIXELS } from './pace.ts';
import type { Coat } from '../../shared/online.ts';
import { asWeather, type Weather } from './weather.ts';
export type Preset = 'low' | 'medium' | 'high' | 'ultra';
export interface Quality { pixelRatio: number; antialias: boolean; shadows: number; draw: number; scenery: number;
  /** How many of the nearest traffic vehicles are drawn in full detail. */
  close: number;
  /** Physically based lighting with contact shadows and glow (core/surface.ts, core/post.ts). */
  rich: boolean }
/** Visual settings only. Physics and collision never read these. */
export const QUALITY: Record<Preset, Quality> = {
  low: { pixelRatio: 0.8, antialias: false, shadows: 0, draw: 700, scenery: 0.35, close: 0, rich: false },
  medium: { pixelRatio: 1.25, antialias: true, shadows: 0, draw: 1100, scenery: 0.65, close: 6, rich: false },
  high: { pixelRatio: 1.5, antialias: true, shadows: 2048, draw: 1800, scenery: 1, close: 12, rich: true },
  ultra: { pixelRatio: 2, antialias: true, shadows: 3072, draw: 2800, scenery: 1, close: 20, rich: true },
};
export const PRESETS = Object.keys(QUALITY) as Preset[];

/** How many pixels to draw for each of the page's: no more than the preset's share of a sharp screen, nor more in all than a weak graphics chip can fill. */
export const sharpness = (p: Preset, ratio: number, w: number, h: number): number => Math.min(ratio, QUALITY[p].pixelRatio, Math.sqrt(PIXELS[p] / Math.max(1, w * h)));
/** The most frames a second: as many as the screen shows, or fewer for the battery. */
export type Rate = 'auto' | '60' | '30';
/** Frames a second to hold to, or 0 for no limit. Phones draw at most 60 even on a 120 Hz screen, and 30 on a low battery; a menu, or a game standing still, needs far fewer. */
export const rateOf = (r: Rate, o: { phone: boolean; low: boolean; idle: boolean; menu?: boolean }): number => Math.min(...[r === 'auto' ? (o.phone ? (o.low ? 30 : 60) : 0) : Number(r), o.idle ? (o.phone ? 20 : 30) : o.menu && o.phone ? 30 : 0].filter(Boolean), Infinity) % Infinity || 0;

export type Time = 'morning' | 'day' | 'sunset' | 'night';
export const TIMES: Time[] = ['morning', 'day', 'sunset', 'night'];
export type Busy = 'off' | 'light' | 'normal' | 'high' | 'max';
/** times: how much of the hour's usual traffic. least: never fewer than this, so High and Max are busy at night too. space: metres left between vehicles as they join. pace: how briskly everyone drives. */
export const TRAFFIC: Record<Busy, { times: number; least: number; space: number; pace: number }> = {
  off: { times: 0, least: 0, space: 32, pace: 1 }, light: { times: 0.45, least: 0, space: 32, pace: 1 }, normal: { times: 1, least: 0, space: 32, pace: 1 },
  high: { times: 1.7, least: 130, space: 20, pace: 0.94 }, max: { times: 3, least: 300, space: 11, pace: 0.84 } };
/** The most vehicles there can be at once. */
export const MOST_CARS = 420, /** and on the streets */ MOST_TOWN = 90;
/** Vehicles around the player at each time of day, how briskly they drive, and how much busier one direction is. */
export const RUSH: Record<Time, { cars: number; pace: number; tide: Record<string, number> }> = {
  morning: { cars: 130, pace: 0.86, tide: { 'KPE-S': 1.7, 'KPE-N': 0.7, 'CTE-S': 1.7, 'CTE-N': 0.7, 'AYE-E': 1.5, 'AYE-W': 0.8, 'ECP-W': 1.6, 'ECP-E': 0.8, 'BKE-S': 1.4, 'BKE-N': 0.8 } }, day: { cars: 56, pace: 1, tide: {} },
  sunset: { cars: 140, pace: 0.84, tide: { 'KPE-S': 0.7, 'KPE-N': 1.7, 'CTE-S': 0.7, 'CTE-N': 1.7, 'AYE-E': 0.8, 'AYE-W': 1.5, 'ECP-W': 0.8, 'ECP-E': 1.6, 'BKE-S': 0.8, 'BKE-N': 1.4 } }, night: { cars: 22, pace: 1.06, tide: {} },
};
export interface Settings { quality: Preset; steer: number; time: Time; volume: number; traffic: Busy; checks: boolean; full: boolean; /** The player has chosen for or against full screen. Before 0.29.0 it was off on computers unless switched on. */ fullSet?: true; rate: Rate;
  /** The rear-view mirror at the top of the screen and inside the car. */
  mirror: boolean;
  /** Phones: steer by tilting instead of with the thumb pad. */
  tilt: boolean;
  weather: Weather;
  /** The vehicle to drive: an id from vehicle/garage.ts. */
  ride: string;
  /** The vehicle last chosen for a race; empty: whatever is being driven. */ racer: string;
  /** Paint chosen for each vehicle, by its id: a colour or -1, and a finish. */
  coats: Record<string, Coat>;
  /** Where a drive starts: an id from game/places.ts. */
  start: string;
  /** Set once the start has been moved to the garage beside Punggol Road (0.22.0). */ garage: true }
const KEY = 'straits-run.settings.v1';
export function recommended(): Preset {
  const touch = matchMedia('(pointer: coarse)').matches, cores = navigator.hardwareConcurrency || 4;
  return touch ? (cores >= 6 ? 'medium' : 'low') : cores >= 8 ? 'high' : 'medium';
}
/** The picture quality and sound level chosen before the shared game shell kept them, if any. */
export function oldChoices(): { quality?: Preset; volume?: number } {
  try { const s = JSON.parse(localStorage.getItem(KEY) ?? '{}'); return { quality: PRESETS.includes(s.quality) ? s.quality : undefined, volume: typeof s.volume === 'number' && s.volume >= 0 && s.volume <= 1 ? s.volume : undefined }; } catch { return {}; }
}
export function loadSettings(): Settings {
  const base: Settings = { quality: recommended(), steer: 1, time: 'day', volume: 0.7, traffic: 'normal', checks: true, full: true, rate: 'auto', mirror: true, tilt: false, weather: 'clear', start: '', garage: true, ride: '', racer: '', coats: {} };
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    if (PRESETS.includes(s.quality)) base.quality = s.quality;
    if (TIMES.includes(s.time)) base.time = s.time;
    if (Object.hasOwn(TRAFFIC, s.traffic)) base.traffic = s.traffic;
    if (typeof s.volume === 'number' && s.volume >= 0 && s.volume <= 1) base.volume = s.volume;
    if (typeof s.checks === 'boolean') base.checks = s.checks;
    if (typeof s.full === 'boolean' && s.fullSet) { base.full = s.full; base.fullSet = true; } if (s.rate === '60' || s.rate === '30') base.rate = s.rate;
    if (typeof s.tilt === 'boolean') base.tilt = s.tilt;
    base.weather = asWeather(s.weather) ?? base.weather;
    if (typeof s.start === 'string') base.start = s.garage ? s.start : 'garage'; /* once, everyone starts at the garage; after that, wherever they pick */ if (typeof s.ride === 'string') base.ride = s.ride; if (typeof s.racer === 'string') base.racer = s.racer; if (s.coats && typeof s.coats === 'object') for (const [id, c] of Object.entries(s.coats as Record<string, Coat>).slice(0, 200)) if (Number.isInteger(c?.colour) && c.colour >= -1 && c.colour <= 0xffffff && Number.isInteger(c.finish) && c.finish >= 0 && c.finish < 4) base.coats[id] = { colour: c.colour, finish: c.finish };
    if (typeof s.mirror === 'boolean') base.mirror = s.mirror; else if (base.quality === 'low') base.mirror = false;
    if (typeof s.steer === 'number' && s.steer >= 0.5 && s.steer <= 1.5) base.steer = s.steer;
  } catch { /* storage blocked or damaged: use the defaults */ }
  return base;
}
export function saveSettings(s: Settings) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* not essential */ } }

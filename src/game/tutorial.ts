/**
 * The tutorial mission: five short tasks on a quiet stretch of the ECP, each with a target on the road.
 * Pure rules, free of the DOM, so the states can be tested without a browser. See docs/plans/2027-01-01-tutorial-mission.md.
 */
import { frameAt, type Strip } from '@thebooleanjulian/world/roads/strip.ts';
import type { Place } from './route.ts';

export const TUTORIAL_STEPS = ['go', 'lanes', 'stop', 'look', 'boost'] as const;
export type TutorialStep = (typeof TUTORIAL_STEPS)[number];

/** Distances in metres. */
export const TUTORIAL = {
  /** Straight, three lanes, and no exit or slip road for 1.5 km. */
  from: ['ECP-W', 7700] as Place,
  /** From the start to the first gate. */
  gate: 70,
  /** From one target to the next, and from the car to one that was missed. */
  arch: 90, stop: 130, finish: 300,
  /** How long the stopping box is. */
  box: 40,
  /** km/h that counts as standing. */
  standing: 3,
  /** How far from the middle of the lane still counts as through its arch, in lanes. */
  wide: 0.6,
  /** Further along than this the road forks and bends: back to the start. */
  end: 4200,
  /** Seconds off the road, or the wrong way, before the car is put back. */
  lost: 4,
} as const;

/** What to drive to. `at` is metres from the start; a stopping box reaches from there to `at + TUTORIAL.box`. */
export interface TutorialTarget { kind: 'gate' | 'arch' | 'stop' | 'finish'; at: number; /** An arch's lane, from the middle one: -1 left, 1 right. */ side: number }

export interface TutorialSeen { left: boolean; right: boolean; map: boolean; obu: boolean; boosted: boolean }

export interface TutorialProgress {
  /** Index into TUTORIAL_STEPS. TUTORIAL_STEPS.length means finished. */
  readonly step: number;
  readonly skipped: boolean;
  readonly seen: TutorialSeen;
  readonly target: TutorialTarget | null;
  /** Where the car was when last seen, in metres from the start. */
  readonly d: number;
}

/** What the game sees each frame. */
export interface TutorialLook {
  /** Metres from the start, along the road. */
  d: number;
  /** Lanes from the middle one, left negative. */
  lane: number;
  speedKmh: number;
  boosting: boolean;
  mapOpen: boolean;
  obuOpen: boolean;
}

const blank = (): TutorialSeen => ({ left: false, right: false, map: false, obu: false, boosted: false });
const aimed = (kind: TutorialTarget['kind'], at: number, side = 0): TutorialTarget => ({ kind, at, side });

export const newTutorial = (): TutorialProgress => ({ step: 0, skipped: false, seen: blank(), target: aimed('gate', TUTORIAL.gate), d: 0 });
export const tutorialStep = (p: TutorialProgress): TutorialStep | null => TUTORIAL_STEPS[p.step] ?? null;
export const tutorialDone = (p: TutorialProgress): boolean => p.step >= TUTORIAL_STEPS.length;

/** The target of the step the player is on, ahead of a car at `d`. */
function ahead(p: TutorialProgress, d: number): TutorialTarget | null {
  const step = tutorialStep(p);
  if (step === 'go') return aimed('gate', d + TUTORIAL.gate);
  if (step === 'lanes') return aimed('arch', d + TUTORIAL.arch, p.seen.left ? 1 : -1);
  if (step === 'stop') return aimed('stop', d + TUTORIAL.stop);
  if (step === 'boost') return aimed('finish', d + TUTORIAL.finish);
  return null;
}
const next = (p: TutorialProgress, d: number): TutorialProgress => { const q = { ...p, step: p.step + 1, seen: blank(), d }; return { ...q, target: ahead(q, d) }; };
/** Puts the target ahead of the car again: after a miss, and after the car was put somewhere else. */
export const aimTutorial = (p: TutorialProgress, d: number): TutorialProgress => ({ ...p, d, target: ahead(p, d) });

/** Follows the car. Finishes the step, or moves a target that was missed further on. */
export function observeTutorial(p: TutorialProgress, o: TutorialLook): TutorialProgress {
  const step = tutorialStep(p), t = p.target; if (!step) return p;
  const crossed = !!t && p.d < t.at && o.d >= t.at;
  if (step === 'go') return t && o.d >= t.at ? next(p, o.d) : { ...p, d: o.d };
  if (step === 'lanes') {
    if (!t || !crossed) return t && o.d > t.at ? aimTutorial(p, o.d) : { ...p, d: o.d };
    if (Math.abs(o.lane - t.side) > TUTORIAL.wide) return aimTutorial(p, o.d);
    const q = { ...p, seen: { ...p.seen, left: true, right: p.seen.left } };
    return q.seen.right ? next(q, o.d) : aimTutorial(q, o.d);
  }
  if (step === 'stop') {
    if (!t) return p;
    if (o.d > t.at + TUTORIAL.box) return aimTutorial(p, o.d);
    return o.d >= t.at && o.speedKmh <= TUTORIAL.standing ? next(p, o.d) : { ...p, d: o.d };
  }
  if (step === 'look') {
    const seen = { ...p.seen, map: p.seen.map || o.mapOpen, obu: p.seen.obu || o.obuOpen };
    return seen.map && seen.obu ? next(p, o.d) : { ...p, seen, d: o.d };
  }
  const q = { ...p, seen: { ...p.seen, boosted: p.seen.boosted || o.boosting }, d: o.d };
  return !t || o.d < t.at ? q : q.seen.boosted ? next(q, o.d) : aimTutorial(q, o.d);
}

/** Ends the mission early, wherever it was. */
export function skipTutorial(p: TutorialProgress): TutorialProgress {
  return tutorialDone(p) ? p : { ...p, step: TUTORIAL_STEPS.length, skipped: true, seen: blank(), target: null };
}

/** Where a spot is along a road, looking from `from`: metres along it, and metres right of its middle. */
export function along(strip: Strip, x: number, z: number, from: number): { s: number; lateral: number; ahead: { x: number; z: number }; half: number } {
  let s = from, f = frameAt(strip, s);
  for (let k = 0; k < 8; k++) { const by = (x - f.x) * f.tx + (z - f.z) * f.tz; s = Math.max(0, Math.min(strip.s[strip.n - 1], s + by)); f = frameAt(strip, s); if (Math.abs(by) < 0.01) break; }
  return { s, lateral: (z - f.z) * f.tx - (x - f.x) * f.tz, ahead: { x: f.tx, z: f.tz }, half: f.half };
}

export type TutorialFlag = 'open' | 'done' | null;
/** Whether Drive starts the mission: begun but never ended, or a player who has hardly driven. */
export const isFresh = (flag: string | null, metres: number): boolean => flag === 'open' || (flag !== 'done' && metres < 200);
const KEY = 'straits-run.tutorial.v1';
export const tutorialFlag = (): string | null => { try { return localStorage.getItem(KEY); } catch { return 'done'; /* nothing can be kept here: don't start it on every Drive */ } };
/** For a player whose account says whether they have done it. */
export const putTaught = (done: boolean) => { try { if (done) localStorage.setItem(KEY, 'done'); else if (tutorialFlag() === 'done') localStorage.removeItem(KEY); } catch { /* not essential */ } };
export const keepTutorialFlag = (flag: 'open' | 'done') => { try { if (flag === 'done' || tutorialFlag() !== 'done') localStorage.setItem(KEY, flag); } catch { /* not essential */ } };

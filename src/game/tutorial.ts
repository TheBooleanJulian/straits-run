/**
 * The interactive driving lesson: a handful of short steps that advance when the player uses the real controls.
 * Pure rules, free of the DOM, so the states can be tested without a browser.
 */
export const TUTORIAL_STEPS = ['accelerate', 'steer', 'brake', 'boost', 'look', 'pause'] as const;
export type TutorialStep = (typeof TUTORIAL_STEPS)[number];

/** How far each action has to go to finish its step. */
export const TUTORIAL = {
  /** km/h to reach while holding the accelerator. */
  moveKmh: 25,
  /** km/h above which steering counts, so turning the wheel while parked does not finish the step. */
  steerKmh: 5,
  /** Steering input each way, from -1 (left) to 1 (right). */
  steer: 0.35,
  /** km/h to slow to after braking. */
  stopKmh: 8,
} as const;

export interface TutorialSeen {
  /** Steered left while moving. */
  left: boolean;
  /** Steered right while moving. */
  right: boolean;
  /** Used the brake. */
  braked: boolean;
  /** Opened the map. */
  map: boolean;
  /** Opened the on-board unit's menu. */
  obu: boolean;
  /** Opened the pause menu on the last step. */
  paused: boolean;
}

export interface TutorialProgress {
  /** Index into TUTORIAL_STEPS. TUTORIAL_STEPS.length means finished. */
  readonly step: number;
  readonly skipped: boolean;
  readonly seen: TutorialSeen;
}

/** What the game sees each frame. */
export interface TutorialLook {
  speedKmh: number;
  /** Steering input, -1 left to 1 right. */
  steer: number;
  braking: boolean;
  boosting: boolean;
  mapOpen: boolean;
  obuOpen: boolean;
}

const blank = (): TutorialSeen => ({ left: false, right: false, braked: false, map: false, obu: false, paused: false });

export const newTutorial = (): TutorialProgress => ({ step: 0, skipped: false, seen: blank() });
export const tutorialStep = (p: TutorialProgress): TutorialStep | null => TUTORIAL_STEPS[p.step] ?? null;
export const tutorialDone = (p: TutorialProgress): boolean => p.step >= TUTORIAL_STEPS.length;
const next = (p: TutorialProgress): TutorialProgress => ({ ...p, step: p.step + 1, seen: blank() });

/** Advances if the observation finishes the current step. */
export function observeTutorial(p: TutorialProgress, o: TutorialLook): TutorialProgress {
  if (tutorialDone(p)) return p;
  const step = tutorialStep(p);
  if (step === 'accelerate') return o.speedKmh >= TUTORIAL.moveKmh ? next(p) : p;
  if (step === 'steer') {
    if (o.speedKmh <= TUTORIAL.steerKmh) return p;
    const seen = { ...p.seen, left: p.seen.left || o.steer <= -TUTORIAL.steer, right: p.seen.right || o.steer >= TUTORIAL.steer };
    return seen.left && seen.right ? next(p) : { ...p, seen };
  }
  if (step === 'brake') {
    const seen = { ...p.seen, braked: p.seen.braked || o.braking };
    return seen.braked && o.speedKmh <= TUTORIAL.stopKmh ? next(p) : { ...p, seen };
  }
  if (step === 'boost') return o.boosting ? next(p) : p;
  if (step === 'look') {
    const seen = { ...p.seen, map: p.seen.map || o.mapOpen, obu: p.seen.obu || o.obuOpen };
    return seen.map && seen.obu ? next(p) : { ...p, seen };
  }
  return p;
}

/** The pause menu was opened. Only the last step cares. */
export function pauseTutorial(p: TutorialProgress): TutorialProgress {
  if (tutorialStep(p) !== 'pause' || p.seen.paused) return p;
  return { ...p, seen: { ...p.seen, paused: true } };
}

/** The pause menu closed and play went on: finishes the lesson if it was waiting for that. */
export function resumeTutorial(p: TutorialProgress): TutorialProgress {
  if (tutorialStep(p) !== 'pause' || !p.seen.paused) return p;
  return next(p);
}

/** Ends the lesson early, wherever it was. */
export function skipTutorial(p: TutorialProgress): TutorialProgress {
  return tutorialDone(p) ? p : { ...p, step: TUTORIAL_STEPS.length, skipped: true, seen: blank() };
}

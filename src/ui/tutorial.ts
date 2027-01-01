/** The in-game tutorial card: a compact, skippable lesson that advances as the player uses the real controls. */
import {
  TUTORIAL, TUTORIAL_STEPS, newTutorial, observeTutorial, pauseTutorial, resumeTutorial, skipTutorial,
  tutorialDone, tutorialStep, type TutorialLook, type TutorialProgress, type TutorialSeen, type TutorialStep,
} from '../game/tutorial.ts';

export interface TutorialCardOptions {
  /** Reads a key name as the shell knows it, for the player's own key bindings. */
  key: (action: string) => string;
  /** Whether the device is being driven with touch. */
  touch: () => boolean;
  /** Whether the car accelerates by itself, so the lesson does not ask for the accelerator. */
  auto?: () => boolean;
  /** What this vehicle calls its boost: Nitro or Supercapacitor. */
  boostName: () => string;
  /** Called when a step opens, so the game can set up what that step needs (a full boost meter). */
  onStep?: (step: TutorialStep) => void;
  /** Called once when a lesson ends, whether finished, skipped or left, so the game can bring the traffic back. */
  onEnd?: () => void;
  /** Called when the player skips, to give the controls back to the car. */
  onSkip?: () => void;
}

interface Check { label: string; done: boolean; }
interface CardContent { title: string; body: string; checks: Check[]; targets: string[]; }

const say = (tag: string, text: string, cls = '') => { const e = document.createElement(tag); e.textContent = text; if (cls) e.className = cls; return e; };

export class TutorialCard {
  private host: HTMLElement; private opts: TutorialCardOptions;
  private progress: TutorialProgress = newTutorial();
  private shown = ''; private marks: HTMLElement[] = []; private timer: ReturnType<typeof setTimeout> | null = null;
  /** True while the lesson is being taught; false after it is skipped or finished, including while the last card shows. */
  active = false;

  constructor(opts: TutorialCardOptions) {
    this.opts = opts;
    this.host = document.getElementById('tutorial')!;
    this.host.hidden = true;
  }

  /** The step being taught, or null when finished. */
  get step(): TutorialStep | null { return tutorialStep(this.progress); }
  get state(): TutorialProgress { return this.progress; }

  private content(step: TutorialStep, seen: TutorialSeen): CardContent {
    const touch = this.opts.touch(), k = this.opts.key, auto = this.opts.auto?.() ?? false, tilt = document.documentElement.classList.contains('tilting');
    if (step === 'accelerate') return {
      title: 'Start and accelerate',
      body: auto ? `Auto throttle is on, so the car drives off by itself. Let it reach ${TUTORIAL.moveKmh} km/h.` : touch ? `Hold the gas pedal on the right until you reach ${TUTORIAL.moveKmh} km/h.` : `Hold ${k('gas')} to accelerate. Keep going until you reach ${TUTORIAL.moveKmh} km/h.`,
      checks: [], targets: touch && !auto ? ['#gas'] : ['.dial'],
    };
    if (step === 'steer') return {
      title: 'Steer left and right',
      body: tilt ? 'While moving, turn the phone like a steering wheel to the left, then to the right.' : touch ? 'While moving, drag your left thumb to the left, then to the right.' : `While moving, hold ${k('left')} to steer left and ${k('right')} to steer right.`,
      checks: [{ label: 'Left', done: seen.left }, { label: 'Right', done: seen.right }], targets: touch && !tilt ? ['#steer i'] : ['.dial'],
    };
    if (step === 'brake') return {
      title: 'Brake',
      body: touch ? 'Hold the brake pedal to slow down, until the car is almost stopped.' : `Hold ${k('brake')} to slow down, until the car is almost stopped.`,
      checks: [], targets: touch ? ['#stop'] : ['.dial'],
    };
    if (step === 'boost') {
      const boost = this.opts.boostName();
      return {
        title: 'Boost',
        body: touch ? `Hold the ${boost} button beside the map to boost. Let go to stop.` : `Hold B to boost with your ${boost.toLowerCase()}, and let go to stop. The blue ring round the dial shows its charge.`,
        checks: [], targets: touch ? ['#nitro-touch'] : ['.dial'],
      };
    }
    if (step === 'look') return {
      title: 'Map and on-board unit',
      body: touch ? "Tap the round map to see the whole island. Tap the blue unit's menu for ERP charges and your trip." : `Press ${k('map')} or click the round map to see the whole island. Click the blue unit's menu for ERP charges and your trip.`,
      checks: [{ label: 'Map', done: seen.map }, { label: 'On-board unit', done: seen.obu }], targets: ['#map-open', '#obu'],
    };
    return {
      title: 'Pause when you need a break',
      body: touch ? 'Tap the pause button, then choose Resume. The lesson finishes when you come back.' : 'Press Esc or click the pause button, then choose Resume. The lesson finishes when you come back.',
      checks: [], targets: ['#pause'],
    };
  }

  private mark(targets: string[]) {
    this.clearMarks();
    for (const sel of targets) {
      const e = document.querySelector<HTMLElement>(sel);
      if (!e) continue;
      e.classList.add('tut-point'); this.marks.push(e);
    }
  }
  private clearMarks() { for (const e of this.marks.splice(0)) e.classList.remove('tut-point'); }

  private render() {
    const step = tutorialStep(this.progress);
    if (!step) return;
    const c = this.content(step, this.progress.seen), key = [step, c.title, c.body, ...c.checks.map(q => `${q.label}:${q.done}`), ...c.targets].join('|');
    if (key === this.shown) return;
    const first = this.shown === ''; this.shown = key;
    const card = document.createElement('div'); card.className = 'tut-card';
    const top = document.createElement('div'); top.className = 'tut-top';
    const count = say('small', `Step ${this.progress.step + 1} of ${TUTORIAL_STEPS.length}`, 'tut-count');
    const skip = document.createElement('button'); skip.type = 'button'; skip.className = 'tut-skip'; skip.textContent = 'Skip';
    skip.addEventListener('click', e => { e.stopPropagation(); this.skip(); });
    top.append(count, skip);
    card.append(top, say('h2', c.title), say('p', c.body));
    if (c.checks.length) {
      const list = document.createElement('div'); list.className = 'tut-checks';
      for (const q of c.checks) list.append(say('span', `${q.done ? '✓' : '○'} ${q.label}`, `tut-check${q.done ? ' done' : ''}`));
      card.append(list);
    }
    this.host.replaceChildren(card);
    this.mark(c.targets);
    if (first) this.opts.onStep?.(step);
  }

  private clearTimer() { if (this.timer !== null) { clearTimeout(this.timer); this.timer = null; } }

  start() {
    this.clearTimer(); this.active = true; this.progress = newTutorial(); this.shown = '';
    this.host.hidden = false; document.documentElement.classList.add('tutorial-on');
    this.render();
  }

  observe(look: TutorialLook) {
    if (!this.active) return;
    const next = observeTutorial(this.progress, look);
    if (next === this.progress) return;
    const before = this.progress.step; this.progress = next;
    if (tutorialDone(next)) { this.complete(); return; }
    this.render();
    if (before !== next.step) { const step = this.step; if (step) this.opts.onStep?.(step); }
  }

  /** The pause menu opened. */
  paused() {
    if (!this.active) return;
    this.progress = pauseTutorial(this.progress);
  }

  /** The pause menu closed and play carried on. */
  resumed() {
    if (!this.active) return;
    const next = resumeTutorial(this.progress);
    if (next === this.progress) return;
    this.progress = next;
    if (tutorialDone(next)) this.complete(); else this.render();
  }

  skip() {
    if (!this.active) return;
    this.progress = skipTutorial(this.progress);
    this.stop(); this.opts.onSkip?.();
  }

  /** Ends the lesson without finishing it, as when leaving for the menu, a race or the garage. */
  cancel() {
    this.stop();
  }

  private hide() {
    this.clearMarks(); this.shown = ''; this.host.hidden = true; this.host.replaceChildren();
    document.documentElement.classList.remove('tutorial-on');
  }

  private complete() {
    this.clearMarks(); this.shown = '';
    const card = document.createElement('div'); card.className = 'tut-card tut-done';
    card.append(say('h2', 'Tutorial complete'), say('p', 'Drive safely, and have fun out there.'));
    this.host.replaceChildren(card); this.host.hidden = false;
    this.clearTimer();
    this.timer = setTimeout(() => { this.clearTimer(); this.hide(); }, 2600);
    this.end();
  }

  private stop() { this.clearTimer(); this.hide(); this.end(); }
  private end() { if (!this.active) return; this.active = false; this.opts.onEnd?.(); }
}

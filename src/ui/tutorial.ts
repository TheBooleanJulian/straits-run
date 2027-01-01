/** The tutorial mission's card: what to do next, how far off it is, and Skip. It advances as the player drives. */
import {
  TUTORIAL_STEPS, aimTutorial, newTutorial, observeTutorial, skipTutorial,
  tutorialDone, tutorialStep, type TutorialLook, type TutorialProgress, type TutorialSeen, type TutorialStep, type TutorialTarget,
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
  /** Called with each new target to put on the road, and with null to clear it. */
  onTarget?: (target: TutorialTarget | null) => void;
  /** Called once when a lesson ends, whether finished, skipped or left, so the game can bring the traffic back. */
  onEnd?: () => void;
  /** Called when the player finishes, and when they skip. */
  onDone?: () => void;
  onSkip?: () => void;
}

interface Check { label: string; done: boolean; }
interface CardContent { title: string; body: string; checks: Check[]; targets: string[]; }

const say = (tag: string, text: string, cls = '') => { const e = document.createElement(tag); e.textContent = text; if (cls) e.className = cls; return e; };

export class TutorialCard {
  private host: HTMLElement; private opts: TutorialCardOptions;
  private progress: TutorialProgress = newTutorial();
  private shown = ''; private marks: HTMLElement[] = []; private timer: ReturnType<typeof setTimeout> | null = null; private far: HTMLElement | null = null;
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
    const touch = this.opts.touch(), k = this.opts.key, auto = this.opts.auto?.() ?? false, tilt = touch && document.documentElement.classList.contains('tilting');
    if (step === 'go') return {
      title: 'Set off',
      body: auto ? 'Auto throttle is on, so the car sets off by itself. Drive through the gate.' : touch ? 'Hold the gas pedal on the right and drive through the gate.' : `Hold ${k('gas')} and drive through the gate.`,
      checks: [], targets: touch && !auto ? ['#gas'] : [],
    };
    if (step === 'lanes') return {
      title: seen.left ? 'Now the right lane' : 'Move to the left lane',
      body: tilt ? `Turn the phone like a steering wheel to the ${seen.left ? 'right' : 'left'} and drive through the blue arch.` : touch ? `Slide your left thumb to the ${seen.left ? 'right' : 'left'} and drive through the blue arch.` : `Steer with ${k('left')} and ${k('right')}. Drive through the blue arch.`,
      checks: [{ label: 'Left', done: seen.left }, { label: 'Right', done: seen.right }], targets: touch && !tilt ? ['#steer i'] : [],
    };
    if (step === 'stop') return {
      title: 'Stop in the blue box',
      body: touch ? 'Hold the brake pedal and stop before the gate.' : `Hold ${k('brake')} and stop before the gate.`,
      checks: [], targets: touch ? ['#stop'] : [],
    };
    if (step === 'look') return {
      title: 'Look around while you stand',
      body: touch ? "Tap the round map to see the whole island. Tap the blue unit's menu for ERP charges and your trip." : `Press ${k('map')} or click the round map to see the whole island. Click the blue unit's menu for ERP charges and your trip.`,
      checks: [{ label: 'Map', done: seen.map }, { label: 'On-board unit', done: seen.obu }], targets: ['#map-open', '#obu'],
    };
    const boost = this.opts.boostName();
    return {
      title: 'Boost to the finish',
      body: touch ? `Hold the ${boost} button beside the map on your way to the finish.` : `Hold B on your way to the finish. The blue ring round the dial shows your ${boost.toLowerCase()}.`,
      checks: [{ label: 'Boosted', done: seen.boosted }], targets: touch ? ['#nitro-touch'] : ['.dial'],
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
    this.shown = key;
    const card = document.createElement('div'); card.className = 'tut-card';
    const top = document.createElement('div'); top.className = 'tut-top';
    const count = say('small', `Step ${this.progress.step + 1} of ${TUTORIAL_STEPS.length}`, 'tut-count');
    const skip = document.createElement('button'); skip.type = 'button'; skip.className = 'tut-skip'; skip.textContent = 'Skip';
    skip.addEventListener('click', e => { e.stopPropagation(); this.skip(); });
    this.far = say('span', '', 'tut-far'); this.far.ariaHidden = 'true'; // changes all the time: not for a screen reader
    top.append(count, this.far, skip); this.distance();
    card.append(top, say('h2', c.title), say('p', c.body));
    if (c.checks.length) {
      const list = document.createElement('div'); list.className = 'tut-checks';
      for (const q of c.checks) list.append(say('span', `${q.done ? '✓' : '○'} ${q.label}`, `tut-check${q.done ? ' done' : ''}`));
      card.append(list);
    }
    this.host.replaceChildren(card);
    this.mark(c.targets);
  }

  /** How far off the target is, to the nearest 10 m. */
  private distance() {
    const t = this.progress.target, far = t ? Math.max(0, Math.round((t.at - this.progress.d) / 10) * 10) : 0, text = far ? `${far} m` : '';
    if (this.far && this.far.textContent !== text) this.far.textContent = text;
  }

  /** Takes over new progress and tells the game what changed. */
  private take(next: TutorialProgress) {
    const was = this.progress; this.progress = next;
    if (tutorialDone(next)) { this.complete(); return; }
    this.render(); this.distance();
    if (was.target !== next.target) this.opts.onTarget?.(next.target);
    if (was.step !== next.step) this.opts.onStep?.(this.step!);
  }

  private clearTimer() { if (this.timer !== null) { clearTimeout(this.timer); this.timer = null; } }

  start() {
    this.clearTimer(); this.active = true; this.progress = newTutorial(); this.shown = '';
    this.host.hidden = false; document.documentElement.classList.add('tutorial-on');
    this.render(); this.opts.onTarget?.(this.progress.target); this.opts.onStep?.(this.step!);
  }

  observe(look: TutorialLook) { if (this.active) this.take(observeTutorial(this.progress, look)); }
  /** The car was put somewhere else: the target goes ahead of it again. */
  aim(d: number) { if (this.active) this.take(aimTutorial(this.progress, d)); }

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
    card.append(say('h2', 'Mission complete'), say('p', `The road is yours. ${this.opts.touch() ? 'Pause with the button at the top right.' : 'Esc pauses.'} Drive this again with Tutorial, on the main menu or in the pause menu.`));
    this.host.replaceChildren(card); this.host.hidden = false;
    this.clearTimer();
    this.timer = setTimeout(() => { this.clearTimer(); this.hide(); }, 7000);
    this.end(); this.opts.onDone?.();
  }

  private stop() { this.clearTimer(); this.hide(); this.end(); }
  private end() { if (!this.active) return; this.active = false; this.opts.onTarget?.(null); this.opts.onEnd?.(); }
}

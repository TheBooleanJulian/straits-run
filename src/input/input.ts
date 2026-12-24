import { Tilt, tiltSteer } from './tilt.ts';
import type { Controls } from '../vehicle/car.ts';

/** What a key can do, with the keys it starts with. Players change them in Settings. */
export const KEYS = [
  { id: 'gas', label: 'Accelerate', keys: ['KeyW', 'ArrowUp'] }, { id: 'brake', label: 'Brake and reverse', keys: ['KeyS', 'ArrowDown'] },
  { id: 'left', label: 'Steer left', keys: ['KeyA', 'ArrowLeft'] }, { id: 'right', label: 'Steer right', keys: ['KeyD', 'ArrowRight'] },
  { id: 'hand', label: 'Handbrake', keys: ['Space'] }, { id: 'signal-left', label: 'Left indicator', keys: ['KeyQ'] }, { id: 'signal-right', label: 'Right indicator', keys: ['KeyE'] },
  { id: 'hazard', label: 'Hazard lights', keys: ['KeyX'] }, { id: 'horn', label: 'Horn and high beams', keys: ['KeyH'] }, { id: 'camera', label: 'Change camera', keys: ['KeyC'] }, { id: 'reset', label: 'Back to the road', keys: ['KeyR'] },
  { id: 'photo', label: 'Photo mode', keys: ['KeyP'] }, { id: 'chat', label: 'Chat', keys: ['KeyT', 'Enter'] }, { id: 'who', label: 'Who is online', keys: ['KeyO'] }, { id: 'swap', label: 'Change vehicle, in the garage', keys: ['KeyG'] },
  { id: 'map', label: 'Map', keys: ['KeyM'] }, { id: 'mute', label: 'Sound on or off', keys: ['KeyN'] },
];
export type KeyAction = 'gas' | 'brake' | 'left' | 'right' | 'hand' | 'signal-left' | 'signal-right' | 'hazard' | 'horn' | 'camera' | 'reset' | 'map' | 'mute' | 'photo' | 'chat' | 'who' | 'swap';

export interface Actions { codes(action: KeyAction): string[]; reset(): void; pause(): void; debug(): void; mute(): void; map(): void; camera(): void; signal(side: -1 | 1): void; hazard(): void; photo(): void; chat(): void; who(): void; swap(): void }

/** Keys pressed in here are for the menus, not the car. */
const BUSY = 'dialog[open], #cover, #tbj-shell, #chat-form, #photo';

/** Keyboard, touch and gamepad merged into one set of controls. */
export class Input {
  readonly controls: Controls = { steer: 0, throttle: 0, brake: 0, handbrake: false };
  /** Radians the player has dragged the camera around the car; eases back when released. */
  look = 0;
  sensitivity = 1;
  /** Steering by tilting the phone, once it is switched on. */
  readonly tilt = new Tilt();
  private keys = new Set<string>();
  private touch = { steer: 0, throttle: 0, brake: 0, handbrake: false, horn: false };
  /** The horn (H, the horn button, or the pad's B button): sounds and flashes the high beams while held. */
  horn = false;
  private drag: { id: number; x: number } | null = null;
  private padButtons = 0;
  private actions: Actions;
  /** The same actions for buttons on the screen. */
  get press() { return this.actions; }

  constructor(root: HTMLElement, actions: Actions) {
    this.actions = actions;
    addEventListener('keydown', e => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      // A key held while the menu closes only shows up as repeats, so driving keys accept them.
      if (e.repeat) { if (/^(Arrow|Space)/.test(e.code)) e.preventDefault(); if (!(e.target instanceof HTMLElement && e.target.closest(BUSY))) this.keys.add(e.code); return; }
      if (e.target instanceof HTMLElement && e.target.closest(BUSY)) return; // Escape belongs to the shell
      const is = (a: KeyAction) => actions.codes(a).includes(e.code);
      if (is('reset')) actions.reset();
      if (is('mute')) actions.mute();
      if (is('camera')) actions.camera();
      if (is('signal-left')) actions.signal(-1);
      if (is('signal-right')) actions.signal(1);
      if (is('hazard')) actions.hazard();
      if (is('photo')) actions.photo();
      if (is('who')) actions.who();
      if (is('swap')) actions.swap();
      if (is('chat') && !(e.target instanceof HTMLButtonElement)) { e.preventDefault(); return actions.chat(); }
      if (is('map')) { e.preventDefault(); return actions.map(); }
      if (e.code === 'F3') { e.preventDefault(); actions.debug(); }
      if (/^(Arrow|Space)/.test(e.code)) e.preventDefault();
      this.keys.add(e.code);
    });
    addEventListener('keyup', e => this.keys.delete(e.code));
    addEventListener('blur', () => this.clear());

    const pad = root.querySelector<HTMLElement>('#steer')!, knob = pad.firstElementChild as HTMLElement;
    let finger = -1, startX = 0;
    const move = (e: PointerEvent) => {
      if (e.pointerId !== finger) return;
      const t = Math.max(-1, Math.min(1, ((e.clientX - startX) / 70) * this.sensitivity));
      this.touch.steer = Math.sign(t) * Math.abs(t) ** 1.4; knob.style.translate = `${t * 70}px 0`;
    };
    pad.addEventListener('pointerdown', e => { if (finger >= 0) return; finger = e.pointerId; startX = e.clientX; pad.setPointerCapture(e.pointerId); move(e); });
    pad.addEventListener('pointermove', move);
    const lift = (e: PointerEvent) => { if (e.pointerId === finger) { finger = -1; this.touch.steer = 0; knob.style.translate = '0 0'; } };
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) pad.addEventListener(n, lift);

    const hold = (id: string, set: (on: boolean) => void) => {
      const b = root.querySelector<HTMLElement>(id)!;
      b.addEventListener('pointerdown', e => { b.setPointerCapture(e.pointerId); b.classList.add('held'); set(true); });
      for (const n of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) b.addEventListener(n, () => { b.classList.remove('held'); set(false); });
      b.addEventListener('contextmenu', e => e.preventDefault());
    };
    hold('#gas', on => (this.touch.throttle = on ? 1 : 0));
    hold('#stop', on => (this.touch.brake = on ? 1 : 0));
    hold('#hand', on => (this.touch.handbrake = on));
    hold('#horn', on => (this.touch.horn = on));

    const view = root.querySelector<HTMLElement>('canvas')!;
    view.addEventListener('pointerdown', e => { this.drag = { id: e.pointerId, x: e.clientX }; view.setPointerCapture(e.pointerId); });
    view.addEventListener('pointermove', e => { if (this.drag?.id === e.pointerId) { this.look -= (e.clientX - this.drag.x) * 0.006; this.drag.x = e.clientX; } });
    for (const n of ['pointerup', 'pointercancel'] as const) view.addEventListener(n, () => (this.drag = null));
  }

  clear() { this.keys.clear(); Object.assign(this.touch, { steer: 0, throttle: 0, brake: 0, handbrake: false, horn: false }); this.drag = null; }

  update(dt: number) {
    const k = this.keys, c = this.controls, on = (a: KeyAction) => (this.actions.codes(a).some(x => k.has(x)) ? 1 : 0);
    let steer = on('right') - on('left') + this.touch.steer + (this.tilt.angle === null ? 0 : tiltSteer(this.tilt.angle, this.sensitivity));
    let gas = Math.max(on('gas'), this.touch.throttle), brake = Math.max(on('brake'), this.touch.brake), hand = !!on('hand') || this.touch.handbrake; let horn = !!on('horn') || this.touch.horn;
    const pad = navigator.getGamepads?.().find(g => g?.connected && g.mapping === 'standard');
    if (pad) {
      const x = pad.axes[0]; if (Math.abs(x) > 0.12) steer += Math.sign(x) * ((Math.abs(x) - 0.12) / 0.88) ** 1.5;
      gas = Math.max(gas, pad.buttons[7].value); brake = Math.max(brake, pad.buttons[6].value); hand ||= pad.buttons[0].pressed; horn ||= !!pad.buttons[1]?.pressed;
      const now = (pad.buttons[3].pressed ? 1 : 0) | (pad.buttons[9].pressed ? 2 : 0) | (pad.buttons[8].pressed ? 4 : 0) | (pad.buttons[4].pressed ? 8 : 0) | (pad.buttons[5].pressed ? 16 : 0) | (pad.buttons[13]?.pressed ? 32 : 0), fresh = now & ~this.padButtons; this.padButtons = now;
      if (fresh & 1) this.actions.reset(); if (fresh & 2) this.actions.pause(); if (fresh & 4) this.actions.camera(); if (fresh & 8) this.actions.signal(-1); if (fresh & 16) this.actions.signal(1); if (fresh & 32) this.actions.hazard();
    }
    c.steer = Math.max(-1, Math.min(1, steer)); c.throttle = gas; c.brake = brake; c.handbrake = hand; this.horn = horn;
    if (!this.drag) this.look *= Math.exp(-dt * 2.5);
  }
}

import type { Cue } from '../game/forks.ts';
import { Dial } from './hud-dial.ts';

/** The driving display: one dial for the revs, or a motor's power, with the speed and the gear in the middle, and the card with the road. */
const $ = <T extends Element = HTMLElement>(id: string) => document.getElementById(id) as unknown as T;

export class Hud {
  private tach = new Dial($<SVGSVGElement>('tach')); private shown = '';
  /** Fits the dial to a vehicle: its redline (rpm), or what motor it has. */
  fit(redline: number, motor?: 'electric' | 'hybrid') { this.motor = motor; $('rev-unit').textContent = motor ? '% power' : 'x1000 rpm'; if (motor) return this.tach.power(); const last = Math.ceil(redline / 1000 + 0.5); this.tach.scale(last * 1000, 1000, redline * 0.93, 1000); }
  private motor: 'electric' | 'hybrid' | undefined;
  update(speed: number, gear: number, rpm: number, redline: number, charge = 0) {
    $('speed').textContent = String(Math.round(speed * 3.6)); $('gear').textContent = gear < 0 ? 'R' : !gear ? 'N' : this.motor ? 'D' : String(gear); if (this.motor) this.tach.setPower(charge); else this.tach.set(rpm, rpm > redline * 0.93);
  }
  road(code: string, name: string, heading: string, next: string) {
    const key = [code, name, heading, next].join('|'); if (key === this.shown) return; this.shown = key;
    $('code').textContent = code; $('code').hidden = !code; $('road').textContent = name; $('heading').textContent = heading; $('next').textContent = next; $('next').hidden = !next;
  }
  private told = '';
  /** Directions in the card at the top left during a race: an arrow, how far, and what to do. Null: back to the usual screen. */
  guide(c: Cue | null) {
    const far = c ? (c.left > 950 ? `${(c.left / 1000).toFixed(1)} km` : `${Math.max(0, Math.round(c.left / 10) * 10)} m`) : '', key = c ? [c.turn, c.title, c.text, far, c.soon].join('|') : ''; if (key === this.told) return; this.told = key; const e = $('nav-turn'); e.hidden = !c; if (!c) return;
    $('turn-arrow').setAttribute('d', c.turn ? 'M13 45V25q0-8 8-8h9V7l13 14-13 14V25h-7q-2 0-2 2v18z' : 'M24 3 38 19h-9v26H19V19h-9z'); $('turn-arrow').setAttribute('transform', c.turn < 0 ? 'matrix(-1 0 0 1 48 0)' : ''); $('turn-left').textContent = far; $('turn-title').textContent = c.title; $('turn-text').textContent = c.text; e.classList.toggle('soon', c.soon);
  }
  private erpUntil = 0;
  /** The OBU's notice after passing under an ERP gantry: the amount in large type, and a line on where it was. */
  erp(amount: string, note: string, now: number) { $('erp-amount').textContent = amount; $('erp-note').textContent = note; $('erp').hidden = false; this.erpUntil = now + 4500; }
  tick(now: number) { if (this.erpUntil && now > this.erpUntil) { $('erp').hidden = true; this.erpUntil = 0; } }
  signals(left: boolean, right: boolean) { $('sig-left').classList.toggle('on', left); $('sig-right').classList.toggle('on', right); }
}

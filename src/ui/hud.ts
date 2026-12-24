import type { Cue } from '../game/forks.ts';
import { Dial, speedScale } from './hud-dial.ts';

/** The driving display: speed and revs on two dials at the bottom left, over the damage plate and the warning lamps. */
const $ = <T extends Element = HTMLElement>(id: string) => document.getElementById(id) as unknown as T;

export class Hud {
  private speedo = new Dial($<SVGSVGElement>('speedo')); private tach = new Dial($<SVGSVGElement>('tach')); private shown = '';
  /** Fits the dials to a vehicle: its top speed (m/s) and its redline (rpm). */
  fit(top: number, redline: number, motor?: 'electric' | 'hybrid') { this.motor = motor; $('rev-unit').textContent = motor ? '% power' : 'x1000 rpm'; if (motor) { this.speedo.scale(...speedScale(top)); return this.tach.power(); } this.speedo.scale(...speedScale(top)); const last = Math.ceil(redline / 1000 + 0.5); this.tach.scale(last * 1000, 1000, redline * 0.93, 1000); }
  private motor: 'electric' | 'hybrid' | undefined;
  update(speed: number, gear: number, rpm: number, redline: number, charge = 0) {
    $('speed').textContent = String(Math.round(speed * 3.6)); $('gear').textContent = gear < 0 ? 'R' : this.motor ? 'D' : String(gear); this.speedo.set(speed * 3.6); if (this.motor) this.tach.setPower(charge); else this.tach.set(rpm, rpm > redline * 0.93);
  }
  road(code: string, name: string, heading: string, next: string) {
    const key = [code, name, heading, next].join('|'); if (key === this.shown) return; this.shown = key;
    $('code').textContent = code; $('code').hidden = !code; $('road').textContent = name; $('heading').textContent = heading; $('next').textContent = next; $('next').hidden = !next;
  }
  private told = '';
  /** Directions on the OBU during a race: an arrow, how far, and what to do. Null: back to the usual screen. */
  guide(c: Cue | null) {
    const far = c ? (c.left > 950 ? `${(c.left / 1000).toFixed(1)} km` : `${Math.max(0, Math.round(c.left / 10) * 10)} m`) : '', key = c ? [c.turn, c.title, c.text, far, c.soon].join('|') : ''; if (key === this.told) return; this.told = key; const e = $('obu-turn'); e.hidden = !c; if (!c) return;
    $('turn-arrow').setAttribute('d', c.turn ? 'M13 45V25q0-8 8-8h9V7l13 14-13 14V25h-7q-2 0-2 2v18z' : 'M24 3 38 19h-9v26H19V19h-9z'); $('turn-arrow').setAttribute('transform', c.turn < 0 ? 'matrix(-1 0 0 1 48 0)' : ''); $('turn-left').textContent = far; $('turn-title').textContent = c.title; $('turn-text').textContent = c.text; e.classList.toggle('soon', c.soon);
  }
  private erpUntil = 0;
  /** The OBU's notice after passing under an ERP gantry: the amount in large type, and a line on where it was. */
  erp(amount: string, note: string, now: number) { $('erp-amount').textContent = amount; $('erp-note').textContent = note; $('erp').hidden = false; this.erpUntil = now + 4500; }
  /** The OBU's top bar: the card's balance and the clock. */
  obu(balance: string, time: string) { const key = balance + time; if (key === this.bar) return; this.bar = key; $('obu-bal').textContent = balance; $('obu-time').textContent = time; }
  private bar = '';
  tick(now: number) { if (this.erpUntil && now > this.erpUntil) { $('erp').hidden = true; this.erpUntil = 0; } }
  /** The damage plate: a car seen from above, each corner redder the worse it is. */
  damage(zones: readonly number[]) {
    $('damage').classList.toggle('hurt', Math.max(...zones) >= 0.03);
    zones.forEach((z, k) => { const c = document.getElementById(`dmg-${k}`); if (c) c.style.fillOpacity = String(0.15 + 0.85 * z); });
    $('dmg-text').textContent = `${Math.round((zones.reduce((a, b) => a + b, 0) / 4) * 100)}%`;
  }
  signals(left: boolean, right: boolean) { $('sig-left').classList.toggle('on', left); $('sig-right').classList.toggle('on', right); }
}

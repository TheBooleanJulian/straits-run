import { MAKES, OWN, rideOf, RIDES, type Ride } from '../vehicle/garage.ts';
import { UPGRADES } from '../game/upgrades.ts';
import { bottles, bottlesText } from '../game/bottles.ts';
import { FINISHES, type Coat } from '../../shared/online.ts';
import { RATINGS, ratings, topSpeed } from '@thebooleanjulian/world/vehicle/ratings.ts';
import type { VehicleSpec } from '@thebooleanjulian/world/vehicle/spec.ts';
import { badge } from './badges.ts';
/** What the garage's switches have turned on. */
export interface Lights { left: boolean; right: boolean; hazard: boolean; brake: boolean; high: boolean }
const ONE: Record<Ride['group'], string> = { saloon: 'Saloon', suv: 'SUV', mpv: 'MPV', van: 'Van or pickup', lorry: 'Lorry', bus: 'Bus', moto: 'Motorcycle', cycle: 'Bicycle', pmd: 'Mobility device', sport: 'Sports car', race: 'Race car', taxi: 'Taxi' };
/** Ready-made paints. -1 is the vehicle's usual one. */
const PAINTS: [string, number][] = [['Usual', -1], ['White', 0xf4f4f0], ['Silver', 0xaeb4ba], ['Grey', 0x4a4f57], ['Black', 0x0c0d10], ['Red', 0xb3141c], ['Orange', 0xe0601a], ['Yellow', 0xe8c11c], ['Green', 0x1d6b3a], ['Teal', 0x128c8c], ['Blue', 0x1b4fb0], ['Purple', 0x5a2f94], ['Pink', 0xe05a9c]];
/** The steps, in order, and what each asks for. */
const STEPS = ['make', 'model', 'colour', 'upgrades'] as const, ASKS = { make: 'Select make', model: 'Select model', colour: 'Choose colour', upgrades: 'Upgrades' } as const;
type Step = typeof STEPS[number];
const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

/** The garage screen, a step at a time: the make, then the model and what drives it, then its colour, then upgrades. The vehicle stands on the turntable throughout, named at the bottom with switches for its lights, and can be driven from any step. */
export class GarageScreen {
  readonly lights: Lights = { left: false, right: false, hazard: false, brake: false, high: false }; at: Ride = RIDES[0]; step: Step = 'make';
  /** How far the player has turned the view round the vehicle (radians) and moved in or out. */
  turn = 0; zoom = 1; /** True while a finger or the mouse holds the view. */ held = false; /** True while the engine is being revved. */ revving = false;
  private show: (r: Ride) => VehicleSpec; private coat: Coat = { colour: -1, finish: 0 }; private coatOf: (r: Ride) => Coat; private leave: () => void;
  constructor(on: { show(r: Ride): VehicleSpec; drive(r: Ride): void; close(): void; horn(down: boolean): void; rev(): void; coat(r: Ride): Coat; paint(r: Ride, c: Coat): void }) {
    this.coatOf = on.coat; this.leave = on.close; const paint = (c: Partial<Coat>) => { Object.assign(this.coat, c); on.paint(this.at, { ...this.coat }); this.shade(); }; $<HTMLSelectElement>('paint-finish').append(...FINISHES.map((f, k) => new Option(f, String(k)))); $('paint-finish').onchange = () => paint({ finish: Number($<HTMLSelectElement>('paint-finish').value) }); $('paint-any').oninput = () => paint({ colour: parseInt($<HTMLInputElement>('paint-any').value.slice(1), 16) });
    $('paint-colours').append(...PAINTS.map(([name, hex]) => { const b = document.createElement('button'); b.title = name; b.setAttribute('aria-label', name); b.dataset.colour = String(hex); if (hex >= 0) b.style.setProperty('--swatch', `#${hex.toString(16).padStart(6, '0')}`); else b.textContent = 'Usual'; b.onclick = () => paint({ colour: hex }); return b; }));
    $('garage-bars').append(...RATINGS.flatMap(n => { const t = document.createElement('dt'), d = document.createElement('dd'); t.textContent = n; d.append(document.createElement('i'), document.createElement('span')); return [t, d]; }));
    this.show = on.show;
    $('garage-makes').append(...MAKES.map(m => { const b = document.createElement('button'), n = document.createElement('span'), c = document.createElement('small'), count = new Set(m.rides.map(r => r.model)).size; b.dataset.make = m.name; n.textContent = m.name; c.textContent = `${count} model${count > 1 ? 's' : ''}`; b.append(badge(m.name), n, c); b.onclick = () => { if (this.at.make !== m.name) this.pick(m.rides[0]); this.go('model'); }; return b; }));
    $('garage-upgrades').append(...UPGRADES.map(u => { const d = document.createElement('div'), n = document.createElement('strong'), a = document.createElement('p'), c = document.createElement('small'); n.textContent = u.name; a.textContent = u.about; c.textContent = `${u.max} levels: ${u.prices.map(p => p.toLocaleString('en-SG')).join(', ')} bottles`; d.append(n, a, c); return d; }));
    for (const s of STEPS) $(`step-${s}`).onclick = () => this.go(s);
    for (const [id, key] of [['g-left', 'left'], ['g-right', 'right'], ['g-hazard', 'hazard'], ['g-brake', 'brake'], ['g-high', 'high']] as const) $(id).onclick = () => { const was = this.lights[key]; if (key === 'left' || key === 'right' || key === 'hazard') this.lights.left = this.lights.right = this.lights.hazard = false; this.lights[key] = !was; this.sync(); };
    // The arrows go through makes while a make is being chosen, and through that make's vehicles after that.
    const next = (d: number) => { if (this.step === 'make') { const k = MAKES.findIndex(m => m.name === this.at.make); return this.pick(MAKES[(k + d + MAKES.length) % MAKES.length].rides[0]); } const l = this.mine; this.pick(l[(l.indexOf(this.at) + d + l.length) % l.length]); };
    $('garage-prev').onclick = () => next(-1); $('garage-next').onclick = () => next(1); $('garage-drive').onclick = () => on.drive(this.at); $('garage-close').onclick = () => this.back(); $('garage-on').onclick = () => this.go(STEPS[STEPS.indexOf(this.step) + 1] ?? 'make');
    /** A button that works for as long as it is held, by finger, mouse or key. */
    const hold = (b: HTMLElement, set: (on: boolean) => void) => { b.onpointerdown = () => set(true); for (const e of ['pointerup', 'pointerleave', 'pointercancel', 'blur'] as const) b.addEventListener(e, () => set(false)); b.onkeydown = e => { if (e.code === 'Space' || e.code === 'Enter') set(true); }; b.onkeyup = () => set(false); };
    hold($('g-horn'), on.horn); hold($('g-rev'), down => { if (down) on.rev(); this.revving = down; });
    $('garage').addEventListener('keydown', e => { if (e.code === 'Escape') { e.preventDefault(); e.stopPropagation(); this.back(); } if ((e.code === 'ArrowLeft' || e.code === 'ArrowRight') && !(e.target instanceof HTMLSelectElement || e.target instanceof HTMLInputElement)) { e.preventDefault(); next(e.code === 'ArrowLeft' ? -1 : 1); } });
    const view = $('garage-view'); let id = -1, x = 0; view.onpointerdown = e => { id = e.pointerId; x = e.clientX; this.held = true; view.setPointerCapture(id); }; view.onpointermove = e => { if (e.pointerId === id) { this.turn -= (e.clientX - x) * 0.008; x = e.clientX; } }; view.onpointerup = view.onpointercancel = () => { id = -1; this.held = false; };
    view.addEventListener('wheel', e => { e.preventDefault(); this.zoom = Math.max(0.65, Math.min(1.5, this.zoom * Math.exp(e.deltaY * 0.0008))); }, { passive: false });
  }
  /** Every vehicle of the make on the turntable, model by model. */
  private get mine() { const l = MAKES.find(m => m.name === this.at.make)!.rides, models = [...new Set(l.map(r => r.model))]; return models.flatMap(m => l.filter(r => r.model === m)); }
  private sync() { for (const [id, key] of [['g-left', 'left'], ['g-right', 'right'], ['g-hazard', 'hazard'], ['g-brake', 'brake'], ['g-high', 'high']] as const) $(id).setAttribute('aria-pressed', String(this.lights[key])); }
  private shade() { for (const b of $('paint-colours').querySelectorAll<HTMLElement>('button')) b.setAttribute('aria-pressed', String(Number(b.dataset.colour) === this.coat.colour)); $<HTMLSelectElement>('paint-finish').value = String(this.coat.finish); if (this.coat.colour >= 0) $<HTMLInputElement>('paint-any').value = `#${this.coat.colour.toString(16).padStart(6, '0')}`; }
  /** Back a step, or out of the garage from the first. */
  private back() { const k = STEPS.indexOf(this.step); if (k) this.go(STEPS[k - 1]); else this.leave(); }
  private go(s: Step) {
    this.step = s; const k = STEPS.indexOf(s); $('garage').dataset.step = s; if (s === 'upgrades') $('garage-bottles').textContent = bottlesText(bottles()); $('garage-title').textContent = s === 'model' ? `${this.at.make}: select model` : ASKS[s]; for (const o of STEPS) { $(`pane-${o}`).hidden = o !== s; $(`step-${o}`).setAttribute('aria-current', o === s ? 'step' : 'false'); }
    $('garage-close').textContent = k ? 'Back' : 'Leave garage'; $('garage-on').hidden = k === STEPS.length - 1; $('garage-on').textContent = `Next: ${STEPS[k + 1] ?? ''}`; this.list(); this.mark();
  }
  private listed = '';
  /** The models of the make, each with a button for every way it is driven. */
  private list() {
    if (this.listed === this.at.make) return; this.listed = this.at.make; const l = this.mine, out: HTMLElement[] = [];
    for (const model of new Set(l.map(r => r.model))) { const h = document.createElement('h3'), row = document.createElement('div'), of = l.filter(r => r.model === model); h.textContent = model; row.className = 'trims'; row.append(...of.map(r => { const b = document.createElement('button'); b.dataset.id = r.id; b.dataset.power = r.power; b.textContent = r.trim || ONE[r.group]; b.setAttribute('aria-label', r.name); b.onclick = () => this.pick(r); return b; })); out.push(h, row); }
    $('garage-list').replaceChildren(...out); $('garage-list').scrollTop = 0;
  }
  private mark() { for (const b of document.querySelectorAll<HTMLElement>('#garage-makes button, #garage-list button')) { const on = b.dataset.make ? b.dataset.make === this.at.make : b.dataset.id === this.at.id; b.setAttribute('aria-pressed', String(on)); if (on && b.offsetParent) b.scrollIntoView({ block: 'nearest' }); } }
  pick(r: Ride) {
    this.at = r; this.revving = false; this.coat = { ...this.coatOf(r) }; this.shade(); const s = this.show(r); { const q = ratings(s); $('garage-bars').querySelectorAll('dd').forEach((d, k) => { const v = q[RATINGS[k]]; (d.firstElementChild as HTMLElement).style.setProperty('--v', String(v / 10)); d.lastElementChild!.textContent = `${v}/10`; }); } $('garage-name').textContent = r.name; $('g-rev').hidden = r.power === 'none'; $('g-rev').textContent = r.power === 'ev' ? 'Spin motor' : 'Rev'; if (this.step === 'model') $('garage-title').textContent = `${r.make}: select model`; this.list(); this.mark();
    const top = topSpeed(s), kw = r.variant?.kw ?? (r.id === OWN ? 106 : 0); $('garage-facts').textContent = [ONE[r.group], { petrol: 'petrol', hybrid: 'hybrid', ev: 'electric', diesel: 'diesel', none: 'no engine' }[r.power], ...(kw ? [`${Math.round(kw)} kW`] : []), `${s.body.length.toFixed(1)} m long`, `${s.mass.toLocaleString('en-SG')} kg`, `up to about ${Math.round((top * 3.6) / 5) * 5} km/h`].join(' \u00b7 ');
  }
  /** Opens at the first step, with the vehicle the player has now on the turntable. */
  open(r: Ride) { Object.assign(this.lights, { left: false, right: false, hazard: false, brake: false, high: false }); this.sync(); this.turn = 0; this.zoom = 1; $('garage').hidden = false; this.pick(rideOf(r.id)); this.go('make'); $('garage-drive').focus(); }
  close() { this.revving = false; $('garage').hidden = true; }
  get isOpen() { return !$('garage').hidden; }
}

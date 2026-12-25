import { KIND_NAMES, RIDES, type Ride } from '../vehicle/garage.ts';
import { FINISHES, type Coat } from '../../shared/online.ts';
import { RATINGS, ratings, topSpeed } from '@thebooleanjulian/world/vehicle/ratings.ts';
import type { VehicleSpec } from '@thebooleanjulian/world/vehicle/spec.ts';
/** What the garage's switches have turned on. */
export interface Lights { left: boolean; right: boolean; hazard: boolean; brake: boolean; high: boolean }
const ONE: Record<Ride['group'], string> = { saloon: 'Saloon', suv: 'SUV', mpv: 'MPV', van: 'Van or pickup', lorry: 'Lorry', bus: 'Bus', moto: 'Motorcycle', cycle: 'Bicycle', pmd: 'Mobility device', sport: 'Sports car', race: 'Race car', taxi: 'Taxi' };
/** Ready-made paints. -1 is the vehicle's usual one. */
const PAINTS: [string, number][] = [['Usual', -1], ['White', 0xf4f4f0], ['Silver', 0xaeb4ba], ['Grey', 0x4a4f57], ['Black', 0x0c0d10], ['Red', 0xb3141c], ['Orange', 0xe0601a], ['Yellow', 0xe8c11c], ['Green', 0x1d6b3a], ['Teal', 0x128c8c], ['Blue', 0x1b4fb0], ['Purple', 0x5a2f94], ['Pink', 0xe05a9c]];
const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

/** The garage screen: every vehicle by group on the left, the one on the turntable named at the bottom with switches for its lights, and buttons to drive it or go back. */
export class GarageScreen {
  readonly lights: Lights = { left: false, right: false, hazard: false, brake: false, high: false }; at: Ride = RIDES[0];
  /** How far the player has turned the view round the vehicle (radians) and moved in or out. */
  turn = 0; zoom = 1; /** True while a finger or the mouse holds the view. */ held = false;
  private show: (r: Ride) => VehicleSpec; private coat: Coat = { colour: -1, finish: 0 }; private coatOf: (r: Ride) => Coat;
  constructor(on: { show(r: Ride): VehicleSpec; drive(r: Ride): void; close(): void; horn(down: boolean): void; coat(r: Ride): Coat; paint(r: Ride, c: Coat): void }) {
    this.coatOf = on.coat; const paint = (c: Partial<Coat>) => { Object.assign(this.coat, c); on.paint(this.at, { ...this.coat }); this.shade(); }; $<HTMLSelectElement>('paint-finish').append(...FINISHES.map((f, k) => new Option(f, String(k)))); $('paint-finish').onchange = () => paint({ finish: Number($<HTMLSelectElement>('paint-finish').value) }); $('paint-any').oninput = () => paint({ colour: parseInt($<HTMLInputElement>('paint-any').value.slice(1), 16) });
    $('paint-colours').append(...PAINTS.map(([name, hex]) => { const b = document.createElement('button'); b.title = name; b.setAttribute('aria-label', name); b.dataset.colour = String(hex); if (hex >= 0) b.style.setProperty('--swatch', `#${hex.toString(16).padStart(6, '0')}`); else b.textContent = 'Usual'; b.onclick = () => paint({ colour: hex }); return b; }));
    $('garage-bars').append(...RATINGS.flatMap(n => { const t = document.createElement('dt'), d = document.createElement('dd'); t.textContent = n; d.append(document.createElement('i'), document.createElement('span')); return [t, d]; }));
    this.show = on.show; const list = $('garage-list');
    for (const group of [...new Set(RIDES.map(r => r.group))]) { const h = document.createElement('h3'); h.textContent = KIND_NAMES[group]; list.append(h); for (const r of RIDES.filter(q => q.group === group)) { const b = document.createElement('button'); b.textContent = r.name; b.dataset.id = r.id; b.onclick = () => this.pick(r); list.append(b); } }
    for (const [id, key] of [['g-left', 'left'], ['g-right', 'right'], ['g-hazard', 'hazard'], ['g-brake', 'brake'], ['g-high', 'high']] as const) $(id).onclick = () => { const was = this.lights[key]; if (key === 'left' || key === 'right' || key === 'hazard') this.lights.left = this.lights.right = this.lights.hazard = false; this.lights[key] = !was; this.sync(); };
    const order = [...list.querySelectorAll<HTMLElement>('button')].map(b => RIDES.find(r => r.id === b.dataset.id)!), step = (d: number) => this.pick(order[(order.indexOf(this.at) + d + order.length) % order.length]);
    $('garage-prev').onclick = () => step(-1); $('garage-next').onclick = () => step(1); $('garage-drive').onclick = () => on.drive(this.at); $('garage-close').onclick = () => on.close();
    const horn = $('g-horn'); horn.onpointerdown = () => on.horn(true); for (const e of ['pointerup', 'pointerleave', 'pointercancel'] as const) horn.addEventListener(e, () => on.horn(false));
    horn.onkeydown = e => { if (e.code === 'Space' || e.code === 'Enter') on.horn(true); }; horn.onkeyup = () => on.horn(false); horn.onblur = () => on.horn(false);
    $('garage').addEventListener('keydown', e => { if (e.code === 'Escape') { e.preventDefault(); e.stopPropagation(); on.close(); } if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') { e.preventDefault(); step(e.code === 'ArrowLeft' ? -1 : 1); } });
    const view = $('garage-view'); let id = -1, x = 0; view.onpointerdown = e => { id = e.pointerId; x = e.clientX; this.held = true; view.setPointerCapture(id); }; view.onpointermove = e => { if (e.pointerId === id) { this.turn -= (e.clientX - x) * 0.008; x = e.clientX; } }; view.onpointerup = view.onpointercancel = () => { id = -1; this.held = false; };
    view.addEventListener('wheel', e => { e.preventDefault(); this.zoom = Math.max(0.65, Math.min(1.5, this.zoom * Math.exp(e.deltaY * 0.0008))); }, { passive: false });
  }
  private sync() { for (const [id, key] of [['g-left', 'left'], ['g-right', 'right'], ['g-hazard', 'hazard'], ['g-brake', 'brake'], ['g-high', 'high']] as const) $(id).setAttribute('aria-pressed', String(this.lights[key])); }
  private shade() { for (const b of $('paint-colours').querySelectorAll<HTMLElement>('button')) b.setAttribute('aria-pressed', String(Number(b.dataset.colour) === this.coat.colour)); $<HTMLSelectElement>('paint-finish').value = String(this.coat.finish); if (this.coat.colour >= 0) $<HTMLInputElement>('paint-any').value = `#${this.coat.colour.toString(16).padStart(6, '0')}`; }
  pick(r: Ride) {
    this.at = r; this.coat = { ...this.coatOf(r) }; this.shade(); const s = this.show(r); { const q = ratings(s); $('garage-bars').querySelectorAll('dd').forEach((d, k) => { const v = q[RATINGS[k]]; (d.firstElementChild as HTMLElement).style.setProperty('--v', String(v / 10)); d.lastElementChild!.textContent = `${v}/10`; }); } $('garage-name').textContent = r.name; for (const b of $('garage-list').querySelectorAll<HTMLElement>('button')) { const on = b.dataset.id === r.id; b.setAttribute('aria-pressed', String(on)); if (on) b.scrollIntoView({ block: 'nearest' }); }
    const top = topSpeed(s), kind = r.design?.power ?? 'petrol'; $('garage-facts').textContent = [ONE[r.group], { petrol: 'petrol', hybrid: 'hybrid', ev: 'electric', diesel: 'diesel', none: 'no engine' }[kind], `${s.body.length.toFixed(1)} m long`, `${s.mass.toLocaleString('en-SG')} kg`, `up to about ${Math.round((top * 3.6) / 5) * 5} km/h`].join(' · ');
  }
  open(r: Ride) { Object.assign(this.lights, { left: false, right: false, hazard: false, brake: false, high: false }); this.sync(); this.turn = 0; this.zoom = 1; $('garage').hidden = false; this.pick(r); $('garage-drive').focus(); }
  close() { $('garage').hidden = true; }
  get isOpen() { return !$('garage').hidden; }
}

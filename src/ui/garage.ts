import { classOf, MAKES, rideOf, RIDES, type Ride } from '../vehicle/garage.ts';
import { figures, frameFor, gridStep, modelsOf, nextModel, placeOf, slugOf, type Free } from '../vehicle/selector.ts';
import { UPGRADES } from '../game/upgrades.ts';
import { bottles, bottlesText } from '../game/bottles.ts';
import { CLASSES, FINISHES, type Coat } from '../../shared/online.ts';
import { painted } from '@thebooleanjulian/world/vehicle/shell.ts';
import { RATINGS } from '@thebooleanjulian/world/vehicle/ratings.ts';
import type { VehicleSpec } from '@thebooleanjulian/world/vehicle/spec.ts';
/** What the garage's switches have turned on. */
export interface Lights { left: boolean; right: boolean; hazard: boolean; brake: boolean; high: boolean }
const ONE: Record<Ride['group'], string> = { saloon: 'Saloon', suv: 'SUV', mpv: 'MPV', van: 'Van or pickup', lorry: 'Lorry', bus: 'Bus', moto: 'Motorcycle', cycle: 'Bicycle', pmd: 'Mobility device', sport: 'Sports car', race: 'Race car', taxi: 'Taxi' };
const POWERS: Record<Ride['power'], string> = { petrol: 'petrol', hybrid: 'hybrid', ev: 'electric', diesel: 'diesel', none: 'no engine' };
/** Ready-made paints. -1 is the vehicle's usual one. */
const PAINTS: [string, number][] = [['Usual', -1], ['White', 0xf4f4f0], ['Silver', 0xaeb4ba], ['Grey', 0x4a4f57], ['Black', 0x0c0d10], ['Red', 0xb3141c], ['Orange', 0xe0601a], ['Yellow', 0xe8c11c], ['Green', 0x1d6b3a], ['Teal', 0x128c8c], ['Blue', 0x1b4fb0], ['Purple', 0x5a2f94], ['Pink', 0xe05a9c]];
/** What can be opened beside the vehicle, and what each is called. */
const PANELS = { colour: 'Colour', lights: 'Lights and sound', upgrades: 'Upgrades' } as const;
type Panel = keyof typeof PANELS;
const SWITCHES = [['g-left', 'left'], ['g-right', 'right'], ['g-hazard', 'hazard'], ['g-brake', 'brake'], ['g-high', 'high']] as const;
const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const make = <K extends keyof HTMLElementTagNameMap>(tag: K, text = '', className = '') => { const e = document.createElement(tag); if (text) e.textContent = text; if (className) e.className = className; return e; };
const hex = (n: number) => `#${n.toString(16).padStart(6, '0')}`;

/** A maker's emblem, drawn for this game: it hints at the real mark without copying it, and is only shown in menus, never on a vehicle. A maker with no picture gets its name in its place, or nothing where the name stands beside it already. */
function emblem(name: string, spell: boolean): HTMLElement {
  const box = make('span', '', 'emblem'), i = make('img'); box.setAttribute('aria-hidden', 'true'); i.alt = ''; i.draggable = false; i.onerror = () => { i.remove(); box.classList.add('none'); if (spell) box.textContent = name; }; i.src = `/emblems/${slugOf(name)}.svg`; box.append(i); return box;
}

/** The garage screen: a grid of makers, then one of the maker's vehicles large on the turntable, with its figures, arrows to the maker's other models, and panels for its colour, lights and upgrades. */
export class GarageScreen {
  readonly lights: Lights = { left: false, right: false, hazard: false, brake: false, high: false }; at: Ride = RIDES[0];
  /** The makers, or a vehicle; and what is open beside the vehicle. */
  step: 'make' | 'model' = 'make'; panel: Panel | null = null;
  /** How far the player has turned the view round the vehicle (radians) and moved in or out. */
  turn = 0; zoom = 1; /** True while a finger or the mouse holds the view. */ held = false; /** True while the engine is being revved. */ revving = false;
  private free: Free = { left: 0, right: 1, top: 0, bottom: 1 }; private coat: Coat = { colour: -1, finish: 0 };
  private on: { show(r: Ride): VehicleSpec; drive(r: Ride): void; close(): void; horn(down: boolean): void; rev(): void; coat(r: Ride): Coat; paint(r: Ride, c: Coat): void };

  constructor(on: GarageScreen['on']) {
    this.on = on;
    const paint = (c: Partial<Coat>) => { Object.assign(this.coat, c); on.paint(this.at, { ...this.coat }); this.shade(); }, finish = $<HTMLSelectElement>('paint-finish'), any = $<HTMLInputElement>('paint-any');
    finish.append(...FINISHES.map((f, k) => new Option(f, String(k)))); finish.onchange = () => paint({ finish: Number(finish.value) }); any.oninput = () => paint({ colour: parseInt(any.value.slice(1), 16) });
    $('paint-colours').append(...PAINTS.map(([name, colour]) => { const b = make('button', colour < 0 ? name : ''); b.title = name; b.setAttribute('aria-label', name); b.dataset.colour = String(colour); if (colour >= 0) b.style.setProperty('--swatch', hex(colour)); b.onclick = () => paint({ colour }); return b; }));
    $('garage-bars').append(...RATINGS.map(n => { const d = make('div'), v = make('dd'); v.append(make('span'), make('i')); d.append(make('dt', n), v); return d; }));
    $('garage-upgrades').append(...UPGRADES.map(u => { const d = make('div'); d.append(make('strong', u.name), make('p', u.about), make('small', `${u.max} levels: ${u.prices.map(p => p.toLocaleString('en-SG')).join(', ')} bottles`)); return d; }));
    this.makers();
    for (const p of Object.keys(PANELS) as Panel[]) $(`open-${p}`).onclick = () => this.go('model', this.panel === p ? null : p);
    for (const [id, key] of SWITCHES) $(id).onclick = () => { const was = this.lights[key]; if (key === 'left' || key === 'right' || key === 'hazard') this.lights.left = this.lights.right = this.lights.hazard = false; this.lights[key] = !was; this.sync(); };
    $('garage-prev').onclick = () => this.pick(nextModel(this.at, -1)); $('garage-next').onclick = () => this.pick(nextModel(this.at, 1)); $('garage-drive').onclick = () => on.drive(this.at); $('garage-close').onclick = () => this.back();
    /** A button that works for as long as it is held, by finger, mouse or key. */
    const hold = (b: HTMLElement, set: (on: boolean) => void) => { b.onpointerdown = () => set(true); for (const e of ['pointerup', 'pointerleave', 'pointercancel', 'blur'] as const) b.addEventListener(e, () => set(false)); b.onkeydown = e => { if (e.code === 'Space' || e.code === 'Enter') set(true); }; b.onkeyup = () => set(false); };
    hold($('g-horn'), on.horn); hold($('g-rev'), down => { if (down) on.rev(); this.revving = down; });
    $('garage').addEventListener('keydown', e => {
      if (e.code === 'Escape') { e.preventDefault(); e.stopPropagation(); this.back(); }
      if (this.step === 'model' && (e.code === 'ArrowLeft' || e.code === 'ArrowRight') && !(e.target instanceof HTMLSelectElement || e.target instanceof HTMLInputElement)) { e.preventDefault(); this.pick(nextModel(this.at, e.code === 'ArrowLeft' ? -1 : 1)); }
    });
    const view = $('garage-view'); let id = -1, x = 0; view.onpointerdown = e => { id = e.pointerId; x = e.clientX; this.held = true; view.setPointerCapture(id); }; view.onpointermove = e => { if (e.pointerId === id) { this.turn -= (e.clientX - x) * 0.008; x = e.clientX; } }; view.onpointerup = view.onpointercancel = () => { id = -1; this.held = false; };
    view.addEventListener('wheel', e => { e.preventDefault(); this.zoom = Math.max(0.65, Math.min(1.5, this.zoom * Math.exp(e.deltaY * 0.0008))); }, { passive: false });
    const seen = new ResizeObserver(() => this.measure()); for (const o of ['garage', 'garage-top', 'garage-card', 'garage-actions', 'garage-side']) seen.observe($(o));
  }

  /** The grid of makers. Its tiles fill columns from top to bottom, so it scrolls sideways; the wheel scrolls it and the arrow keys walk over it. */
  private makers() {
    const grid = $('garage-makes'), tiles = MAKES.map(m => {
      const b = make('button'), n = modelsOf(m.name).length; b.dataset.make = m.name; b.setAttribute('aria-label', `${m.name}, ${n} model${n > 1 ? 's' : ''}`); b.append(make('small', String(n)), emblem(m.name, true), make('span', m.name, 'maker'));
      b.onclick = () => { this.pick(this.at.make === m.name ? this.at : m.rides[0]); this.go('model'); }; return b;
    });
    grid.append(...tiles);
    grid.onkeydown = e => { const at = tiles.indexOf(e.target as HTMLButtonElement), to = at < 0 ? at : gridStep(at, e.key, getComputedStyle(grid).gridTemplateRows.split(' ').length, tiles.length); if (at < 0 || !/^(Arrow|Home|End)/.test(e.key)) return; e.preventDefault(); this.reach(tiles[to]); };
    grid.addEventListener('wheel', e => { if (Math.abs(e.deltaY) > Math.abs(e.deltaX) && !e.ctrlKey) { e.preventDefault(); grid.scrollLeft += e.deltaMode ? e.deltaY * 40 : e.deltaY; } }, { passive: false });
  }
  /** Puts the keyboard on a maker. Tab goes to one tile only: there are thirty. */
  private reach(tile: HTMLElement) { for (const b of $('garage-makes').querySelectorAll<HTMLElement>('button')) b.tabIndex = b === tile ? 0 : -1; tile.focus({ preventScroll: true }); tile.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }

  private sync() { for (const [id, key] of SWITCHES) $(id).setAttribute('aria-pressed', String(this.lights[key])); }
  private shade() { const own = !!this.at.design && painted(this.at.design.id); $('paint-colours').hidden = $('paint-any').parentElement!.hidden = own; $('paint-own').hidden = !own; for (const b of $('paint-colours').querySelectorAll<HTMLElement>('button')) b.setAttribute('aria-pressed', String(Number(b.dataset.colour) === this.coat.colour)); $<HTMLSelectElement>('paint-finish').value = String(this.coat.finish); if (this.coat.colour >= 0) $<HTMLInputElement>('paint-any').value = hex(this.coat.colour); }

  /** Closes the panel, then goes back to the makers, then leaves. */
  private back() { if (this.panel) { const was = this.panel; this.go('model'); $(`open-${was}`).focus(); } else if (this.step === 'model') this.go('make'); else this.on.close(); }
  private go(step: 'make' | 'model', panel: Panel | null = null) {
    const came = this.step !== step; this.step = step; this.panel = panel; const g = $('garage'), grid = step === 'make'; g.dataset.step = step; g.dataset.panel = panel ?? '';
    if (panel === 'upgrades') $('garage-bottles').textContent = bottlesText(bottles());
    $('garage-title').textContent = grid ? 'Select maker' : panel ? PANELS[panel] : 'Select vehicle'; $('garage-close').textContent = grid ? 'Leave garage' : panel ? 'Done' : 'Makers';
    $('pane-make').hidden = !grid; $('garage-foot').hidden = grid; $('garage-side').hidden = !panel; for (const p of Object.keys(PANELS) as Panel[]) { $(`pane-${p}`).hidden = p !== panel; $(`open-${p}`).setAttribute('aria-pressed', String(p === panel)); }
    if (grid) { for (const b of $('garage-makes').querySelectorAll<HTMLElement>('button')) { const mine = b.dataset.make === this.at.make; b.setAttribute('aria-current', String(mine)); if (mine) this.reach(b); } } else if (came) $('garage-trims').querySelector<HTMLElement>('[aria-pressed=true]')?.focus();
    this.arrows(); this.measure();
  }
  private arrows() { const one = this.step === 'make' || placeOf(this.at).models.length < 2; $('garage-prev').hidden = $('garage-next').hidden = one; }

  /** Puts a vehicle on the turntable and says what it is. */
  pick(r: Ride) {
    const refocus = $('garage-trims').contains(document.activeElement); this.at = r; this.revving = false; this.coat = { ...this.on.coat(r) }; this.shade(); const s = this.on.show(r), { models, at } = placeOf(r), bars = $('garage-bars').children;
    if ($('garage-maker').textContent !== r.make) { $('garage-maker').textContent = r.make; $('garage-emblem').replaceChildren(emblem(r.make, false)); }
    $('garage-name').textContent = r.model; $('garage-class').textContent = `Class: ${CLASSES[classOf(r)]}`; $('garage-count').textContent = models.length > 1 ? `${at + 1} of ${models.length}` : '';
    $('garage-trims').replaceChildren(...models[at].rides.map(o => { const b = make('button', o.trim || ONE[o.group]); b.dataset.id = o.id; b.dataset.power = o.power; b.setAttribute('aria-label', o.name); b.setAttribute('aria-pressed', String(o === r)); b.onclick = () => this.pick(o); return b; }));
    figures(r, s).forEach((f, k) => { const d = bars[k].lastElementChild!; bars[k].firstElementChild!.textContent = f.label ?? f.name; d.firstElementChild!.textContent = f.text; (d.lastElementChild as HTMLElement).style.setProperty('--v', String(f.value / 10)); });
    $('garage-facts').textContent = [ONE[r.group], POWERS[r.power], `${s.body.length.toFixed(1)} m long`, `${s.mass.toLocaleString('en-SG')} kg`].join(' \u00b7 ');
    $('g-rev').hidden = r.power === 'none'; $('g-rev').textContent = r.power === 'ev' ? 'Spin motor' : 'Rev';
    if (refocus) $('garage-trims').querySelector<HTMLElement>('[aria-pressed=true]')?.focus(); this.arrows();
  }

  /** Finds what part of the picture is left over, for the camera, the arrows and the panel. */
  private measure() {
    const g = $('garage'), W = g.clientWidth, H = g.clientHeight; if (!W || !H) return; const f: Free = { left: 0, right: 1, top: $('garage-top').getBoundingClientRect().bottom / H, bottom: 1 };
    if (this.step === 'model') for (const id of ['garage-card', 'garage-actions', 'garage-side']) { const b = $(id).getBoundingClientRect(); if (!b.width || !b.height) continue; if (b.width < W * 0.55 && b.left < W * 0.12 && b.top < H * 0.4) f.left = Math.max(f.left, b.right / W); else f.bottom = Math.min(f.bottom, b.top / H); }
    this.free = f; g.style.setProperty('--free-left', `${f.left * 100}%`); g.style.setProperty('--free-mid', `${(f.top + f.bottom) * 50}%`); g.style.setProperty('--low', `${(1 - f.bottom) * 100}%`);
  }
  /** Where the camera stands to show a vehicle this big in what is left of the picture. */
  frame(length: number, height: number, aspect: number, reach: number) { return frameFor(length, height, aspect, this.free, this.zoom, reach); }

  /** Opens at the makers, or straight at a vehicle, with it on the turntable. */
  open(r: Ride, straight = false) { Object.assign(this.lights, { left: false, right: false, hazard: false, brake: false, high: false }); this.sync(); this.turn = 0; this.zoom = 1; $('garage').hidden = false; this.step = 'make'; this.pick(rideOf(r.id)); this.go(straight ? 'model' : 'make'); }
  close() { this.revving = false; $('garage').hidden = true; }
  get isOpen() { return !$('garage').hidden; }
}

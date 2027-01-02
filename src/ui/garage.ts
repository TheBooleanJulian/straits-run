import { classOf, rideOf, RIDES, type Ride } from '../vehicle/garage.ts';
import { figures, gridStep, modelsOf, nextModel, placeOf, sectionOf, sectionsOf, slugOf, type Sort } from '../vehicle/selector.ts';
import type { Free } from '../game/orbit.ts';
import { UPGRADES } from '../game/upgrades.ts';
import { bottles, bottlesText } from '../game/bottles.ts';
import { CLASSES, FINISHES, type Coat } from '../../shared/online.ts';
import { painted } from '@thebooleanjulian/world/vehicle/shell.ts';
import { DEFAULT_PLATE, serviceOf } from '@thebooleanjulian/world/traffic/plates.ts';
import { tidyPlate } from '../vehicle/plate.ts';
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

/** A vehicle type's picture: a side view in the page's own colour. */
const picture = (type: string) => { const box = make('span', '', 'emblem kind'), i = make('i'); box.setAttribute('aria-hidden', 'true'); i.style.setProperty('--kind', `url(/kinds/${type}.svg)`); box.append(i); return box; };
/** What the grid shows, and what its parts are called. */
const SORTS: Record<Sort, { title: string; back: string; label: string }> = { make: { title: 'Select maker', back: 'Makers', label: 'Makers' }, type: { title: 'Select type', back: 'Types', label: 'Vehicle types' } };
const SORT_KEY = 'straits-run:garage-sort';
const sortBefore = (): Sort => { try { return localStorage.getItem(SORT_KEY) === 'type' ? 'type' : 'make'; } catch { return 'make'; } };

/** The garage screen: a grid of makers or vehicle types, then one of the vehicles there large in the garage's room, with its figures, arrows to the other models there, and panels for its colour, lights and upgrades. */
export class GarageScreen {
  readonly lights: Lights = { left: false, right: false, hazard: false, brake: false, high: false }; at: Ride = RIDES[0];
  /** What the grid and the arrows go by. The player's choice is kept for the next visit. */ sort: Sort = sortBefore(); private tiles: HTMLButtonElement[] = [];
  /** The grid, or a vehicle; and what is open beside the vehicle. */
  step: 'make' | 'model' = 'make'; panel: Panel | null = null;
  /** How far the player has turned the view round the vehicle (radians) and moved in or out. Only the player moves it. */
  turn = 0; zoom = 1; /** True while the engine is being revved. */ revving = false; /** The part of the picture left over for the vehicle. */ free: Free = { left: 0, right: 1, top: 0, bottom: 1 };
  private coat: Coat = { colour: -1, finish: 0 };
  private on: { show(r: Ride): VehicleSpec; drive(r: Ride): void; close(): void; horn(down: boolean): void; rev(): void; coat(r: Ride): Coat; paint(r: Ride, c: Coat): void; plate(text?: string): string };

  constructor(on: GarageScreen['on']) {
    this.on = on;
    const paint = (c: Partial<Coat>) => { Object.assign(this.coat, c); on.paint(this.at, { ...this.coat }); this.shade(); }, finish = $<HTMLSelectElement>('paint-finish'), any = $<HTMLInputElement>('paint-any');
    finish.append(...FINISHES.map((f, k) => new Option(f, String(k)))); finish.onchange = () => paint({ finish: Number(finish.value) }); any.oninput = () => paint({ colour: parseInt(any.value.slice(1), 16) });
    // The player's plate: typed up to eight letters and digits, and saved when the box is left.
    const plate = $<HTMLInputElement>('plate-input'); plate.placeholder = DEFAULT_PLATE; plate.value = on.plate();
    plate.oninput = () => { const v = tidyPlate(plate.value); if (v !== plate.value) plate.value = v; }; plate.onchange = () => on.plate(plate.value);
    $('paint-colours').append(...PAINTS.map(([name, colour]) => { const b = make('button', colour < 0 ? name : ''); b.title = name; b.setAttribute('aria-label', name); b.dataset.colour = String(colour); if (colour >= 0) b.style.setProperty('--swatch', hex(colour)); b.onclick = () => paint({ colour }); return b; }));
    $('garage-bars').append(...RATINGS.map(n => { const d = make('div'), v = make('dd'); v.append(make('span'), make('i')); d.append(make('dt', n), v); return d; }));
    $('garage-upgrades').append(...UPGRADES.map(u => { const d = make('div'); d.append(make('strong', u.name), make('p', u.about), make('small', `${u.max} levels: ${u.prices.map(p => p.toLocaleString('en-SG')).join(', ')} bottles`)); return d; }));
    this.grid(); this.fill(); for (const s of Object.keys(SORTS) as Sort[]) $(`sort-${s}`).onclick = () => this.by(s);
    for (const p of Object.keys(PANELS) as Panel[]) $(`open-${p}`).onclick = () => this.go('model', this.panel === p ? null : p);
    for (const [id, key] of SWITCHES) $(id).onclick = () => { const was = this.lights[key]; if (key === 'left' || key === 'right' || key === 'hazard') this.lights.left = this.lights.right = this.lights.hazard = false; this.lights[key] = !was; this.sync(); };
    $('garage-prev').onclick = () => this.pick(nextModel(this.at, -1, this.sort)); $('garage-next').onclick = () => this.pick(nextModel(this.at, 1, this.sort)); $('garage-drive').onclick = () => on.drive(this.at); $('garage-close').onclick = () => this.back();
    /** A button that works for as long as it is held, by finger, mouse or key. */
    const hold = (b: HTMLElement, set: (on: boolean) => void) => { b.onpointerdown = () => set(true); for (const e of ['pointerup', 'pointerleave', 'pointercancel', 'blur'] as const) b.addEventListener(e, () => set(false)); b.onkeydown = e => { if (e.code === 'Space' || e.code === 'Enter') set(true); }; b.onkeyup = () => set(false); };
    hold($('g-horn'), on.horn); hold($('g-rev'), down => { if (down) on.rev(); this.revving = down; });
    $('garage').addEventListener('keydown', e => {
      if (e.code === 'Escape') { e.preventDefault(); e.stopPropagation(); this.back(); }
      if (this.step === 'model' && (e.code === 'ArrowLeft' || e.code === 'ArrowRight') && !(e.target instanceof HTMLSelectElement || e.target instanceof HTMLInputElement)) { e.preventDefault(); this.pick(nextModel(this.at, e.code === 'ArrowLeft' ? -1 : 1, this.sort)); }
    });
    const view = $('garage-view'); let id = -1, x = 0; view.onpointerdown = e => { id = e.pointerId; x = e.clientX; view.setPointerCapture(id); }; view.onpointermove = e => { if (e.pointerId === id) { this.turn -= (e.clientX - x) * 0.008; x = e.clientX; $('garage-hint').hidden = true; } }; view.onpointerup = view.onpointercancel = e => { if (e.pointerId === id) id = -1; };
    view.addEventListener('wheel', e => { e.preventDefault(); this.zoom = Math.max(0.65, Math.min(1.5, this.zoom * Math.exp(e.deltaY * 0.0008))); }, { passive: false });
    const seen = new ResizeObserver(() => this.measure()); for (const o of ['garage', 'garage-top', 'garage-card', 'garage-actions', 'garage-side']) seen.observe($(o));
  }

  /** Fills the grid with a tile for each maker or type. */
  private fill() {
    const sort = this.sort; this.tiles = sectionsOf(sort).map(s => {
      const b = make('button'), n = modelsOf(s.id, sort).length; b.dataset[sort] = s.id; b.setAttribute('aria-label', `${s.name}, ${n} model${n > 1 ? 's' : ''}`); b.append(make('small', String(n)), sort === 'make' ? emblem(s.name, true) : picture(s.id), make('span', s.name, 'maker'));
      b.onclick = () => { this.pick(sectionOf(this.at, sort) === s.id ? this.at : s.rides[0]); this.go('model'); }; return b;
    });
    $('garage-makes').replaceChildren(...this.tiles); $('garage-makes').setAttribute('aria-label', SORTS[sort].label); for (const s of Object.keys(SORTS)) $(`sort-${s}`).setAttribute('aria-pressed', String(s === sort));
  }
  /** Sorts the garage another way. The keyboard stays on the button pressed. */
  private by(sort: Sort) { if (sort === this.sort) return; this.sort = sort; try { localStorage.setItem(SORT_KEY, sort); } catch { /* not essential */ } this.fill(); $('garage-makes').scrollLeft = 0; $('garage-title').textContent = SORTS[sort].title; this.mark(false); }
  /** Marks the tile of the vehicle shown, and brings it into view. */
  private mark(focus: boolean) { this.tiles.forEach(b => { const mine = (b.dataset.make ?? b.dataset.type) === sectionOf(this.at, this.sort); b.setAttribute('aria-current', String(mine)); if (mine) this.reach(b, focus); }); }

  /** The grid. Its tiles fill columns from top to bottom, so it scrolls sideways; the wheel scrolls it and the arrow keys walk over it. */
  private grid() {
    const grid = $('garage-makes');
    grid.onkeydown = e => { const tiles = this.tiles, at = tiles.indexOf(e.target as HTMLButtonElement), to = at < 0 ? at : gridStep(at, e.key, getComputedStyle(grid).gridTemplateRows.split(' ').length, tiles.length); if (at < 0 || !/^(Arrow|Home|End)/.test(e.key)) return; e.preventDefault(); this.reach(tiles[to]); };
    grid.addEventListener('wheel', e => { if (Math.abs(e.deltaY) > Math.abs(e.deltaX) && !e.ctrlKey) { e.preventDefault(); grid.scrollLeft += e.deltaMode ? e.deltaY * 40 : e.deltaY; } }, { passive: false });
  }
  /** Puts the keyboard on a tile. Tab goes to one only: there are thirty makers. */
  private reach(tile: HTMLElement, focus = true) { for (const b of this.tiles) b.tabIndex = b === tile ? 0 : -1; if (focus) tile.focus({ preventScroll: true }); tile.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }

  private sync() { for (const [id, key] of SWITCHES) $(id).setAttribute('aria-pressed', String(this.lights[key])); }
  private shade() { const own = !!this.at.design && painted(this.at.design.id); $('paint-colours').hidden = $('paint-any').parentElement!.hidden = own; $('paint-own').hidden = !own; $('plate-input').parentElement!.hidden = !!this.at.design && !!serviceOf(this.at.design); /* a service's plates are its own */ for (const b of $('paint-colours').querySelectorAll<HTMLElement>('button')) b.setAttribute('aria-pressed', String(Number(b.dataset.colour) === this.coat.colour)); $<HTMLSelectElement>('paint-finish').value = String(this.coat.finish); if (this.coat.colour >= 0) $<HTMLInputElement>('paint-any').value = hex(this.coat.colour); }

  /** Closes the panel, then goes back to the grid, then leaves. */
  private back() { if (this.panel) { const was = this.panel; this.go('model'); $(`open-${was}`).focus(); } else if (this.step === 'model') this.go('make'); else this.on.close(); }
  private go(step: 'make' | 'model', panel: Panel | null = null) {
    const came = this.step !== step; this.step = step; this.panel = panel; const g = $('garage'), grid = step === 'make'; g.dataset.step = step; g.dataset.panel = panel ?? '';
    if (panel === 'upgrades') $('garage-bottles').textContent = bottlesText(bottles());
    $('garage-title').textContent = grid ? SORTS[this.sort].title : panel ? PANELS[panel] : 'Select vehicle'; $('garage-close').textContent = grid ? 'Leave garage' : panel ? 'Done' : SORTS[this.sort].back;
    $('pane-make').hidden = $('garage-order').hidden = !grid; $('garage-foot').hidden = grid; $('garage-side').hidden = !panel; for (const p of Object.keys(PANELS) as Panel[]) { $(`pane-${p}`).hidden = p !== panel; $(`open-${p}`).setAttribute('aria-pressed', String(p === panel)); }
    if (grid) this.mark(true); else if (came) $('garage-trims').querySelector<HTMLElement>('[aria-pressed=true]')?.focus();
    this.arrows(); this.measure();
  }
  private arrows() { const one = this.step === 'make' || placeOf(this.at, this.sort).models.length < 2; $('garage-prev').hidden = $('garage-next').hidden = one; }

  /** Shows a vehicle and says what it is. */
  pick(r: Ride) {
    const refocus = $('garage-trims').contains(document.activeElement); this.at = r; this.revving = false; this.coat = { ...this.on.coat(r) }; this.shade(); const s = this.on.show(r), { models, at } = placeOf(r, this.sort), bars = $('garage-bars').children;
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

  /** Opens at the grid, or straight at a vehicle. */
  open(r: Ride, straight = false) { Object.assign(this.lights, { left: false, right: false, hazard: false, brake: false, high: false }); this.sync(); this.turn = 0; this.zoom = 1; $('garage').hidden = false; this.step = 'make'; this.pick(rideOf(r.id)); this.go(straight ? 'model' : 'make'); }
  close() { this.revving = false; $('garage').hidden = true; }
  get isOpen() { return !$('garage').hidden; }
}

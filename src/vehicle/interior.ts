import * as THREE from 'three';
import { LAMPS, type Lamp } from './damage.ts';
import { Airbags } from './airbag.ts';
import { drawLamps } from '../ui/lamps.ts';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { VehicleSpec } from './spec.ts';
import { indoors as matt } from '../core/surface.ts';

/** Kinds of cabin. car: petrol and diesel cars. */
export type Cabin = 'car' | 'hybrid' | 'electric' | 'sport' | 'race' | 'van' | 'lorry' | 'bus' | 'moto' | 'cycle';
/** What the instruments show. charge: -1 full regen to 1 full power. */
export interface Reading { speed: number; rpm: number; gear: number; charge: number }
interface Look { plastic: number; hide: number; trim: number; lining: number; dash: 'dials' | 'power' | 'screen'; /** A large centre screen. */ wide?: boolean; /** Seats: a bench behind, a front passenger seat. */ rear: boolean; mate: boolean; /** Steering wheel: size, how upright, and a flat bottom. */ wheel: [size: number, tilt: number, flat?: boolean]; accent?: number }
const LOOKS: Record<Cabin, Look> = {
  car: { plastic: 0x34353a, hide: 0xb79f7a, trim: 0x47484d, lining: 0xc4c0b8, dash: 'dials', rear: true, mate: true, wheel: [1, -0.42] },
  hybrid: { plastic: 0x2e3238, hide: 0x8d949b, trim: 0x50565e, lining: 0xc4c6c8, dash: 'power', rear: true, mate: true, wheel: [1, -0.42], accent: 0x2f9fd8 },
  electric: { plastic: 0x23262b, hide: 0xd8d6cf, trim: 0x8a7358, lining: 0xd6d4ce, dash: 'screen', wide: true, rear: true, mate: true, wheel: [0.96, -0.42, true], accent: 0x19e6ff },
  sport: { plastic: 0x17181b, hide: 0x26272b, trim: 0x2f3136, lining: 0x1c1d20, dash: 'dials', rear: false, mate: true, wheel: [0.95, -0.36, true], accent: 0xc4141c },
  race: { plastic: 0x1c1e22, hide: 0xb01c22, trim: 0x25282d, lining: 0x33363b, dash: 'screen', rear: false, mate: false, wheel: [0.9, -0.34, true], accent: 0xffc21a },
  van: { plastic: 0x4a4d52, hide: 0x5b5f66, trim: 0x3c3f44, lining: 0xb9bab8, dash: 'dials', rear: false, mate: true, wheel: [1.04, -0.55] },
  lorry: { plastic: 0x55585c, hide: 0x3d4c60, trim: 0x74777a, lining: 0xc9c5b8, dash: 'dials', rear: false, mate: true, wheel: [1.16, -0.72] },
  bus: { plastic: 0x3a4148, hide: 0x2f5f8c, trim: 0x5a636b, lining: 0xd0d2d2, dash: 'dials', rear: false, mate: false, wheel: [1.2, -0.85] },
  moto: { plastic: 0x1b1c1f, hide: 0x222327, trim: 0x3a3c40, lining: 0, dash: 'screen', rear: false, mate: false, wheel: [1, 0] }, cycle: { plastic: 0x1b1c1f, hide: 0x222327, trim: 0x3a3c40, lining: 0, dash: 'dials', rear: false, mate: false, wheel: [1, 0] },
};
const TUNER_CG = 0.46;

/**
 * The Aldis from the driver's seat: dashboard with a rev counter and speedometer that work, a centre screen and climate controls, steering
 * wheel with stalks, seats, door cards, sun visors and the rear-view mirror. Right-hand drive, as in Singapore. The pillars and roof lining
 * are built with the body (model.ts), so they follow its shape. Only the player's car has an interior, and it is drawn only in the
 * driver's-seat view: the windows are dark from outside, so traffic never pays for it. Parts are merged by material into a few meshes;
 * the steering wheel and the two needles move.
 */
export class Interior {
  readonly group = new THREE.Group();
  /** Where the driver's eyes are, in the car's own axes (nose along -z). */
  readonly eye: THREE.Vector3;
  /** The glass of the rear-view mirror on the windscreen: main.ts shows the view behind on it. */
  readonly mirror: THREE.Mesh;
  /** Packed until a hard knock. */
  readonly bags = new Airbags();
  /** Everything that changes with the kind of vehicle. */ private cabin = new THREE.Group(); private wheel = new THREE.Group(); private live: { draw(g: CanvasRenderingContext2D, v: Reading): void; g: CanvasRenderingContext2D; t: THREE.CanvasTexture; was: string } | null = null; private dash: 'dials' | 'power' | 'screen' = 'dials';
  private needles: THREE.Group[] = [];
  private band!: HTMLCanvasElement; private bandTex!: THREE.CanvasTexture;
  private top = 8000;

  constructor(spec: VehicleSpec) {
    const at = (h: number) => h - spec.cgHeight; this.group.add(this.cabin);
    // The rear-view mirror on the windscreen, on a short stem from the roof; its glass faces back towards the driver.
    const dark = matt({ color: 0x34353a }), housing = this.housing = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.075, 0.035), dark); housing.position.set(0, at(1.31), -0.2); housing.rotation.set(0.08, -0.12, 0); this.group.add(housing);
    const stem = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.08, 0.02), dark); stem.position.set(0.02, 0.065, -0.01); housing.add(stem);
    this.mirror = new THREE.Mesh(new THREE.PlaneGeometry(0.235, 0.062), new THREE.MeshBasicMaterial({ color: 0x5a6670 })); this.mirror.position.z = 0.018; housing.add(this.mirror);
    this.eye = new THREE.Vector3(0.37, at(1.17), 0.3); this.dress('car', spec, spec.cgHeight); this.group.visible = false;
  }
  private housing: THREE.Mesh; /** The roof lining and pillars, which only suit something with a roof. */ shell: THREE.Object3D | null = null;
  /** Fits the cabin of a kind of vehicle. cg: how high the car's own axes are above its floor line (the Aldis's, as that is what the cabin is drawn round). */
  dress(style: Cabin, spec: VehicleSpec, cg = TUNER_CG) {
    const base = -cg, at = (h: number) => base + h, look = LOOKS[style]; this.cabin.traverse(o => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); for (const m of [o.material].flat()) { (m as THREE.MeshBasicMaterial).map?.dispose(); m.dispose(); } } }); this.bags.driver.removeFromParent(); this.bags.passenger.removeFromParent(); this.cabin.clear(); this.wheel = new THREE.Group(); this.needles = []; this.live = null; const roofed = style !== 'moto' && style !== 'cycle'; this.housing.visible = roofed; if (this.shell) this.shell.visible = roofed; this.eye.set(style === 'moto' || style === 'cycle' ? 0 : 0.37, at(1.17), 0.3);
    this.barred = false; if (!roofed) return this.bars(style as 'moto' | 'cycle', spec, at);
    const parts: Record<'plastic' | 'soft' | 'hide' | 'trim' | 'lining' | 'metal' | 'glow' | 'red' | 'accent' | 'yellow', THREE.BufferGeometry[]> = { accent: [], yellow: [], plastic: [], soft: [], hide: [], trim: [], lining: [], metal: [], glow: [], red: [] };
    const put = (to: keyof typeof parts, g: THREE.BufferGeometry, x: number, y: number, z: number, pitch = 0, yaw = 0, roll = 0) => { g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(pitch, yaw, roll, 'YXZ'))); g.translate(x, at(y), z); parts[to].push(g.index ? g.toNonIndexed() : g); };
    const box = (to: keyof typeof parts, w: number, h: number, d: number, x: number, y: number, z: number, pitch = 0, yaw = 0, roll = 0) => put(to, new THREE.BoxGeometry(w, h, d), x, y, z, pitch, yaw, roll);
    const disc = (to: keyof typeof parts, r: number, d: number, x: number, y: number, z: number, seg = 16) => put(to, new THREE.CylinderGeometry(r, r, d, seg).rotateX(Math.PI / 2), x, y, z);
    const D = 0.37; // the driver sits right of centre
    this.top = Math.ceil(spec.redline / 1000 + 0.5) * 1000;

    // Dashboard: a long top that runs under the windscreen, a soft-touch band across the front with a seam under it, a lower face, and the
    // glovebox on the passenger's side.
    box('plastic', 1.46, 0.2, 0.36, 0, 0.86, -0.78, -0.22); box('hide', 1.44, 0.11, 0.07, 0, 0.75, -0.6, 0.12); box('trim', 1.44, 0.008, 0.075, 0, 0.705, -0.596, 0.12);
    box('plastic', 1.4, 0.3, 0.06, 0, 0.56, -0.63); box('trim', 0.46, 0.006, 0.01, -0.33, 0.63, -0.598); box('trim', 0.006, 0.16, 0.01, -0.56, 0.55, -0.598); box('trim', 0.006, 0.16, 0.01, -0.1, 0.55, -0.598); box('metal', 0.08, 0.015, 0.012, -0.33, 0.61, -0.597);
    if (look.accent !== undefined) box('accent', 1.44, 0.006, 0.08, 0, 0.812, -0.6, 0.12); // a line of light, or of stitching, along the dashboard
    if (style === 'bus' || style === 'lorry') { box('plastic', 0.5, 0.3, 0.1, D - 0.46, 0.93, -0.6, 0, 0.5); for (let k = 0; k < 10; k++) box(k % 4 === 1 ? 'red' : 'metal', 0.028, 0.02, 0.012, D - 0.62 + (k % 5) * 0.055, 0.99 - Math.floor(k / 5) * 0.05, -0.5 - (k % 5) * 0.03, 0, 0.5); }
    if (style === 'bus') { box('plastic', 0.2, 0.34, 0.16, -0.36, 0.95, -0.5); box('accent', 0.13, 0.1, 0.01, -0.36, 1.03, -0.415); for (const x of [-0.72, -0.1]) box('yellow', 0.03, 0.95, 0.03, x, 0.95, 0.05); } // the fare machine and the rails by the door
    if (style === 'race') { for (const x of [-0.66, 0.66]) { box('metal', 0.03, 1.05, 0.03, x * 1.08, 0.85, -0.42, 0.3); box('metal', 0.03, 0.03, 1.4, x * 1.06, 0.72, 0.4, 0.35); } box('metal', 1.3, 0.03, 0.03, 0, 1.38, -0.12); box('metal', 1.45, 0.04, 0.04, 0, 0.95, 0.75, 0, 0, 0.45); box('red', 0.09, 0.4, 0.09, -0.36, 0.52, 0.1); }
    // Instrument cluster under a hood, behind the wheel: two round dials either side of a small screen, or one wide screen.
    box('plastic', 0.35, 0.028, 0.17, D, 1.05, -0.63, -0.06); box('plastic', 0.34, 0.19, 0.03, D, 0.962, -0.606, -0.15); for (const s of [-1, 1]) box('plastic', 0.012, 0.18, 0.15, D + s * 0.169, 0.965, -0.625);
    if (look.dash === 'dials') box('glow', 0.034, 0.05, 0.005, D, 0.965, -0.584, -0.15);
    // Air vents: a long slot across the passenger's side, a pair in the middle, a round one at each end.
    box('metal', 0.5, 0.012, 0.02, -0.38, 0.815, -0.585); box('plastic', 0.5, 0.04, 0.02, -0.38, 0.79, -0.588);
    for (const x of [-0.07, 0.07]) { box('plastic', 0.1, 0.06, 0.02, x, 0.81, -0.588); for (const y of [0.795, 0.81, 0.825]) box('metal', 0.09, 0.004, 0.022, x, y, -0.585); }
    for (const x of [-0.63, 0.63]) { disc('plastic', 0.04, 0.02, x, 0.81, -0.585); disc('metal', 0.028, 0.025, x, 0.81, -0.583); }
    // The screen that stands on the dashboard, and the climate controls under it: two knobs, a row of buttons and the hazard switch.
    box('plastic', look.wide ? 0.4 : 0.26, look.wide ? 0.215 : 0.155, 0.025, 0, 1.01, -0.69, -0.12); this.cabin.add(screen(at(1.01), look.wide, spec.motor === 'electric'));
    box('trim', 0.34, 0.1, 0.03, 0, 0.7, -0.585); for (const x of [-0.12, 0.12]) { disc('metal', 0.026, 0.03, x, 0.7, -0.565); disc('plastic', 0.018, 0.035, x, 0.7, -0.562); }
    for (let k = 0; k < 4; k++) box('plastic', 0.03, 0.018, 0.012, -0.05 + k * 0.033, 0.72, -0.566); box('red', 0.03, 0.018, 0.012, 0, 0.68, -0.566);
    // Centre console: gear selector in a trimmed surround, cup holders, the parking brake switch and an arm rest.
    box('plastic', 0.24, 0.26, 0.95, 0, 0.5, -0.08); box('trim', 0.22, 0.012, 0.3, 0, 0.635, -0.25); box('metal', 0.022, 0.1, 0.022, 0, 0.69, -0.22, 0.15); box('soft', 0.05, 0.06, 0.07, 0, 0.75, -0.215);
    for (const z of [-0.02, 0.07]) put('plastic', new THREE.CylinderGeometry(0.035, 0.035, 0.02, 14), 0.04, 0.635, z); box('plastic', 0.03, 0.012, 0.04, -0.06, 0.64, 0.02); box('hide', 0.2, 0.07, 0.3, 0, 0.66, 0.28);
    // Seats: two in front with side bolsters and a head rest on posts, a bench behind with three head rests.
    for (const x of look.mate ? [-D, D] : [D]) { box('hide', 0.5, 0.13, 0.52, x, 0.43, 0.22); for (const s of [-1, 1]) box('hide', 0.07, 0.07, 0.48, x + s * 0.22, 0.5, 0.22);
      box('hide', 0.5, 0.62, 0.13, x, 0.79, 0.52, -0.22); for (const s of [-1, 1]) box('hide', 0.07, 0.5, 0.15, x + s * 0.22, 0.79, 0.5, -0.22); box('hide', 0.26, 0.17, 0.09, x, 1.22, 0.63, -0.12); for (const s of [-1, 1]) box('metal', 0.012, 0.08, 0.012, x + s * 0.07, 1.12, 0.6); }
    if (look.rear) { box('hide', 1.32, 0.13, 0.5, 0, 0.45, 1.05); box('hide', 1.32, 0.55, 0.13, 0, 0.77, 1.33, -0.25); for (const x of [-0.46, 0, 0.46]) box('hide', 0.24, 0.13, 0.08, x, 1.14, 1.4, -0.15); }
    // Door cards: an arm rest, the pull handle, window switches, a door pocket, a speaker and a chrome opening lever.
    for (const s of [-1, 1]) { box('trim', 0.05, 0.48, 2.05, s * 0.73, 0.69, 0.18); box('hide', 0.035, 0.12, 1.9, s * 0.705, 0.82, 0.18); box('plastic', 0.09, 0.05, 0.9, s * 0.69, 0.75, -0.1);
      for (const z of [-0.35, 0.75]) { box('metal', 0.02, 0.025, 0.11, s * 0.7, 0.86, z); box('plastic', 0.05, 0.02, 0.15, s * 0.68, 0.775, z + 0.25); }
      box('plastic', 0.06, 0.12, 0.7, s * 0.69, 0.5, -0.12); for (const z of [-0.55, 0.68]) put('plastic', new THREE.CylinderGeometry(0.07, 0.07, 0.02, 18).rotateZ(Math.PI / 2), s * 0.705, 0.59, z); }
    // Sun visors folded up against the roof lining, a grab handle over each door, and the floor.
    for (const x of [-D, D]) box('lining', 0.36, 0.022, 0.17, x, 1.39, -0.06, 0.06); for (const s of [-1, 1]) box('plastic', 0.02, 0.03, 0.18, s * 0.64, 1.29, 0.25);
    box('plastic', 1.4, 0.02, 2.1, 0, 0.3, 0.18);
    // Accelerator and brake under the dashboard.
    box('metal', 0.07, 0.11, 0.015, D + 0.08, 0.42, -0.55, -0.6); box('metal', 0.12, 0.06, 0.015, D - 0.08, 0.44, -0.55, -0.6);
    const mats = { plastic: matt({ color: look.plastic }), hide: matt({ color: look.hide }, 0.6), soft: matt({ color: 0x45464c }), trim: matt({ color: look.trim }), lining: matt({ color: look.lining }),
      metal: new THREE.MeshStandardMaterial({ color: 0x9aa0a7, metalness: 0.8, roughness: 0.35 }), glow: new THREE.MeshBasicMaterial({ color: 0x1a4a6e }), red: new THREE.MeshBasicMaterial({ color: 0xb02020 }), accent: new THREE.MeshBasicMaterial({ color: look.accent ?? 0 }), yellow: matt({ color: 0xe0b41c }) };
    for (const k of Object.keys(parts) as (keyof typeof parts)[]) if (parts[k].length) { const g = mergeGeometries(parts[k]); g.computeVertexNormals(); this.cabin.add(new THREE.Mesh(g, mats[k])); }

    // The two dials: printed faces behind a chrome ring, and needles that swing round from the bottom left.
    const tilt = 0.15, scale = look.dash, needle = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 0.5, 0.1) });
    const dial = (x: number, max: number, step: number, red: number, label: string) => {
      const face = new THREE.Mesh(new THREE.CircleGeometry(0.052, 32), new THREE.MeshBasicMaterial({ map: scale === 'power' && label === 'power' ? powerFace() : dialFace(max, step, red, label) })); face.position.set(x, at(0.965), -0.5845); face.rotation.x = -tilt; this.cabin.add(face);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.0535, 0.0035, 6, 32), mats.metal); ring.position.copy(face.position); ring.rotation.x = -tilt; this.cabin.add(ring);
      const tilted = new THREE.Group(); tilted.position.set(x, at(0.965), -0.583); tilted.rotation.x = -tilt; const pivot = new THREE.Group(); tilted.add(pivot);
      pivot.add(new THREE.Mesh(new THREE.BoxGeometry(0.0035, 0.045, 0.002).translate(0, 0.018, 0), needle), new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.004, 10).rotateX(Math.PI / 2), mats.plastic));
      this.cabin.add(tilted); this.needles.push(pivot); };
    this.dash = look.dash; this.most = spec.engine !== 'diesel6' && spec.dragArea < 0.65 ? 340 : 240;
    if (look.dash === 'screen') this.show(0.325, 0.124, D, at(0.968), -0.583, style === 'race' ? raceDash : driveScreen);
    else { if (look.dash === 'power') { dial(D + 0.078, 2, 1, 999, 'power'); this.show(0.05, 0.05, D, at(0.965), -0.583, gearMark); } else dial(D + 0.078, this.top / 1000, 1, spec.redline / 1000, 'x1000 rpm'); dial(D - 0.078, this.most, 20, 999, 'km/h'); }
    this.gauges({ speed: 0, rpm: 0, gear: 1, charge: 0 });
    // The warning lamps in a band under the dials; dark until damage lights one.
    const band = document.createElement('canvas'); band.width = 512; band.height = 64; this.band = band; this.bandTex = new THREE.CanvasTexture(band); this.bandTex.colorSpace = THREE.SRGBColorSpace;
    const tell = new THREE.Mesh(new THREE.PlaneGeometry(0.21, 0.02625), new THREE.MeshBasicMaterial({ map: this.bandTex })); tell.position.set(D, at(0.965) - 0.069, -0.5735); tell.rotation.x = -tilt; this.cabin.add(tell);
    this.lamps(Object.fromEntries(LAMPS.map(k => [k, false])) as Record<Lamp, boolean>);

    // Sized and placed so that the dials show between the hub and the top of the rim (tests/crumple.test.ts checks the line of sight).
    // Steering wheel: a slim rim, three spokes, a horn pad and buttons on the spokes, tilted towards the driver; it turns with the front wheels.
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.197, 0.014, 12, 48), mats.soft), hub = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.072, 0.045, 24).rotateX(Math.PI / 2).scale(1.1, 0.78, 1), mats.plastic); this.wheel.add(rim, hub); if (look.wheel[2]) { rim.geometry.dispose(); rim.geometry = new THREE.TorusGeometry(0.197, 0.014, 12, 40, Math.PI * 1.62).rotateZ(-Math.PI * 0.31); const flat = new THREE.Mesh(new THREE.CapsuleGeometry(0.014, 0.21, 4, 10).rotateZ(Math.PI / 2), mats.soft); flat.position.y = -0.163; this.wheel.add(flat); if (style !== 'electric') for (const sx of [-1, 1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.06, 0.005), mats.metal); p.position.set(sx * 0.125, 0.03, -0.04); this.wheel.add(p); } } this.wheel.scale.setScalar(look.wheel[0]);
    for (const a of [Math.PI * 7 / 6, -Math.PI / 6, -Math.PI / 2]) { const sp = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.034, 0.016), mats.plastic); sp.position.set(Math.cos(a) * 0.12, Math.sin(a) * 0.12, 0.005); sp.rotation.z = a; this.wheel.add(sp); }
    for (const sx of [-1, 1]) for (let k = 0; k < 2; k++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.012, 0.006), mats.metal); b.position.set(sx * 0.105, -0.07 + k * 0.022, 0.018); this.wheel.add(b); }
    const column = new THREE.Group(); column.position.set(D, at(0.878), -0.42); column.rotation.x = look.wheel[1]; column.add(this.wheel);
    const shroud = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.09, 0.22), mats.plastic); shroud.position.z = -0.12; column.add(shroud);
    for (const sx of [-1, 1]) { const stalk = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.014, 0.014), mats.plastic); stalk.position.set(sx * 0.11, 0.01, -0.06); column.add(stalk); }
    const pop = new THREE.Group(); pop.position.set(-0.36, at(0.93), -0.56); pop.rotation.x = -0.35; pop.add(this.bags.passenger); column.add(this.bags.driver); this.cabin.add(column, pop);

  }
  /** steer: the front wheels' angle; the steering wheel turns about fourteen times as far, up to one and a half turns. */
  update(steer: number) { if (this.barred) this.wheel.rotation.y = steer * 1.1; else this.wheel.rotation.z = Math.max(-9.4, Math.min(9.4, -steer * 14)); }
  /** Lights the cluster's warning lamps. */
  lamps(on: Record<Lamp, boolean>, red = true) { if (this.barred) return; const g = this.band.getContext('2d'); if (!g) return; drawLamps(g, this.band.width, this.band.height, on, red); this.bandTex.needsUpdate = true; }
  /** The needles, or the screen. Each needle sweeps 240 degrees clockwise from the bottom left; a hybrid's shows power above the middle and charging below it. */
  gauges(v: Reading) {
    const swing = (f: number) => (2 / 3) * Math.PI - Math.max(0, Math.min(1, f)) * (4 / 3) * Math.PI;
    if (this.needles.length) { this.needles[0].rotation.z = swing(this.dash === 'power' ? (v.charge < 0 ? 0.25 + v.charge * 0.25 : 0.25 + v.charge * 0.75) : v.rpm / this.top); this.needles[1].rotation.z = swing((Math.abs(v.speed) * 3.6) / this.most); }
    const l = this.live; if (!l) return; const key = `${Math.round(v.speed * 3.6)} ${v.gear} ${Math.round(v.charge * 25)} ${Math.round(v.rpm / 100)}`; if (key === l.was) return; l.was = key; l.draw(l.g, { ...v, rpm: v.rpm / this.top }); l.t.needsUpdate = true;
  }
  private most = 240; private barred = false;
  /** A picture that is drawn again as the figures change. */
  private show(w: number, h: number, x: number, y: number, z: number, draw: (g: CanvasRenderingContext2D, v: Reading) => void, to: THREE.Object3D = this.cabin) {
    const c = document.createElement('canvas'); c.width = 640; c.height = Math.round((640 * h) / w); const g = c.getContext('2d')!, t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t })); m.position.set(x, y, z); m.rotation.x = -0.15; to.add(m); this.live = { draw, g, t, was: '' };
  }
  /** Handlebars, for two-wheelers: grips, levers, mirrors, and a small screen on a motorcycle or a bell on a bicycle. */
  private bars(style: 'moto' | 'cycle', spec: VehicleSpec, at: (h: number) => number) {
    this.barred = true; this.top = Math.max(1000, spec.redline); const moto = style === 'moto', metal = new THREE.MeshStandardMaterial({ color: 0x8c9198, metalness: 0.85, roughness: 0.35 }), black = matt({ color: 0x17181a }), put = (g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); this.wheel.add(o); return o; };
    this.wheel.position.set(0, at(moto ? 0.87 : 0.9), -0.38); const wide = moto ? 0.36 : 0.3; put(new THREE.CylinderGeometry(0.012, 0.012, wide * 1.5, 12), metal, 0, 0, 0, 0, 0, Math.PI / 2);
    for (const s of [-1, 1]) { put(new THREE.CylinderGeometry(0.012, 0.012, 0.16, 10), metal, s * wide * 0.86, -0.005, 0.05, Math.PI / 2 - 0.2, 0, -s * 0.9); put(new THREE.CylinderGeometry(0.019, 0.019, 0.13, 14), black, s * (wide + 0.03), -0.015, 0.105, 0, s * -0.35, Math.PI / 2); put(new THREE.BoxGeometry(0.14, 0.009, 0.012), metal, s * wide, -0.02, 0.035, 0, s * -0.3, 0);
      if (moto) { put(new THREE.CylinderGeometry(0.006, 0.006, 0.2, 8), metal, s * (wide - 0.02), 0.1, 0.0, 0, 0, -s * 0.35); put(new THREE.SphereGeometry(0.062, 18, 10).scale(1.25, 0.72, 0.25), black, s * (wide + 0.03), 0.21, 0); put(new THREE.CircleGeometry(0.052, 24).scale(1.25, 0.72, 1), new THREE.MeshStandardMaterial({ color: 0x9fb4c4, metalness: 0.95, roughness: 0.12 }), s * (wide + 0.03), 0.21, 0.018); } }
    put(new THREE.CylinderGeometry(0.02, 0.026, 0.3, 12), black, 0, -0.14, -0.03, 0.3);
    if (moto) { put(new THREE.BoxGeometry(0.2, 0.13, 0.05), black, 0, 0.09, -0.1, -0.5); const face = new THREE.Group(); face.position.set(0, 0.095, -0.07); face.rotation.x = -0.35; this.wheel.add(face); this.show(0.175, 0.1, 0, 0, 0, bikeDash, face); } else put(new THREE.SphereGeometry(0.026, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), metal, -0.13, 0.012, 0);
    this.cabin.add(this.wheel); this.gauges({ speed: 0, rpm: 0, gear: 1, charge: 0 });
  }
}

const INK = '#e8ecf2', FAINT = '#8b95a5', CYAN = '#19e6ff', MINT = '#34e0a1', FONT = '"Chakra Petch", Arial, sans-serif';
const gearOf = (v: Reading, letters = true) => v.gear < 0 ? 'R' : letters ? (Math.abs(v.speed) < 0.3 && v.charge < 0.02 ? 'P' : 'D') : String(v.gear);
/** An electric car's instruments: power and regen as an arc on the left, the speed in the middle, and the road ahead on the right. */
function driveScreen(g: CanvasRenderingContext2D, v: Reading) {
  const { width: w, height: h } = g.canvas; g.fillStyle = '#05080d'; g.fillRect(0, 0, w, h); g.textAlign = 'center'; g.textBaseline = 'middle'; const cx = 118, cy = h * 0.52, r = 84, a = (f: number) => Math.PI * 0.8 + (f < 0 ? 0.3 + f * 0.3 : 0.3 + f * 0.7) * Math.PI * 1.4;
  g.lineWidth = 13; g.strokeStyle = '#173a34'; g.beginPath(); g.arc(cx, cy, r, a(-1), a(0) - 0.03); g.stroke(); g.strokeStyle = '#16303f'; g.beginPath(); g.arc(cx, cy, r, a(0) + 0.03, a(1)); g.stroke(); g.strokeStyle = v.charge < 0 ? MINT : CYAN; g.beginPath(); if (v.charge < 0) g.arc(cx, cy, r, a(v.charge), a(0)); else g.arc(cx, cy, r, a(0), a(v.charge)); g.stroke();
  g.fillStyle = INK; g.font = `700 46px ${FONT}`; g.fillText(`${Math.round(Math.abs(v.charge) * 100)}`, cx, cy - 4); g.fillStyle = v.charge < -0.02 ? MINT : FAINT; g.font = `600 19px ${FONT}`; g.fillText(v.charge < -0.02 ? '% REGEN' : '% POWER', cx, cy + 34);
  g.fillStyle = INK; g.font = `700 104px ${FONT}`; g.fillText(String(Math.round(Math.abs(v.speed) * 3.6)), w / 2 + 6, h * 0.45); g.fillStyle = FAINT; g.font = `600 22px ${FONT}`; g.fillText('km/h', w / 2 + 6, h * 0.74); g.fillStyle = CYAN; g.font = `700 30px ${FONT}`; g.fillText(gearOf(v), w / 2 + 6, h * 0.9);
  const x = w - 122; g.fillStyle = '#0d1620'; g.fillRect(x - 96, 22, 192, h - 44); g.strokeStyle = '#46627d'; g.lineWidth = 4; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(x + s * 74, h - 26); g.lineTo(x + s * 14, 44); g.stroke(); } g.setLineDash([16, 14]); g.beginPath(); g.moveTo(x, 44); g.lineTo(x, h - 78); g.stroke(); g.setLineDash([]); g.fillStyle = CYAN; g.beginPath(); g.roundRect(x - 17, h - 78, 34, 48, 9); g.fill(); g.fillStyle = '#0d1620'; g.fillRect(x - 11, h - 64, 22, 10);
}
/** A race car's: revs as a bar of lights, the gear large, and the speed. */
function raceDash(g: CanvasRenderingContext2D, v: Reading) {
  const { width: w, height: h } = g.canvas; g.fillStyle = '#030405'; g.fillRect(0, 0, w, h); for (let k = 0; k < 16; k++) { g.fillStyle = k / 16 < v.rpm ? (k < 8 ? MINT : k < 12 ? '#ffc21a' : '#ff3b30') : '#1b1e22'; g.fillRect(22 + k * 37.5, 18, 31, 34); }
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#ffc21a'; g.font = `700 150px ${FONT}`; g.fillText(gearOf(v, false), w / 2, h * 0.62); g.fillStyle = INK; g.font = `700 74px ${FONT}`; g.fillText(String(Math.round(Math.abs(v.speed) * 3.6)), 130, h * 0.58); g.fillText(String(Math.round(v.rpm * 100)), w - 130, h * 0.58); g.fillStyle = FAINT; g.font = `600 22px ${FONT}`; g.fillText('km/h', 130, h * 0.83); g.fillText('% REVS', w - 130, h * 0.83);
}
function bikeDash(g: CanvasRenderingContext2D, v: Reading) {
  const { width: w, height: h } = g.canvas; g.fillStyle = '#06090d'; g.fillRect(0, 0, w, h); g.fillStyle = '#18222c'; g.fillRect(30, 26, w - 60, 40); g.fillStyle = v.rpm > 0.85 ? '#ff3b30' : CYAN; g.fillRect(30, 26, (w - 60) * Math.min(1, v.rpm), 40); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = INK; g.font = `700 190px ${FONT}`; g.fillText(String(Math.round(Math.abs(v.speed) * 3.6)), w * 0.42, h * 0.6); g.fillStyle = FAINT; g.font = `600 34px ${FONT}`; g.fillText('km/h', w * 0.42, h * 0.9); g.fillStyle = CYAN; g.font = `700 120px ${FONT}`; g.fillText(gearOf(v, false), w * 0.85, h * 0.62);
}
/** The letter between a hybrid's dials. */
function gearMark(g: CanvasRenderingContext2D, v: Reading) { const { width: w, height: h } = g.canvas; g.fillStyle = '#07090c'; g.fillRect(0, 0, w, h); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = v.charge < -0.02 ? MINT : INK; g.font = `700 420px ${FONT}`; g.fillText(gearOf(v), w / 2, h / 2 + 20); }
/** A hybrid's left dial: charging in the first quarter, then power. */
function powerFace(): THREE.Texture {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d')!, a = (f: number) => Math.PI * (5 / 6) + f * (4 / 3) * Math.PI; g.fillStyle = '#07090c'; g.fillRect(0, 0, 256, 256); g.lineWidth = 16; for (const [x, y, col] of [[0, 0.24, '#1f9a72'], [0.26, 0.62, '#1c74a8'], [0.63, 1, '#c9d2dc']] as const) { g.strokeStyle = col; g.beginPath(); g.arc(128, 128, 104, a(x), a(y)); g.stroke(); }
  g.fillStyle = INK; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 25px ${FONT}`; for (const [f, t] of [[0.09, 'CHG'], [0.44, 'ECO'], [0.8, 'PWR']] as const) g.fillText(t, 128 + Math.cos(a(f)) * 66, 128 + Math.sin(a(f)) * 66); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
/** The centre screen: a clock, a radio station and a row of buttons, drawn once. */
function screen(y: number, wide = false, electric = false): THREE.Mesh {
  const c = document.createElement('canvas'); c.width = 512; c.height = 288; const g = c.getContext('2d')!; g.fillStyle = '#0b1626'; g.fillRect(0, 0, 512, 288); g.fillStyle = '#16304f'; g.fillRect(16, 16, 230, 196); g.fillRect(262, 16, 234, 196);
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#eaf2ff'; g.font = '700 58px "Chakra Petch", Arial, sans-serif'; g.fillText(electric ? '82%' : '98.5', 131, 92); g.font = '500 24px "IBM Plex Sans", Arial, sans-serif'; g.fillStyle = '#8fb4dd'; g.fillText(electric ? 'BATTERY' : 'STRAITS FM', 131, 150);
  g.strokeStyle = '#19e6ff'; g.lineWidth = 7; g.beginPath(); g.moveTo(290, 180); g.lineTo(350, 128); g.lineTo(404, 138); g.lineTo(470, 48); g.stroke(); g.fillStyle = '#ffffff'; g.beginPath(); g.arc(404, 138, 11, 0, Math.PI * 2); g.fill();
  for (let k = 0; k < 5; k++) { g.fillStyle = k ? '#1c3350' : '#19e6ff'; g.fillRect(16 + k * 98, 230, 86, 42); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const m = new THREE.Mesh(new THREE.PlaneGeometry(wide ? 0.375 : 0.24, wide ? 0.195 : 0.135), new THREE.MeshBasicMaterial({ map: t })); m.position.set(0, y, -0.6745); m.rotation.x = -0.12; return m;
}
/** A dial's face: ticks and numbers round 240 degrees from the bottom left, the red zone, and a small label. */
function dialFace(max: number, step: number, red: number, label: string): THREE.Texture {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d')!, mid = 128, a = (v: number) => Math.PI * (5 / 6) + (v / max) * (4 / 3) * Math.PI;
  g.fillStyle = '#07090c'; g.fillRect(0, 0, 256, 256);
  if (red < max) { g.strokeStyle = '#d0302a'; g.lineWidth = 14; g.beginPath(); g.arc(mid, mid, 108, a(red), a(max)); g.stroke(); }
  g.strokeStyle = '#e8ecf2'; g.fillStyle = '#e8ecf2'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '600 26px "Chakra Petch", Arial, sans-serif';
  for (let v = 0; v <= max + 1e-6; v += step / 2) { const big = Math.abs(v / step - Math.round(v / step)) < 1e-6, t = a(v), r0 = big ? 92 : 100; g.lineWidth = big ? 5 : 2; g.beginPath(); g.moveTo(mid + Math.cos(t) * r0, mid + Math.sin(t) * r0); g.lineTo(mid + Math.cos(t) * 114, mid + Math.sin(t) * 114); g.stroke();
    if (big && (max <= 12 || Math.round(v) % (step * 2) === 0)) g.fillText(String(Math.round(v)), mid + Math.cos(t) * 72, mid + Math.sin(t) * 72); }
  g.font = '500 18px "IBM Plex Sans", Arial, sans-serif'; g.fillStyle = '#9aa3b0'; g.fillText(label, mid, mid + 52);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

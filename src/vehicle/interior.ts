import * as THREE from 'three';
import { LAMPS, type Lamp } from './damage.ts';
import { Airbags } from './airbag.ts';
import { drawLamps } from '../ui/lamps.ts';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { VehicleSpec } from './spec.ts';
import { matt } from '../core/surface.ts';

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
  private wheel = new THREE.Group();
  private needles: THREE.Group[] = [];
  private band!: HTMLCanvasElement; private bandTex!: THREE.CanvasTexture;
  private top = 8000;

  constructor(spec: VehicleSpec) {
    const base = -spec.cgHeight, at = (h: number) => base + h;
    const parts: Record<'plastic' | 'soft' | 'hide' | 'trim' | 'lining' | 'metal' | 'glow' | 'red', THREE.BufferGeometry[]> = { plastic: [], soft: [], hide: [], trim: [], lining: [], metal: [], glow: [], red: [] };
    const put = (to: keyof typeof parts, g: THREE.BufferGeometry, x: number, y: number, z: number, pitch = 0, yaw = 0, roll = 0) => { g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(pitch, yaw, roll, 'YXZ'))); g.translate(x, at(y), z); parts[to].push(g.index ? g.toNonIndexed() : g); };
    const box = (to: keyof typeof parts, w: number, h: number, d: number, x: number, y: number, z: number, pitch = 0, yaw = 0, roll = 0) => put(to, new THREE.BoxGeometry(w, h, d), x, y, z, pitch, yaw, roll);
    const disc = (to: keyof typeof parts, r: number, d: number, x: number, y: number, z: number, seg = 16) => put(to, new THREE.CylinderGeometry(r, r, d, seg).rotateX(Math.PI / 2), x, y, z);
    const D = 0.37; // the driver sits right of centre
    this.top = Math.ceil(spec.redline / 1000 + 0.5) * 1000;

    // Dashboard: a long top that runs under the windscreen, a soft-touch band across the front with a seam under it, a lower face, and the
    // glovebox on the passenger's side.
    box('plastic', 1.46, 0.2, 0.36, 0, 0.86, -0.78, -0.22); box('hide', 1.44, 0.11, 0.07, 0, 0.75, -0.6, 0.12); box('trim', 1.44, 0.008, 0.075, 0, 0.705, -0.596, 0.12);
    box('plastic', 1.4, 0.3, 0.06, 0, 0.56, -0.63); box('trim', 0.46, 0.006, 0.01, -0.33, 0.63, -0.598); box('trim', 0.006, 0.16, 0.01, -0.56, 0.55, -0.598); box('trim', 0.006, 0.16, 0.01, -0.1, 0.55, -0.598); box('metal', 0.08, 0.015, 0.012, -0.33, 0.61, -0.597);
    // Instrument cluster under a hood, behind the wheel: two round dials either side of a small screen.
    box('plastic', 0.35, 0.028, 0.17, D, 1.05, -0.63, -0.06); box('plastic', 0.34, 0.19, 0.03, D, 0.962, -0.606, -0.15); for (const s of [-1, 1]) box('plastic', 0.012, 0.18, 0.15, D + s * 0.169, 0.965, -0.625);
    box('glow', 0.034, 0.05, 0.005, D, 0.965, -0.584, -0.15);
    // Air vents: a long slot across the passenger's side, a pair in the middle, a round one at each end.
    box('metal', 0.5, 0.012, 0.02, -0.38, 0.815, -0.585); box('plastic', 0.5, 0.04, 0.02, -0.38, 0.79, -0.588);
    for (const x of [-0.07, 0.07]) { box('plastic', 0.1, 0.06, 0.02, x, 0.81, -0.588); for (const y of [0.795, 0.81, 0.825]) box('metal', 0.09, 0.004, 0.022, x, y, -0.585); }
    for (const x of [-0.63, 0.63]) { disc('plastic', 0.04, 0.02, x, 0.81, -0.585); disc('metal', 0.028, 0.025, x, 0.81, -0.583); }
    // The screen that stands on the dashboard, and the climate controls under it: two knobs, a row of buttons and the hazard switch.
    box('plastic', 0.26, 0.155, 0.025, 0, 1.01, -0.69, -0.12); this.group.add(screen(at(1.01)));
    box('trim', 0.34, 0.1, 0.03, 0, 0.7, -0.585); for (const x of [-0.12, 0.12]) { disc('metal', 0.026, 0.03, x, 0.7, -0.565); disc('plastic', 0.018, 0.035, x, 0.7, -0.562); }
    for (let k = 0; k < 4; k++) box('plastic', 0.03, 0.018, 0.012, -0.05 + k * 0.033, 0.72, -0.566); box('red', 0.03, 0.018, 0.012, 0, 0.68, -0.566);
    // Centre console: gear selector in a trimmed surround, cup holders, the parking brake switch and an arm rest.
    box('plastic', 0.24, 0.26, 0.95, 0, 0.5, -0.08); box('trim', 0.22, 0.012, 0.3, 0, 0.635, -0.25); box('metal', 0.022, 0.1, 0.022, 0, 0.69, -0.22, 0.15); box('soft', 0.05, 0.06, 0.07, 0, 0.75, -0.215);
    for (const z of [-0.02, 0.07]) put('plastic', new THREE.CylinderGeometry(0.035, 0.035, 0.02, 14), 0.04, 0.635, z); box('plastic', 0.03, 0.012, 0.04, -0.06, 0.64, 0.02); box('hide', 0.2, 0.07, 0.3, 0, 0.66, 0.28);
    // Seats: two in front with side bolsters and a head rest on posts, a bench behind with three head rests.
    for (const x of [-D, D]) { box('hide', 0.5, 0.13, 0.52, x, 0.43, 0.22); for (const s of [-1, 1]) box('hide', 0.07, 0.07, 0.48, x + s * 0.22, 0.5, 0.22);
      box('hide', 0.5, 0.62, 0.13, x, 0.79, 0.52, -0.22); for (const s of [-1, 1]) box('hide', 0.07, 0.5, 0.15, x + s * 0.22, 0.79, 0.5, -0.22); box('hide', 0.26, 0.17, 0.09, x, 1.22, 0.63, -0.12); for (const s of [-1, 1]) box('metal', 0.012, 0.08, 0.012, x + s * 0.07, 1.12, 0.6); }
    box('hide', 1.32, 0.13, 0.5, 0, 0.45, 1.05); box('hide', 1.32, 0.55, 0.13, 0, 0.77, 1.33, -0.25); for (const x of [-0.46, 0, 0.46]) box('hide', 0.24, 0.13, 0.08, x, 1.14, 1.4, -0.15);
    // Door cards: an arm rest, the pull handle, window switches, a door pocket, a speaker and a chrome opening lever.
    for (const s of [-1, 1]) { box('trim', 0.05, 0.48, 2.05, s * 0.73, 0.69, 0.18); box('hide', 0.035, 0.12, 1.9, s * 0.705, 0.82, 0.18); box('plastic', 0.09, 0.05, 0.9, s * 0.69, 0.75, -0.1);
      for (const z of [-0.35, 0.75]) { box('metal', 0.02, 0.025, 0.11, s * 0.7, 0.86, z); box('plastic', 0.05, 0.02, 0.15, s * 0.68, 0.775, z + 0.25); }
      box('plastic', 0.06, 0.12, 0.7, s * 0.69, 0.5, -0.12); for (const z of [-0.55, 0.68]) put('plastic', new THREE.CylinderGeometry(0.07, 0.07, 0.02, 18).rotateZ(Math.PI / 2), s * 0.705, 0.59, z); }
    // Sun visors folded up against the roof lining, a grab handle over each door, and the floor.
    for (const x of [-D, D]) box('lining', 0.36, 0.022, 0.17, x, 1.39, -0.06, 0.06); for (const s of [-1, 1]) box('plastic', 0.02, 0.03, 0.18, s * 0.64, 1.29, 0.25);
    box('plastic', 1.4, 0.02, 2.1, 0, 0.3, 0.18);
    // Accelerator and brake under the dashboard.
    box('metal', 0.07, 0.11, 0.015, D + 0.08, 0.42, -0.55, -0.6); box('metal', 0.12, 0.06, 0.015, D - 0.08, 0.44, -0.55, -0.6);
    const mats = { plastic: matt({ color: 0x34353a }), hide: matt({ color: 0xb79f7a }, 0.6), soft: matt({ color: 0x45464c }), trim: matt({ color: 0x47484d }), lining: matt({ color: 0xc4c0b8 }),
      metal: new THREE.MeshStandardMaterial({ color: 0x9aa0a7, metalness: 0.8, roughness: 0.35 }), glow: new THREE.MeshBasicMaterial({ color: 0x1a4a6e }), red: new THREE.MeshBasicMaterial({ color: 0xb02020 }) };
    for (const k of Object.keys(parts) as (keyof typeof parts)[]) if (parts[k].length) { const g = mergeGeometries(parts[k]); g.computeVertexNormals(); this.group.add(new THREE.Mesh(g, mats[k])); }

    // The two dials: printed faces behind a chrome ring, and needles that swing round from the bottom left.
    const tilt = 0.15, needle = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 0.5, 0.1) });
    const dial = (x: number, max: number, step: number, red: number, label: string) => {
      const face = new THREE.Mesh(new THREE.CircleGeometry(0.052, 32), new THREE.MeshBasicMaterial({ map: dialFace(max, step, red, label) })); face.position.set(x, at(0.965), -0.5845); face.rotation.x = -tilt; this.group.add(face);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.0535, 0.0035, 6, 32), mats.metal); ring.position.copy(face.position); ring.rotation.x = -tilt; this.group.add(ring);
      const tilted = new THREE.Group(); tilted.position.set(x, at(0.965), -0.583); tilted.rotation.x = -tilt; const pivot = new THREE.Group(); tilted.add(pivot);
      pivot.add(new THREE.Mesh(new THREE.BoxGeometry(0.0035, 0.045, 0.002).translate(0, 0.018, 0), needle), new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.004, 10).rotateX(Math.PI / 2), mats.plastic));
      this.group.add(tilted); this.needles.push(pivot); };
    dial(D + 0.078, this.top / 1000, 1, spec.redline / 1000, 'x1000 rpm'); dial(D - 0.078, 240, 20, 999, 'km/h');
    this.gauges(0, 0);
    // The warning lamps in a band under the dials; dark until damage lights one.
    const band = document.createElement('canvas'); band.width = 512; band.height = 64; this.band = band; this.bandTex = new THREE.CanvasTexture(band); this.bandTex.colorSpace = THREE.SRGBColorSpace;
    const tell = new THREE.Mesh(new THREE.PlaneGeometry(0.21, 0.02625), new THREE.MeshBasicMaterial({ map: this.bandTex })); tell.position.set(D, at(0.965) - 0.069, -0.5735); tell.rotation.x = -tilt; this.group.add(tell);
    this.lamps(Object.fromEntries(LAMPS.map(k => [k, false])) as Record<Lamp, boolean>);

    // Sized and placed so that the dials show between the hub and the top of the rim (tests/crumple.test.ts checks the line of sight).
    // Steering wheel: a slim rim, three spokes, a horn pad and buttons on the spokes, tilted towards the driver; it turns with the front wheels.
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.197, 0.014, 12, 48), mats.soft), hub = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.072, 0.045, 24).rotateX(Math.PI / 2).scale(1.1, 0.78, 1), mats.plastic); this.wheel.add(rim, hub);
    for (const a of [Math.PI * 7 / 6, -Math.PI / 6, -Math.PI / 2]) { const sp = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.034, 0.016), mats.plastic); sp.position.set(Math.cos(a) * 0.12, Math.sin(a) * 0.12, 0.005); sp.rotation.z = a; this.wheel.add(sp); }
    for (const sx of [-1, 1]) for (let k = 0; k < 2; k++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.012, 0.006), mats.metal); b.position.set(sx * 0.105, -0.07 + k * 0.022, 0.018); this.wheel.add(b); }
    const column = new THREE.Group(); column.position.set(D, at(0.878), -0.42); column.rotation.x = -0.42; column.add(this.wheel);
    const shroud = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.09, 0.22), mats.plastic); shroud.position.z = -0.12; column.add(shroud);
    for (const sx of [-1, 1]) { const stalk = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.014, 0.014), mats.plastic); stalk.position.set(sx * 0.11, 0.01, -0.06); column.add(stalk); }
    const pop = new THREE.Group(); pop.position.set(-0.36, at(0.93), -0.56); pop.rotation.x = -0.35; pop.add(this.bags.passenger); column.add(this.bags.driver); this.group.add(column, pop);

    // The rear-view mirror on the windscreen, on a short stem from the roof; its glass faces back towards the driver.
    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.075, 0.035), mats.plastic); housing.position.set(0, at(1.31), -0.2); housing.rotation.set(0.08, -0.12, 0); this.group.add(housing);
    const stem = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.08, 0.02), mats.plastic); stem.position.set(0, at(1.375), -0.21); this.group.add(stem);
    this.mirror = new THREE.Mesh(new THREE.PlaneGeometry(0.235, 0.062), new THREE.MeshBasicMaterial({ color: 0x5a6670 })); this.mirror.position.z = 0.018; housing.add(this.mirror);

    this.eye = new THREE.Vector3(D, at(1.17), 0.3);
    this.group.visible = false;
  }
  /** steer: the front wheels' angle; the steering wheel turns about fourteen times as far, up to one and a half turns. */
  update(steer: number) { this.wheel.rotation.z = Math.max(-9.4, Math.min(9.4, -steer * 14)); }
  /** Lights the cluster's warning lamps. */
  lamps(on: Record<Lamp, boolean>, red = true) { const g = this.band.getContext('2d'); if (!g) return; drawLamps(g, this.band.width, this.band.height, on, red); this.bandTex.needsUpdate = true; }
  /** The needles: speed in metres per second and engine speed. Each sweeps 240 degrees clockwise from the bottom left. */
  gauges(speed: number, rpm: number) {
    const swing = (f: number) => (2 / 3) * Math.PI - Math.max(0, Math.min(1, f)) * (4 / 3) * Math.PI;
    this.needles[0].rotation.z = swing(rpm / this.top); this.needles[1].rotation.z = swing((Math.abs(speed) * 3.6) / 240);
  }
}

/** The centre screen: a clock, a radio station and a row of buttons, drawn once. */
function screen(y: number): THREE.Mesh {
  const c = document.createElement('canvas'); c.width = 512; c.height = 288; const g = c.getContext('2d')!; g.fillStyle = '#0b1626'; g.fillRect(0, 0, 512, 288); g.fillStyle = '#16304f'; g.fillRect(16, 16, 230, 196); g.fillRect(262, 16, 234, 196);
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#eaf2ff'; g.font = '700 58px "Chakra Petch", Arial, sans-serif'; g.fillText('98.5', 131, 92); g.font = '500 24px "IBM Plex Sans", Arial, sans-serif'; g.fillStyle = '#8fb4dd'; g.fillText('STRAITS FM', 131, 150);
  g.strokeStyle = '#19e6ff'; g.lineWidth = 7; g.beginPath(); g.moveTo(290, 180); g.lineTo(350, 128); g.lineTo(404, 138); g.lineTo(470, 48); g.stroke(); g.fillStyle = '#ffffff'; g.beginPath(); g.arc(404, 138, 11, 0, Math.PI * 2); g.fill();
  for (let k = 0; k < 5; k++) { g.fillStyle = k ? '#1c3350' : '#19e6ff'; g.fillRect(16 + k * 98, 230, 86, 42); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const m = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.135), new THREE.MeshBasicMaterial({ map: t })); m.position.set(0, y, -0.6745); m.rotation.x = -0.12; return m;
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

import * as THREE from 'three';
import type { Post } from '@thebooleanjulian/world/game/solids.ts';
import { matt } from '@thebooleanjulian/world/core/surface.ts';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { FLAG } from '@thebooleanjulian/world/game/netfile.ts';
import { frameAt, levelAt, LANE, lanesAt, MARGIN } from '@thebooleanjulian/world/roads/strip.ts';
import { charge, dollars, type Gantry } from './erp.ts';
import { PCU, SLOT } from './erp-rates.ts';

const BEAM = 6.2;
/** LTA's ERP blue, as on the road markings and signs; our pick of the shade. */
const BLUE = '#1f4fa8';
const canvas = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')!] as const; };
const texture = (c: HTMLCanvasElement) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };

/** The blue ERP box in the middle of the gantry: white ERP letters over a black LED window that shows the time in amber. */
function erpBox(clock: string): THREE.CanvasTexture {
  const [c, g] = canvas(256, 128); g.fillStyle = BLUE; g.fillRect(0, 0, 256, 128); g.strokeStyle = '#dfe6f2'; g.lineWidth = 4; g.strokeRect(3, 3, 250, 122);
  g.fillStyle = '#ffffff'; g.font = "700 46px 'Chakra Petch', sans-serif"; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('E R P', 128, 38);
  for (const x of [30, 226]) { g.fillStyle = '#ff9a1a'; g.beginPath(); g.arc(x, 38, 6, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = '#07080a'; g.fillRect(36, 70, 184, 44); g.fillStyle = '#ff7a1a'; g.font = "700 30px 'JetBrains Mono', monospace"; g.fillText(clock, 128, 93); return texture(c);
}
/** The LED rate board on top: a motorcycle and its rate, the half-hour the rates hold for, and a car and its rate. Blank while it charges nothing. */
function rateBoard(car: number, band: string): THREE.CanvasTexture {
  const [c, g] = canvas(512, 64); g.fillStyle = '#050607'; g.fillRect(0, 0, 512, 64); if (car <= 0) return texture(c);
  const glow = (col: string) => { g.fillStyle = col; g.strokeStyle = col; g.shadowColor = col; g.shadowBlur = 6; };
  glow('#e8e8e8'); g.lineWidth = 3; g.beginPath(); g.arc(18, 42, 8, 0, Math.PI * 2); g.arc(48, 42, 8, 0, Math.PI * 2); g.stroke(); g.fillRect(20, 26, 24, 8); g.fillRect(36, 20, 10, 6); // a motorcycle
  glow('#ffb020'); g.font = "700 30px 'JetBrains Mono', monospace"; g.textBaseline = 'middle'; g.textAlign = 'left'; g.fillText(dollars(car * PCU.motorcycle), 64, 34);
  glow('#3cff6a'); g.textAlign = 'center'; g.font = "700 26px 'JetBrains Mono', monospace"; g.fillText(band, 268, 34);
  glow('#e8e8e8'); g.fillRect(392, 30, 40, 12); g.fillRect(400, 20, 24, 12); g.fillStyle = '#050607'; g.fillRect(404, 23, 16, 6); glow('#e8e8e8'); g.beginPath(); g.arc(402, 44, 5, 0, Math.PI * 2); g.arc(424, 44, 5, 0, Math.PI * 2); g.fill(); // a car
  glow('#ffb020'); g.textAlign = 'right'; g.font = "700 30px 'JetBrains Mono', monospace"; g.fillText(dollars(car), 504, 34); return texture(c);
}
/** The white warning triangle with a red border and an R, either side of the ERP box. */
function triangle(): THREE.CanvasTexture {
  const [c, g] = canvas(128, 112); g.fillStyle = '#f4f4f2'; g.fillRect(0, 0, 128, 112);
  g.fillStyle = '#d32020'; g.beginPath(); g.moveTo(64, 8); g.lineTo(122, 104); g.lineTo(6, 104); g.closePath(); g.fill();
  g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(64, 30); g.lineTo(104, 96); g.lineTo(24, 96); g.closePath(); g.fill();
  g.fillStyle = '#d32020'; g.font = "700 42px 'Chakra Petch', sans-serif"; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('R', 64, 74); return texture(c);
}
/** The half-hour a rate holds for, as the board shows it: "17:30-18:00". */
function band(minutes: number) { const a = Math.floor(minutes / SLOT) * SLOT, f = (m: number) => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; return `${f(a)}-${f(a + SLOT)}`; }
/** The feet of every gantry, both frames of a pair, for a car to hit. */
export function gantryPosts(list: Gantry[]): Post[] { return list.flatMap(q => [q, secondFrame(q)].flatMap(f => f ? [-1, 1].map(u => { const w = (f.half + 1.5) * u; return { x: f.x - f.tz * w, y: f.y - 0.5, z: f.z + f.tx * w, r: 0.36, tall: 8 }; }) : [])); }
/** The clock as the ERP box shows it: "3:49 PM". */
function clock(minutes: number) { const h = Math.floor(minutes / 60) % 24, m = minutes % 60; return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; }
/** The oval painted in each lane before a charging point since October 2026, ahead of ERP 2. The text faces the driver coming up to it. */
function oval(): THREE.CanvasTexture {
  const [c, g] = canvas(128, 256); g.fillStyle = BLUE; g.beginPath(); g.ellipse(64, 128, 58, 122, 0, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#ffffff'; g.lineWidth = 6; g.stroke(); g.fillStyle = '#ffffff'; g.font = "700 44px 'Chakra Petch', sans-serif"; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.save(); g.translate(64, 128); g.scale(1, 2.2); g.fillText('ERP', 0, 0); g.restore(); return texture(c);
}
/** The "ERP Charge Zone" sign at the start of each charging point. Its look is our guess from LTA's description. */
function zone(): THREE.CanvasTexture {
  const [c, g] = canvas(256, 192); g.fillStyle = '#ffffff'; g.fillRect(0, 0, 256, 192); g.strokeStyle = BLUE; g.lineWidth = 10; g.strokeRect(5, 5, 246, 182);
  g.fillStyle = BLUE; g.beginPath(); g.ellipse(128, 66, 70, 38, 0, 0, Math.PI * 2); g.fill(); g.fillStyle = '#ffffff'; g.font = "700 40px 'Chakra Petch', sans-serif"; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('ERP', 128, 68);
  g.fillStyle = BLUE; g.font = "700 34px 'Chakra Petch', sans-serif"; g.fillText('CHARGE ZONE', 128, 146); return texture(c);
}

/** Metres from the first gantry, with the charges, to the second, which reads the vehicle again as it leaves. */
export const SECOND = 14;
/** Where a gantry's second frame stands: square across the road a little further on. None where the road ends or goes into a tunnel first. */
export function secondFrame(q: Gantry): { x: number; y: number; z: number; tx: number; tz: number; half: number } | null {
  const st = q.strip, s = q.s + SECOND; if (s > st.s[st.n - 1] - 4) return null; const roof = (m: number) => (st.flags?.[Math.max(0, st.s.findIndex(v => v >= m))] ?? 0) & FLAG.roof; if (roof(s) && !roof(q.s)) return null;
  const f = frameAt(st, s); return { x: f.x, y: f.y, z: f.z, tx: f.tx, tz: f.tz, half: f.half };
}

/** The gantries, after the ones on Singapore's roads: a round grey post outside each barrier, and across the road a deep white beam of
 * box panels over a lower white rail, with a reader hanging over each lane. In the middle, the blue ERP box with its clock, the LED rate
 * board above it and a red R triangle either side. One that charges has a Charge Zone sign and ovals in the lanes before it; one that
 * LTA doesn't list stands with its boards dark. */
export class ErpGantries {
  readonly group = new THREE.Group();
  private faces: { g: Gantry; box: THREE.MeshBasicMaterial; board: THREE.MeshBasicMaterial }[] = []; private shared?: THREE.Texture;
  constructor(gantries: Gantry[]) {
    const white = matt({ color: 0xeef0f0 }), seam = matt({ color: 0xb4b9be }), grey = matt({ color: 0x9aa1a8 }), dark = matt({ color: 0x2a2f36 }), lens = new THREE.MeshBasicMaterial({ color: 0x223044 });
    const sign = new THREE.MeshBasicMaterial({ map: zone(), toneMapped: false }), warn = new THREE.MeshBasicMaterial({ map: triangle() }), paint = new THREE.MeshBasicMaterial({ map: oval(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, toneMapped: false });
    const marks: THREE.Matrix4[] = [], turn = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1);
    for (const q of gantries) {
      const g = new THREE.Group(), wide = q.half * 2 + 2.6, add = (geo: THREE.BufferGeometry, mat: THREE.Material | THREE.Material[], x: number, y: number, z = 0) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.castShadow = true; g.add(o); return o; };
      const top = BEAM + 0.95; // the middle of the deep beam
      // Posts: round, grey, on a plinth, a little taller than the beam, with a bracket out to it.
      for (const x of [-wide / 2 - 0.2, wide / 2 + 0.2]) { add(new THREE.CylinderGeometry(0.32, 0.36, top + 1.0, 14), grey, x, (top + 1.0) / 2 - 0.3); add(new THREE.BoxGeometry(1.0, 0.35, 1.0), dark, x, -0.2); add(new THREE.CylinderGeometry(0.4, 0.4, 0.12, 14), grey, x, top + 0.75); }
      // The deep beam: white box panels with grey seams between them, and the lower rail under it, set back a little.
      add(new THREE.BoxGeometry(wide + 0.9, 1.3, 0.9), white, 0, top); for (let x = -wide / 2; x <= wide / 2 + 0.01; x += 2.4) add(new THREE.BoxGeometry(0.06, 1.32, 0.92), seam, x, top);
      add(new THREE.BoxGeometry(wide + 0.9, 0.08, 0.95), seam, 0, top - 0.66);
      add(new THREE.BoxGeometry(wide + 0.4, 0.5, 0.6), white, 0, BEAM - 0.05, 0.25); for (let x = -wide / 2 + 1.2; x < wide / 2; x += 2.4) add(new THREE.BoxGeometry(0.05, 0.52, 0.62), seam, x, BEAM - 0.05, 0.25);
      // A reader over each lane: a grey box with a dark lens, hanging from the rail.
      for (let x = -q.half + 1.8; x < q.half - 1; x += LANE) { add(new THREE.BoxGeometry(0.62, 0.28, 0.42), grey, x, BEAM - 0.45, 0.25); add(new THREE.CylinderGeometry(0.13, 0.15, 0.08, 12), lens, x, BEAM - 0.62, 0.25); add(new THREE.BoxGeometry(0.06, 0.2, 0.06), dark, x, BEAM - 0.23, 0.25); }
      // The blue ERP box with its clock, the rate board above it, and the R triangles either side, all facing the drivers coming up.
      const box = new THREE.MeshBasicMaterial({ map: erpBox(''), toneMapped: false }), board = new THREE.MeshBasicMaterial({ map: rateBoard(0, ''), toneMapped: false });
      add(new THREE.BoxGeometry(3.4, 1.7, 0.3), [dark, dark, dark, dark, box, dark], 0, top + 0.05, 0.6);
      add(new THREE.BoxGeometry(4.6, 0.6, 0.25), [dark, dark, dark, dark, board, dark], 0, top + 1.25, 0.2); add(new THREE.BoxGeometry(0.12, 0.6, 0.12), grey, -1.6, top + 0.8, 0.2); add(new THREE.BoxGeometry(0.12, 0.6, 0.12), grey, 1.6, top + 0.8, 0.2);
      for (const x of [-3.4, 3.4]) if (Math.abs(x) < wide / 2 - 0.8) add(new THREE.PlaneGeometry(1.15, 1.0), warn, x, top + 0.02, 0.46);
      this.faces.push({ g: q, box, board });
      if (q.group) {
        add(new THREE.BoxGeometry(0.12, 2.6, 0.12), grey, -wide / 2 - 0.9, 1.3, -1); add(new THREE.BoxGeometry(1.5, 1.12, 0.08), [dark, dark, dark, dark, sign, dark], -wide / 2 - 0.9, 2.9, -1);
        // Three ovals in each lane on an expressway, two on a slip road, ending just before the gantry.
        const st = q.strip;
        for (const d of st.kind === 'carriageway' ? [16, 36, 56] : [16, 36]) { const s = q.s - d; if (s < 5) continue; const f = frameAt(st, s), n = lanesAt(st, s); turn.setFromAxisAngle(up, Math.atan2(-f.tx, -f.tz));
          for (let k = 0; k < n; k++) { const lat = f.half - MARGIN - (k + 0.5) * LANE; const mx = f.x - f.tz * lat, mz = f.z + f.tx * lat; marks.push(new THREE.Matrix4().compose(new THREE.Vector3(mx, levelAt(st, f, mx, mz) + 0.04, mz), turn, one)); } }
      }
      g.position.set(q.x, q.y, q.z); g.rotation.y = Math.atan2(-q.tx, -q.tz); this.group.add(g);
    }
    // The second frame of each pair: the same posts and white beam, no boards, with a reader and a camera over each lane. Merged, so a pair costs little more than one.
    for (const q of gantries) { const f = secondFrame(q); if (!f) continue; const top = BEAM + 0.95, wide = f.half * 2 + 2.6, parts = new Map<THREE.Material, THREE.BufferGeometry[]>(), put = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z = 0) => { geo.translate(x, y, z); parts.set(mat, [...(parts.get(mat) ?? []), geo]); };
      for (const x of [-wide / 2 - 0.2, wide / 2 + 0.2]) { put(new THREE.CylinderGeometry(0.32, 0.36, top + 1.0, 14), grey, x, (top + 1.0) / 2 - 0.3); put(new THREE.BoxGeometry(1.0, 0.35, 1.0), dark, x, -0.2); }
      put(new THREE.BoxGeometry(wide + 0.9, 1.0, 0.8), white, 0, top); for (let x = -wide / 2; x <= wide / 2 + 0.01; x += 2.4) put(new THREE.BoxGeometry(0.06, 1.02, 0.82), seam, x, top);
      for (let x = -f.half + 1.8; x < f.half - 1; x += LANE) { put(new THREE.BoxGeometry(0.62, 0.28, 0.42), grey, x, top - 0.7); put(new THREE.CylinderGeometry(0.13, 0.15, 0.08, 12), dark, x, top - 0.87); put(new THREE.BoxGeometry(0.2, 0.18, 0.42), dark, x + 0.6, top - 0.66, 0.3); }
      const g = new THREE.Group(); for (const [mat, geos] of parts) { const m = new THREE.Mesh(mergeGeometries(geos), mat); m.castShadow = true; g.add(m); } g.position.set(f.x, f.y, f.z); g.rotation.y = Math.atan2(-f.tx, -f.tz); this.group.add(g); }
    const ovals = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.7, 3.6).rotateX(-Math.PI / 2), paint, Math.max(1, marks.length)); ovals.count = marks.length; marks.forEach((x, i) => ovals.setMatrixAt(i, x)); ovals.frustumCulled = false; ovals.renderOrder = 1; this.group.add(ovals);
  }
  /** Draws only the gantries within `draw` metres. */
  update(x: number, z: number, draw: number) { for (const g of this.group.children) if (!(g instanceof THREE.InstancedMesh)) g.visible = Math.abs(g.position.x - x) < draw && Math.abs(g.position.z - z) < draw; }
  /** Shows the charges for this time of day, in minutes after midnight. */
  time(minutes: number) {
    // Every ERP box shows the same clock, so they share one picture; each rate board shows its own gantry's rates.
    this.shared?.dispose(); const shown = this.shared = erpBox(clock(minutes)), slot = band(minutes);
    for (const f of this.faces) { f.box.map = shown; f.box.needsUpdate = true; f.board.map?.dispose(); f.board.map = rateBoard(charge(f.g, minutes), slot); f.board.needsUpdate = true; }
  }
}

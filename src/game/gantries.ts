import * as THREE from 'three';
import { frameAt, LANE, lanesAt, MARGIN } from '../roads/strip.ts';
import { charge, dollars, type Gantry } from './erp.ts';

const BEAM = 6.2;
/** LTA's ERP blue, as on the road markings and signs; our pick of the shade. */
const BLUE = '#1f4fa8';
const canvas = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')!] as const; };
const texture = (c: HTMLCanvasElement) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };

/** The rate board on the gantry: a blue band with ERP over an amber LED charge. */
function panel(text: string, live: boolean): THREE.CanvasTexture {
  const [c, g] = canvas(256, 128); g.fillStyle = '#07080c'; g.fillRect(0, 0, 256, 128); g.fillStyle = BLUE; g.fillRect(0, 0, 256, 40);
  g.fillStyle = '#ffffff'; g.font = "700 30px 'Chakra Petch', sans-serif"; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('ERP', 128, 21);
  g.fillStyle = live ? '#ffb020' : '#5a4a2a'; g.font = "700 50px 'JetBrains Mono', monospace"; g.fillText(text, 128, 86); return texture(c);
}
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

/** The gantries: posts outside the barriers, a truss of two beams across the road, a reader above each lane and a camera beside it.
 * One that charges has a rate board, a Charge Zone sign and ovals in the lanes before it; one that LTA doesn't list stands bare. */
export class ErpGantries {
  readonly group = new THREE.Group();
  private faces: { g: Gantry; m: THREE.MeshBasicMaterial }[] = [];
  constructor(gantries: Gantry[]) {
    const steel = new THREE.MeshLambertMaterial({ color: 0xc3c8cf }), dark = new THREE.MeshLambertMaterial({ color: 0x1c2230 }), lens = new THREE.MeshBasicMaterial({ color: 0x223044 }), cam = new THREE.MeshLambertMaterial({ color: 0xe6e8ea });
    const sign = new THREE.MeshBasicMaterial({ map: zone(), toneMapped: false }), paint = new THREE.MeshBasicMaterial({ map: oval(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, toneMapped: false });
    const marks: THREE.Matrix4[] = [], turn = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1);
    for (const q of gantries) {
      const g = new THREE.Group(), wide = q.half * 2 + 2.6, add = (geo: THREE.BufferGeometry, mat: THREE.Material | THREE.Material[], x: number, y: number, z = 0) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.castShadow = true; g.add(o); return o; };
      for (const x of [-wide / 2, wide / 2]) { add(new THREE.BoxGeometry(0.5, BEAM + 1.1, 0.5), steel, x, (BEAM + 1.1) / 2 - 0.4); add(new THREE.BoxGeometry(1, 0.3, 1), dark, x, -0.25); }
      // A truss: two beams with diagonal struts between them.
      add(new THREE.BoxGeometry(wide + 0.5, 0.32, 0.5), steel, 0, BEAM + 1.25); add(new THREE.BoxGeometry(wide + 0.5, 0.32, 0.5), steel, 0, BEAM + 0.05);
      for (let k = 0, x = -wide / 2 + 1.5; x < wide / 2 - 0.5; k++, x += 1.5) add(new THREE.BoxGeometry(0.1, 1.35, 0.1), steel, x, BEAM + 0.65).rotation.z = k % 2 ? 0.55 : -0.55;
      for (let x = -q.half + 1.8; x < q.half - 1; x += LANE) { add(new THREE.BoxGeometry(0.7, 0.32, 0.5), dark, x, BEAM - 0.25); add(new THREE.CylinderGeometry(0.15, 0.18, 0.12, 12), lens, x, BEAM - 0.45); add(new THREE.BoxGeometry(0.28, 0.26, 0.5), cam, x + 0.6, BEAM - 0.2, 0.55); }
      if (q.group) {
        const face = new THREE.MeshBasicMaterial({ map: panel('—', false), toneMapped: false }); add(new THREE.BoxGeometry(2.4, 1.2, 0.14), [dark, dark, dark, dark, face, dark], -q.half + 2.2, BEAM + 2.2); this.faces.push({ g: q, m: face });
        add(new THREE.BoxGeometry(0.12, 2.6, 0.12), steel, -wide / 2 - 0.9, 1.3, -1); add(new THREE.BoxGeometry(1.5, 1.12, 0.08), [dark, dark, dark, dark, sign, dark], -wide / 2 - 0.9, 2.9, -1);
        // Three ovals in each lane on an expressway, two on a slip road, ending just before the gantry.
        const st = q.strip;
        for (const d of st.kind === 'carriageway' ? [16, 36, 56] : [16, 36]) { const s = q.s - d; if (s < 5) continue; const f = frameAt(st, s), n = lanesAt(st, s); turn.setFromAxisAngle(up, Math.atan2(-f.tx, -f.tz));
          for (let k = 0; k < n; k++) { const lat = f.half - MARGIN - (k + 0.5) * LANE; marks.push(new THREE.Matrix4().compose(new THREE.Vector3(f.x - f.tz * lat, f.y + 0.03, f.z + f.tx * lat), turn, one)); } }
      }
      g.position.set(q.x, q.y, q.z); g.rotation.y = Math.atan2(-q.tx, -q.tz); this.group.add(g);
    }
    const ovals = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.7, 3.6).rotateX(-Math.PI / 2), paint, Math.max(1, marks.length)); ovals.count = marks.length; marks.forEach((x, i) => ovals.setMatrixAt(i, x)); ovals.frustumCulled = false; ovals.renderOrder = 1; this.group.add(ovals);
  }
  /** Shows the charges for this time of day, in minutes after midnight. */
  time(minutes: number) { for (const f of this.faces) { const v = charge(f.g, minutes); f.m.map?.dispose(); f.m.map = panel(dollars(v), v > 0); f.m.needsUpdate = true; } }
}

import * as THREE from 'three';
import { charge, dollars, type Gantry } from './erp.ts';

const BEAM = 6.4;
/** Panel on the gantry: the charge for a car right now, as the roadside boards show it. */
function panel(text: string, live: boolean): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = 256; c.height = 96; const g = c.getContext('2d')!; g.fillStyle = '#0b0e1a'; g.fillRect(0, 0, 256, 96);
  g.fillStyle = live ? '#ffc94a' : '#8a93b8'; g.font = "700 30px 'Chakra Petch', sans-serif"; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('ERP', 128, 26); g.font = "700 40px 'JetBrains Mono', monospace"; g.fillText(text, 128, 66);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
/** The gantries: two posts outside the barriers, a box beam across the road and a rate panel facing the traffic. */
export class ErpGantries {
  readonly group = new THREE.Group();
  private faces: { g: Gantry; m: THREE.MeshBasicMaterial }[] = [];
  constructor(gantries: Gantry[]) {
    const steel = new THREE.MeshLambertMaterial({ color: 0x5d6b7c }), dark = new THREE.MeshLambertMaterial({ color: 0x1c2230 }), lens = new THREE.MeshBasicMaterial({ color: 0x223044 });
    for (const q of gantries) {
      const g = new THREE.Group(), wide = q.half * 2 + 2.6, add = (geo: THREE.BufferGeometry, m: THREE.Material | THREE.Material[], x: number, y: number, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; g.add(o); return o; };
      for (const x of [-wide / 2, wide / 2]) { add(new THREE.BoxGeometry(0.45, BEAM + 0.6, 0.45), steel, x, (BEAM + 0.6) / 2 - 0.4); add(new THREE.BoxGeometry(0.9, 0.3, 0.9), dark, x, -0.25); }
      add(new THREE.BoxGeometry(wide + 0.5, 0.9, 0.7), steel, 0, BEAM + 0.2); add(new THREE.BoxGeometry(wide, 0.18, 1.1), dark, 0, BEAM - 0.35);
      for (let x = -q.half + 1.8; x < q.half - 1; x += 3.6) add(new THREE.CylinderGeometry(0.16, 0.2, 0.3, 12), lens, x, BEAM - 0.55); // readers above each lane
      const face = new THREE.MeshBasicMaterial({ map: panel('—', false), toneMapped: false }); add(new THREE.BoxGeometry(2.4, 0.9, 0.12), [dark, dark, dark, dark, dark, face], -q.half + 2.2, BEAM + 1.1, 0);
      this.faces.push({ g: q, m: face });
      g.position.set(q.x, q.y, q.z); g.rotation.y = Math.atan2(-q.tx, -q.tz); this.group.add(g);
    }
  }
  /** Shows the charges for this time of day, in minutes after midnight. */
  time(minutes: number) { for (const f of this.faces) { const v = charge(f.g, minutes); f.m.map?.dispose(); f.m.map = panel(v ? dollars(v) : '$0.00', v > 0); f.m.needsUpdate = true; } }
}

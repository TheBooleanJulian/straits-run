import * as THREE from 'three';
import { frameAt, levelAt, type Strip } from '@thebooleanjulian/world/roads/strip.ts';

function board(text: string): THREE.Texture {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 96; const g = c.getContext('2d')!; g.fillStyle = '#0b0e1a'; g.fillRect(0, 0, 1024, 96);
  for (let x = 0; x < 1024; x += 24) for (let y = 0; y < 96; y += 24) if (((x + y) / 24) % 2 === 0 && (x < 240 || x >= 768)) { g.fillStyle = '#e8ecff'; g.fillRect(x, y, 24, 24); }
  g.fillStyle = '#00e5ff'; g.font = "700 72px 'Chakra Petch', sans-serif"; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 512, 52); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
function checks(): THREE.Texture { const c = document.createElement('canvas'); c.width = 128; c.height = 32; const g = c.getContext('2d')!; for (let x = 0; x < 8; x++) for (let y = 0; y < 2; y++) { g.fillStyle = (x + y) % 2 ? '#15171c' : '#e4e4de'; g.fillRect(x * 16, y * 16, 16, 16); } const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t; }

/** An arch over the road with a chequered line under it. The posts stand outside the barriers. */
export function gate(st: Strip, s: number, text: string): THREE.Group {
  const f = frameAt(st, s), g = new THREE.Group(), wide = f.half * 2 + 3, steel = new THREE.MeshLambertMaterial({ color: 0x2a3048 }), add = (geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); g.add(o); return o; };
  for (const x of [-wide / 2, wide / 2]) add(new THREE.BoxGeometry(0.5, 8.6, 0.5), steel, x, 4.3).castShadow = true;
  const face = new THREE.MeshBasicMaterial({ map: board(text), toneMapped: false }); add(new THREE.BoxGeometry(wide, wide * 0.085, 0.4), [steel, steel, steel, steel, face, steel] as unknown as THREE.Material, 0, 8);
  const line = new THREE.PlaneGeometry(f.half * 2 - 1, 1.8).rotateX(-Math.PI / 2), paint = checks(); paint.repeat.set(Math.round(f.half / 3), 1); add(line, new THREE.MeshLambertMaterial({ map: paint, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -4 }), 0, 0.02);
  g.position.set(f.x, f.y, f.z); g.rotation.y = Math.atan2(-f.tx, -f.tz); const rise = (k: number) => levelAt(st, f, f.x - f.tz * f.half * k, f.z + f.tx * f.half * k); g.rotation.z = Math.atan2(rise(1) - rise(-1), f.half * 2); /* leans with the road */ return g;
}
export function scrap(g: THREE.Group) { g.removeFromParent(); g.traverse(o => { if (!(o instanceof THREE.Mesh)) return; o.geometry.dispose(); for (const m of [o.material].flat()) { m.map?.dispose(); m.dispose(); } }); }

import * as THREE from 'three';
/** The garage: a round room with a turntable, a gridded floor and light strips along the wall, in the game's own colours. The sun lights what stands in it, so vehicles look as they do on the road. */
export class Showroom {
  readonly group = new THREE.Group(); private table: THREE.Mesh;
  constructor(cyan: string, magenta: string) {
    const c = document.createElement('canvas'); c.width = c.height = 1024; const g = c.getContext('2d')!; g.fillStyle = '#23262e'; g.fillRect(0, 0, 1024, 1024); g.strokeStyle = 'rgba(150,170,220,.16)'; g.lineWidth = 2; for (let k = 0; k <= 32; k++) { g.beginPath(); g.moveTo(k * 32, 0); g.lineTo(k * 32, 1024); g.moveTo(0, k * 32); g.lineTo(1024, k * 32); g.stroke(); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const floor = new THREE.Mesh(new THREE.CircleGeometry(26, 64).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: t, roughness: 0.55, metalness: 0.1 })); floor.receiveShadow = true;
    this.table = new THREE.Mesh(new THREE.CircleGeometry(1, 72).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x2f333d, roughness: 0.4, metalness: 0.3 })); this.table.position.y = 0.012; this.table.receiveShadow = true;
    const wall = new THREE.Mesh(new THREE.CylinderGeometry(26, 26, 11, 64, 1, true), new THREE.MeshBasicMaterial({ color: 0x262c3a, side: THREE.BackSide, fog: false })); wall.position.y = 5.5; const roof = new THREE.Mesh(new THREE.CircleGeometry(26, 64).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x0a0c12, fog: false })); roof.position.y = 11;
    this.group.add(floor, this.table, wall, roof);
    for (const [y, col, tall] of [[1.0, cyan, 0.09], [7.4, '#dfe6f5', 0.5], [9.6, magenta, 0.09]] as const) { const s = new THREE.Mesh(new THREE.CylinderGeometry(25.9, 25.9, tall, 64, 1, true), new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(tall > 0.2 ? 0.75 : 1.2), side: THREE.BackSide, fog: false })); s.position.y = y; this.group.add(s); }
    for (const r of [0.985, 1]) { const ring = new THREE.Mesh(new THREE.RingGeometry(r - 0.006, r, 96).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: cyan })); ring.position.y = 0.4; this.table.add(ring); ring.position.y = 0.01; }
    for (let k = 0; k < 5; k++) { const l = new THREE.Mesh(new THREE.PlaneGeometry(14, 0.35).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.3, 1.35, 1.45), fog: false })); l.position.set(0, 10.6, -10 + k * 5); this.group.add(l); }
    this.group.visible = false;
  }
  /** Sizes the turntable to the vehicle. */
  fit(length: number) { const r = length / 2 + 1.1; this.table.scale.set(r, 1, r); }
}

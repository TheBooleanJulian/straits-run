import * as THREE from 'three';

/** Third-person camera that follows the car's direction of travel and looks further ahead with speed. */
export const VIEWS = ['near', 'far', 'bonnet', 'driver'] as const;
export class ChaseCamera {
  view: (typeof VIEWS)[number] = 'near';
  next() { this.view = VIEWS[(VIEWS.indexOf(this.view) + 1) % VIEWS.length]; this.fresh = true; }
  readonly camera = new THREE.PerspectiveCamera(62, 1, 0.3, 6000);
  private yaw = 0;
  private height = 0;
  private fresh = true;
  private turned = 0;
  private at = new THREE.Vector3(); private to = new THREE.Vector3();
  /** The vehicle being followed, in metres: a bus needs the camera further back and higher than a saloon. */
  size = { length: 4.6, height: 1.45 };
  snap() { this.fresh = true; }
  /** The main menu's view: ahead of the car over the lane line on its right, swaying a little, so traffic passes close on either side. The car is right of centre, clear of the menu. */
  pose(p: THREE.Vector3, facing: number, seconds: number, height: number) {
    const a = facing + Math.PI - 0.36 + Math.sin(seconds * 0.16) * 0.045, away = 5.3 + Math.max(0, this.size.length - 4.6) * 1.25, c = this.camera, aside = 1.25 * Math.min(1.25, c.aspect / 1.78);
    c.position.set(p.x + Math.sin(a) * away, p.y + height, p.z + Math.cos(a) * away); c.up.set(0, 1, 0);
    c.lookAt(p.x - Math.cos(a) * aside, p.y + 0.1, p.z + Math.sin(a) * aside);
    if (c.fov !== 46) { c.fov = 46; c.updateProjectionMatrix(); } this.fresh = true;
  }
  /** seat: for the driver's-seat view, the car's own frame and where the driver's eyes are in it. */
  update(dt: number, p: THREE.Vector3, facing: number, speed: number, look: number, ceiling: number, reversing = false, seat?: { frame: THREE.Object3D; eye: THREE.Vector3 }) {
    // Look behind the car while it backs up, with a quick swing either way.
    this.turned = this.fresh ? 0 : this.turned + ((reversing ? 1 : 0) - this.turned) * (1 - Math.exp(-dt * 7));
    if (Math.abs(this.turned - (reversing ? 1 : 0)) < 0.002) this.turned = reversing ? 1 : 0;
    const diff = Math.atan2(Math.sin(facing - this.yaw), Math.cos(facing - this.yaw));
    this.yaw = this.fresh ? facing : this.yaw + diff * (1 - Math.exp(-dt * (4 + speed * 0.09)));
    this.height = this.fresh ? p.y : this.height + (p.y - this.height) * (1 - Math.exp(-dt * 12)); this.fresh = false;
    const far = this.view === 'far', bonnet = this.view === 'bonnet', back = bonnet ? 0 : (far ? 8.6 : 5.6) + (this.size.length - 4.6) * 0.95 + Math.max(0, this.size.height - 1.8) * 1.1 + Math.min(speed, 75) * 0.022, a = this.yaw + look + this.turned * Math.PI, tall = Math.max(0, this.size.height - 1.6), nose = bonnet && this.size.length > 5.2 ? this.size.length / 2 + 0.15 : 0.55, up = bonnet ? 0.86 + tall * 0.3 : Math.min((far ? 2.9 : 1.95) + tall * 0.9, ceiling);
    if (this.view === 'driver' && seat) { seat.frame.updateMatrixWorld(); const eye = seat.frame.localToWorld(this.at.copy(seat.eye)), ahead = seat.frame.localToWorld(this.to.set(seat.eye.x + Math.sin(-look - this.turned * Math.PI) * 20, seat.eye.y - 0.6, seat.eye.z - Math.cos(look + this.turned * Math.PI) * 20)); this.camera.position.copy(eye); this.camera.up.set(0, 1, 0); this.camera.lookAt(ahead); }
    else if (bonnet) { const b = facing + look + this.turned * Math.PI; this.camera.position.set(p.x - Math.sin(b) * nose, p.y + up, p.z - Math.cos(b) * nose); this.camera.lookAt(p.x - Math.sin(b) * 20, p.y + 0.5, p.z - Math.cos(b) * 20); }
    else {
    this.camera.position.set(p.x + Math.sin(a) * back, this.height + up, p.z + Math.cos(a) * back);
    this.camera.lookAt(p.x - Math.sin(a) * (3 + speed * 0.12), this.height + 0.75, p.z - Math.cos(a) * (3 + speed * 0.12)); }
    const fov = 60 + Math.min(speed, 80) * 0.17; if (Math.abs(fov - this.camera.fov) > 0.05) { this.camera.fov = fov; this.camera.updateProjectionMatrix(); }
  }
}

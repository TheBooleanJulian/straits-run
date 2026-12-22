import * as THREE from 'three';

/** Third-person camera that follows the car's direction of travel and looks further ahead with speed. */
export class ChaseCamera {
  readonly camera = new THREE.PerspectiveCamera(62, 1, 0.3, 6000);
  private yaw = 0;
  private height = 0;
  private fresh = true;
  private turned = 0;
  snap() { this.fresh = true; }
  update(dt: number, p: THREE.Vector3, facing: number, speed: number, look: number, ceiling: number, reversing = false) {
    // Look behind the car while it backs up, with a quick swing either way.
    this.turned = this.fresh ? 0 : this.turned + ((reversing ? 1 : 0) - this.turned) * (1 - Math.exp(-dt * 7));
    if (Math.abs(this.turned - (reversing ? 1 : 0)) < 0.002) this.turned = reversing ? 1 : 0;
    const diff = Math.atan2(Math.sin(facing - this.yaw), Math.cos(facing - this.yaw));
    this.yaw = this.fresh ? facing : this.yaw + diff * (1 - Math.exp(-dt * (4 + speed * 0.09)));
    this.height = this.fresh ? p.y : this.height + (p.y - this.height) * (1 - Math.exp(-dt * 12)); this.fresh = false;
    const back = 5.6 + Math.min(speed, 75) * 0.022, a = this.yaw + look + this.turned * Math.PI, up = Math.min(1.95, ceiling);
    this.camera.position.set(p.x + Math.sin(a) * back, this.height + up, p.z + Math.cos(a) * back);
    this.camera.lookAt(p.x - Math.sin(a) * (3 + speed * 0.12), this.height + 0.75, p.z - Math.cos(a) * (3 + speed * 0.12));
    const fov = 60 + Math.min(speed, 80) * 0.17; if (Math.abs(fov - this.camera.fov) > 0.05) { this.camera.fov = fov; this.camera.updateProjectionMatrix(); }
  }
}

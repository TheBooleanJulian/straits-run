import * as THREE from 'three';
import type { Vehicle } from '@thebooleanjulian/world/traffic/traffic.ts';
import { size } from '@thebooleanjulian/world/traffic/designs.ts';
import { rideOf, standIn } from '../vehicle/garage.ts';
import { BEHIND, placeAt, type Link, type Other } from './link.ts';

/** The other players as vehicles for the fleet to draw, each with its driver's name over it. */
export class Crowd {
  readonly group = new THREE.Group(); private seen = new Map<number, { look: string; v: Vehicle; tag: THREE.Sprite }>(); private link: Link;
  constructor(link: Link) { this.link = link; }
  private make({ id, ride, name, colour, finish }: Other, look: string) {
    // Someone in the player's own car is drawn in the traffic's version of it, in the same white.
    const r = rideOf(ride), v = standIn(r.design ? r : { ...rideOf('aldis'), paint: 0xeeeeee }); v.id = -100 - id; if (colour >= 0) v.paint = colour; v.finish = finish; v.lit = undefined; const c = document.createElement('canvas'); c.width = 512; c.height = 96; const g = c.getContext('2d')!; g.font = '600 52px "Chakra Petch", Arial, sans-serif'; const w = Math.min(500, g.measureText(name).width + 44);
    g.fillStyle = 'rgba(5,6,13,.88)'; g.beginPath(); g.roundRect(256 - w / 2, 8, w, 80, 16); g.fill(); g.fillStyle = '#e8ecff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(name, 256, 51, 480);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: true, depthWrite: false, fog: false, toneMapped: false })); tag.renderOrder = 5; this.group.add(tag); return { look, v, tag };
  }
  private drop(id: number) { const o = this.seen.get(id); if (!o) return; this.group.remove(o.tag); (o.tag.material as THREE.SpriteMaterial).map?.dispose(); o.tag.material.dispose(); this.seen.delete(id); }
  /** The vehicles to draw now. now: performance.now(). */
  update(now: number, dt: number, eye: THREE.Vector3): Vehicle[] {
    const out: Vehicle[] = []; for (const id of [...this.seen.keys()]) if (!this.link.others.has(id)) this.drop(id);
    for (const o of this.link.others.values()) { const s = placeAt(o.trail, now - BEHIND); let p = this.seen.get(o.id); if (!s) { if (p) p.tag.visible = false; continue; } const look = `${o.name}|${o.ride}|${o.colour}|${o.finish}`; if (p && p.look !== look) { this.drop(o.id); p = undefined; } if (!p) this.seen.set(o.id, (p = this.make(o, look)));
      const v = p.v; [v.x, v.y, v.z, v.yaw, v.pitch] = s; v.rolled = (v.rolled ?? 0) + s[5] * dt; v.hazard = (s[6] & 3) === 3; v.signal = s[6] & 1 ? -1 : s[6] & 2 ? 1 : 0; v.braking = !!(s[6] & 4); v.beams = !!(s[6] & 8); out.push(v);
      const d = eye.distanceTo(p.tag.position.set(v.x, v.y + size(v.model).height + 0.75, v.z)), k = Math.max(3.4, d * 0.2); p.tag.visible = d < 260; p.tag.scale.set(k, k * 96 / 512, 1); }
    return out;
  }
  get on() { return this.seen.size; }
}

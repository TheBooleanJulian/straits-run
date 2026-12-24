/**
 * Steering by tilting the phone like a steering wheel. The phone reports which way is down; the angle of that direction within the screen is
 * how far the "wheel" is turned, whichever way up the phone is held.
 */
/** beta and gamma: the phone's tilt in degrees, as the browser gives them; screen: how far the picture is turned (0, 90, 180 or 270). Returns degrees, right positive, or null while the phone lies too flat to tell. */
export function wheelAngle(beta: number, gamma: number, screen: number): number | null {
  const R = Math.PI / 180, b = beta * R, g = gamma * R, t = screen * R, x = Math.cos(b) * Math.sin(g), y = -Math.sin(b); // down, along the phone's own right and top edges
  const right = x * Math.cos(t) - y * Math.sin(t), up = x * Math.sin(t) + y * Math.cos(t); if (Math.hypot(right, up) < 0.26) return null;
  return Math.atan2(right, -up) / R;
}
/** From an angle to steering, -1 to 1: nothing within 2 degrees of level, all of it by 32 degrees at normal sensitivity, gentle near the middle. */
export function tiltSteer(angle: number, sensitivity = 1): number { const a = Math.min(1, Math.max(0, (Math.abs(angle) - 2) / (30 / sensitivity))); return Math.sign(angle) * a ** 1.25; }

type Asks = typeof DeviceOrientationEvent & { requestPermission?: () => Promise<'granted' | 'denied'> };
export class Tilt {
  /** The latest steering from the tilt, or null when there is none. */
  angle: number | null = null; private on = false;
  static get possible() { return typeof DeviceOrientationEvent !== 'undefined'; }
  private heard = (e: DeviceOrientationEvent) => { if (e.beta === null || e.gamma === null) return; const a = wheelAngle(e.beta, e.gamma, screen.orientation?.angle ?? Number((window as { orientation?: number }).orientation ?? 0)); if (a === null) return; this.angle = this.angle === null ? a : this.angle + (a - this.angle) * 0.45; };
  /** Call from a tap: iPhones ask the player for permission first. Returns whether tilt steering is on. */
  async start(): Promise<boolean> {
    if (this.on) return true; if (!Tilt.possible) return false; const ask = (DeviceOrientationEvent as Asks).requestPermission;
    try { if (ask && (await ask.call(DeviceOrientationEvent)) !== 'granted') return false; } catch { return false; }
    addEventListener('deviceorientation', this.heard); return (this.on = true);
  }
  stop() { removeEventListener('deviceorientation', this.heard); this.on = false; this.angle = null; }
}

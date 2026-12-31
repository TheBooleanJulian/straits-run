import PLAN from '../../models/garage/plan.json' with { type: 'json' };

/**
 * The camera of the garage screen. The vehicle stands still in the middle of the floor and the player turns the view round it, all the way.
 * The room is 30 m square and full of things, so how far off the camera may stand depends on where it is: it follows a smooth path inside
 * the clear floor, and where a long vehicle would not fit from there, the lens widens instead. No scene here, so it can be tested.
 * In the measure of models/garage: x along the front, y into the building, metres from the middle of the floor. An angle says where the
 * camera stands: 0 before the doors, growing towards the right.
 */
export interface Free { /** The part of the picture that nothing covers, as shares of its width and height. */ left: number; right: number; top: number; bottom: number }
export interface Size { length: number; width: number; height: number }
export interface Shot { x: number; y: number; /** Height over the floor. */ z: number; /** The way it looks (radians). It never looks up or down, so that walls and columns stay upright: the picture is shifted instead, by this share of half its height. */ yaw: number; shift: number; /** From top to bottom, in degrees. */ fov: number }

const I = PLAN.inside, STEPS = 180, TURN = Math.PI * 2, BLUR = 9;
/** How the vehicle stands: the way its nose points, as an angle like the camera's. Its long side faces the doors, where there is most room to look at it from. */
export const NOSE = -1.274;
/** Where the camera starts: before the doors and a little to the left, with the office and the stairs behind the vehicle. */
export const START = -0.44;
/** The lens when there is room, the widest it goes, the highest the camera stands (the office's floor is over some of its path), and how far it keeps from things and from the vehicle. */
const LENS = 52, WIDEST = 114, TALLEST = 3.9, CLEAR = 0.6, NEAR = 1.1;
/** How much of the free part of the picture the vehicle fills, across and up, and where its middle lies: a little low, so that the room shows over it. */
const ACROSS = 0.86, UP = 0.7, LOW = 0.6;

/** How far from the middle the way is clear, for even steps round it. Lowered to the least nearby and then blurred over the same width, it changes gently and is never more than what is clear. */
const REACH = (() => {
  const wall = I.wide / 2 - CLEAR, raw = Array.from({ length: STEPS }, (_, k) => {
    const a = (k / STEPS) * TURN, dx = Math.sin(a), dy = -Math.cos(a); let far = Math.min(wall / Math.max(1e-9, Math.abs(dx)), wall / Math.max(1e-9, Math.abs(dy)));
    for (const [x0, x1, y0, y1] of I.keep) { let t0 = 0, t1 = Infinity; for (const [d, lo, hi] of [[dx, x0 - CLEAR, x1 + CLEAR], [dy, y0 - CLEAR, y1 + CLEAR]]) { if (Math.abs(d) < 1e-9) { if (lo > 0 || hi < 0) t0 = Infinity; continue; } const p = lo / d, q = hi / d; t0 = Math.max(t0, Math.min(p, q)); t1 = Math.min(t1, Math.max(p, q)); } if (t0 < t1) far = Math.min(far, t0); }
    return far;
  });
  const round = (v: number[], f: (near: number[]) => number) => v.map((_, k) => f(Array.from({ length: BLUR * 2 + 1 }, (_, i) => v[(k + i - BLUR + STEPS) % STEPS])));
  const weight = Array.from({ length: BLUR * 2 + 1 }, (_, i) => 1 + Math.cos(((i - BLUR) / (BLUR + 1)) * Math.PI)), sum = weight.reduce((a, b) => a + b, 0);
  return round(round(raw, n => Math.min(...n)), n => n.reduce((a, v, i) => a + v * weight[i], 0) / sum);
})();
/** How far from the middle the camera may stand at an angle. */
export function reachAt(angle: number): number { const k = ((((angle / TURN) % 1) + 1) % 1) * STEPS, i = Math.floor(k); return REACH[i % STEPS] + (REACH[(i + 1) % STEPS] - REACH[i % STEPS]) * (k - i); }

/** How far the vehicle itself reaches from the middle at an angle. */
const hull = (s: Size, angle: number) => { const a = angle - NOSE; return Math.min(s.length / 2 / Math.max(1e-9, Math.abs(Math.cos(a))), s.width / 2 / Math.max(1e-9, Math.abs(Math.sin(a)))); };

const stand = (s: Size, angle: number, away: number) => ({ x: Math.sin(angle) * away, y: -Math.cos(angle) * away, z: Math.min(TALLEST, s.height * 0.5 + 0.3 + away * 0.06) });

/** Stands the camera so far off at an angle, aims it so that the vehicle lies in the free part of the picture, and widens the lens until all of it is in there. Where the lens goes no wider, a tall one moves up rather than out at the bottom. */
function aim(s: Size, angle: number, away: number, aspect: number, free: Free): Shot {
  const { x, y, z } = stand(s, angle, away), least = Math.tan((LENS * Math.PI) / 360), most = Math.tan((WIDEST * Math.PI) / 360), w = Math.max(0.2, free.right - free.left) * ACROSS, h = Math.max(0.2, free.bottom - free.top) * UP, low = free.top + (free.bottom - free.top) * LOW;
  const nx = Math.sin(NOSE), ny = -Math.cos(NOSE), corners: number[][] = []; for (const a of [-1, 1]) for (const b of [-1, 1]) for (const up of [0, s.height]) corners.push([(nx * a * s.length + ny * b * s.width) / 2 - x, (ny * a * s.length - nx * b * s.width) / 2 - y, up - z]);
  let yaw = Math.atan2(-x, -y), shift = 0, tan = least;
  for (let i = 0; i < 10; i++) {
    const cy = Math.cos(yaw), sy = Math.sin(yaw); let l = Infinity, r = -Infinity, b = Infinity, t = -Infinity;
    for (const [dx, dy, dz] of corners) { const d = Math.max(0.05, dx * sy + dy * cy), u = (dx * cy - dy * sy) / d, v = dz / d; l = Math.min(l, u); r = Math.max(r, u); b = Math.min(b, v); t = Math.max(t, v); }
    tan = Math.min(most, Math.max(least, (r - l) / 2 / (aspect * w), (t - b) / 2 / h));
    yaw += (Math.atan((l + r) / 2) - Math.atan((free.left + free.right - 1) * tan * aspect)) * 0.8; shift = (b + t) / 2 / tan - (1 - 2 * Math.min(low, free.bottom - (t - b) / tan / 4 - 0.01));
  }
  return { x, y, z, yaw, shift, fov: (Math.atan(tan) * 360) / Math.PI };
}

/** How far off the whole vehicle fits through the usual lens, from wherever it is seen: a short one keeps the same distance all the way round. */
let known = { key: '', far: 0 };
function comfort(s: Size, aspect: number, free: Free): number {
  const key = [s.length, s.width, s.height, aspect, free.left, free.right, free.top, free.bottom].join(); if (known.key === key) return known.far;
  let lo = Math.hypot(s.length, s.width) / 2 + NEAR, hi = 40; for (let i = 0; i < 14; i++) { const mid = (lo + hi) / 2; let fits = true; for (let k = 0; fits && k < 24; k++) fits = aim(s, (k / 24) * TURN, mid, aspect, free).fov <= LENS + 0.01; if (fits) hi = mid; else lo = mid; }
  known = { key, far: hi }; return hi;
}

/** Where the camera stands and looks. turn: how far the player has turned the view; zoom: 1, less for nearer, more for further off. */
export function shoot(s: Size, turn: number, zoom: number, aspect: number, free: Free): Shot {
  const angle = START + turn, reach = reachAt(angle), usual = Math.min(comfort(s, aspect, free), reach), away = Math.min(reach, Math.max(hull(s, angle) + NEAR, usual * zoom));
  // Nearer or further off, the lens and the aim stay as they are.
  return { ...aim(s, angle, usual, aspect, free), ...stand(s, angle, away) };
}

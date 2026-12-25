// What capture.mjs takes. road: expressway piece and metres along it, or at: a place on the map (x, z). warm: seconds driven first. cam: eye and look from the car (right, up, ahead) or, with map, on the map
// (x, height, z); camTo: where a clip ends. seconds makes it a clip. Everything is taken driving alone, so nobody else's name is in it.
const tower = [19600, 22, -2445];
export const SHOTS = [
  { name: 'bay-sunset', road: ['ECP-W', 15040], time: 'sunset', traffic: 'normal', hud: false, warm: 5, cam: { eye: [2.7, 1.15, -7.5], look: [-1.2, 3.6, 12], fov: 50 } },
  { name: 'card', size: [1280, 672], road: ['ECP-W', 15040], time: 'sunset', traffic: 'light', hud: false, warm: 5, cam: { eye: [-3.3, 1.5, -8.6], look: [-0.9, 3.0, 12], fov: 52 } }, // the ground for card.mjs: room for words on the left
  { name: 'marina-bay', road: ['ECP-W', 14900], time: 'sunset', hud: false, cam: { map: true, eye: [5790, 48, 5480], look: [5260, 78, 5960], fov: 52 } },
  { name: 'marina-day', road: ['ECP-W', 14900], time: 'day', hud: false, cam: { map: true, eye: [5760, 95, 6420], look: [5330, 70, 5880], fov: 58 } },
  { name: 'jewel', at: [19540, -2420], time: 'day', traffic: 'light', hud: false, warm: 1, cam: { map: true, eye: [19500, 72, -2240], look: tower, fov: 50 } },
  { name: 'night-city', at: [4127, 5837], time: 'night', hud: false, warm: 2, cam: { eye: [2.6, 1.0, -6.5], look: [-0.5, 3.4, 12], fov: 52 } },
  { name: 'rain', road: ['PIE-E', 30000], time: 'sunset', weather: 'moderate', traffic: 'high', hud: false, cam: { eye: [-3, 1.0, 8.5], look: [0.6, 1.0, -3], fov: 45 } },
  { name: 'race-hud', race: 1, road: ['ECP-W', 1500], time: 'day', warm: 4 },
  { name: 'cockpit', road: ['CTE-N', 6000], time: 'day', view: 'driver', warm: 7 },
  { name: 'bus-858', road: ['TPE-E', 14300], time: 'day', ride: 'a22', hud: false, traffic: 'high', cam: { eye: [-6.5, 1.9, 17], look: [1.5, 2.2, 0], fov: 46 } },
  { name: 'tribuno', road: ['ECP-W', 9000], ride: 'tribuno', time: 'sunset', traffic: 'light', hud: false, cam: { eye: [-2.9, 0.8, 5], look: [0.3, 0.8, -0.8], fov: 48 } },
  { name: 'expressway', road: ['TPE-E', 4200], time: 'day', warm: 8 },
  { name: 'clip-bay', seconds: 6, road: ['ECP-W', 15010], time: 'day', traffic: 'light', hud: false, warm: 4, cam: { eye: [-3, 1.0, 5.5], look: [0.4, 1.0, -3], fov: 48 }, camTo: { eye: [2.4, 2.2, -8.5], look: [-0.6, 4.4, 12], fov: 52 } },
  { name: 'clip-marina', seconds: 6, road: ['ECP-W', 14900], time: 'day', hud: false, cam: { map: true, eye: [5890, 70, 6330], look: [5400, 60, 5900], fov: 55 }, camTo: { map: true, eye: [5700, 130, 5560], look: [5220, 80, 5980], fov: 55 } },
  { name: 'clip-changi', seconds: 6, at: [19540, -2420], time: 'day', traffic: 'light', hud: false, warm: 1, cam: { map: true, eye: [19500, 70, -2240], look: tower, fov: 50 }, camTo: { map: true, eye: [19720, 120, -2290], look: [19610, 14, -2450], fov: 55 } },
  { name: 'clip-race', seconds: 6, race: 1, road: ['ECP-W', 1500], time: 'day', warm: 1 },
  { name: 'clip-rain', seconds: 5, road: ['PIE-E', 30000], time: 'night', weather: 'heavy', traffic: 'high', view: 'driver', warm: 6 },
  { name: 'clip-story', seconds: 6, size: [720, 1280], road: ['ECP-W', 15010], time: 'sunset', traffic: 'light', hud: false, warm: 4, cam: { eye: [1.0, 1.4, -8], look: [0.6, 3.2, 12], fov: 62 }, camTo: { eye: [-1.6, 3.4, -10], look: [0.2, 5.4, 12], fov: 62 } },
];

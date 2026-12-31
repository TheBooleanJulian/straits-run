import type { Power } from '@thebooleanjulian/world/traffic/designs.ts';

/**
 * The powertrains each model is offered with, from docs/reference/singapore-vehicle-fleet-reference.xlsx. Each one is a vehicle of its own in
 * the garage, with its own figures and its own voice (VOICES in the world package's audio/engines.ts).
 *
 * kw: most power (a hybrid's is engine and motor together). kg: weight ready to drive. top: km/h, for the gearing. rear: share of the drive at
 * the back wheels. Figures are for the version sold in Singapore where there is one; docs/reference/drivetrain-figures.md says where each
 * comes from and which are estimates.
 */
export interface Variant { key: string; label: string; power: Power; voice: string; kw: number; kg: number; top: number; rear: number }
const v = (key: string, label: string, power: Power, voice: string, kw: number, kg: number, top: number, rear = 0): Variant => ({ key, label, power, voice, kw, kg, top, rear });

/** The player's own Aldis comes both ways: the petrol one keeps the figures in the world package's spec.ts, which Julian approved. */
export const OWN_HYBRID = v('18h', '1.8L Hybrid', 'hybrid', '2zr-fxe', 90, 1385, 180);
export const OWN_VOICE = '1zr-fae';

/** What drives the models met only as taxis. The other taxis are the first of their model's VARIANTS. */
export const TAXI_ONLY: Record<string, Variant> = {
  pryus50: v('18h', '1.8L Hybrid', 'hybrid', '2zr-fxe', 90, 1375, 180), ioneq: v('16h', '1.6L Hybrid', 'hybrid', 'kappa-16', 104, 1400, 185), esix: v('ev', 'Electric', 'ev', 'bladeM', 75, 2020, 140), latytude: v('20', '2.0L Petrol', 'petrol', 'mr20dd', 103, 1620, 195),
  ng5: v('ev', 'Electric', 'ev', 'van', 115, 1562, 185), vellfyre: v('25h', '2.5L Hybrid', 'hybrid', '2ar-fxe', 145, 2130, 180, 0.2), vyano: v('21d', '2.1L Diesel', 'diesel', 'om654-van', 120, 2150, 188, 1),
  eklass: v('21d', '2.1L Diesel', 'diesel', 'om654', 125, 1735, 227, 1),
};

/** By model, in the order the garage lists them. The first is what an old choice of the model becomes. */
export const VARIANTS: Record<string, Variant[]> = {
  // Saloons and hatchbacks
  aldis: [OWN_HYBRID],
  aldis170: [v('16', '1.6L Petrol', 'petrol', '1zr-fae', 90, 1240, 185), v('18', '1.8L Petrol', 'petrol', '2zr-fae', 103, 1275, 195)],
  cyvic: [v('16', '1.6L Petrol', 'petrol', 'r16b', 92, 1210, 195)],
  cyvicfe: [v('15t', '1.5L Turbo Petrol', 'petrol', 'l15b-turbo', 131, 1345, 200)],
  cyvicfc: [v('15t', '1.5L Turbo Petrol', 'petrol', 'l15b-turbo', 127, 1310, 200)],
  pryus: [v('20h', '2.0L Hybrid', 'hybrid', 'm20a-fxs', 144, 1420, 180)],
  kamry: [v('25h', '2.5L Hybrid', 'hybrid', 'a25a-fxs', 160, 1630, 180), v('25', '2.5L Petrol', 'petrol', 'a25a-fks', 152, 1530, 210)],
  vyos: [v('15', '1.5L Petrol', 'petrol', '2nr-fe', 79, 1110, 180)],
  cklass: [v('20t', '2.0L Turbo Petrol', 'petrol', 'm274', 135, 1505, 235, 1), v('20d', '2.0L Diesel', 'diesel', 'om654', 143, 1615, 240, 1)],
  dreier: [v('20t', '2.0L Turbo Petrol', 'petrol', 'b48', 135, 1525, 235, 1), v('30t', '3.0L Turbo Petrol', 'petrol', 'b58', 285, 1745, 250, 0.6)],
  modal3: [v('ev', 'Electric', 'ev', 'rear', 208, 1760, 201, 1)],
  mazta3: [v('20', '2.0L Petrol', 'petrol', 'pe-vps', 121, 1340, 205), v('25', '2.5L Petrol', 'petrol', 'py-vps', 139, 1405, 210)],
  avanti: [v('16', '1.6L Petrol', 'petrol', 'smartstream-16', 90, 1240, 196)],
  jass: [v('15', '1.5L Petrol', 'petrol', 'l15b', 97, 1080, 190), v('15h', '1.5L Hybrid', 'hybrid', 'leb-idcd', 101, 1150, 175)],
  dolfyn: [v('ev', 'Electric', 'ev', 'bladeS', 70, 1405, 150)],
  // SUVs
  vesel: [v('15b', '1.5L Petrol', 'petrol', 'l15b', 96, 1190, 185), v('15i', '1.5L Hybrid', 'hybrid', 'leb-idcd', 112, 1280, 180)],
  krv: [v('15t', '1.5L Turbo Petrol', 'petrol', 'l15b-turbo', 142, 1540, 205)],
  vesel2: [v('15h', '1.5L Hybrid', 'hybrid', 'leb-ehev', 96, 1380, 170), v('15', '1.5L Petrol', 'petrol', 'l15z', 89, 1270, 185)],
  kross: [v('18h', '1.8L Hybrid', 'hybrid', '2zr-fxe', 90, 1410, 170), v('20', '2.0L Petrol', 'petrol', 'm20a-fks', 125, 1390, 195)],
  harryer: [v('25h', '2.5L Hybrid', 'hybrid', 'a25a-fxs', 160, 1620, 180), v('20', '2.0L Petrol', 'petrol', 'm20a-fks', 126, 1530, 190)],
  otto3: [v('ev', 'Electric', 'ev', 'blade', 150, 1750, 160)],
  zealion7: [v('ev', 'Electric', 'ev', 'dual', 390, 2340, 215, 0.6)],
  modaly: [v('ev', 'Electric', 'ev', 'rear', 220, 1901, 201, 1)],
  kx5: [v('20', '2.0L Petrol', 'petrol', 'pe-vps', 121, 1530, 201), v('25', '2.5L Petrol', 'petrol', 'py-vps', 143, 1580, 205)],
  ex1: [v('15t', '1.5L Turbo Petrol', 'petrol', 'b38', 100, 1500, 208)],
  glz: [v('20t', '2.0L Turbo Petrol', 'petrol', 'm254', 190, 1925, 240, 0.55), v('20d', '2.0L Diesel', 'diesel', 'om654', 145, 1920, 219, 0.55)],
  konna: [v('16h', '1.6L Hybrid', 'hybrid', 'kappa-16', 104, 1410, 165), v('16t', '1.6L Turbo Petrol', 'petrol', 'gamma-16t', 146, 1435, 210), v('ev', 'Electric', 'ev', 'kona', 150, 1690, 172)],
  // MPVs
  sienda: [v('15h', '1.5L Hybrid', 'hybrid', '1nz-fxe', 74, 1380, 165), v('15', '1.5L Petrol', 'petrol', '2nr-fe', 80, 1290, 170)],
  fread: [v('15h', '1.5L Hybrid', 'hybrid', 'leb-idcd', 101, 1430, 170), v('15', '1.5L Petrol', 'petrol', 'l15b', 96, 1350, 175)],
  alfard: [v('25', '2.5L Petrol', 'petrol', '2ar-fe', 134, 1960, 180), v('25h', '2.5L Hybrid', 'hybrid', '2ar-fxe', 145, 2130, 180, 0.2)],
  nowa: [v('20', '2.0L Petrol', 'petrol', '3zr-fae', 112, 1570, 180)],
  wysh: [v('18', '1.8L Petrol', 'petrol', '2zr-fae', 106, 1350, 185)],
  sirena: [v('12h', '1.2L Hybrid', 'hybrid', 'hr12de', 100, 1760, 160), v('20', '2.0L Petrol', 'petrol', 'mr20dd', 110, 1660, 180)],
  odissy: [v('20h', '2.0L Hybrid', 'hybrid', 'lfa', 158, 1890, 175)],
  msix: [v('ev', 'Electric', 'ev', 'bladeM', 120, 1800, 170)],
  karnival: [v('22d', '2.2L Diesel', 'diesel', 'smartstream-d22', 148, 2090, 193), v('35', '3.5L Petrol', 'petrol', 'lambda-35', 216, 2030, 200)],
  starya: [v('22d', '2.2L Diesel', 'diesel', 'smartstream-d22', 130, 2250, 185), v('35', '3.5L Petrol', 'petrol', 'lambda-35', 200, 2200, 210)],
  // Vans and pickups
  hyace: [v('30dl', '3.0L Diesel', 'diesel', '1kd-ftv', 100, 1960, 160, 1), v('27l', '2.7L Petrol', 'petrol', '2tr-fe', 111, 1880, 160, 1)], // l: the long body
  hyace300: [v('28d', '2.8L Diesel', 'diesel', '1gd-ftv', 120, 2090, 170, 1)],
  urban: [v('25d', '2.5L Diesel', 'diesel', 'yd25', 95, 1880, 155, 1)],
  nv202: [v('16', '1.6L Petrol', 'petrol', 'hr16de', 83, 1250, 160)],
  taunace: [v('15', '1.5L Petrol', 'petrol', '2nr-ve', 71, 1290, 150, 1)],
  hylux: [v('24d', '2.4L Diesel', 'diesel', '2gd-ftv', 110, 1980, 170, 1), v('28d', '2.8L Diesel', 'diesel', '1gd-ftv', 150, 2110, 175, 0.6)],
  dmaks: [v('30d', '3.0L Diesel', 'diesel', '4jj3', 140, 1980, 180, 0.6)],
  tryton: [v('24d', '2.4L Diesel', 'diesel', '4n16', 135, 2080, 175, 0.6)],
  rangr: [v('20d', '2.0L Diesel', 'diesel', 'ecoblue-20', 154, 2290, 180, 0.6), v('23t', '2.3L Turbo Petrol', 'petrol', 'ecoboost-23', 201, 2200, 180, 0.6)],
  sprynter: [v('20d', '2.0L Diesel', 'diesel', 'om654-van', 125, 2500, 160, 1)],
  ambul: [v('20d', '2.0L Diesel', 'diesel', 'om654-van', 125, 3200, 150, 1)],
  edelyver: [v('ev', 'Electric', 'ev', 'van', 90, 1700, 126)],
  // Police and army vehicles: their liveries are baked into their Blender bodies.
  'rav-police': [v('25h', '2.5L Hybrid', 'hybrid', 'a25a-fxs', 163, 1760, 180, 0.2)],
  'kruze-police': [v('18', '1.8L Petrol', 'petrol', '2zr-fae', 103, 1320, 190)],
  'imprezza-police': [v('20', '2.0L Petrol', 'petrol', 'm20a-fks', 125, 1420, 195)],
  'tukson-police': [v('22d', '2.2L Diesel', 'diesel', 'smartstream-d22', 148, 1780, 190, 0.4)],
  'pajyro-police': [v('30d', '3.0L Diesel', 'diesel', '1kd-ftv', 130, 2200, 175, 1)],
  'kruzer-police': [v('28d', '2.8L Diesel', 'diesel', '1gd-ftv', 150, 2300, 180, 1)],
  'hylux-police': [v('28d', '2.8L Diesel', 'diesel', '1gd-ftv', 150, 2110, 175, 0.6)],
  'sprynter-police': [v('20d', '2.0L Diesel', 'diesel', 'om654-van', 125, 2550, 165, 1)],
  'gurka-police': [v('30d', '3.0L Diesel', 'diesel', '1kd-ftv', 120, 3600, 150, 1)],
  'everust-ouv': [v('20d', '2.0L Diesel', 'diesel', 'ecoblue-20', 154, 2100, 175, 0.6)],
  // Fire service and army, and the police motorcycles (with a rider's 75 kg): drawn as traffic is, from Blender bodies of their own.
  redrhyno: [v('20d', '2.0L Diesel', 'diesel', 'ecoblue-20', 154, 3200, 160, 0.6)],
  'pump-ladder': [v('93d', '9.3L Diesel', 'diesel', 'dc9', 235, 15000, 100, 1)],
  cpl60: [v('127d', '12.7L Diesel', 'diesel', 'dc13', 302, 24000, 90, 1)],
  fivetonner: [v('69d', '6.9L Diesel', 'diesel', 'd08', 206, 11000, 90, 0.6)],
  'f55-ambulance': [v('67d', '6.7L Diesel', 'diesel', 'd08', 246, 7500, 100, 0.6)],
  'r1250-police': [v('125', '1.25L Petrol', 'petrol', 'r1250', 100, 400, 200, 1)],
  'f800-police': [v('08', '798cc Petrol', 'petrol', 'f800', 63, 320, 190, 1)],
  redscorpyon: [v('04', '399cc Petrol', 'petrol', 'xmax300', 25, 370, 140, 1)],
  // Lorries. Weights are a part load, as they would be met on the road.
  elv: [v('30d', '3.0L Diesel', 'diesel', '4jj1', 110, 4500, 97, 1)],
  dutroh: [v('40d', '4.0L Diesel', 'diesel', 'n04c', 110, 4400, 97, 1)],
  kanter: [v('30d', '3.0L Diesel', 'diesel', '4p10', 110, 4300, 97, 1)],
  dyner: [v('40d', '4.0L Diesel', 'diesel', 'n04c', 100, 3800, 97, 1)],
  forwerd: [v('78d', '7.8L Diesel', 'diesel', '6hk1', 176, 9500, 94, 1)],
  rangar: [v('77d', '7.7L Diesel', 'diesel', 'j08e', 191, 10500, 94, 1)],
  fyter: [v('75d', '7.5L Diesel', 'diesel', '6m60', 199, 11000, 94, 1)],
  skania: [v('127d', '12.7L Diesel', 'diesel', 'dc13', 331, 17000, 94, 1)],
  volvoe: [v('128d', '12.8L Diesel', 'diesel', 'd13', 338, 16500, 94, 1)],
  gyga: [v('98d', '9.8L Diesel', 'diesel', '6uz1', 279, 16000, 90, 1)],
  dumper: [v('129d', '12.9L Diesel', 'diesel', 'e13c', 302, 17500, 90, 1)],
  dumper3: [v('127d', '12.7L Diesel', 'diesel', 'dc13', 302, 15000, 90, 1)],
  refuse: [v('78d', '7.8L Diesel', 'diesel', '6hk1', 206, 13000, 90, 1)],
  tanker: [v('128d', '12.8L Diesel', 'diesel', 'd13', 309, 16000, 90, 1)],
  fireeng: [v('69d', '6.9L Diesel', 'diesel', 'd08', 213, 13500, 100, 1)],
  tow: [v('52d', '5.2L Diesel', 'diesel', '4hk1', 140, 6500, 97, 1)],
  bucket: [v('40d', '4.0L Diesel', 'diesel', 'n04c', 110, 5500, 95, 1)],
  stake: [v('30d', '3.0L Diesel', 'diesel', '4p10', 129, 5000, 97, 1)],
  // Buses
  b9dl: [v('94d', '9.4L Diesel', 'diesel', 'd9b', 228, 17000, 90, 1)],
  zitaro: [v('64d', '6.4L Diesel', 'diesel', 'om906', 210, 12500, 90, 1)],
  k232: [v('93d', '9.3L Diesel', 'diesel', 'dc9', 169, 12500, 90, 1)],
  a22: [v('105d', '10.5L Diesel', 'diesel', 'd20', 235, 12500, 90, 1)],
  a95: [v('105d', '10.5L Diesel', 'diesel', 'd20', 235, 17000, 90, 1)],
  b12: [v('ev', 'Electric', 'ev', 'hub', 200, 14000, 90, 1)],
  k9: [v('ev', 'Electric', 'ev', 'hub', 180, 15000, 90, 1)],
  lm312: [v('ev', 'Electric', 'ev', 'hub', 180, 12000, 80, 1)],
  c6: [v('ev', 'Electric', 'ev', 'hub', 150, 10000, 80, 1)],
  envyro: [v('89d', '8.9L Diesel', 'diesel', 'isl9', 246, 16500, 90, 1)],
  b5hl: [v('48h', '4.8L Diesel Hybrid', 'hybrid', 'd5f', 161, 12500, 90, 1)],
  koaster: [v('40d', '4.0L Diesel', 'diesel', 'n04c-bus', 110, 4500, 100, 1)],
  zk6122: [v('89d', '8.9L Diesel', 'diesel', 'isl9-coach', 250, 15000, 100, 1)],
  schoolmini: [v('30d', '3.0L Diesel', 'diesel', 'zd30', 96, 4200, 95, 1)],
  schoolbus: [v('78d', '7.8L Diesel', 'diesel', '6hk1', 191, 12500, 90, 1)],
  // Motorcycles, with a rider's 75 kg
  cbfour: [v('04', '399cc Petrol', 'petrol', 'nc42', 41, 276, 185, 1)],
  y15: [v('015', '150cc Petrol', 'petrol', 'y15', 11.3, 192, 130, 1)],
  wayve: [v('0125', '125cc Petrol', 'petrol', 'wave125', 7, 180, 105, 1)],
  rs150: [v('015', '149cc Petrol', 'petrol', 'rs150', 11.5, 198, 130, 1)],
  nmaks: [v('0155', '155cc Petrol', 'petrol', 'bluecore', 11.3, 206, 118, 1)],
  adv: [v('016', '157cc Petrol', 'petrol', 'esp', 11.8, 208, 115, 1)],
  xmaks: [v('03', '292cc Petrol', 'petrol', 'xmax300', 20.6, 258, 145, 1)],
  ninya: [v('04', '399cc Petrol', 'petrol', 'ex400', 33, 243, 188, 1)],
  gz: [v('125', '1.25L Petrol', 'petrol', 'r1250', 100, 324, 215, 1)],
};

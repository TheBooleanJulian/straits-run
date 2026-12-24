// Which ERP gantries charge, where they are, and what a car pays. Our own content, kept apart from the OpenStreetMap data.
//
// Gantry numbers, names and directions: LTA's ERP rates table for cars ("1PCU ERP Rates Report", 29 Jun 2026), expressway pages.
// Rates: LTA's "Revised ERP Rates from 23 November 2026" news release (the current rates until gantry charging ends on 31 Dec 2026),
// and for slots that release leaves unchanged, the per-gantry tables of May 2026 as quoted by SingSaver's ERP guide. A slot no source
// gave is our estimate, and `known` lists the slots that came from a source. Replace estimates with LTA's table when it can be read.
// Other vehicles pay the car rate times their PCU: motorcycles 0.5, heavy goods vehicles and small buses 1.5, very heavy goods
// vehicles and big buses 2. Gantry-based charging ends on 31 Dec 2026 and ERP 2 starts on 1 Jan 2027; the game keeps the gantries.
//   https://www.lta.gov.sg/content/ltagov/en/newsroom/2026/11/news-releases/revised-erp-rates-from-23-nov-26.html
//   https://www.singsaver.com.sg/blog/erp-timing-singapore

/** Half-hour slots: AM from 07:00 to 10:00, PM from 17:00 to 20:00. */
export const AM_FROM = 7 * 60, PM_FROM = 17 * 60, SLOT = 30;
export const PCU = { car: 1, motorcycle: 0.5, heavy: 1.5, veryHeavy: 2 } as const;

/** osm: one of the gantries OpenStreetMap maps, by its map position in metres. road: a gantry OpenStreetMap doesn't have, placed by us
 * on a road direction and metres along it; these are estimates of the real spot. */
export type Place = { osm: [number, number] } | { road: string; m: number };
export interface Group {
  /** LTA's gantry numbers, as in its table. */
  no: string; name: string;
  /** Road and direction charged, as the game names them. */
  dir: string;
  places: Place[];
  /** Car rates in dollars, six half-hour slots each. A group charges in one peak only. */
  am?: number[]; pm?: number[];
  /** Which slots came from a source, as 'am0'..'am5' or 'pm0'..'pm5'. The rest are estimates. */
  known: string[];
}
/** Our estimate of a typical peak where no source gave the rates. */
const GUESS = [0, 1, 2, 2, 1, 0];

export const GROUPS: Group[] = [
  { no: '36', name: 'AYE before Alexandra Road', dir: 'AYE-E', places: [{ road: 'AYE-E', m: 20250 }], am: [0, 1, 2, 2, 0, 0], known: ['am4'] },
  { no: '52,53,74', name: 'AYE after Jurong Town Hall Road', dir: 'AYE-E', places: [{ road: 'AYE-E', m: 13450 }, { osm: [-5847, 2524] }, { osm: [-5229, 3220] }], am: [1, 4, 3, 3, 2, 1], known: ['am1', 'am2', 'am3', 'am4', 'am5'] },
  { no: '41', name: 'AYE after North Buona Vista Road', dir: 'AYE-W', places: [{ road: 'AYE-W', m: 7900 }], pm: [0, 2, 2, 3, 1, 0], known: ['pm1', 'pm2', 'pm3', 'pm4'] },
  { no: '54', name: 'BKE between Dairy Farm Road and the PIE', dir: 'BKE-S', places: [{ road: 'BKE-S', m: 9300 }], am: GUESS, known: [] },
  { no: '35', name: 'CTE before Braddell Road', dir: 'CTE-S', places: [{ road: 'CTE-S', m: 4800 }], am: [1, 1, 2, 2, 1, 0], known: ['am0', 'am1'] },
  { no: '31,33,34', name: 'CTE after Braddell Road', dir: 'CTE-S', places: [{ osm: [5113, -951] }, { osm: [5698, 987] }, { osm: [4246, 2162] }], am: [0, 1, 3, 4, 3, 2], known: ['am1', 'am2', 'am3', 'am4', 'am5'] },
  { no: '68', name: 'CTE slip road to the PIE (Changi)', dir: 'CTE-S', places: [{ osm: [5447, 501] }], am: [0, 1, 1, 1, 0, 0], known: ['am1'] },
  { no: '42', name: 'PIE slip road into the CTE', dir: 'CTE-S', places: [{ osm: [5699, 995] }], am: GUESS, known: [] },
  { no: '46,67', name: 'CTE after the PIE', dir: 'CTE-N', places: [{ road: 'CTE-N', m: 8900 }, { osm: [5390, 541] }, { osm: [5382, 537] }], pm: [2, 4, 3, 3, 2, 0], known: ['pm0', 'pm1', 'pm2', 'pm3', 'pm4', 'pm5'] },
  { no: '51', name: 'CTE between Jalan Bahagia and the PIE', dir: 'CTE-N', places: [{ road: 'CTE-N', m: 8150 }], pm: [0, 1, 0, 0, 0, 0], known: ['pm0', 'pm2', 'pm3'] },
  { no: '30', name: 'ECP towards the city', dir: 'ECP-W', places: [{ road: 'ECP-W', m: 14000 }], am: GUESS, known: [] },
  { no: '73', name: 'ECP before the KPE', dir: 'ECP-E', places: [{ osm: [6537, 4708] }], pm: GUESS, known: [] },
  { no: '80', name: 'KPE slip road into the ECP', dir: 'ECP-W', places: [{ osm: [6895, 4881] }], am: GUESS, known: [] },
  { no: '50', name: 'KPE after Defu Flyover', dir: 'KPE-S', places: [{ road: 'KPE-S', m: 2300 }], am: [0, 3, 4, 5, 1, 0], known: ['am0', 'am1', 'am2', 'am3', 'am4', 'am5'] },
  { no: '90,91', name: 'MCE before Central Boulevard and Maxwell Road', dir: 'MCE-W', places: [{ road: 'MCE-W', m: 2400 }, { road: 'MCE-W', m: 4450 }], am: GUESS, known: [] },
  { no: '92,93', name: 'MCE after Maxwell Road and Marina Boulevard', dir: 'MCE-E', places: [{ osm: [5883, 6965] }, { osm: [5968, 6971] }], pm: [0, 1, 1, 0, 0, 0], known: ['pm3'] },
  { no: '32,45', name: 'PIE at Kallang Bahru', dir: 'PIE-W', places: [{ osm: [7028, 2003] }], am: [0, 1, 1, 4, 0, 1], known: ['am0', 'am1', 'am2', 'am3', 'am5'] },
  { no: '37,38', name: 'PIE after Adam Road', dir: 'PIE-E', places: [{ road: 'PIE-E', m: 20800 }], am: [0, 1, 1, 2, 0, 0], known: ['am2', 'am4'] },
  { no: '65', name: 'PIE before Eunos Link', dir: 'PIE-W', places: [{ road: 'PIE-W', m: 8600 }], am: [0, 0, 1, 1, 0, 0], known: ['am1'] },
];

/** A car's charge at this group at this time, in dollars. Outside its peak, or at a weekend in real life, it is nothing. */
export function rate(g: Group, minutes: number): number {
  const in6 = (from: number) => { const k = Math.floor((minutes - from) / SLOT); return k >= 0 && k < 6 ? k : -1; }, a = in6(AM_FROM), p = in6(PM_FROM);
  return a >= 0 && g.am ? g.am[a] : p >= 0 && g.pm ? g.pm[p] : 0;
}
/** Whether this group's charge at this time came from a source, not our estimate. */
export function sourced(g: Group, minutes: number): boolean { for (const [k, from] of [['am', AM_FROM], ['pm', PM_FROM]] as const) { const i = Math.floor((minutes - from) / SLOT); if (i >= 0 && i < 6 && g[k]) return g.known.includes(`${k}${i}`); } return true; }

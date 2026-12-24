/**
 * Bus services that run along each expressway, and where they go. From the route pages of Land Transport Guru, LTA's list of express
 * services added under the Bus Connectivity Enhancement Programme (Annex A, September 2026) and SBS Transit, read on 24 December 2026.
 * Not a complete list: only services whose page names the expressway. Some run at peak hours only; the game does not mind the time.
 */
export interface Service { no: string; to: [string, string]; on: string[] }
export const SERVICES: Service[] = [
  { no: '161', to: ['WOODLANDS', 'HOUGANG CTRL'], on: ['TPE', 'SLE'] }, { no: '168', to: ['WOODLANDS', 'BEDOK'], on: ['TPE', 'SLE'] },
  { no: '960', to: ['WOODLANDS', 'MARINA CTR'], on: ['BKE', 'PIE'] }, { no: '960e', to: ['WOODLANDS', 'MARINA CTR'], on: ['BKE', 'PIE'] }, { no: '966', to: ['WOODLANDS', 'MARINE PARADE'], on: ['BKE', 'PIE'] },
  { no: '963', to: ['WOODLANDS', 'HARBOURFRONT'], on: ['BKE', 'AYE'] }, { no: '963e', to: ['WOODLANDS', 'HARBOURFRONT'], on: ['BKE', 'PIE', 'AYE'] },
  { no: '24', to: ['ANG MO KIO', 'CHANGI AIRPORT'], on: ['PIE'] }, { no: '34', to: ['PUNGGOL', 'CHANGI AIRPORT'], on: ['PIE'] },
  { no: '36', to: ['CHANGI AIRPORT', 'TOMLINSON RD'], on: ['ECP'] }, { no: '30', to: ['BEDOK', 'BOON LAY'], on: ['ECP'] }, { no: '654', to: ['SENGKANG', 'CITY'], on: ['KPE', 'ECP'] }, { no: '43e', to: ['PUNGGOL', 'MARINE PARADE'], on: ['KPE'] },
  { no: '974', to: ['JOO KOON', 'BT PANJANG'], on: ['KJE'] }, { no: '674', to: ['TENGAH', 'CITY'], on: ['AYE'] }, { no: '684', to: ['BRICKLAND', 'CITY'], on: ['AYE'] },
  { no: '673', to: ['PUNGGOL', 'CITY'], on: ['TPE', 'CTE'] }, { no: '676', to: ['HOUGANG', 'CITY'], on: ['CTE'] }, { no: '679', to: ['SENGKANG WEST', 'CITY'], on: ['CTE'] }, { no: '680', to: ['BUANGKOK', 'ORCHARD'], on: ['CTE'] }, { no: '682', to: ['SENGKANG', 'ORCHARD'], on: ['CTE'] },
  { no: '675', to: ['HOUGANG', 'CITY'], on: ['KPE', 'MCE'] }, { no: '677', to: ['SENGKANG', 'CITY'], on: ['KPE', 'MCE'] }, { no: '678', to: ['PUNGGOL', 'CITY'], on: ['KPE', 'MCE'] }, { no: '681', to: ['HOUGANG', 'ORCHARD'], on: ['KPE'] }, { no: '683', to: ['PUNGGOL', 'ORCHARD'], on: ['KPE'] },
];
/** Every sign a bus can show, in the order of the sign sheet: each service both ways, then the signs of buses on no public service. */
export const SIGNS: { no: string; text: string }[] = [...SERVICES.flatMap(s => s.to.map(text => ({ no: s.no, text }))), { no: '', text: 'SCHOOL BUS' }, { no: '', text: 'PRIVATE HIRE' }, { no: '', text: 'OFF SERVICE' }];
export const SCHOOL = SIGNS.length - 3, HIRE = SIGNS.length - 2, OFF = SIGNS.length - 1;
/** The sign for a public bus on a road: one of the services that uses it, either way; elsewhere it is off service. r: 0 to 1. */
export function signFor(road: string, r: number): number { const list = SERVICES.flatMap((s, i) => (s.on.includes(road) ? [i * 2, i * 2 + 1] : [])); return list.length ? list[Math.min(list.length - 1, Math.floor(r * list.length))] : OFF; }
